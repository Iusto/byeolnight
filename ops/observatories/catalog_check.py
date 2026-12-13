"""공개 지도에 수록한 공식 관람 안내에서 사람이 확인할 항목을 찾는다."""

import codecs
import ipaddress
import json
import re
import socket
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
from http.client import HTTPConnection, HTTPException, HTTPSConnection
from html.parser import HTMLParser
from pathlib import Path
from time import monotonic
from typing import NamedTuple
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPHandler, HTTPRedirectHandler, HTTPSHandler, ProxyHandler, Request, build_opener

MAX_BYTES = 2 * 1024 * 1024
MAX_TEXT = 64_000
NOTICE = re.compile(r"임시\s*휴[관무]|장기\s*휴관|폐관\s*(?:안내|공지)|운영\s*(?:잠정\s*)?중단|재개관|휴관\s*연장")
HEADINGS = {"title", "h1", "h2", "h3", "h4", "a", "strong"}
PRIMARY = {"title", "h1", "h2", "h3"}
HIDDEN = {"script", "style", "noscript", "template", "nav", "footer"}
BLOCKS = HEADINGS | {"p", "li", "td", "th", "div", "section", "article", "address", "br"}
PUBLICATION = re.compile(r"(?:작성일(?:자)?|게시일(?:자)?|등록일(?:자)?|공지일)\s*[:：]?\s*(20\d{2}[-./년]\s*\d{1,2}[-./월]\s*\d{1,2})")
DATE = re.compile(r"(20\d{2})[-./년]\s*(\d{1,2})[-./월]\s*(\d{1,2})(?!\d)")
ROAD = re.compile(r"([가-힣a-zA-Z0-9·.ㆍ-]+(?:로|길))\s+(\d+(?:-\d+)?)\b")
PERMANENT = r"(?:영구폐관|영구폐쇄|영구운영종료|운영영구종료|영구운영중단|운영영구중단)"
UNCERTAIN = re.compile(r"예정|검토|아닙|아니|않|미정|취소|철회|연기|계획|사실무근|오보|정정|루머|내년|다음[달주]|재개|임시휴관|잠정중단|단축운영|부분운영")
RESTRICTED = re.compile(
    r"(?:단체|학교|기관)(?:관람|예약|신청)?(?:만(?:가능|운영|허용|접수|신청)|전용)|"
    r"(?:개인|일반|가족)(?:관람|예약|신청){1,2}(?:은|는|이|가)?(?:불가|제한|중단)|"
    r"연구(?:자전|전|목적|용)망원경|관측(?:프로그램)?(?:잠정중단|운영중단)|체험종료|운영예정|개관예정")
LIMITED = re.compile(r"부분(?:운영|재개)|임시(?:운영|재개|휴[관무])|휴[관무]중|한시(?:적)?운영|기간한정|"
                     r"운영종료|운영중단|관측중단|행사후기|참가후기|기획행사|일회성|폐관|모의관측|가상관측")
UNAVAILABLE = re.compile(r"(?:관측|관람|행사|프로그램|망원경|개인예약)[^.。!?]{0,35}"
                         r"(?:종료되|종료했|끝났|폐지|중단|불가|하지않|되지않|할수없|하지못|이용불능|미운영)")
WEATHER_CONDITION = re.compile(r"(?:기상악화|악천후|우천)(?:로인해|로|시에는|시)?(?:천체|야간|주간|태양)?"
                              r"관측(?:이|을)?(?:불가능한|불가능할|불가할|어려울|할수없을)경우")
DISPLAY_ONLY = re.compile(r"(?:전시|영상|모형|시뮬레이션)(?:물)?(?:만|전용)|(?:모형|전시용)망원경|"
                          r"(?:천체관측|망원경)[^.。!?]{0,25}(?:전시품|모형품|영상(?:을)?상영)")
AFFIRMATIVE_CLOSURE = re.compile(
    r"(?:영구(?:폐관|폐쇄)|(?:운영(?:을)?영구(?:히)?(?:종료|중단)|영구운영(?:종료|중단)))"
    r"(?:합니다|했습니다|하였습니다|되었습니다|됐습니다|되었|했음|함[.。])")
AUDIENCE = re.compile(r"(?:개인|일반|가족)(?:\s|[·ㆍ/,()및과]|관람|방문|예약|신청|이용|참여|입장|요금|프로그램)")
SERVICE = re.compile(r"상설|상시|연중|매주|예약|매표|발권|현장\s*접수|회차|운영\s*시간")


