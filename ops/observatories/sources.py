"""공식 목록에 실린 시설 후보를 수집한다. 방문 가능 여부는 여기서 판정하지 않는다."""

import re
from html.parser import HTMLParser
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree as ET


SOURCES = {
    "kasi": "한국천문연구원",
    "kasma": "한국천문우주과학관협회",
    "science": "전국과학관길라잡이 (천문/지질)",
}
URLS = {
    "kasi": "https://astro.kasi.re.kr/learning/pageView/6388",
    "kasma": "https://kasma.kr/bbs/board.php?bo_table=brd5_2",
    "science": "https://smart.science.go.kr/scienceMuseum/subject/list.action?code=1&museum_med_cd=470",
}
AGENT = "Byeolnight-Observatory-Monitor/1.0 (+https://github.com/Iusto/byeolnight)"
MAX_BYTES = 2 * 1024 * 1024
MAX_PAGES = 50


class Document(HTMLParser):
    """외부 패키지 없이 목록의 표와 링크를 조회할 수 있도록 HTML 트리를 만든다."""

    VOID = set("area base br col embed hr img input link meta param source track wbr".split())

    def __init__(self, html):
        super().__init__(convert_charrefs=True)
        self.tree = ET.TreeBuilder()
        self.tree.start("document", {})
        self.open_tags = []
        self.feed(html)
        self.close()
        while self.open_tags:
            self.tree.end(self.open_tags.pop())
        self.tree.end("document")
        self.root = self.tree.close()

    def handle_starttag(self, tag, attrs):
        self.tree.start(tag, {key: value or "" for key, value in attrs})
        if tag in self.VOID:
            self.tree.end(tag)
        else:
            self.open_tags.append(tag)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in self.VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if tag in self.open_tags:
            while self.open_tags:
                closed = self.open_tags.pop()
                self.tree.end(closed)
                if closed == tag:
                    break

    def handle_data(self, data):
        self.tree.data(data)


def require(value, description):
    if not value:
        raise ValueError(description)


def contents(node):
    return " ".join("".join(node.itertext()).split()) if node is not None else ""


def class_nodes(root, tag, css_class):
    return [node for node in root.iter(tag) if css_class in node.get("class", "").split()]


def single(nodes, description):
    require(len(nodes) == 1, description)
    return nodes[0]


def put(records, key, name, region, address, url):
    require(key and name and key not in records, "시설명 누락 또는 동일 출처 ID 중복")
    records[key] = {"name": name, "region": region, "address": address, "url": url}


def homepage(anchor, fallback):
    url = anchor.get("href", "").strip() if anchor is not None else ""
    if url.startswith("www."):
        url = "https://" + url
    parts = urlsplit(url)
    if (parts.scheme in ("https", "http") and parts.hostname and "." in parts.hostname
            and not parts.username and not any(char.isspace() for char in url)):
        return url
    return fallback


def parse_kasi(html):
    root = Document(html).root
    headers = class_nodes(root, "strong", "location-size")
    lists = class_nodes(root, "ul", "areaList")
    require(len(headers) == len(lists) > 0, "연구원 지역 목록 구조 불일치")
    records = {}
    regions = set()
    for heading, facilities in zip(headers, lists):
        match = re.fullmatch(r"(.+?)\s*\((\d+)\)", contents(heading))
        require(match, "연구원 지역별 건수 누락")
        region = match[1].strip()
        require(region not in regions, "연구원 지역 중복")
        regions.add(region)
        items = facilities.findall("./li/a")
        require(len(items) == int(match[2]), "연구원 지역별 표시 건수 불일치")
        for item in items:
            name = contents(item)
            put(records, f"{region}/{name}", name, region, "", URLS["kasi"])
    require(regions >= {"서울", "경기도", "강원도", "충청도", "전라도", "경상도", "제주도"},
            "연구원 지역 누락")
    return records


def parse_kasma(html, page_num):
    root = Document(html).root
    table = single(class_nodes(root, "table", "tb_brd"), "협회 회원 표 누락")
    nav = single(class_nodes(root, "nav", "pg_wrap"), "협회 페이지 목록 누락")
    current = single(class_nodes(nav, "strong", "pg_current"), "협회 현재 페이지 누락")
    require(contents(current) == str(page_num), "협회 응답 페이지 불일치")
    pages = {page_num}
    for anchor in class_nodes(nav, "a", "pg_page"):
        query = parse_qs(urlsplit(anchor.get("href", "")).query)
        require(query.get("bo_table") == ["brd5_2"] and "page" in query, "협회 페이지 링크 변경")
        pages.add(int(query["page"][0]))

    records = {}
    for row in table.findall("./tbody/tr"):
        subject = single(class_nodes(row, "td", "td_subject"), "협회 기관명 열 누락").find("a")
        region = single(class_nodes(row, "td", "td_location"), "협회 지역 열 누락")
        site = single(class_nodes(row, "td", "td_homepage"), "협회 홈페이지 열 누락").find("a")
        require(subject is not None and contents(region), "협회 회원 정보 누락")
        query = parse_qs(urlsplit(subject.get("href", "")).query)
        item_id = query.get("wr_id", [""])[0]
        require(query.get("bo_table") == ["brd5_2"] and item_id.isdecimal(), "협회 회원 ID 누락")
        evidence = URLS["kasma"] + "&wr_id=" + item_id
        put(records, item_id, contents(subject), contents(region), "", homepage(site, evidence))
    require(records, "협회 빈 페이지")
    return records, max(pages)


