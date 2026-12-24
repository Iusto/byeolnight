package com.byeolnight.repository.admin;

import com.byeolnight.dto.admin.UsageReportDto.*;
import com.byeolnight.entity.comment.Comment;
import com.byeolnight.entity.post.Post;
import com.byeolnight.entity.user.User;
import com.byeolnight.service.admin.UsagePeriod;
import com.byeolnight.service.admin.UsageReportService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.mockito.Mockito.CALLS_REAL_METHODS;
import static org.mockito.Mockito.mockStatic;

@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:usage_reports;MODE=MySQL;DATABASE_TO_LOWER=TRUE;NON_KEYWORDS=USER;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver"
})
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@DisplayName("관리자 이용 통계 조회")
class UsageReportRepositoryTest {
    private static final LocalDateTime MONDAY = LocalDate.of(2026, 12, 28).atStartOfDay();
    private static final LocalDateTime SUNDAY = MONDAY.plusDays(6).plusHours(10);

    @Autowired EntityManager em;
    @Autowired DataSource dataSource;
    private JdbcTemplate jdbc;
    private UsageReportService reports;

    @BeforeEach
    void setUp() {
        jdbc = new JdbcTemplate(dataSource);
        reports = new UsageReportService(new UsageReportRepository(new NamedParameterJdbcTemplate(jdbc)));
    }

    @Test
    void 수집_전에는_빈_날짜와_0을_반환하고_잘못된_기간은_거절한다() {
        Summary empty = reports.summary(7, "DAY");
        assertThat(empty.trackingSince()).isNull();
        assertThat(empty.trend()).hasSize(7).allSatisfy(point -> assertThat(point.visits()).isZero());
        assertThat(empty.averageSeconds()).isZero();
        assertThatIllegalArgumentException().isThrownBy(() -> reports.summary(7, "HOUR"));
        assertThatIllegalArgumentException().isThrownBy(() -> reports.content(180));
    }

    @Test
    void 방문과_회원_수_가입_이후_재방문_및_참여자를_구분한다() {
        User existing = user("기존", MONDAY.minusDays(10), User.Role.USER);
        User joined = user("신규", MONDAY, User.Role.USER);
        User reader = user("읽기", MONDAY, User.Role.USER);
        User admin = user("관리", MONDAY, User.Role.ADMIN);
        user("미방문", MONDAY, User.Role.USER);
        Post post = post(existing, "의견");
        Comment comment = Comment.builder().post(post).writer(joined).content("댓글").build();
        em.persist(comment);
        em.flush();
        jdbc.update("UPDATE posts SET created_at = ? WHERE id = ?", MONDAY, post.getId());
        jdbc.update("UPDATE comments SET created_at = ? WHERE id = ?", MONDAY, comment.getId());
        visit(existing, MONDAY.minusSeconds(1));
        visit(existing, MONDAY);
        visit(joined, MONDAY);
        visit(reader, MONDAY.plusHours(3));
        visit(joined, MONDAY.plusDays(1));
        visit(admin, MONDAY);
        visit(null, SUNDAY);
        visit(null, SUNDAY.plusHours(1));

        try (var clock = mockStatic(UsagePeriod.class, CALLS_REAL_METHODS)) {
            clock.when(UsagePeriod::now).thenReturn(SUNDAY);
            Summary summary = reports.summary(7, "DAY");
            assertThat(summary.trackingSince()).isEqualTo(MONDAY.minusSeconds(1));
            assertThat(summary.visits()).isEqualTo(5);
            assertThat(summary.members()).isEqualTo(3);
            assertThat(summary.guests()).isEqualTo(1);
            assertThat(summary.newMembers()).isEqualTo(2);
            assertThat(summary.returningMembers()).isEqualTo(1);
            assertThat(summary.repeatMembers()).isEqualTo(1);
            assertThat(summary.authors()).isEqualTo(2);
            assertThat(summary.signups()).isEqualTo(3);
            assertThat(summary.returnedSignups()).isEqualTo(1);
            assertThat(summary.averageSeconds()).isEqualTo(48);
            assertThat(summary.trend().getFirst()).isEqualTo(new Trend(MONDAY.toLocalDate(), 3, 0, 3));
            assertThat(summary.hours()).contains(new Hour(1, 0, 2), new Hour(7, 10, 1));
            assertThat(summary.devices()).containsExactly(new Breakdown("PC", 4), new Breakdown("MOBILE", 1));
            assertThat(summary.sources()).containsExactly(new Breakdown("NAVER", 5));
            assertThat(summary.browsers()).containsExactly(new Breakdown("CHROME", 5));
        }
    }

