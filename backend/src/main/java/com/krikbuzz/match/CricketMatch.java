package com.krikbuzz.match;

import jakarta.persistence.*;

@Entity
@Table(name = "matches")
public class CricketMatch {
    @Id public String id;
    @Column(name = "team_a") public String teamA;
    @Column(name = "team_b") public String teamB;
}