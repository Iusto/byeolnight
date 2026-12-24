-- 인증 통계에는 시각과 사유 코드만 저장한다. 차단 대상과 인증 식별자는 남기지 않는다.
CREATE TABLE IF NOT EXISTS site_security_event (
    id BIGINT NOT NULL AUTO_INCREMENT,
    occurred_at DATETIME(6) NOT NULL,
    event_type VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    INDEX idx_security_event_time (occurred_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
