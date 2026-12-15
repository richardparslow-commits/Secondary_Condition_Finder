"""Pure/fixture tests for nine bounded public research batches, never clinical adjudication."""
import importlib.util
import json
import re
import shutil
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
        # Cardinality is not the invariant; the identities are.
        self.assertEqual(original,mod.INITIAL_EDGE_IDS)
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
        # active manifest, not a constant: 227 filled batches 0-1 and left 27 in
        # batch 2, while 337 fills batches 0-2 and leaves 37 in batch 3.
        expected_published=mod.EXPECTED["publishedRemainder"]
        full,partial=divmod(expected_published,mod.BATCH_SIZE)
        leading=[mod.BATCH_SIZE]*full+([partial] if partial else [])
        self.assertEqual(counts[:len(leading)],leading)
        self.assertEqual(sum(counts),expected_published)
        self.assertEqual(sum(bool(set(x["reviewRules"]) & mod.CITATION_DEBT)
                             for x in self.remaining),
                         mod.EXPECTED["citationDebtRemainder"])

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

PMID_RE = re.compile(r"(?:PMID[:\s]*|pubmed\.ncbi\.nlm\.nih\.gov/)(\d{4,9})", re.I)


def recompute_scope_from_data(repo=mod.REPO):
    """Rebuild every manifest tally straight from committed data/.

    Deliberately independent of both the ephemeral /tmp clinical-review ledger
    and of `expanded_evidence_campaign.selection()`, so this can run on a plain
    pull-request checkout where the pinned ontology was never staged. It mirrors
    only the two CITATION_DEBT rules from
    `scripts/lib/build-clinical-review-ledger.py`, which is all the tallies need.
    """
    registry = json.loads((repo / "data/evidence/master-sources.json").read_text(encoding="utf8"))
    active_pmids = {str(x["pmid"]) for x in registry["sources"]
                    if x.get("status") == "active" and x.get("pmid")}
    published_conditions = draft_conditions = without_suggestions = 0
    published_pathways = total_citations = 0
    edges = []
    for path in sorted((repo / "data/knowledge-base").glob("*.json")):
        mapping = json.loads(path.read_text(encoding="utf-8-sig"))
        suggestions = mapping.get("suggestions") or []
        published = mapping.get("draft") is not True
        if not suggestions:
            without_suggestions += 1
        elif published:
            published_conditions += 1
        else:
            draft_conditions += 1
        for item in suggestions:
            refs = item.get("sourceReferences") or []
            total_citations += len(refs)
            if published:
                published_pathways += 1
            nexus = (item.get("nexusClaim") or {}).get("nexusClassification", "")
            alignment = str((item.get("evidentiaryProfile") or {})
                            .get("vaNexusProbabilityAlignment", "NOT_ASSERTED"))
            clinical = [r for r in refs if r.get("verificationScope") == "clinical-evidence"]
            rules = set()
            if not clinical:
                rules.add("NO_CLINICAL_EVIDENCE_REFERENCE")
            elif any(r.get("verified") is not True for r in clinical):
                rules.add("CLINICAL_REFERENCE_STATUS_REVIEW")
            pmids = {p for r in refs for p in PMID_RE.findall(
                str(r.get("citation", "")) + " " + str(r.get("sourceUrl", "")))}
            if any(p not in active_pmids for p in pmids):
                rules.add("SOURCE_REGISTRY_REVIEW")
            edges.append({"key": (mapping["id"], item["conditionId"]), "published": published,
                          "nexus": nexus, "alignment": alignment, "rules": rules})
    initial = {e["key"] for e in edges
               if e["nexus"] in mod.EXCLUDED_NEXUS
               or (e["published"] and e["alignment"] == "AT_LEAST_AS_LIKELY_AS_NOT")}
    remainder = [e for e in edges if e["key"] not in initial]
    return {
        "edges": edges, "initial": initial, "remainder": remainder,
        "publishedConditions": published_conditions, "draftConditions": draft_conditions,
        "conditionsWithoutSuggestions": without_suggestions,
        "publishedPathways": published_pathways, "totalCitations": total_citations,
        "publishedRemainder": sum(e["published"] for e in remainder),
        "citationDebtRemainder": sum(bool(e["rules"] & mod.CITATION_DEBT) for e in remainder),
    }


