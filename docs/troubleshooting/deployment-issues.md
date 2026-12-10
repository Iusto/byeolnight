# 🚀 자동배포 트러블슈팅 가이드

## 배포 전 체크리스트

### GitHub와 서버 상태 확인

[백엔드 워크플로](../../.github/workflows/deploy-backend.yml)는 `ubuntu@origin.byeolnight.com`으로 접속한다. Lightsail의 고정 IP와 Route 53 A 레코드를 비교한다. Actions에는 다음 세 값이 필요하다.

- `DEPLOY_SSH_KEY`는 대상 서버의 `ubuntu` 계정에 등록된 공개키와 짝을 이루는 SSH 키다.
- `GH_USERNAME`과 `GH_TOKEN`은 배포 중 비공개 설정 저장소를 읽을 때 사용한다.

### 필수 명령어 확인

```bash
cd /home/ubuntu/byeolnight
command -v docker git jq curl
docker compose version
java -version
git rev-parse --short HEAD
docker compose ps -a
```

서버의 커밋을 GitHub Actions가 배포한 SHA와 비교한다.

## 일반적인 문제와 해결방법

### 1. Config Server 연결 실패

증상은 Config Server의 헬스체크 실패, 설정 디렉터리 읽기 실패, JWT 시크릿 검증 실패로 구분할 수 있다. Compose는 `config-repo`를 읽기 전용으로 마운트하며 설정은 `config-repo/configs`에서 읽는다.

```bash
# Config Server 로그 확인
docker compose logs --since=10m --tail=80 config-server

# 설정 파일이 존재하고 읽을 수 있는지 확인
test -r config-repo/configs/config-server-prod.yml
test -r config-repo/configs/byeolnight-prod.yml

# 컨테이너 안에서 준비 상태 확인
docker compose exec -T config-server curl -fsS http://localhost:8888/actuator/health
```

Config Server가 준비됐는데 앱이 기동하지 않으면 배포 로그에서 실패한 단계와 복호화 키 설정을 확인한다. JWT의 복호화 값이 없거나 미해결 자리표시자가 남거나 UTF-8 기준 32바이트 미만이면 배포가 중단된다.

### 2. 빌드 디렉터리 점유 오류

Gradle 데몬이 `build` 디렉터리를 점유 중이거나 이전 빌드가 아직 끝나지 않았을 수 있다. 먼저 같은 서버에서 실행 중인 배포가 있는지 확인한다.

```bash
# Gradle 데몬 상태 확인
./gradlew --status

# build 디렉터리 점유 프로세스 확인 (lsof 설치 환경)
lsof +D ./build
```

이전 작업이 종료된 것을 확인한 후에는 해당 프로젝트의 `./gradlew --stop`으로 남은 데몬을 정리하고 실패한 빌드를 다시 실행할 수 있다.

### 3. Docker 컨테이너 시작 실패

포트 충돌, Compose 환경변수 누락, 이미지 빌드 실패를 순서대로 확인한다. 호스트의 Nginx 80번 포트와 Compose에 설정된 MySQL 바인딩을 확인하고, 앱과 Config Server 포트는 각 컨테이너 내부에서 검사한다.

```bash
docker compose ps -a
docker compose logs --since=10m --tail=80 app nginx
ss -lnt
docker compose config --quiet
```

### 4. MySQL 연결 실패

`Communications link failure`가 발생하면 MySQL 컨테이너가 준비됐는지, 앱 설정의 DB 호스트가 Compose 서비스와 일치하는지 확인한다.

```bash
# MySQL 서비스 상태와 로그 확인
docker compose ps mysql
docker compose logs --since=10m --tail=80 mysql

# MySQL 헬스체크
docker compose exec -T mysql mysqladmin ping -h localhost

# 인증을 포함한 연결 테스트. 비밀번호는 MySQL 프롬프트에 입력한다.
docker compose exec mysql mysql -u root -p -e 'SELECT 1'
```

