"""Fail closed on missing, corrupted, misbound or prematurely approved graphics."""
import copy
import runpy
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
M = runpy.run_path(str(ROOT / "scripts/regulatory/verify-step4a-pinned-graphics.py"))


class PinnedGraphicsTests(unittest.TestCase):
    def setUp(self):
        self.manifest = M["verify"](ROOT)

    def test_scope_and_hold(self):
        self.assertEqual(self.manifest["summary"]["datedPageLinkedPngsVerified"], 9)
        self.assertEqual(self.manifest["summary"]["coverageEligible"], 0)
        self.assertEqual(self.manifest["graphics"][-1]["observedDiagnosticCodes"], ["6100"])

    def test_missing_or_duplicate_reference(self):
        for rows in [self.manifest["graphics"][:-1],
                     self.manifest["graphics"][:-1] + [self.manifest["graphics"][0]]]:
            changed = copy.deepcopy(self.manifest)
            changed["graphics"] = rows
            with self.assertRaisesRegex(ValueError, "membership"):
                M["verify"](ROOT, manifest=changed)

    def test_wrong_edition_or_publisher(self):
        for key, value in [("edition", "2025-07-01"), ("assetUrl", "https://example.org/graphic.png")]:
            changed = copy.deepcopy(self.manifest)
            changed["graphics"][0][key] = value
            with self.assertRaises(ValueError):
                M["verify"](ROOT, manifest=changed)

    def test_missing_and_corrupt_bytes(self):
        target = Path(self.manifest["graphics"][0]["path"])
        def missing(p):
            if p == target:
                raise FileNotFoundError(p)
            return (ROOT / p).read_bytes()
        def corrupt(p):
            return b"HTML access-request page" if p == target else (ROOT / p).read_bytes()
        with self.assertRaises(FileNotFoundError):
            M["verify"](ROOT, read_bytes=missing)
        with self.assertRaisesRegex(ValueError, "byte integrity"):
            M["verify"](ROOT, read_bytes=corrupt)

    def test_no_approval_or_coverage_from_acquisition(self):
        for key, value in [("coverageEligible", True), ("runtimeEligible", True),
                           ("regulatoryApproval", "APPROVED"), ("reviewDecision", "APPROVED")]:
            changed = copy.deepcopy(self.manifest)
            changed["graphics"][0][key] = value
            with self.assertRaisesRegex(ValueError, "cannot be covered"):
                M["verify"](ROOT, manifest=changed)

    def test_table_blank_cells_and_approval(self):
        changed = copy.deepcopy(self.manifest)
        changed["hearingVisualCrosscheck"]["VII"][0][1] = 0
        with self.assertRaisesRegex(ValueError, "blank-cell"):
            M["verify"](ROOT, manifest=changed)
        changed = copy.deepcopy(self.manifest)
        changed["hearingVisualCrosscheck"]["reviewDecision"] = "APPROVED"
        with self.assertRaisesRegex(ValueError, "approved hearing"):
            M["verify"](ROOT, manifest=changed)

    def test_png_format_validation(self):
        with self.assertRaisesRegex(ValueError, "not a PNG"):
            M["png_dimensions"](b"<html>not a graphic</html>")
        raw = (ROOT / self.manifest["graphics"][0]["path"]).read_bytes()
        with self.assertRaisesRegex(ValueError, "CRC"):
            M["png_dimensions"](raw[:29] + bytes([raw[29] ^ 1]) + raw[30:])


if __name__ == "__main__":
    unittest.main()
