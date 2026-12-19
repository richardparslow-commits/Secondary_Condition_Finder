"""Dated source comparisons remain evidence, not current graphic approvals."""
import copy
import hashlib
import json
from pathlib import Path
import runpy
import unittest

ROOT = Path(__file__).resolve().parents[1]
MODULE = runpy.run_path(str(ROOT / "scripts/regulatory/verify-step4a-amendment-evidence.py"))
VERIFY = MODULE["verify"]
BASE = ROOT / MODULE["DIR"]
MANIFEST = json.loads((BASE / "source-manifest.json").read_bytes())


class AmendmentEvidenceTests(unittest.TestCase):
    def test_comparison_remains_blocked(self):
        result = VERIFY(ROOT)
        self.assertEqual(result["changedSections"], ["4.10"])
        self.assertEqual(len(result["graphicSectionMatches"]), 5)
        self.assertEqual(result["historicalGraphicMatches"], 9)
        self.assertEqual(result["exactPinnedEditionGraphicBytesVerified"], 0)
        self.assertEqual(result["qualifiedApprovals"], 0)
        self.assertEqual(result["coverageGate"], "BLOCKED")

    def test_truncated_source_rejected(self):
        with self.assertRaisesRegex(ValueError, "source integrity"):
            VERIFY(ROOT, overrides={"ecfr-versions.json": b"{}"})

    def test_missing_source_rejected(self):
        m = copy.deepcopy(MANIFEST)
        m["sources"].pop()
        with self.assertRaisesRegex(ValueError, "membership"):
            VERIFY(ROOT, manifest=m)

    def altered_json(self, name, mutate, error):
        data = json.loads((BASE / name).read_bytes())
        mutate(data)
        raw = json.dumps(data).encode()
        m = copy.deepcopy(MANIFEST)
        for row in m["sources"]:
            if row["file"] == name:
                row.update(storedSha256=hashlib.sha256(raw).hexdigest(), sourceSha256=hashlib.sha256(raw).hexdigest(),
                           storedBytes=len(raw), sourceBytes=len(raw))
        with self.assertRaisesRegex(ValueError, error):
            VERIFY(ROOT, manifest=m, overrides={name: raw})

    def test_pagination_loss_rejected_even_with_updated_hash(self):
        self.altered_json("fr-part4.json", lambda d: d.update(total_pages=2), "incomplete Federal Register")

    def test_new_graphic_version_rejected_even_with_updated_hash(self):
        def mutate(d):
            row = next(r for r in d["content_versions"] if r["identifier"] == "4.71")
            row["issue_date"] = "2026-05-01"
        self.altered_json("ecfr-versions.json", mutate, "unexpected version event")

    def test_intervening_correction_rejected_even_with_updated_hash(self):
        def mutate(d):
            row = next(r for r in d["ecfr_corrections"] if any(x.get("hierarchy", {}).get("section") == "4.71a" for x in r["cfr_references"]))
            row["error_corrected"] = "2025-09-01"
        self.altered_json("ecfr-corrections.json", mutate, "intervening graphic section correction")


if __name__ == "__main__":
    unittest.main()
