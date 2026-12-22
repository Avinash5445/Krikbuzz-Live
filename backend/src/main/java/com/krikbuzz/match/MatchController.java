package com.krikbuzz.match;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/matches")
public class MatchController {
    public record MatchView(String id, String teamA, String teamB, String status, long lastSeq, BallView latest) {}

    private final MatchRepository matches;
    private final DeliveryRepository deliveries;
    private final BallService balls;

    public MatchController(MatchRepository matches, DeliveryRepository deliveries, BallService balls) {
        this.matches = matches;
        this.deliveries = deliveries;
        this.balls = balls;
    }

    @GetMapping
    public List<MatchView> list() {
        return matches.findAll().stream().map(m -> {
            BallView last = deliveries.findTopByMatchIdOrderBySeqDesc(m.id).map(BallView::of).orElse(null);
            return new MatchView(m.id, m.teamA, m.teamB, "live", last == null ? 0 : last.seq(), last);
        }).toList();
    }

    @GetMapping("/{id}/balls")
    public Map<String, List<BallView>> since(@PathVariable String id, @RequestParam(defaultValue = "0") long since) {
        if (!matches.existsById(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        return Map.of("balls", deliveries.findByMatchIdAndSeqGreaterThanOrderBySeqAsc(id, since)
                .stream().map(BallView::of).toList());
    }

    /** Admin only, enforced in SecurityConfig. */
    @PostMapping("/{id}/simulate")
    public BallView simulate(@PathVariable String id) {
        return balls.bowl(id);
    }
}