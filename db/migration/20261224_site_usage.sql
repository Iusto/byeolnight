-- 방문 통계와 콘텐츠 이용 횟수는 별도로 보관한다. 한국 시간 기준이다.
CREATE TABLE IF NOT EXISTS site_visit (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    visit_key VARCHAR(100) NOT NULL,
    user_id BIGINT NULL,
    started_at DATETIME(6) NOT NULL,
    last_seen_at DATETIME(6) NOT NULL,
    active_seconds BIGINT NOT NULL DEFAULT 0,
    device VARCHAR(16) NOT NULL,
    browser VARCHAR(16) NOT NULL,
    source VARCHAR(16) NOT NULL,
    UNIQUE KEY uk_site_visit_key (visit_key),
    KEY idx_visit_started (started_at),
    KEY idx_visit_latest (last_seen_at, user_id),
    KEY idx_visit_member (user_id, started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS site_content_hit (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    hit_at DATETIME(6) NOT NULL,
    kind VARCHAR(16) NOT NULL,
    target VARCHAR(80) NULL,
    KEY idx_content_hit_at (hit_at, kind, target)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