def public_connection(address, timeout, source_address=None):
    # Connect to the same addresses that were checked, including after redirects.
    endpoints = socket.getaddrinfo(*address, type=socket.SOCK_STREAM)
    if not endpoints:
        raise URLError("공식 호스트 주소 확인 실패")
    for _, _, _, _, endpoint in endpoints:
        ip = ipaddress.ip_address(endpoint[0].split("%", 1)[0])
        if isinstance(ip, ipaddress.IPv6Address) and (
                ip.ipv4_mapped or ip.sixtofour or ip.teredo or ip.is_site_local
                or ip in ipaddress.ip_network("64:ff9b::/96")):
            raise URLError("허용되지 않는 네트워크 주소")
        if not ip.is_global or ip.is_multicast or ip.is_reserved or str(ip) == "168.63.129.16":
            raise URLError("허용되지 않는 네트워크 주소")
    last_error = None
    for family, kind, proto, _, endpoint in endpoints:
        sock = socket.socket(family, kind, proto)
        try:
            sock.settimeout(timeout)
            if source_address:
                sock.bind(source_address)
            sock.connect(endpoint)
            return sock
        except OSError as exc:
            sock.close()
            last_error = exc
    raise last_error


class PublicHTTPConnection(HTTPConnection):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._create_connection = public_connection


class PublicHTTPSConnection(HTTPSConnection):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._create_connection = public_connection


class PublicHTTPHandler(HTTPHandler):
    def http_open(self, req):
        return self.do_open(PublicHTTPConnection, req)


class PublicHTTPSHandler(HTTPSHandler):
    def https_open(self, req):
        return self.do_open(PublicHTTPSConnection, req, context=self._context)


class PageEvidence(NamedTuple):
    matches: frozenset
    body: tuple
    primary: tuple
    published: tuple
    assessable: bool


def valid_url(url, schemes):
    parts = urlsplit(url)
    return (parts.scheme in schemes and bool(parts.hostname) and parts.username is None
            and parts.password is None and not re.search(r"[\\\x00-\x20\x7f]", url)
            and (parts.port is None or 0 < parts.port <= 65535))


class OfficialRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        before, after = urlsplit(req.full_url), urlsplit(newurl)
        if (not valid_url(newurl, {"https"} if before.scheme == "https" else {"http", "https"})
                or after.hostname != before.hostname
                or (before.port or 443) != (after.port or 443)):
            raise URLError("다른 호스트로 이동하는 관람 링크")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class NoticeHeadings(HTMLParser):
    def __init__(self):
        super().__init__()
        self.active = []
        self.matches = set()
        self.primary = []
        self.body = []
        self.published = []
        self.hidden = []
        self.assessable = True

    def close(self):
        super().close()
        text = " ".join("".join(self.body).split())
        self.active.clear()
        self.hidden.clear()
        self.assessable = (len(text) <= MAX_TEXT and len(self.primary) <= 512
                           and sum(map(len, self.primary)) <= MAX_TEXT and len(self.published) <= 64)
        # Keep notice matches for review even if the complete page is too large to classify.
        self.body = [text] if self.assessable else []
        self.primary = list(dict.fromkeys(self.primary)) if self.assessable else []
        if not self.assessable:
            self.published.clear()

    def handle_starttag(self, tag, attrs):
        if tag in HIDDEN:
            self.hidden.append(tag)
        if self.hidden:
            return
        if tag in BLOCKS:
            self.body.append(" ")
        attributes = dict(attrs)
        if tag == "meta" and (attributes.get("property") or attributes.get("itemprop")) in {
                "article:published_time", "datePublished"}:
            self.published.append(attributes.get("content") or "")
        if tag == "time" and attributes.get("itemprop") == "datePublished":
            self.published.append(attributes.get("datetime") or "")
        if tag in HEADINGS:
            if len(self.active) >= 32:
                raise ValueError("관람 안내 제목 중첩 한도 초과")
            self.active.append((tag, []))

    def handle_data(self, data):
        if self.hidden:
            return
        self.body.append(data)
        for _, parts in self.active:
            parts.append(data)

    def handle_endtag(self, tag):
        if self.hidden:
            if self.hidden[-1] == tag:
                self.hidden.pop()
            return
        if tag in BLOCKS:
            self.body.append(" ")
        for index in reversed(range(len(self.active))):
            name, parts = self.active[index]
            if name == tag:
                del self.active[index:]
                heading = " ".join("".join(parts).split())
                self.matches.update(NOTICE.findall(heading))
                if tag in PRIMARY:
                    self.primary.append(heading)
                break


