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
| MySQL | `mysqld --version` | `mysqld` |
| Redis | `redis-server --version` | `Redis server v=` |
| Nginx | `nginx -v` | `nginx version:` |

이 기록은 해당 배포 시점의 값이다. 이후 서버에서 컨테이너를 교체했다면 새로 확인해야 한다. CI 테스트용 MySQL과 Redis는 운영 서비스와 별개다.

## MySQL, Redis, Nginx

배포 전후 로그에서 컨테이너의 이미지 ID와 실제 바이너리 버전을 확인한다. `mysql:8`, `redis:7-alpine`, `nginx:stable-alpine`의 태그는 시간이 지나면서 대상이 바뀐다. 버전을 확인하지 못한 서비스는 패치 여부를 미확인으로 남긴다. 위 빌드의 `--pull`은 두 Java 이미지에만 적용된다.

1. [MySQL 릴리스](https://dev.mysql.com/doc/relnotes/mysql/8.4/en/), [Redis 보안 정책](https://github.com/redis/redis/security/policy), [Nginx 보안 공지](https://nginx.org/en/security_advisories.html)와 대조해 현재 계열의 보안 수정판을 고른다. MySQL 8.0에서 8.4로 이행할 때는 별도 업그레이드 계획을 세운다.
2. 실행 중인 이미지의 버전과 다이제스트를 보관한다. MySQL과 Redis는 백업을 격리 환경에 복원하고 후보 이미지로 마이그레이션 이력, 데이터와 만료 시간, 애플리케이션 연동을 확인한다. Nginx는 설정 검사와 공개 API, 채팅 WebSocket 연결을 검증한다.
3. 검증한 버전과 다이제스트로 해당 서비스만 정비 시간에 교체한다. 운영 볼륨은 보존한다. 데이터 형식이 변경된 경우에는 이전 바이너리를 변경된 볼륨에 연결하지 않는다. 기존 이미지와 검증한 백업을 별도 볼륨에 복원한다. [배포 후 재확인](./07_deployment.md#배포-후-재확인)으로 서비스 상태를 확인한다.
