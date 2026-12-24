package com.byeolnight.service.usage;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.time.Duration;
import java.util.HashSet;
import java.util.Set;

/** 지도와 같은 공개 파일을 읽어 임의의 문자열이 통계에 저장되는 것을 막는다. */
@Component
public class ObservatoryUsageCatalog {
    private static final int MAX_BYTES = 1024 * 1024;
    private static final ObjectMapper JSON = new ObjectMapper();
    private final Resource published;
    private final Set<String> bundledIds;
    private final Cache<Resource, Set<String>> publishedIds = Caffeine.newBuilder()
            .maximumSize(1).expireAfterWrite(Duration.ofMinutes(5)).build();

    public ObservatoryUsageCatalog(@Value("file:/srv/observatories/observatories.json") Resource published,
                                   @Value("classpath:observatories.json") Resource bundled) {
        this.published = published;
        this.bundledIds = readIds(bundled);
    }

    public boolean contains(String id) {
        Set<String> ids = publishedIds.get(published, this::readIds);
        return (ids.isEmpty() ? bundledIds : ids).contains(id);
    }

    private Set<String> readIds(Resource file) {
        if (!file.isReadable()) return Set.of();
        try (var input = file.getInputStream()) {
            byte[] bytes = input.readNBytes(MAX_BYTES + 1);
            if (bytes.length > MAX_BYTES) return Set.of();
            var entries = JSON.readTree(bytes);
            if (!entries.isArray() || entries.size() > 500) return Set.of();
            Set<String> ids = new HashSet<>();
            for (var entry : entries) {
                var id = entry.path("id");
                if (!id.isString() || !id.asString().matches("[a-z0-9-]{1,80}")) return Set.of();
                ids.add(id.asString());
            }
            return Set.copyOf(ids);
        } catch (IOException | JacksonException ex) {
            // 공개 목록을 교체하고 있거나 파일이 손상된 경우 기본 목록으로 처리한다.
            return Set.of();
        }
    }
}
