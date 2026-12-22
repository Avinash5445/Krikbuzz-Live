package com.krikbuzz.match;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class BallSimulator {
    private final BallService balls;

    public BallSimulator(BallService balls) {
        this.balls = balls;
    }

    @Scheduled(fixedRate = 2500, initialDelay = 3000)
    public void tick() {
        balls.bowl("demo");
    }
}
