#!/bin/bash
# Lightsail 백엔드 배포 스크립트 (프론트엔드는 S3+CloudFront)
# 사용법: chmod +x deploy.sh && ./deploy.sh
set -euo pipefail

ROOT_DIR="/home/ubuntu/byeolnight"
cd "$ROOT_DIR" || { echo "❌ 디렉터리 이동 실패"; exit 1; }

mkdir -p logs
LOG_FILE="$ROOT_DIR/logs/deploy-$(date +%Y%m%d-%H%M%S).log"
exec 1> >(tee -a "$LOG_FILE")
exec 2>&1

echo "🚀 별 헤는 밤 백엔드 배포 시작... ($(date))"
echo "📝 로그: $LOG_FILE"

# ===== 공통 함수 =====
log_step() {
  echo ""
  echo "═══════════════════════════════════════════════════════════"
  echo "$1"
  echo "═══════════════════════════════════════════════════════════"
}

check_command() {
  if ! command -v "$1" &> /dev/null; then
    echo "❌ 필수 명령어 없음: $1"
    exit 1
  fi
}

# 태그가 가리키는 이미지가 바뀌어도 실행 중인 컨테이너를 기준으로 기록한다.
log_container_versions() {
  local service id image
  local -a version_command
  for service in mysql redis nginx config-server app; do
    if ! id=$(docker compose ps -q "$service" 2>/dev/null) || [[ -z "$id" ]]; then
      echo "ℹ️ $service 실행 컨테이너 미확인"
      continue
    fi
    image=$(docker inspect --format '{{.Image}}' "$id") || image=unknown
    echo "📦 $service image=$image"
    case "$service" in
      mysql) version_command=(sh -c 'mysqld --version-with-update 2>/dev/null || mysqld --version; echo "MySQL package $MYSQL_VERSION"') ;;
      redis) version_command=(redis-server --version) ;;
      nginx) version_command=(nginx -v) ;;
      app|config-server)
        version_command=(sh -c 'echo "$JAVA_VERSION" && apk info -v -e alpine-release busybox openssl libexpat zlib sqlite-libs curl tzdata')
        ;;
    esac
    docker exec "$id" "${version_command[@]}" || echo "⚠️ $service 버전 일부 미확인"
  done
}

# ===== 0. 환경 검증 =====
log_step "0️⃣ 환경 검증"
check_command docker
check_command git
check_command jq
check_command curl
check_command flock
exec 9>"$HOME/.byeolnight-deploy.lock"
flock -n 9 || { echo "이미 배포를 진행 중입니다."; exit 1; }
if [[ -f docker-compose.override.yml ]] && grep -q 'byeolnight-rollback-' docker-compose.override.yml; then
  echo "이전 배포에서 복구 볼륨으로 전환했습니다. 활성 볼륨을 확인한 뒤 배포하세요."
  exit 1
fi

if [ -z "${GITHUB_USERNAME:-}" ] || [ -z "${GITHUB_TOKEN:-}" ]; then
  echo "❌ GITHUB_USERNAME 또는 GITHUB_TOKEN 환경변수 없음"
  exit 1
fi

echo "✅ 환경 검증 완료"

# ===== 1. 현재 서비스 확인 =====
log_step "1️⃣ 현재 서비스 확인"
docker compose ps || true
log_container_versions
echo "✅ 새 버전 검증이 끝날 때까지 기존 서비스를 유지합니다."

# ===== 2. 코드 업데이트 =====
log_step "2️⃣ 코드 업데이트"
echo "📥 메인 저장소 업데이트..."
git fetch origin main || { echo "❌ git fetch 실패"; exit 1; }
DEPLOY_REF="${DEPLOY_SHA:-origin/main}"
git reset --hard "$DEPLOY_REF" || { echo "❌ 검증된 커밋으로 git reset 실패: $DEPLOY_REF"; exit 1; }
chmod +x ./gradlew

