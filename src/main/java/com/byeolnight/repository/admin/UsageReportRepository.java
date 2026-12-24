package com.byeolnight.repository.admin;

import com.byeolnight.dto.admin.UsageReportDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** 원본 방문 목록을 전송하지 않고 기간별 순회원 수와 익명 방문 건수를 DB에서 집계한다. */
@Repository
@RequiredArgsConstructor
public class UsageReportRepository {
    private final NamedParameterJdbcTemplate jdbc;

    private static final String VISITS = """
             FROM site_visit v LEFT JOIN `user` u ON u.id = v.user_id
            WHERE v.started_at BETWEEN :start AND :now
              AND (v.user_id IS NULL OR (u.role = 'USER' AND u.status <> 'WITHDRAWN'))
            """;
    private static final RowMapper<Breakdown> BREAKDOWN = (rs, row) ->
            new Breakdown(rs.getString(1), rs.getLong(2));

    private static MapSqlParameterSource range(LocalDateTime start, LocalDateTime now) {
        return new MapSqlParameterSource("start", start).addValue("now", now);
    }

    public record Totals(LocalDateTime trackingSince, long members, long guests, long visits,
                         long newMembers, long repeatMembers, long averageSeconds, long authors) {}

    public Totals totals(LocalDateTime start, LocalDateTime now) {
        return jdbc.queryForObject("""
                SELECT (SELECT MIN(started_at) FROM site_visit),
                       COUNT(m.user_id), COALESCE(SUM(CASE WHEN m.user_id IS NULL THEN m.sessions END), 0),
                       COALESCE(SUM(m.sessions), 0),
                       COUNT(CASE WHEN m.created_at BETWEEN :start AND :now THEN m.user_id END),
                       COUNT(CASE WHEN m.sessions >= 2 THEN m.user_id END),
                       COALESCE(ROUND(SUM(m.duration_sec) / SUM(m.sessions)), 0),
                       COUNT(CASE WHEN
                           EXISTS (SELECT 1 FROM posts p WHERE p.writer_id = m.user_id AND p.is_deleted = FALSE
                                     AND p.created_at BETWEEN :start AND :now)
                           OR EXISTS (SELECT 1 FROM comments c WHERE c.writer_id = m.user_id AND c.deleted = FALSE
                                     AND c.created_at BETWEEN :start AND :now)
                           THEN m.user_id END)
                FROM (
                   SELECT v.user_id, u.created_at, COUNT(*) AS sessions, SUM(v.active_seconds) AS duration_sec
                """ + VISITS + " GROUP BY v.user_id, u.created_at) m", range(start, now), (rs, row) ->
                new Totals(rs.getObject(1, LocalDateTime.class), rs.getLong(2), rs.getLong(3), rs.getLong(4),
                        rs.getLong(5), rs.getLong(6), rs.getLong(7), rs.getLong(8)));
    }

    public record Signups(long count, long returned) {}

    public Signups signups(LocalDateTime start, LocalDateTime now) {
        return jdbc.queryForObject("""
                SELECT COUNT(*), COUNT(CASE WHEN EXISTS (
                    SELECT 1 FROM site_visit v WHERE v.user_id = u.id AND v.started_at BETWEEN :start AND :now
                       AND CAST(v.started_at AS DATE) > CAST(u.created_at AS DATE)
                ) THEN 1 END)
                FROM `user` u
                WHERE u.role = 'USER' AND u.status = 'ACTIVE' AND u.created_at BETWEEN :start AND :now
                """, range(start, now), (rs, row) -> new Signups(rs.getLong(1), rs.getLong(2)));
    }

    public Map<LocalDate, Trend> trend(LocalDateTime start, LocalDateTime now, List<LocalDate> dates, boolean daily) {
        var params = range(start, now);
        String bucket = daily ? "CAST(v.started_at AS DATE)" : calendarBucket(dates, params);
        String sql = "SELECT " + bucket + """
                 AS period_start, COUNT(DISTINCT v.user_id), COUNT(*) - COUNT(v.user_id), COUNT(*)
                """ + VISITS + " GROUP BY period_start";
        return jdbc.query(sql, params, (rs, row) -> new Trend(
                rs.getObject(1, LocalDate.class), rs.getLong(2), rs.getLong(3), rs.getLong(4)))
                .stream().collect(Collectors.toMap(Trend::date, Function.identity()));
    }

