package com.byeolnight.entity.usage;

import com.byeolnight.entity.common.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;

/** 개별 콘텐츠 이용 기록을 회원이나 방문 키와 연결하지 않는다. */
@Entity
@Table(name = "site_content_hit", indexes =
        @Index(name = "idx_content_hit_at", columnList = "hit_at, kind, target"))
@AttributeOverride(name = "createdAt", column = @Column(name = "hit_at", nullable = false))
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SiteContentHit extends BaseTimeEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 16)
    private String kind;

    @Column(length = 80)
    private String target;
}