echo "📦 Config 저장소 업데이트..."
(
  config_url=https://github.com/Iusto/byeolnight-config.git
  config_git() {
    GIT_TERMINAL_PROMPT=0 git -c credential.helper= \
      -c 'credential.https://github.com.helper=!f() { if test "$1" = get; then echo "username=$GITHUB_USERNAME"; echo "password=$GITHUB_TOKEN"; fi; }; f' "$@"
  }

  if [ -e config-repo/.git ]; then
    git -C config-repo remote set-url origin "$config_url"
    config_git -C config-repo fetch origin main
    if ! git -C config-repo diff --quiet HEAD -- ||
       ! git -C config-repo merge-base --is-ancestor HEAD origin/main; then
      echo "❌ Config 저장소에 로컬 변경이나 미배포 커밋이 있습니다."
      exit 1
    fi
    git -C config-repo merge --ff-only --no-overwrite-ignore origin/main
  else
    config_stage=$(mktemp -d "$PWD/.config-checkout.XXXXXXXX")
    trap 'rm -rf -- "$config_stage"' EXIT
    config_git clone -b main "$config_url" "$config_stage"
    mkdir -p config-repo

    # 기존 bind mount를 유지하고 복원된 파일과 원격 버전이 일치할 때만 연결한다.
    staged_git() { git -C config-repo --git-dir="$config_stage/.git" --work-tree=. "$@"; }
    if [[ -n "$(staged_git ls-files --killed)" ]] ||
       ! staged_git diff --quiet --no-ext-diff --diff-filter=d --; then
      echo "❌ 복원된 설정과 Config 저장소의 파일이 다릅니다. 기존 설정을 확인하세요."
      exit 1
    fi
    staged_git ls-files --deleted -z | staged_git checkout-index -z --stdin
    staged_git diff --quiet --no-ext-diff -- || { echo "❌ 복원된 Config 파일 구조를 확인하세요."; exit 1; }
    mv -T -- "$config_stage/.git" config-repo/.git
  fi
)

echo "✅ 코드 업데이트 완료"

# ===== 3. 빌드 정리 =====
log_step "3️⃣ 빌드 정리"
echo "🧹 이전 빌드 정리..."
./gradlew clean || true
echo "✅ 빌드 정리 완료"

# ===== 4. 애플리케이션 빌드 =====
log_step "4️⃣ 애플리케이션 빌드"
echo "🔨 bootJar 빌드 시작..."
chmod +x ./gradlew

./gradlew bootJar -x test --no-daemon -Dorg.gradle.vfs.watch=false || {
  echo "❌ 빌드 실패"
  exit 1
}