SQL 적용 오류가 있었다면 배포 스크립트에 기록된 파일명과 `schema_migrations` 적용 이력을 대조한다.

### 5. Redis 연결 실패

`Unable to connect to Redis`가 발생하면 컨테이너 상태와 앱의 Redis 설정을 확인한다.

```bash
# Redis 로그 확인
docker compose logs --since=10m --tail=80 redis

# Redis 연결 테스트. 인증에 성공하면 PONG을 반환한다.
docker compose exec redis redis-cli --askpass PING
```

### 6. Git 업데이트 실패

배포 로그에서 앱 저장소와 비공개 설정 저장소 중 어느 쪽의 동기화가 실패했는지 확인한다. 대상 커밋, 설정 저장소 접근 권한, 서버의 GitHub 연결을 점검한다. 설정 동기화에는 [배포 스크립트](../../deploy.sh)가 제공하는 인증 방식을 사용한다.

### 7. JAR 파일 생성 실패

앱과 Config Server는 별도 Gradle 프로젝트다. 실패한 모듈에서 Java 21과 Wrapper 버전을 확인한다. 의존성 다운로드 실패와 메모리 부족은 로그와 서버의 메모리·디스크 상태로 구분한다.

```bash
./gradlew --version
./config-server/gradlew -p config-server --version
free -h
df -h /
docker stats --no-stream
```

빌드 로그를 더 확인하려면 운영 배포가 진행 중인 서버와 분리된 환경에서 해당 모듈에 `bootJar --stacktrace`를 실행한다.

### 8. 공개 도메인의 API 또는 채팅 연결 실패

같은 API의 원본 응답과 CloudFront 경유 응답을 비교한다.

```bash
curl -fsS -o /dev/null -w '%{http_code}\n' 'http://127.0.0.1/api/public/posts/hot?size=1'
curl -fsS -o /dev/null -w '%{http_code}\n' 'https://byeolnight.com/api/public/posts/hot?size=1'
```

원본에서 502가 발생하면 앱의 준비 상태와 Nginx의 `app:8080` 연결을 확인한다. 공개 도메인에서만 실패하면 A 레코드, CloudFront 원본의 HTTP 포트, Lightsail 방화벽을 확인한다. 채팅 연결은 `/ws`의 101 응답 후 `{"type":"ping"}`을 보내 같은 연결에서 `{"type":"pong"}`을 받는지 확인한다. 로그인 쿠키를 사용한 테스트 계정의 메시지 송수신은 별도로 점검한다.

## 로그 확인 방법

```bash
# 최신 배포 로그 확인
ls -t logs/deploy-*.log | head -1

# 특정 서비스 로그 확인
docker compose logs --since=10m --tail=80 app config-server mysql redis nginx

# Docker 서비스 로그
sudo journalctl -u docker --since '10 minutes ago'
```

`deploy.sh`는 `logs/deploy-YYYYMMDD-HHMMSS.log`에 단계별 결과를 기록한다. 장애를 공유할 때는 서비스명, 시각, 대상 커밋, HTTP 상태와 재현 단계를 남기고 운영 설정, 인증 헤더와 사용자 데이터는 제외한다.

## 수동 복구 절차

`mysql_data`, `redis_data`, `iss_tle_data`에는 운영 상태가 보존된다. 컨테이너를 재생성할 때는 이 볼륨을 유지한다. 코드와 설정이 그대로인 상태에서 특정 서비스만 재시작해야 하는 경우 해당 서비스를 지정한다.

```bash
docker compose restart app
docker compose ps app
docker compose exec -T app curl -fsS http://localhost:8080/actuator/health
```

버전 또는 호스트를 되돌릴 때는 DB 스키마 호환성과 마지막 쓰기 위치를 확인한다. 새 서버에 쓰인 데이터와 대기 중인 이메일이 있다면 먼저 동기화하고, 한 곳에서만 앱과 작업자를 실행한다. [호스트 이전과 복원](../07_deployment.md#호스트-이전과-복원)
