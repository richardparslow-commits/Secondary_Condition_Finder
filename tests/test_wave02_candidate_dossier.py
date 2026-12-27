import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts/automation"))

import wave02_candidate_dossier as dossier_mod  # noqa: E402
import wave02_evidence_triage as w2  # noqa: E402


class Wave02CandidateDossierTests(unittest.TestCase):
    def test_dossier_is_deterministic_grounded_and_fail_closed(self):
        first = dossier_mod.build_dossier()
        second = dossier_mod.build_dossier()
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

        s = first["summary"]
        self.assertEqual(s["waveConditions"], 8)
        self.assertEqual(s["casesTriaged"], 20)
        self.assertEqual(s["totalRetrievedCitationSlots"], 117)
        self.assertEqual(s["uniquePrioritizedPmids"], 19)
        self.assertEqual(s["uniqueExcludedPmids"], 93)
        self.assertEqual(s["uniqueTriagedPmidsTotal"], 112)

        by_case = {c["caseId"]: c for c in first["cases"]}
        w01_excl = {c["pmid"]: c["exclusionReason"] for c in by_case["W02-01"]["excludedCitations"]}
        self.assertIn("RETRACTED_PUBLICATION", w01_excl["32441370"])
        w19_excl = {c["pmid"]: c["exclusionReason"] for c in by_case["W02-19"]["excludedCitations"]}
        self.assertIn("REVERSE_DIRECTION", w19_excl["38175625"])

    def test_committed_dossier_and_plan_checks_pass_byte_for_byte(self):
        doc = dossier_mod.check_dossier()
        self.assertEqual(doc["summary"]["casesTriaged"], 20)

    def test_rejects_writes_inside_data_tree(self):
        with self.assertRaises(ValueError):
            dossier_mod.write_dossier(dossier_mod.build_dossier(), out_dir=ROOT / "data/research")

    def test_rejects_tampered_approval_or_overlapping_pmids(self):
        raw = json.loads(dossier_mod.DECISIONS_FIXTURE.read_text(encoding="utf8"))
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "decisions.json"

            tampered_approval = copy.deepcopy(raw)
            tampered_approval["clinicalApproval"] = "GRANTED"
            p.write_text(json.dumps(tampered_approval), encoding="utf8")
            with self.assertRaises(ValueError):
                dossier_mod.build_dossier(decisions_path=p)

            overlapping = copy.deepcopy(raw)
            w18 = next(c for c in overlapping["cases"] if c["caseId"] == "W02-18")
            dup = dict(w18["prioritizedCitations"][0])
            dup["exclusionReason"] = "duplicate overlap test"
            del dup["triageNote"]
            w18["excludedCitations"].append(dup)
            w18["retainedCitationCount"] += 1
            p.write_text(json.dumps(overlapping), encoding="utf8")
            with self.assertRaises(ValueError):
                dossier_mod.build_dossier(decisions_path=p)

    def test_reconcile_with_synthetic_live_retrieval_and_reject_invented_pmid(self):
        doc = dossier_mod.build_dossier()
        live_cases = []
        for c in doc["cases"]:
            cits = [
                {
                    "pmid": x["pmid"],
                    "pmcid": x["pmcid"],
                    "doi": x["doi"],
                    "title": x["title"],
                    "journal": x["journal"],
                    "pubDate": x["pubDate"],
                    "pubTypes": x["pubTypes"],
                    "firstAuthors": [],
                    "pubmedUrl": x["pubmedUrl"],
                    "pmcUrl": x["pmcUrl"],
                }
                for x in (c["prioritizedCitations"] + c["excludedCitations"])
            ]
            live_cases.append(
                {
                    "caseId": c["caseId"],
                    "sourceScfId": c["sourceScfId"],
                    "targetScfId": c["targetScfId"],
                    "triageMode": c["triageMode"],
                    "pubmedQuery": "",
                    "totalPubmedHits": c["totalPubmedHits"],
                    "excludedPriorPmidsSkipped": [],
                    "retainedCitationCount": len(cits),
                    "citations": cits,
                    "directionalityClass": "NOT_ASSESSED",
                    "clinicalApproval": "NOT_GRANTED",
                }
            )
        core = {
            "schemaVersion": 1,
            "artifact": "wave02-pubmed-metadata-retrieval",
            "waveId": "WAVE-02",
            "scope": w2.RETRIEVAL_SCOPE,
            "planSha256": doc["sourcePlanSha256"],
            "retrievedAtUtc": doc["sourceRetrievalUtc"],
            "clinicalApproval": "NOT_GRANTED",
            "terminologyApproval": "NOT_GRANTED",
            "regulatoryApproval": "NOT_GRANTED",
            "automatedMedicalApprovals": 0,
            "runtimeEligible": False,
            "abstractBodiesStored": 0,
            "summary": {
                "casesSearched": 20,
                "casesWithAtLeastOneCitation": 18,
                "uniquePmidsRetained": 112,
                "uniquePmcidsAvailable": 41,
            },
            "cases": live_cases,
        }
        live_doc = {**core, "runSha256": w2.sha(core)}

        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "live.json"
            p.write_text(json.dumps(live_doc), encoding="utf8")
            dossier_mod.reconcile_with_live_retrieval(p, dossier=doc, require_matching_run_sha=False)

            bad_dossier = copy.deepcopy(doc)
            w16 = next(c for c in bad_dossier["cases"] if c["caseId"] == "W02-16")
            w16["prioritizedCitations"][0]["pmid"] = "99999999"
            with self.assertRaises(ValueError):
                dossier_mod.reconcile_with_live_retrieval(
                    p, dossier=bad_dossier, require_matching_run_sha=False
                )


if __name__ == "__main__":
    unittest.main()
