#!/usr/bin/env bash
# deploy.sh가 설정 서버의 비밀번호를 검증하고 내보낸 뒤 실행한다.
# 데이터 저장소의 이미지를 교체할 때만 쓰기를 멈추고 복구본을 만든다.
set -Eeuo pipefail
umask 077
: "${MYSQL_ROOT_PASSWORD:?}" "${REDIS_PASSWORD:?}"

die() { echo "❌ $*" >&2; exit 1; }
image_id() { docker inspect -f '{{.Image}}' "$1"; }
service_id() { docker compose ps -q "$1"; }
volume_name() {
  docker inspect "$1" | jq -er --arg path "$2" \
    '.[0].Mounts[] | select(.Type == "volume" and .Destination == $path) | .Name'
}

# 배포 시점의 Compose 설정에서 서비스별 이미지 이름만 추출한다.
declare -A target
for svc in mysql redis nginx; do
  target[$svc]=$(docker compose config --format json | jq -er --arg s "$svc" '.services[$s].image')
  [[ ${target[$svc]} =~ @sha256:[0-9a-f]{64}$ ]] || die "$svc 이미지 다이제스트 누락"
  docker image inspect "${target[$svc]}" >/dev/null 2>&1 || docker pull -q "${target[$svc]}"
done
proxy=${target[nginx]}
docker run --rm --network none --add-host app:127.0.0.1 \
  -v "$PWD/nginx/default.conf:/etc/nginx/conf.d/default.conf:ro" "$proxy" nginx -t

mysql_id=$(service_id mysql)
redis_id=$(service_id redis)
app_id=$(service_id app)
if [[ -z $mysql_id && -z $redis_id && -z $app_id ]]; then
  # 최초 설치만 허용한다. 기존 서버가 정지한 상태에서는 백업을 건너뛰지 않는다.
  [[ -z $(docker compose ps -aq mysql redis app) ]] || die "기존 컨테이너를 먼저 복구하세요."
  project=$(docker compose config --format json | jq -er '.name')
  [[ -z $(docker volume ls -q --filter "label=com.docker.compose.project=$project") ]] ||
    die "기존 볼륨을 확인한 뒤 배포하세요."
  exit 0
fi
[[ -n $mysql_id && -n $redis_id ]] || die "실행 중인 MySQL과 Redis가 모두 필요합니다."
old_mysql=$(image_id "$mysql_id")
old_redis=$(image_id "$redis_id")
new_mysql=$(docker image inspect -f '{{.Id}}' "${target[mysql]}")
new_redis=$(docker image inspect -f '{{.Id}}' "${target[redis]}")
if [[ $old_mysql == "$new_mysql" && $old_redis == "$new_redis" ]]; then
  echo "✅ 데이터 저장소 이미지 변경 없음"
  exit 0
fi
[[ -n $app_id ]] || die "기존 앱의 상태를 먼저 확인하세요."
[[ ! -e docker-compose.override.yml && ! -e docker-compose.override.yaml ]] ||
  die "기존 Compose 오버라이드를 확인하세요."

sql() {
  docker exec -i -e MYSQL_PWD="$MYSQL_ROOT_PASSWORD" "$1" mysql -uroot -BN byeolnight "${@:2}"
}
redis() {
  docker exec -e REDISCLI_AUTH="$REDIS_PASSWORD" "$1" redis-cli -e --raw "${@:2}"
}
# 테이블별 정확한 행 수와 적용 이력만 비교한다. 사용자 데이터는 출력하지 않는다.
inventory() {
  local db=$1 cache=$2
  sql "$db" -e "SELECT CONCAT('SELECT COUNT(*) FROM ', CHAR(96), REPLACE(TABLE_NAME,CHAR(96),REPEAT(CHAR(96),2)), CHAR(96), ';')
    FROM information_schema.TABLES WHERE TABLE_SCHEMA='byeolnight' AND TABLE_TYPE='BASE TABLE'
    ORDER BY TABLE_NAME" | sql "$db"
  sql "$db" -e "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA='byeolnight' ORDER BY TABLE_NAME;
                SELECT version FROM schema_migrations ORDER BY version;"
  redis "$cache" LLEN queue:mail
  redis "$cache" ZCARD queue:mail:retry
  redis "$cache" LLEN queue:mail:dlq
}
wait_for_data() {
  local db=$1 cache=$2 i
  for ((i=0; i<90; i++)); do
    if [[ $(sql "$db" -e "SELECT 1" 2>/dev/null) == 1 &&
          $(redis "$cache" PING 2>/dev/null) == PONG ]]; then
      return 0
    fi
    sleep 2
  done
  return 1
}

