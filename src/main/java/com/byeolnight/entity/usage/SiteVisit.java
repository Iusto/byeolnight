package com.byeolnight.entity.usage;

import com.byeolnight.entity.common.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/** 방문 단위로 한 행을 유지한다. 회원 식별자는 인증된 회원에게만 있다. */
@Entity
@Table(name = "site_visit",
        uniqueConstraints = @UniqueConstraint(name = "uk_site_visit_key", columnNames = "visit_key"),
        indexes = {
                @Index(name = "idx_visit_started", columnList = "started_at"),
                @Index(name = "idx_visit_latest", columnList = "last_seen_at, user_id"),
                @Index(name = "idx_visit_member", columnList = "user_id, started_at")
        })
@AttributeOverride(name = "createdAt", column = @Column(name = "started_at", nullable = false))
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SiteVisit extends BaseTimeEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "visit_key", nullable = false, length = 100)
    private String visitKey;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "last_seen_at", nullable = false)
    private LocalDateTime lastSeenAt;

    @Column(name = "active_seconds", nullable = false)
    private long activeSeconds;

    @Column(nullable = false, length = 16)
    private String device;

    @Column(nullable = false, length = 16)
    private String browser;

    @Column(nullable = false, length = 16)
    private String source;
}
