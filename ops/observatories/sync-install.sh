#!/bin/sh
# 실행 중인 점검은 기존 설치본을 사용하고 다음 실행부터 새 파일을 함께 읽는다.
set -eu
umask 022
cd "$(dirname "$0")"
catalog=../../byeolnight-frontend/src/data/observatories.json
base=/opt/byeolnight-observatory-releases
target=/opt/byeolnight-observatory
if [ -e "$target" ] && [ ! -L "$target" ]; then
    echo "기존 설치 경로가 관리 중인 심볼릭 링크가 아닙니다." >&2
    exit 1
fi

install -d -m 0755 "$base"
exec 9>"$base/.install.lock"
flock -x 9
# 검증된 네 파일이 바뀌었을 때만 새 설치본을 만든다.
set -- audit.py sources.py catalog_check.py "$catalog"
for file do test -s "$file"; done
hashes=$(sha256sum "$@")
version=$(printf '%s\n' "$hashes" | sha256sum | cut -d' ' -f1)
release="$base/$version"
stage=$(mktemp -d "$base/.stage.XXXXXX")
trap 'rm -f "$stage/audit.py" "$stage/sources.py" "$stage/catalog_check.py" "$stage/observatories.json" "$stage/current"; rmdir "$stage"' EXIT
if [ ! -d "$release" ]; then
    install -m 0644 "$@" "$stage/"
    chmod 0755 "$stage"
    mv -T "$stage" "$release"
    mkdir -m 0700 "$stage"
fi
ln -s "$release" "$stage/current"
mv -Tf "$stage/current" "$target"
