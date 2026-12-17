"""Historical evidence must not be promoted into current-edition coverage."""
import copy
import json
from pathlib import Path
import runpy
import unittest

ROOT = Path(__file__).resolve().parents[1]
MODULE = runpy.run_path(str(ROOT / "scripts/regulatory/verify-step4a-graphic-evidence.py"))
VERIFY = MODULE["verify"]
MANIFEST = json.loads((ROOT / MODULE["EVIDENCE"]).read_bytes())


class GraphicEvidenceTests(unittest.TestCase):
    def test_historical_source_and_scope(self):
        self.assertEqual(VERIFY(ROOT)["summary"]["historicalGraphicMatches"], 9)

    def test_modified_pdf_rejected(self):
        raw = (ROOT / MODULE["SOURCE"]).read_bytes()
        with self.assertRaisesRegex(ValueError, "PDF byte integrity"):
            VERIFY(ROOT, pdf=raw + b"x")

    def test_missing_graphic_rejected(self):
        manifest = copy.deepcopy(MANIFEST)
        manifest["graphics"].pop()
        with self.assertRaisesRegex(ValueError, "membership"):
            VERIFY(ROOT, manifest=manifest)

    def test_false_current_coverage_rejected(self):
        manifest = copy.deepcopy(MANIFEST)
        manifest["summary"]["exactPinnedEditionGraphicBytesVerified"] = 9
        with self.assertRaisesRegex(ValueError, "cannot close coverage"):
            VERIFY(ROOT, manifest=manifest)

    def test_false_approval_rejected(self):
        manifest = copy.deepcopy(MANIFEST)
        manifest["graphics"][0]["qualifiedReviewDecision"] = "APPROVED"
        with self.assertRaisesRegex(ValueError, "unapproved current-edition"):
            VERIFY(ROOT, manifest=manifest)

    def test_erased_hearing_observation_rejected(self):
        manifest = copy.deepcopy(MANIFEST)
        manifest["graphics"][-1]["visuallyObservedDiagnosticCodes"] = []
        with self.assertRaisesRegex(ValueError, "diagnostic-code observation"):
            VERIFY(ROOT, manifest=manifest)


if __name__ == "__main__":
    unittest.main()
