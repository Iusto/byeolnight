import json
import subprocess
import sys
import unittest
from pathlib import Path

from sca import normalize, regressions


def sample(scope="tooling", version="1", score="8.4", severity="", lock=None, groups=None):
    source = lock or f"app/{scope}/gradle.lockfile"
    return normalize({"results": [{
        "source": {"path": f"/inputs/{source}"},
        "packages": [{
            **({"dependency_groups": groups} if groups else {}),
            "package": {"name": "group:example", "version": version},
            "groups": [{"ids": ["GHSA-example"], "max_severity": score}],
            "vulnerabilities": [{
                "id": "GHSA-example", "database_specific": {"severity": severity},
                "details": "not included in artifacts",
            }],
        }],
    }]}, Path("/inputs"))


class AuditTest(unittest.TestCase):
    def test_existing_advisory_does_not_block_patch_updates(self):
        self.assertEqual(regressions(sample(), sample(version="2")), [])

    def test_new_runtime_exposure_blocks_even_if_already_in_tooling(self):
        new = regressions(sample(), sample(scope="runtime"))
        self.assertEqual([issue["id"] for issue in new], ["GHSA-example"])

    def test_npm_dev_to_production_blocks_but_demotion_does_not(self):
        dev = sample(lock="package-lock.json", groups=["dev", "optional"])
        prod = sample(lock="package-lock.json", groups=["optional"])
        self.assertTrue(regressions(dev, prod))
        self.assertFalse(regressions(prod, dev))
        self.assertFalse(regressions(prod, sample(lock="package-lock.json")))

    def test_pnpm_has_no_reliable_dev_group(self):
        report = sample(lock="pnpm-lock.yaml")
        self.assertNotIn("dev_only", report["pnpm-lock.yaml"][0])
        self.assertFalse(regressions(report, report))
        self.assertTrue(regressions({}, report))

    def test_high_threshold_and_missing_cvss(self):
        self.assertFalse(regressions({}, sample(score="6.9")))
        self.assertTrue(regressions({}, sample(score="7.0")))
        self.assertTrue(regressions({}, sample(score="", severity="CRITICAL")))
        self.assertNotIn("details", json.dumps(sample()))

    def test_pr_summary_treats_names_as_data(self):
        paths = b"src/a name\0byeolnight-frontend/b\n</pre>\0.github/workflows/c.yml\0"
        result = subprocess.run(
            [sys.executable, "-I", str(Path(__file__).with_name("pr_summary.py"))],
            input=paths, stdout=subprocess.PIPE, check=True,
        )
        self.assertIn(b"a name", result.stdout)
        self.assertIn(b"b\\n&lt;/pre&gt;", result.stdout)
        self.assertEqual(result.stdout.count(b"</pre>"), 3)
