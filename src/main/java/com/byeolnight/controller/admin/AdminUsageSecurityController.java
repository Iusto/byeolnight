package com.byeolnight.controller.admin;

import com.byeolnight.dto.admin.UsageSecurityDto;
import com.byeolnight.infrastructure.common.CommonResponse;
import com.byeolnight.service.admin.SecurityEventService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/admin/usage")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "관리자 API - 사이트 이용 통계")
public class AdminUsageSecurityController {
    private final SecurityEventService securityEvents;

    @Operation(summary = "로그인 실패, 이상 시도 및 IP 차단 이력")
    @GetMapping("/security")
    public ResponseEntity<CommonResponse<UsageSecurityDto>> security(
            @RequestParam(defaultValue = "30") int days, @RequestParam(defaultValue = "0") int page) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(CommonResponse.success(securityEvents.report(days, page)));
    }
}
