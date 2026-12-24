package com.byeolnight.dto.admin;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** 개인별 식별 정보를 포함하지 않는 관리자용 이용 통계. */
public final class UsageReportDto {
    private UsageReportDto() {}

    public record Summary(LocalDateTime asOf, LocalDateTime trackingSince, long members, long guests, long visits,
                          long newMembers, long returningMembers, long repeatMembers, long averageSeconds, long authors,
                          long signups, long returnedSignups, List<Trend> trend, List<Breakdown> devices,
                          List<Breakdown> browsers, List<Breakdown> sources, List<Hour> hours) {}

    public record Trend(LocalDate date, long members, long guests, long visits) {}

    public record Breakdown(String label, long count) {}

    public record Hour(int day, int hour, long count) {}

    public record Content(List<Breakdown> features, List<PopularPost> posts, List<Breakdown> observatories) {}

    public record PopularPost(long postId, String title, String category, long count) {}
}
