package com.byeolnight.repository.admin;

import com.byeolnight.dto.admin.MemberUsage.*;
import com.byeolnight.entity.user.User;
import com.byeolnight.service.admin.UsagePeriod;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:usage_members;MODE=MySQL;DATABASE_TO_LOWER=TRUE;NON_KEYWORDS=USER;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver"
})
@Import(MemberUsageRepository.class)
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class MemberUsageRepositoryTest {
    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 24, 17, 0);
    @Autowired MemberUsageRepository repository;
    @Autowired TestEntityManager em;
    @Autowired JdbcTemplate jdbc;

    private long account(String name, LocalDateTime created, User.Role role, User.UserStatus status) {
        return em.persistAndFlush(User.builder().nickname(name).email(name + "@example.test")
                .role(role).status(status).createdAt(created).build()).getId();
    }

    private long member(String name) {
        return account(name, NOW.minusDays(100), User.Role.USER, User.UserStatus.ACTIVE);
    }

    private void visit(Long id, LocalDateTime last, String device) {
        jdbc.update("""
                INSERT INTO site_visit(visit_key, user_id, started_at, last_seen_at, active_seconds, device, browser, source)
                VALUES (?, ?, ?, ?, 60, ?, 'EDGE', 'DIRECT')
                """, UUID.randomUUID().toString(), id, last.minusMinutes(1), last, device);
    }

    @Test
    void 실시간_다중탭_중복제거와_기간별_방문일수() {
        long user = member("Star별");
        long other = member("밤하늘");
        long deleted = account("탈퇴", NOW.minusDays(12), User.Role.USER, User.UserStatus.WITHDRAWN);
        long admin = account("운영자", NOW.minusDays(12), User.Role.ADMIN, User.UserStatus.ACTIVE);
        visit(user, NOW.minusDays(7), "PC");
        visit(user, NOW.minusDays(2), "PC");
        visit(user, NOW.minusMinutes(5), "PC");
        visit(user, NOW.minusMinutes(5), "MOBILE");
        visit(other, NOW.minusMinutes(5).minusSeconds(1), "PC");
        visit(null, NOW.minusMinutes(5), "MOBILE");
        visit(null, NOW.minusMinutes(6), "PC");
        visit(deleted, NOW, "PC");
        visit(admin, NOW, "PC");

        Live live = repository.live(NOW);
        assertThat(live.members()).isEqualTo(1);
        assertThat(live.guests()).isEqualTo(1);
        assertThat(live.recent()).containsExactly(new Recent(user, "Star별", NOW.minusMinutes(5), "MOBILE", "EDGE"));

        var start = UsagePeriod.start(NOW, 7);
        assertThat(start).isEqualTo(NOW.toLocalDate().minusDays(6).atStartOfDay());
        assertThat(repository.members(start, NOW.minusMinutes(5), "", 0).total()).isEqualTo(2);
        var result = repository.members(start, NOW.minusMinutes(5), "tar", 0);
        assertThat(result.items()).containsExactly(new Member(user, "Star별", 3, 2, NOW.minusMinutes(5),
                "MOBILE", "EDGE", true));
        assertThat(repository.members(start, NOW.minusMinutes(5), "%", 0).total()).isZero();
        assertThat(repository.visits(deleted, start, 0).total()).isZero();
        assertThat(repository.visits(admin, start, 0).total()).isZero();
        assertThat(repository.visits(user, start, 0).items()).extracting(Visit::device)
                .containsExactly("MOBILE", "PC", "PC");
        assertThatThrownBy(() -> UsagePeriod.start(NOW, 365)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void 방문을_충분히_관측하기_전에는_미접속으로_간주하지_않는다() {
        long old = member("초승달");
        long active = member("보름달");
        long noRecord = member("은하수");
        account("신규", NOW.minusDays(1), User.Role.USER, User.UserStatus.ACTIVE);
        account("운영자", NOW.minusDays(120), User.Role.ADMIN, User.UserStatus.ACTIVE);
        account("중지", NOW.minusDays(120), User.Role.USER, User.UserStatus.SUSPENDED);
        var cutoff = NOW.minusDays(30);
        assertThat(repository.inactive(cutoff, "", 0).trackingSince()).isNull();
        visit(active, NOW, "PC");
        assertThat(repository.inactive(cutoff, "", 0).total()).isZero();
        visit(old, NOW.minusDays(31), "PC");
        var inactive = repository.inactive(cutoff, "", 0);
        assertThat(inactive.items()).extracting(Inactive::userId).containsExactly(old, noRecord);
        assertThat(inactive.items().getLast().lastSeenAt()).isNull();
        assertThat(repository.inactive(cutoff, "달", 0).total()).isOne();
        assertThat(repository.inactive(NOW.minusDays(90), "", 0).items()).isEmpty();
    }

    @Test
    void 같은_시각의_방문도_다음_페이지에서_중복되지_않고_탈퇴시_해당_회원만_삭제한다() {
        long user = member("달빛");
        visit(user, NOW, "MOBILE");
        for (int i = 0; i < 20; i++) visit(user, NOW, "PC");
        visit(null, NOW, "PC");
        LocalDateTime start = NOW.minusDays(1);
        assertThat(repository.visits(user, start, 0).items()).hasSize(20).extracting(Visit::device).containsOnly("PC");
        var page = repository.visits(user, start, 20);
        assertThat(page.total()).isEqualTo(21);
        assertThat(page.items()).extracting(Visit::device).containsExactly("MOBILE");
        repository.deleteForWithdrawal(user);
        assertThat(repository.visits(user, start, 0).total()).isZero();
        assertThat(repository.live(NOW).guests()).isOne();
    }
}
