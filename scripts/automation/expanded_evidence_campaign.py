#!/usr/bin/env python3
"""Scheduled continuation: all *remaining* authored pathways, public PubMed only.

The campaign's scope is its pathway **identities**, not their publication
status. Both are read from the committed manifest
``scripts/automation/manifests/expanded-evidence-campaign-v1.json``:

- Identity is immutable and fail-closed. All 875 authored pathways, the 48
  initial-directional pathways and the 827 remainder are pinned as exact sorted
  ID lists with SHA-256 digests. An added, removed or renamed pathway raises a
  scope-membership error, because that changes what the campaign is about.
- Publication status is volatile and monotonic. ``publishedRemainderCount`` and
  ``citationDebtRemainderCount`` are computed from the current Git ledger and
  *reported*, never asserted: a qualified reviewer promoting a verified batch is
  the campaign succeeding, not drifting. The manifest keeps the 2026-11-09
  baseline figures (227 / 480) as informational provenance only.

Gating those two counts is what failed thirteen consecutive scheduled runs from
2026-12-12 onward, across promotion PRs #738-#745, while the ID sets never
moved once. See the manifest's ``enforcementPolicy.rationale``.

Earlier batches prioritize published pathways and later batches prioritize draft
paths with citation registry/verification debt; how many batches that spans is a
function of the current ledger, not a constant. A missed/failed batch is
revisited when its rotation repeats; completion is confirmed independently in
Tiger Cloud DEV rather than inferred from a workflow success.
"""
import argparse
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import directional_evidence_campaign as base

REPO = base.REPO
LEDGER = base.LEDGER
OUT = Path("/tmp/scf-autonomous-expanded-evidence")
MANIFEST_PATH = Path(__file__).resolve().parent / "manifests/expanded-evidence-campaign-v1.json"
CITATION_DEBT = {"SOURCE_REGISTRY_REVIEW", "CLINICAL_REFERENCE_STATUS_REVIEW"}
EXCLUDED_NEXUS = {"DIRECT_CAUSATION", "AGGRAVATION"}


def _pair_set(pairs, label):
    """Validate a manifest ID list and convert it to a set of (source, target)."""
    out = set()
    for pair in pairs:
        if (not isinstance(pair, list) or len(pair) != 2
                or not all(isinstance(part, str) and part for part in pair)):
            raise ValueError(f"Malformed {label} entry in the campaign scope manifest: {pair!r}")
        key = (pair[0], pair[1])
        if key in out:
            raise ValueError(f"Duplicate identity in {label} of the campaign scope manifest")
        out.add(key)
    return out


def load_scope_manifest(path=MANIFEST_PATH):
    """Load and self-validate the committed campaign scope manifest.

    Returns ``(manifest, initial_ids, remainder_ids, all_ids)`` where each ID set
    holds ``(sourceId, targetId)`` tuples. Digests are recomputed rather than
    trusted, so a manifest whose ID lists were edited without recomputing its
    digests is rejected instead of silently narrowing the campaign.
    """
    doc = json.loads(Path(path).read_text(encoding="utf8"))
    if doc.get("schemaVersion") != 1:
        raise ValueError("Unsupported campaign scope manifest schemaVersion")
    for field in ("campaignVersion", "baselineCommit", "totalPathways",
                  "initialDirectionalCount", "remainderCount", "batchSize",
                  "batchCount", "finalBatchSize", "catalogIdentities",
                  "initialDirectionalPathwayIds", "initialDirectionalPathwayIdsSha256",
                  "remainderPathwayIds", "remainderPathwayIdsSha256"):
        if field not in doc:
            raise ValueError(f"Campaign scope manifest missing required field: {field}")
    if doc.get("clinicalApproval") != "NOT_GRANTED":
        raise ValueError("Campaign scope manifest must not grant clinical approval")

    initial_pairs = doc["initialDirectionalPathwayIds"]
    remainder_pairs = doc["remainderPathwayIds"]
    if initial_pairs != sorted(initial_pairs) or remainder_pairs != sorted(remainder_pairs):
        raise ValueError("Campaign scope manifest ID lists must be sorted")
    if base.digest(initial_pairs) != doc["initialDirectionalPathwayIdsSha256"]:
        raise ValueError("initialDirectionalPathwayIds digest mismatch")
    if base.digest(remainder_pairs) != doc["remainderPathwayIdsSha256"]:
        raise ValueError("remainderPathwayIds digest mismatch")

    initial = _pair_set(initial_pairs, "initialDirectionalPathwayIds")
    remainder = _pair_set(remainder_pairs, "remainderPathwayIds")
    if len(initial) != doc["initialDirectionalCount"]:
        raise ValueError("initialDirectionalCount disagrees with initialDirectionalPathwayIds")
    if len(remainder) != doc["remainderCount"]:
        raise ValueError("remainderCount disagrees with remainderPathwayIds")
    if initial & remainder:
        raise ValueError("Initial directional and remainder scopes overlap")
    all_ids = initial | remainder
    if len(all_ids) != doc["totalPathways"]:
        raise ValueError("Initial plus remainder does not equal totalPathways")
    if (doc["batchCount"] - 1) * doc["batchSize"] + doc["finalBatchSize"] != doc["remainderCount"]:
        raise ValueError("Campaign batch geometry is not self-consistent")
    return doc, initial, remainder, all_ids


