package com.byeolnight.service.usage;

import com.byeolnight.dto.usage.UsageEvent;
import com.byeolnight.entity.user.User;
import com.byeolnight.repository.usage.UsageWriteRepository;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Pattern;

/** 공개 수집 요청이 검증과 중복 확인을 통과한 경우에만 쓰기 트랜잭션을 연다. */
@Service
@RequiredArgsConstructor
public class UsageCollector {
    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final Pattern AUTOMATED = Pattern.compile("bot|spider|crawler|headless|lighthouse|k6/|curl/|wget/");
    private final UsageWriteRepository repository;
    private final ObservatoryUsageCatalog observatories;
    private final TransactionTemplate transactions;

    private final Cache<String, AtomicInteger> requests = Caffeine.newBuilder()
            .maximumSize(10_000).expireAfterWrite(Duration.ofMinutes(1)).build();
    private final Cache<String, Boolean> recent = Caffeine.newBuilder()
            .maximumSize(20_000).expireAfterWrite(Duration.ofSeconds(3)).build();

    public void collect(UsageEvent event, User user, String userAgent, int networkBucket) {
        // 세션 만료 직후 회원 방문이 비회원 방문으로 한 번 더 잡히지 않게 한다.
        if (event.member() != (user != null)) return;
        if (user != null && (user.getId() == null || user.getRole() != User.Role.USER
                || user.getStatus() != User.UserStatus.ACTIVE)) return;

        String ua = userAgent == null ? "" : userAgent.toLowerCase(Locale.ROOT);
        if (AUTOMATED.matcher(ua).find()) return;
        Long userId = user == null ? null : user.getId();
        String bucket = user == null ? "net:" + networkBucket : "user:" + userId;
        // 공유 네트워크에서 여러 비회원이 동시에 방문할 수 있다.
        if (requests.get(bucket, k -> new AtomicInteger()).incrementAndGet() > (user == null ? 240 : 90)) return;
        if ("OBSERVATORY".equals(event.kind()) && !observatories.contains(event.target())) return;

        LocalDateTime now = LocalDateTime.now(KST).withNano(0);
        String key = now.toLocalDate() + ":" + (user == null ? "guest" : userId) + ":"
                + event.visitId().toLowerCase(Locale.ROOT);
        String duplicateKey = key + ":" + event.kind() + ":" + event.target();
        if (recent.asMap().putIfAbsent(duplicateKey, true) != null) return;

        transactions.executeWithoutResult(status -> {
            repository.touch(key, userId, now, device(ua), browser(ua), event.source());
            switch (event.kind()) {
                case "POST", "ISS", "MAP", "OBSERVATORY" -> repository.hit(now, event.kind(), event.target());
            }
        });
    }

    @Scheduled(cron = "0 15 3 * * *", zone = "Asia/Seoul")
    @Transactional
    public void purge() {
        repository.purge(LocalDateTime.now(KST).minusDays(180));
    }

    private static String device(String ua) {
        if (ua.contains("ipad") || ua.contains("tablet") ||
                (ua.contains("android") && !ua.contains("mobile"))) return "TABLET";
        if (ua.contains("mobile") || ua.contains("iphone") || ua.contains("android")) return "MOBILE";
        if (ua.contains("windows") || ua.contains("macintosh") || ua.contains("linux") || ua.contains("cros")) return "PC";
        return "OTHER";
    }

    private static String browser(String ua) {
        if (ua.contains("samsungbrowser/")) return "SAMSUNG";
        if (ua.contains("edg/") || ua.contains("edga/") || ua.contains("edgios/") || ua.contains("edge/")) return "EDGE";
        if (ua.contains("firefox/") || ua.contains("fxios/")) return "FIREFOX";
        if (ua.contains("chrome/") || ua.contains("crios/")) return "CHROME";
        if (ua.contains("safari/")) return "SAFARI";
        return "OTHER";
    }
}