@lru_cache(maxsize=64)
def _fetch_page(url, time_window):
    if not valid_url(url, {"http", "https"}):
        raise ValueError("공식 관람 URL 형식 확인 필요")
    req = Request(url, headers={"User-Agent": "Byeolnight-Observatory/1.0 (+https://byeolnight.com)"})
    opener = build_opener(ProxyHandler({}), PublicHTTPHandler(), PublicHTTPSHandler(), OfficialRedirects())
    with opener.open(req, timeout=12) as response:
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
        return PageEvidence(frozenset(parser.matches), tuple(parser.body), tuple(parser.primary),
                            tuple(parser.published), parser.assessable)


def fetch_page(url):
    # Both checks inspect one response in a run, without keeping stale HTML across runs.
    return _fetch_page(url, int(monotonic() // 300))


def read_notices(url):
    return sorted(fetch_page(url).matches)


def official_status(url, name, address):
    """Classify a caller-approved operator page; positive evidence is required for either change."""
    try:
        if not valid_url(url, {"https"}) or not name or not address:
            return "unknown"
        page = fetch_page(url)
        if not page.assessable:
            return "unknown"
        body = " ".join("".join(page.body).split())
        compact = re.sub(r"\s+", "", body)
        clean_name = re.sub(r"\s+", "", name)
        if not clean_name or clean_name in {"천문대", "과학관", "관측소"}:
            return "unknown"
        facility = re.escape(clean_name)
        named_heading = re.compile(r"(?<![가-힣A-Za-z0-9])" + r"\s*".join(
            re.escape(ch) for ch in name if not ch.isspace()) + r"(?![가-힣A-Za-z0-9])")
        roads = ROAD.findall(address)
        if not roads or not any(re.search(r"(?<![가-힣A-Za-z0-9·ㆍ])" + re.escape(road)
                                + r"\s*" + re.escape(number) + r"(?![\d-])", body)
                                for road, number in roads):
            return "unknown"
        headings = [re.sub(r"\s+", "", s) for s in page.primary]
        if not any(named_heading.search(s) for s in page.primary):
            return "unknown"
        closure = re.compile(facility + r"(?:의)?(?:시설)?" + PERMANENT + r"(?:안내|공지|알림)?")
        segments = [s for h in headings for s in re.split(r"[>|│]", h)]
        dates = set()
        for text in (*page.published, *PUBLICATION.findall(body)):
            if match := DATE.search(text):
                dates.add(date(*(int(v) for v in match.groups())))
        today = datetime.now(timezone(timedelta(hours=9))).date()
        if any(closure.fullmatch(s) for s in segments):
            # A future effective date can appear in the text even when the publication date is recent.
            future_date = any(date(*(int(v) for v in m.groups())) > today for m in DATE.finditer(body))
            if (len(dates) == 1 and 0 <= (today - dates.pop()).days <= 90
                    and AFFIRMATIVE_CLOSURE.search(compact) and not future_date
                    and not UNCERTAIN.search(compact)):
                return "closed"
            return "unknown"
        if (page.matches or LIMITED.search(compact) or RESTRICTED.search(compact)
                or UNAVAILABLE.search(WEATHER_CONDITION.sub(".", compact)) or DISPLAY_ONLY.search(compact)
                or dates and any(
                    not 0 <= (today - published).days <= 90 for published in dates)):
            return "unknown"
        for match in re.finditer("망원경", body):
            passage = body[max(0, match.start() - 240):match.end() + 240]
            if DATE.search(passage) or re.search(r"\d+\s*월\s*\d+\s*일\s*(?:까지|부터)", passage):
                continue  # A dated event needs a person to confirm its continuing schedule.
            if (re.search(r"(?:천체|야간|태양|행성|별자리|달)\s*(?:를|을)?\s*관측", passage)
                    and AUDIENCE.search(passage) and SERVICE.search(passage)):
                return "open"
    except (OSError, HTTPException, ValueError, LookupError, TypeError):
        pass
    return "unknown"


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
        last_check = "관람 정보를 자동 확인한 지" if entry.get("autoVerified") is True else "사람이 관람 정보를 확인한 지"
        notes.append(f"{last_check} {age}일 경과")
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
    catalog = path if isinstance(path, list) else json.loads(Path(path).read_text(encoding="utf-8"))
    today = datetime.now(timezone(timedelta(hours=9))).date()
    validate_catalog(catalog, today)
    with ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(lambda entry: inspect_entry(entry, today), catalog))
    findings = [result for result in results if result is not None]
    return [f"공개 시설 {len(catalog)}곳 · 관람 링크 또는 확인일 재검토 {len(findings)}곳", *findings]