class CommittedScopeMatchesAuthoredCorpusTests(unittest.TestCase):
    """The promotion-PR regression gate.

    Needs no staged ontology and no /tmp ledger, so it runs on every pull
    request. Before this gate existed, six promotion PRs (#738, #739, #741,
    #742, #743, #745) each passed CI while silently invalidating the campaign's
    hardcoded scope constants, and the breakage only surfaced thirteen scheduled
    runs later. A promotion that moves a tally now has to add the next manifest
    version in the same reviewed diff.
    """

    @classmethod
    def setUpClass(cls):
        cls.scope, cls.invariants, cls.expected, cls.edge_ids = mod.load_active_scope()
        cls.actual = recompute_scope_from_data()

    def test_immutable_scope_invariants_hold_against_the_authored_corpus(self):
        self.assertEqual(len(self.actual["edges"]), self.invariants["totalPathways"])
        self.assertEqual(len(self.actual["initial"]), self.invariants["initialDirectional"])
        self.assertEqual(len(self.actual["remainder"]), self.invariants["remainderCount"])
        self.assertEqual(len({e["key"] for e in self.actual["edges"]}),
                         self.invariants["totalPathways"], "Duplicate authored pathway identity")

    def test_exact_initial_directional_edge_identities_match_the_committed_set(self):
        self.assertEqual(self.actual["initial"], self.edge_ids)
        self.assertEqual(self.actual["initial"], mod.INITIAL_EDGE_IDS)

    def test_publication_tallies_match_the_active_manifest(self):
        for key in ("publishedConditions", "draftConditions", "conditionsWithoutSuggestions",
                    "publishedPathways", "publishedRemainder"):
            self.assertEqual(self.actual[key], self.expected[key],
                             f"{key} drifted from {self.scope['_path']}; add the next manifest "
                             f"version with status ACTIVE and supersede this one")

    def test_citation_and_reference_tallies_match_the_active_manifest(self):
        for key in ("citationDebtRemainder", "totalCitations"):
            self.assertEqual(self.actual[key], self.expected[key],
                             f"{key} drifted from {self.scope['_path']}; add the next manifest "
                             f"version with status ACTIVE and supersede this one")

    def test_active_manifest_records_a_full_commit_and_no_clinical_approval(self):
        self.assertRegex(self.scope["baselineCommit"], r"^[0-9a-f]{40}$")
        self.assertEqual(self.scope["clinicalApproval"], "NOT_GRANTED")
        self.assertEqual(self.scope["automatedMedicalApprovals"], 0)


