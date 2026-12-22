# 07. 배포와 운영

## 배포 경로

사용자는 `https://byeolnight.com` 한 도메인으로 접속한다. CloudFront가 프론트엔드와 업로드 이미지를 각각의 S3 원본에서 읽고, API와 WebSocket 요청은 `origin.byeolnight.com`에 HTTP 80번 포트로 보낸다. Route 53의 A 레코드가 백엔드 주소를 가리킨다. Nginx는 천문대 공개 목록을 파일에서 직접 제공하고, 나머지 API는 `app:8080`으로 전달한다. `/ws`에서는 WebSocket 업그레이드를 처리한다. [프로젝트 아키텍처](../README.md) · [Nginx 설정](../nginx/default.conf)

백엔드는 버지니아 북부(`us-east-1`)의 Lightsail Ubuntu 24.04 서버에서 운영한다. 한 서버에서 다음 다섯 서비스를 Docker Compose로 실행한다. [Compose 설정](../docker-compose.yml)

| 서비스 | 역할 | 재배포 시 유지할 데이터 |
| --- | --- | --- |
| `nginx` | API 및 실시간 채팅 요청 전달 | 저장소의 프록시 설정 |
| `app` | REST API, WebSocket, 예약 작업, 이메일 작업자 | ISS 궤도 파일용 `iss_tle_data` 볼륨 |
| `config-server` | 앱에 환경별 설정 제공 | 읽기 전용으로 마운트한 비공개 `config-repo` |
| `mysql` | 게시물·회원 등 애플리케이션 데이터 저장 | `mysql_data` 볼륨과 `schema_migrations` 이력 |
| `redis` | 이메일 큐·인증 상태·레이트 리밋 | `redis_data` 볼륨과 키 만료 시간 |

## 서버 선택과 비용

이전 EC2는 `t3.small` 한 대에서 매일 한국시간 07시부터 자정까지 가동했다. 가동 16시간째 앱과 Config Server가 각각 약 706MiB·193MiB를 사용했고, 호스트의 사용 가능 메모리는 531MiB, 스왑 사용량은 620MiB였다. MySQL과 배포 시 Java 빌드까지 같은 서버에서 실행하므로 메모리 2GB를 유지했다.

| 방식 | 월 산정 조건 | 세전 서버비 |
| --- | --- | ---: |
| 기존 EC2 | 버지니아 북부 Linux `t3.small` 517시간 × $0.0208, gp3 30GiB × $0.08, 고정 공인 IPv4 730시간 × $0.005 | 약 $16.80 |
| Lightsail | 같은 리전 Linux `small_3_0`, 2 vCPU, 메모리 2GB, SSD 60GB, 공인 IPv4 포함, 상시 가동 | $12.00 |
| 이전 EC2의 EBS 스냅샷 | 표준 스냅샷 1개의 전체 데이터 크기 32,210,157,568바이트(약 30GiB), 저장 단가 월 $0.05/GB | 약 $1.50 |

