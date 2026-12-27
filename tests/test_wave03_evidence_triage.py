import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts/automation"))

import wave03_evidence_triage as w3  # noqa: E402


class Wave03EvidenceTriageTests(unittest.TestCase):
    def test_offline_plan_is_grounded_deterministic_and_fail_closed(self):
        first = w3.build_offline_plan()
        second = w3.build_offline_plan()
        self.assertEqual(first, second)

        self.assertEqual(first["waveId"], "WAVE-03")
        self.assertEqual(first["clinicalApproval"], "NOT_GRANTED")
        self.assertEqual(first["terminologyApproval"], "NOT_GRANTED")
        self.assertEqual(first["regulatoryApproval"], "NOT_GRANTED")
        self.assertEqual(first["automatedMedicalApprovals"], 0)
        self.assertIs(first["runtimeEligible"], False)
        self.assertIs(first["medgemmaQuarantined"], True)
        self.assertEqual(first["abstractBodiesStored"], 0)
        self.assertIs(first["dataTreeUntouched"], True)

        self.assertEqual(first["counts"]["waveConditions"], 8)
        self.assertEqual(first["counts"]["plannedSearchCases"], 25)
        self.assertEqual(
            first["counts"]["conditionsByTriageMode"],
            {"OUTBOUND_DISCOVERY": 7, "REOPENING_CHECK": 1},
        )
        for case in first["cases"]:
            self.assertEqual(case["directionalityClass"], "NOT_ASSESSED")
            self.assertEqual(case["clinicalApproval"], "NOT_GRANTED")
            self.assertIs(case["runtimeEligible"], False)

    def test_committed_staging_artifacts_match_byte_for_byte(self):
        plan = w3.check_offline_plan()
        self.assertEqual(plan["counts"]["plannedSearchCases"], 25)

    def test_egress_allowlist_blocks_non_official_hosts_and_paths(self):
        w3.assert_official_ncbi_url(
            "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed"
        )
        w3.assert_official_ncbi_url(
            "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed"
        )
        for bad in (
            "http://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
            "https://example.com/entrez/eutils/esearch.fcgi",
            "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed",
            "https://user:pass@eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
        ):
            with self.assertRaises(ValueError):
                w3.assert_official_ncbi_url(bad)

    def test_refuses_writes_inside_sealed_data_tree(self):
        with self.assertRaises(ValueError):
            w3.assert_safe_output_path(ROOT / "data")
        with self.assertRaises(ValueError):
            w3.assert_safe_output_path(ROOT / "data/research/step7-no-suggestion-cohort")
        with self.assertRaises(ValueError):
            w3.assert_safe_output_path(ROOT / "data/knowledge-base")

    def test_parse_esearch_and_esummary_and_validate_synthetic_live_run(self):
        xml_sample = (
            b"<eSearchResult><Count>18</Count><IdList>"
            b"<Id>30909841</Id><Id>31654492</Id></IdList></eSearchResult>"
        )
        total, pmids = w3.parse_esearch_xml(xml_sample)
        self.assertEqual(total, 18)
        self.assertEqual(pmids, ["30909841", "31654492"])

        esum_sample = json.dumps(
            {
                "result": {
                    "30909841": {
                        "title": "Sample Vestibular Cohort Study",
                        "fulljournalname": "Neurology",
                        "pubdate": "2024 Mar",
                        "pubtype": ["Journal Article", "Meta-Analysis"],
                        "authors": [{"name": "Lee K"}],
                        "articleids": [
                            {"idtype": "pmc", "value": "PMC8765432"},
                            {"idtype": "doi", "value": "10.1000/test.w03"},
                        ],
                    }
                }
            }
        ).encode("utf8")
        parsed = w3.parse_esummary_json(esum_sample, ["30909841"])
        self.assertEqual(len(parsed), 1)
        self.assertEqual(parsed[0]["pmcid"], "PMC8765432")
        self.assertEqual(parsed[0]["doi"], "10.1000/test.w03")

        plan = w3.build_offline_plan()
        cases = []
        for c in plan["cases"]:
            cases.append(
                {
                    "caseId": c["caseId"],
                    "sourceScfId": c["sourceScfId"],
                    "targetScfId": c["targetScfId"],
                    "triageMode": c["triageMode"],
                    "pubmedQuery": c["pubmedQuery"],
                    "totalPubmedHits": 1 if c["caseId"] == "W03-01" else 0,
                    "excludedPriorPmidsSkipped": [],
                    "retainedCitationCount": 1 if c["caseId"] == "W03-01" else 0,
                    "citations": parsed if c["caseId"] == "W03-01" else [],
                    "directionalityClass": "NOT_ASSESSED",
                    "clinicalApproval": "NOT_GRANTED",
                }
            )
        core = {
            "schemaVersion": 1,
            "artifact": "wave03-pubmed-metadata-retrieval",
            "waveId": "WAVE-03",
            "scope": w3.RETRIEVAL_SCOPE,
            "planSha256": plan["planSha256"],
            "retrievedAtUtc": "2026-12-27T00:00:00Z",
            "clinicalApproval": "NOT_GRANTED",
            "terminologyApproval": "NOT_GRANTED",
            "regulatoryApproval": "NOT_GRANTED",
            "automatedMedicalApprovals": 0,
            "runtimeEligible": False,
            "abstractBodiesStored": 0,
            "summary": {
                "casesSearched": len(cases),
                "casesWithAtLeastOneCitation": 1,
                "uniquePmidsRetained": 1,
                "uniquePmcidsAvailable": 1,
            },
            "cases": cases,
        }
        doc = {**core, "runSha256": w3.sha(core)}

        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "wave03-pubmed-retrieval.json"
            p.write_text(json.dumps(doc), encoding="utf8")
            validated = w3.validate_retrieval_artifact(p)
            self.assertEqual(validated["summary"]["casesSearched"], 25)

            tampered = dict(doc, clinicalApproval="GRANTED")
            tampered["runSha256"] = w3.sha({k: v for k, v in tampered.items() if k != "runSha256"})
            p.write_text(json.dumps(tampered), encoding="utf8")
            with self.assertRaises(ValueError):
                w3.validate_retrieval_artifact(p)


if __name__ == "__main__":
    unittest.main()
