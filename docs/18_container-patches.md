# 18. 컨테이너 보안 패치

## 앱과 Config Server

[앱](../Dockerfile)과 [Config Server](../config-server/Dockerfile)는 Temurin 21 JRE와 Alpine 3.24를 사용한다. [배포 스크립트](../deploy.sh)는 2GB Lightsail에서 두 이미지를 순서대로 빌드한다. [Compose의 `--pull`](https://docs.docker.com/reference/cli/docker/compose/build/)로 JRE 갱신을 확인하고 `--no-cache`로 같은 이미지에서도 APK 설치 단계를 다시 실행한다. 둘 중 하나라도 실패하면 컨테이너 교체와 DB 마이그레이션 전에 멈춘다.

두 Dockerfile은 Alpine 3.24 저장소에서 설치된 패키지를 갱신한 뒤 `apk info -v -e`로 아래 하한을 검사한다. 향후 보안 업데이트를 받을 수 있도록 더 높은 버전도 허용한다.

| 소스 | 확인하는 패키지 | 2026-12-22 기준 최소 버전 |
| --- | --- | --- |
| busybox | `busybox`, `busybox-binsh`, `ssl_client` | `1.37.0-r35` |
| openssl | `openssl`, `libssl3`, `libcrypto3` | `3.5.10-r0` |
| expat | `libexpat` | `2.11.0-r0` |
| zlib | `zlib` | `1.4-r0` |
| sqlite | `sqlite-libs` | `3.54.1-r1` |
| curl | `curl` | `8.23.0-r0` |

하한을 변경할 때는 [Alpine 보안 수정 이력](https://secdb.alpinelinux.org/v3.24/main.json)의 소스별 수정판과 [x86_64](https://dl-cdn.alpinelinux.org/alpine/v3.24/main/x86_64/), [aarch64](https://dl-cdn.alpinelinux.org/alpine/v3.24/main/aarch64/)의 배포 패키지를 대조한다. [Temurin 릴리스](https://adoptium.net/support/)와 [Alpine 지원 일정](https://alpinelinux.org/releases/)을 보고 다음 브랜치로 전환할 때는 두 Dockerfile의 태그와 하한을 함께 검증한다.

## GitHub Actions에서 운영 버전 확인

1. [Deploy Backend to Lightsail](https://github.com/Iusto/byeolnight/actions/workflows/deploy-backend.yml)에서 확인할 `main` 커밋의 배포 실행을 연다.
2. `deploy` 작업의 `Deploy to Lightsail` 단계를 펼친다. [배포 스크립트](../deploy.sh)는 배포 전과 완료 시점에 각 서비스의 이미지 ID와 실행 컨테이너에서 읽은 버전을 출력한다.
3. 아래 문자열을 검색해 같은 서비스의 배포 전후 기록을 대조한다. 실행 컨테이너를 찾지 못했거나 명령이 실패하면 미확인으로 남긴다.

| 서비스 | 컨테이너 안에서 실행한 명령 | 로그 검색어 |
| --- | --- | --- |
| MySQL | `mysqld --version-with-update`과 이미지의 `MYSQL_VERSION` | `mysqld`, `MySQL package` |
| Redis | `redis-server --version` | `Redis server v=` |
| Nginx | `nginx -v` | `nginx version:` |

이 기록은 해당 배포 시점의 값이다. 이후 서버에서 컨테이너를 교체했다면 새로 확인해야 한다. CI 테스트용 MySQL과 Redis는 운영 서비스와 별개다. [MySQL 8.4.13부터](https://dev.mysql.com/doc/refman/8.4/en/mysql-nutshell.html) 기본 버전 표시는 세 자리다. 전환 시 `SELECT VERSION_WITH_UPDATE()`로 마지막 패치 번호까지 확인한다. 이전 버전의 시작 로그에는 기존 `mysqld --version`을 사용한다.

## MySQL, Redis, Nginx

[Compose](../docker-compose.yml)의 세 이미지는 버전과 SHA-256 다이제스트를 함께 지정한다. 같은 태그로 다시 빌드된 이미지는 다이제스트를 검토해 갱신할 때만 반영된다.

| 서비스 | 패치 전 운영 버전 | 적용 대상 | 네트워크 |
| --- | --- | --- | --- |
| [MySQL](https://dev.mysql.com/doc/relnotes/mysql/8.4/en/news-8-4-13-1.html) | 8.4.7 | 8.4.13.1 | 앱에서 `mysql:3306`으로 연결한다. 호스트에는 `127.0.0.1:3306`만 연다. |
| [Redis](https://github.com/redis/redis/releases/tag/7.4.12) | 7.4.6 | 7.4.12-alpine | 인증을 요구하고 컨테이너 네트워크에서만 연결한다. |
| [Nginx](https://nginx.org/en/security_advisories.html) | 1.28.0 | 1.30.9-alpine | 호스트 80번 포트에서 CloudFront 요청을 받아 앱과 채팅 서버로 전달한다. |

외부 PC에서 MySQL을 관리하려면 SSH 터널을 사용한다. Lightsail의 IPv4·IPv6 인바운드 설정에서도 불필요한 3306 허용 규칙을 제거한다. Compose 설정은 Lightsail 방화벽 규칙을 변경하지 않는다.

### 배포 전 검증

[CI 리허설](../.github/ci/infra-rehearsal.sh)은 이전 MySQL에서 만든 논리 백업을 새 버전에 복원해 한글과 이모지, 외래 키, 쓰기를 검사한다. Redis는 RDB를 복원하고 값과 만료 시각을 비교한다. Nginx는 임시 업스트림과 천문대 JSON 응답을 확인한다. [전환 테스트](../ops/infra/test-cutover.sh)는 같은 배포 스크립트로 정상 전환과 재배포를 실행하고, 교체 직후 실패하면 구버전이 복구용 볼륨으로 돌아오는지 확인한다. 모두 임시 데이터를 사용한다.

### 운영 전환과 복구

1. [전환 스크립트](../ops/infra/upgrade.sh)는 패치 이미지를 먼저 확보하고 Nginx 설정을 확인한다. MySQL과 Redis 이미지가 모두 같으면 데이터 복사를 건너뛴다.
2. 이미지가 바뀌면 앱을 멈추고 MySQL 논리 덤프와 Redis RDB를 생성한다. 이 시점부터 앱이 다시 준비될 때까지 API와 채팅이 일시 중단된다. 두 저장소를 정지하고 데이터 볼륨을 각각 별도 볼륨으로 복사한다.
3. 복구본을 외부 네트워크와 분리된 컨테이너에서 기존 이미지로 기동한다. 테이블별 행 수, 마이그레이션 이력과 메일 큐 길이를 비교하고 정상 종료를 확인한다. 이후에만 원래 볼륨을 새 버전으로 기동해 인증과 동일 항목을 다시 확인한다.
4. 교체 전 검증이 실패하면 기존 컨테이너를 다시 시작한다. 교체 중 실패하면 `docker-compose.override.yml`에 복구용 이미지와 볼륨을 지정해 이전 버전으로 돌아간다. 이 경우 새로 쓴 데이터는 복구 볼륨에 있으므로 오버라이드를 임의로 지우지 않는다. 다음 배포 전에 현재 활성 볼륨과 백업을 확인하고 데이터를 보존한 상태에서 다시 전환한다.
5. 새 데이터 검증이 끝난 뒤에는 마이그레이션과 앱 기동이 이어진다. 이때부터는 이전 복구본으로 자동 전환하지 않는다. [서비스 상태와 공개 경로](./07_deployment.md#배포-후-재확인)를 점검한다.

백업 위치는 배포 계정의 `~/byeolnight-backups/patch-*`다. SQL 덤프, RDB, 체크섬, 기존 이미지 정보와 `rollback.yml`이 남는다. 복구 볼륨과 태그도 같은 서버에 보존되며 일일 백업의 자동 정리 대상에서 제외된다. 백업은 민감한 운영 데이터이므로 외부 로그와 저장소에 올리지 않는다. 복구 가능 기간과 디스크 용량을 확인해 관리한다.
