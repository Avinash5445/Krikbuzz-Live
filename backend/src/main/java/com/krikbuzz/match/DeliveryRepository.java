package com.krikbuzz.match;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DeliveryRepository extends JpaRepository<Delivery, Long> {
    Optional<Delivery> findTopByMatchIdOrderBySeqDesc(String matchId);
    List<Delivery> findByMatchIdAndSeqGreaterThanOrderBySeqAsc(String matchId, long seq);

    @Query("select coalesce(sum(d.runs), 0) from Delivery d "
            + "where d.matchId = :match and d.game = :game and d.innings = :innings and d.overNo = :overNo")
    int overRuns(@Param("match") String match, @Param("game") int game,
                 @Param("innings") int innings, @Param("overNo") int over);
}