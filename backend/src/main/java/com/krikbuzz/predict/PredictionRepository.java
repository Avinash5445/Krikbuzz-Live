package com.krikbuzz.predict;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PredictionRepository extends JpaRepository<Prediction, Long> {
    boolean existsByUserIdAndMatchIdAndGameAndInningsAndOverNo(
            long userId, String matchId, int game, int innings, int overNo);
    List<Prediction> findByMatchIdAndGameAndInningsAndOverNoAndPointsIsNull(
            String matchId, int game, int innings, int overNo);
}