mysql_src=$(volume_name "$mysql_id" /var/lib/mysql)
redis_src=$(volume_name "$redis_id" /data)
[[ $(sql "$mysql_id" -e 'SELECT VERSION()') == 8.4.* ]] || die "MySQL 8.4 계열을 확인하세요."
[[ $(redis "$redis_id" PING) == PONG ]] || die "Redis 인증 실패"
[[ $(redis "$redis_id" CONFIG GET appendonly | tail -1) == no ]] || die "Redis AOF 사용 시 별도 검증 필요"
[[ $(redis "$redis_id" CONFIG GET dbfilename | tail -1) == dump.rdb ]] || die "Redis RDB 위치 불일치"

# 운영 데이터는 서버 안에만 보관한다. 빌드 컨텍스트와 배포 로그에서 분리한다.
mkdir -p "$HOME/byeolnight-backups"
backup=$(mktemp -d "$HOME/byeolnight-backups/patch-XXXXXXXX")
key=$(basename "$backup" | tr '[:upper:]' '[:lower:]')
echo "📦 교체 전 백업 위치 $backup"
for svc in mysql redis nginx; do
  id=$(service_id "$svc")
  [[ -n $id ]] || continue
  docker image tag "$(image_id "$id")" "byeolnight-rollback-$svc:$key"
  docker image inspect -f '{{.Id}} {{json .RepoDigests}}' "$(image_id "$id")" > "$backup/$svc.image"
done
# 데이터 볼륨과 논리 덤프를 위한 공간을 쓰기 중단 전에 확인한다.
docker run --rm --network none --entrypoint sh -v "$mysql_src:/db:ro" -v "$redis_src:/cache:ro" "$proxy" -ec '
  used=$(du -sk /db /cache | awk "{n+=\$1} END{print n}")
  free=$(df -Pk /db | tail -1 | awk "{print \$4}")
  test "$free" -gt "$((used*2+524288))"
' || die "백업용 디스크 여유 공간 부족"

# 정상 종료한 볼륨을 별도 복구 볼륨에 복사한다. 원본을 지우거나 덮어쓰지 않는다.
copy_volume() {
  local src=$1 dest=$2
  if docker volume inspect "$dest" >/dev/null 2>&1; then die "기존 백업 볼륨과 이름 충돌"; fi
  docker volume create --label byeolnight.backup="$key" "$dest" >/dev/null
  docker run --rm --network none --entrypoint sh -v "$src:/src:ro" -v "$dest:/dst" \
    "$proxy" -ec 'cp -a /src/. /dst/ && sync'
}
mysql_copy="byeolnight-$key-mysql"
redis_copy="byeolnight-$key-redis"
cat > "$backup/rollback.yml" <<EOF
services:
  mysql:
    image: byeolnight-rollback-mysql:$key
    volumes:
      - rollback_mysql:/var/lib/mysql
  redis:
    image: byeolnight-rollback-redis:$key
    volumes:
      - rollback_redis:/data
volumes:
  rollback_mysql:
    external: true
    name: $mysql_copy
  rollback_redis:
    external: true
    name: $redis_copy
EOF

