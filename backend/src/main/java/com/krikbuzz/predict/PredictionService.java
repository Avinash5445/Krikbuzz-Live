package com.krikbuzz.predict;

import com.krikbuzz.match.Delivery;
import com.krikbuzz.match.DeliveryRepository;
import com.krikbuzz.match.MatchRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PredictionService {
    private static final List<String> BUCKETS = List.of("0-5", "6-10", "11+");

    private final PredictionRepository predictions;
    private final DeliveryRepository deliveries;
    private final MatchRepository matches;

    public PredictionService(PredictionRepository predictions, DeliveryRepository deliveries, MatchRepository matches) {
        this.predictions = predictions;
        this.deliveries = deliveries;
        this.matches = matches;
    }

    @Transactional
    public Prediction place(long userId, String matchId, int innings, int over, String bucket) {
        // Same row lock as bowling, so an over cannot start while we check it.
        matches.lockById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        Delivery last = deliveries.findTopByMatchIdOrderBySeqDesc(matchId).orElse(null);
        int game = last == null ? 1 : last.game;
        if (last != null && last.innings == 2 && last.endsInnings()) {
            game++;
        } else if (last != null && (innings < last.innings
                || innings == last.innings && (over <= last.overNo || last.endsInnings()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Predictions are locked for that over");
        }
        if (predictions.existsByUserIdAndMatchIdAndGameAndInningsAndOverNo(userId, matchId, game, innings, over)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already predicted that over");
        }
        Prediction p = new Prediction();
        p.userId = userId;
        p.matchId = matchId;
        p.game = game;
        p.innings = innings;
        p.overNo = over;
        p.bucket = bucket;
        return predictions.save(p);
    }

    /** Called inside the bowling transaction after each delivery. */
    public void settle(Delivery d) {
        boolean sixthBall = d.extra == null && d.legalBalls % 6 == 0;
        if (!sixthBall && !d.endsInnings()) return;
        int runs = deliveries.overRuns(d.matchId, d.game, d.innings, d.overNo);
        int actual = runs <= 5 ? 0 : runs <= 10 ? 1 : 2;
        for (Prediction p : predictions.findByMatchIdAndGameAndInningsAndOverNoAndPointsIsNull(
                d.matchId, d.game, d.innings, d.overNo)) {
            int off = Math.abs(BUCKETS.indexOf(p.bucket) - actual);
            p.points = off == 0 ? 10 : off == 1 ? 3 : 0;
        }
    }
}