# 🔧 기술 스택 상세

> 별 헤는 밤에서 사용된 기술 스택과 선택 배경에 대한 상세한 설명입니다.

## 📋 목차
- [Backend (핵심 역량)](#backend-핵심-역량)
- [Testing & Quality Assurance](#testing--quality-assurance)
- [Frontend (사용자 경험)](#frontend-사용자-경험)
- [Infrastructure & DevOps](#infrastructure--devops)
- [External APIs & Services](#external-apis--services)
- [개발 도구 및 환경](#개발-도구-및-환경)
- [기술 선택 이유](#기술-선택-이유)

---

## Backend (핵심 역량)

### Java 21과 Spring Boot

앱과 Config Server는 Java 21, Spring Boot 4.0.10, Spring Cloud BOM 2025.1.5를 사용한다. 각 프로젝트의 Gradle Wrapper로 빌드한 JAR을 컨테이너에서 실행한다. [앱 빌드 설정](../build.gradle) · [Config Server 빌드 설정](../config-server/build.gradle)

### ⚙️ Spring Cloud Config Server
**선택 배경**: 환경별 설정 분산 문제 해결, 민감 정보 암호화로 보안 강화
- **중앙화된 설정 관리**: 모든 환경 설정을 중앙에서 관리
- **암호화 지원**: 민감한 정보 (DB 비밀번호, API 키 등) 암호화 저장
- **동적 설정 변경**: 애플리케이션 재시작 없이 설정 변경 가능
- **버전 관리**: Git 기반 설정 파일 버전 관리
- **환경별 프로파일**: local, dev, prod 환경별 설정 분리

### 🔐 Spring Security + JWT
**선택 배경**: 세션 기반 인증의 확장성 한계 극복, 무상태 인증으로 로드밸런싱 최적화
- **JWT 토큰**: 무상태 인증으로 서버 확장성 향상
- **시크릿 사전 검증**: 배포 스크립트에서 Config Server 복호화 결과·미해결 placeholder·최소 32바이트를 검사하고, 애플리케이션 시작 시에도 동일한 길이 조건을 재검증
- **HttpOnly 쿠키**: XSS 공격 방지
- **Refresh Token**: 보안과 사용자 편의성 균형
- **OAuth2 통합**: Google, Kakao, Naver 소셜 로그인
- **CORS 설정**: 프론트엔드와의 안전한 통신

### 🗄️ Spring Data JPA + QueryDSL 5.0.0
**선택 배경**: N+1 쿼리 문제 해결, 타입 안전 쿼리로 런타임 오류 방지
- **JPA**: 객체-관계 매핑으로 개발 생산성 향상
- **QueryDSL**: 타입 안전한 쿼리 작성
- **N+1 문제 해결**: @EntityGraph, Fetch Join 활용
- **페이지네이션**: 효율적인 대용량 데이터 처리
- **Auditing**: 생성/수정 시간 자동 관리

### 💾 MySQL 8.0 + Redis 7.0
**선택 배경**: 관계형 데이터 무결성 + 고성능 캐싱, 분산 락으로 동시성 제어
- **MySQL 8.0**: 
  - JSON 데이터 타입 지원
  - 향상된 성능 및 보안
  - 복합 인덱스 최적화
  - 대용량 데이터 처리와 트랜잭션 안정성
- **Redis 7.0**:
  - 세션 저장소
  - 인증코드·JWT 블랙리스트 등 TTL 데이터 저장
  - 메일 메시지 큐 (List + 지연 Sorted Set)
  - 실시간 데이터 저장
  - 토큰 관리, 레이트리밋, 메시지 큐 처리

### 🔒 Redis 자료구조
**선택 배경**: 세션·토큰·레이트리밋과 비동기 메일 상태를 단일 인프라에서 원자적으로 관리
- **List**: 신규 메일 작업과 최종 실패 DLQ
- **Sorted Set**: 실행 시각을 score로 저장하는 지연 재시도 큐
- **Lua**: 실행 시각이 지난 메일 작업 조회와 제거를 원자적으로 처리
- **INCR/TTL**: IP 기반 Rate Limiting과 인증 시도 횟수 관리
- **메일 백오프**: 5/10/20/40초 간격으로 총 5회 시도 후 DLQ 이동
- **수용한 한계**: 신규 List 작업은 처리 확인이 없어 워커 종료 시 유실될 수 있지만, 재요청 가능한 인증 메일 특성과 현재 규모를 고려해 단순한 구조를 유지

### ☁️ AWS S3 (SDK v2.25.17) + CloudFront
**선택 배경**: SSRF 취약점 해결, 서버 부하 분산 및 글로벌 CDN으로 성능 향상
- **서버 검열 후 S3 업로드**: Vision 검열을 통과한 이미지 바이트만 공개 저장
- **CloudFront Signed URL**: 보안이 강화된 파일 조회
- **OAC (Origin Access Control)**: S3 직접 접근 차단
- **글로벌 CDN**: 전 세계 빠른 파일 전송
- **SSRF 방지**: 서버 사이드 요청 위조 공격 차단

### 🔌 Native WebSocket과 HttpOnly 쿠키

- **메시지 형식**: 브라우저와 서버가 `/ws`에서 JSON 텍스트 메시지를 주고받는다.
- **인증**: 핸드셰이크에서 쿠키로 사용자를 식별한다. 로그인한 사용자가 보낸 채팅은 세션의 작성자 정보로 저장한다.
- **하트비트**: 서버는 `{"type":"ping"}`을 보낸 연결에만 `{"type":"pong"}`을 반환한다.
- **재연결 로직**: 네트워크 장애 시 자동 재연결
- **브로드캐스트**: 전체 사용자 대상 메시지 전송

### ⏰ Spring Scheduling
**선택 배경**: 외부 크론 서버 불필요, 애플리케이션 내장으로 운영 복잡도 감소
- **@Scheduled**: 간단한 스케줄링 설정
- **Cron 표현식**: 복잡한 스케줄링 지원
- **비동기 처리**: @Async로 성능 최적화
- **예외 처리**: 스케줄링 작업 예외 처리
- **모니터링**: 스케줄링 작업 실행 로그

### 📚 Swagger (OpenAPI 3)
**선택 배경**: API 문서 수동 관리 부담 해소, 자동 생성으로 문서-코드 동기화 보장
- **자동 문서 생성**: 코드 기반 API 문서 자동 생성
- **인터랙티브 UI**: 브라우저에서 직접 API 테스트 가능
- **스키마 정의**: 요청/응답 모델 자동 문서화
- **인증 지원**: JWT 토큰 기반 API 테스트
- **다운로드**: OpenAPI 3.0 스펙 다운로드 가능

---

## Testing & Quality Assurance

### 🧪 JUnit 5 + Mockito
**123개 테스트 100% 통과 ✅**
- **JUnit 5**: 최신 테스트 프레임워크
- **Mockito**: Mock 객체 생성 및 검증
- **@ExtendWith**: 테스트 확장 기능
- **@ParameterizedTest**: 매개변수화된 테스트
- **@TestMethodOrder**: 테스트 실행 순서 제어

### 🎭 TestMockConfig
**선택 배경**: 공통 Mock 설정으로 테스트 코드 93% 감소
- **중앙화된 Mock 설정**: 모든 테스트에서 공통 Mock 사용
- **@MockBean**: Spring Boot 테스트용 Mock Bean
- **Lenient Mock**: 엄격한 검증 완화로 안정성 향상
- **테스트 격리**: 각 테스트 간 독립성 보장
- **설정 재사용**: Mock 설정 코드 중복 제거

### ✅ AssertJ
**선택 배경**: 유창한 API 기반 테스트 검증
- **Fluent API**: 읽기 쉬운 테스트 코드
- **다양한 Assertion**: 컬렉션, 예외, 날짜 등 다양한 검증
- **커스텀 Assertion**: 도메인 특화 검증 로직
- **에러 메시지**: 명확한 실패 메시지 제공
- **IDE 지원**: 자동완성 및 타입 안전성

### 🏗️ Spring Boot Test
**선택 배경**: 통합 테스트 및 슬라이스 테스트
- **@SpringBootTest**: 전체 애플리케이션 컨텍스트 테스트
- **@WebMvcTest**: 웹 레이어 슬라이스 테스트
- **@DataJpaTest**: JPA 레이어 슬라이스 테스트
- **@TestConfiguration**: 테스트 전용 설정
- **TestContainers**: 실제 데이터베이스 테스트

---

## Frontend (사용자 경험)

### ⚛️ React 18.3.1 + TypeScript 5.8.3
**선택 배경**: 컴포넌트 기반 UI, 타입 안전성
- **React 18**: 
  - Concurrent Features
  - Automatic Batching
  - Suspense 개선
  - 컴포넌트 기반 UI 구성과 상태 관리
- **TypeScript**:
  - 정적 타입 검사
  - IDE 지원 향상
  - 런타임 오류 방지
  - 인터페이스 정의
  - 타입 안정성으로 런타임 오류 방지

### ⚡ Vite 6.3.5 + TailwindCSS 3.4.1
**선택 배경**: 빠른 개발 서버, 유틸리티 우선 스타일링
- **Vite**:
  - 빠른 HMR (Hot Module Replacement)
  - ES 모듈 기반 번들링
  - 플러그인 생태계
  - 빠른 개발 서버와 번들링 최적화
- **TailwindCSS**:
  - 유틸리티 우선 CSS
  - 반응형 디자인
  - 다크 모드 지원
  - 커스텀 테마
  - 빠른 스타일링과 일관된 디자인 시스템

### 🛣️ React Router DOM 7.6.2
**선택 배경**: 클라이언트 사이드 라우팅
- **중첩 라우팅**: 복잡한 UI 구조 지원
- **Lazy Loading**: 코드 스플리팅으로 성능 최적화
- **Protected Routes**: 인증 기반 라우트 보호
- **History API**: 브라우저 히스토리 관리
- **동적 라우팅**: 매개변수 기반 라우팅
- **SPA 라우팅과 페이지 네비게이션**

### 🌐 Axios 1.7.9와 브라우저 WebSocket
**선택 배경**: HTTP 통신 및 WebSocket 연결
- **Axios**:
  - HTTP 클라이언트
  - 인터셉터 지원
  - 요청/응답 변환
  - 에러 처리
  - HTTP 요청 인터셉터와 JWT 자동 갱신
- **브라우저 WebSocket**:
  - JSON 채팅 메시지 송수신
  - 자동 재연결
  - 현재 연결의 ping/pong 확인

### 🌍 React i18next
**선택 배경**: 다국어 지원 (한국어, 영어, 일본어)
- **네임스페이스**: 번역 파일 분리 관리
- **Lazy Loading**: 필요한 언어만 로드
- **Pluralization**: 복수형 처리
- **Interpolation**: 동적 값 삽입
- **Context**: 문맥에 따른 번역

### ✏️ Toast UI Editor 3.1.0
**선택 배경**: 마크다운 기반 에디터, 커스텀 툴바
- **WYSIWYG + Markdown**: 두 가지 편집 모드
- **커스텀 툴바**: 색상 변경, 텍스트 정렬 추가
- **플러그인**: 다양한 확장 기능
- **이미지 업로드**: 드래그 앤 드롭 지원
- **실시간 미리보기**: 작성 중 미리보기
- **마크다운 기반 리치 텍스트 에디터**

### 📷 ImageUploader 컴포넌트
**선택 배경**: 재사용 가능한 이미지 업로드 시스템, 클립보드 지원
- **재사용성**: 여러 컴포넌트에서 공통 사용
- **클립보드 지원**: Ctrl+V로 이미지 붙여넣기
- **진행률 표시**: 업로드 진행률 실시간 표시
- **에러 처리**: 사용자 친화적 에러 메시지
- **미리보기**: 업로드 전 이미지 미리보기

### 🔧 기타 유틸리티
- **React Markdown 10.1.0**: 마크다운 렌더링 및 HTML 변환
- **Day.js**: 경량 날짜 처리 라이브러리
- **jwt-decode**: JWT 토큰 파싱과 만료 시간 체크

---

## Infrastructure & DevOps

### Docker Compose와 GitHub Actions

백엔드는 한 서버에서 Nginx, 앱, Config Server, MySQL, Redis를 함께 실행한다. CI가 `develop`과 `main`의 변경을 검사하고, `main` CI가 성공하면 배포 워크플로가 실행된다. 백엔드는 대상 서버에서 JAR과 이미지를 빌드하며, 프론트엔드는 별도로 빌드해 S3에 올린다. [배포 가이드](./07_deployment.md)

### CloudFront와 Nginx

브라우저는 CloudFront에 HTTPS로 접속한다. CloudFront는 정적 파일과 이미지를 S3에서 읽고, API와 채팅 요청은 HTTP로 원본 서버의 Nginx에 전달한다. Nginx는 `/ws`에서 WebSocket 연결을 유지한다. [Nginx 설정](../nginx/default.conf)

---

## External APIs & Services

### 📧 Gmail SMTP
**선택 배경**: 이메일 인증 시스템
- **높은 전달률**: Gmail의 높은 이메일 전달률
- **보안**: OAuth2 인증
- **HTML 템플릿**: 풍부한 이메일 디자인
- **대용량**: 일일 전송 한도 충분
- **모니터링**: 전송 상태 추적

### 📰 NewsData.io
**선택 배경**: 우주/과학 뉴스 데이터 수집
- **실시간 뉴스**: 최신 뉴스 실시간 수집
- **다양한 소스**: 전 세계 뉴스 소스
- **카테고리 필터**: 과학/기술 카테고리 필터
- **언어 지원**: 다국어 뉴스 지원
- **API 안정성**: 높은 가용성

### 👁️ Google Vision API
**선택 배경**: 이미지 콘텐츠 검증 및 부적절 콘텐츠 차단
- **AI 기반 분석**: 고정확도 이미지 분석
- **다양한 카테고리**: 성인, 폭력, 의료 등 감지
- **실시간 처리**: 빠른 이미지 분석
- **확장성**: 대용량 이미지 처리
- **정확도**: 높은 감지 정확도

### 🤖 Claude/OpenAI API
**선택 배경**: AI 기반 콘텐츠 요약 및 토론 주제 생성
- **Claude API**:
  - 긴 텍스트 처리 우수
  - 한국어 지원
  - 안전한 AI 응답
- **OpenAI API**:
  - GPT 모델 활용
  - 창의적 콘텐츠 생성
  - 다양한 모델 선택
  - 뉴스 번역, 요약, AI 분석 및 토론 주제 생성

### 🌤️ OpenWeatherMap API
**선택 배경**: 실시간 날씨 데이터 및 별 관측 조건 분석
- **정확한 날씨**: 높은 정확도의 날씨 정보
- **글로벌 커버리지**: 전 세계 날씨 데이터
- **다양한 데이터**: 온도, 습도, 구름량, 시정 등
- **예보**: 시간별/일별 예보
- **API 안정성**: 높은 가용성
- **장애 격리**: 1초 후 1회 재시도하고, 실패 시 마지막 성공 캐시를 `STALE`로 최대 2시간 제공
- **상태 공개**: `FRESH`/`STALE`/`UNAVAILABLE`과 마지막 성공 시각을 응답에 포함해 오래된 정보를 현재값처럼 표시하지 않음

### 🚀 NASA Open APIs
**선택 배경**: 실제 우주 데이터 제공
- **NeoWs API**: 지구 근접 소행성 정보
- **DONKI API**: 우주 기상 정보
- **ISS API**: 국제우주정거장 위치
- **무료 제공**: NASA에서 무료 제공
- **신뢰성**: 공식 우주 기관 데이터

### 🎬 YouTube Data API
**선택 배경**: 우주 관련 영상 자동 수집 및 번역
- **영상 검색**: 키워드 기반 영상 검색
- **메타데이터**: 제목, 설명, 썸네일 등
- **통계 정보**: 조회수, 좋아요 등
- **채널 정보**: 채널별 영상 수집
- **API 안정성**: Google의 안정적인 API

### 🔐 OAuth2 소셜 로그인
**선택 배경**: 사용자 편의성과 보안성 향상
- **Google OAuth2**: 가장 널리 사용되는 소셜 로그인
- **Kakao OAuth2**: 한국 사용자 친화적
- **Naver OAuth2**: 한국 사용자 친화적
- **보안**: OAuth2 표준 프로토콜
- **사용자 편의**: 별도 회원가입 불필요

---

## 개발 도구 및 환경

### 💻 개발 환경
- **IDE**: IntelliJ IDEA Ultimate, VS Code
- **Java**: OpenJDK 21
- **Node.js**: 18.x LTS
- **Package Manager**: pnpm (70% 빠른 설치, 50% 적은 디스크 사용)
- **Git**: 버전 관리 및 협업

### 🔧 빌드 도구
- **Gradle**: Java 프로젝트 빌드
- **Vite**: 프론트엔드 빌드
- **Docker**: 컨테이너 빌드
- **GitHub Actions**: CI/CD 파이프라인

### 📊 모니터링 및 로깅
- **Spring Boot Actuator**: 애플리케이션 모니터링
- **Logback**: 로깅 프레임워크
- **Micrometer**: 메트릭 수집
- **Swagger UI**: API 문서 및 테스트

### 🛡️ 보안 도구
- **CodeQL**: 정적 코드 분석
- **Dependabot**: 의존성 취약점 검사
- **OWASP**: 보안 가이드라인 준수
- **SonarQube**: 코드 품질 분석

---

## 기술 선택 이유

### 🚀 초기 개발에서 Spring Boot 3.x를 선택한 배경
- **Virtual Threads 지원**: Java 21의 가상 스레드로 동시성 처리 개선
- **Native Image 지원**: GraalVM을 통한 빠른 시작 시간과 메모리 효율성
- **보안 강화**: Spring Security 6.x의 최신 보안 기능 활용

### 🔒 왜 Redis를 선택했나?
- **토큰 관리**: JWT Refresh Token의 TTL 관리와 블랙리스트 처리
- **메시지 큐**: Redis List + Sorted Set + Lua를 활용한 비동기 메일 전송 및 지연 재시도
- **레이트리밋**: TTL이 있는 원자적 카운터로 업로드·인증 요청 제한
- **의도적 분리**: 날씨 캐시는 단일 인스턴스 특성에 맞춰 Redis가 아닌 로컬 Caffeine을 사용

### 🔌 왜 WebSocket을 선택했나?
- **실시간성**: HTTP 폴링 대비 성능 최적화
- **양방향 통신**: 채팅과 알림을 위한 서버 → 클라이언트 푸시
- **연결 관리**: 하트비트와 재연결 로직으로 안정성 확보

### ☁️ 왜 서버 검열 후 S3 업로드를 선택했나?
- **공개 전 검열**: Vision SafeSearch 통과 전에는 S3 공개 객체를 만들지 않음
- **실패 폐쇄**: 검열 API 오류도 업로드 거부로 처리
- **트레이드오프**: 최대 10MB 이미지 바이트를 WAS가 처리하지만 콘텐츠 노출 방지를 우선

### 🧪 왜 TestMockConfig를 도입했나?
- **코드 중복 제거**: 공통 Mock 설정으로 테스트 코드 93% 감소
- **테스트 안정성**: Lenient Mock으로 테스트 실행 안정성 향상
- **유지보수성**: 중앙화된 Mock 설정으로 변경 사항 일괄 적용

### 📦 왜 pnpm을 선택했나?
- **성능**: npm 대비 70% 빠른 설치 속도
- **디스크 효율**: 50% 적은 디스크 사용량
- **의존성 관리**: 더 엄격한 의존성 관리
- **호환성**: npm과 완전 호환

---

## 🔗 관련 문서

- [🚀 상세 기능 설명](./04_core-domains.md)
- [🏗️ 아키텍처 가이드](./03_architecture.md)
- [📊 성능 최적화](./PERFORMANCE.md)
- [🧪 테스트 가이드](./06_testing.md)
- [📦 배포 가이드](./07_deployment.md)
- [📊 데이터베이스 설계](./08_database-design.md)

---

[다음 문서 · 06. 테스트 전략](./06_testing.md)
