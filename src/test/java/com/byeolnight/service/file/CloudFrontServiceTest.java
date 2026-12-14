package com.byeolnight.service.file;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.util.UriComponentsBuilder;

import java.security.KeyPairGenerator;
import java.time.Instant;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;

class CloudFrontServiceTest {
    @Test
    @DisplayName("임시 RSA 키로 이미지 경로와 만료 시간이 지정된 CloudFront 서명 URL을 생성한다")
    void signsImageUrlLocally() throws Exception {
        var generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        var key = generator.generateKeyPair().getPrivate();
        var service = new CloudFrontService();
        ReflectionTestUtils.setField(service, "cloudFrontDomain", "cdn.example.com");
        ReflectionTestUtils.setField(service, "keyPairId", "TESTKEY");
        ReflectionTestUtils.setField(service, "privateKeyContent", Base64.getEncoder().encodeToString(key.getEncoded()));

        long earliestExpiry = Instant.now().plusSeconds(300).getEpochSecond();
        String url = service.generateSignedUrl("images/2026/photo.jpg", 5);
        long latestExpiry = Instant.now().plusSeconds(300).getEpochSecond();

        assertThat(url).startsWith("https://cdn.example.com/images/2026/photo.jpg?");
        var params = UriComponentsBuilder.fromUriString(url).build().getQueryParams();
        assertThat(params.getFirst("Key-Pair-Id")).isEqualTo("TESTKEY");
        assertThat(params.getFirst("Signature")).isNotBlank();
        assertThat(Long.parseLong(params.getFirst("Expires"))).isBetween(earliestExpiry, latestExpiry);
    }
}