class CampaignScopeManifestTests(unittest.TestCase):
    """The versioned manifest scheme itself, including refusal of tampering."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        for path in sorted(mod.SCOPE_DIR.glob("expanded-evidence-v*.json")):
            shutil.copyfile(path, self.dir / path.name)
        self.addCleanup(self.tmp.cleanup)

    def load(self):
        return mod.load_active_scope(scope_dir=self.dir, repo=mod.REPO)

    def rewrite(self, name, mutate):
        path = self.dir / name
        doc = json.loads(path.read_text(encoding="utf8"))
        mutate(doc)
        path.write_text(json.dumps(doc, indent=2) + "\n", encoding="utf8")

    def rewrite_all(self, mutate):
        """Mutate every version identically.

        The loader refuses manifests whose immutableInvariants differ between
        versions, so reaching a later invariant check requires the tampering to
        be consistent across the whole history.
        """
        for path in sorted(self.dir.glob("expanded-evidence-v*.json")):
            self.rewrite(path.name, mutate)

    def test_committed_scheme_has_exactly_one_active_highest_version(self):
        scope, invariants, _, edge_ids = self.load()
        self.assertEqual(scope["status"], "ACTIVE")
        self.assertEqual(len(edge_ids), invariants["initialDirectional"])
        highest = max(json.loads(p.read_text(encoding="utf8"))["manifestVersion"]
                      for p in self.dir.glob("expanded-evidence-v*.json"))
        self.assertEqual(scope["manifestVersion"], highest)

    def test_v1_historical_baseline_is_preserved_verbatim(self):
        v1 = json.loads((mod.SCOPE_DIR / "expanded-evidence-v1.json").read_text(encoding="utf8"))
        self.assertEqual(v1["status"], "SUPERSEDED")
        self.assertEqual(v1["supersededBy"], 2)
        self.assertEqual(v1["baselineCommit"], "c4eb05421fbceafabb5f85543d7ab118cbe34e8d")
        self.assertEqual(v1["expectedTallies"]["publishedRemainder"], 227)
        self.assertEqual(v1["expectedTallies"]["citationDebtRemainder"], 480)
        self.assertEqual(v1["expectedTallies"]["publishedConditions"], 140)

    def test_immutable_invariants_are_identical_across_every_version(self):
        docs = [json.loads(p.read_text(encoding="utf8"))
                for p in sorted(mod.SCOPE_DIR.glob("expanded-evidence-v*.json"))]
        self.assertGreater(len(docs), 1, "the historical manifest must be preserved, not replaced")
        for doc in docs[1:]:
            self.assertEqual(doc["immutableInvariants"], docs[0]["immutableInvariants"])

    def test_rejects_two_active_manifests(self):
        self.rewrite("expanded-evidence-v1.json", lambda d: d.update(status="ACTIVE"))
        with self.assertRaisesRegex(ValueError, "exactly one ACTIVE"):
            self.load()

    def test_rejects_non_contiguous_versions(self):
        (self.dir / "expanded-evidence-v1.json").unlink()
        with self.assertRaisesRegex(ValueError, "not contiguous from 1"):
            self.load()

    def test_rejects_an_active_manifest_that_is_not_the_highest_version(self):
        self.rewrite("expanded-evidence-v2.json",
                     lambda d: d.update(status="SUPERSEDED", supersededBy=1))
        self.rewrite("expanded-evidence-v1.json", lambda d: d.update(status="ACTIVE"))
        with self.assertRaisesRegex(ValueError, "not the highest version"):
            self.load()

    def test_rejects_changed_immutable_invariants_in_a_superseded_version(self):
        self.rewrite("expanded-evidence-v1.json",
                     lambda d: d["immutableInvariants"].update(remainderCount=826))
        with self.assertRaisesRegex(ValueError, "Immutable invariants changed"):
            self.load()

    def test_rejects_a_tampered_initial_edge_set_digest(self):
        self.rewrite_all(lambda d: d["immutableInvariants"].update(
            initialDirectionalSelectionDigest="0" * 64))
        with self.assertRaisesRegex(ValueError, "edge set digest mismatch"):
            self.load()

    def test_rejects_inconsistent_batch_geometry(self):
        self.rewrite_all(lambda d: d["immutableInvariants"].update(finalBatchSize=28))
        with self.assertRaisesRegex(ValueError, "batch geometry is not self-consistent"):
            self.load()

    def test_rejects_a_scope_whose_parts_do_not_sum_to_the_inventory(self):
        self.rewrite_all(lambda d: d["immutableInvariants"].update(
            remainderCount=826, finalBatchSize=26))
        with self.assertRaisesRegex(ValueError,
                                    "Initial scope plus remainder does not equal the authored inventory"):
            self.load()

    def test_rejects_an_empty_scope_directory(self):
        for path in self.dir.glob("expanded-evidence-v*.json"):
            path.unlink()
        with self.assertRaisesRegex(ValueError, "No committed campaign scope manifest"):
            mod.load_active_scope(scope_dir=self.dir, repo=mod.REPO)


if __name__=="__main__":
    unittest.main()