SCOPE_MANIFEST, SCOPE_INITIAL_IDS, SCOPE_REMAINDER_IDS, SCOPE_ALL_IDS = load_scope_manifest()
BATCH_SIZE = SCOPE_MANIFEST["batchSize"]
REMAINDER_COUNT = SCOPE_MANIFEST["remainderCount"]
TOTAL_PATHWAYS = SCOPE_MANIFEST["totalPathways"]
INITIAL_DIRECTIONAL = SCOPE_MANIFEST["initialDirectionalCount"]
BATCH_COUNT = SCOPE_MANIFEST["batchCount"]
FINAL_BATCH_SIZE = SCOPE_MANIFEST["finalBatchSize"]
CATALOG_IDENTITIES = SCOPE_MANIFEST["catalogIdentities"]


def _membership_error(label, expected, actual):
    """Build a precise scope-membership error naming the offending identities."""
    added = sorted(actual - expected)
    removed = sorted(expected - actual)
    detail = []
    for verb, items in (("added", added), ("removed", removed)):
        if items:
            shown = ", ".join(f"{s}->{t}" for s, t in items[:8])
            detail.append(f"{len(items)} {verb}: {shown}" + (" ..." if len(items) > 8 else ""))
    return ValueError(
        f"Campaign scope membership drift in {label} — " + "; ".join(detail)
        + f". The committed manifest {MANIFEST_PATH.name} pins these identities exactly. "
          "Adding, removing or renaming a pathway changes what this campaign covers, so it "
          "needs a new manifest version (campaignVersion v2) with recomputed digests and a "
          "recorded rationale — not a silent edit to this one.")


def assert_membership(label, expected, actual):
    """Fail closed unless ``actual`` is exactly ``expected``, naming the drift."""
    if expected != actual:
        raise _membership_error(label, expected, actual)


def scope_report(rows, manifest=None):
    """Dynamic, report-only tallies computed from the current Git ledger.

    Deliberately never asserted. Publication status advances every time a
    qualified reviewer promotes a verified batch, and citation debt falls every
    time a reference is verified; both are the campaign's purpose, not drift.
    The manifest's ``baselinePublishedRemainder`` / ``baselineCitationDebtRemainder``
    are carried alongside purely as historical provenance.
    """
    doc = manifest or SCOPE_MANIFEST
    published = sum(r["publicationState"] == "PUBLISHED" for r in rows)
    debt = sum(bool(set(r["reviewRules"]) & CITATION_DEBT) for r in rows)
    baseline_published = doc["baselinePublishedRemainder"]
    baseline_debt = doc["baselineCitationDebtRemainder"]
    return {
        "campaignVersion": doc["campaignVersion"],
        "scopeManifestBaselineCommit": doc["baselineCommit"],
        "remainderCount": len(rows),
        "publishedRemainderCount": published,
        "draftRemainderCount": len(rows) - published,
        "citationDebtRemainderCount": debt,
        "baselinePublishedRemainder": baseline_published,
        "baselineCitationDebtRemainder": baseline_debt,
        "publishedRemainderDeltaSinceBaseline": published - baseline_published,
        "citationDebtRemainderDeltaSinceBaseline": debt - baseline_debt,
        "clinicalApproval": "NOT_GRANTED",
    }


