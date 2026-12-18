"""Pure/fixture tests for nine bounded public research batches, never clinical adjudication."""
import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT / "scripts/automation"))
import expanded_evidence_campaign as mod
import directional_evidence_campaign as base


class PublicOnlyFake:
    def request(self,kind,params):
        if kind=="esearch":
            return {"esearchresult":{"idlist":[]}}
        if kind=="esummary":
            ids=params["id"].split(",")
            return {"result":{mid:{
                "uid":mid,"title":"Synthetic bibliographic record",
                "pubdate":"2026","pubtype":["Journal Article"],
                "articleids":[]} for mid in ids}}
        raise ValueError("Unsupported source method")


class ExpandedEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        try:
            cls.ledger,cls.remaining,cls.selection_digest=mod.selection()
        except FileNotFoundError:
            cls.ledger=None

    def require_staged(self):
        if self.ledger is None:
            self.skipTest("Signed-off ontology audit not staged on runner")

    def test_exact_827_remaining_and_48_initial_do_not_overlap(self):
        self.require_staged()
        _,initial,_=base.inputs()
        original={(x["sourceId"],x["targetId"]) for x in initial}
        remaining={(x["sourceId"],x["targetId"]) for x in self.remaining}
        self.assertEqual(len(original),48)
        self.assertEqual(len(remaining),827)
        self.assertFalse(original & remaining)
        self.assertEqual(len(original | remaining),875)
        # Cardinality is not the invariant; exact membership is.
        self.assertEqual(original,mod.SCOPE_INITIAL_IDS)
        self.assertEqual(remaining,mod.SCOPE_REMAINDER_IDS)
        self.assertEqual(original | remaining,mod.SCOPE_ALL_IDS)
        self.assertEqual(len(self.selection_digest),64)

    def test_scheduled_rotation_covers_every_path_exactly_once_per_cycle(self):
        self.require_staged()
        batches=[mod.choose_batch(self.remaining,i) for i in range(9)]
        self.assertEqual([len(b) for b in batches],[100]*8+[27])
        flattened=[(x["sourceId"],x["targetId"]) for b in batches for x in b]
        self.assertEqual(len(flattened),len(set(flattened)))
        self.assertEqual(set(flattened),{
            (r["sourceId"],r["targetId"]) for r in self.remaining})
        self.assertEqual([mod.selected_index("auto",i) for i in range(1,11)],
                         list(range(9))+[0])

    def test_priority_published_then_citation_flagged_draft(self):
        self.require_staged()
        counts=[sum(x["publicationState"]=="PUBLISHED"
                    for x in mod.choose_batch(self.remaining,i))
                for i in range(mod.BATCH_COUNT)]
        # How many leading batches are entirely published is a function of the
        # live ledger, not a constant. 227 filled batches 0-1 and left 27 in
        # batch 2; the current 337 fills batches 0-2 and leaves 37 in batch 3.
        report=mod.scope_report(self.remaining)
        published=report["publishedRemainderCount"]
        full,partial=divmod(published,mod.BATCH_SIZE)
        leading=[mod.BATCH_SIZE]*full+([partial] if partial else [])
        self.assertEqual(counts[:len(leading)],leading)
        self.assertEqual(sum(counts),published)
        self.assertEqual(sum(bool(set(x["reviewRules"]) & mod.CITATION_DEBT)
                             for x in self.remaining),
                         report["citationDebtRemainderCount"])

    def test_rejects_invalid_batch_and_untrusted_automatic_index(self):
        self.require_staged()
        for bad in [-1,9,100,"1"]:
            with self.assertRaises(ValueError):
                mod.choose_batch(self.remaining,bad)
        for arg in ["-1","9","100","2;echo", "3x"]:
            with self.assertRaises(ValueError):
                mod.selected_index(arg)
        for run in ["0","-2","bad"]:
            with self.assertRaises(ValueError):
                mod.selected_index("auto",run)

    def test_full_mocked_100_pathway_research_run_is_immutable_and_unapproved(self):
        self.require_staged()
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            result=mod.run(out=root,batch_index=0,client=PublicOnlyFake(),
                           observed_at="2026-11-09T00:00:00+00:00")
            self.assertEqual(result["selected"],100)
            self.assertEqual(result["publishedSelected"],100)
            self.assertEqual(result["clinicalApproval"] if "clinicalApproval" in result
                             else result["clinicallyApproved"],0)
            doc=json.loads((root/"evidence-run.json").read_text())
            self.assertIs(base.validate_run(doc),doc)
            self.assertEqual(doc["campaignScope"],"REMAINDER_RESEARCH_ONLY")
            self.assertEqual(doc["totalRemainder"],827)
            self.assertEqual(len(doc["edges"]),100)
            self.assertTrue(all(x["clinicalDisposition"]=="HUMAN_REVIEW_REQUIRED"
                                for x in doc["edges"]))
            self.assertEqual(len(doc["discoveries"]),100)
            self.assertEqual(result["candidateSearchesUnavailable"],0)
            self.assertTrue((root/"expanded-evidence-review.csv").is_file())
            self.assertFalse((root/"directional-evidence-review.csv").exists())
            self.assertEqual((root/"expanded-evidence-review.csv").read_text().count("\n"),101)
            self.assertEqual(json.loads((root/"batch-selection.json").read_text())
                             ["selectionDigest"],self.selection_digest)

    def test_last_batch_27_pathways_validates_with_public_only_mock(self):
        self.require_staged()
        with tempfile.TemporaryDirectory() as tmp:
            result=mod.run(out=Path(tmp),batch_index=8,client=PublicOnlyFake(),
                           observed_at="2026-11-09T00:00:00+00:00")
            self.assertEqual(result["selected"],27)
            self.assertEqual(result["publishedSelected"],0)

