package com.byeolnight.entity.log;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

/** IP, 회원 정보, 인증 예외 문구를 수집하지 않는 보안 통계용 기록. */
@Entity
@Table(name = "site_security_event", indexes =
        @Index(name = "idx_security_event_time", columnList = "occurred_at, id"))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SiteSecurityEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "occurred_at", nullable = false)
    private LocalDateTime occurredAt;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "event_type", nullable = false, length = 32)
    private Type eventType;

    public SiteSecurityEvent(Type eventType, LocalDateTime occurredAt) {
        this.eventType = eventType;
        this.occurredAt = occurredAt;
    }

    @RequiredArgsConstructor
    @Getter
    public enum Type {
        LOGIN_FAILURE("로그인 실패", "일반 로그인 인증 거절"),
        SOCIAL_FAILURE("로그인 실패", "소셜 로그인 실패"),
        REPEATED_FAILURE("이상 시도", "비밀번호 연속 5회 이상 실패"),
        LOCKED_ACCOUNT("이상 시도", "잠긴 계정으로 로그인 시도"),
        BLOCKED_IP("이상 시도", "차단된 IP에서 로그인 시도"),
        AUTO_BLOCK("IP 차단", "비밀번호 연속 실패로 자동 차단"),
        MANUAL_BLOCK("IP 차단", "관리자 수동 차단"),
        UNBLOCK("차단 해제", "관리자 수동 해제");

        private final String kind;
        private final String detail;

        public boolean isFailure() {
            return this != MANUAL_BLOCK && this != UNBLOCK;
        }

        public boolean isAbnormal() {
            return this == REPEATED_FAILURE || this == LOCKED_ACCOUNT || this == BLOCKED_IP || this == AUTO_BLOCK;
        }

        public boolean isBlock() {
            return this == AUTO_BLOCK || this == MANUAL_BLOCK;
        }
    }
}