def selection(repo=REPO, ledger_file=LEDGER, scope=None):
    """Select the campaign remainder and verify it against the committed manifest.

    ``scope`` optionally overrides the module-level manifest scope as
    ``(manifest, initial_ids, remainder_ids, all_ids)``; tests inject a tampered
    copy to prove the membership guards fail closed.
    """
    _manifest, scope_initial, scope_remainder, scope_all = scope or (
        SCOPE_MANIFEST, SCOPE_INITIAL_IDS, SCOPE_REMAINDER_IDS, SCOPE_ALL_IDS)
    ledger, initial, _ = base.inputs(repo=repo, ledger_file=ledger_file)
    excluded = {(r["sourceId"], r["targetId"]) for r in initial}
    if len(excluded) != INITIAL_DIRECTIONAL:
        raise ValueError("Unexpected initial campaign scope — fail closed")
    assert_membership("initialDirectionalPathwayIds", scope_initial, excluded)
    authored = ledger["pathways"]
    if len(authored) != TOTAL_PATHWAYS:
        raise ValueError("Unexpected authored catalog — fail closed")
    authored_keys = {(e["sourceId"], e["targetId"]) for e in authored}
    if len(authored_keys) != TOTAL_PATHWAYS:
        raise ValueError("Original path identities missing/duplicated")
    assert_membership("the full authored pathway inventory", scope_all, authored_keys)

    names = {}
    for path in sorted((repo / "data/conditions").glob("*.json")):
        for row in json.loads(path.read_text(encoding="utf-8-sig"))["conditions"]:
            if row["id"] in names:
                raise ValueError("Duplicate condition label")
            names[row["id"]] = base.query_name(row["name"])
    if len(names) != CATALOG_IDENTITIES:
        raise ValueError("Unreviewed condition catalog change")
    authored_refs = {}
    for path in sorted((repo / "data/knowledge-base").glob("*.json")):
        mapping = json.loads(path.read_text(encoding="utf-8-sig"))
        for r in mapping["suggestions"]:
            key = (mapping["id"], r["conditionId"])
            if key in authored_refs:
                raise ValueError("Duplicate authored pathway")
            authored_refs[key] = r.get("sourceReferences", [])
    if set(authored_refs) != authored_keys:
        raise ValueError("Source-to-claim citation inventory drift")

    remaining = [r for r in authored if (r["sourceId"], r["targetId"]) not in excluded]
    if len(remaining) != REMAINDER_COUNT:
        raise ValueError("Unexpected remainder count")
    remaining_keys = {(r["sourceId"], r["targetId"]) for r in remaining}
    assert_membership("remainderPathwayIds", scope_remainder, remaining_keys)

    def review_priority(row):
        rules = {r["rule"] for r in row["findings"]}
        # Published relationships first. Within a publication tier, favor
        # citation-state flags and ontology-identity debt.
        return (
            0 if row["publicationState"] == "PUBLISHED" else 1,
            0 if rules & CITATION_DEBT else 1,
            0 if "ONTOLOGY_ENDPOINT_IDENTITY_REVIEW" in rules else 1,
            row["sourceId"], row["targetId"],
        )

    ordered = sorted(remaining, key=review_priority)
    # No publication-status or citation-debt assertion here, deliberately.
    # Those counts move whenever a qualified reviewer promotes a verified batch
    # or verifies a reference, which is the campaign working as intended. They
    # are computed by scope_report() below and surfaced for humans to read;
    # only pathway *identity* is a failing guard. Gating the counts is what
    # broke thirteen consecutive scheduled runs from 2026-12-12 onward.
    rows = []
    for r in ordered:
        key = (r["sourceId"], r["targetId"])
        refs = authored_refs[key]
        pmids = sorted({x for ref in refs for x in base.PMID_RE.findall(
            str(ref.get("citation", "")) + " " + str(ref.get("sourceUrl", "")))})
        rows.append({
            "sourceId": key[0], "targetId": key[1],
            "sourceName": names[key[0]], "targetName": names[key[1]],
            "publicationState": r["publicationState"],
            "nexusClassification": r["nexusClassification"],
            "probabilityAlignment": r["vaNexusProbabilityAlignment"],
            "reviewRules": sorted({f["rule"] for f in r["findings"]}),
            "citationPmids": pmids, "citationCount": len(refs),
            "clinicalDisposition": "HUMAN_REVIEW_REQUIRED",
        })
    digest = base.digest([[x["sourceId"], x["targetId"]] for x in rows])
    return ledger, rows, digest


def choose_batch(rows, index):
    if not isinstance(index, int) or not 0 <= index < BATCH_COUNT or len(rows) != REMAINDER_COUNT:
        raise ValueError("Unsafe batch index/count")
    batch = rows[index * BATCH_SIZE:(index + 1) * BATCH_SIZE]
    expected = BATCH_SIZE if index < BATCH_COUNT - 1 else REMAINDER_COUNT - (BATCH_COUNT - 1) * BATCH_SIZE
    if len(batch) != expected or len({(r["sourceId"], r["targetId"]) for r in batch}) != expected:
        raise ValueError("Incomplete or duplicate batch")
    return batch


def selected_index(argument="auto", run_number=None):
    if argument != "auto":
        if not re.fullmatch(r"\d{1,2}", str(argument)):
            raise ValueError("Invalid explicit batch index")
        index = int(argument)
    elif run_number is None:
        index = 0
    else:
        if not re.fullmatch(r"\d{1,12}", str(run_number)) or int(run_number) < 1:
            raise ValueError("Untrusted GitHub run number")
        index = (int(run_number) - 1) % BATCH_COUNT
    if not 0 <= index < BATCH_COUNT:
        raise ValueError("Batch index out of range")
    return index


