package com.byeolnight.controller.usage;

import com.byeolnight.dto.usage.UsageEvent;
import com.byeolnight.entity.user.User;
import com.byeolnight.service.usage.UsageCollector;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Objects;

@RestController
@RequestMapping("/api/public/usage")
@RequiredArgsConstructor
public class PublicUsageController {
    private final UsageCollector collector;

    @Operation(summary = "공개 화면 방문 및 콘텐츠 이용 집계")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void record(@Valid @RequestBody UsageEvent event, @AuthenticationPrincipal User user,
                       HttpServletRequest request) {
        // Nginx가 덮어쓴 주소는 단기 요청 제한에만 사용한다. 원문을 저장하거나 기록하지 않는다.
        String peer = request.getHeader("X-Real-IP");
        collector.collect(event, user, request.getHeader("User-Agent"),
                Objects.hashCode(peer == null ? request.getRemoteAddr() : peer));
    }

    // 잘못된 본문이 예외 로그에 포함되지 않게 한다.
    @ExceptionHandler(HttpMessageNotReadableException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public void invalidBody() {}
}