def authored_pathways(repo=mod.REPO):
    """Project the committed KB into ledger pathway rows, with no /tmp dependency.

    Mirrors the pathway projection in `scripts/lib/build-clinical-review-ledger.py`
    closely enough to drive `selection()` end to end: publication state, nexus
    classification, probability alignment and the two CITATION_DEBT findings.
    Building it here is what lets the scope guards be exercised on a plain
    pull-request checkout where the pinned ontology was never staged.
    """
    registry = json.loads((repo / "data/evidence/master-sources.json").read_text(encoding="utf8"))
    active_pmids = {str(x["pmid"]) for x in registry["sources"]
                    if x.get("status") == "active" and x.get("pmid")}
    rows = []
    for path in sorted((repo / "data/knowledge-base").glob("*.json")):
        mapping = json.loads(path.read_text(encoding="utf-8-sig"))
        published = mapping.get("draft") is not True
        for item in mapping.get("suggestions") or []:
            refs = item.get("sourceReferences") or []
            nexus = (item.get("nexusClaim") or {}).get("nexusClassification", "")
            alignment = str((item.get("evidentiaryProfile") or {})
                            .get("vaNexusProbabilityAlignment", "NOT_ASSERTED"))
            clinical = [r for r in refs if r.get("verificationScope") == "clinical-evidence"]
            findings = []
            if not clinical:
                findings.append({"rule": "NO_CLINICAL_EVIDENCE_REFERENCE", "severity": "REVIEW"})
            elif any(r.get("verified") is not True for r in clinical):
                findings.append({"rule": "CLINICAL_REFERENCE_STATUS_REVIEW", "severity": "REVIEW"})
            pmids = {p for r in refs for p in base.PMID_RE.findall(
                str(r.get("citation", "")) + " " + str(r.get("sourceUrl", "")))}
            if any(p not in active_pmids for p in pmids):
                findings.append({"rule": "SOURCE_REGISTRY_REVIEW", "severity": "REVIEW"})
            if nexus != "ASSOCIATION_ONLY":
                findings.append({"rule": "DIRECTIONAL_RELATIONSHIP_REVIEW", "severity": "REVIEW"})
            rows.append({
                "sourceId": mapping["id"], "targetId": item["conditionId"],
                "rank": item["rank"],
                "publicationState": "PUBLISHED" if published else "DRAFT",
                "nexusClassification": nexus,
                "vaNexusProbabilityAlignment": alignment,
                "findings": findings,
            })
    return rows


