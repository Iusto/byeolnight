# 자동배포 장애 진단과 복구

[백엔드 워크플로](../../.github/workflows/deploy-backend.yml)는 `main`의 CI가 성공하면 해당 커밋을 Lightsail에 배포한다. 수동 실행은 `origin/main`을 사용한다. Actions에서 실패한 단계와 대상 커밋을 먼저 찾는다. [배포와 운영](../07_deployment.md) · [배포 스크립트](../../deploy.sh)

## 배포 대상과 로그 확인

SSH 연결이 실패하면 `origin.byeolnight.com`의 Route 53 A 레코드와 Lightsail 고정 IP를 대조한다. `DEPLOY_SSH_KEY`는 `ubuntu` 계정에 등록한 공개키와 쌍을 이뤄야 한다. 호스트 키 오류가 나면 Lightsail에서 확인한 서버 공개키와 워크플로에 고정한 키를 비교한다.

아래 명령은 Lightsail의 `ubuntu` 계정에서 실행한다. 서버의 커밋과 배포 대상이 일치하는지, 최신 로그의 시각이 해당 실행과 맞는지 확인한다.

```bash
cd /home/ubuntu/byeolnight
command -v docker git jq curl
docker compose version
java -version
git rev-parse HEAD
docker compose ps -a
ls -t logs/deploy-*.log | head -1
```

`logs/deploy-YYYYMMDD-HHMMSS.log`에 단계별 결과가 남는다. 컨테이너 로그는 해당 서비스의 최근 10분부터, Docker 자체 오류는 `journalctl`의 `docker` 유닛부터 확인한다. 원본 로그에 설정값이나 사용자 데이터가 포함될 수 있다. 장애 보고에는 서비스명, 시각, 커밋, 오류 유형, HTTP 상태와 재현 단계만 남긴다.

## 단계별 진단

### Git 업데이트 실패

앱 저장소는 배포 대상 커밋을, 비공개 설정 저장소는 `main`을 가져온다. 서버의 GitHub 연결과 설정 저장소 읽기 권한을 확인한다. Actions의 `GH_USERNAME`과 `GH_TOKEN`은 배포 시 `GITHUB_USERNAME`과 `GITHUB_TOKEN`으로 전달된다.

`config-repo`에 로컬 변경이나 원격에 없는 커밋이 있거나 복원한 파일이 원격과 다르면 동기화가 중단된다. `git -C config-repo status --short`로 변경 파일명을 확인하고 로컬 변경의 출처와 복원할 버전을 확인한다. 인증은 배포 스크립트에 맡긴다.

### 빌드 디렉터리 점유 또는 JAR 생성 실패

앱과 Config Server는 별도 Gradle 프로젝트다. 실패한 모듈의 Wrapper와 Java 21 사용 여부를 확인한다. 의존성 다운로드 오류는 빌드 로그에서, 메모리와 디스크 부족은 서버에서 확인한다.

```bash
sh ./gradlew --version
sh ./config-server/gradlew -p config-server --version
free -h
df -h /
docker stats --no-stream
```

`build` 디렉터리를 정리하지 못하면 해당 모듈에서 `sh ./gradlew --status`와 `lsof +D ./build`로 점유 프로세스를 찾는다. 실행 중인 빌드나 배포가 없을 때만 `sh ./gradlew --stop`으로 남은 데몬을 종료한다. 상세 오류는 격리한 개발 환경에서 해당 모듈의 `sh ./gradlew bootJar --stacktrace`로 재현한다.

### 컨테이너 시작 실패

[Compose 설정](../../docker-compose.yml)의 환경변수 경고와 이미지 빌드 오류를 확인한다. Nginx는 호스트 80번 포트에, MySQL은 루프백 주소 `127.0.0.1:3306`에 바인딩한다. 앱과 Config Server의 준비 상태는 각 컨테이너 안에서 검사한다.

```bash
ss -lnt
docker compose config --quiet
docker compose ps -a
```

### Config Server 연결 실패

