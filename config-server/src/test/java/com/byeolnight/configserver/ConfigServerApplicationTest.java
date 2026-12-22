package com.byeolnight.configserver;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "server.address=127.0.0.1",
        "spring.cloud.config.server.native.search-locations=classpath:/config-fixture/"
})
@ActiveProfiles("native")
class ConfigServerApplicationTest {

    @Test
    void loadsProfileFromNativeRepository(@LocalServerPort int port) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/sample/qa"))
                .timeout(Duration.ofSeconds(10)).GET().build();

        try (var client = HttpClient.newHttpClient()) {
            var response = client.send(request, HttpResponse.BodyHandlers.ofString());
            assertThat(response.statusCode()).isEqualTo(200);
            var environment = new ObjectMapper().readTree(response.body());
            assertThat(environment.path("name").asString()).isEqualTo("sample");
            assertThat(environment.at("/propertySources/0/source/sample.message").asString())
                    .isEqualTo("local fixture");
        }
    }
}