def build_ledger(directory, mutate=None):
    """Write a self-consistent synthetic ledger and return its path.

    `runId` is recomputed after any mutation so
    `directional_evidence_campaign.inputs()` accepts it; only the pathway rows
    change, never the digest rule.
    """
    pathways = authored_pathways()
    if mutate is not None:
        mutate(pathways)
    doc = {
        "schemaVersion": 1, "clinicalApproval": "NOT_GRANTED",
        "conditionCount": 819, "pathwayCount": len(pathways),
        "sourceReferenceCount": 1704, "conditions": [], "pathways": pathways,
    }
    doc["runId"] = base.digest({k: v for k, v in doc.items() if k != "runId"})
    target = Path(directory) / "clinical-review-ledger.json"
    target.write_text(json.dumps(doc), encoding="utf8")
    return target


def pick_promotable():
    """A remainder pathway that stays in the remainder once promoted.

    Promoting an ASSOCIATION_ONLY pathway whose probability alignment is not
    AT_LEAST_AS_LIKELY_AS_NOT cannot pull it into the initial-directional 48, so
    the promotion changes publication status only and never scope membership.
    """
    for row in authored_pathways():
        if (row["publicationState"] == "DRAFT"
                and row["nexusClassification"] == "ASSOCIATION_ONLY"
                and row["vaNexusProbabilityAlignment"] != "AT_LEAST_AS_LIKELY_AS_NOT"
                and (row["sourceId"], row["targetId"]) in mod.SCOPE_REMAINDER_IDS
                and any(f["rule"] in mod.CITATION_DEBT for f in row["findings"])):
            return (row["sourceId"], row["targetId"])
    raise AssertionError("no promotable remainder pathway carrying citation debt was found")


