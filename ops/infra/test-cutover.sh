#!/usr/bin/env bash
# 실제 전환 스크립트의 정상 전환, 재배포, 교체 도중 실패 경로를 일회용 CI 서버에서 확인한다.
set -euo pipefail
[[ ${GITHUB_ACTIONS:-} == true && ${RUNNER_ENVIRONMENT:-} == github-hosted && ${RUNNER_OS:-} == Linux ]] || exit 1
root=$PWD
work=$(mktemp -d)
export MYSQL_ROOT_PASSWORD=test-only REDIS_PASSWORD=test-only GITHUB_USERNAME=test GITHUB_TOKEN=unused
export HOME="$work"
mkdir -p "$work/nginx"
cp nginx/default.conf "$work/nginx/"
export COMPOSE_PROJECT_NAME="patch-ci-$GITHUB_RUN_ID"
# Compose의 실제 DB 명령, 상태 검사, 볼륨과 바인딩을 그대로 적용한다.
# 두 Java 서비스는 띄우지 않고 앱 대신 가벼운 로컬 프로세스만 사용한다.
proxy=$(docker compose config --format json | jq -er '.services.nginx.image')
awk -v proxy="$proxy" '
  /^  app:$/ { print "  app:\n    image: " proxy "\n    networks: [byeolnight-network]"; skip=1; next }
  /^  mysql:$/ {skip=0}
  !skip && !/\/var\/lib\/byeolnight-observatory/ && !/80:80/ {
    if ($0 == "  nginx:") nginx=1
    if (nginx && /    ports:/) next
    print
  }
' docker-compose.yml > "$work/docker-compose.yml"
cd "$work"
old_mysql=mysql:8.4.7@sha256:0426ec38c7a10aa45ba383887df7878f74ee70e2fd589c7b69207f3577901903
old_redis=redis:7.4.6-alpine@sha256:3b73847e72874be07e6657b129a94761662b79bc0f679273757d4218573b2a98
sed -e "s|image: mysql:.*|image: $old_mysql|" -e "s|image: redis:.*|image: $old_redis|" \
  docker-compose.yml > old.yml
sql() { docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -BN byeolnight' ; }
cache() { docker compose exec -T -e REDISCLI_AUTH="$REDIS_PASSWORD" redis redis-cli -e --raw "$@"; }
seed() {
  docker compose -f old.yml up -d --wait --wait-timeout 180 mysql redis app nginx
  sql <<'SQL'
CREATE TABLE schema_migrations (version VARCHAR(255) PRIMARY KEY);
INSERT INTO schema_migrations VALUES ('seed');
CREATE TABLE messages (id INT PRIMARY KEY, body VARCHAR(30));
INSERT INTO messages VALUES (17, 'readable');
SQL
  cache LPUSH queue:mail sample
  cache ZADD queue:mail:retry 123 retry
  cache SET session alive EX 900
  expiry=$(cache PEXPIRETIME session)
}
verify() {
  echo 'Check MySQL row and Redis queue values'
  [[ $(sql <<< 'SELECT body FROM messages WHERE id=17;') == readable ]]
  [[ $(cache LINDEX queue:mail 0) == sample ]]
  [[ $(cache ZSCORE queue:mail:retry retry) == 123 ]]
  echo 'Check absolute expiration and MySQL host binding'
  [[ $(cache PEXPIRETIME session) == "$expiry" ]]
  docker compose port mysql 3306
  [[ $(docker compose port mysql 3306) == 127.0.0.1:3306 ]]
}
trap 'echo "Test failed on line $LINENO" >&2' ERR
seed
bash "$root/ops/infra/upgrade.sh"
verify
version=$(sql <<< 'SELECT VERSION();')
package=$(docker compose exec -T mysql printenv MYSQL_VERSION)
echo "MySQL server $version / package $package"
[[ $version == 8.4.13 || $version == 8.4.13.1* ]]
[[ $package == 8.4.13.1-* ]]
docker compose up -d --wait --no-deps app
before=$(docker compose ps -q app)
bash "$root/ops/infra/upgrade.sh"
[[ $(docker compose ps -q app) == "$before" ]]
docker compose down -v
echo "✅ 정상 전환 및 동일 이미지 재배포 검증 완료"

# 교체가 이미 끝난 지점에서 한 번만 오류를 반환한다. 이전 이미지와 복원 볼륨으로 복귀해야 한다.
seed
original=$(docker inspect "$(docker compose ps -q mysql)" | jq -r '.[0].Mounts[]|select(.Destination=="/var/lib/mysql")|.Name')
mkdir bin
export REAL_DOCKER
REAL_DOCKER=$(command -v docker)
cat > bin/docker <<'SH'
#!/usr/bin/env bash
set -e
if [[ "$*" == "compose up -d --wait --wait-timeout 180 --no-deps --pull never mysql redis" ]]; then
  "$REAL_DOCKER" "$@"
  touch injected
  exit 25
fi
exec "$REAL_DOCKER" "$@"
SH
chmod +x bin/docker
if PATH="$work/bin:$PATH" bash "$root/ops/infra/upgrade.sh"; then exit 1; fi
[[ -f injected && -f docker-compose.override.yml && -n $(docker compose ps -q app) ]]
restored=$(docker inspect "$(docker compose ps -q mysql)" | jq -r '.[0].Mounts[]|select(.Destination=="/var/lib/mysql")|.Name')
[[ $restored != "$original" && $(sql <<< 'SELECT VERSION();') == 8.4.7* ]]
verify
echo "✅ 교체 실패 후 원본과 다른 복구 볼륨에서 구버전 재기동 검증 완료"
