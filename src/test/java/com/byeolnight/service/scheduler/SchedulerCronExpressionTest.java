package com.byeolnight.service.scheduler;

import com.byeolnight.service.PostCleanupScheduler;
import com.byeolnight.service.admin.SecurityEventService;
import com.byeolnight.service.crawler.SpaceNewsScheduler;
import com.byeolnight.service.discussion.DiscussionTopicScheduler;
import com.byeolnight.service.message.MessageCleanupService;
import com.byeolnight.service.user.WithdrawnUserCleanupService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.support.CronExpression;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

class SchedulerCronExpressionTest {

    @Test
    @DisplayName("보안 통계 기록은 매일 한국 시간 3시 20분에 정리한다")
    void 보안_통계_정리() throws NoSuchMethodException {
        assertDailySchedule(SecurityEventService.class, "purgeExpired", "Asia/Seoul", 3, 20);
    }

    @Test
    @DisplayName("게시글은 매일 8시에 정리한다")
    void 게시글_정리() throws NoSuchMethodException {
        assertDailySchedule(PostCleanupScheduler.class, "cleanupExpiredPosts", "", 8, 0);
    }

    @Test
    @DisplayName("뉴스는 한국 시간으로 매일 8시에 수집한다")
    void 뉴스_수집() throws NoSuchMethodException {
        assertDailySchedule(SpaceNewsScheduler.class, "scheduleSpaceNewsCollection", "Asia/Seoul", 8, 0);
    }

    @Test
    @DisplayName("토론 주제는 한국 시간으로 매일 8시 5분에 생성한다")
    void 토론_주제_생성() throws NoSuchMethodException {
        assertDailySchedule(DiscussionTopicScheduler.class, "generateDailyDiscussionTopic", "Asia/Seoul", 8, 5);
    }

    @Test
    @DisplayName("쪽지는 매일 10시에 정리한다")
    void 쪽지_정리() throws NoSuchMethodException {
        assertDailySchedule(MessageCleanupService.class, "cleanupOldMessages", "", 10, 0);
    }

    @Test
    @DisplayName("탈퇴 회원의 개인정보는 매일 12시에 마스킹한다")
    void 탈퇴_회원_마스킹() throws NoSuchMethodException {
        assertDailySchedule(WithdrawnUserCleanupService.class, "maskWithdrawnUsersAfterThirtyDays", "", 12, 0);
    }

    @Test
    @DisplayName("탈퇴 회원은 매일 10시에 정리한다")
    void 탈퇴_회원_정리() throws NoSuchMethodException {
        assertDailySchedule(WithdrawnUserCleanupService.class, "cleanupWithdrawnUsers", "", 10, 0);
    }

    @Test
    @DisplayName("뉴스 수집은 한국 시간으로 매일 8시 5분과 8시 10분에 재시도한다")
    void 뉴스_수집_재시도() throws NoSuchMethodException {
        assertDailySchedule(SpaceNewsScheduler.class, "retrySpaceNewsCollection", "Asia/Seoul", 8, 5);
        assertDailySchedule(SpaceNewsScheduler.class, "finalRetrySpaceNewsCollection", "Asia/Seoul", 8, 10);
    }

    private static void assertDailySchedule(Class<?> type, String method, String zone, int hour, int minute)
            throws NoSuchMethodException {
        Scheduled schedule = type.getDeclaredMethod(method).getAnnotation(Scheduled.class);
        assertThat(schedule).as("%s @Scheduled", method).isNotNull();
        assertThat(schedule.zone()).as("%s 시간대", method).isEqualTo(zone);

        CronExpression cron = CronExpression.parse(schedule.cron());
        LocalDateTime start = LocalDateTime.of(2024, 1, 5, 0, 0);
        LocalDateTime expected = start.withHour(hour).withMinute(minute);
        assertThat(cron.next(start)).as("%s 첫 실행", method).isEqualTo(expected);
        assertThat(cron.next(expected)).as("%s 다음 실행", method).isEqualTo(expected.plusDays(1));
    }
}