def run(out=OUT, batch_index=0, client=None, repo=REPO, ledger_file=LEDGER,
        observed_at=None):
    ledger, remainder, selection_digest = selection(repo=repo, ledger_file=ledger_file)
    batch = choose_batch(remainder, batch_index)
    reporting = scope_report(remainder)
    ids = sorted({p for e in batch for p in e["citationPmids"]})
    if len(ids) > base.MAX_PMIDS:
        raise ValueError("Unbounded cited PubMed references")
    articles, discoveries = base.research(
        batch, ids, client or base.NCBI(key=os.environ.get("NCBI_API_KEY")))
    metadata = {
        "campaignScope": "REMAINDER_RESEARCH_ONLY",
        "batchIndex": batch_index,
        "batchCount": BATCH_COUNT,
        "batchSize": BATCH_SIZE,
        "totalRemainder": REMAINDER_COUNT,
        "priorDirectional": INITIAL_DIRECTIONAL,
        "fullInventory": TOTAL_PATHWAYS,
        "selectionDigest": selection_digest,
    }
    doc = {
        "schemaVersion": 1,
        "sourceLedgerId": ledger["runId"],
        "sourceCommit": os.getenv("GITHUB_SHA", ""),
        "observedAt": observed_at or datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "clinicalApproval": "NOT_GRANTED",
        "edges": batch,
        "articles": articles,
        "discoveries": discoveries,
        **metadata,
    }
    doc["runId"] = base.digest(doc)
    summary = base.emit(doc, out)
    (out / "directional-evidence-review.csv").rename(out / "expanded-evidence-review.csv")
    (out / "batch-selection.json").write_text(json.dumps(
        {**metadata, **reporting, "sourceLedgerId": ledger["runId"], "runId": doc["runId"],
         "selected": len(batch), "selectedPublished": sum(
             e["publicationState"] == "PUBLISHED" for e in batch),
         "selectedCitationFlagged": sum(bool(set(e["reviewRules"]) & CITATION_DEBT)
                                       for e in batch),
         "clinicalApproval": "NOT_GRANTED"}, indent=2) + "\n")
    with (out / "report.md").open("a", encoding="utf8") as fp:
        fp.write("\n## Remaining-pathway coverage batch\n\n")
        fp.write(f"- Source inventory: {TOTAL_PATHWAYS}; original high-risk campaign: {INITIAL_DIRECTIONAL}\n")
        fp.write(f"- Remaining review scope: {REMAINDER_COUNT}; batch: {batch_index + 1}/{BATCH_COUNT}\n")
        fp.write(f"- Paths in this batch: {len(batch)}; published paths: "
                 f"{sum(e['publicationState'] == 'PUBLISHED' for e in batch)}\n")
        fp.write(f"- Scope identity: campaign {reporting['campaignVersion']}, manifest baseline "
                 f"{reporting['scopeManifestBaselineCommit']}; membership parity verified against "
                 f"the committed manifest for all {TOTAL_PATHWAYS} pathways.\n")
        fp.write(f"- Current published remainder: {reporting['publishedRemainderCount']} "
                 f"(baseline {reporting['baselinePublishedRemainder']}, "
                 f"delta {reporting['publishedRemainderDeltaSinceBaseline']:+d}). "
                 "Reported, not gated: promotion advances this number by design.\n")
        fp.write(f"- Current citation-debt remainder: {reporting['citationDebtRemainderCount']} "
                 f"(baseline {reporting['baselineCitationDebtRemainder']}, "
                 f"delta {reporting['citationDebtRemainderDeltaSinceBaseline']:+d}). "
                 "Reported, not gated: verifying references lowers this number by design.\n")
        fp.write("- Coverage must be verified against Tiger DEV's distinct stored pathway IDs; "
                 f"workflow success does not imply all {REMAINDER_COUNT} paths have been processed.\n")
        fp.write("- **No medical causal conclusions or individual VA nexus verification.**\n")
    return {**summary, **metadata, "scopeReport": reporting, "selected": len(batch),
            "publishedSelected": sum(e["publicationState"] == "PUBLISHED" for e in batch)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default=str(OUT), type=Path)
    parser.add_argument("--batch-index", default="auto")
    arguments = parser.parse_args()
    try:
        idx = selected_index(arguments.batch_index, os.getenv("GITHUB_RUN_NUMBER"))
        print(json.dumps(run(out=arguments.out, batch_index=idx), sort_keys=True))
    except Exception:
        # No URLs/API keys, patient data or connection strings in failures.
        print("Expanded DEV public research failed; inspect safe review artifacts",
              file=sys.stderr)
        sys.exit(1)
