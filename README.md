# 🌌 별 헤는 밤 (Byeolnight)

> 관측하기 좋은 날씨와 국제우주정거장(ISS) 통과 시각을 확인하고, 가까운 천문대를 찾아 관측 경험을 나누는 커뮤니티다.

[별 헤는 밤](https://byeolnight.com) · [천문대 찾기](https://byeolnight.com/observatories) · [기술 문서](#-문서)

[![Java](https://img.shields.io/badge/Java-21-orange.svg)](https://openjdk.java.net/projects/jdk/21/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2.1-brightgreen.svg)](./build.gradle)
[![Spring Security](https://img.shields.io/badge/Spring%20Security-7.2.1-green.svg)](https://spring.io/projects/spring-security)
[![JPA](https://img.shields.io/badge/Spring%20Data%20JPA-4.2.1-green.svg)](https://spring.io/projects/spring-data-jpa)
[![React](https://img.shields.io/badge/React-19.3.1-blue.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0.3-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.4.5-purple.svg)](https://vitejs.dev/)
[![MySQL](https://img.shields.io/badge/MySQL-8.4.13.1-blue.svg)](https://www.mysql.com/)
[![Redis](https://img.shields.io/badge/Redis-7.4.12-red.svg)](https://redis.io/)
[![Nginx](https://img.shields.io/badge/Nginx-1.30.9-green.svg)](./docker-compose.yml)
[![Docker Compose](https://img.shields.io/badge/Docker-Compose-blue.svg)](./docker-compose.yml)
[![CI/CD](https://github.com/Iusto/byeolnight/actions/workflows/ci.yml/badge.svg)](https://github.com/Iusto/byeolnight/actions)

---

![별 헤는 밤 홈페이지](./docs/byeolnight.com.png)

---

## 🎯 주요 기능

| 기능 | 사용자가 할 수 있는 일 |
| --- | --- |
| 관측 계획 | 날씨와 별 관측 조건, ISS 통과 시간·방향·최대 고도각을 확인한다. |
| 천문대 지도 | 지역별 시설을 찾고 공식 관람 안내, 개인·가족 참여 조건, 예약 방법과 태양 관측 가능 여부를 확인한다. |
| 커뮤니티 | 게시글에 이미지를 붙여 넣고 댓글과 답글을 작성한다. 추천과 신고, 실시간 채팅, 1:1 쪽지와 사이트 내 알림을 지원한다. |
| 우주 콘텐츠 | 자동 수집한 우주 뉴스와 NASA·SpaceX 등의 영상을 본다. |
| 회원 활동 | 이메일 인증 또는 Google·Kakao·Naver 계정으로 가입한다. 활동 포인트로 아이콘을 구매하고 대표 인증서를 설정한다. |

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

[배포 스크립트](./deploy.sh)가 비공개 설정 저장소를 동기화한다. [Docker Compose](./docker-compose.yml)는 설정 디렉터리를 Config Server에 읽기 전용으로 연결한다. Config Server는 `native` 프로필로 파일을 읽고, 앱은 Config Client로 환경별 설정을 받는다.

Lightsail은 월 12달러 플랜으로 상시 가동한다. 이전 EC2의 EBS 스냅샷 보관료는 별도다. 서버의 cron은 한국 시간으로 매일 08:30에 [MySQL 백업](./docs/07_deployment.md#mysql-일일-백업)을 실행하고 매월 5일 09:17에 [천문대 목록을 점검](./docs/07_deployment.md#천문대-목록-월간-점검)한다.

## 🔧 핵심 구현

- **[채팅 이력 조회](./docs/16_chat-cursor-pagination.md)**에서 커서와 정렬 기준이 달라 메시지가 중복되거나 빠졌다. 두 기준을 맞춘 뒤 MySQL 30만 건 재현 환경에서 같은 페이지를 조회할 때 스캔한 행이 150,045개에서 44개로 줄었다. 화면에서는 이전 대화를 불러오는 중 새 메시지가 도착해도 [읽던 위치를 유지한다](./docs/16_chat-cursor-pagination.md#화면에서-이전-대화-읽기).
- **[날씨 캐시](./docs/13_weather-caching-evolution.md)**는 70개 도시를 미리 수집하고 그 외 좌표는 요청 시 조회한다. 갱신에 실패하면 마지막 성공 시각과 함께 이전 값을 표시한다. 2시간이 지나면 해당 값을 더 이상 제공하지 않는다.
- **[ISS 관측 예보](./docs/15_iss-pass-prediction.md)**는 궤도 데이터(TLE)와 SGP4로 관측 지점별 통과 시각을 계산한다. 주 공급원에서 데이터를 받지 못했을 때의 대체 경로와 유효성 검사도 기록했다.
- **[천문대 지도](./docs/17_observatory-automation.md)**는 14개 시도 54곳으로 시작했다. 매월 세 기관의 목록을 대조해 근거가 일치한 변경을 공개하고, 자동 반영을 보류한 항목과 사유를 운영자 보고서에 남긴다.

[날씨·ISS 부하 테스트 결과](./docs/PERFORMANCE.md)는 이전 EC2 환경에서 미리 캐싱한 좌표를 짧게 반복 조회한 기록이다. 현재 Lightsail의 지속 처리량은 별도 측정이 필요하다.

## 로컬 빌드와 검증

JDK 21, Node.js 24와 pnpm 10.34.10을 준비한다. 저장소 루트에서 앱과 Config Server를 빌드한 뒤 프론트엔드 테스트와 빌드를 실행한다.

```sh
sh ./gradlew clean build
sh ./config-server/gradlew -p config-server clean build

cd byeolnight-frontend
pnpm install --frozen-lockfile --strict-peer-dependencies
pnpm test
pnpm run build
```

Windows PowerShell에서는 `.\gradlew.bat clean build`와 `.\config-server\gradlew.bat -p config-server clean build`를 실행한다. 로컬 API 연결과 `audit` 프로필 기동은 [로컬 개발 환경 설정](./docs/07_deployment.md#로컬-개발-환경-설정과-빌드), 설정 전달과 OpenAPI 확인은 [통합 검증 기록](./docs/07_deployment.md#config-server-연동-검증)을 참고한다.

## CI와 배포

[CI](./.github/workflows/ci.yml)는 `develop`과 `main`을 대상으로 한 PR과 두 브랜치의 푸시에서 서버·웹 테스트, 이미지 빌드, [인프라 복구 및 전환 리허설](./docs/18_container-patches.md#배포-전-검증)과 [의존성 검사](./.github/ci/README.md)를 실행한다. 새로 유입된 High 이상 권고가 있으면 검사가 실패한다. 의존성 업데이트는 `develop`에서 검증하고 `main`에 병합한다.

`main`에 병합한 뒤 푸시 CI가 성공하면 Lightsail 백엔드와 S3 프론트엔드 배포가 각각 시작된다. 운영 MySQL·Redis·Nginx의 버전은 [백엔드 배포 로그](./docs/18_container-patches.md#github-actions에서-운영-버전-확인)에서 확인한다.

## 📚 문서

| 주제 | 문서 |
| --- | --- |
| 구조와 설계 | [계층과 설계 선택](./docs/03_architecture.md) · [도메인 모델과 업무 규칙](./docs/04_core-domains.md) · [기술 스택](./docs/05_tech-stack.md) · [데이터베이스](./docs/08_database-design.md) |
| 보안 업데이트 | [의존성 검사](./.github/ci/README.md) · [컨테이너 패치와 복구](./docs/18_container-patches.md) |
| 관리자 | [접속·이용 현황과 통계 집계 기준](./docs/19_admin-usage.md) |
| 테스트와 성능 | [테스트 방법](./docs/06_testing.md) · [스케줄러 테스트](./docs/06_testing.md#스케줄러-테스트) · [k6 측정 기록](./docs/PERFORMANCE.md) · [채팅 조회 개선](./docs/16_chat-cursor-pagination.md) · [재현 SQL](./docs/sql/chat-pagination/README.md) |
| 관측 기능 | [날씨 캐시](./docs/13_weather-caching-evolution.md) · [ISS 관측 예보](./docs/15_iss-pass-prediction.md) · [천문대 수집·검증·공개](./docs/17_observatory-automation.md) |
| 회원과 콘텐츠 | [소셜 계정 복구](./docs/10_social-account-recovery.md) · [Axios 인증 처리](./docs/14_axios-interceptor-refactoring.md) · [이미지 검열과 업로드](./docs/11_image-upload-pipeline.md) · [비동기 이메일](./docs/12_email-async-processing.md) |
| 운영 | [배포·비용·백업](./docs/07_deployment.md) · [배포 장애 진단](./docs/troubleshooting/deployment-issues.md) · [JWT 복호화 실패](./docs/troubleshooting/deployment-issues.md#jwt-복호화-실패) |
