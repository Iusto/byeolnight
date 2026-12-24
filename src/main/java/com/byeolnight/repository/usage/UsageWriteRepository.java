package com.byeolnight.repository.usage;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;

@Repository
@RequiredArgsConstructor
public class UsageWriteRepository {

    private final JdbcTemplate jdbc;

    public void touch(String key, Long userId, LocalDateTime now, String device, String browser, String source) {
        // 같은 방문의 동시 요청은 유일 키로 직렬화한다. 60초 활동 신호의 지연을 30초까지 허용한다.
        // 활동 시간 계산 후 마지막 시각을 갱신해야 동일 구간이 두 번 더해지지 않는다.
        jdbc.update("""
                INSERT INTO site_visit
                    (visit_key, user_id, started_at, last_seen_at, active_seconds, device, browser, source)
                VALUES (?, ?, ?, ?, 0, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    active_seconds = active_seconds + CASE
                        WHEN TIMESTAMPDIFF(SECOND, last_seen_at, ?) BETWEEN 1 AND 90
                        THEN TIMESTAMPDIFF(SECOND, last_seen_at, ?) ELSE 0 END,
                    last_seen_at = GREATEST(last_seen_at, ?)
                """, key, userId, now, now, device, browser, source, now, now, now);
    }

    public void hit(LocalDateTime now, String kind, String target) {
        if ("POST".equals(kind)) {
            jdbc.update("""
                    INSERT INTO site_content_hit (hit_at, kind, target)
                    SELECT ?, 'POST', ? FROM posts WHERE id = ? AND is_deleted = FALSE AND blinded = FALSE
                    """, now, target, Long.parseLong(target));
        } else {
            jdbc.update("INSERT INTO site_content_hit (hit_at, kind, target) VALUES (?, ?, ?)", now, kind, target);
        }
    }

    public void purge(LocalDateTime cutoff) {
        jdbc.update("DELETE FROM site_content_hit WHERE hit_at < ?", cutoff);
        jdbc.update("DELETE FROM site_visit WHERE started_at < ?", cutoff);
        jdbc.update("DELETE FROM site_visit WHERE user_id IN (SELECT id FROM `user` WHERE status = 'WITHDRAWN')");
    }
}
