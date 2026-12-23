package com.krikbuzz.predict;

import jakarta.persistence.*;

@Entity
@Table(name = "predictions")
public class Prediction {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    public long userId;
    public String matchId;
    public int game;
    public int innings;
    public int overNo;
    public String bucket;
    public Integer points;
}