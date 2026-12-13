"""월간 공식 목록을 전체 대조해 공개용 자료와 비공개 판정 이력을 분리한다."""

import hashlib
import json
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlsplit

from catalog_check import official_status, validate_catalog


REGIONS = {
    "서울특별시": ("서울",), "부산광역시": ("부산",), "인천광역시": ("인천",),
    "대구광역시": ("대구",), "대전광역시": ("대전",), "울산광역시": ("울산",),
    "세종특별자치시": ("세종",), "경기도": ("경기",),
    "강원특별자치도": ("강원", "강원도"), "충청북도": ("충북",), "충청남도": ("충남",),
    "전북특별자치도": ("전북", "전라북도"),
    "전남광주통합특별시": ("전남", "광주", "전라남도", "광주광역시"),
    "경상북도": ("경북",), "경상남도": ("경남",), "제주특별자치도": ("제주", "제주도"),
}
REGION_NAMES = {v: k for k, names in REGIONS.items() for v in (k, *names)}
KASI_REGIONS = {"충청도": ("충북", "충남", "대전", "세종"),
                "경상도": ("경북", "경남", "부산", "대구", "울산"),
                "전라도": ("전북", "전남", "광주")}
SCIENCE_URL = "https://smart.science.go.kr/scienceMuseum/area/view.action?museum_id="


def norm(text):
    return "".join(text.split()).casefold()


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def load_catalog(path, saved, today):
    """수동으로 수정한 시설은 새 기준본을 우선하고 나머지 자동 변경은 재배포 시 보존한다."""
    seed = json.loads(Path(path).read_text(encoding="utf-8"))
    mapping = Path(path).with_name("source-links.json")
    if not mapping.exists():
        mapping = Path(__file__).with_name("source-links.json")
    links = json.loads(mapping.read_text(encoding="utf-8"))
    validate_catalog(seed, today)
    if set(links) != {r["id"] for r in seed}:
        raise ValueError("공개 목록과 출처 연결 정보 불일치")
    result = {}
    for row in seed:
        key = row["id"]
        # 방문 메모만 편집했을 때 자동 수정이나 폐관 기록이 사라지지 않아야 한다.
        fingerprint = digest([{k: v for k, v in row.items() if k not in ("visitNotes", "verifiedAt")}, links[key]])
        old = saved.get(key)
        if old and old["seed"] == fingerprint:
            old["entry"].pop("visitNotes", None)
            if "visitNotes" in row:
                old["entry"]["visitNotes"] = row["visitNotes"]
            if not old["entry"].get("autoVerified"):
                old["entry"]["verifiedAt"] = row["verifiedAt"]
            result[key] = old
        else:
            result[key] = {"seed": fingerprint, "entry": row, "links": links[key]}
            if old and old.get("hidden"):
                result[key]["hidden"] = True
    for key, record in saved.items():
        if record["seed"] is None and key not in result and not duplicate(record["entry"], result):
            result[key] = record
    validate_catalog([v["entry"] for v in result.values()], today)
    used = set()
    for key, record in result.items():
        if not record["links"] or record["entry"]["id"] != key:
            raise ValueError("시설 ID 또는 연결 출처 누락")
        for source, original in record["links"].items():
            pair = source, original
            if source not in {"kasi", "kasma", "science"} or not original or pair in used:
                raise ValueError("잘못된 출처 또는 중복 연결")
            used.add(pair)
    return result


def public_rows(managed, today):
    rows = [r["entry"] for r in managed.values() if not r.get("hidden")]
    validate_catalog(rows, today)
    if len(rows) > 500 or len(json.dumps(rows, ensure_ascii=False).encode()) > 1024 * 1024:
        raise ValueError("공개 목록 크기 제한 초과")
    return rows


def duplicate(candidate, managed):
    for key, other in managed.items():
        row = other["entry"]
        if key == candidate["id"]:
            continue
        if (norm(row["name"]) == norm(candidate["name"])
                or norm(row["address"]) == norm(candidate["address"])
                or (abs(row["latitude"] - candidate["latitude"]) < 0.001
                    and abs(row["longitude"] - candidate["longitude"]) < 0.001)):
            return True
    return False


