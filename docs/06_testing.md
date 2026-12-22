# 06. 테스트 전략

## 로컬에서 실행하기

저장소 루트에서 JDK 21과 Gradle Wrapper로 실행한다. PowerShell에서는 `sh ./gradlew`를 `.\gradlew.bat`로 바꾼다. 전체 테스트를 실행하려면 내장 Redis가 사용할 로컬 포트 `16379`가 비어 있어야 한다.

```sh
# 앱 전체
sh ./gradlew test

# Config Server의 로컬 설정 파일과 HTTP 응답 확인
(cd config-server && sh ./gradlew test)

# 변경한 계층이나 클래스만 실행
sh ./gradlew test --tests 'com.byeolnight.service.*'
sh ./gradlew test --tests 'com.byeolnight.controller.*'
sh ./gradlew test --tests 'com.byeolnight.repository.*'
sh ./gradlew test --tests 'AuthServiceTest'
```

실행 후 `build/reports/tests/test/index.html`에서 실패한 메서드와 예외를 확인한다. `--tests`로 범위를 좁히면 보고서에도 해당 실행 결과만 나온다.

Windows에서 내장 Redis가 `Architecture.isWindows64Bit`의 `arch` 값이 비어 있어 시작하지 못하면 PowerShell에서 `$env:PROCESSOR_ARCHITECTURE`를 확인한다. 값이 없고 `[System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture`가 `X64`인 경우에만 현재 창에서 `$env:PROCESSOR_ARCHITECTURE = 'AMD64'`로 설정한 뒤 다시 실행한다.

## 검증 범위

| 대상 | 검증 방법과 예시 |
|---|---|
| 서비스 | Mockito로 저장소나 외부 API를 대체한다. [인증 서비스](../src/test/java/com/byeolnight/service/auth/AuthServiceTest.java)는 로그인 실패 횟수와 차단된 IP의 접근을, [날씨 캐시](../src/test/java/com/byeolnight/service/weather/WeatherLocalCacheServiceTest.java)는 가상 시계로 만료 경계를 검증한다. |
| 컨트롤러 | [인증 컨트롤러](../src/test/java/com/byeolnight/controller/auth/AuthControllerTest.java)는 `@WebMvcTest`와 MockMvc로 HTTP 상태와 응답을 확인한다. [공통 보안 설정](../src/test/java/com/byeolnight/common/TestSecurityConfig.java)을 쓰고 [JWT 필터](../src/test/java/com/byeolnight/infrastructure/security/JwtAuthenticationFilterTest.java)는 따로 검증한다. |
| 저장소 | [게시글 검색](../src/test/java/com/byeolnight/repository/post/PostRepositoryTest.java)은 `@DataJpaTest`로 복합 조건, 검색어의 특수 문자 처리, 블라인드 글의 노출 범위와 페이지별 결과를 검증한다. [채팅 이력](../src/test/java/com/byeolnight/repository/chat/ChatMessageRepositoryTest.java)은 ID와 생성 시각의 순서를 뒤집어 [페이지 경계에서 중복·누락](./16_chat-cursor-pagination.md)이 생기는지 확인한다. |
| 실시간 채팅 | [WebSocket 테스트](../src/test/java/com/byeolnight/config/ChatWebSocketHandlerTest.java)에서 메시지 저장 결과와 실시간 JSON의 ID·시각을 대조하고 한글 본문, 발신자와 블라인드 상태를 확인한다. |
| Config Server | [설정 서버 테스트](../config-server/src/test/java/com/byeolnight/configserver/ConfigServerApplicationTest.java)는 로컬 임의 포트에서 서버를 띄워 테스트 전용 설정이 프로필에 따라 반환되는지 확인한다. |
| Redis 통합 | [IP 차단 테스트](../src/test/java/com/byeolnight/integration/IpBlockRedisIntegrationTest.java)는 내장 Redis를 띄워 관리자 차단과 로그인 차단 검사가 같은 키를 사용하는지 확인한다. |

저장소 테스트는 기본적으로 [테스트 프로필](../src/test/resources/application-test.yml)의 인메모리 H2를 사용한다. `NON_KEYWORDS=USER` 설정으로 테이블 이름과 예약어 충돌을 피한다. 로컬 실행 전 `SPRING_DATASOURCE_URL` 등 운영 DB 환경 변수가 테스트 설정을 덮어쓰지 않는지 확인한다. 요청의 IP 헤더를 구성할 때는 [TestMockConfig](../src/test/java/com/byeolnight/common/TestMockConfig.java)의 `setupHttpServletRequest()`를 재사용한다.

