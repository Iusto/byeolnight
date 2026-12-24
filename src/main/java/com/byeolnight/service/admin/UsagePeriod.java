package com.byeolnight.service.admin;

import java.time.LocalDateTime;
import java.time.ZoneId;

/** 모든 통계 탭은 한국 날짜 기준으로 오늘을 포함한다. */
public final class UsagePeriod {
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private UsagePeriod() {}

    public static LocalDateTime now() {
        return LocalDateTime.now(SEOUL);
    }

    public static LocalDateTime start(LocalDateTime now, int days) {
        validateDays(days);
        return now.toLocalDate().minusDays(days - 1L).atStartOfDay();
    }

    public static void validateDays(int days) {
        if (days != 7 && days != 30 && days != 90) {
            throw new IllegalArgumentException("기간은 7일, 30일, 90일 중에서 선택해 주세요.");
        }
    }
}
