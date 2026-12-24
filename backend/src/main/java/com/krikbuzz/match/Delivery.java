package com.krikbuzz.match;

import jakarta.persistence.*;

@Entity
@Table(name = "deliveries")
public class Delivery {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    public String matchId;
    public long seq;
    public int game;
    public int innings;
    public int overNo;
    public String battingTeam;
    public int runs;
    public String extra;
    public boolean wicket;
    public int score;
    public int wickets;
    public int legalBalls;
    public Integer target;
    public String commentary;

    public boolean endsInnings() {
        return wickets >= 10 || legalBalls >= 120 || (target != null && score >= target);
    }
}