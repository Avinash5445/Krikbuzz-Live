package com.krikbuzz.live;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.match.BallEvent;
import com.krikbuzz.match.BallView;
import com.krikbuzz.match.DeliveryRepository;
import com.krikbuzz.match.MatchRepository;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.util.UriComponentsBuilder;

@Component
public class LiveHub extends TextWebSocketHandler implements MessageListener {
    static final String CHANNEL = "krikbuzz:balls:";
    public static final String CHAT_CHANNEL = "krikbuzz:chat:";
    public static final String SUMMARY_KEY = "krikbuzz:summary:";
    private static final Logger log = LoggerFactory.getLogger(LiveHub.class);

    private final Map<String, Client> clients = new ConcurrentHashMap<>();
    private final ExecutorService pool = Executors.newCachedThreadPool();
    private final StringRedisTemplate redis;
    private final ObjectMapper json;
    private final DeliveryRepository deliveries;
    private final MatchRepository matches;

    public LiveHub(StringRedisTemplate redis, ObjectMapper json,
                   DeliveryRepository deliveries, MatchRepository matches) {
        this.redis = redis;
        this.json = json;
        this.deliveries = deliveries;
        this.matches = matches;
    }

    /** Runs only after the ball is committed. */
    @TransactionalEventListener
    public void publish(BallEvent event) {
        try {
            redis.convertAndSend(CHANNEL + event.matchId(), json.writeValueAsString(event.ball()));
        } catch (IOException | RuntimeException e) {
            // Clients recover the missed ball from the database on the next one.
            log.warn("Publish failed for seq {}", event.ball().seq(), e);
        }
    }

    @Override
    public void onMessage(Message message, byte[] pattern) {
        String channel = new String(message.getChannel(), StandardCharsets.UTF_8);
        if (channel.startsWith(CHAT_CHANNEL)) {
            String room = channel.substring(CHAT_CHANNEL.length());
            String text = new String(message.getBody(), StandardCharsets.UTF_8);
            clients.values().stream().filter(c -> c.matchId.equals(room)).forEach(c -> c.then(() -> c.write(text)));
            return;
        }
        String matchId = channel.substring(CHANNEL.length());
        try {
            BallView ball = json.readValue(message.getBody(), BallView.class);
            clients.values().stream().filter(c -> c.matchId.equals(matchId)).forEach(c -> c.then(() -> c.live(ball)));
        } catch (IOException e) {
            log.warn("Bad ball message", e);
        }
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws IOException {
        var params = UriComponentsBuilder.fromUri(session.getUri()).build().getQueryParams();
        String matchId = params.getFirst("matchId");
        String since = params.getFirst("since");
        if (matchId == null || !matches.existsById(matchId) || (since != null && !since.matches("\\d{1,18}"))) {
            session.close(CloseStatus.BAD_DATA);
            return;
        }
        Client client = new Client(session, matchId, since == null ? 0 : Long.parseLong(since));
        // Queue the replay first, then register: live balls line up behind it (the buffer).
        var start = new CompletableFuture<Void>();
        client.tail = start;
        client.then(client::replay);
        client.then(() -> {
            String summary = redis.opsForValue().get(SUMMARY_KEY + matchId);
            if (summary != null) client.write(summary);
        });
        clients.put(session.getId(), client);
        start.complete(null);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        clients.remove(session.getId());
    }

    private class Client {
        final WebSocketSession session;
        final String matchId;
        long last;
        CompletableFuture<Void> tail;

        Client(WebSocketSession session, String matchId, long last) {
            this.session = session;
            this.matchId = matchId;
            this.last = last;
        }

        /** One task at a time per client, so sends never overlap or reorder. */
        synchronized void then(Runnable task) {
            tail = tail.thenRunAsync(() -> {
                if (!session.isOpen()) return;
                try {
                    task.run();
                } catch (RuntimeException e) {
                    log.debug("Dropping client", e);
                    clients.remove(session.getId());
                    try {
                        session.close(CloseStatus.SERVER_ERROR);
                    } catch (IOException ignored) {
                        log.debug("Already closed");
                    }
                }
            }, pool);
        }

        void replay() {
            deliveries.findByMatchIdAndSeqGreaterThanOrderBySeqAsc(matchId, last)
                    .forEach(d -> send(BallView.of(d)));
        }

        /** Drops duplicates; a gap (out-of-order or lost publish) is filled from the database. */
        void live(BallView ball) {
            if (ball.seq() == last + 1) send(ball);
            else if (ball.seq() > last) replay();
        }

        void send(BallView ball) {
            try {
                write(json.writeValueAsString(ball));
                last = ball.seq();
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }

        void write(String payload) {
            try {
                session.sendMessage(new TextMessage(payload));
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }
    }
}