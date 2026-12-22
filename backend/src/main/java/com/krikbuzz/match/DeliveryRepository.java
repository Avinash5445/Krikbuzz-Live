package com.krikbuzz.match;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DeliveryRepository extends JpaRepository<Delivery, Long> {
    Optional<Delivery> findTopByMatchIdOrderBySeqDesc(String matchId);
    List<Delivery> findByMatchIdAndSeqGreaterThanOrderBySeqAsc(String matchId, long seq);
}
