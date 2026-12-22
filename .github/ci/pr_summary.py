"""Read NUL-separated paths as data, including names with newlines or shell characters."""
import html
import json
import sys
from collections import defaultdict


def category(path):
    if path.startswith("byeolnight-frontend/"):
        return "프론트엔드"
    if path.startswith((".github/", "nginx/", "docker-compose")):
        return "배포 및 설정"
    if path.startswith("docs/") or path.endswith(".md"):
        return "문서"
    if path.startswith(("src/", "config-server/", "gradle", "db/")) or path in {"build.gradle", "Dockerfile"}:
        return "백엔드"
    return "기타"


groups = defaultdict(list)
for raw in sys.stdin.buffer.read().split(b"\0"):
    if raw:
        path = raw.decode("utf-8", errors="replace")
        groups[category(path)].append(html.escape(json.dumps(path[:300], ensure_ascii=False)))

print("## 변경 사항 분석")
for group, paths in groups.items():
    print(f"\n### {group} {len(paths)}건")
    print("<pre>" + "\n".join(paths[:50]) + "</pre>")
    if len(paths) > 50:
        print("대표 경로 50개만 표시합니다.")