def government_page(url):
    """수집 목록에 임의로 실린 민간 URL은 자동 방문·게시하지 않는다."""
    parts = urlsplit(url)
    if (parts.scheme not in {"http", "https"} or len(url) > 1024
            or not re.fullmatch(r"(?:[a-z0-9-]+\.)+go\.kr", parts.netloc, re.I)
            or re.search(r"[\s\\<>]", url)):
        return None
    return parts._replace(scheme="https", fragment="").geturl()


def matching_links(facility, sources):
    found = {}
    area = REGION_NAMES.get(facility["region"])
    if not area:
        return found
    for source, rows in sources.items():
        keys = [key for key, row in rows.items() if norm(row["name"]) == norm(facility["name"])
                and (REGION_NAMES.get(row["region"]) == area
                     or (source == "kasi" and any(REGION_NAMES[r] == area
                         for r in KASI_REGIONS.get(row["region"], ()))))]
        if len(keys) == 1:
            found[source] = keys[0]
    return found


def location(key, row):
    region = REGION_NAMES.get(row["region"])
    if (not region or not re.fullmatch(r"MU\d+", key)
            or not re.search(r"(?:로|길)\s*\d+", row["address"])
            or not (32 <= row.get("latitude", 0) <= 39.5 and 124 <= row.get("longitude", 0) <= 132.1)
            or not re.fullmatch(r"[가-힣A-Za-z0-9()·\s-]{3,80}", row["name"])):
        return None
    return {"region": region, "address": row["address"], "latitude": row["latitude"],
            "longitude": row["longitude"], "coordinateSourceUrl": SCIENCE_URL + key}


def linked(links, sources):
    return {s: sources[s][k] for s, k in links.items() if k in sources[s]}


def evidence(entry):
    if not entry["visitUrl"].startswith("https://"):
        return "unknown"
    return official_status(entry["visitUrl"], entry["name"], entry["address"])


def candidate_pages(rows):
    return list(dict.fromkeys(page for r in rows.values() if (page := government_page(r["url"]))))


def accept(entry, today):
    return {**entry, "autoVerified": True, "verifiedAt": today.isoformat()}


def propose_change(record, live, sources, today):
    """다른 표기나 묵은 원본이 검수된 주소와 상세 안내를 매달 덮어쓰지 않게 한다."""
    old = record["entry"]
    accepted = record.setdefault("baseline", live.copy())
    changed = {s: r for s, r in live.items() if s in accepted and r != accepted[s]}
    if not changed:
        return None
    target = old.copy()
    if "science" in changed:
        current = changed["science"]
        before = accepted["science"]
        key = record["links"]["science"]
        loc = location(key, current)
        if loc is None or len(matching_links(current, sources)) < 2:
            return None
        if norm(before["name"]) != norm(current["name"]):
            target["name"] = current["name"]
        moved = norm(current["address"]) != norm(before["address"])
        coords = ("latitude", "longitude")
        repositioned = all(k in before for k in coords) and any(before[k] != current[k] for k in coords)
        if moved or repositioned:
            if moved and not repositioned:
                return None
            # 큰 이동과 행정구역 변경은 같은 이름의 다른 시설일 수 있다.
            if old["region"] != loc["region"] or any(abs(old[k] - loc[k]) > 0.05 for k in coords):
                return None
            target.update(loc)
    pages = candidate_pages({s: r for s, r in changed.items()
                             if r["url"] != accepted[s]["url"] and norm(r["name"]) == norm(target["name"])})
    # 주소 변경은 기존 상세 안내를 우선한다. 새 링크 역시 관람 근거를 독립 확인한다.
    if target != old:
        pages.insert(0, old["visitUrl"])
    for page in dict.fromkeys(pages):
        proposed = {**target, "visitUrl": page}
        if proposed != old and evidence(proposed) == "open":
            return accept(proposed, today)
    return None


