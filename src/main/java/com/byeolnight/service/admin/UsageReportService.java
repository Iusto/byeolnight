package com.byeolnight.service.admin;

import com.byeolnight.dto.admin.UsageReportDto.*;
import com.byeolnight.repository.admin.UsageReportRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.time.temporal.TemporalAdjusters;
import java.util.List;

/** 모든 지표를 같은 시각에 마감하고 방문이 없는 날짜도 차트에 남긴다. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UsageReportService {
    private final UsageReportRepository reports;

    public Summary summary(int days, String interval) {
        LocalDateTime now = UsagePeriod.now();
        LocalDateTime start = UsagePeriod.start(now, days);
        List<LocalDate> dates = dates(start.toLocalDate(), now.toLocalDate(), interval);
        var totals = reports.totals(start, now);
        // 수집을 시작하기 전에 가입한 회원을 재방문율의 분모에 넣지 않는다.
        var since = totals.trackingSince();
        var signups = since == null ? new UsageReportRepository.Signups(0, 0)
                : reports.signups(since.isAfter(start) ? since : start, now);
        var trend = reports.trend(start, now, dates, "DAY".equals(interval));
        return new Summary(now, totals.trackingSince(), totals.members(), totals.guests(), totals.visits(),
                totals.newMembers(), totals.members() - totals.newMembers(), totals.repeatMembers(), totals.averageSeconds(),
                totals.authors(), signups.count(), signups.returned(),
                dates.stream().map(d -> trend.getOrDefault(d, new Trend(d, 0, 0, 0))).toList(),
                reports.devices(start, now), reports.browsers(start, now), reports.sources(start, now),
                reports.hours(start, now));
    }

    private List<LocalDate> dates(LocalDate start, LocalDate today, String interval) {
        LocalDate end = today.plusDays(1);
        return switch (interval) {
            case "DAY" -> start.datesUntil(end).toList();
            case "WEEK" -> start.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
                    .datesUntil(end, Period.ofWeeks(1)).toList();
            case "MONTH" -> start.withDayOfMonth(1).datesUntil(end, Period.ofMonths(1)).toList();
            default -> throw new IllegalArgumentException("집계 단위는 DAY, WEEK, MONTH 중에서 선택해 주세요.");
        };
    }

    public Content content(int days) {
        LocalDateTime now = UsagePeriod.now();
        LocalDateTime start = UsagePeriod.start(now, days);
        return new Content(reports.features(start, now), reports.posts(start, now), reports.observatories(start, now));
    }
}
