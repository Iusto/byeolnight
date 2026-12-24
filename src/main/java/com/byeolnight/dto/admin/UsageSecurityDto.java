package com.byeolnight.dto.admin;

import com.byeolnight.entity.log.SiteSecurityEvent;

import java.time.LocalDateTime;
import java.util.List;

public record UsageSecurityDto(long failures, long abnormal, long blocks, long total, List<Item> items) {
    public record Item(LocalDateTime occurredAt, String kind, String detail) {
        public static Item from(SiteSecurityEvent event) {
            return new Item(event.getOccurredAt(), event.getEventType().getKind(), event.getEventType().getDetail());
        }
    }
}
