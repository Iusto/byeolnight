package com.byeolnight.dto.usage;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** 주소, 검색어, 회원 번호 없이 화면에서 발생한 사건의 종류만 받는다. */
public record UsageEvent(
        @NotNull @Pattern(regexp = "(?i)[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}")
        String visitId,
        @NotNull @Pattern(regexp = "VIEW|PULSE|POST|ISS|OBSERVATORY|MAP") String kind,
        @Size(max = 80) String target,
        @NotNull @Pattern(regexp = "DIRECT|GOOGLE|NAVER|SOCIAL|OTHER") String source,
        @NotNull Boolean member
) {
    @AssertTrue(message = "잘못된 콘텐츠 식별자입니다.")
    public boolean isTargetValid() {
        if ("OBSERVATORY".equals(kind)) {
            return target != null && target.matches("[a-z0-9-]{1,80}");
        }
        if ("POST".equals(kind)) {
            return target != null && target.matches("[1-9][0-9]{0,18}")
                    && (target.length() < 19 || target.compareTo(Long.toString(Long.MAX_VALUE)) <= 0);
        }
        return target == null;
    }
}
