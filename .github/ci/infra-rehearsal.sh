#!/usr/bin/env bash
# Synthetic data only. Read image references from Compose without starting its services.
set -euo pipefail
if [[ ${GITHUB_ACTIONS:-} != true || ${RUNNER_ENVIRONMENT:-} != github-hosted || ${RUNNER_OS:-} != Linux ]]; then
  echo 'Run this rehearsal only on an isolated GitHub-hosted Linux runner.' >&2
  exit 1
fi

# Source versions recorded before patching. These containers never expose ports.
old_mysql=mysql:8.4.7@sha256:0426ec38c7a10aa45ba383887df7878f74ee70e2fd589c7b69207f3577901903
old_redis=redis:7.4.6-alpine@sha256:3b73847e72874be07e6657b129a94761662b79bc0f679273757d4218573b2a98
old_nginx=nginx:1.28.0-alpine@sha256:30f1c0d78e0ad60901648be663a710bdadf19e4c10ac6782c235200619158284

prefix="restore-$(cat /proc/sys/kernel/random/uuid)"
# Let Compose normalize the MySQL command into argv using only fixture values.
config=$(MYSQL_ROOT_PASSWORD=test REDIS_PASSWORD=test GITHUB_USERNAME=unused GITHUB_TOKEN=unused \
  docker compose --env-file /dev/null -p "$prefix" -f docker-compose.yml config --format json)
image() {
  local ref
  ref=$(jq -er --arg service "$1" '.services[$service].image' <<< "$config")
  [[ $ref =~ ^$1:[a-zA-Z0-9._-]+@sha256:[a-f0-9]{64}$ ]] || return 1
  printf '%s\n' "$ref"
}
new_mysql=$(image mysql)
new_redis=$(image redis)
new_nginx=$(image nginx)
mysql_flags=$(jq -er '.services.mysql.command | arrays | .[]' <<< "$config")
mapfile -t mysql_args <<< "$mysql_flags"