    @Test
    void 연말과_월초에_걸친_같은_주의_회원은_한번만_센다() {
        User visitor = user("연말", MONDAY.minusDays(10), User.Role.USER);
        visit(visitor, MONDAY.minusDays(1));
        visit(visitor, MONDAY);
        visit(visitor, MONDAY.plusDays(5));
        try (var clock = mockStatic(UsagePeriod.class, CALLS_REAL_METHODS)) {
            clock.when(UsagePeriod::now).thenReturn(SUNDAY);
            Trend week = new Trend(MONDAY.toLocalDate(), 1, 0, 2);
            assertThat(reports.summary(7, "WEEK").trend()).containsExactly(week);
            Summary month = reports.summary(30, "WEEK");
            assertThat(month.signups()).isZero();
            assertThat(month.trend()).endsWith(
                    new Trend(MONDAY.toLocalDate().minusWeeks(1), 1, 0, 1), week);
            assertThat(reports.summary(30, "MONTH").trend()).containsExactly(
                    new Trend(LocalDate.of(2026, 12, 1), 1, 0, 2),
                    new Trend(LocalDate.of(2027, 1, 1), 1, 0, 1));
        }
    }

    @Test
    void 공개_콘텐츠만_순위에_포함하고_천문대는_열곳으로_제한한다() {
        User writer = user("작성", MONDAY, User.Role.USER);
        Post published = post(writer, "별 관측");
        Post hidden = post(writer, "비공개");
        hidden.blind();
        Post deleted = post(writer, "삭제");
        deleted.softDelete();
        em.flush();
        hit("POST", published.getId().toString());
        hit("POST", published.getId().toString());
        hit("POST", hidden.getId().toString());
        hit("POST", deleted.getId().toString());
        hit("ISS", null);
        hit("MAP", null);
        for (int i = 0; i < 11; i++) hit("OBSERVATORY", "site-" + i);
        hit("OBSERVATORY", "site-7");

        try (var clock = mockStatic(UsagePeriod.class, CALLS_REAL_METHODS)) {
            clock.when(UsagePeriod::now).thenReturn(SUNDAY);
            Content content = reports.content(7);
            assertThat(content.features()).containsExactlyInAnyOrder(new Breakdown("NEWS", 2),
                    new Breakdown("ISS", 1), new Breakdown("MAP", 1), new Breakdown("OBSERVATORY", 12));
            assertThat(content.posts()).containsExactly(new PopularPost(published.getId(), "별 관측", "NEWS", 2));
            assertThat(content.observatories()).hasSize(10).startsWith(new Breakdown("site-7", 2));
        }
    }

    private User user(String nickname, LocalDateTime created, User.Role role) {
        User user = User.builder().email(nickname + "@example.com").nickname(nickname)
                .role(role).createdAt(created).build();
        em.persist(user);
        return user;
    }

    private Post post(User writer, String title) {
        Post post = Post.builder().writer(writer).category(Post.Category.NEWS).title(title).content("내용").build();
        em.persist(post);
        return post;
    }

    private void visit(User user, LocalDateTime start) {
        int seconds = user == null ? 0 : 60;
        jdbc.update("""
                INSERT INTO site_visit (visit_key, user_id, started_at, last_seen_at, active_seconds, device, browser, source)
                VALUES (?, ?, ?, ?, ?, ?, 'CHROME', 'NAVER')
                """, UUID.randomUUID().toString(), user == null ? null : user.getId(), start, start.plusSeconds(seconds),
                seconds, user == null ? "MOBILE" : "PC");
    }

    private void hit(String kind, String target) {
        jdbc.update("INSERT INTO site_content_hit (hit_at, kind, target) VALUES (?, ?, ?)", MONDAY, kind, target);
    }
}