def parse_science(html, page_num):
    root = Document(html).root
    table = single(class_nodes(root, "table", "museuml"), "과학관 목록 누락")
    total = single(class_nodes(root, "div", "data_total"), "과학관 총 건수 누락")
    nav = single(class_nodes(root, "div", "pageNavi"), "과학관 페이지 목록 누락")
    current = single(class_nodes(nav, "span", "current"), "과학관 현재 페이지 누락")
    require(contents(current) == str(page_num), "과학관 응답 페이지 불일치")
    records = {}
    for row in table.findall("./tbody/tr"):
        cells = row.findall("td")
        require(len(cells) == 6 and "천문/지질" in contents(cells[1]), "과학관 분류 또는 표 구조 변경")
        subject = cells[0].find("a")
        popup = cells[4].find("a")
        require(subject is not None and popup is not None, "과학관 시설 링크 누락")
        item = re.match(r"fnMuseumView\('(MU\d+)',\s*'([^']+)'\)", subject.get("onclick", ""))
        popup_call = popup.get("onclick", "")
        address = re.match(r"mapPopup\('(MU\d+)',\s*'([^']+)',\s*'([^']*)',", popup_call)
        require(item and address and item[1] == address[1] and item[2] == address[2],
                "과학관 상세 주소와 시설 정보 불일치")
        name = " ".join(item[2].split())
        full_address = " ".join(address[3].split())
        region = full_address.split(" ", 1)[0] if full_address else ""
        evidence = URLS["science"] + f"&pageIndex={page_num}"
        put(records, item[1], name, region, full_address, homepage(cells[2].find("a"), evidence))
        # mapPopup의 다섯째·여섯째 인수는 각각 경도·위도다.
        coordinates = re.match(
            r"\s*'[^']*',\s*'\s*(\d+(?:\.\d+)?)\s*',\s*'\s*(\d+(?:\.\d+)?)\s*'\s*\)",
            popup_call[address.end():],
        )
        if coordinates:
            longitude, latitude = map(float, coordinates.groups())
            if 32 <= latitude <= 39.5 and 124 <= longitude <= 132.1:
                records[item[1]].update(latitude=latitude, longitude=longitude)
    require(records, "과학관 빈 페이지")
    return records, int(contents(total.find("strong")).replace(",", ""))


def download(url):
    request = Request(url, headers={"User-Agent": AGENT})
    with urlopen(request, timeout=12) as response:
        require(urlsplit(response.geturl()).hostname == urlsplit(url).hostname, "출처 도메인 변경")
        data = response.read(MAX_BYTES + 1)
        require(len(data) <= MAX_BYTES, "출처 응답 크기 초과")
        return data.decode(response.headers.get_content_charset() or "utf-8-sig")


def robots_policy(url):
    parts = urlsplit(url)
    rules = RobotFileParser()
    try:
        text = download(f"{parts.scheme}://{parts.netloc}/robots.txt")
    except HTTPError as error:
        if error.code not in (404, 410):
            raise
        text = ""
    rules.parse(text.splitlines())
    return rules


def collect(source_key):
    base = URLS[source_key]
    policy = robots_policy(base)

    def fetch(url):
        require(policy.can_fetch(AGENT, url), "출처의 robots.txt에서 접근 제한")
        return download(url)

    if source_key == "kasi":
        return parse_kasi(fetch(base))
    records = {}
    page = 1
    last_page = declared_total = page_size = None
    while page <= MAX_PAGES:
        param = "page" if source_key == "kasma" else "pageIndex"
        html = fetch(base if page == 1 else f"{base}&{param}={page}")
        if source_key == "kasma":
            batch, last = parse_kasma(html, page)
        else:
            batch, total = parse_science(html, page)
            require(declared_total in (None, total) and total >= len(batch), "과학관 총 건수 변동")
            declared_total = total
            page_size = page_size or len(batch)
            last = (total + page_size - 1) // page_size
        page_size = page_size or len(batch)
        require(last_page in (None, last) and page <= last <= MAX_PAGES, "출처 페이지 범위 불일치")
        require(page == last or len(batch) == page_size, "출처 페이지 도중 항목 누락")
        require(not records.keys() & batch.keys(), "여러 페이지에 동일 ID가 있어 전체 수집 미확인")
        records.update(batch)
        last_page = last
        if page == last:
            require(declared_total is None or len(records) == declared_total, "표시 총 건수와 결과 불일치")
            return records
        page += 1
    raise ValueError("목록 최대 페이지 초과")