def review_existing(managed, sources, today, log):
    month = today.year * 12 + today.month
    with ThreadPoolExecutor(max_workers=3) as pool:
        statuses = list(pool.map(evidence, [r["entry"] for r in managed.values()]))
    for (key, record), status in zip(managed.items(), statuses):
        links = record["links"]
        live = linked(links, sources)
        old = record["entry"]
        name = old["name"]
        missing = set(links) - set(live)
        if record.get("hidden"):
            if status == "open" and not missing and not duplicate(old, managed):
                record.pop("hidden")
                record["entry"] = accept(old, today)
                log.append(f"- 자동 복원 · {name}")
            else:
                log.append(f"- 비공개 유지 · {name}")
            continue
        if status == "closed" and missing:
            # 수동 재실행은 같은 달에 여러 번 해도 한 달로 센다.
            if (record.get("closedMonth") == month - 1
                    and missing.intersection(record.get("closedMissing", []))):
                record["hidden"] = True
                record.pop("closedMonth")
                record.pop("closedMissing")
                log.append(f"- 자동 제외 · {name} · 영구폐관 안내 및 목록 누락 2개월 연속 확인")
            else:
                record["closedMonth"] = month
                record["closedMissing"] = sorted(missing)
                log.append(f"- 제외 보류 · {name} · 영구폐관 다음 달 재확인")
            continue
        record.pop("closedMonth", None)
        record.pop("closedMissing", None)
        if missing or status == "closed":
            log.append(f"- 변경 보류 · {name} · 출처 누락 또는 폐관 근거 불일치")
            continue
        proposed = propose_change(record, live, sources, today)
        if proposed and not duplicate(proposed, managed):
            fields = [k for k in old if old[k] != proposed.get(k)]
            log.append(f"- 자동 수정 · {name} · {', '.join(fields)} · <{proposed['visitUrl']}>")
            record.update(entry=proposed, baseline=live)
        elif live != record["baseline"]:
            log.append(f"- 변경 보류 · {name} · 운영 안내와 변경 정보 교차 확인 필요")


def review_new(managed, sources, today, log):
    used = {(s, k) for r in managed.values() for s, k in r["links"].items()}
    names = Counter(norm(r["name"]) for r in sources["science"].values())
    for key, facility in sources["science"].items():
        if ("science", key) in used:
            continue
        name = facility["name"]
        links = matching_links(facility, sources)
        loc = location(key, facility)
        if not loc or len(links) < 2 or names[norm(name)] != 1 or links.get("science") != key:
            log.append(f"- 등록 보류 · {name} · 명칭·지역 교차 확인 또는 주소·좌표 부족")
            continue
        if used.intersection(links.items()):
            log.append(f"- 등록 보류 · {name} · 기존 연결과 중복")
            continue
        live = linked(links, sources)
        entry = {"id": "science-" + key.lower(), "name": name, **loc}
        if entry["id"] in managed or duplicate(entry, managed):
            log.append(f"- 등록 보류 · {name} · 기존 시설과 명칭 또는 위치 중복")
            continue
        for url in candidate_pages(live):
            entry["visitUrl"] = url
            if evidence(entry) == "open":
                managed[entry["id"]] = {"seed": None, "entry": accept(entry, today),
                                         "links": links, "baseline": live}
                used.update(links.items())
                log.append(f"- 자동 등록 · {name} · <{url}>")
                break
        else:
            log.append(f"- 등록 보류 · {name} · 운영기관의 개인 관측 근거 확인 필요")
    for source in ("kasi", "kasma"):
        for key, row in sources[source].items():
            if (source, key) not in used:
                log.append(f"- 등록 보류 · {row['name']} ({source}) · 교차 확인된 위치·관람 정보 부족")


def reconcile(managed, sources, today):
    log = []
    review_existing(managed, sources, today, log)
    review_new(managed, sources, today, log)
    rows = public_rows(managed, today)
    counts = [f"{action} {sum(line.startswith('- 자동 ' + action) for line in log)}곳"
              for action in ("등록", "수정", "제외", "복원")]
    return [f"공개 {len(rows)}곳 · " + " · ".join(counts), "", *log]
