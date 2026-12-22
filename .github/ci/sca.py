"""Scan both Gradle projects and both frontend lockfiles, comparing like scopes."""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path


INIT = Path(__file__).with_name("sca.init.gradle").resolve()
MODULES = {"app": ".", "config-server": "config-server"}
SCOPES = ("runtime", "tooling")
LOCKS = ("pnpm-lock.yaml", "package-lock.json")


def scan(checkout, scanner):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        files = list(LOCKS)
        for lock in LOCKS:
            shutil.copyfile(checkout / "byeolnight-frontend" / lock, root / lock)
        for name, folder in MODULES.items():
            wrapper = [str(checkout / folder / "gradlew.bat")] if os.name == "nt" else ["sh", "./gradlew"]
            subprocess.run(
                [*wrapper, "--no-daemon", "-I", str(INIT), "exportScaInventory"],
                cwd=checkout / folder, check=True,
                env={**os.environ, "SCA_DIR": str(root / name)},
            )
            files.extend(f"{name}/{scope}/gradle.lockfile" for scope in SCOPES)

        # Only scan these six manifests. Never upload raw scanner output.
        command = [str(scanner), "scan", "source", "--all-packages", "--all-vulns",
                   "--format", "json", "--output-file", "osv.json"]
        for manifest in files:
            command.extend(["--lockfile", manifest])
        result = subprocess.run(command, cwd=root)
        if result.returncode not in (0, 1):  # 1 means vulnerabilities were reported
            result.check_returncode()
        data = json.loads((root / "osv.json").read_text(encoding="utf-8"))
        report = normalize(data, root)
        if set(report) != set(files) or not all(report.values()):
            raise ValueError("Incomplete OSV scan, expected six non-empty package inventories")
        if result.returncode == 1 and not any(findings(report)):
            raise ValueError("OSV-Scanner failed without reporting a finding")
        return report


def normalize(data, root):
    report = {}
    for source in data["results"]:
        name = Path(source["source"]["path"]).relative_to(root).as_posix()
        packages = []
        for entry in source["packages"]:
            package = entry["package"]
            severities = {key: float(group.get("max_severity") or 0)
                          for group in entry.get("groups", []) for key in group["ids"]}
            issues = []
            for advisory in entry.get("vulnerabilities", []):
                severity = (advisory.get("database_specific") or {}).get("severity", "")
                score = severities.get(advisory["id"])
                issues.append({
                    "id": advisory["id"], "severity": severity, "score": score,
                    "high": (score or 0) >= 7 or severity in {"HIGH", "CRITICAL"},
                })
            item = {"name": package["name"], "version": package["version"], "issues": issues}
            # OSV-Scanner 2.8.0 reports dev groups for npm but not pnpm.
            if name == "package-lock.json":
                item["dev_only"] = "dev" in entry.get("dependency_groups", [])
            packages.append(item)
        report[name] = packages
    return report


def findings(report):
    for scope, packages in report.items():
        for package in packages:
            for issue in package["issues"]:
                yield {"scope": scope, "name": package["name"], "version": package["version"],
                       "dev_only": package.get("dev_only"), **issue}


def regressions(base, current):
    # A version change alone does not make a pre-existing advisory new.
    def key(row):
        return row["scope"], row["name"], row["id"]

    previous = [row for row in findings(base) if row["high"]]
    all_high = {key(row) for row in previous}
    non_dev = {key(row) for row in previous if not row["dev_only"]}
    return [row for row in findings(current)
            if row["high"] and key(row) not in (all_high if row["dev_only"] else non_dev)]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--scanner", type=Path, required=True)
    parser.add_argument("--base", type=Path)
    parser.add_argument("--candidate", type=Path, required=True)
    parser.add_argument("--reports", type=Path, required=True)
    args = parser.parse_args()
    args.reports.mkdir(parents=True, exist_ok=True)
    scanner = args.scanner.resolve()
    base = scan(args.base.resolve(), scanner) if args.base else None
    current = scan(args.candidate.resolve(), scanner)
    new = regressions(base, current) if base is not None else None
    for name, result in [("inventory", current), ("new-high", new)]:
        (args.reports / f"{name}.json").write_text(json.dumps(result, indent=2), encoding="utf-8")

    lines = ["## OSV 의존성 검사", "", "| 대상 | 패키지 | 권고 | High 이상 |",
             "| --- | ---: | ---: | ---: |"]
    for scope, packages in sorted(current.items()):
        issues = [issue for package in packages for issue in package["issues"]]
        lines.append(f"| {scope} | {len(packages)} | {len(issues)} | {sum(i['high'] for i in issues)} |")
    lines.append("\n비교 기준이 없는 첫 푸시는 전체 결과만 기록합니다." if new is None
                 else f"\n신규 High 이상 {len(new)}건. 상세 결과는 sca-report에서 확인하세요.")
    summary = "\n".join(lines) + "\n"
    print(summary)
    if "GITHUB_STEP_SUMMARY" in os.environ:
        Path(os.environ["GITHUB_STEP_SUMMARY"]).write_text(summary, encoding="utf-8")
    return 1 if new else 0


if __name__ == "__main__":
    sys.exit(main())
