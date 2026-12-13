"""공공 목록과 공식 관람 근거를 대조해 공개 지도와 비공개 점검 기록을 갱신한다."""

import argparse
import json
import os
import re
import shutil
import sys
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile, TemporaryDirectory
from urllib.parse import urlsplit


FIELDS = ("name", "region", "address", "url")
RUN_FORMAT = "%Y%m%dT%H%M%S%fZ"
RETAIN_RUNS = 36


@contextmanager
def exclusive_lock(path):
    with path.open("a+b") as lock_file:
        try:
            if os.name == "nt":
                import msvcrt
                lock_file.seek(0)
                msvcrt.locking(lock_file.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(lock_file, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as error:
            raise RuntimeError("다른 점검이 실행 중이거나 잠금을 얻을 수 없습니다.") from error
        yield


def validate_entries(entries):
    if not isinstance(entries, dict) or not entries:
        raise ValueError("수집 목록이 비어 있거나 형식이 잘못됐습니다.")
    for key, row in entries.items():
        if not isinstance(key, str) or not key.strip() or not isinstance(row, dict):
            raise ValueError("시설 식별자 또는 항목 형식이 잘못됐습니다.")
        if not all(isinstance(row.get(field, ""), str) for field in FIELDS):
            raise ValueError("시설 정보에는 문자열이 필요합니다.")
        url = urlsplit(row.get("url", ""))
        if not row.get("name", "").strip() or url.scheme not in ("http", "https") or not url.hostname:
            raise ValueError("시설명 또는 출처 링크가 누락됐습니다.")


def load_previous(runs, sources):
    if not runs:
        return {source: None for source in sources}, {}
    path = runs[-1] / "state.json"
    try:
        state = json.loads(path.read_text(encoding="utf-8"))
        if state["version"] != 1 or set(state["sources"]) != set(sources):
            raise ValueError("저장 형식 또는 출처 구성이 다릅니다.")
        for snapshot in state["sources"].values():
            if snapshot is not None:
                datetime.strptime(snapshot["last_success"], RUN_FORMAT)
                validate_entries(snapshot["entries"])
        return state["sources"], state.get("managed", {})
    except (OSError, ValueError, TypeError, KeyError, AttributeError) as error:
        raise ValueError(f"기존 기준본을 읽을 수 없습니다. {path}: {error}") from error


def markdown_text(value):
    return re.sub(r"([\\|<>\[\]*_\x60])", r"\\\1", " ".join(value.split()))


def describe(row):
    values = [markdown_text(row[field]) for field in ("name", "region", "address") if row.get(field)]
    if "latitude" in row and "longitude" in row:
        values.append(f'{row["latitude"]}, {row["longitude"]}')
    link = row["url"].replace(" ", "%20").replace("<", "%3C").replace(">", "%3E")
    return " · ".join([*values, f"<{link}>"])


def changes(previous, current):
    if previous is None:
        return [f"- 초기 검토 후보 · {describe(row)}" for row in current.values()]

    changes_found = []
    for key in sorted(current.keys() | previous.keys()):
        before, after = previous.get(key), current.get(key)
        if before is None:
            changes_found.append(f"- 신규 후보 · {describe(after)}")
        elif after is None:
            changes_found.append(f"- 목록에서 사라짐 · 운영 여부 확인 · {describe(before)}")
        elif before != after and not (
                set(after) - set(before) == {"latitude", "longitude"}
                and all(before[k] == after.get(k) for k in before)):
            # 기존 기준본에 없던 좌표가 최초로 수집되는 경우는 정보 변경에서 제외한다.
            changes_found.extend([f"- 정보 변경 · 이전 {describe(before)}", f"  - 현재 {describe(after)}"])
    return changes_found


def publish_run(runs_dir, run_id, snapshots, report, managed):
    # 동일 파일시스템 안에서 보고서와 기준본이 동시에 보이도록 게시한다.
    with TemporaryDirectory(dir=runs_dir, prefix=".audit-") as temporary:
        staged = Path(temporary)
        state = {"version": 1, "sources": snapshots, "managed": managed}
        (staged / "state.json").write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        (staged / "report.md").write_text("\n".join(report) + "\n", encoding="utf-8")
        staged.rename(runs_dir / run_id)


def publish_catalog(state_dir, rows):
    # nginx는 public 하위 파일만 읽는다. 교체가 실패하면 마지막 정상 파일을 유지한다.
    public = state_dir / "public"
    public.mkdir(exist_ok=True, mode=0o755)
    with NamedTemporaryFile(dir=public, mode="w", encoding="utf-8", delete=False) as fp:
        temporary = Path(fp.name)
        try:
            json.dump(rows, fp, ensure_ascii=False)
            fp.write("\n")
            fp.close()
            temporary.chmod(0o644)
            temporary.replace(public / "observatories.json")
        finally:
            temporary.unlink(missing_ok=True)


def run_audit(state_dir, sources, collect, catalog_path=None, publish_only=False):
    runs_dir = state_dir / "runs"
    runs_dir.mkdir(parents=True, exist_ok=True)
    with exclusive_lock(state_dir / "audit.lock"):
        runs = sorted(path for path in runs_dir.iterdir() if re.fullmatch(r"\d{8}T\d{12}Z", path.name) and path.is_dir())
        now = datetime.now(timezone.utc)
        run_id = now.strftime(RUN_FORMAT)
        if runs and run_id <= runs[-1].name:
            previous_time = datetime.strptime(runs[-1].name, RUN_FORMAT).replace(tzinfo=timezone.utc)
            if previous_time - now > timedelta(seconds=1):
                raise ValueError("서버 시각이 이전 점검 시각보다 뒤로 이동했습니다.")
            run_id = (previous_time + timedelta(microseconds=1)).strftime(RUN_FORMAT)
        snapshots, managed = load_previous(runs, sources)
        today = now.astimezone(timezone(timedelta(hours=9))).date()
        automate = catalog_path is not None and set(sources) == {"kasi", "kasma", "science"}
        if automate:
            from reconcile import load_catalog, public_rows, reconcile
            managed = load_catalog(catalog_path, managed, today)
        if publish_only:
            if not automate:
                raise ValueError("재발행에는 공개 목록과 출처 연결 파일이 필요합니다.")
            publish_catalog(state_dir, public_rows(managed, today))
            return state_dir / "public" / "observatories.json", 0
        report = [
            "# 천문대 월간 점검",
            "",
            f"실행 시각 {now:%Y-%m-%d %H:%M:%S} UTC",
            "",
            "출처별 목록을 대조한 결과입니다. 같은 시설이 여러 출처에 나올 수 있습니다. "
            "자동 반영되지 않은 항목은 운영기관 안내를 추가로 확인하세요.",
        ]
        failures = 0
        for key, label in sources.items():
            previous = snapshots[key]
            report.extend(["", f"## {label}", ""])
            try:
                entries = collect(key)
                validate_entries(entries)
                if previous:
                    old_keys = previous["entries"].keys()
                    missing = old_keys - entries.keys()
                    if len(missing) * 4 > len(old_keys):
                        raise ValueError(f"기존 {len(old_keys)}건 중 {len(missing)}건이 사라져 원본 확인이 필요합니다.")
            except Exception as error:
                failures += 1
                baseline = previous["last_success"] if previous else "없음"
                report.append(f"수집 실패 · 마지막 정상 기준본 {baseline} · {markdown_text(str(error))}")
                continue
            old_entries = previous["entries"] if previous else None
            differences = changes(old_entries, entries)
            report.extend([f"정상 수집 {len(entries)}건", "", *(differences or ["변경 없음"])])
            snapshots[key] = {"last_success": run_id, "entries": entries}
        report.extend(["", f"수집 결과 · 성공 {len(sources) - failures}개 · 실패 {failures}개"])
        if automate:
            report.extend(["", "## 공개 지도 자동 반영", ""])
            if failures:
                report.append("출처 수집 실패로 모든 변경 보류 · 이전 공개 목록 유지")
            else:
                report.extend(reconcile(managed, {k: s["entries"] for k, s in snapshots.items()}, today))
            rows = public_rows(managed, today)
        if catalog_path is not None:
            report.extend(["", "## 지도에 등록된 시설의 관람 안내", ""])
            try:
                from catalog_check import check_catalog
                report.extend(check_catalog(rows if automate else catalog_path))
            except Exception as error:
                failures += 1
                report.append(f"등록 시설 관람 안내 점검 실패 · {markdown_text(str(error))}")
        publish_run(runs_dir, run_id, snapshots, report, managed)
        if automate:
            publish_catalog(state_dir, rows)
        for obsolete in runs[:max(0, len(runs) + 1 - RETAIN_RUNS)]:
            shutil.rmtree(obsolete)
        return runs_dir / run_id / "report.md", failures


def main():
    from sources import SOURCES, collect

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--state-dir", type=Path, required=True, help="점검 기준본과 보고서를 저장할 디렉터리")
    parser.add_argument("--catalog", type=Path, help="게시된 천문대 목록 JSON 파일")
    parser.add_argument("--publish-only", action="store_true", help="원본 재수집 없이 마지막 판정과 새 배포 자료로 지도 재발행")
    args = parser.parse_args()
    try:
        report, failures = run_audit(args.state_dir, SOURCES, collect, args.catalog, args.publish_only)
    except (OSError, ValueError, RuntimeError) as error:
        print(str(error), file=sys.stderr)
        return 2
    print(report)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
