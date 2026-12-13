# 🌌 별 헤는 밤 (Byeolnight)

> 실시간 채팅, 게시판, 우주 콘텐츠를 즐기는 커뮤니티 플랫폼

[![Java](https://img.shields.io/badge/Java-21-orange.svg)](https://openjdk.java.net/projects/jdk/21/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.0.10-brightgreen.svg)](./build.gradle)
[![Spring Security](https://img.shields.io/badge/Spring%20Security-7.0.9-green.svg)](https://spring.io/projects/spring-security)
[![JPA](https://img.shields.io/badge/Spring%20Data%20JPA-4.0.9-green.svg)](https://spring.io/projects/spring-data-jpa)
[![QueryDSL](https://img.shields.io/badge/QueryDSL-5.0.0-blue.svg)](http://www.querydsl.com/)
[![React](https://img.shields.io/badge/React-18.3.1-blue.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8.3-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.3.5-purple.svg)](https://vitejs.dev/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-blue.svg)](https://www.mysql.com/)
[![Redis](https://img.shields.io/badge/Redis-7-red.svg)](https://redis.io/)
[![Docker Compose](https://img.shields.io/badge/Docker-Compose-blue.svg)](./docker-compose.yml)
[![CI/CD](https://github.com/Iusto/byeolnight/actions/workflows/ci.yml/badge.svg)](https://github.com/Iusto/byeolnight/actions)

---

![별 헤는 밤 홈페이지](./docs/byeolnight.com.png)

---

## 🎯 주요 기능

### 💬 실시간 소통
- **Native WebSocket 채팅**: 경량화된 실시간 대화 (로그인 필수)
- **쪽지 시스템**: 1:1 개인 메시지 전송
- **브라우저 알림**: 새 메시지 도착 시 데스크톱 알림

### 📝 커뮤니티
- **게시글/댓글**: 좋아요, 신고, 계층형 댓글 지원
- **Toast UI 에디터**: 색상, 정렬, 이미지 업로드 (클립보드 붙여넣기 지원)
- **이미지 검열**: Google Vision API로 부적절한 이미지 자동 차단

### 🔐 인증/보안
- **소셜 로그인**: Google, Kakao, Naver OAuth2 연동
- **JWT + Redis**: Access/Refresh Token 자동 갱신 + 블랙리스트
- **이메일 인증**: HTML 템플릿 기반 인증 코드

### 🌌 우주 콘텐츠
- **우주 뉴스**: 자동 수집 및 분류
- **날씨 정보**: 실시간 날씨 + 별 관측 가능 여부
- **ISS 관측 예보**: TLE + SGP4 궤도 계산 기반 실제 관측 시간/방향/고도각 예측
- **천문대 지도**는 14개 시도 54곳(기존 12곳·신규 42곳)에서 시작한다. 시설별로 공식 관람 안내와 개인·가족 참여, 예약, 태양 관측 등 방문 조건을 표시한다. 매월 세 기관의 목록을 다시 읽고 근거가 일치한 변경을 지도에 반영한다. [천문대 찾기](https://byeolnight.com/observatories)
- **우주영상 큐레이터**: NASA, SpaceX 등 우주 관련 영상 큐레이션

### 🎨 사용자 시스템
- **스텔라 아이콘**: 포인트로 구매 가능한 프로필 아이콘 (60종+)
- **인증서 시스템**: 활동 기반 인증서 발급 + 대표 인증서 설정
- **포인트 시스템**: 글 작성, 좋아요 등 활동으로 포인트 획득

---

## 🏗️ 아키텍처

2026년 12월 10일 백엔드를 EC2에서 Lightsail로 이전했다. 프론트엔드와 업로드 이미지는 각각의 S3 원본에서 제공하고, CloudFront는 API와 채팅 요청을 Lightsail로 보낸다.

```mermaid
flowchart LR
    Browser["브라우저"] -->|"HTTPS / WSS"| CDN["CloudFront · byeolnight.com"]
    CDN -->|"정적 파일"| Web["S3 · 프론트엔드"]
    CDN -->|"업로드 이미지"| Images["S3 · 이미지"]
    CDN -->|"API 및 /ws · origin.byeolnight.com:80"| Nginx
    subgraph Lightsail["Lightsail · us-east-1 · 2GB"]
        Nginx -->|"/api/public/observatories"| Catalog["observatories.json · 읽기 전용"]
        Nginx -->|"그 외 API 및 /ws"| App["Spring Boot 앱"]
        App --> Config["Config Server"]
        App --> MySQL
        App --> Redis
    end
```

### 계층별 구성

**프론트엔드 (S3 + CloudFront):**
- React 18 + TypeScript (SPA)
- S3 정적 호스팅 + CloudFront CDN
- GitHub Actions 자동 배포

**백엔드 애플리케이션**
- Spring Boot 4.0.10 (REST API 및 Config Server)
- Spring Security 7.0.9 (JWT + OAuth2)
- Spring Cloud 2025.1.5 (Config Client와 Server 5.0.7)
- Native WebSocket 실시간 통신

**데이터 계층:**
- MySQL 8.0 (주 데이터베이스)
- Redis 7 (JWT 블랙리스트·레이트리밋·비동기 이메일 큐) — 날씨 데이터는 로컬 Caffeine에 35분간 신선 상태로 유지하고 외부 API 장애 시 최대 2시간까지 stale로 보존(최대 1만 건)

**AWS 인프라:**
- S3: 프론트엔드 빌드 파일 + 사용자 업로드 이미지
- CloudFront: 글로벌 CDN (프론트엔드 + 이미지 + API 프록시)
- Route 53: DNS 관리
- Lightsail은 버지니아 북부의 Ubuntu 24.04 서버다. 월 $12 플랜(2GB RAM, SSD 60GB, 공인 IPv4)으로 상시 가동한다. 이전 EC2의 루트 디스크는 비공개 EBS 스냅샷 하나로 보관하며, 스냅샷 저장료는 별도다. [운영 전환·검증 및 비용 산정](./docs/07_deployment.md)
- Lightsail의 cron이 매일 한국시간 08:30에 MySQL을 백업하고, 매월 5일 09:17에 천문대 공개 목록을 갱신한다. 자동 반영 근거와 보류 사유는 서버의 운영자용 보고서에 남긴다. [MySQL 백업](./docs/07_deployment.md#mysql-일일-백업) · [천문대 점검 및 보고서 확인](./docs/07_deployment.md#천문대-목록-월간-점검)

**외부 연동:**
- OAuth2 Provider (Google, Kakao, Naver)
- External APIs (Gmail, Vision, NASA 등)

---

## 🔧 핵심 구현

### ⚡ 성능 최적화
- **프론트엔드 분리**: S3 + CloudFront로 정적 파일 서빙 (백엔드 부하 제로)
- **검열 후 S3 업로드**: Vision 검열을 통과한 안전한 이미지만 CloudFront 공개 경로에 저장
- **CloudFront CDN**: 전 세계 엣지 캐싱 (프론트엔드 + 이미지)
- **Redis 활용**: JWT 블랙리스트·이메일 인증코드·레이트리밋·비동기 이메일 큐
- **QueryDSL**: 동적 쿼리 최적화
- **커넥션 풀 튜닝**: HikariCP, Redis, HTTP 풀 최적화
- **채팅 커서 페이지네이션**: 커서 키와 정렬 키가 달라 메시지 중복·누락이 생기던 문제를 발견해 수정.
  MySQL 30만 건 재현 환경에서 스캔 행수 150,045 → 44행 ([상세](./docs/16_chat-cursor-pagination.md))
- **하이브리드 캐싱 (로컬 인메모리)**: 70개 도시 Proactive + On-Demand. Redis를 도입했다가 오버엔지니어링으로 판단해 로컬 캐시로 전환 — 단일 서버 환경에 맞춘 의도적 단순화 ([상세](./docs/13_weather-caching-evolution.md), k6 부하테스트 검증)
- **날씨 장애 격리**: 수집 실패 시 기존 정상 캐시를 덮어쓰지 않고 1초 후 1회 재시도. `FRESH`/`STALE`/`UNAVAILABLE` 상태와 마지막 성공 시각을 API·화면에 노출

#### 이전 EC2 환경의 k6 부하테스트 결과

| API | 총 요청 | 평균 | p(95) | Actuator 캐시 검증 | 초당 처리량 |
|-----|---------|------|-------|------------------|-----------|
| Weather 캐시 | 316,953건 (에러 0%) | 20.16ms | 49.29ms | hit 316,953 / miss 0 | 2,112 req/s |
| ISS 캐시 | 290,792건 (에러 0%) | 24.05ms | 51.15ms | hit 290,778 / miss 14 | 1,938 req/s |

> **측정 조건과 한계**: 부하 생성기 t3.micro, 150 VU, 2분 30초. 조회 대상이 **사전 캐싱된
> 좌표로 한정**되어 miss가 거의 발생할 수 없는 시나리오이므로, 적중률은 캐시 성능이 아닌
> 상한값으로 읽어야 한다. 버스터블 인스턴스의 크레딧 구간 내 단시간 측정이라 지속 부하
> 검증도 아니다. 자세한 한계와 재측정 계획은 [PERFORMANCE.md](./docs/PERFORMANCE.md) 참조.

### 🔒 보안
- **JWT + Redis**: Token 자동 갱신 + 블랙리스트
- **OAuth2**: 3사 소셜 로그인 통합
- **S3 + CloudFront OAC**: S3 직접 접근 차단 (CloudFront만 허용)
- **DB 제약조건 기반 동시성 제어**: UNIQUE 제약조건 + @Transactional
- **Google Vision API**: 이미지 자동 검열

### 🔄 실시간 처리
- **Native WebSocket**: 경량화된 실시간 통신
- **브라우저 알림**: Notification API 통합

### 🛠️ 개발 인프라
- **Spring Cloud Config**: Private Git 저장소 기반 중앙 설정 관리 + 암호화
- GitHub Actions가 프론트엔드 빌드를 S3에 업로드하고, 백엔드는 SSH로 배포 서버의 Docker Compose를 갱신한다.
- **Swagger UI**: 자동 API 문서화
- **Docker Compose**: 백엔드 컨테이너 관리

#### Spring Cloud Config Server 구조

배포 스크립트가 비공개 설정 저장소를 내려받거나 갱신한다. Docker Compose는 그 디렉터리를 Config Server에 읽기 전용으로 마운트한다. Config Server는 `native` 프로필에서 파일을 읽고, 앱은 Config Client로 환경별 설정을 받는다. [배포 스크립트](./deploy.sh) · [Compose 설정](./docker-compose.yml)

```
[Private Git Repository]
└── config-repo/
    └── configs/byeolnight-prod.yml   # 운영 환경 설정 (DB, JWT, OAuth2 등)
    
         ↓ (deploy.sh가 서버에 동기화)

[백엔드 서버 / Docker Compose]
├── config-server (port 8888)  →  마운트한 configs 디렉터리에서 설정 읽기
└── app (port 8080)            →  Config Server에서 설정 주입
```

### 로컬 빌드와 검증

JDK 21에서 앱과 Config Server를 각각 빌드한다. 두 프로젝트는 Spring Boot 4.0.10, Spring Cloud BOM 2025.1.5, Gradle Wrapper 8.14.8을 사용한다. 앱의 OpenAPI 문서는 springdoc 3.0.3이 생성한다. [앱 빌드 설정](./build.gradle) · [Config Server 빌드 설정](./config-server/build.gradle)

```sh
sh ./gradlew clean build
sh ./config-server/gradlew -p config-server clean build
```

Windows PowerShell에서는 `.\gradlew.bat clean build`와 `.\config-server\gradlew.bat -p config-server clean build`를 실행한다. 2026-12-04 검증에서 앱 테스트 336개가 통과했다. Config Server는 별도 테스트 소스가 없어 JAR 기동 후 설정 전달을 확인했다. [보안 업데이트 PR](https://github.com/Iusto/byeolnight/pull/186)

통합 검증에는 전용 MySQL 8.0.41과 Redis 7.4.11을 사용했다. 로컬에서 같은 흐름을 확인하려면 Config Server의 `SPRING_CLOUD_CONFIG_SERVER_NATIVE_SEARCH_LOCATIONS`에 테스트 설정 디렉터리의 `file:` URI를 지정한다. 그 안의 `byeolnight-audit.properties`에는 전용 DB·Redis 연결 정보, 테스트용 연동 설정과 식별 가능한 `site.base-url`을 둔다. Config Server를 먼저 실행한 뒤 앱에 `SPRING_PROFILES_ACTIVE=audit`, `CONFIG_SERVER_URI=http://127.0.0.1:8888`, `CONFIG_SERVER_FAIL_FAST=true`를 지정해 실행한다. [Config Server 설정](./config-server/src/main/resources/application.yml) · [Config Client 설정](./src/main/resources/bootstrap.yml)

| 기본 포트에서 확인할 요청 | 확인한 결과 |
| --- | --- |
| `GET http://127.0.0.1:8888/byeolnight/audit` | HTTP 200. Config Server가 테스트의 `site.base-url` 값을 반환했다. |
| `GET http://127.0.0.1:8080/robots.txt` | HTTP 200. 앱이 같은 값을 사이트맵 주소에 사용했다. |
| `GET http://127.0.0.1:8080/v3/api-docs` | HTTP 200. OpenAPI 3.1.0 문서에 경로 155개와 스키마 127개가 생성됐다. |

OAuth 제공자 로그인, AWS 연동, 운영 배포는 이 로컬 검증 범위에서 제외했다.

---

## 📚 문서

### 설계 문서
- [📋 설계 철학 및 DDD](./docs/01_design-philosophy.md)
- [🧱 도메인 모델](./docs/02_domain-model.md)
- [🏛️ 애플리케이션 구조](./docs/03_architecture.md)
- [🎯 핵심 도메인별 구조](./docs/04_core-domains.md)

### 기술 상세
- [배포 환경·비용 및 이전 검증](./docs/07_deployment.md)
- [🔧 초기 기술 선택 배경](./docs/05_tech-stack.md)
- [📊 성능 최적화 전략](./docs/PERFORMANCE.md)
- [🌤️ 날씨 캐싱 시스템 개선 여정](./docs/13_weather-caching-evolution.md)
- [💬 채팅 커서 페이지네이션 수정](./docs/16_chat-cursor-pagination.md)
- [🛰️ ISS 관측 예보 시스템](./docs/15_iss-pass-prediction.md)
- [천문대 목록 수집·검증과 지도 자동 갱신](./docs/17_observatory-automation.md)
- [📁 이미지 업로드 파이프라인](./docs/11_image-upload-pipeline.md)
- [📧 이메일 비동기 처리](./docs/12_email-async-processing.md)
- [🧪 테스트 전략](./docs/06_testing.md)
- [📊 데이터베이스 설계](./docs/08_database-design.md)

### 트러블슈팅
- [🚀 자동배포 트러블슈팅](./docs/troubleshooting/deployment-issues.md)
- [🌙 JWT Config Server 암호화 문제](./docs/troubleshooting/jwt-config-server-issue.md)
- [🔄 소셜 계정 탈퇴 복구](./docs/10_social-account-recovery.md)
- [비밀번호 재설정 중 로그인 화면으로 이동하는 문제와 Axios 인터셉터](./docs/14_axios-interceptor-refactoring.md)
- [⏰ 스케줄러 테스트](./docs/09_scheduler-testing.md)

---

<div align="center">

**🌟 별 헤는 밤에서 우주의 신비를 함께 탐험해보세요! 🌟**

</div>
