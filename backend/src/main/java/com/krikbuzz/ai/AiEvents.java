package com.krikbuzz.ai;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.live.LiveHub;
import com.krikbuzz.match.BallEvent;
import com.krikbuzz.match.BallView;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executor;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class AiEvents {
    private final GeminiClient gemini;
    private final MatchFacts facts;
    private final JdbcTemplate jdbc;
    private final StringRedisTemplate redis;
    private final ObjectMapper json;
    private final boolean aiCommentary;

    public AiEvents(GeminiClient gemini, MatchFacts facts, JdbcTemplate jdbc, StringRedisTemplate redis,
                    ObjectMapper json, @Value("${app.ai-commentary}") boolean aiCommentary) {
        this.gemini = gemini;
        this.facts = facts;
        this.jdbc = jdbc;
        this.redis = redis;
        this.json = json;
        this.aiCommentary = aiCommentary;
    }

    @Bean(name = "ai")
    static Executor aiExecutor() {
        var pool = new ThreadPoolTaskExecutor();
        pool.setCorePoolSize(2);
        pool.setQueueCapacity(20);
        pool.setRejectedExecutionHandler(new ThreadPoolExecutor.DiscardOldestPolicy());
        return pool;
    }

    @Async("ai")
    @TransactionalEventListener
    public void comment(BallEvent event) throws JsonProcessingException {
        BallView b = event.ball();
        String result = b.wicket() ? "wicket" : b.extra() != null ? b.extra() + ", " + b.runs() + " run(s)"
                : b.runs() + " run(s)";
        String line = (aiCommentary ? gemini.generate(
                "Write one lively cricket commentary line, under 20 words. Use only the data given. "
                        + "Never name players, shot types, field positions or any other statistic.",
                "Batting: " + b.battingTeam() + ". Result of this ball: " + result) : java.util.Optional.<String>empty())
                .map(s -> s.lines().findFirst().orElse(s))
                .orElse(b.wicket() ? "Wicket! " + b.battingTeam() + " lose one." : b.battingTeam() + ": " + result + ".");
        line = line.substring(0, Math.min(line.length(), 300));
        jdbc.update("UPDATE deliveries SET commentary = ? WHERE match_id = ? AND seq = ?",
                line, event.matchId(), b.seq());
        redis.convertAndSend(LiveHub.CHAT_CHANNEL + event.matchId(),
                json.writeValueAsString(Map.of("type", "commentary", "seq", b.seq(), "commentary", line)));
    }

    @Async("ai")
    @TransactionalEventListener
    public void summarise(BallEvent event) throws JsonProcessingException {
        BallView b = event.ball();
        boolean ended = b.wickets() >= 10 || b.overs().equals("20.0") || (b.target() != null && b.score() >= b.target());
        if (!ended) return;
        var in = facts.innings(event.matchId(), b.game(), b.innings()).orElseThrow();
        List<String> plain = List.of(
                "%s scored %d for %d in %s overs.".formatted(in.team(), in.runs(), in.wickets(), in.overs()),
                "They hit %d fours and %d sixes.".formatted(in.fours(), in.sixes()),
                "Their best over was over %d, worth %d runs.".formatted(in.bestOver(), in.bestOverRuns()));
        List<String> highlights = gemini.generate(
                        "Rewrite these three cricket facts as three vivid highlight lines, one per line. "
                                + "Add no facts. Keep every number as digits.", String.join("\n", plain))
                .map(s -> Arrays.stream(s.split("\\R")).map(l -> l.replaceFirst("^\\s*[-*•]\\s*", "").trim())
                        .filter(l -> !l.isEmpty()).toList())
                .filter(lines -> lines.size() == 3 && numbersFrom(String.join(" ", lines), String.join(" ", plain)))
                .orElse(plain);
        String message = json.writeValueAsString(Map.of(
                "type", "summary", "game", b.game(), "innings", b.innings(), "highlights", highlights));
        redis.opsForValue().set(LiveHub.SUMMARY_KEY + event.matchId(), message);
        redis.convertAndSend(LiveHub.CHAT_CHANNEL + event.matchId(), message);
    }

    /** Rejects rewrites containing a number that is not in the source facts. */
    private static boolean numbersFrom(String output, String source) {
        Pattern digits = Pattern.compile("\\d+");
        var allowed = digits.matcher(source).results().map(r -> r.group()).toList();
        return digits.matcher(output).results().allMatch(r -> allowed.contains(r.group()));
    }
}