`config-server`는 `config-repo`를 읽기 전용으로 마운트한다. `native` 프로필에서 `config-server-prod.yml`을 직접 가져오고 `configs/`에서 앱 설정을 찾는다. 앱은 `prod` 프로필로 `http://config-server:8888`에 연결한다.

```bash
test -r config-repo/configs/config-server-prod.yml || echo '서버 설정 읽기 실패'
test -r config-repo/configs/byeolnight-prod.yml || echo '앱 설정 읽기 실패'
docker compose exec -T config-server curl -fsS -o /dev/null -w '%{http_code}\n' http://localhost:8888/actuator/health
```

배포 5단계에서 준비 시간이 초과되면 파일 권한과 [서버 설정](../../config-server/src/main/resources/application.yml)을 확인한다. 헬스체크가 통과해도 6단계에서 `GET /byeolnight/prod` 응답이나 개별 설정값 검증이 실패할 수 있다.

### JWT 복호화 실패

2025년 9월 18일 장애 때 브라우저에는 `ERR_TOO_MANY_REDIRECTS`가 나타났다. Nginx 규칙을 조정한 뒤에도 증상이 재발했다. 앱 시작 로그에서 `Could not resolve placeholder 'app.security.jwt.secret'` 오류를 확인했다. Config Server는 다른 설정을 복호화했지만 JWT 암호문에서 서명 키를 복구하지 못했다. 같은 Config Server 키로 JWT 값을 다시 암호화해 복구했다. 기존 암호문이 잘못된 경위는 확인되지 않았다.

**배포 로그에서 검증 결과만 확인한다.** 해당 실행의 로그 파일을 지정한다. 설정 응답 본문, 암호문과 복호화 키를 터미널이나 이슈에 출력하지 않는다.

```bash
grep -oE 'Config Server 응답 실패|Config 응답 수신|MYSQL_ROOT_PASSWORD 추출 실패|REDIS_PASSWORD 추출 실패|JWT 시크릿 추출 실패|JWT 시크릿이 복호화되지 않았습니다|JWT 시크릿 길이가 부족합니다|설정값 검증 완료' logs/deploy-YYYYMMDD-HHMMSS.log
```

| 배포 6단계 결과 | 확인할 내용 |
| --- | --- |
| 응답 실패 | Config Server에서 유효한 JSON을 받았는지, 앱 이름과 프로필이 맞는지 확인한다. |
| 응답 수신 후 MySQL 또는 Redis 값 추출 실패 | 첫 번째 `propertySources` 항목의 `docker.mysql.root-password`와 `docker.redis.password` 설정을 확인한다. JWT 검증 전 중단된 상태다. |
| JWT 시크릿 추출 실패 | `propertySources` 순서로 `app.security.jwt.secret`을 찾는다. 비어 있지 않은 값이 없거나 선택한 값이 `null`이면 중단한다. |
| 복호화 실패 | `{cipher}` 또는 `invalid`로 시작하거나 `${`가 남은 값은 거부한다. 암호문과 복호화 키의 버전을 대조한다. |
| 길이 부족 | UTF-8 인코딩 후 32바이트 이상이어야 한다. |
| 설정값 검증 완료 | 배포 검사를 통과했다. 앱 시작과 인증 동작은 별도로 확인한다. |

6단계 검증이 실패하면 DB 마이그레이션과 기존 앱 교체 전에 중단한다. [JwtTokenProvider](../../src/main/java/com/byeolnight/infrastructure/security/JwtTokenProvider.java)도 앱 시작 시 누락, 공백, 미복호화 값과 바이트 길이를 검사한다. 배포 스크립트 없이 앱을 실행해도 검사를 통과해야 기동한다.

