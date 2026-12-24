package com.byeolnight.service.admin;

import com.byeolnight.dto.admin.UsageSecurityDto;
import com.byeolnight.entity.log.SiteSecurityEvent;
import com.byeolnight.repository.log.SiteSecurityEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/** 인증 또는 차단 처리가 끝난 뒤 별도로 기록해 통계 저장 실패가 인증 결과를 바꾸지 않게 한다. */
@Service
@Slf4j
@RequiredArgsConstructor
public class SecurityEventService {
    private static final int PAGE_SIZE = 20;
    private final SiteSecurityEventRepository repository;

    public void record(SiteSecurityEvent.Type type) {
        try {
            repository.save(new SiteSecurityEvent(type, UsagePeriod.now()));
        } catch (RuntimeException e) {
            log.warn("보안 통계 기록 실패: {}", e.getClass().getSimpleName());
        }
    }

    @Transactional(readOnly = true)
    public UsageSecurityDto report(int days, int page) {
        if (page < 0 || page > Integer.MAX_VALUE / PAGE_SIZE) {
            throw new IllegalArgumentException("올바른 페이지를 지정해주세요.");
        }
        LocalDateTime now = UsagePeriod.now();
        LocalDateTime start = UsagePeriod.start(now, days);
        long failures = 0, abnormal = 0, blocks = 0, total = 0;
        // 자동 차단 등 여러 지표에 해당하는 시도도 이력에는 1건만 남긴다.
        for (var row : repository.countByType(start, now)) {
            var type = row.getEventType();
            long count = row.getQuantity();
            if (type.isFailure()) failures += count;
            if (type.isAbnormal()) abnormal += count;
            if (type.isBlock()) blocks += count;
            total += count;
        }
        var items = repository.recent(start, now, PageRequest.of(page, PAGE_SIZE)).stream()
                .map(UsageSecurityDto.Item::from).toList();
        return new UsageSecurityDto(failures, abnormal, blocks, total, items);
    }

    @Scheduled(cron = "0 20 3 * * *", zone = "Asia/Seoul")
    @Transactional
    public void purgeExpired() {
        repository.deleteExpired(UsagePeriod.now().minusDays(180));
    }
}