app_jars=(build/libs/*.jar)
if [[ ${#app_jars[@]} != 1 || ! -f ${app_jars[0]} ]]; then
  echo "❌ 실행 JAR 파일을 하나만 생성해야 합니다."
  exit 1
fi

echo "✅ 빌드 완료: ${app_jars[0]}"

# ===== 5. Config Server 빌드 및 기동 =====
log_step "5️⃣ Config Server 빌드 및 기동"
echo "🔨 Config Server Gradle 빌드..."
cd config-server || { echo "❌ config-server 디렉터리 이동 실패"; exit 1; }
chmod +x ./gradlew
./gradlew bootJar -x test --no-daemon || { echo "❌ Config Server Gradle 빌드 실패"; exit 1; }
cd ..

# 두 이미지가 모두 준비된 후에만 컨테이너 교체와 DB 마이그레이션을 시작한다.
# Lightsail 메모리 사용량을 제한하려고 순차 빌드하며, 같은 베이스에서도 apk를 다시 실행한다.
for service in config-server app; do
  echo "🐳 $service Docker 이미지 빌드..."
  docker compose build --pull --no-cache "$service" || { echo "❌ $service 이미지 빌드 실패"; exit 1; }
done

echo "⚙️ Config Server 시작..."
docker compose up -d config-server || { echo "❌ Config Server 시작 실패"; exit 1; }

# ✅ 컨테이너 ID 동적 조회 (하드코딩 제거)
CONFIG_CONTAINER=$(docker compose ps -q config-server)
if [ -z "$CONFIG_CONTAINER" ]; then
  echo "❌ config-server 컨테이너 ID 조회 실패"
  docker compose ps
  exit 1
fi

echo "⏳ Config Server 헬스체크 (최대 60초)..."
CONFIG_READY=false
for i in $(seq 1 30); do
  if docker exec "$CONFIG_CONTAINER" curl -s -f http://localhost:8888/actuator/health >/dev/null 2>&1; then
    echo "✅ Config Server 준비 완료 (${i}초)"
    CONFIG_READY=true
    break
  fi
  echo "⌛ 대기중... ($i/30)"
  sleep 2
done

if [ "$CONFIG_READY" = false ]; then
  echo "❌ Config Server 준비 시간 초과"
  docker logs "$CONFIG_CONTAINER" 2>&1 | tail -50
  exit 1
fi

# ===== 6. 설정값 로드 =====
log_step "6️⃣ 설정값 로드"
echo "🔑 Config Server에서 설정 가져오기..."

CONFIG_RESPONSE=""
for attempt in $(seq 1 5); do
  echo "시도 $attempt/5..."
  CONFIG_RESPONSE=$(docker exec "$CONFIG_CONTAINER" curl -s -f http://localhost:8888/byeolnight/prod 2>/dev/null || echo "")

  if [[ -n "$CONFIG_RESPONSE" ]] && echo "$CONFIG_RESPONSE" | jq empty 2>/dev/null; then
    echo "✅ Config 응답 수신"
    break
  fi

  if [ $attempt -eq 5 ]; then
    echo "❌ Config Server 응답 실패"
    docker logs "$CONFIG_CONTAINER" 2>&1 | tail -30
    exit 1
  fi
  sleep 3
done

# 설정값 추출
MYSQL_ROOT_PASSWORD=$(echo "$CONFIG_RESPONSE" | jq -r '.propertySources[0].source."docker.mysql.root-password"' 2>/dev/null)
REDIS_PASSWORD=$(echo "$CONFIG_RESPONSE" | jq -r '.propertySources[0].source."docker.redis.password"' 2>/dev/null)
JWT_SECRET=$(echo "$CONFIG_RESPONSE" | jq -r '[.propertySources[]?.source."app.security.jwt.secret" | select(. != null and . != "")][0] // empty' 2>/dev/null)

# 검증
if [[ -z "$MYSQL_ROOT_PASSWORD" || "$MYSQL_ROOT_PASSWORD" == "null" ]]; then
  echo "❌ MYSQL_ROOT_PASSWORD 추출 실패"
  exit 1
fi

if [[ -z "$REDIS_PASSWORD" || "$REDIS_PASSWORD" == "null" ]]; then
  echo "❌ REDIS_PASSWORD 추출 실패"
  exit 1
fi

if [[ -z "$JWT_SECRET" || "$JWT_SECRET" == "null" ]]; then
  echo "❌ JWT 시크릿 추출 실패 - Config Server 복호화 결과를 확인하세요"
  exit 1
fi

if [[ "$JWT_SECRET" == \{cipher\}* || "$JWT_SECRET" == invalid* || "$JWT_SECRET" == *'${'* ]]; then
  echo "❌ JWT 시크릿이 복호화되지 않았습니다"
  exit 1
fi

JWT_SECRET_BYTES=$(printf '%s' "$JWT_SECRET" | wc -c | tr -d ' ')
if (( JWT_SECRET_BYTES < 32 )); then
  echo "❌ JWT 시크릿 길이가 부족합니다 (최소 32바이트 필요)"
  exit 1
fi

echo "✅ 설정값 검증 완료"

# 환경변수 내보내기 (Docker Compose에서 사용)
export MYSQL_ROOT_PASSWORD REDIS_PASSWORD

# 기존 앱이 쓰기를 재개하기 전에 저장소의 복구 가능성과 패치 적용 결과를 대조한다.
previous_app=$(docker compose ps -q app)
bash ops/infra/upgrade.sh
# 저장소 검증 이후에 마이그레이션이나 앱 준비가 중단되면 아직 교체되지 않은 앱을 복구한다.
resume_previous_app() {
  if [[ -n "$previous_app" && $(docker inspect -f '{{.State.Status}}' "$previous_app" 2>/dev/null) == exited ]]; then
    echo "⚠️ 기존 앱을 검증된 데이터 저장소에 다시 연결합니다."
    docker start "$previous_app" >/dev/null
    docker compose exec -T nginx nginx -s reload || true
  fi
}
trap resume_previous_app EXIT

# ===== 7. 데이터베이스 마이그레이션 =====
log_step "7️⃣ 데이터베이스 마이그레이션"
echo "🐬 MySQL 시작 및 준비 상태 확인..."
docker compose up -d mysql || { echo "❌ MySQL 시작 실패"; exit 1; }

MYSQL_READY=false
for i in $(seq 1 30); do
  if docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -Nse "SELECT 1"' >/dev/null 2>&1; then
    MYSQL_READY=true
    break
  fi
  sleep 2
done

if [ "$MYSQL_READY" = false ]; then
  echo "❌ MySQL 준비 시간 초과"
  docker compose logs --tail 50 mysql
  exit 1
fi

docker compose exec -T mysql mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" byeolnight -e \
  "CREATE TABLE IF NOT EXISTS schema_migrations (version VARCHAR(255) PRIMARY KEY, applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)" \
  || { echo "❌ 마이그레이션 이력 테이블 생성 실패"; exit 1; }

POSTS_TABLE_EXISTS=$(docker compose exec -T mysql mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" byeolnight -Nse \
  "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='byeolnight' AND TABLE_NAME='posts'")
MIGRATIONS=(db/migration/*.sql)
if [ "$POSTS_TABLE_EXISTS" = "1" ] && [ -e "${MIGRATIONS[0]}" ]; then
  for migration in "${MIGRATIONS[@]}"; do
    version=$(basename "$migration")
    applied=$(docker compose exec -T mysql mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" byeolnight -Nse \
      "SELECT COUNT(*) FROM schema_migrations WHERE version='${version}'")
    if [ "$applied" = "0" ]; then
      echo "🔄 마이그레이션 적용: $version"
      docker compose exec -T mysql mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" byeolnight < "$migration" \
        || { echo "❌ 마이그레이션 실패: $version"; exit 1; }
      docker compose exec -T mysql mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" byeolnight -e \
        "INSERT INTO schema_migrations(version) VALUES ('${version}')" \
        || { echo "❌ 마이그레이션 이력 기록 실패: $version"; exit 1; }
    fi
  done
  BLIND_TYPE=$(docker compose exec -T mysql mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" byeolnight -Nse \
    "SELECT CONCAT(DATA_TYPE, ':', COLUMN_TYPE) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='byeolnight' AND TABLE_NAME='posts' AND COLUMN_NAME='blind_type'")
  if [[ "$BLIND_TYPE" != varchar:* && "$BLIND_TYPE" != *PENDING_REVIEW* ]]; then
    echo "❌ posts.blind_type 스키마 검증 실패: $BLIND_TYPE"
    exit 1
  fi
else
  echo "ℹ️ 신규 데이터베이스이므로 애플리케이션이 초기 스키마를 생성합니다."
fi
echo "✅ 데이터베이스 마이그레이션 및 스키마 검증 완료"

# ===== 8. 백엔드 서비스 배포 =====
log_step "8️⃣ 백엔드 서비스 배포"
echo "🚀 백엔드 서비스 시작..."
if [ -L /opt/byeolnight-observatory ]; then
  # Docker가 루트 소유의 빈 마운트 경로를 생성하기 전에 전용 계정으로 준비한다.
  sudo -n /bin/sh ops/observatories/sync-install.sh --prepare-public
fi
docker compose up -d app nginx || { echo "❌ 서비스 시작 실패"; exit 1; }
trap - EXIT

# ✅ app 컨테이너 ID 동적 조회
APP_CONTAINER=$(docker compose ps -q app)
if [ -z "$APP_CONTAINER" ]; then
  echo "❌ app 컨테이너 ID 조회 실패"
  docker compose ps
  exit 1
fi

echo "⏳ 애플리케이션 헬스체크 (최대 120초)..."
APP_READY=false
for i in $(seq 1 60); do
  if docker exec "$APP_CONTAINER" curl -s -f http://localhost:8080/actuator/health >/dev/null 2>&1; then
    echo "✅ 애플리케이션 준비 완료 (${i}초)"
    APP_READY=true
    break
  fi
  echo "⌛ 대기중... ($i/60)"
  sleep 2
done

if [ "$APP_READY" = false ]; then
  echo "❌ 애플리케이션 헬스체크 시간 초과"
  echo "📋 최근 로그:"
  docker logs --tail 50 "$APP_CONTAINER" 2>&1
  exit 1
fi

echo "🔎 Nginx를 통해 공개 게시글 API 확인..."
docker compose exec -T nginx nginx -t
docker compose exec -T nginx nginx -s reload
for attempt in 1 2 3 4 5; do
  if curl --noproxy '*' -fsS --max-time 5 'http://127.0.0.1/api/public/posts/hot?size=1' |
     jq -es 'length == 1 and .[0].success == true and .[0].data != null' >/dev/null 2>&1; then
    break
  fi
  if [ "$attempt" -eq 5 ]; then
    echo "❌ Nginx에서 공개 게시글 API 응답을 확인하지 못했습니다."
    exit 1
  fi
  sleep 2
done

echo "🧹 사용하지 않는 Docker 이미지 정리..."
docker image prune -f || echo "⚠️ Docker 이미지 정리 실패"
docker builder prune -af --filter "until=168h" || echo "⚠️ Docker 빌드 캐시 정리 실패"

if [ -L /opt/byeolnight-observatory ]; then
  sudo -n /bin/sh ops/observatories/sync-install.sh
  curl --noproxy '*' -fsS --max-time 5 'http://127.0.0.1/api/public/observatories' |
    jq -es 'length == 1 and (.[0] | type == "array" and length > 0)' >/dev/null
fi

log_step "📊 최종 서비스 상태 및 이미지 검증"
docker compose ps
log_container_versions
for service in mysql redis nginx; do
  ref=$(docker compose config --format json | jq -er --arg s "$service" '.services[$s].image')
  actual=$(docker inspect -f '{{.Image}}' "$(docker compose ps -q "$service")")
  [[ $actual == "$(docker image inspect -f '{{.Id}}' "$ref")" ]] || { echo "❌ $service 이미지 불일치"; exit 1; }
done
docker inspect "$(docker compose ps -q mysql)" | jq -e '
  .[0].NetworkSettings.Ports["3306/tcp"] | length == 1 and .[0].HostIp == "127.0.0.1"
' >/dev/null
echo "✅ 저장소와 프록시 이미지 일치, MySQL 루프백 바인딩 확인"
log_step "✅ 배포 완료"
echo "🎉 별 헤는 밤 백엔드 배포 성공!"
echo ""
echo "📋 실시간 로그 확인:"
echo "   docker logs -f $(docker compose ps -q app)"
echo ""
echo "🔍 헬스체크:"
echo "   curl http://localhost:8080/actuator/health"
echo ""
echo "📝 배포 로그: $LOG_FILE"
