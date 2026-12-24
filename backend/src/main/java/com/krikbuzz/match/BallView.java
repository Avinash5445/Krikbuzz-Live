package com.krikbuzz.match;

public record BallView(String type, long seq, int game, int innings, int over, String battingTeam,
                       int runs, String extra, boolean wicket, int score, int wickets,
                       String overs, double runRate, Integer target, String commentary) {
    public static BallView of(Delivery d) {
        return new BallView("ball", d.seq, d.game, d.innings, d.overNo, d.battingTeam, d.runs, d.extra,
                d.wicket, d.score, d.wickets, overs(d.legalBalls), runRate(d.score, d.legalBalls), d.target, d.commentary);
    }

    static String overs(int legalBalls) {
        return legalBalls / 6 + "." + legalBalls % 6;
    }

    static double runRate(int score, int legalBalls) {
        return legalBalls == 0 ? 0 : Math.round(score * 600.0 / legalBalls) / 100.0;
    }
}