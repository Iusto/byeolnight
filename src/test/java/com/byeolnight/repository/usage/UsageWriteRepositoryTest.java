package com.byeolnight.repository.usage;

import com.byeolnight.dto.usage.UsageEvent;
import com.byeolnight.entity.post.Post;
import com.byeolnight.entity.user.User;
import com.byeolnight.service.usage.UsageCollector;
import com.byeolnight.service.usage.ObservatoryUsageCatalog;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:usagewrite;MODE=MySQL;DATABASE_TO_LOWER=TRUE;NON_KEYWORDS=USER;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver"
})
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({UsageWriteRepository.class, UsageCollector.class, ObservatoryUsageCatalog.class})
class UsageWriteRepositoryTest {
    @Autowired UsageWriteRepository repository;
    @Autowired UsageCollector collector;
    @Autowired JdbcTemplate jdbc;
    @Autowired EntityManager em;

    private static final LocalDateTime START = LocalDateTime.of(2026, 12, 24, 11, 0);

    @Test
    void 실제_목록에_없는_천문대는_기록하지_않는다() {
        String id = UUID.randomUUID().toString();
        collector.collect(new UsageEvent(id, "OBSERVATORY", "unknown-observatory", "DIRECT", false), null, null, 12);
        collector.collect(new UsageEvent(id, "OBSERVATORY", "nowon-cosmos", "DIRECT", false), null, null, 12);
        assertThat(jdbc.queryForList("SELECT target FROM site_content_hit", String.class)).containsExactly("nowon-cosmos");
    }

    @Test
    void 동시각과_역순_요청이나_긴_이탈_시간을_중복_집계하지_않는다() {
        for (int offset : new int[] {0, 60, 60, 180, 100, 200}) {
            repository.touch("one", null, START.plusSeconds(offset), "PC", "EDGE", "NAVER");
        }
        assertThat(jdbc.queryForObject("SELECT active_seconds FROM site_visit", Long.class)).isEqualTo(80L);
        assertThat(jdbc.queryForObject("SELECT last_seen_at FROM site_visit", LocalDateTime.class))
                .isEqualTo(START.plusSeconds(200));
    }

    @Test
    void 같은_방문키여도_회원과_비회원은_분리하고_인증불일치와_중복_콘텐츠를_무시한다() {
        var member = User.builder().id(1L).role(User.Role.USER).build();
        String id = UUID.randomUUID().toString();
        var login = new UsageEvent(id, "ISS", null, "NAVER", true);
        var guest = new UsageEvent(id, "VIEW", null, "DIRECT", false);
        collector.collect(login, null, null, 1);
        collector.collect(login, member.toBuilder().role(User.Role.ADMIN).build(), null, 1);
        collector.collect(login, member.toBuilder().status(User.UserStatus.WITHDRAWN).build(), null, 1);
        collector.collect(guest, member, null, 1);
        collector.collect(guest, null, "Googlebot/1.0", 1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM site_visit", Long.class)).isZero();

        collector.collect(guest, null, "Windows NT Chrome/123 Edg/99", 1);
        collector.collect(login, member, "Android Mobile Chrome/123 SamsungBrowser/12", 1);
        collector.collect(login, member, "Android Mobile Chrome/123 SamsungBrowser/12", 1);
        assertThat(jdbc.queryForList("SELECT browser FROM site_visit ORDER BY id", String.class))
                .containsExactly("EDGE", "SAMSUNG");
        assertThat(jdbc.queryForObject("SELECT device FROM site_visit WHERE user_id = 1", String.class)).isEqualTo("MOBILE");
        assertThat(jdbc.queryForObject("SELECT kind FROM site_content_hit", String.class)).isEqualTo("ISS");
    }

    @Test
    void 과도한_요청은_방문키를_교체해도_같은_회원_한도로_제한된다() {
        var member = User.builder().id(4321L).role(User.Role.USER).build();
        var event = new UsageEvent(UUID.randomUUID().toString(), "VIEW", null, "DIRECT", true);
        for (int index = 0; index < 90; index++) {
            collector.collect(event, member, "Mobile", 1);
        }
        var next = new UsageEvent(UUID.randomUUID().toString(), "MAP", null, "DIRECT", true);
        collector.collect(next, member, "Mobile", 2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM site_visit", Long.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM site_content_hit", Long.class)).isZero();
    }

    @Test
    void 존재하고_보이는_게시글만_반영한다() {
        Post post = Post.builder().title("소식").content("본문").category(Post.Category.NEWS).build();
        em.persist(post);
        em.flush();
        String target = post.getId().toString();
        repository.hit(START, "POST", target);
        post.softDelete();
        em.flush();
        repository.hit(START, "POST", target);
        repository.hit(START, "POST", "9223372036854775807");
        assertThat(jdbc.queryForObject("SELECT target FROM site_content_hit", String.class)).isEqualTo(target);
    }

    @Test
    void 보관_기한이_지난_기록과_탈퇴자만_삭제한다() {
        User former = User.builder().nickname("탈퇴자").email("old@example.com").role(User.Role.USER)
                .status(User.UserStatus.WITHDRAWN).build();
        em.persist(former);
        em.flush();
        repository.touch("former", former.getId(), START, "PC", "EDGE", "DIRECT");
        repository.touch("old", null, START.minusSeconds(1), "PC", "EDGE", "DIRECT");
        repository.touch("new", null, START, "PC", "EDGE", "DIRECT");
        repository.hit(START.minusSeconds(1), "MAP", null);
        repository.hit(START, "ISS", null);
        repository.purge(START);
        assertThat(jdbc.queryForObject("SELECT visit_key FROM site_visit", String.class)).isEqualTo("new");
        assertThat(jdbc.queryForObject("SELECT kind FROM site_content_hit", String.class)).isEqualTo("ISS");
    }

    @Test
    void 매일_한국시간_새벽에_만료된_기록을_정리한다() throws Exception {
        var schedule = UsageCollector.class.getDeclaredMethod("purge").getAnnotation(Scheduled.class);
        assertThat(schedule.zone()).isEqualTo("Asia/Seoul");
        assertThat(CronExpression.parse(schedule.cron()).next(START))
                .isEqualTo(START.plusDays(1).withHour(3).withMinute(15));
    }
}