Lightsail과 이전 시점의 스냅샷을 한 달 내내 유지하면 **월 약 $13.50**으로 예상된다. 기존 EC2 추정액($16.80) 대비 월 약 $3.30(20%) 절감이다. S3·CloudFront·Route 53, 세금 및 초과 사용료는 산정에서 제외했다. [EC2 리전 가격](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/current/us-east-1/index.csv) · [공인 IPv4 요금](https://aws.amazon.com/vpc/pricing/) · [Lightsail 요금](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-bundles.html) · [EBS 스냅샷 요금](https://aws.amazon.com/ebs/pricing/)

## 일상 배포

1. `develop`에서 변경을 검증하고 `main`을 대상으로 PR을 병합한다. `main`의 CI가 성공하면 백엔드와 프론트엔드 배포 워크플로가 각각 실행된다. [CI](../.github/workflows/ci.yml)
2. 백엔드 워크플로는 SSH로 `ubuntu@origin.byeolnight.com`에 접속해 `/home/ubuntu/byeolnight`에서 대상 커밋의 `deploy.sh`를 실행한다. 서버 작업 디렉터리에는 Compose용 환경 설정이 필요하다. 배포 SSH 키와 비공개 설정 저장소 읽기 권한은 Actions 시크릿으로 공급한다. [백엔드 배포](../.github/workflows/deploy-backend.yml)
3. 배포 스크립트는 설정 저장소를 동기화하고 Java 빌드를 마친 뒤 Config Server와 앱 이미지를 순서대로 빌드한다. 두 이미지가 [Alpine 패치 기준](./18_container-patches.md)을 통과하면 Config Server를 시작하고 JWT 설정을 검증한다. MySQL·Redis 이미지가 바뀌면 [백업과 격리 복구 검증](./18_container-patches.md#운영-전환과-복구)을 거쳐 저장소를 교체한다. 그 뒤 DB 마이그레이션 이력을 확인하고 앱과 Nginx를 기동한다. 앱과 Config Server의 상태는 각 컨테이너 안에서 확인한다. [배포 스크립트](../deploy.sh)
4. 프론트엔드 워크플로는 배포 대상 커밋으로 빌드한 파일을 S3에 올린 뒤 CloudFront 캐시를 무효화한다. [프론트엔드 배포](../.github/workflows/deploy-frontend.yml)

## 로컬 개발 환경 설정과 빌드

| 환경 | 용도 | 실행 위치 |
| --- | --- | --- |
| 로컬 개발 | 앱·Config Server 기동, 프론트엔드 개발 서버, 회귀 테스트 | JDK 21, Gradle Wrapper, Node.js가 설치된 개발 PC |
| 격리 통합 테스트 | MySQL·Redis 연결, 설정 전달, OpenAPI·사용자 기능 확인 | 테스트 전용 DB·Redis·설정 디렉터리 |
| 운영 | CloudFront와 S3, 백엔드 Docker Compose 배포 | GitHub Actions 및 배포 서버 |

### 프로젝트 설정

저장소를 처음 받는 경우 `git clone https://github.com/Iusto/byeolnight.git`을 실행하고 프로젝트 루트로 이동한다. 앱과 Config Server는 별도 Gradle 프로젝트다. 프론트엔드는 CI와 같은 Node.js 24와 pnpm 10.34.10으로 검증한다. [package.json](../byeolnight-frontend/package.json)의 `packageManager` 필드에서 프로젝트의 pnpm 버전을 지정한다.

```sh
# 앱과 Config Server 빌드
sh ./gradlew clean build
sh ./config-server/gradlew -p config-server clean build

# 프론트엔드 회귀 테스트, 타입 검사, 린트와 빌드
cd byeolnight-frontend
pnpm install --frozen-lockfile --strict-peer-dependencies
pnpm run type-check
pnpm exec tsc -p tsconfig.node.json --noEmit
pnpm run lint
pnpm test
pnpm run build
```

### 로컬 실행 방법

1. 테스트 전용 MySQL과 Redis를 준비한다. 테스트 프로필의 DB·Redis 연결 정보와 애플리케이션이 사용하는 외부 연동의 테스트용 값을 별도 설정 디렉터리에 둔다. 여기서는 `audit` 프로필에 맞춰 `byeolnight-audit.properties`를 준비한다. 설정 전달을 확인할 수 있도록 테스트용 `site.base-url`을 지정한다. 로컬에서 로그인을 검증할 때는 이 프로필에만 `app.security.cookie.domain=`을 빈 값으로 설정해 [인증 쿠키](../src/main/java/com/byeolnight/service/auth/AuthCookieService.java)가 운영 도메인으로 제한되지 않도록 한다.
2. Config Server에서 `SPRING_CLOUD_CONFIG_SERVER_NATIVE_SEARCH_LOCATIONS`를 해당 디렉터리의 `file:` URI로 지정하고, 프로젝트 루트에서 `sh ./config-server/gradlew -p config-server bootRun`으로 기동한다.
3. 별도 터미널에서 앱의 `SPRING_PROFILES_ACTIVE=audit`, `CONFIG_SERVER_URI=http://127.0.0.1:8888`, `CONFIG_SERVER_FAIL_FAST=true`를 지정한 뒤 `sh ./gradlew bootRun`을 실행한다.
4. `byeolnight-frontend/.env.local`에 `VITE_API_BASE_URL=/api`를 지정한다. [Axios](../byeolnight-frontend/src/lib/axios.ts)가 요청에 `/api`를 붙이고 [Vite 프록시](../byeolnight-frontend/vite.config.ts)가 `http://localhost:8080`으로 전달한다. 셸에서 같은 변수를 설정하면 프록시 대상까지 바뀌므로 이 값은 파일에서만 지정한다.
5. `byeolnight-frontend`에서 `pnpm run dev`를 실행하고 `http://localhost:5173`으로 접속한다. [채팅 WebSocket](../byeolnight-frontend/src/components/chat/ChatConnector.ts)은 `VITE_WS_URL`이 없으면 localhost에서 `ws://localhost:8080/ws`로 직접 연결한다.

| 로컬 접속 URL | 확인할 내용 |
| --- | --- |
| `http://localhost:5173` | 프론트엔드 개발 서버 |
| `http://localhost:8888/actuator/health` | Config Server 준비 상태 |
| `http://localhost:8080/actuator/health` | 백엔드 상태 |
| `http://localhost:8080/v3/api-docs` | 앱이 생성한 OpenAPI 문서 |

### Config Server 연동 검증

2026-12-04 [보안 업데이트](https://github.com/Iusto/byeolnight/pull/186) 당시 앱 테스트 336개가 통과했다. 당시 Config Server는 별도 테스트 소스가 없어 JAR 기동 후 전용 MySQL 8.0.41과 Redis 7.4.11 환경에서 앱까지 설정이 전달되는지 확인했다. [서버 설정](../config-server/src/main/resources/application.yml) · [클라이언트 설정](../src/main/resources/bootstrap.yml)

| 기본 포트에서 확인할 요청 | 확인한 결과 |
| --- | --- |
| `GET http://127.0.0.1:8888/byeolnight/audit` | HTTP 200. Config Server가 테스트의 `site.base-url` 값을 반환했다. |
| `GET http://127.0.0.1:8080/robots.txt` | HTTP 200. 앱이 같은 값을 사이트맵 주소에 사용했다. |
| `GET http://127.0.0.1:8080/v3/api-docs` | HTTP 200. OpenAPI 3.1.0 문서에 경로 155개와 스키마 127개가 생성됐다. |

OAuth 제공자 로그인, AWS 연동, 운영 배포는 이 로컬 검증 범위에서 제외했다. 현재는 [Config Server 통합 테스트](./06_testing.md#검증-범위)에서 로컬 설정 파일을 읽어 프로필별 HTTP 응답을 확인한다.

## MySQL 일일 백업

Lightsail 서버의 root cron이 매일 23:30 UTC(다음 날 한국시간 08:30)에 백업을 실행한다. 서버의 Linux 체크아웃 루트에서 아래 명령으로 설치한다. 설치본은 배포와 자동으로 동기화되지 않으므로 스크립트를 변경하면 다시 설치한다. [MySQL 백업 스크립트](../mysql-backup.sh)

```sh
sudo install -d -o root -g root -m 0700 /home/ubuntu/mysql-backups
sudo install -o root -g root -m 0700 mysql-backup.sh /usr/local/sbin/byeolnight-mysql-backup
```

시스템 시간대가 UTC인 서버에서 `sudo crontab -e`를 열고 아래 항목을 한 번만 등록한다. 명령의 `TZ=Asia/Seoul`은 백업 파일과 로그의 시각에 적용된다.

```cron
30 23 * * * umask 077 && PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin TZ=Asia/Seoul /bin/bash /usr/local/sbin/byeolnight-mysql-backup >> /home/ubuntu/mysql-backups/cron.log 2>&1
```

`/home/ubuntu/mysql-backups`에 SQL 덤프(`logical_*.sql.gz`), 데이터 디렉터리 압축본(`physical_*.tar.gz`), SHA-256 체크섬을 저장한다. 보존 기준은 7일이며 같은 디렉터리의 `cron.log`에서 실행 결과를 확인한다. 백업 파일도 같은 서버 디스크에 있으므로 디스크를 잃으면 함께 사라진다. Lightsail의 인스턴스 자동 스냅샷은 별도 기능이며 현재 꺼져 있다.

MySQL을 복구할 때는 먼저 SQL 덤프를 격리한 DB에 복원해 검증한다. 데이터 디렉터리 압축본은 MySQL이 실행 중일 때 만들어지므로 체크섬이 맞더라도 파일 간 일관성이 보장되지 않는다.

## 천문대 목록 월간 점검

매월 5일 00:17 UTC(한국시간 09:17)에 Lightsail의 cron이 [한국천문연구원](https://astro.kasi.re.kr/learning/pageView/6388), [한국천문우주과학관협회](https://kasma.kr/bbs/board.php?bo_table=brd5_2), [전국과학관길라잡이](https://smart.science.go.kr/scienceMuseum/subject/list.action?code=1&museum_med_cd=470)의 전체 목록을 수집한다. 점검 스크립트는 운영기관 안내와 대조해 확인된 변경을 지도에 반영한다. 시설 등록·수정과 폐관·재개관 판정 기준은 [천문대 목록 수집·검증과 지도 자동 갱신](./17_observatory-automation.md)에서 확인할 수 있다.

세 기관 중 한 곳이라도 목록 수집에 실패하면 이번 회차의 변경을 모두 보류한다. 운영자는 비공개 보고서에서 실패 원인과 보류 사유를 확인하고 장기 누락, 좌표 불일치, 임시휴관 등의 항목을 공식 안내와 대조한다. 월간 작업에는 DB 접속, 외부 API 키, GitHub API 또는 토큰이 필요하지 않다.

[천문대 지도](https://byeolnight.com/observatories)는 [공개 목록](https://byeolnight.com/api/public/observatories)을 불러온다. Nginx는 서버의 `/var/lib/byeolnight-observatory/public/observatories.json`을 읽기 전용으로 제공한다. 지도에 대체 목록 안내가 나타나면 공개 응답과 이 파일을 먼저 비교한다. 브라우저는 조회 실패 시 마지막 정상 응답을, 저장된 응답도 없으면 [앱에 포함된 초기 목록](../byeolnight-frontend/src/data/observatories.json)을 보여준다.

최초 설치 후에는 `deploy.sh`가 [설치 스크립트](../ops/observatories/sync-install.sh)를 실행해 점검 코드와 초기 목록, [시설별 출처 연결](../ops/observatories/source-links.json)을 함께 갱신한다. 이때 `--publish-only`로 새 초기 목록과 저장된 판정 이력을 합쳐 공개 파일을 다시 만든다. 외부 목록은 월간 점검에서 수집한다.

### 최초 설치

Lightsail의 Linux 체크아웃 루트에서 전용 계정과 보고서 디렉터리를 준비한다. 설치 스크립트는 파일이 달라지면 root 소유의 새 버전을 만들고, 준비가 끝나면 `/opt/byeolnight-observatory` 링크를 새 버전으로 전환한다.

```sh
getent passwd byeolnight-observatory >/dev/null || sudo useradd --system --user-group --no-create-home --home-dir /var/lib/byeolnight-observatory --shell /usr/sbin/nologin byeolnight-observatory
sudo install -d -o byeolnight-observatory -g byeolnight-observatory -m 0750 /var/lib/byeolnight-observatory
sudo /bin/sh ops/observatories/sync-install.sh
```

시스템 시간대가 UTC인 서버에서 월간 예약은 `/etc/cron.d/byeolnight-observatory`에 등록한다. 이 파일은 시간 필드 다음에 실행 계정을 적는다. 앞 절의 MySQL 예약은 `sudo crontab -l`로 확인한다.

```sh
sudo install -o root -g root -m 0644 /dev/stdin /etc/cron.d/byeolnight-observatory <<'CRON'
17 0 5 * * byeolnight-observatory cd -P /opt/byeolnight-observatory && /usr/bin/python3 ./audit.py --state-dir /var/lib/byeolnight-observatory --catalog ./observatories.json
CRON
```

### 점검과 보고서 확인

**최근 보고서 조회**는 기존 점검 결과만 읽는다. 보고서는 실행마다 `/var/lib/byeolnight-observatory/runs/<UTC 실행 ID>/report.md`에 저장된다.

```sh
latest_report=$(sudo find /var/lib/byeolnight-observatory/runs -mindepth 2 -maxdepth 2 -name report.md | sort | tail -n 1)
test -n "$latest_report" && sudo cat "$latest_report"
```

**수동 점검은 공개 지도까지 갱신한다.** 최초 설치 후 또는 서버 중지로 예약 실행을 놓쳤을 때 아래 명령으로 목록을 다시 수집하고 판정 결과를 반영한다.

```sh
sudo -u byeolnight-observatory /bin/sh -c 'cd -P /opt/byeolnight-observatory && /usr/bin/python3 ./audit.py --state-dir /var/lib/byeolnight-observatory --catalog ./observatories.json'
```

서버를 옮길 때는 비교 기준과 검토 이력이 들어 있는 `/var/lib/byeolnight-observatory`도 복사한다.

## 호스트 이전과 복원

1. 새 서버에 고정 IP를 연결하고 Docker Compose와 Java 21을 준비한다. 현재 배포 커밋, 이미지, 운영 설정, 볼륨 이름을 확인한다. 새 서버로 트래픽을 보내기 전에 별도 DB에서 복원을 연습한다. 운영 메일 큐를 복원한 앱을 양쪽에서 동시에 실행하면 중복 발송될 수 있다.
2. 최종 복사 시 기존 앱의 쓰기·예약 작업·큐 처리를 중지한다. MySQL 일관 백업과 마이그레이션 이력, Redis의 큐·인증 상태, ISS 볼륨을 옮긴다. S3의 이미지와 정적 파일은 기존 버킷에 둔다.
3. 새 서버의 MySQL 테이블별 행 수와 데이터 검증값, Redis 상태, ISS 파일을 원본과 대조한다. Config Server·MySQL·Redis가 준비되면 새 앱 한 곳에서만 작업자를 실행한다.
4. 새 서버의 공개 API를 확인한 뒤 Route 53에서 `origin.byeolnight.com` A 레코드를 새 고정 IP로 전환한다. DNS 응답, CloudFront 경유 API, WebSocket과 세션 동작을 확인한다. 기존 서버를 대상으로 하던 야간 중지·기동 자동화도 확인한다.
5. 다시 EC2에서 운영할 때는 새 인스턴스와 고정 IP를 준비한다. 보관한 스냅샷은 이전 당시의 디스크 상태를 담고 있다. Lightsail의 쓰기와 작업자를 중지하고 최신 MySQL·Redis·ISS 데이터를 새 EC2에 동기화한 뒤, 3~4단계에 따라 검증·전환한다. 배포 워크플로의 SSH 호스트 공개키도 새 서버에 맞게 갱신한다.

## 검증

### 2026-12-10 운영 전환 기록

한국시간 23:25:34에 기존 EC2의 쓰기를 중지했다. 23:29:04에 새 원본이 요청을 받을 준비를 마쳤고, 23:29:18에 Route 53에서 원본 A 레코드를 변경했다. 변경 상태가 `INSYNC`에 도달한 뒤 CloudFront 경유 요청이 Lightsail까지 도착하는 것을 확인했다. 기존 EC2의 기동·중지를 담당하던 EventBridge Scheduler 일정 2개와 EventBridge 규칙 2개를 비활성화했다.

| 범위 | 확인 결과 |
| --- | --- |
| 최종 데이터 복원 | MySQL 32개 테이블 3,966행의 내용, 마이그레이션 이력, 스키마와 실제 문자셋이 원본과 일치했다. Redis 값과 만료 시간, ISS 파일 체크섬도 대조했다. 최종 DB에 남은 테스트 계정은 0개였다. |
| 공개 서비스 | CloudFront HTTPS 홈페이지와 인기 게시글 API가 응답했다. 게시글 응답은 `success: true`였고, 캐시 미스 요청을 새 서버의 Nginx 로그와 대조했다. 비로그인 `/api/auth/me`는 HTTP 200과 `data: null`을 반환했고 공개 `/ws`는 WSS 연결을 수락했다. |
| Lightsail 격리 복원 환경 | 테스트 계정으로 로그인해 HttpOnly 쿠키 발급, 내 계정·회원 프로필 조회, 인증 사용자 WebSocket 연결과 ping/pong, 로그아웃을 확인했다. 공개 서비스의 기존 사용자 계정은 사용하지 않았다. |
| 로컬 회귀 | 앱 테스트 336개가 통과했다. 프론트엔드 타입 검사·린트·빌드, 로컬 인증 채팅 송수신 결과는 [테스트 전략](./06_testing.md)에 있다. |

후속 정리 시 Lightsail MySQL에서 게시글 1,173건을 확인했고 공개 게시글 API가 HTTP 200으로 응답했다. 중지된 EC2의 30GiB 루트 디스크로 만든 비공개 EBS 스냅샷이 `completed` 상태인 것을 확인했다. 이후 기존 인스턴스를 종료했으며, 루트 디스크 삭제와 고정 IP 반납을 확인했다. 이때 Lightsail 인스턴스의 자동 스냅샷은 설정되어 있지 않았다.

### 배포 후 재확인

다음 명령은 배포 서버의 프로젝트 디렉터리에서 실행한다.

```sh
docker compose ps
docker compose exec -T config-server curl -fsS http://localhost:8888/actuator/health
docker compose exec -T app curl -fsS http://localhost:8080/actuator/health
curl -fsS -o /dev/null -w '%{http_code}\n' 'http://127.0.0.1/api/public/posts/hot?size=1'
```

외부에서 같은 요청을 `https://byeolnight.com/api/public/posts/hot?size=1`로 보내 공개 경로의 응답을 확인한다. WebSocket의 HTTP 101은 연결 승격을 확인하는 지표다. 로그인과 사용자 채팅을 점검할 때는 테스트 환경에서 세션과 메시지 송수신을 별도로 확인한다. [배포 문제 진단](./troubleshooting/deployment-issues.md) · [로컬 빌드 및 Config Server 연동](#로컬-개발-환경-설정과-빌드)

### 로그 모니터링

```sh
# 애플리케이션 로그 확인
docker compose logs --tail=80 app

# 데이터베이스 로그 확인
docker compose logs --tail=80 mysql

# 시스템 리소스 확인
docker stats --no-stream
free -h
df -h /
```

특정 서비스가 준비되지 않았을 때는 [자동배포 트러블슈팅 가이드](./troubleshooting/deployment-issues.md)에서 Config Server, JAR 빌드, MySQL, Redis 중 해당 단계부터 점검한다.
