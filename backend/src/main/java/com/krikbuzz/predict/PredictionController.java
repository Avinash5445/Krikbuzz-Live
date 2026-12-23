package com.krikbuzz.predict;

import com.krikbuzz.match.MatchRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/matches/{id}")
public class PredictionController {
    public record PredictionRequest(@NotNull @Min(1) @Max(2) Integer innings,
                                    @NotNull @Min(1) @Max(20) Integer over,
                                    @NotNull @Pattern(regexp = "0-5|6-10|11\\+") String bucket) {}
    public record PredictionView(long id, int game, int innings, int over, String bucket, Integer points) {}
    public record Row(int rank, long userId, String name, int points, int exact, int scored) {}

    private final PredictionService service;
    private final MatchRepository matches;
    private final JdbcTemplate jdbc;

    public PredictionController(PredictionService service, MatchRepository matches, JdbcTemplate jdbc) {
        this.service = service;
        this.matches = matches;
        this.jdbc = jdbc;
    }

    @PostMapping("/predictions")
    @ResponseStatus(HttpStatus.CREATED)
    public PredictionView predict(@PathVariable String id, @Valid @RequestBody PredictionRequest req, Principal who) {
        Prediction p = service.place(Long.parseLong(who.getName()), id, req.innings(), req.over(), req.bucket());
        return new PredictionView(p.id, p.game, p.innings, p.overNo, p.bucket, p.points);
    }

    @GetMapping("/leaderboard")
    public Map<String, List<Row>> leaderboard(@PathVariable String id) {
        if (!matches.existsById(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        String sql = """
                SELECT RANK() OVER (ORDER BY SUM(p.points) DESC) AS place, u.id, u.name,
                       SUM(p.points) AS points, COUNT(*) FILTER (WHERE p.points = 10) AS exact, COUNT(*) AS scored
                FROM predictions p JOIN users u ON u.id = p.user_id
                WHERE p.match_id = ? AND p.points IS NOT NULL
                GROUP BY u.id, u.name
                ORDER BY place, u.name
                LIMIT 50
                """;
        return Map.of("leaderboard", jdbc.query(sql, (rs, n) -> new Row(rs.getInt("place"), rs.getLong("id"),
                rs.getString("name"), rs.getInt("points"), rs.getInt("exact"), rs.getInt("scored")), id));
    }
}