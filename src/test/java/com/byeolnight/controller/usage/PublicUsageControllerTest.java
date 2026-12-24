package com.byeolnight.controller.usage;

import com.byeolnight.common.TestSecurityConfig;
import com.byeolnight.entity.user.User;
import com.byeolnight.infrastructure.security.JwtAuthenticationFilter;
import com.byeolnight.infrastructure.security.SecurityConfig;
import com.byeolnight.service.usage.UsageCollector;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.data.jpa.mapping.JpaMetamodelMappingContext;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(value = PublicUsageController.class, excludeFilters = {
        @ComponentScan.Filter(type = FilterType.ASSIGNABLE_TYPE, classes = {SecurityConfig.class, JwtAuthenticationFilter.class})
})
@Import(TestSecurityConfig.class)
class PublicUsageControllerTest {
    private static final String API = "/api/public/usage";
    private static final String BODY = """
            {"visitId":"8ec12985-a7ab-4830-8386-3f6b2c4dcc4a","kind":"OBSERVATORY",
             "source":"DIRECT","member":false,"target":"nowon-cosmos"}
            """;
    @Autowired MockMvc mvc;
    @MockitoBean JpaMetamodelMappingContext mapping;
    @MockitoBean UsageCollector collector;

    @Test
    void 비회원은_인증_주체가_없다() throws Exception {
        mvc.perform(post(API).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isNoContent());
        verify(collector).collect(any(), isNull(), any(), anyInt());
    }

    @Test
    void 회원은_서버가_인증한_계정으로만_기록한다() throws Exception {
        User member = User.builder().id(4L).email("sample@example.com").role(User.Role.USER).build();
        mvc.perform(post(API).with(user(member)).contentType(MediaType.APPLICATION_JSON)
                        .content(BODY.replace("false", "true")))
                .andExpect(status().isNoContent());
        verify(collector).collect(any(), same(member), any(), anyInt());
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "https://example.com", "위치", "site?id=1", "../a", "foo@example.com"})
    void 천문대_식별자_외의_정보는_받지_않는다(String target) throws Exception {
        mvc.perform(post(API).contentType(MediaType.APPLICATION_JSON).content(BODY.replace("nowon-cosmos", target)))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(collector);
    }

    @Test
    void 잘못된_방문키와_이벤트별_대상값을_거부한다() throws Exception {
        for (String invalid : new String[]{BODY.replace("8ec12985", "x"), BODY.replace("DIRECT", "other-site"),
                BODY.replace("OBSERVATORY", "VIEW"), BODY.replace("OBSERVATORY", "BLOG"),
                BODY.replace("OBSERVATORY", "POST").replace("nowon-cosmos", "9223372036854775808")}) {
            mvc.perform(post(API).contentType(MediaType.APPLICATION_JSON).content(invalid))
                    .andExpect(status().isBadRequest());
        }
        verifyNoInteractions(collector);
    }
}
