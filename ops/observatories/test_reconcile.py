import json
import tempfile
import unittest
from copy import deepcopy
from datetime import date
from pathlib import Path
from unittest.mock import patch

import audit
import reconcile
from sources import SOURCES


def facility(name, address="경기도 용인시 별빛로 123", site="https://star.example.go.kr/visit"):
    return {"name": name, "address": address, "region": "경기", "url": site,
            "latitude": 37.25, "longitude": 127.2}


class MonthlyCatalogTests(unittest.TestCase):
    today = date(2026, 12, 13)

    def setUp(self):
        self.item = facility("별빛천문대")
        self.sources = {"science": {"MU123": self.item}, "kasi": {"경기도/별빛천문대": self.item.copy()},
                        "kasma": {"34": self.item.copy()}}
        self.known = {"id": "existing", **facility("가족천문대", "경기도 용인시 달빛길 77"),
                      "region": "경기도", "latitude": 37.3, "visitUrl": "https://existing.example.org/visit",
                      "coordinateSourceUrl": "https://example.org/map", "verifiedAt": "2026-01-01"}
        del self.known["url"]
        self.managed = {"existing": {"entry": self.known, "links": {"kasma": "14"}, "seed": "manual"}}
        self.sources["kasma"]["14"] = facility(self.known["name"], self.known["address"])
        status = patch("reconcile.official_status", return_value="open")
        self.status = status.start()
        self.addCleanup(status.stop)

    def run_month(self, today=None):
        return "\n".join(reconcile.reconcile(self.managed, deepcopy(self.sources), today or self.today))

    def test_add_change_hide_restore_across_months(self):
        self.assertIn("자동 등록", self.run_month())
        record = self.managed["science-mu123"]
        self.assertTrue(record["entry"]["autoVerified"])
        self.assertEqual(record["entry"]["coordinateSourceUrl"], reconcile.SCIENCE_URL + "MU123")
        self.assertIn("등록 0곳", self.run_month())
        self.item.update(address="경기도 용인시 별빛로 125", latitude=37.251)
        self.status.return_value = "unknown"
        self.assertIn("변경 보류", self.run_month())
        self.assertEqual(record["entry"]["latitude"], 37.25)
        self.status.return_value = "open"
        self.assertIn("자동 수정", self.run_month())
        self.assertEqual(record["entry"]["latitude"], 37.251)
        self.assertEqual(record["entry"]["address"], self.item["address"])
        self.item["url"] = "https://visit.example.go.kr/astronomy"
        self.assertIn("자동 수정", self.run_month())
        self.assertEqual(record["entry"]["visitUrl"], self.item["url"])
        self.item["name"] = self.sources["kasma"]["34"]["name"] = "햇빛천문대"
        self.assertIn("자동 수정", self.run_month())
        self.assertEqual(record["entry"]["name"], "햇빛천문대")

        self.status.return_value = "closed"
        self.assertNotIn("자동 제외", self.run_month())
        missing = self.sources["kasma"].pop("34")
        self.assertIn("제외 보류", self.run_month())
        self.assertIn("제외 보류", self.run_month(date(2026, 12, 31)))
        self.assertIn("자동 제외", self.run_month(date(2027, 1, 5)))
        self.assertEqual(reconcile.public_rows(self.managed, date(2027, 1, 5)), [self.known])
        self.status.return_value = "open"
        self.assertNotIn("자동 복원", self.run_month(date(2027, 2, 5)))
        self.sources["kasma"]["34"] = missing
        self.assertIn("자동 복원", self.run_month(date(2027, 3, 5)))

    def test_no_removal_for_missing_directory_or_uncertain_evidence_or_gap(self):
        self.run_month()
        del self.sources["science"]["MU123"]
        for month, status in [(1, "unknown"), (2, "unknown"), (3, "closed"), (4, "unknown"),
                              (5, "closed"), (7, "closed")]:
            self.status.return_value = status
            self.assertNotIn("자동 제외", self.run_month(date(2027, month, 5)))

    def test_alternating_source_gaps_never_count_as_two_absences(self):
        self.run_month()
        self.status.return_value = "closed"
        first = self.sources["kasi"].pop("경기도/별빛천문대")
        self.assertIn("제외 보류", self.run_month())
        self.sources["kasi"]["경기도/별빛천문대"] = first
        del self.sources["kasma"]["34"]
        self.assertIn("제외 보류", self.run_month(date(2027, 1, 5)))
        self.assertIn("자동 제외", self.run_month(date(2027, 2, 5)))

    def test_incomplete_or_conflicting_evidence(self):
        baseline = deepcopy(self.sources)
        for change in [{"latitude": 0}, {"name": "다른천문대"}, {"region": "강원"},
                       {"address": "지번 주소"}, {"address": self.known["address"]},
                       {"latitude": self.known["latitude"], "longitude": self.known["longitude"]}]:
            self.sources = deepcopy(baseline)
            self.sources["science"]["MU123"].update(change)
            self.assertIn("등록 0곳", self.run_month())
        self.sources = baseline
        self.status.return_value = "unknown"
        self.assertIn("등록 0곳", self.run_month())
        self.status.return_value = "open"
        self.sources["science"]["MU124"] = self.sources["science"]["MU123"].copy()
        self.assertIn("등록 0곳", self.run_month())

    def test_untrusted_pages_do_not_get_requested(self):
        for url in ("https://go.kr.invalid/", "https://127.0.0.1/", "https://name@star.go.kr/",
                    "https://evil.example/#sub.go.kr", "http://sub.go.kr:8888/", "javascript:bad"):
            for group in self.sources.values():
                for row in group.values():
                    row["url"] = url
            self.assertIn("등록 0곳", self.run_month())
        self.assertTrue(all(call.args[0] == self.known["visitUrl"] for call in self.status.call_args_list))

    def test_no_automatic_large_shift_or_unconfirmed_move(self):
        self.run_month()
        self.item["address"] = "경기도 용인시 다른길 22"
        self.assertNotIn("자동 수정", self.run_month())
        self.item["latitude"] = 34.3
        self.assertNotIn("자동 수정", self.run_month())

    @patch("catalog_check.check_catalog", return_value=[])
    def test_cron_roundtrip_and_republish_without_network(self, _):
        with tempfile.TemporaryDirectory() as tmp:
            state = Path(tmp)
            seed = state / "observatories.json"
            seed.write_text(json.dumps([self.known]), encoding="utf-8")
            (state / "source-links.json").write_text('{"existing":{"kasma":"14"}}', encoding="utf-8")
            public = state / "public" / "observatories.json"

            def collect(source):
                return self.sources[source].copy()

            def run(only=False):
                return audit.run_audit(state, SOURCES, None if only else collect, seed, only)

            initial = reconcile.load_catalog(seed, {}, self.today)
            initial["existing"]["hidden"] = True
            initial["existing"]["entry"]["latitude"] = 37.299
            seed.write_text(json.dumps([{**self.known, "visitNotes": ["solar"]}]), encoding="utf-8")
            updated = reconcile.load_catalog(seed, initial, self.today)
            self.assertTrue(updated["existing"]["hidden"])
            self.assertEqual(updated["existing"]["entry"]["latitude"], 37.299)
            self.assertEqual(updated["existing"]["entry"]["visitNotes"], ["solar"])
            seed.write_text(json.dumps([self.known]), encoding="utf-8")
            run(only=True)
            self.assertEqual(json.loads(public.read_text(encoding="utf-8")), [self.known])
            report, errors = run()
            self.assertEqual(errors, 0)
            self.assertIn("자동 등록", report.read_text(encoding="utf-8"))
            before = public.read_bytes()
            rows = json.loads(before)
            self.assertEqual(len(rows), 2)
            self.assertNotIn("baseline", rows[1])
            self.assertNotIn("links", rows[1])
            self.assertEqual(list(public.parent.iterdir()), [public])
            public.unlink()
            run(only=True)
            self.assertEqual(public.read_bytes(), before)

            self.item.update(address="경기도 용인시 별빛로 125", latitude=37.251)
            self.sources["kasi"].clear()
            report, errors = run()
            self.assertEqual(errors, 1)
            self.assertIn("모든 변경 보류", report.read_text(encoding="utf-8"))
            self.assertEqual(public.read_bytes(), before)
            self.sources["kasi"]["경기도/별빛천문대"] = self.item.copy()
            self.assertEqual(run()[1], 0)
            self.assertEqual(json.loads(public.read_bytes())[1]["latitude"], 37.251)
            seed.write_text(json.dumps([{**self.known, "name": "수동 수정"}]), encoding="utf-8")
            run(only=True)
            self.assertEqual(json.loads(public.read_bytes())[0]["name"], "수동 수정")
            self.assertEqual(json.loads(public.read_bytes())[1]["latitude"], 37.251)
            before = public.read_bytes()
            with patch.object(Path, "replace", side_effect=OSError("쓰기 오류")), self.assertRaises(OSError):
                run(only=True)
            self.assertEqual(public.read_bytes(), before)
            self.assertEqual(list(public.parent.iterdir()), [public])