trial_db=""
trial_cache=""
switched=false
recover() {
  local rc=$?
  trap - EXIT INT TERM
  set +e
  echo "⚠️ 데이터 교체 중단. 기존 앱을 복구합니다."
  for id in "$trial_db" "$trial_cache"; do
    if [[ -n $id ]]; then
      docker stop -t 90 "$id" >/dev/null
      docker rm "$id" >/dev/null
    fi
  done
  if "$switched"; then
    # 업그레이드를 시작한 볼륨에 구버전 서버를 연결하지 않는다.
    cp -n "$backup/rollback.yml" docker-compose.override.yml &&
      docker compose up -d --no-deps --pull never mysql redis || exit 1
  else
    docker start "$mysql_id" "$redis_id" >/dev/null || exit 1
  fi
  wait_for_data "$(service_id mysql)" "$(service_id redis)" || exit 1
  docker start "$app_id" >/dev/null || exit 1
  docker compose exec -T nginx nginx -s reload || true
  echo "기존 앱 재시작 완료. 배포 중단 원인을 확인하세요."
  exit "$rc"
}
trap recover EXIT
trap 'exit 1' INT TERM
echo "⏸️ 쓰기 중단 및 데이터 백업"
docker compose stop -t 60 app
[[ $(docker inspect -f '{{.State.ExitCode}}' "$app_id") != 137 ]] || die "앱 강제 종료 감지"
inventory "$mysql_id" "$redis_id" > "$backup/before"
docker exec -e MYSQL_PWD="$MYSQL_ROOT_PASSWORD" "$mysql_id" mysqldump -uroot \
  --single-transaction --quick --routines --triggers --events --hex-blob --set-gtid-purged=OFF \
  --databases byeolnight | gzip -1 > "$backup/byeolnight.sql.gz"
gzip -t "$backup/byeolnight.sql.gz"
[[ $(redis "$redis_id" SAVE) == OK ]] || die "Redis 저장 실패"
docker cp "$redis_id:/data/dump.rdb" "$backup/dump.rdb"
test -s "$backup/dump.rdb"
(cd "$backup" && sha256sum byeolnight.sql.gz dump.rdb > SHA256SUMS && sha256sum -c SHA256SUMS)
sql "$mysql_id" -e 'SET GLOBAL innodb_fast_shutdown=0'
docker compose stop -t 120 mysql redis
[[ $(docker inspect -f '{{.State.ExitCode}}' "$mysql_id") == 0 ]] || die "MySQL 비정상 종료"
copy_volume "$mysql_src" "$mysql_copy"
copy_volume "$redis_src" "$redis_copy"

# 외부 연결과 이벤트 실행을 막고 복구본을 이전 이미지로 실제 기동한다.
trial_db=$(docker run -d --network none -v "$mysql_copy:/var/lib/mysql" \
  "$old_mysql" --event-scheduler=OFF --skip-replica-start --innodb-buffer-pool-size=256M)
trial_cache=$(docker run -d --network none -v "$redis_copy:/data" -e REDIS_PASSWORD \
  "$old_redis" sh -c 'exec redis-server --requirepass "$REDIS_PASSWORD"')
wait_for_data "$trial_db" "$trial_cache"
inventory "$trial_db" "$trial_cache" > "$backup/restored"
cmp -s "$backup/before" "$backup/restored" || die "격리 복원 결과 불일치"
docker stop -t 120 "$trial_db" "$trial_cache" >/dev/null
for id in "$trial_db" "$trial_cache"; do
  [[ $(docker inspect -f '{{.State.ExitCode}}/{{.State.OOMKilled}}' "$id") == 0/false ]] ||
    die "복구 시험 컨테이너 비정상 종료"
done
docker rm "$trial_db" "$trial_cache" >/dev/null
trial_db=""
trial_cache=""
echo "✅ 격리 복원 및 테이블 행 수, 마이그레이션, 메일 큐 비교 완료"

switched=true
docker compose up -d --wait --wait-timeout 180 --no-deps --pull never mysql redis
mysql_new=$(service_id mysql)
redis_new=$(service_id redis)
wait_for_data "$mysql_new" "$redis_new"
[[ $(image_id "$mysql_new") == "$new_mysql" && $(image_id "$redis_new") == "$new_redis" ]]
db_version=$(sql "$mysql_new" -e 'SELECT VERSION_WITH_UPDATE()')
[[ "mysql:${db_version%%-*}" == "${target[mysql]%%@*}" ]] || die "MySQL 패치 버전 불일치"
echo "✅ MySQL 서버 패치 버전 $db_version"
inventory "$mysql_new" "$redis_new" > "$backup/after"
cmp -s "$backup/before" "$backup/after" || die "교체 후 데이터 비교 실패"
trap - EXIT INT TERM
echo "✅ MySQL과 Redis 교체 및 인증과 데이터 비교 완료"
