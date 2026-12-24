package com.byeolnight.repository.log;

import com.byeolnight.entity.log.SiteSecurityEvent;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface SiteSecurityEventRepository extends JpaRepository<SiteSecurityEvent, Long> {

    interface TypeCount {
        SiteSecurityEvent.Type getEventType();
        long getQuantity();
    }

    @Query("""
            select e.eventType as eventType, count(e) as quantity
            from SiteSecurityEvent e
            where e.occurredAt >= :start and e.occurredAt <= :end
            group by e.eventType
            """)
    List<TypeCount> countByType(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("""
            select e from SiteSecurityEvent e
            where e.occurredAt >= :start and e.occurredAt <= :end
            order by e.occurredAt desc, e.id desc
            """)
    List<SiteSecurityEvent> recent(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end,
                                   Pageable pageable);

    @Modifying
    @Query("delete from SiteSecurityEvent e where e.occurredAt < :cutoff")
    int deleteExpired(@Param("cutoff") LocalDateTime cutoff);
}
