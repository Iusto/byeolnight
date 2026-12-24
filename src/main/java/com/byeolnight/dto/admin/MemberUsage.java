package com.byeolnight.dto.admin;

import java.time.LocalDateTime;
import java.util.List;

/** 관리자 통계 전용 응답. 방문 식별자와 인증 정보는 포함하지 않는다. */
public final class MemberUsage {
    private MemberUsage() {}

    public record Live(LocalDateTime asOf, long members, long guests, List<Recent> recent) {}
    public record Recent(long userId, String nickname, LocalDateTime lastSeenAt, String device, String browser) {}
    public record Page<T>(long total, List<T> items) {}
    public record Member(long userId, String nickname, long visits, long visitDays,
                         LocalDateTime lastSeenAt, String device, String browser, boolean active) {}
    public record Visit(LocalDateTime startedAt, LocalDateTime lastSeenAt, long activeSeconds,
                        String device, String browser, String source) {}
    public record InactivePage(long total, List<Inactive> items, LocalDateTime trackingSince) {}
    public record Inactive(long userId, String nickname, LocalDateTime createdAt, LocalDateTime lastSeenAt) {}
}