## 스케줄러 테스트

```sh
# 스케줄러 테스트 세 클래스
sh ./gradlew test --tests 'com.byeolnight.service.scheduler.*'

# 실행 시각만 확인
sh ./gradlew test --tests 'SchedulerCronExpressionTest'
```

| 테스트 | 확인하는 내용 |
|---|---|
| [SchedulerCronExpressionTest](../src/test/java/com/byeolnight/service/scheduler/SchedulerCronExpressionTest.java) | 운영 메서드의 `@Scheduled`에서 `cron`과 `zone`을 읽는다. `CronExpression.next()`로 고정한 금요일과 그다음 토요일의 실행 시각을 확인한다. |
| [SchedulerServiceTest](../src/test/java/com/byeolnight/service/scheduler/SchedulerServiceTest.java) | 저장소와 뉴스 기반 토론 생성 서비스를 모의 객체로 바꾼다. 만료 게시글이나 이전 토론이 없는 경우, 시스템 사용자 조회·생성, 새 토론의 공개 저장과 본문 파싱을 검증한다. |
| [SchedulerUnitTest](../src/test/java/com/byeolnight/service/scheduler/SchedulerUnitTest.java) | 테스트 안에 정의한 예제로 뉴스 재시도 간격과 정리 시각을 계산한다. 토론의 제목·본문 분리, 잘못된 형식의 기본값, 제목 30자·본문 200자 제한을 확인한다. |

### 실행 시각 검증 대상

| 작업 | 실행 시각 | 시간대 |
|---|---|---|
| [삭제 후 30일이 지난 게시글 정리](../src/main/java/com/byeolnight/service/PostCleanupScheduler.java) | 08시 | 스케줄러 기본값 |
| [우주 뉴스 수집](../src/main/java/com/byeolnight/service/crawler/SpaceNewsScheduler.java) | 08시 수집, 당일 뉴스가 없으면 08시 05분과 08시 10분에 재시도 | `Asia/Seoul` |
| [토론 주제 생성](../src/main/java/com/byeolnight/service/discussion/DiscussionTopicScheduler.java) | 08시 05분 | `Asia/Seoul` |
| [쪽지 정리](../src/main/java/com/byeolnight/service/message/MessageCleanupService.java) | 10시 | 스케줄러 기본값 |
| [탈퇴·차단 계정 정리](../src/main/java/com/byeolnight/service/user/WithdrawnUserCleanupService.java) | 10시에는 2년이 지난 계정을 삭제하고, 12시에는 탈퇴 후 30일이 지난 계정의 개인정보를 마스킹한다. | 스케줄러 기본값 |

