package com.byeolnight.service.admin;

import com.byeolnight.dto.admin.MemberUsage.*;
import com.byeolnight.repository.admin.MemberUsageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Locale;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MemberUsageService {
    private final MemberUsageRepository repository;

    public Live live() {
        return repository.live(UsagePeriod.now());
    }

    public Page<Member> members(int days, String q, int page) {
        LocalDateTime now = UsagePeriod.now();
        return repository.members(UsagePeriod.start(now, days), now.minusMinutes(5), search(q), offset(page));
    }

    public Page<Visit> visits(long userId, int days, int page) {
        if (userId <= 0) {
            throw new IllegalArgumentException("회원 번호를 확인해 주세요.");
        }
        return repository.visits(userId, UsagePeriod.start(UsagePeriod.now(), days), offset(page));
    }

    public InactivePage inactive(int threshold, String q, int page) {
        UsagePeriod.validateDays(threshold);
        return repository.inactive(UsagePeriod.now().minusDays(threshold), search(q), offset(page));
    }

    private static String search(String q) {
        if (q.length() > 50) {
            throw new IllegalArgumentException("검색어는 50자 이내로 입력해 주세요.");
        }
        return q.strip().toLowerCase(Locale.ROOT);
    }

    private static long offset(int page) {
        if (page < 0) {
            throw new IllegalArgumentException("페이지 번호를 확인해 주세요.");
        }
        return page * 20L;
    }
}