class SyntheticLedgerScopeTests(unittest.TestCase):
    """End-to-end scope guards driven by a synthetic ledger, no staged ontology.

    These are the regression gate for the defect that broke thirteen consecutive
    scheduled runs: publication status moved while scope identity did not, and a
    hardcoded tally turned legitimate promotion into a hard failure.
    """

    def _run(self, mutate=None, scope=None):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        ledger_file = build_ledger(tmp.name, mutate)
        return mod.selection(ledger_file=ledger_file, scope=scope)

    def _tampered_scope(self, mutate):
        """Scope tuple from a mutated manifest copy, with digests/counts refixed.

        Refixing the digests is deliberate: it isolates the *membership* guard
        from the *digest* guard so the failure under test is the one a real scope
        change would produce.
        """
        doc = json.loads(mod.MANIFEST_PATH.read_text(encoding="utf8"))
        mutate(doc)
        doc["remainderPathwayIds"] = sorted(doc["remainderPathwayIds"])
        doc["remainderCount"] = len(doc["remainderPathwayIds"])
        doc["remainderPathwayIdsSha256"] = base.digest(doc["remainderPathwayIds"])
        doc["totalPathways"] = (len(doc["remainderPathwayIds"])
                                + len(doc["initialDirectionalPathwayIds"]))
        initial = {tuple(p) for p in doc["initialDirectionalPathwayIds"]}
        remainder = {tuple(p) for p in doc["remainderPathwayIds"]}
        return doc, initial, remainder, initial | remainder

    def test_unmutated_corpus_passes_membership_parity_for_all_three_scopes(self):
        ledger, rows, digest = self._run()
        self.assertEqual(len(rows), mod.REMAINDER_COUNT)
        self.assertEqual({(r["sourceId"], r["targetId"]) for r in rows}, mod.SCOPE_REMAINDER_IDS)
        self.assertEqual(len(digest), 64)
        self.assertEqual(ledger["pathwayCount"], mod.TOTAL_PATHWAYS)

    def test_promoting_a_remainder_pathway_passes_and_updates_reported_counts(self):
        _, before_rows, _ = self._run()
        before = mod.scope_report(before_rows)
        key = pick_promotable()

        def mutate(pathways):
            for row in pathways:
                if (row["sourceId"], row["targetId"]) == key:
                    row["publicationState"] = "PUBLISHED"
                    row["findings"] = [f for f in row["findings"]
                                       if f["rule"] not in mod.CITATION_DEBT]

        _, after_rows, _ = self._run(mutate)
        after = mod.scope_report(after_rows)

        # Promotion is the campaign working, not scope drift: selection() did not
        # raise, remainder membership is byte-identical, only the live counts move.
        self.assertEqual({(r["sourceId"], r["targetId"]) for r in after_rows},
                         mod.SCOPE_REMAINDER_IDS)
        self.assertEqual(after["publishedRemainderCount"], before["publishedRemainderCount"] + 1)
        self.assertEqual(after["draftRemainderCount"], before["draftRemainderCount"] - 1)
        self.assertEqual(after["citationDebtRemainderCount"],
                         before["citationDebtRemainderCount"] - 1)
        self.assertEqual(after["publishedRemainderDeltaSinceBaseline"],
                         before["publishedRemainderDeltaSinceBaseline"] + 1)
        self.assertEqual(after["citationDebtRemainderDeltaSinceBaseline"],
                         before["citationDebtRemainderDeltaSinceBaseline"] - 1)
        # Historical provenance is informational and must never move.
        self.assertEqual(after["baselinePublishedRemainder"],
                         mod.SCOPE_MANIFEST["baselinePublishedRemainder"])
        self.assertEqual(after["baselineCitationDebtRemainder"],
                         mod.SCOPE_MANIFEST["baselineCitationDebtRemainder"])
        self.assertEqual(after["clinicalApproval"], "NOT_GRANTED")


    def test_replacing_a_single_pathway_identity_fails_with_scope_membership_error(self):
        def mutate(pathways):
            victim = next(r for r in pathways
                          if r["nexusClassification"] == "ASSOCIATION_ONLY"
                          and (r["sourceId"], r["targetId"]) in mod.SCOPE_REMAINDER_IDS)
            victim["targetId"] = "invented-target-identity"

        with self.assertRaisesRegex(ValueError, "Campaign scope membership drift"):
            self._run(mutate)

    def test_a_pathway_missing_from_the_manifest_is_reported_as_added(self):
        # The manifest drops one remainder pathway, so at runtime that pathway is
        # present but unmanifested. The 875-pathway inventory guard fires first
        # because it is the superset check; both are scope-membership failures.
        committed = json.loads(mod.MANIFEST_PATH.read_text(encoding="utf8"))
        dropped = committed["remainderPathwayIds"][-1]
        scope = self._tampered_scope(lambda d: d["remainderPathwayIds"].pop())
        with self.assertRaisesRegex(ValueError,
                                    r"Campaign scope membership drift.*1 added") as caught:
            self._run(scope=scope)
        self.assertIn(f"{dropped[0]}->{dropped[1]}", str(caught.exception))

    def test_an_extra_pathway_in_the_manifest_is_reported_as_removed(self):
        scope = self._tampered_scope(
            lambda d: d["remainderPathwayIds"].append(["invented-source", "invented-target"]))
        with self.assertRaisesRegex(ValueError,
                                    r"Campaign scope membership drift.*1 removed") as caught:
            self._run(scope=scope)
        self.assertIn("invented-source->invented-target", str(caught.exception))

    def test_the_remainder_scope_guard_itself_names_the_drift(self):
        # Isolate the remainder-level guard from the 875-inventory guard.
        real = mod.SCOPE_REMAINDER_IDS
        shrunk = set(list(real)[:-1])
        with self.assertRaisesRegex(ValueError,
                                    r"membership drift in remainderPathwayIds.*1 added"):
            mod.assert_membership("remainderPathwayIds", shrunk, real)
        grown = real | {("invented-source", "invented-target")}
        with self.assertRaisesRegex(ValueError,
                                    r"membership drift in remainderPathwayIds.*1 removed"):
            mod.assert_membership("remainderPathwayIds", grown, real)

    def test_a_replaced_pathway_in_the_manifest_reports_both_added_and_removed(self):
        def mutate(doc):
            doc["remainderPathwayIds"].pop()
            doc["remainderPathwayIds"].append(["invented-source", "invented-target"])
        with self.assertRaisesRegex(ValueError, "1 added") as caught:
            self._run(scope=self._tampered_scope(mutate))
        message = str(caught.exception)
        self.assertIn("1 removed", message)
        self.assertIn("invented-source->invented-target", message)

    def test_an_initial_directional_identity_change_is_also_refused(self):
        def mutate(doc):
            doc["initialDirectionalPathwayIds"].pop()
            doc["initialDirectionalPathwayIds"].append(["invented-source", "invented-target"])
            doc["initialDirectionalPathwayIds"] = sorted(doc["initialDirectionalPathwayIds"])
            doc["initialDirectionalPathwayIdsSha256"] = base.digest(
                doc["initialDirectionalPathwayIds"])
        doc = json.loads(mod.MANIFEST_PATH.read_text(encoding="utf8"))
        mutate(doc)
        initial = {tuple(p) for p in doc["initialDirectionalPathwayIds"]}
        remainder = {tuple(p) for p in doc["remainderPathwayIds"]}
        with self.assertRaisesRegex(ValueError,
                                    r"membership drift in initialDirectionalPathwayIds"):
            self._run(scope=(doc, initial, remainder, initial | remainder))

    def test_membership_helper_names_the_offending_identities(self):
        with self.assertRaisesRegex(ValueError, r"1 added: x->y"):
            mod.assert_membership("remainderPathwayIds", {("a", "b")}, {("a", "b"), ("x", "y")})
        with self.assertRaisesRegex(ValueError, r"1 removed: c->d"):
            mod.assert_membership("remainderPathwayIds", {("c", "d")}, set())
        mod.assert_membership("remainderPathwayIds", {("a", "b")}, {("a", "b")})


