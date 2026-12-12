"""공개 지도에 수록한 공식 관람 안내에서 사람이 확인할 항목을 찾는다."""

import codecs
import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from http.client import HTTPException
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

MAX_BYTES = 2 * 1024 * 1024
NOTICE = re.compile(r"임시\s*휴[관무]|장기\s*휴관|폐관\s*(?:안내|공지)|운영\s*(?:잠정\s*)?중단|재개관|휴관\s*연장")
HEADINGS = {"title", "h1", "h2", "h3", "h4", "a", "strong"}


class OfficialRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        before, after = urlsplit(req.full_url), urlsplit(newurl)
        if (after.scheme not in {"http", "https"} or not after.hostname
                or after.hostname.removeprefix("www.") != before.hostname.removeprefix("www.")):
            raise URLError("다른 호스트로 이동하는 관람 링크")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class NoticeHeadings(HTMLParser):
    def __init__(self):
        super().__init__()
        self.active = []
        self.matches = set()

    def handle_starttag(self, tag, attrs):
        if tag in HEADINGS:
            self.active.append((tag, []))

    def handle_data(self, data):
        for _, parts in self.active:
            parts.append(data)

    def handle_endtag(self, tag):
        for index in reversed(range(len(self.active))):
            name, parts = self.active[index]
            if name == tag:
                del self.active[index:]
                self.matches.update(NOTICE.findall(" ".join("".join(parts).split())))
                break


def read_notices(url):
    req = Request(url, headers={"User-Agent": "Byeolnight-Observatory/1.0 (+https://byeolnight.com)"})
    with build_opener(OfficialRedirects()).open(req, timeout=12) as response:
        if response.headers.get_content_type() not in {"text/html", "application/xhtml+xml"}:
            raise ValueError("HTML 관람 안내를 확인할 수 없음")
        raw = response.read(MAX_BYTES + 1)
        if len(raw) > MAX_BYTES or not raw.strip():
            raise ValueError("관람 안내 응답 크기 확인 필요")
        charset = response.headers.get_content_charset()
        if not charset:
            meta = re.search(br"""charset\s*=\s*["']?\s*([\w-]+)""", raw[:8192], re.I)
            charset = meta.group(1).decode("ascii") if meta else "utf-8"
        if charset.lower() in {"euc-kr", "ks_c_5601-1987"}:
            charset = "cp949"
        parser = NoticeHeadings()
        parser.feed(raw.decode(codecs.lookup(charset).name, errors="replace"))
        parser.close()
        return sorted(parser.matches)


def inspect_entry(entry, today):
    name, url = entry["name"], entry["visitUrl"]
    notes = []
    try:
        matches = read_notices(url)
        if matches:
            notes.append("관람 안내에 재검토할 문구가 있음 (" + ", ".join(matches) + ")")
    except HTTPError as exc:
        notes.append(f"공식 관람 링크 HTTP {exc.code}")
    except (OSError, HTTPException, ValueError, LookupError) as exc:
        notes.append(f"공식 관람 안내를 읽을 수 없음 ({type(exc).__name__})")
    age = (today - date.fromisoformat(entry["verifiedAt"])).days
    if age >= 180:
        notes.append(f"사람이 관람 정보를 확인한 지 {age}일 경과")
    return f"- {name} — {' / '.join(notes)} · <{url}>" if notes else None


def validate_catalog(catalog, today):
    if not isinstance(catalog, list) or not catalog:
        raise ValueError("공개 시설 목록이 비어 있거나 형식이 다릅니다")
    seen = set()
    for entry in catalog:
        identity = entry["id"]
        if not re.fullmatch(r"[a-z0-9-]+", identity) or identity in seen:
            raise ValueError(f"공개 시설 식별자 확인 필요: {identity}")
        if not all(entry.get(k, "").strip() for k in ("name", "region", "address")):
            raise ValueError(f"{identity}: 시설명, 지역 또는 주소 누락")
        if not (32 <= entry["latitude"] <= 39.5 and 124 <= entry["longitude"] <= 132.1):
            raise ValueError(f"{identity}: 국내 시설 위경도 확인 필요")
        for field in ("visitUrl", "coordinateSourceUrl"):
            url = urlsplit(entry[field])
            if url.scheme not in {"http", "https"} or not url.hostname or url.username:
                raise ValueError(f"{identity}: {field} 출처 확인 필요")
        if date.fromisoformat(entry["verifiedAt"]) > today:
            raise ValueError(f"{identity}: 미래 확인일")
        seen.add(identity)


def check_catalog(path):
    catalog = json.loads(Path(path).read_text(encoding="utf-8"))
    today = datetime.now(timezone(timedelta(hours=9))).date()
    validate_catalog(catalog, today)
    with ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(lambda entry: inspect_entry(entry, today), catalog))
    findings = [result for result in results if result is not None]
    return [f"공개 시설 {len(catalog)}곳 · 관람 링크 또는 확인일 재검토 {len(findings)}곳", *findings]
