package com.byeolnight.controller.admin;

import com.byeolnight.common.TestSecurityConfig;
import com.byeolnight.dto.admin.MemberUsage;
import com.byeolnight.infrastructure.security.JwtAuthenticationFilter;
import com.byeolnight.infrastructure.security.SecurityConfig;
import com.byeolnight.service.admin.MemberUsageService;
import com.byeolnight.service.admin.SecurityEventService;
import com.byeolnight.service.admin.UsageReportService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.data.jpa.mapping.JpaMetamodelMappingContext;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(value = {AdminMemberUsageController.class, AdminUsageReportController.class,
        AdminUsageSecurityController.class}, excludeFilters = @ComponentScan.Filter(
        type = FilterType.ASSIGNABLE_TYPE, classes = {SecurityConfig.class, JwtAuthenticationFilter.class}))
@Import({TestSecurityConfig.class, AdminUsageAccessTest.MethodSecurity.class})
class AdminUsageAccessTest {
    @TestConfiguration
    @EnableMethodSecurity
    static class MethodSecurity {}

    @Autowired MockMvc mvc;
    @MockitoBean JpaMetamodelMappingContext mapping;
    @MockitoBean MemberUsageService members;
    @MockitoBean UsageReportService reports;
    @MockitoBean SecurityEventService security;

    @ParameterizedTest
    @ValueSource(strings = {"live", "members", "members/42/visits", "inactive", "summary", "content", "security"})
    void 관리자만_접속_통계를_조회한다(String tab) throws Exception {
        String path = "/api/admin/usage/" + tab;
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(get(path).with(user("member").roles("USER"))).andExpect(status().isForbidden());
        verifyNoInteractions(members, reports, security);
        mvc.perform(get(path).with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.success").value(true));
    }

    @Test
    void 회원_식별정보는_닉네임과_회원번호로_제한한다() throws Exception {
        LocalDateTime now = LocalDateTime.of(2026, 12, 24, 1, 30, 12);
        var member = new MemberUsage.Recent(42L, "달토끼", now, "MOBILE", "CHROME");
        when(members.live()).thenReturn(new MemberUsage.Live(now, 1, 2, List.of(member)));
        mvc.perform(get("/api/admin/usage/live").with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.recent[0].nickname").value("달토끼"))
                .andExpect(jsonPath("$.data.recent[0].lastSeenAt").value("2026-12-24T01:30:12"))
                .andExpect(jsonPath("$.data.recent[0].visitKey").doesNotExist())
                .andExpect(jsonPath("$.data.recent[0].ipAddress").doesNotExist())
                .andExpect(jsonPath("$.data.recent[0].email").doesNotExist());
    }

    @Test
    void 숫자가_아닌_기간은_잘못된_요청이다() throws Exception {
        mvc.perform(get("/api/admin/usage/members?days=wrong").with(user("admin").roles("ADMIN")))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(members);
    }
}
