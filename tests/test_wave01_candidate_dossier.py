import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts/automation"))

import wave01_candidate_dossier as dossier_mod
import wave01_evidence_triage as triage_mod


class Wave01CandidateDossierTests(unittest.TestCase):
    def test_dossier_is_deterministic_grounded_and_fail_closed(self):
        doc_a = dossier_mod.build_dossier()
        doc_b = dossier_mod.build_dossier()
        self.assertEqual(doc_a, doc_b)
        self.assertEqual(doc_a["waveId"], "WAVE-01")
        self.assertEqual(doc_a["clinicalApproval"], "NOT_GRANTED")
        self.assertEqual(doc_a["terminologyApproval"], "NOT_GRANTED")
        self.assertEqual(doc_a["regulatoryApproval"], "NOT_GRANTED")
        self.assertEqual(doc_a["automatedMedicalApprovals"], 0)
        self.assertEqual(doc_a["publicationChanges"], 0)
        self.assertFalse(doc_a["runtimeEligible"])
        self.assertEqual(doc_a["abstractBodiesStored"], 0)
        self.assertTrue(doc_a["medgemmaQuarantined"])
        self.assertTrue(doc_a["dataTreeUntouched"])
        self.assertTrue(doc_a["sealedStep7Untouched"])

        self.assertEqual(doc_a["summary"]["wave01Conditions"], 7)
        self.assertEqual(doc_a["summary"]["casesTriaged"], 19)
        self.assertGreaterEqual(doc_a["summary"]["uniquePrioritizedPmcids"], 10)
        self.assertGreaterEqual(doc_a["summary"]["reverseDirectionExclusionEntries"], 3)

        by_pair = {(r["sourceId"], r["targetId"]): r for r in doc_a["cases"]}

        insomnia_ex = {r["pmid"]: r["exclusionReason"] for r in by_pair[("tmj-disorder", "insomnia")]["excludedRecords"]}
        self.assertEqual(insomnia_ex.get("33211331"), "REVERSE_DIRECTION_ONLY")
        self.assertEqual(by_pair[("tmj-disorder", "insomnia")]["prioritizedReading"], [])

        tth_ex = {r["pmid"]: r["exclusionReason"] for r in by_pair[("tmj-disorder", "tension-type-headache")]["excludedRecords"]}
        self.assertEqual(tth_ex.get("27984525"), "REVERSE_DIRECTION_ONLY")

        self.assertEqual(
            by_pair[("acquired-syndactyly", "contractures")]["triageDisposition"],
            "REAFFIRM_DEFER_SCOPE_DISPOSITION",
        )
        self.assertEqual(
            by_pair[("proctalgia-fugax", "insomnia")]["triageDisposition"],
            "REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE",
        )
        self.assertEqual(
            by_pair[("zenker-s-diverticulum", "dysphagia")]["triageDisposition"],
            "DEFER_SCOPE_DISPOSITION_CANDIDATE",
        )
        for target in ("gerd", "malnutrition-residuals", "peptic-ulcer-disease"):
            self.assertEqual(
                by_pair[("superior-mesenteric-artery-syndrome", target)]["triageDisposition"],
                "DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE",
            )

        for row in doc_a["cases"]:
            self.assertEqual(row["directionalityClassification"], "NOT_ASSESSED")
            self.assertEqual(row["medicalClaimVerification"], "NOT_ASSESSED")
            self.assertEqual(row["individualVaNexusAssessment"], "NOT_ASSESSED")
            self.assertEqual(row["publicationAuthorization"], "NOT_GRANTED")
            self.assertEqual(row["humanReviewerDecision"], "PENDING")
            self.assertFalse(row["medgemmaUsed"])
            for rec in row["prioritizedReading"] + row["excludedRecords"]:
                self.assertFalse(rec["fullTextReviewed"])
                self.assertFalse(rec["abstractRetainedInArtifact"])

    def test_committed_dossier_and_plan_checks_pass_byte_for_byte(self):
        plan = triage_mod.check_offline_plan()
        dossier = dossier_mod.check_dossier()
        self.assertEqual(dossier["planSha256"], plan["planSha256"])

    def test_rejects_writes_inside_data_tree(self):
        dossier = dossier_mod.build_dossier()
        with self.assertRaises(ValueError):
            dossier_mod.write_dossier(dossier, out_dir=ROOT / "data/research/wave01-primary-source-triage")

    def test_rejects_tampered_approval_or_overlapping_pmids(self):
        raw = json.loads(dossier_mod.DECISIONS_FIXTURE.read_text(encoding="utf8"))

        with tempfile.TemporaryDirectory() as tmp:
            bad_approval = copy.deepcopy(raw)
            bad_approval["clinicalApproval"] = "GRANTED"
            p1 = Path(tmp) / "bad_approval.json"
            p1.write_text(json.dumps(bad_approval), encoding="utf8")
            with self.assertRaises(ValueError):
                dossier_mod.load_dossier_inputs(decisions_path=p1)

            overlap = copy.deepcopy(raw)
            overlap["cases"][1]["excludedRecords"].append(
                {
                    "pmid": overlap["cases"][1]["prioritizedReading"][0]["pmid"],
                    "pmcid": overlap["cases"][1]["prioritizedReading"][0]["pmcid"],
                    "exclusionReason": "OFF_TARGET_NOISE",
                    "note": "Intentional duplicate PMID collision test.",
                }
            )
            p2 = Path(tmp) / "overlap.json"
            p2.write_text(json.dumps(overlap), encoding="utf8")
            with self.assertRaises(ValueError):
                dossier_mod.load_dossier_inputs(decisions_path=p2)

    def test_reconcile_with_synthetic_live_retrieval_and_reject_invented_pmid(self):
        plan = triage_mod.build_offline_plan()
        dossier = dossier_mod.build_dossier()

        cases = []
        unique_pmids = set()
        unique_pmcids = set()
        plan_by_pair = {(c["sourceId"], c["targetId"]): c for c in plan["cases"]}
        for row in dossier["cases"]:
            pair = (row["sourceId"], row["targetId"])
            pcase = plan_by_pair[pair]
            cands = []
            for rec in row["prioritizedReading"] + row["excludedRecords"]:
                unique_pmids.add(rec["pmid"])
                if rec["pmcid"]:
                    unique_pmcids.add(rec["pmcid"])
                cands.append(
                    {
                        "pmid": rec["pmid"],
                        "pmcid": rec["pmcid"],
                        "doi": None,
                        "title": "Synthetic reconciled record",
                        "journal": "Synthetic Journal",
                        "pubDate": "2026",
                        "pubTypes": ["Journal Article"],
                        "pubmedUrl": f"https://pubmed.ncbi.nlm.nih.gov/{rec['pmid']}/",
                        "pmcUrl": f"https://pmc.ncbi.nlm.nih.gov/articles/{rec['pmcid']}/" if rec["pmcid"] else None,
                        "fullTextReviewed": False,
                        "abstractRetainedInArtifact": False,
                    }
                )
            case_out = {
                "sourceId": pcase["sourceId"],
                "targetId": pcase["targetId"],
                "queryMode": pcase["queryMode"],
                "candidatePathwayClass": pcase["candidatePathwayClass"],
                "constitutiveProximityRisk": pcase["constitutiveProximityRisk"],
                "query": pcase["query"],
                "directionalityCheck": pcase["directionalityCheck"],
                "totalPubmedHits": len(cands),
                "retainedCandidateCount": len(cands),
                "candidates": cands,
                "directionalityClassification": "NOT_ASSESSED",
                "medicalClaimVerification": "NOT_ASSESSED",
                "individualVaNexusAssessment": "NOT_ASSESSED",
                "publicationAuthorization": "NOT_GRANTED",
                "humanReviewerDecision": "PENDING",
                "medgemmaUsed": False,
            }
            case_out["rowSha256"] = triage_mod.sha(case_out)
            cases.append(case_out)

        live_doc = {
            "schemaVersion": 1,
            "artifact": "wave01-pubmed-pmc-retrieval",
            "waveId": "WAVE-01",
            "scope": triage_mod.RETRIEVAL_SCOPE,
            "retrievedAtUtc": dossier["sourceRetrievalUtc"],
            "planSha256": plan["planSha256"],
            "inputHashes": plan["inputHashes"],
            "clinicalApproval": "NOT_GRANTED",
            "terminologyApproval": "NOT_GRANTED",
            "regulatoryApproval": "NOT_GRANTED",
            "automatedMedicalApprovals": 0,
            "publicationChanges": 0,
            "runtimeEligible": False,
            "abstractBodiesStored": 0,
            "medgemmaQuarantined": True,
            "summary": {
                "casesSearched": len(cases),
                "casesWithCandidates": sum(1 for c in cases if c["retainedCandidateCount"] > 0),
                "uniquePmidsRetained": len(unique_pmids),
                "uniquePmcidsAvailable": len(unique_pmcids),
            },
            "cases": cases,
        }
        live_doc["runSha256"] = triage_mod.sha(live_doc)

        dossier_clone = copy.deepcopy(dossier)
        dossier_clone["sourceRetrievalRunSha256"] = live_doc["runSha256"]

        with tempfile.TemporaryDirectory() as tmp:
            live_path = Path(tmp) / "live.json"
            live_path.write_text(json.dumps(live_doc), encoding="utf8")
            res = dossier_mod.reconcile_with_live_retrieval(live_path, dossier=dossier_clone)
            self.assertEqual(res["status"], "RECONCILED_WITH_LIVE_RETRIEVAL")
            self.assertGreater(res["checkedCitationEntries"], 40)

            dossier_bad = copy.deepcopy(dossier_clone)
            dossier_bad["cases"][1]["prioritizedReading"][0]["pmid"] = "99999999"
            with self.assertRaises(ValueError):
                dossier_mod.reconcile_with_live_retrieval(live_path, dossier=dossier_bad)


if __name__ == "__main__":
    unittest.main()
