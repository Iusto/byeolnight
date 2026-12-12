import json
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import audit


def facility(name, address=""):
    return {"name": name, "region": "경북", "address": address, "url": "https://example.org/guide"}


class AuditTest(unittest.TestCase):
    def setUp(self):
        temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(temp_dir.cleanup)
        self.data_dir = Path(temp_dir.name)
        self.rows = {
            "a": {key: facility(key) for key in ("별", "달", "해", "구름")},
            "b": {"same": facility("별")},
        }

    def collect(self, key):
        result = self.rows[key]
        if isinstance(result, Exception):
            raise result
        return result

    def run_report(self, catalog=None):
        return audit.run_audit(self.data_dir, {"a": "출처 A", "b": "출처 B"}, self.collect, catalog)

    def read_report(self, path):
        return path.read_text(encoding="utf-8")

    def snapshots(self, report):
        return json.loads(report.with_name("state.json").read_text(encoding="utf-8"))["sources"]

    def test_initial_inventory_updates_and_old_report(self):
        baseline, errors = self.run_report()
        self.assertEqual(errors, 0)
        self.assertEqual(self.read_report(baseline).count("초기 검토 후보"), 5)

        del self.rows["a"]["달"]
        self.rows["a"]["달빛"] = facility("달빛")
        self.rows["a"]["별"]["address"] = "새 주소"
        update, errors = self.run_report()
        self.assertEqual(errors, 0)
        text = self.read_report(update)
        self.assertIn("신규 후보 · 달빛", text)
        self.assertIn("목록에서 사라짐 · 운영 여부 확인 · 달", text)
        self.assertIn("정보 변경 · 이전 별", text)
        self.assertIn("현재 별 · 경북 · 새 주소", text)
        self.assertIn("변경 없음", text)
        self.assertEqual(self.read_report(baseline).count("초기 검토 후보"), 5)

    def test_partial_failure_preserves_baseline_until_retry(self):
        baseline, _ = self.run_report()
        self.rows["a"] = OSError("연결 실패")
        self.rows["b"]["new"] = facility("다른 시설")
        partial, errors = self.run_report()
        self.assertEqual(errors, 1)
        self.assertEqual(self.snapshots(partial)["a"], self.snapshots(baseline)["a"])
        self.assertIn("다른 시설", self.read_report(partial))
        self.assertIn("연결 실패", self.read_report(partial))

        self.rows["a"] = dict(self.snapshots(baseline)["a"]["entries"], now=facility("이번 달"))
        retried, errors = self.run_report()
        self.assertEqual(errors, 0)
        self.assertIn("신규 후보 · 이번 달", self.read_report(retried))
        self.assertNotIn("초기 검토 후보", self.read_report(retried))

    def test_first_run_failure_and_later_recovery(self):
        self.rows["b"] = ValueError("첫 요청 실패")
        partial, errors = self.run_report()
        self.assertEqual(errors, 1)
        self.assertIsNone(self.snapshots(partial)["b"])
        self.rows["b"] = {"hi": facility("첫 자료")}
        recovered, errors = self.run_report()
        self.assertEqual(errors, 0)
        self.assertIn("초기 검토 후보 · 첫 자료", self.read_report(recovered))

    def test_empty_malformed_and_suspicious_samples_do_not_replace_previous(self):
        initial, _ = self.run_report()
        for unsafe in ({}, {"별": facility("별")}, {"id": {"name": "이름", "url": "javascript:alert(1)"}}):
            with self.subTest(unsafe=unsafe):
                self.rows["a"] = unsafe
                report, errors = self.run_report()
                self.assertEqual(errors, 1)
                self.assertEqual(self.snapshots(report)["a"], self.snapshots(initial)["a"])
                self.assertNotIn("목록에서 사라짐", self.read_report(report))

    def test_corrupt_or_missing_state_stops_before_collecting(self):
        initial, _ = self.run_report()
        state_file = initial.with_name("state.json")
        for data in ('{', '{"version": 1, "sources": {}}', None):
            if data is None:
                state_file.unlink()
            else:
                state_file.write_text(data, encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "기존 기준본"):
                self.run_report()
            self.assertEqual(list(initial.parent.parent.iterdir()), [initial.parent])

    def test_lock_and_publish_failure_leave_baseline_in_place(self):
        initial, _ = self.run_report()
        with audit.exclusive_lock(self.data_dir / "audit.lock"):
            with self.assertRaisesRegex(RuntimeError, "잠금"):
                self.run_report()
        with patch.object(audit, "publish_run", side_effect=OSError("디스크 오류")):
            with self.assertRaisesRegex(OSError, "디스크"):
                self.run_report()
        self.assertEqual(list(initial.parent.parent.iterdir()), [initial.parent])

    def test_catalog_failure_is_reported_independently(self):
        check = Mock(side_effect=ValueError("해당 카탈로그를 읽을 수 없습니다"))
        catalog_module = types.SimpleNamespace(check_catalog=check)
        with patch.dict(sys.modules, {"catalog_check": catalog_module}):
            target = Path("observatories.json")
            report, errors = self.run_report(target)
            self.assertEqual(errors, 1)
            check.assert_called_once_with(target)
            self.assertIn("등록 시설 관람 안내 점검 실패", self.read_report(report))
            check.side_effect = None
            check.return_value = ["점검 완료 2곳"]
            later, errors = self.run_report(target)
            self.assertEqual(errors, 0)
            self.assertIn("점검 완료 2곳", self.read_report(later))
            self.assertIn("변경 없음", self.read_report(later))

    def test_last_runs_retained(self):
        with patch.object(audit, "RETAIN_RUNS", 2):
            first, _ = self.run_report()
            second, _ = self.run_report()
            third, _ = self.run_report()
        self.assertFalse(first.exists())
        self.assertTrue(second.exists())
        self.assertTrue(third.exists())


if __name__ == "__main__":
    unittest.main()
