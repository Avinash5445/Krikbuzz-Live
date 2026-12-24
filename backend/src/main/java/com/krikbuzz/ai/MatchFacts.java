package com.krikbuzz.ai;

import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Every statistic the AI features use comes from these two queries. */
@Component
public class MatchFacts {
    public record Innings(int game, int innings, String team, int runs, int wickets, int legalBalls,
                          int fours, int sixes, int dots, int extras, Integer target,
                          int bestOver, int bestOverRuns, int lastOver, int lastOverRuns) {
        String overs() { return legalBalls / 6 + "." + legalBalls % 6; }
    }

    private final JdbcTemplate jdbc;

    public MatchFacts(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Innings> innings(String matchId, int game, int innings) {
        var overs = jdbc.query("""
                SELECT over_no, SUM(runs) AS runs FROM deliveries
                WHERE match_id = ? AND game = ? AND innings = ? GROUP BY over_no ORDER BY over_no
                """, (rs, n) -> new int[] {rs.getInt(1), rs.getInt(2)}, matchId, game, innings);
        if (overs.isEmpty()) return Optional.empty();
        int[] best = overs.stream().reduce((a, b) -> b[1] > a[1] ? b : a).orElseThrow();
        int[] last = overs.get(overs.size() - 1);
        return jdbc.query("""
                SELECT batting_team, SUM(runs), COUNT(*) FILTER (WHERE wicket),
                       COUNT(*) FILTER (WHERE extra IS NULL),
                       COUNT(*) FILTER (WHERE extra IS NULL AND runs = 4),
                       COUNT(*) FILTER (WHERE extra IS NULL AND runs = 6),
                       COUNT(*) FILTER (WHERE extra IS NULL AND runs = 0 AND NOT wicket),
                       COUNT(*) FILTER (WHERE extra IS NOT NULL), MAX(target)
                FROM deliveries WHERE match_id = ? AND game = ? AND innings = ? GROUP BY batting_team
                """, (rs, n) -> new Innings(game, innings, rs.getString(1), rs.getInt(2), rs.getInt(3), rs.getInt(4),
                rs.getInt(5), rs.getInt(6), rs.getInt(7), rs.getInt(8), (Integer) rs.getObject(9),
                best[0], best[1], last[0], last[1]), matchId, game, innings).stream().findFirst();
    }
}