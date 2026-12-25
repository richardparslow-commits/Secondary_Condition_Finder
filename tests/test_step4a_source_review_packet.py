"""Ensure source-review lead accounting cannot silently omit or approve records."""
import importlib.util
import json
from pathlib import Path
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("packet", ROOT / "scripts/regulatory/build-step4a-source-review-packet.py")
M = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(M)


class SourceReviewPacketTests(unittest.TestCase):
    def test_committed_packet_reproduces_and_retains_holds(self):
        report = M.build(ROOT)
        self.assertEqual(report.encode(), (ROOT / M.OUT).read_bytes())
        self.assertIn("GRAPHIC_SOURCE_RECONCILIATION", report)
        self.assertIn("Pending exclusion records: **45**; approved: **0**", report)
        self.assertIn("Graphic references located: **9**; exact legacy XML GIF bytes verified: **0**; historical graphic matches: **9**; qualified approvals: **0**", report)
        self.assertIn("Dated eCFR-linked Federal Register PNGs verified: **9**", report)
        self.assertIn("| 6100 | dangling_cross_reference", report)
        self.assertIn("Do not approve its proposed exclusion", report)
        self.assertIn("all 158 populated hearing table cells", report)
        self.assertIn("No runtime or coverage eligibility is granted", report)

    def test_no_unaccounted_exclusion_allowed(self):
        altered = dict(M.GROUPS)
        altered.pop("numbering")
        with patch.object(M, "GROUPS", altered), self.assertRaisesRegex(ValueError, "exclusion universe changed"):
            M.build(ROOT)

    def test_no_unattributed_approval_allowed(self):
        original = M.read

        def fake_read(root, name):
            raw = original(root, name)
            if name == "reconciliation-anomalies.json":
                obj = json.loads(raw)
                obj["exclusionRecords"][0]["approvalDecision"] = "APPROVED"
                return json.dumps(obj).encode()
            return raw

        with patch.object(M, "read", fake_read), self.assertRaisesRegex(ValueError, "unexpected exclusion decision"):
            M.build(ROOT)

    def test_duplicate_group_membership_fails(self):
        altered = dict(M.GROUPS)
        altered["duplicate"] = altered["numbering"]
        with patch.object(M, "GROUPS", altered), self.assertRaisesRegex(ValueError, "duplicate research identity"):
            M.build(ROOT)


if __name__ == "__main__":
    unittest.main()
