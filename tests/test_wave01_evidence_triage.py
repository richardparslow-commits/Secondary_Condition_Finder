import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts/automation"))

import wave01_evidence_triage as mod


class Wave01EvidenceTriageTests(unittest.TestCase):
    def test_offline_plan_is_grounded_deterministic_and_fail_closed(self):
        plan_a = mod.build_offline_plan()
        plan_b = mod.build_offline_plan()
        self.assertEqual(plan_a, plan_b)
        self.assertEqual(plan_a["waveId"], "WAVE-01")
        self.assertEqual(plan_a["counts"]["wave01Conditions"], 7)
        self.assertEqual(plan_a["counts"]["outboundDiscoveryConditions"], 5)
        self.assertEqual(plan_a["counts"]["reopeningCheckConditions"], 2)
        self.assertEqual(plan_a["counts"]["plannedSearchCases"], 19)
        self.assertEqual(plan_a["clinicalApproval"], "NOT_GRANTED")
        self.assertEqual(plan_a["automatedMedicalApprovals"], 0)
        self.assertFalse(plan_a["runtimeEligible"])
        self.assertTrue(plan_a["medgemmaQuarantined"])
        self.assertEqual(plan_a["abstractBodiesStored"], 0)
        for row in plan_a["cases"]:
            self.assertEqual(row["directionalityClassification"], "NOT_ASSESSED")
            self.assertEqual(row["publicationAuthorization"], "NOT_GRANTED")
            self.assertEqual(row["humanReviewerDecision"], "PENDING")
            self.assertFalse(row["medgemmaUsed"])

    def test_committed_staging_artifacts_match_byte_for_byte(self):
        plan = mod.check_offline_plan()
        self.assertEqual(plan["counts"]["wave01Conditions"], 7)

    def test_refuses_writes_inside_sealed_step7_or_kb(self):
        with self.assertRaises(ValueError):
            mod.assert_safe_output_path(ROOT / "data/research/step7-no-suggestion-cohort/extra.json")
        with self.assertRaises(ValueError):
            mod.assert_safe_output_path(ROOT / "data/knowledge-base/sarcopenia.json")
        with self.assertRaises(ValueError):
            mod.assert_safe_output_path(ROOT / "data/conditions/musculoskeletal.json")
        with self.assertRaises(ValueError):
            mod.assert_safe_output_path(ROOT / "data/research/wave01-primary-source-triage/plan.json")

    def test_egress_allowlist_blocks_non_official_hosts_and_paths(self):
        with self.assertRaises(ValueError):
            mod._open_official_url("https://example.com/entrez/eutils/esearch.fcgi", 1024)
        with self.assertRaises(ValueError):
            mod._open_official_url("http://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi", 1024)
        with self.assertRaises(ValueError):
            mod._open_official_url("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi", 1024)

    def test_parse_esearch_and_esummary_and_validate_synthetic_live_run(self):
        fake_xml = (
            b'<?xml version="1.0" encoding="UTF-8"?>'
            b"<eSearchResult><Count>2</Count><IdList>"
            b"<Id>23184844</Id><Id>38123456</Id>"
            b"</IdList></eSearchResult>"
        )
        total, pmids = mod.parse_esearch_xml(fake_xml, exclude_pmids=["23184844"])
        self.assertEqual(total, 2)
        self.assertEqual(pmids, ["38123456"])

        fake_summary = json.dumps(
            {
                "result": {
                    "38123456": {
                        "title": "Cohort study of secondary outcomes.",
                        "fulljournalname": "Journal of Clinical Research",
                        "pubdate": "2025 Jan",
                        "pubtype": ["Journal Article", "Meta-Analysis"],
                        "articleids": [
                            {"idtype": "pubmed", "value": "38123456"},
                            {"idtype": "pmc", "value": "PMC10987654"},
                            {"idtype": "doi", "value": "10.1000/test.1"},
                        ],
                    }
                }
            }
        ).encode("utf8")

        def fake_fetch(url, _max_bytes):
            if "esearch.fcgi" in url:
                return fake_xml
            if "esummary.fcgi" in url:
                return fake_summary
            raise AssertionError(f"Unexpected URL: {url}")

        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp) / "wave01-live"
            doc = mod.run_live_retrieval(out_dir=out_dir, fetch_fn=fake_fetch, sleep_seconds=0)
            self.assertEqual(doc["summary"]["casesSearched"], 19)
            self.assertEqual(doc["summary"]["uniquePmcidsAvailable"], 1)
            artifact_path = out_dir / "wave01-pubmed-retrieval.json"
            validated = mod.validate_retrieval_artifact(artifact_path)
            self.assertEqual(validated["runSha256"], doc["runSha256"])

            # Tamper check: flipping clinicalApproval must fail closed
            tampered = json.loads(artifact_path.read_text(encoding="utf8"))
            tampered["clinicalApproval"] = "GRANTED"
            artifact_path.write_text(json.dumps(tampered), encoding="utf8")
            with self.assertRaises(ValueError):
                mod.validate_retrieval_artifact(artifact_path)


if __name__ == "__main__":
    unittest.main()
