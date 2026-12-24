package com.byeolnight.repository.admin;

import com.byeolnight.dto.admin.MemberUsage.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Repository
@RequiredArgsConstructor
public class MemberUsageRepository {
    private final NamedParameterJdbcTemplate jdbc;

    private static final String MEMBER_VISITS = """
            FROM site_visit v JOIN `user` u ON u.id = v.user_id
            WHERE u.role = 'USER' AND u.status <> 'WITHDRAWN'
            """;

    // 같은 회원이 여러 탭을 사용해도 가장 최근 방문의 기기·브라우저 한 쌍만 표시한다.
    private static final String LATEST = """
            SELECT u.id AS user_id, u.nickname, v.last_seen_at, v.device, v.browser,
                   ROW_NUMBER() OVER (PARTITION BY u.id ORDER BY v.last_seen_at DESC, v.id DESC) AS visit_rank
            """;

    public Live live(LocalDateTime now) {
        var params = Map.of("since", now.minusMinutes(5));
        String filter = " AND v.last_seen_at >= :since";
        long guests = count("SELECT COUNT(*) FROM site_visit WHERE last_seen_at >= :since AND user_id IS NULL", params);
        long members = count("SELECT COUNT(DISTINCT u.id) " + MEMBER_VISITS + filter, params);
        List<Recent> recent = jdbc.query("SELECT * FROM (" + LATEST + MEMBER_VISITS + filter + """
                ) ranked WHERE visit_rank = 1 ORDER BY last_seen_at DESC, user_id DESC LIMIT 20
                """, params, (rs, row) -> new Recent(rs.getLong("user_id"), rs.getString("nickname"),
                rs.getObject("last_seen_at", LocalDateTime.class), rs.getString("device"), rs.getString("browser")));
        return new Live(now, members, guests, recent);
    }

    public Page<Member> members(LocalDateTime start, LocalDateTime activeSince, String q, long offset) {
        var params = Map.of("start", start, "q", q, "offset", offset);
        String filtered = MEMBER_VISITS + " AND v.started_at >= :start AND LOCATE(:q, LOWER(u.nickname)) > 0";
        long total = count("SELECT COUNT(DISTINCT u.id) " + filtered, params);
        // 하루 안의 여러 세션은 각각 방문으로, 방문일은 하루로 집계한다.
        String sql = """
                SELECT ranked.*, totals.visits, totals.visit_days FROM (
                """ + LATEST + filtered + """
                ) ranked JOIN (
                  SELECT v.user_id, COUNT(*) AS visits, COUNT(DISTINCT CAST(v.started_at AS DATE)) AS visit_days
                """ + filtered + """
                  GROUP BY v.user_id
                ) totals ON ranked.user_id = totals.user_id
                WHERE ranked.visit_rank = 1 ORDER BY ranked.last_seen_at DESC, ranked.user_id DESC
                LIMIT 20 OFFSET :offset
                """;
        return new Page<>(total, jdbc.query(sql, params, (rs, row) -> {
            LocalDateTime lastSeen = rs.getObject("last_seen_at", LocalDateTime.class);
            return new Member(rs.getLong("user_id"), rs.getString("nickname"), rs.getLong("visits"),
                    rs.getLong("visit_days"), lastSeen, rs.getString("device"), rs.getString("browser"),
                    !lastSeen.isBefore(activeSince));
        }));
    }

    public Page<Visit> visits(long userId, LocalDateTime start, long offset) {
        var params = Map.of("start", start, "userId", userId, "offset", offset);
        String filtered = MEMBER_VISITS + " AND v.started_at >= :start AND v.user_id = :userId";
        long total = count("SELECT COUNT(*) " + filtered, params);
        List<Visit> items = jdbc.query("""
                SELECT v.started_at, v.last_seen_at, v.active_seconds, v.device, v.browser, v.source
                """ + filtered + " ORDER BY v.started_at DESC, v.id DESC LIMIT 20 OFFSET :offset",
                params, (rs, row) -> new Visit(rs.getObject("started_at", LocalDateTime.class),
                        rs.getObject("last_seen_at", LocalDateTime.class), rs.getLong("active_seconds"),
                        rs.getString("device"), rs.getString("browser"), rs.getString("source")));
        return new Page<>(total, items);
    }

    public InactivePage inactive(LocalDateTime cutoff, String q, long offset) {
        LocalDateTime since = jdbc.queryForObject("SELECT MIN(started_at) FROM site_visit", Map.of(), LocalDateTime.class);
        if (since == null || since.isAfter(cutoff)) {
            return new InactivePage(0, List.of(), since);
        }

        var params = Map.of("cutoff", cutoff, "q", q, "offset", offset);
        String filtered = """
                FROM `user` u
                WHERE u.role = 'USER' AND u.status = 'ACTIVE' AND u.created_at <= :cutoff
                  AND LOCATE(:q, LOWER(u.nickname)) > 0
                  AND NOT EXISTS (SELECT 1 FROM site_visit v WHERE v.user_id = u.id AND v.last_seen_at >= :cutoff)
                """;
        long total = count("SELECT COUNT(*) " + filtered, params);
        List<Inactive> items = jdbc.query("""
                SELECT u.id, u.nickname, u.created_at,
                       (SELECT MAX(v.last_seen_at) FROM site_visit v WHERE v.user_id = u.id) AS last_seen_at
                """ + filtered + " ORDER BY u.created_at, u.id LIMIT 20 OFFSET :offset",
                params, (rs, row) -> new Inactive(rs.getLong("id"), rs.getString("nickname"),
                        rs.getObject("created_at", LocalDateTime.class), rs.getObject("last_seen_at", LocalDateTime.class)));
        return new InactivePage(total, items, since);
    }

    public void deleteForWithdrawal(long userId) {
        jdbc.update("DELETE FROM site_visit WHERE user_id = :userId", Map.of("userId", userId));
    }

    private long count(String sql, Map<String, ?> params) {
        return jdbc.queryForObject(sql, params, Long.class);
    }
}