    // 주·월 순회원은 일별 합계와 다르다. DB별 주차 규칙에 의존하지 않고 실제 달력 경계(최대 14개)로 묶는다.
    private String calendarBucket(List<LocalDate> dates, MapSqlParameterSource params) {
        params.addValue("day0", dates.getFirst());
        if (dates.size() == 1) return "CAST(:day0 AS DATE)";
        StringBuilder sql = new StringBuilder("CASE");
        for (int i = 1; i < dates.size(); i++) {
            params.addValue("day" + i, dates.get(i));
            sql.append(" WHEN v.started_at < :day").append(i)
                    .append(" THEN CAST(:day").append(i - 1).append(" AS DATE)");
        }
        return sql.append(" ELSE CAST(:day").append(dates.size() - 1).append(" AS DATE) END").toString();
    }

    public List<Breakdown> devices(LocalDateTime start, LocalDateTime now) {
        return breakdown("v.device", start, now);
    }

    public List<Breakdown> browsers(LocalDateTime start, LocalDateTime now) {
        return breakdown("v.browser", start, now);
    }

    public List<Breakdown> sources(LocalDateTime start, LocalDateTime now) {
        return breakdown("v.source", start, now);
    }

    private List<Breakdown> breakdown(String column, LocalDateTime start, LocalDateTime now) {
        String sql = "SELECT " + column + " AS dimension_name, COUNT(*)" + VISITS
                + " GROUP BY dimension_name ORDER BY COUNT(*) DESC, dimension_name";
        return jdbc.query(sql, range(start, now), BREAKDOWN);
    }

    public List<Hour> hours(LocalDateTime start, LocalDateTime now) {
        return jdbc.query("""
                SELECT MOD(DAYOFWEEK(v.started_at) + 5, 7) + 1 AS iso_day,
                       HOUR(v.started_at) AS hour_of_day, COUNT(*)
                """ + VISITS + " GROUP BY iso_day, hour_of_day ORDER BY iso_day, hour_of_day",
                range(start, now), (rs, row) -> new Hour(rs.getInt(1), rs.getInt(2), rs.getLong(3)));
    }

    // 게시글 ID만 숫자로 변환한다. 천문대의 문자 ID는 변환하지 않고, 비공개 글은 모든 순위에서 뺀다.
    private static final String PUBLIC_CONTENT = """
              FROM site_content_hit h LEFT JOIN posts p
                ON p.id = CAST(CASE WHEN h.kind = 'POST' THEN h.target END AS DECIMAL(19, 0))
               AND p.is_deleted = FALSE AND p.blinded = FALSE
             WHERE h.hit_at BETWEEN :start AND :now
            """;

    public List<Breakdown> features(LocalDateTime start, LocalDateTime now) {
        return jdbc.query("""
                SELECT CASE WHEN h.kind = 'POST' THEN CONCAT('', p.category) ELSE h.kind END AS feature, COUNT(*)
                """ + PUBLIC_CONTENT + """
                AND (p.id IS NOT NULL OR h.kind IN ('ISS', 'MAP', 'OBSERVATORY'))
                GROUP BY feature ORDER BY COUNT(*) DESC, feature
                """, range(start, now), BREAKDOWN);
    }

    public List<PopularPost> posts(LocalDateTime start, LocalDateTime now) {
        return jdbc.query("SELECT p.id, p.title, p.category, COUNT(*)" + PUBLIC_CONTENT + """
                AND h.kind = 'POST' AND p.id IS NOT NULL
                GROUP BY p.id, p.title, p.category ORDER BY COUNT(*) DESC, p.id LIMIT 10
                """, range(start, now), (rs, row) ->
                new PopularPost(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getLong(4)));
    }

    public List<Breakdown> observatories(LocalDateTime start, LocalDateTime now) {
        return jdbc.query("""
                SELECT h.target, COUNT(*) FROM site_content_hit h
                WHERE h.hit_at BETWEEN :start AND :now AND h.kind = 'OBSERVATORY' AND h.target IS NOT NULL
                GROUP BY h.target ORDER BY COUNT(*) DESC, h.target LIMIT 10
                """, range(start, now), BREAKDOWN);
    }
}
