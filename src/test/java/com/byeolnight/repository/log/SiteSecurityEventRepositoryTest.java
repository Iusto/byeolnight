package com.byeolnight.repository.log;

import com.byeolnight.dto.admin.UsageSecurityDto;
import com.byeolnight.entity.log.SiteSecurityEvent;
import com.byeolnight.entity.log.SiteSecurityEvent.Type;
import com.byeolnight.service.admin.SecurityEventService;
import com.byeolnight.service.admin.UsagePeriod;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(SecurityEventService.class)
class SiteSecurityEventRepositoryTest {

    @Autowired private SiteSecurityEventRepository repository;
    @Autowired private SecurityEventService service;

    @Test
    @DisplayName("동일 시각의 보안 이력을 최근 등록 순으로 나누고 중복 지표는 이력 수에 한 번만 포함한다")
    void countsEventsAndPaginates() {
        var start = UsagePeriod.start(UsagePeriod.now(), 7);
        repository.save(new SiteSecurityEvent(Type.LOGIN_FAILURE, start.minusSeconds(1)));
        for (int i = 0; i < 15; i++) {
            repository.save(new SiteSecurityEvent(Type.LOGIN_FAILURE, start));
        }
        for (Type type : new Type[]{Type.SOCIAL_FAILURE, Type.BLOCKED_IP, Type.LOCKED_ACCOUNT,
                Type.AUTO_BLOCK, Type.REPEATED_FAILURE, Type.MANUAL_BLOCK, Type.UNBLOCK}) {
            repository.save(new SiteSecurityEvent(type, start));
        }

        UsageSecurityDto first = service.report(7, 0);
        assertThat(first.total()).isEqualTo(22);
        assertThat(first.failures()).isEqualTo(20);
        assertThat(first.abnormal()).isEqualTo(4);
        assertThat(first.blocks()).isEqualTo(2);
        assertThat(first.items()).hasSize(20);
        assertThat(first.items().getFirst()).isEqualTo(new UsageSecurityDto.Item(start, "차단 해제", "관리자 수동 해제"));
        assertThat(service.report(7, 1).items()).hasSize(2);
        assertThat(service.report(7, 2).items()).isEmpty();
        assertThat(service.report(30, 0).total()).isEqualTo(23);
    }

    @Test
    @DisplayName("180일이 지난 보안 기록만 삭제한다")
    void purgesOldEvents() {
        repository.save(new SiteSecurityEvent(Type.LOGIN_FAILURE, UsagePeriod.now().minusDays(181)));
        service.record(Type.MANUAL_BLOCK);
        service.purgeExpired();
        assertThat(repository.findAll()).extracting(SiteSecurityEvent::getEventType).containsExactly(Type.MANUAL_BLOCK);
    }
}
