package com.byeolnight.service.admin;

import com.byeolnight.entity.log.SiteSecurityEvent;
import com.byeolnight.repository.log.SiteSecurityEventRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.mockito.Mockito.*;

class SecurityEventServiceTest {
    private final SiteSecurityEventRepository repository = mock(SiteSecurityEventRepository.class);
    private final SecurityEventService service = new SecurityEventService(repository);

    @Test
    @DisplayName("통계 저장 실패는 로그인 처리로 전파되지 않는다")
    void storageFailureDoesNotAffectLogin() {
        when(repository.save(any())).thenThrow(new DataAccessResourceFailureException("기록 불가"));
        assertThatCode(() -> service.record(SiteSecurityEvent.Type.BLOCKED_IP)).doesNotThrowAnyException();
        verify(repository).save(any(SiteSecurityEvent.class));
    }

    @Test
    @DisplayName("허용되지 않은 조회 기간과 페이지는 거부한다")
    void rejectsInvalidRange() {
        assertThatIllegalArgumentException().isThrownBy(() -> service.report(1, 0));
        assertThatIllegalArgumentException().isThrownBy(() -> service.report(30, -1));
        assertThatIllegalArgumentException().isThrownBy(() -> service.report(30, Integer.MAX_VALUE));
        verifyNoInteractions(repository);
    }
}