class ScopeManifestIntegrityTests(unittest.TestCase):
    """The committed manifest validates itself, and never gates live tallies."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "manifest.json"

    def write(self, mutate=None):
        doc = json.loads(mod.MANIFEST_PATH.read_text(encoding="utf8"))
        if mutate is not None:
            mutate(doc)
        self.path.write_text(json.dumps(doc), encoding="utf8")
        return mod.load_scope_manifest(self.path)

    def test_committed_manifest_pins_the_expected_scope(self):
        doc, initial, remainder, all_ids = mod.load_scope_manifest()
        self.assertEqual(doc["schemaVersion"], 1)
        self.assertEqual(doc["campaignVersion"], "v1")
        self.assertEqual(doc["baselineCommit"], "c4eb0542")
        self.assertEqual((doc["totalPathways"], doc["initialDirectionalCount"],
                          doc["remainderCount"], doc["batchSize"], doc["batchCount"]),
                         (875, 48, 827, 100, 9))
        self.assertEqual((len(initial), len(remainder), len(all_ids)), (48, 827, 875))
        self.assertEqual(doc["clinicalApproval"], "NOT_GRANTED")
        self.assertEqual(doc["automatedMedicalApprovals"], 0)

    def test_historical_provenance_is_recorded_but_never_enforced(self):
        doc = json.loads(mod.MANIFEST_PATH.read_text(encoding="utf8"))
        self.assertEqual(doc["baselinePublishedRemainder"], 227)
        self.assertEqual(doc["baselineCitationDebtRemainder"], 480)
        self.assertFalse(doc["historicalProvenance"]["enforcedAsGuard"])
        self.assertIn("baselinePublishedRemainder",
                      doc["enforcementPolicy"]["notEnforcedInformationalOnly"])
        self.assertTrue(any("remainderPathwayIds" in guard
                            for guard in doc["enforcementPolicy"]["enforcedAsFailingGuards"]))
        # A tally far from the baseline must still produce a report, never an
        # exception: this is exactly the regression that broke the campaign.
        report = mod.scope_report(
            [{"publicationState": "PUBLISHED", "reviewRules": []}] * 827, doc)
        self.assertEqual(report["publishedRemainderCount"], 827)
        self.assertEqual(report["baselinePublishedRemainder"], 227)
        self.assertEqual(report["publishedRemainderDeltaSinceBaseline"], 600)

    def test_a_tampered_id_list_without_a_recomputed_digest_is_refused(self):
        with self.assertRaisesRegex(ValueError, "digest mismatch"):
            self.write(lambda d: d["remainderPathwayIds"].pop())

    def test_an_unsorted_id_list_is_refused(self):
        def mutate(doc):
            doc["remainderPathwayIds"].reverse()
            doc["remainderPathwayIdsSha256"] = base.digest(doc["remainderPathwayIds"])
        with self.assertRaisesRegex(ValueError, "must be sorted"):
            self.write(mutate)

    def test_inconsistent_counts_and_geometry_are_refused(self):
        with self.assertRaisesRegex(ValueError, "remainderCount disagrees"):
            self.write(lambda d: d.update(remainderCount=826))
        with self.assertRaisesRegex(ValueError, "batch geometry is not self-consistent"):
            self.write(lambda d: d.update(finalBatchSize=28))
        with self.assertRaisesRegex(ValueError, "does not equal totalPathways"):
            self.write(lambda d: d.update(totalPathways=874))

    def test_overlapping_scopes_are_refused(self):
        def mutate(doc):
            doc["remainderPathwayIds"].append(list(doc["initialDirectionalPathwayIds"][0]))
            doc["remainderPathwayIds"] = sorted(doc["remainderPathwayIds"])
            doc["remainderPathwayIdsSha256"] = base.digest(doc["remainderPathwayIds"])
            doc["remainderCount"] = len(doc["remainderPathwayIds"])
            doc["totalPathways"] = doc["remainderCount"] + doc["initialDirectionalCount"]
        with self.assertRaisesRegex(ValueError, "scopes overlap"):
            self.write(mutate)

    def test_a_manifest_granting_clinical_approval_is_refused(self):
        with self.assertRaisesRegex(ValueError, "must not grant clinical approval"):
            self.write(lambda d: d.update(clinicalApproval="GRANTED"))

    def test_a_missing_field_or_bad_schema_version_is_refused(self):
        def drop(doc):
            del doc["campaignVersion"]
        with self.assertRaisesRegex(ValueError, "missing required field"):
            self.write(drop)
        with self.assertRaisesRegex(ValueError, "Unsupported campaign scope manifest"):
            self.write(lambda d: d.update(schemaVersion=2))

    def test_malformed_and_duplicate_id_entries_are_refused(self):
        def malformed(doc):
            # Appended last so sortedness still holds and the shape check, not the
            # ordering check, is what fires.
            doc["remainderPathwayIds"].append(["zzzz-malformed-single-element"])
            doc["remainderPathwayIdsSha256"] = base.digest(doc["remainderPathwayIds"])
        with self.assertRaisesRegex(ValueError, "Malformed remainderPathwayIds entry"):
            self.write(malformed)

        def duplicate(doc):
            doc["remainderPathwayIds"].append(list(doc["remainderPathwayIds"][0]))
            doc["remainderPathwayIds"] = sorted(doc["remainderPathwayIds"])
            doc["remainderPathwayIdsSha256"] = base.digest(doc["remainderPathwayIds"])
            doc["remainderCount"] = len(doc["remainderPathwayIds"])
            doc["totalPathways"] = doc["remainderCount"] + doc["initialDirectionalCount"]
        with self.assertRaisesRegex(ValueError, "Duplicate identity"):
            self.write(duplicate)


if __name__=="__main__":
    unittest.main()