1. 비공개 설정 저장소에서 마지막 정상 암호문과 당시 복호화 키의 조합을 확인한다. 복호화 키는 설정 이력과 분리해 안전하게 백업한다.
2. 정상 버전으로 복원하거나 올바른 키로 JWT 서명 키를 다시 암호화한다. `byeolnight-prod.yml`에는 `{cipher}`가 붙은 암호문만 반영한다. 서명 키 자체를 교체하면 기존 토큰이 무효화될 수 있다.
3. 설정을 동기화해 재배포하고 6단계 통과와 앱 준비 상태를 확인한다. 격리 환경에서 [JWT 검증 테스트](../../src/test/java/com/byeolnight/infrastructure/security/JwtTokenProviderTest.java)를 실행하고 테스트 계정으로 로그인, 인증 API, 로그아웃을 확인한다. 소셜 로그인과 채팅도 해당 연동이 준비된 환경에서 확인한다.

### MySQL과 Redis 연결 실패

[패치 전환](../18_container-patches.md#운영-전환과-복구)이 중단됐다면 배포 로그와 `docker-compose.override.yml` 존재 여부부터 확인한다. 복구용 볼륨이 활성화된 상태에서는 이전 볼륨으로 되돌리기 전에 현재 데이터부터 백업한다.

`Communications link failure`가 발생하면 앱의 DB 호스트가 Compose 서비스 `mysql`을 가리키는지 확인한다. 서버 응답 여부와 실제 인증 성공을 나눠 확인한다. `Unable to connect to Redis`가 발생하면 앱 설정의 `redis` 호스트와 인증 후 `PONG` 응답을 확인한다. 비밀번호는 각 도구의 프롬프트에서 입력한다.

```bash
docker compose ps mysql redis
docker compose exec -T mysql mysqladmin ping -h localhost
docker compose exec mysql mysql -u root -p -e 'SELECT 1'
docker compose exec redis redis-cli --askpass PING
```

7단계에서 SQL 적용이 실패하면 배포 로그의 파일명과 `byeolnight.schema_migrations`의 `version`을 대조한다. 일부 명령만 적용됐을 수 있으므로 재실행 전에 실제 스키마를 확인한다.

### 공개 API와 채팅 연결 실패

[Nginx 설정](../../nginx/default.conf)과 앱의 준비 상태를 확인하고 같은 공개 API의 원본 응답과 CloudFront 경유 응답을 비교한다.

```bash
docker compose exec -T nginx nginx -t
curl --noproxy '*' -fsS -o /dev/null -w '%{http_code}\n' 'http://127.0.0.1/api/public/posts/hot?size=1'
curl -fsS -o /dev/null -w '%{http_code}\n' 'https://byeolnight.com/api/public/posts/hot?size=1'
```

- 원본에서 502가 발생하면 Nginx의 `app:8080` 연결을 확인한다. 배포 스크립트는 공개 게시글 응답의 `success`가 `true`이고 `data`가 `null`이 아닌지 검사한다.
- 공개 도메인에서만 실패하면 A 레코드, CloudFront 원본의 HTTP 포트, Lightsail 방화벽을 확인한다.
- `/api/public/observatories`만 실패하면 Nginx가 직접 읽는 `/srv/observatories/observatories.json` 마운트와 [천문대 자동 갱신](../17_observatory-automation.md) 결과를 확인한다.
- 채팅은 `/ws`에서 HTTP 101을 받은 뒤 `{"type":"ping"}`을 보내 같은 연결에서 `{"type":"pong"}`을 받는지 확인한다. 인증된 테스트 계정의 메시지 송수신은 별도로 점검한다.

## 수동 복구

코드와 설정이 그대로이고 앱만 재시작해야 할 때 다음 명령을 사용한다. 앱이 준비되면 공개 API도 다시 확인한다.

```bash
docker compose restart app
docker compose ps app
docker compose exec -T app curl -fsS -o /dev/null -w '%{http_code}\n' http://localhost:8080/actuator/health
```

컨테이너를 재생성할 때 `mysql_data`, `redis_data`, `iss_tle_data` 볼륨을 유지한다. 버전이나 호스트를 되돌리기 전에 DB 스키마 호환성과 마지막 쓰기 위치를 확인한다. 새 서버에 쓰인 데이터와 대기 중인 이메일을 먼저 동기화하고 한 곳에서만 앱과 작업자를 실행한다. [호스트 이전과 복원](../07_deployment.md#호스트-이전과-복원)
