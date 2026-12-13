import json
import socket
import unittest
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch
from urllib.error import URLError
from urllib.request import Request

from catalog_check import (
    NoticeHeadings, OfficialRedirects, check_catalog, inspect_entry, official_status, public_connection,
    read_notices, validate_catalog,
)


class PublicCatalogTests(unittest.TestCase):
    entry = {"name": "관측시설", "visitUrl": "https://example.org/visit", "verifiedAt": "2026-12-12"}

    def test_published_catalog_has_provenance_and_korean_coordinates(self):
        root = Path(__file__).resolve().parents[2]
        path = root / "byeolnight-frontend/src/data/observatories.json"
        items = json.loads(path.read_text(encoding="utf-8"))
        validate_catalog(items, date.today())
        first = {**items[0], "latitude": items[0]["longitude"]}
        with self.assertRaises(ValueError):
            validate_catalog([first], date.today())

    def test_temporary_closure_in_heading_only(self):
        p = NoticeHeadings()
        p.feed("<p>작년의 재개관 기록</p><a>임시 <span>휴관</span> 공지</a>")
        self.assertEqual(p.matches, {"임시 휴관"})

    def test_restricted_redirect(self):
        with self.assertRaises(URLError):
            OfficialRedirects().redirect_request(Request("https://example.org/visit"), None, 302,
                                                  "", {}, "http://localhost/local")

    @patch("catalog_check.read_notices", side_effect=URLError("timeout"))
    def test_unreachable_link_is_review_only(self, _):
        note = inspect_entry(self.entry, date(2026, 12, 13))
        self.assertIn("읽을 수 없음", note)
        self.assertNotIn("폐관", note)

    @patch("catalog_check.read_notices", return_value=[])
    def test_receiving_html_does_not_reverify_old_record(self, _):
        note = inspect_entry(self.entry, date(2027, 7, 1))
        self.assertIn("사람이 관람 정보를 확인한 지", note)

    @patch("catalog_check.read_notices", return_value=[])
    def test_old_automatically_verified_entry_reports_automatic_check(self, _):
        note = inspect_entry({**self.entry, "autoVerified": True}, date(2027, 7, 1))
        self.assertIn("자동", note)
        self.assertNotIn("사람", note)

    @patch("catalog_check.read_notices", return_value=[])
    def test_check_catalog_accepts_in_memory_entries(self, read_notices):
        entry = {**self.entry, "id": "test-observatory", "region": "서울특별시",
                 "address": "서울특별시 종로구 시험로 12", "latitude": 37.57, "longitude": 126.98,
                 "coordinateSourceUrl": "https://example.org/location",
                 "verifiedAt": date.today().isoformat()}
        self.assertEqual(check_catalog([entry]), ["공개 시설 1곳 · 관람 링크 또는 확인일 재검토 0곳"])
        read_notices.assert_called_once_with(self.entry["visitUrl"])


