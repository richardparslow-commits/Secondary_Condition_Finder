"""Read-only candidate discovery and independent source-integrity checks."""
import copy
import gzip
import importlib.util
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("step4b", ROOT / "scripts/regulatory/build-step4b-review-queue.py")
M = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(M)


class Step4BReviewPreparation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.report = M.build(ROOT)
        cls.inventory = M.load(ROOT, M.PART4 / "diagnostic-codes.json")
        cls.reconciliation = M.load(ROOT, M.PART4 / "reconciliation-anomalies.json")
        cls.codes = M.unique(cls.inventory["codes"], "code", "codes")
        cls.identities = M.unique(cls.reconciliation["identityDispositions"], "candidateIdentity", "identities")
        cls.exclusions = M.unique(cls.reconciliation["exclusionRecords"], "candidateIdentity", "exclusions")
        cls.catalog = M.unique([c for p in sorted((ROOT / "data/conditions").glob("*.json")) for c in json.loads(p.read_bytes())["conditions"]], "id", "catalog")
        cls.queue = M.unique(M.load(ROOT, Path("docs/master-condition-queue.json"))["rows"], "scf_id", "queue")
        cls.xml = gzip.decompress((ROOT / M.PART4 / "source/part4-2026-12-11.xml.gz").read_bytes())

    def test_byte_reproduction(self):
        payload = (json.dumps(self.report, ensure_ascii=False, indent=2) + "\n").encode()
        self.assertEqual(payload, (ROOT / M.OUT).read_bytes())

    def test_independent_xml_identity_membership(self):
        proof = self.report["independentXmlCheck"]
        self.assertEqual(proof["appendixBIdentities"], 752)
        self.assertEqual(proof["operativeLikeIdentities"], 729)
        self.assertEqual(proof["xmlSectionNodesIncludingReservedRanges"], 101)
        self.assertEqual(proof["appendixBMembershipMismatch"], [])
        self.assertEqual(proof["operativeMembershipMismatch"], [])
        self.assertEqual(proof["operativeSectionMismatch"], [])

    def test_missing_and_swapped_code_rejected(self):
        damaged = copy.deepcopy(self.codes)
        damaged.pop("8100")
        with self.assertRaisesRegex(ValueError, "membership drift"):
            M.independent_inventory(self.xml, damaged)
        damaged = copy.deepcopy(self.codes)
        damaged["8100"]["carryingSections"] = ["4.87"]
        with self.assertRaisesRegex(ValueError, "section mismatch"):
            M.independent_inventory(self.xml, damaged)

    def test_duplicate_identity_rejected(self):
        with self.assertRaisesRegex(ValueError, "duplicate"):
            M.unique([{"id": "a"}, {"id": "a"}], "id", "test")

    def test_bidirectional_pair_and_identity_parity(self):
        scf = self.report["scfToRegulatory"]
        code = self.report["regulatoryToScf"]
        self.assertEqual({r["scfId"] for r in scf}, set(self.catalog))
        self.assertEqual({r["candidateIdentity"] for r in code}, set(self.identities))
        self.assertEqual(len(scf), 819)
        self.assertEqual(len(code), 761)
        forward = {(r["scfId"], c["code"]) for r in scf for c in r["candidates"]}
        reverse = {(s, r["candidateIdentity"]) for r in code for s in r["exactLabelCandidateScfIds"]}
        self.assertEqual(forward, reverse)
        self.assertEqual(len(forward), self.report["summary"]["candidatePairs"])

    def test_every_pair_is_exact_label_equality_and_unapproved(self):
        for r in self.report["scfToRegulatory"]:
            for candidate in r["candidates"]:
                self.assertTrue(candidate["matchedLabels"])
                for label in candidate["matchedLabels"]:
                    self.assertEqual(M.normalize(label["label"]), M.normalize(candidate["title"]))
                self.assertEqual(candidate["mappingApproval"], "NOT_GRANTED")
            if r["quarantinePointerFor"]:
                self.assertEqual(r["candidates"], [])
                self.assertEqual(r["candidateStatus"], "QUARANTINED_POINTER")
        self.assertNotEqual(M.normalize("migraine headaches"), M.normalize("migraine"))

    def test_exclusions_and_approvals_not_inferred(self):
        self.assertEqual(self.report["approvedMappings"], 0)
        self.assertEqual(self.report["approvedExclusions"], 0)
        self.assertEqual(self.report["status"], "DRAFT_BLOCKED_PENDING_STEP4A_SIGNOFF")
        for r in self.report["scfToRegulatory"] + self.report["regulatoryToScf"]:
            self.assertIsNone(r["regulatoryDisposition"])
            self.assertIsNone(r["reviewer"])
            self.assertEqual(r["mappingApproval"], "NOT_GRANTED")
        excluded = {r["candidateIdentity"] for r in self.report["regulatoryToScf"] if r["candidateStatus"] == "PENDING_EXCLUSION_REVIEW"}
        self.assertEqual(excluded, set(self.exclusions))
        self.assertEqual(len(excluded), 45)

    def test_forged_approval_and_dropped_exclusion_rejected(self):
        forged = copy.deepcopy(self.exclusions)
        forged["9999"]["approvalDecision"] = "APPROVED"
        with self.assertRaisesRegex(ValueError, "Unexpected exclusion approval"):
            M.prepare(self.catalog, self.queue, self.codes, self.identities, forged)
        forged.pop("9999")
        with self.assertRaisesRegex(ValueError, "Pending exclusion identity mismatch"):
            M.prepare(self.catalog, self.queue, self.codes, self.identities, forged)
        identities = copy.deepcopy(self.identities)
        identities["8100"]["regulatoryApproval"] = "APPROVED"
        with self.assertRaisesRegex(ValueError, "Unexpected regulatory decision"):
            M.prepare(self.catalog, self.queue, self.codes, identities, self.exclusions)

    def test_section_only_does_not_form_pair(self):
        catalog = copy.deepcopy(self.catalog)
        queue = copy.deepcopy(self.queue)
        key = next(k for k, v in catalog.items() if v["ratingSchedule"] and not queue[k]["quarantine_pointer_for"])
        catalog[key]["name"] = queue[key]["preferred_name"] = "No exact lexical label synthetic test"
        catalog[key]["aliases"] = queue[key]["aliases"] = []
        rows, _ = M.prepare(catalog, queue, self.codes, self.identities, self.exclusions)
        row = next(r for r in rows if r["scfId"] == key)
        self.assertTrue(row["existingSectionCitations"])
        self.assertEqual(row["candidates"], [])
        self.assertEqual(row["candidateStatus"], "NO_EXACT_LABEL_CANDIDATE")


if __name__ == "__main__":
    unittest.main()
