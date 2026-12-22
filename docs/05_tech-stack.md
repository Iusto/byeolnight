# 05. 기술 스택과 선택 이유

## 서버와 저장소

[앱](../build.gradle)과 [Config Server](../config-server/build.gradle)는 별도 Gradle 프로젝트다. 두 프로젝트 모두 Java 21, Spring Boot 4.2.1, Spring Cloud BOM 2026.0.1를 사용한다. Gradle은 [앱 Wrapper](../gradle/wrapper/gradle-wrapper.properties)와 [Config Server Wrapper](../config-server/gradle/wrapper/gradle-wrapper.properties) 모두 8.14.9이다.

앱은 Jackson 3.1.10과 JJWT가 사용하는 Jackson 2.21.10을 함께 관리한다. Config Server는 Jackson 3.1.10을 사용한다. Gradle 플러그인은 앱과 별개로 의존성을 결정하므로 [보안 검사](../.github/ci/README.md)는 런타임과 빌드·테스트 의존성을 구분한다.

| 필요한 기능 | 기술과 선택 이유 | 구현 |
| --- | --- | --- |
| 환경별 설정 | Spring Cloud Config Server가 실행 프로필에 맞는 설정을 제공한다. 같은 앱 빌드를 환경마다 다른 DB와 외부 서비스에 연결할 수 있다. | [구성도](./03_architecture.md) |
| API와 인증 | Spring MVC로 REST API를 제공하고 springdoc 3.3.0으로 컨트롤러에서 OpenAPI 명세를 생성한다. Spring Security 7.2.1가 JWT 쿠키 인증과 OAuth2 로그인의 접근 권한을 관리한다. | [인증 설정](../src/main/java/com/byeolnight/infrastructure/security/SecurityConfig.java) · [계정 복구](./10_social-account-recovery.md) |
| 게시물 저장과 검색 | 회원·게시물은 MySQL 8에 저장한다. Spring Data JPA의 `Specification`으로 카테고리와 제목·본문·작성자 검색 조건을 조합한다. HOT 게시물은 JPQL로 조회한다. | [검색 조건](../src/main/java/com/byeolnight/repository/post/PostSearch.java) · [게시물 저장소](../src/main/java/com/byeolnight/repository/post/PostRepository.java) · [DB 설계](./08_database-design.md) |
| 인증 상태와 메일 | Redis 7의 키 만료로 인증 정보의 유효 시간을 제한한다. 메일은 큐에 넣어 요청 처리와 SMTP 발송을 분리한다. | [메일 처리](./12_email-async-processing.md) |
| 날씨와 ISS | Caffeine에 지역별 날씨를 보관해 외부 API 호출을 줄인다. ISS는 궤도 데이터와 관측 위치를 바탕으로 `uk.me.g4dpz:predict4java:1.2.3`이 통과 시각을 계산한다. | [날씨 캐시](./13_weather-caching-evolution.md) · [ISS 예보](./15_iss-pass-prediction.md) |

앱의 Spring Security 버전은 Spring Boot가 관리한다. 저장소 루트에서 `.\gradlew.bat dependencyInsight --configuration runtimeClasspath --dependency spring-security-core`를 실행하면 Gradle이 선택한 버전과 의존 경로를 확인할 수 있다.

## 브라우저와 실시간 통신

- **React 19와 TypeScript 6**으로 화면을 구성하고 Vite 8로 빌드한다. i18next 27로 한국어·영어·일본어를 지원한다. [Axios 인터셉터](./14_axios-interceptor-refactoring.md)는 쿠키 전송과 토큰 갱신을 맡고, React Router를 사용하는 각 화면이 인증 결과에 따라 이동할 곳을 정한다.
- **Tiptap**으로 게시글을 편집하고 기존 마크다운 형식으로 저장한다. HTML이나 참조형 링크 등 변환 과정에서 손실될 수 있는 문서는 [원문 편집](../byeolnight-frontend/src/components/post/postMarkdown.ts)으로 연다.
- **TanStack Query**로 [날씨·ISS](../byeolnight-frontend/src/hooks/useWeatherData.ts)와 [천문대 목록](../byeolnight-frontend/src/hooks/useObservatoryCatalog.ts)의 조회 결과를 재사용한다. [지도](../byeolnight-frontend/src/components/ui/ObservatoryMap.tsx)는 Leaflet으로 공개 목록의 좌표를 표시한다.
- **WebSocket**으로 새 채팅 메시지를 즉시 전달한다. 과거 메시지는 [커서 기반 조회](./16_chat-cursor-pagination.md)로 필요한 구간만 불러온다.

프론트엔드의 버전 범위는 [package.json](../byeolnight-frontend/package.json)에 있다. [CI](../.github/workflows/ci.yml)는 pnpm을 사용한다. [pnpm 잠금 파일](../byeolnight-frontend/pnpm-lock.yaml)과 로컬 `npm ci`가 읽는 [npm 잠금 파일](../byeolnight-frontend/package-lock.json)의 버전은 다를 수 있다. CI와 [배포](../.github/workflows/deploy-frontend.yml)는 모두 Node.js 24, pnpm 10.34.10과 `--frozen-lockfile`을 사용한다. 패키지 목록과 pnpm 잠금 파일이 다르면 설치를 중단한다.

## 운영 구성

Lightsail 한 대에서 [Docker Compose](../docker-compose.yml)로 Nginx, 앱, Config Server, MySQL, Redis를 실행한다. 정적 화면과 [검증을 마친 업로드 이미지](./11_image-upload-pipeline.md)는 S3와 CloudFront로 제공해 앱의 파일 전송 부담을 줄인다.

날씨처럼 앱의 서비스를 호출하는 예약 작업은 Spring Scheduling이 맡는다. 서버의 cron은 앱 프로세스와 별도로 MySQL 백업과 [Python 기반 천문대 월간 점검](./17_observatory-automation.md)을 실행한다.

[테스트 방법](./06_testing.md) · [배포 구성과 비용, cron 등록](./07_deployment.md) · [성능 측정](./PERFORMANCE.md)