class OfficialStatusTests(unittest.TestCase):
    url = "https://www.cheongyang.go.kr/star/notice"
    name = "칠갑산천문대"
    address = "충청남도 청양군 정산면 한티고개길 178-46"
    observing = "개인 및 가족은 일반 관람을 예약하여 망원경으로 천체관측에 참여할 수 있습니다."

    def status_for_page(self, title, body, address=None, published=None):
        page = NoticeHeadings()
        when = f"<p>게시일 {published.isoformat()}</p>" if published else ""
        location = self.address if address is None else address
        page.feed(f"<html><head><title>{title}</title></head><body>"
                  f"<h1>{title}</h1>{when}<p>{body}</p><address>{location}</address>"
                  "</body></html>")
        page.close()
        with patch("catalog_check.fetch_page", return_value=page):
            return official_status(self.url, self.name, self.address)

    def test_open_requires_identity_location_and_public_observation(self):
        self.assertEqual(self.status_for_page(f"{self.name} 관람 안내", self.observing), "open")
        cases = [
            ("다른천문대 관람 안내", self.observing, self.address),
            (f"제2{self.name} 관람 안내", self.observing, self.address),
            (f"{self.name} 관람 안내", self.observing, self.address + "0"),
            (f"{self.name} 관람 안내", self.observing, self.address.replace("178-46", "178")),
            (f"{self.name} 관람 안내", self.observing, self.address.replace("한티고개길", "동한티고개길")),
            (f"{self.name} 관람 안내", "일반 관람 예약은 가능합니다. 전시물을 둘러보세요.", self.address),
            (f"{self.name} 관람 안내", "연구진의 망원경으로 진행한 천체관측 자료입니다.", self.address),
            (f"{self.name} 관람 안내", "단체 전용 망원경 천체관측이며 개인 예약은 불가합니다.", self.address),
            (f"{self.name} 관람 안내", "개인 관람 예약은 불가능합니다. 연구용 망원경으로 천체관측합니다.", self.address),
        ]
        for title, body, address in cases:
            with self.subTest(title=title, body=body, address=address):
                self.assertEqual(self.status_for_page(title, body, address), "unknown")

    def test_reservation_text_does_not_override_observation_restrictions(self):
        cases = [
            ("개인 예약 가능합니다. 망원경 천체 관측 프로그램은 운영하지 않습니다.", "unknown"),
            ("가족 예약 가능합니다. 망원경 천체 관측 행사는 이미 종료되었습니다.", "unknown"),
            ("개인 예약 가능합니다. 현재 임시 휴관 중입니다. 망원경 천체 관측.", "unknown"),
            ("작년 망원경 천체 관측 행사는 종료되었습니다. 가족 예약은 전시관에서 받습니다.", "unknown"),
            ("개인 예약 가능합니다. 천체관측 안내에는 망원경 전시만 제공합니다.", "unknown"),
            ("일반 가족 관람 예약, 망원경으로 천체 관측하는 영상만 상영합니다.", "unknown"),
            ("개인 예약 가능합니다. 망원경 천체 관측 프로그램을 매주 운영합니다.", "open"),
        ]
        for body, expected in cases:
            with self.subTest(body=body):
                self.assertEqual(self.status_for_page(f"{self.name} 관람 안내", body), expected)

    def test_large_page_keeps_late_notices_without_classifying_or_retaining_full_body(self):
        for notice in ("", "<h2>임시 휴관 안내</h2>"):
            with self.subTest(notice=notice):
                page = NoticeHeadings()
                page.feed(f"<h1>{self.name} 관람 안내</h1><address>{self.address}</address>"
                          f"<p>{self.observing}</p>")
                for _ in range(10):
                    page.feed("<p>" + "가" * 6500 + "</p>")
                page.feed(notice)
                page.close()
                with patch("catalog_check.fetch_page", return_value=page):
                    self.assertEqual(read_notices(self.url), ["임시 휴관"] if notice else [])
                    self.assertEqual(official_status(self.url, self.name, self.address), "unknown")
                self.assertLessEqual(sum(map(len, page.body)), 64_000)

    def test_recent_direct_permanent_closure_is_closed(self):
        self.assertEqual(
            self.status_for_page(f"{self.name} 영구 폐관 안내",
                                 f"{self.name}은 영구 폐관합니다.",
                                 published=date.today() - timedelta(days=1)),
            "closed",
        )

    def test_ambiguous_notices_cannot_close_the_facility(self):
        recent = date.today() - timedelta(days=1)
        cases = [
            (f"{self.name} 임시 휴관 안내", "시설 점검으로 한 달간 쉽니다.", recent),
            (f"{self.name} 영구 폐관 사실무근", "폐관 계획이 없습니다.", recent),
            (f"{self.name} 영구 폐관 안내", "영구 폐관은 오보입니다. 정상 운영합니다.", recent),
            (f"{self.name} 영구 폐관 취소 및 재개관", "운영을 재개합니다.", recent),
            (f"{self.name} 공지사항", "옛 전시관 영구 폐관 안내", recent),
            ("인근 시설 영구 폐관 안내", f"{self.name}에서 주변 시설 소식을 전합니다.", recent),
            (f"{self.name} 영구 폐관 안내", "영구 폐관합니다.", date.today() - timedelta(days=800)),
            (f"{self.name} 영구 폐관 안내", "영구 폐관합니다.", date.today() + timedelta(days=30)),
            (f"{self.name} 영구 폐관 안내", "영구 폐관합니다.", None),
        ]
        for title, body, when in cases:
            with self.subTest(title=title, published=when):
                self.assertEqual(self.status_for_page(title, body, published=when), "unknown")

    def test_closure_with_wrong_street_number_is_unknown(self):
        result = self.status_for_page(f"{self.name} 영구 폐관 안내", "영구 폐관합니다.",
                                      address=self.address + "0", published=date.today())
        self.assertEqual(result, "unknown")

    @patch("catalog_check.fetch_page", side_effect=URLError("허용되지 않은 리다이렉트"))
    def test_fetch_or_redirect_error_is_unknown(self, _):
        self.assertEqual(official_status(self.url, self.name, self.address), "unknown")

    @patch("catalog_check.fetch_page")
    def test_plain_http_is_unknown_without_fetch(self, fetch):
        self.assertEqual(official_status(self.url.replace("https:", "http:"),
                                         self.name, self.address), "unknown")
        fetch.assert_not_called()

    def test_private_dns_answer_is_rejected_before_connecting(self):
        result = [(socket.AF_INET, socket.SOCK_STREAM, socket.IPPROTO_TCP, "", ("10.0.0.1", 443))]
        with patch("socket.getaddrinfo", return_value=result), patch("socket.socket") as sock:
            with self.assertRaises((OSError, ValueError)):
                public_connection(("office.example.org", 443), 2, None)
            sock.return_value.connect.assert_not_called()
