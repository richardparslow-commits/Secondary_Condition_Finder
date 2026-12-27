import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts/automation"))

import wave02_evidence_triage as w2  # noqa: E402


class Wave02EvidenceTriageTests(unittest.TestCase):
    def test_offline_plan_is_grounded_deterministic_and_fail_closed(self):
        first = w2.build_offline_plan()
        second = w2.build_offline_plan()
        self.assertEqual(first, second)

        self.assertEqual(first["waveId"], "WAVE-02")
        self.assertEqual(first["clinicalApproval"], "NOT_GRANTED")
        self.assertEqual(first["terminologyApproval"], "NOT_GRANTED")
        self.assertEqual(first["regulatoryApproval"], "NOT_GRANTED")
        self.assertEqual(first["automatedMedicalApprovals"], 0)
        self.assertIs(first["runtimeEligible"], False)
        self.assertIs(first["medgemmaQuarantined"], True)
        self.assertEqual(first["abstractBodiesStored"], 0)
        self.assertIs(first["dataTreeUntouched"], True)

        self.assertEqual(first["counts"]["waveConditions"], 8)
        self.assertEqual(first["counts"]["plannedSearchCases"], 20)
        self.assertEqual(
            first["counts"]["conditionsByTriageMode"],
            {"OUTBOUND_DISCOVERY": 1, "REOPENING_CHECK": 7},
        )
        for case in first["cases"]:
            self.assertEqual(case["directionalityClass"], "NOT_ASSESSED")
            self.assertEqual(case["clinicalApproval"], "NOT_GRANTED")
            self.assertIs(case["runtimeEligible"], False)

    def test_committed_staging_artifacts_match_byte_for_byte(self):
        plan = w2.check_offline_plan()
        self.assertEqual(plan["counts"]["plannedSearchCases"], 20)

    def test_egress_allowlist_blocks_non_official_hosts_and_paths(self):
        w2.assert_official_ncbi_url(
            "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed"
        )
        w2.assert_official_ncbi_url(
            "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed"
        )
        for bad in (
            "http://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
            "https://example.com/entrez/eutils/esearch.fcgi",
            "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed",
            "https://user:pass@eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
        ):
            with self.assertRaises(ValueError):
                w2.assert_official_ncbi_url(bad)

    def test_refuses_writes_inside_sealed_data_tree(self):
        with self.assertRaises(ValueError):
            w2.assert_safe_output_path(ROOT / "data")
        with self.assertRaises(ValueError):
            w2.assert_safe_output_path(ROOT / "data/research/step7-no-suggestion-cohort")
        with self.assertRaises(ValueError):
            w2.assert_safe_output_path(ROOT / "data/knowledge-base")

    def test_parse_esearch_and_esummary_and_validate_synthetic_live_run(self):
        xml_sample = (
            b"<eSearchResult><Count>42</Count><IdList>"
            b"<Id>30407234</Id><Id>31584541</Id></IdList></eSearchResult>"
        )
        total, pmids = w2.parse_esearch_xml(xml_sample)
        self.assertEqual(total, 42)
        self.assertEqual(pmids, ["30407234", "31584541"])

        esum_sample = json.dumps(
            {
                "result": {
                    "30407234": {
                        "title": "Sample AMD Cohort Study",
                        "fulljournalname": "Ophthalmology",
                        "pubdate": "2024 Jan",
                        "pubtype": ["Journal Article", "Meta-Analysis"],
                        "authors": [{"name": "Smith J"}],
                        "articleids": [
                            {"idtype": "pmc", "value": "PMC7654321"},
                            {"idtype": "doi", "value": "10.1000/test.doi"},
                        ],
                    }
                }
            }
        ).encode("utf8")
        parsed = w2.parse_esummary_json(esum_sample, ["30407234"])
        self.assertEqual(len(parsed), 1)
        self.assertEqual(parsed[0]["pmcid"], "PMC7654321")
        self.assertEqual(parsed[0]["doi"], "10.1000/test.doi")

        plan = w2.build_offline_plan()
        cases = []
        for c in plan["cases"]:
            cases.append(
                {
                    "caseId": c["caseId"],
                    "sourceScfId": c["sourceScfId"],
                    "targetScfId": c["targetScfId"],
                    "triageMode": c["triageMode"],
                    "pubmedQuery": c["pubmedQuery"],
                    "totalPubmedHits": 1 if c["caseId"] == "W02-16" else 0,
                    "excludedPriorPmidsSkipped": [],
                    "retainedCitationCount": 1 if c["caseId"] == "W02-16" else 0,
                    "citations": parsed if c["caseId"] == "W02-16" else [],
                    "directionalityClass": "NOT_ASSESSED",
                    "clinicalApproval": "NOT_GRANTED",
                }
            )
        core = {
            "schemaVersion": 1,
            "artifact": "wave02-pubmed-metadata-retrieval",
            "waveId": "WAVE-02",
            "scope": w2.RETRIEVAL_SCOPE,
            "planSha256": plan["planSha256"],
            "retrievedAtUtc": "2026-12-26T00:00:00Z",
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
        doc = {**core, "runSha256": w2.sha(core)}

        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "wave02-pubmed-retrieval.json"
            p.write_text(json.dumps(doc), encoding="utf8")
            validated = w2.validate_retrieval_artifact(p)
            self.assertEqual(validated["summary"]["casesSearched"], 20)

            tampered = dict(doc, clinicalApproval="GRANTED")
            tampered["runSha256"] = w2.sha({k: v for k, v in tampered.items() if k != "runSha256"})
            p.write_text(json.dumps(tampered), encoding="utf8")
            with self.assertRaises(ValueError):
                w2.validate_retrieval_artifact(p)


if __name__ == "__main__":
    unittest.main()
