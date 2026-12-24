package com.byeolnight.controller.admin;

import com.byeolnight.dto.admin.UsageReportDto.Content;
import com.byeolnight.dto.admin.UsageReportDto.Summary;
import com.byeolnight.infrastructure.common.CommonResponse;
import com.byeolnight.service.admin.UsageReportService;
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
public class AdminUsageReportController {

    private final UsageReportService reports;

    @GetMapping("/summary")
    @Operation(summary = "방문 추이, 회원 참여, 접속 환경, 유입 경로 및 이용 시간대")
    public ResponseEntity<CommonResponse<Summary>> summary(
            @RequestParam(defaultValue = "30") int days,
            @RequestParam(defaultValue = "DAY") String interval) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(CommonResponse.success(reports.summary(days, interval)));
    }

    @GetMapping("/content")
    @Operation(summary = "기능별 이용 수 및 인기 게시글·천문대 상위 10개")
    public ResponseEntity<CommonResponse<Content>> content(@RequestParam(defaultValue = "30") int days) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(CommonResponse.success(reports.content(days)));
    }
}