tmp=$(mktemp -d)
ids=()
network=
cleanup() {
  if (( ${#ids[@]} )); then docker rm -fv "${ids[@]}" >/dev/null || true; fi
  if [[ -n $network ]]; then docker network rm "$network" >/dev/null || true; fi
  rm -rf -- "$tmp"
}
trap cleanup EXIT

# Track only containers created here and remove their anonymous volumes on exit.
create() {
  local id
  id=$(docker create "$@")
  ids+=("$id")
}
wait_for() {
  for ((i = 0; i < 90; i++)); do
    if "$@" >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  echo "Timeout waiting for $1 on $2" >&2
  return 1
}

echo 'Restore a logical MySQL backup and verify UTF-8 data, keys and writes'
source_db="$prefix-source-db"
target_db="$prefix-target-db"
sql() {
  local instance=$1
  shift
  docker exec -i -e MYSQL_PWD=test "$instance" mysql --protocol=TCP -h127.0.0.1 -uroot \
    --default-character-set=utf8mb4 --batch --skip-column-names "$@"
}
create --name "$source_db" --network none -e MYSQL_ROOT_PASSWORD=test "$old_mysql"
create --name "$target_db" --network none -e MYSQL_ROOT_PASSWORD=test "$new_mysql" "${mysql_args[@]}"
docker start "$source_db" "$target_db" >/dev/null
wait_for sql "$source_db" -e 'SELECT 1'
wait_for sql "$target_db" -e 'SELECT 1'
sql "$source_db" <<'SQL'
CREATE DATABASE sample CHARACTER SET utf8mb4;
USE sample;
CREATE TABLE rooms (id INT PRIMARY KEY, title VARCHAR(40)) ENGINE=InnoDB;
CREATE TABLE messages (
  id INT AUTO_INCREMENT PRIMARY KEY, room INT NOT NULL, body TEXT NOT NULL,
  FOREIGN KEY (room) REFERENCES rooms(id)
) ENGINE=InnoDB;
INSERT INTO rooms VALUES (42, '별헤는밤');
INSERT INTO messages (room, body) VALUES (42, '첫 문장 🌠'), (42, 'second line');
SQL
rows='SELECT m.id, r.id, HEX(r.title), HEX(m.body) FROM rooms r JOIN messages m ON r.id=m.room ORDER BY m.id'
sql "$source_db" sample -e "$rows" > "$tmp/before"
[[ $(wc -l < "$tmp/before") -eq 2 ]]
docker exec -e MYSQL_PWD=test "$source_db" mysqldump -uroot --single-transaction \
  --quick --routines --triggers --events --set-gtid-purged=OFF --databases sample | gzip > "$tmp/sample.sql.gz"
gzip -t "$tmp/sample.sql.gz"
gzip -dc "$tmp/sample.sql.gz" | sql "$target_db"
sql "$target_db" sample -e "$rows" > "$tmp/after"
cmp "$tmp/before" "$tmp/after"
[[ $(sql "$target_db" sample -e "INSERT INTO messages (room, body) VALUES (42,'ok'); SELECT LAST_INSERT_ID()") == 3 ]]
if error=$(sql "$target_db" sample -e "INSERT INTO messages (room, body) VALUES (43,'missing')" 2>&1); then
  echo 'Foreign key validation unexpectedly succeeded' >&2
  exit 1
fi
[[ $error == *'ERROR 1452'* ]]

echo 'Restore a Redis RDB and verify persistent data and absolute expiration'
source_cache="$prefix-source-cache"
target_cache="$prefix-target-cache"
redis() {
  local instance=$1
  shift
  docker exec -e REDISCLI_AUTH=test "$instance" redis-cli --raw -e "$@"
}
create --name "$source_cache" --network none "$old_redis" redis-server --requirepass test
create --name "$target_cache" --network none "$new_redis" redis-server --requirepass test
docker start "$source_cache" >/dev/null
wait_for redis "$source_cache" PING
redis "$source_cache" SET permanent '별헤는밤'
redis "$source_cache" SET temporary 'session' EX 600
expiry=$(redis "$source_cache" PEXPIRETIME temporary)
[[ $expiry -gt 0 ]]
redis "$source_cache" SAVE
docker cp "$source_cache:/data/dump.rdb" "$tmp/dump.rdb"
docker cp "$tmp/dump.rdb" "$target_cache:/data/dump.rdb"
docker start "$target_cache" >/dev/null
wait_for redis "$target_cache" PING
[[ $(redis "$target_cache" DBSIZE) == 2 ]]
[[ $(redis "$target_cache" GET permanent) == '별헤는밤' ]]
[[ $(redis "$target_cache" TTL permanent) == -1 ]]
[[ $(redis "$target_cache" GET temporary) == session ]]
[[ $(redis "$target_cache" PEXPIRETIME temporary) == "$expiry" ]]
[[ $(redis "$target_cache" PTTL temporary) -gt 0 ]]

echo 'Check Nginx configuration, upstream routing and the static JSON endpoint'
network=$(docker network create --internal "$prefix")
echo 'server { listen 8080; location / { return 200 "upstream-ok"; } }' > "$tmp/mock.conf"
echo '[{"id":"sample"}]' > "$tmp/observatories.json"
chmod 644 "$tmp/mock.conf" "$tmp/observatories.json"
create --network "$network" --network-alias app --name "$prefix-app" \
  -v "$tmp/mock.conf:/etc/nginx/conf.d/default.conf:ro" "$new_nginx"
docker start "$prefix-app" >/dev/null
http() {
  docker exec "$1" wget -q -T 3 -O - "http://127.0.0.1$2"
}
for ref in "$old_nginx" "$new_nginx"; do
  proxy="$prefix-${ref%%@*}"
  proxy=${proxy//:/-}
  create --name "$proxy" --network "$network" \
    -v "$PWD/nginx/default.conf:/etc/nginx/conf.d/default.conf:ro" \
    -v "$tmp/observatories.json:/srv/observatories/observatories.json:ro" "$ref"
  docker start "$proxy" >/dev/null
  wait_for http "$proxy" /api/public/posts/hot
  docker exec "$proxy" nginx -t
  [[ $(http "$proxy" /api/public/posts/hot) == upstream-ok ]]
  [[ $(http "$proxy" /api/public/observatories) == '[{"id":"sample"}]' ]]
done
echo 'Infrastructure rehearsal passed'
