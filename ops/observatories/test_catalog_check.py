import json
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch
from urllib.error import URLError
from urllib.request import Request

from catalog_check import NoticeHeadings, OfficialRedirects, inspect_entry, validate_catalog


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