쪽지 정리 작업은 [조회 조건](../src/main/java/com/byeolnight/repository/MessageRepository.java)에 따라 양쪽의 삭제 표시가 모두 남아 있고 한쪽이라도 삭제한 지 3년이 지난 쪽지를 정리 대상으로 조회한다. 사용자 삭제와 정기 정리의 차이, 삭제 로그의 제약은 [데이터베이스 설계](./08_database-design.md#자동-정리-조건)에 정리했다.

시간대를 지정하지 않은 작업은 스케줄러 기본 시간대를 따른다. [앱 기동 시](../src/main/java/com/byeolnight/ByeolnightApplication.java) 시스템 기본 시간대를 `Asia/Seoul`로 지정한다. 시각 검증은 예약된 메서드를 호출하지 않으므로 실제 뉴스 수집이나 삭제 결과까지 확인하려면 해당 서비스 테스트와 실행 로그를 살펴본다.

## 천문대 지도와 CI

천문대 목록의 월간 점검은 [서버 cron](./07_deployment.md#천문대-목록-월간-점검)이 실행한다. Python `unittest`로 자료 수집·등록·수정·숨김·복원 규칙을 점검하고, Node.js `node:test`로 응답 검증과 장애 시 목록 복구를 확인한다. 실행 명령과 파일별 검증 범위는 [천문대 지도 테스트와 재현](./17_observatory-automation.md#6-테스트와-재현)에 있다.

[CI 워크플로](../.github/workflows/ci.yml)는 `develop`과 `main` 브랜치의 푸시와 PR에서 앱과 Config Server의 테스트와 실행 JAR 빌드, [컨테이너 패치 검사](./18_container-patches.md)를 실행한다. 별도 MySQL 8에서 [SQL 마이그레이션](../db/migration/)을 적용하고 `blind_type` 컬럼과 뉴스·토론 공개 상태를 확인한다.

프론트엔드에서는 Node.js 24와 pnpm 10.34.10을 사용한다. 아래 명령으로 CI의 타입 검사, 린트, 천문대·[채팅 스크롤](../byeolnight-frontend/test/chatHistory.test.mjs)·[편집기](../byeolnight-frontend/test/postEditor.test.mjs)·[다국어](../byeolnight-frontend/test/i18n.test.mjs) 테스트와 빌드를 재현한다.

```sh
cd byeolnight-frontend
pnpm install --frozen-lockfile --strict-peer-dependencies
pnpm run type-check
pnpm exec tsc -p tsconfig.node.json --noEmit
pnpm run lint
pnpm test
pnpm run build
```

[의존성 검사](../.github/ci/README.md)는 두 Gradle 프로젝트와 웹 잠금 파일 두 개를 OSV와 대조한다. 새로 유입된 High 이상 권고는 검사를 실패 처리한다. 기존 권고를 포함한 전체 결과는 CI의 `sca-report`에서 확인한다.

## 이전 검증 기록

| 시점 | 당시 확인한 결과 |
|---|---|
| 2026-12-22 보안 업데이트 | 로컬에서 앱 350건, Config Server 1건, 웹 15건, 천문대 자동화 38건, CI 스크립트 6건이 통과했다. 모의 REST·WebSocket을 연결한 Chrome에서 채팅 이력 스크롤과 실시간 수신 등을 확인했다. Docker 이미지 빌드는 로컬 검증 범위에서 제외했다. |
| 2026-12-14 앱과 Config Server | 앱 테스트 349건과 두 프로젝트 빌드가 통과했다. 고정 시각의 [ISS 통과 예보](../src/test/java/com/byeolnight/service/weather/IssServiceTest.java)와 임시 키를 사용한 [CloudFront 서명](../src/test/java/com/byeolnight/service/file/CloudFrontServiceTest.java)을 포함한다. |
| 2026-12-14 게시글 편집 | Node.js 24와 pnpm 10.34.10에서 테스트 9건, 타입 검사, 린트와 빌드가 통과했다. 로그인과 업로드 응답을 모의 처리한 Chrome에서 기존 글 저장, 이미지 첨부와 크기 조절, 업로드 거절 후 재시도를 확인했다. |
| 2026-12-14 의존성 점검 | 같은 OSV Maven 자료와 대조한 앱·Config Server 런타임 의존성의 일치 권고가 7건에서 0건으로 줄었다. pnpm 감사 결과는 운영 의존성 80건, 개발용 포함 149건에서 각각 0건으로 줄었다. 두 감사 모두 해당 시점에 알려진 패키지 버전 기준이다. |
| 2026-12-10 Lightsail 이전 준비 | 앱 테스트 336건이 통과했다. 별도 MySQL·Redis·Config Server 환경에서 REST API, OpenAPI 155개 경로, 로그인 쿠키와 인증 채팅 송수신을 확인했다. |
| 2026-12-10 데이터 검증 | MySQL 8.0.41에서 마이그레이션 3개를 검증했다. 복원 리허설에서 테이블 32개의 집계값을 대조했다. [최종 복원과 운영 전환 결과](./07_deployment.md#검증) |
| 2026-12-10 프런트엔드 | Node.js 22.16.0과 npm 10.9.2에서 타입 검사·린트·빌드가 통과했다. Vite가 청크 크기 경고를 출력했다. |
| 2026-08-04 | 앱 테스트 242건을 실행했고 실패하거나 건너뛴 테스트는 없었다. |

이전 EC2 환경에서 측정한 날씨·ISS 캐시의 부하 조건, 응답 시간과 목표 충족 여부는 [k6 부하 테스트 결과](./PERFORMANCE.md#날씨와-iss-캐시-부하-테스트)에 기록했다.

[다음 문서 · 07. 배포와 운영](./07_deployment.md)
