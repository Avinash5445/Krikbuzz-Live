package com.krikbuzz.match;

import com.krikbuzz.predict.PredictionService;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class BallService {
    private final MatchRepository matches;
    private final DeliveryRepository deliveries;

    private final ApplicationEventPublisher events;

    private final PredictionService predictions;

    public BallService(PredictionService predictions, MatchRepository matches, DeliveryRepository deliveries, ApplicationEventPublisher events) {
        this.events = events;
        this.predictions = predictions;
        this.matches = matches;
        this.deliveries = deliveries;
    }

    @Transactional
    public BallView bowl(String matchId) {
        CricketMatch match = matches.lockById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        Delivery prev = deliveries.findTopByMatchIdOrderBySeqDesc(matchId).orElse(null);
        Delivery d = new Delivery();
        d.matchId = matchId;
        d.seq = prev == null ? 1 : prev.seq + 1;

        if (prev == null) {
            d.game = 1;
            d.innings = 1;
        } else if (prev.endsInnings()) {
            d.innings = prev.innings == 1 ? 2 : 1;
            d.game = prev.innings == 2 ? prev.game + 1 : prev.game;
            if (d.innings == 2) d.target = prev.score + 1;
        } else {
            d.game = prev.game;
            d.innings = prev.innings;
            d.target = prev.target;
            d.score = prev.score;
            d.wickets = prev.wickets;
            d.legalBalls = prev.legalBalls;
        }
        d.battingTeam = d.innings == 1 ? match.teamA : match.teamB;
        d.overNo = d.legalBalls / 6 + 1;
        play(d);
        BallView view = BallView.of(deliveries.save(d));
        predictions.settle(d);
        events.publishEvent(new BallEvent(matchId, view)); // delivered after commit
        return view;
    }

    private void play(Delivery d) {
        var random = ThreadLocalRandom.current();
        int roll = random.nextInt(100);
        if (roll < 4) {
            d.extra = "wide";
            d.runs = 1;
        } else if (roll < 6) {
            d.extra = "noball";
            d.runs = 1 + random.nextInt(3);
        } else {
            d.legalBalls++;
            if (roll < 11) {
                d.wicket = true;
                d.wickets++;
            } else {
                int r = random.nextInt(100);
                d.runs = r < 40 ? 0 : r < 70 ? 1 : r < 80 ? 2 : r < 82 ? 3 : r < 93 ? 4 : 6;
            }
        }
        d.score += d.runs;
    }
}