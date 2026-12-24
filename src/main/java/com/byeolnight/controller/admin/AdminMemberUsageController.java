package com.byeolnight.controller.admin;

import com.byeolnight.dto.admin.MemberUsage.*;
import com.byeolnight.infrastructure.common.CommonResponse;
import com.byeolnight.service.admin.MemberUsageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/usage")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminMemberUsageController {
    private final MemberUsageService service;

    @GetMapping("/live")
    public ResponseEntity<CommonResponse<Live>> live() {
        return result(service.live());
    }

    @GetMapping("/members")
    public ResponseEntity<CommonResponse<Page<Member>>> members(
            @RequestParam(defaultValue = "30") int days, @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "0") int page) {
        return result(service.members(days, q, page));
    }

    @GetMapping("/members/{id}/visits")
    public ResponseEntity<CommonResponse<Page<Visit>>> visits(
            @PathVariable long id, @RequestParam(defaultValue = "30") int days,
            @RequestParam(defaultValue = "0") int page) {
        return result(service.visits(id, days, page));
    }

    @GetMapping("/inactive")
    public ResponseEntity<CommonResponse<InactivePage>> inactive(
            @RequestParam(defaultValue = "30") int threshold, @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "0") int page) {
        return result(service.inactive(threshold, q, page));
    }

    private static <T> ResponseEntity<CommonResponse<T>> result(T data) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(CommonResponse.success(data));
    }
}
