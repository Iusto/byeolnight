#!/bin/sh
# 실행 중인 점검은 기존 설치본을 사용하고 다음 실행부터 새 파일을 함께 읽는다.
set -eu
umask 022
cd "$(dirname "$0")"
catalog=../../byeolnight-frontend/src/data/observatories.json
base=/opt/byeolnight-observatory-releases
target=/opt/byeolnight-observatory
account=byeolnight-observatory
state=/var/lib/byeolnight-observatory
if [ -e "$target" ] && [ ! -L "$target" ]; then
    echo "기존 설치 경로가 관리 중인 심볼릭 링크가 아닙니다." >&2
    exit 1
fi

install -d -m 0755 "$base"
exec 9>"$base/.install.lock"
flock -x 9
install -d -o "$account" -g "$account" -m 0750 "$state"
if [ -L "$state/public" ]; then
    echo "공개 경로는 일반 디렉터리여야 합니다." >&2
    exit 1
fi
if [ -d "$state/public" ]; then
    # 월간 점검 최초 설치 전 Docker가 빈 마운트 디렉터리를 만들었을 수 있다.
    chown -h "$account:$account" "$state/public"
fi
runuser -u "$account" -- install -d -m 0755 "$state/public"
if [ "${1:-}" = "--prepare-public" ]; then
    exit 0
fi

stage=$(mktemp -d "$base/.stage.XXXXXX")
set -- audit.py sources.py catalog_check.py reconcile.py source-links.json
cleanup() {
    for file do rm -f "$stage/$file"; done
    rm -f "$stage/current" "$stage/observatories.json"
    rmdir "$stage"
}
trap 'cleanup "$@"' EXIT
install -m 0644 "$@" "$catalog" "$stage/"
# 실제로 설치할 복사본을 검증하고 같은 내용에는 같은 릴리스명을 사용한다.
set -- "$@" observatories.json
for file do test -s "$stage/$file"; done
hashes=$(cd "$stage" && sha256sum "$@")
version=$(printf '%s\n' "$hashes" | sha256sum | cut -d' ' -f1)
release="$base/$version"
if [ ! -d "$release" ]; then
    chmod 0755 "$stage"
    mv -T "$stage" "$release"
    mkdir -m 0700 "$stage"
fi
# 월간 수집 없이 저장된 자동 반영 내역을 새 기본 목록에 적용한다.
cd "$release"
runuser -u "$account" -- /usr/bin/python3 -B ./audit.py \
    --state-dir "$state" --catalog ./observatories.json --publish-only
ln -s "$release" "$stage/current"
mv -Tf "$stage/current" "$target"
