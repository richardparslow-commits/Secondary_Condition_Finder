#!/usr/bin/env python3
"""Deterministic, offline-checked WAVE-02 candidate triage dossier builder and validator.

Inputs (strictly read-only):
  - docs/research-dev/wave02-primary-source-triage/wave02-triage-plan.json
  - scripts/automation/fixtures/wave02-candidate-triage-decisions.json
  - Optional live retrieval verification input (--reconcile-live):
      /tmp/scf-wave02-research/wave02-pubmed-retrieval.json

Outputs (under docs/research-dev/wave02-primary-source-triage/, zero writes to data/):
  - docs/research-dev/wave02-primary-source-triage/wave02-candidate-triage-dossier.json
  - docs/research-dev/wave02-primary-source-triage/WAVE-02-CANDIDATE-TRIAGE-DOSSIER.md

Governance invariants:
  - Never writes anywhere under data/.
  - Never invokes MedGemma or any LLM (medgemmaQuarantined == True).
  - Never stores abstract bodies (abstractBodiesStored == 0).
  - Clinical, terminology, and regulatory approvals remain NOT_GRANTED; runtimeEligible=False.
"""
import argparse
import json
import sys
from collections import Counter
from pathlib import Path
from typing import Dict, List, Optional, Set

sys.path.insert(0, str(Path(__file__).resolve().parent))
import wave02_evidence_triage as base

ROOT = base.ROOT
STAGING_DIR = base.STAGING_DIR
PLAN_JSON = base.PLAN_JSON
DECISIONS_FIXTURE = ROOT / "scripts/automation/fixtures/wave02-candidate-triage-decisions.json"
DOSSIER_JSON = STAGING_DIR / "wave02-candidate-triage-dossier.json"
DOSSIER_MD = STAGING_DIR / "WAVE-02-CANDIDATE-TRIAGE-DOSSIER.md"

DOSSIER_SCOPE = "WAVE02_CANDIDATE_TRIAGE_DOSSIER_NOT_CLINICAL_VERIFICATION"

DECLARED_STAGING_FILES = [
    "WAVE-02-CANDIDATE-TRIAGE-DOSSIER.md",
    "WAVE-02-TRIAGE-REPORT.md",
    "wave02-candidate-triage-dossier.json",
    "wave02-triage-plan.json",
]

ALLOWED_CONDITION_STATUSES = {
    "ACTIVE_PRIMARY_SOURCE_QUEUE",
    "DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE",
    "REAFFIRM_DEFERRAL_CANDIDATE",
}

ALLOWED_CONDITION_DISPOSITIONS = {
    "FULL_TEXT_REVIEW_REQUIRED",
    "DEFER_INSUFFICIENT_EVIDENCE",
    "DEFER_SCOPE_DISPOSITION",
}

ALLOWED_CASE_DISPOSITIONS = {
    "ACTIVE_FULL_TEXT_QUEUE",
    "CATALOG_GAP_AND_RESECTION_REVIEW",
    "HOLD_REVERSE_DIRECTION_ONLY",
    "DEFER_SCOPE_DISPOSITION_CANDIDATE",
    "DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE",
    "REAFFIRM_DEFER_SCOPE_DISPOSITION",
    "REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE",
}


def _validate_citation_record(cit: dict, kind: str, case_id: str) -> dict:
    pmid = str(cit.get("pmid") or "")
    if not base.PMID_RE.match(pmid):
        raise ValueError(f"Invalid {kind} PMID '{pmid}' in {case_id}")
    if "abstract" in cit or "abstractText" in cit:
        raise ValueError(f"Abstract body forbidden in {case_id} PMID {pmid}")
    pmcid = cit.get("pmcid")
    if pmcid is not None and not base.PMCID_RE.match(str(pmcid)):
        raise ValueError(f"Invalid PMCID '{pmcid}' on PMID {pmid}")
    reason_key = "triageNote" if kind == "prioritized" else "exclusionReason"
    reason_val = str(cit.get(reason_key) or "").strip()
    if not reason_val:
        raise ValueError(f"Missing {reason_key} on {kind} PMID {pmid} in {case_id}")
    return {
        "pmid": pmid,
        "pmcid": pmcid,
        "doi": cit.get("doi"),
        "title": str(cit.get("title") or "").strip(),
        "journal": str(cit.get("journal") or "").strip(),
        "pubDate": str(cit.get("pubDate") or "").strip(),
        "pubTypes": sorted(str(t).strip() for t in (cit.get("pubTypes") or []) if str(t).strip()),
        "pubmedUrl": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
        "pmcUrl": f"https://pmc.ncbi.nlm.nih.gov/articles/{pmcid}/" if pmcid else None,
        reason_key: reason_val,
    }


def build_dossier(
    plan_path: Path = PLAN_JSON,
    decisions_path: Path = DECISIONS_FIXTURE,
) -> dict:
    plan = json.loads(plan_path.read_text(encoding="utf8"))
    expected_plan = base.build_offline_plan()
    if plan["planSha256"] != expected_plan["planSha256"]:
        raise ValueError("wave02-triage-plan.json SHA-256 does not match deterministic plan")

    decisions = json.loads(decisions_path.read_text(encoding="utf8"))
    if decisions.get("waveId") != base.EXPECTED_WAVE_ID:
        raise ValueError(f"Unexpected waveId in decisions fixture: {decisions.get('waveId')}")
    if decisions.get("sourcePlanSha256") != plan["planSha256"]:
        raise ValueError("Decisions fixture sourcePlanSha256 drifted from current WAVE-02 plan")
    if (
        decisions.get("clinicalApproval") != "NOT_GRANTED"
        or decisions.get("terminologyApproval") != "NOT_GRANTED"
        or decisions.get("regulatoryApproval") != "NOT_GRANTED"
        or decisions.get("automatedMedicalApprovals") != 0
        or decisions.get("runtimeEligible") is not False
        or decisions.get("medgemmaQuarantined") is not True
        or decisions.get("abstractBodiesStored") != 0
    ):
        raise ValueError("Decisions fixture violated fail-closed governance locks")

    plan_conds = {c["scfId"]: c for c in plan["conditions"]}
    plan_cases = {c["caseId"]: c for c in plan["cases"]}

    cond_decisions = decisions.get("conditions") or []
    if {c["scfId"] for c in cond_decisions} != set(plan_conds.keys()) or len(cond_decisions) != len(
        plan_conds
    ):
        raise ValueError("Decisions conditions must cover exact 8 WAVE-02 conditions")

    conditions_out = []
    cond_status_counts: Counter = Counter()
    cond_disp_counts: Counter = Counter()
    for c in sorted(cond_decisions, key=lambda x: x["scfId"]):
        if c["triageStatus"] not in ALLOWED_CONDITION_STATUSES:
            raise ValueError(f"Invalid condition triageStatus on {c['scfId']}: {c['triageStatus']}")
        if c["recommendedDisposition"] not in ALLOWED_CONDITION_DISPOSITIONS:
            raise ValueError(
                f"Invalid condition recommendedDisposition on {c['scfId']}: {c['recommendedDisposition']}"
            )
        p = plan_conds[c["scfId"]]
        cond_status_counts[c["triageStatus"]] += 1
        cond_disp_counts[c["recommendedDisposition"]] += 1
        conditions_out.append(
            {
                "scfId": c["scfId"],
                "preferredName": p["preferredName"],
                "kbFileSha256": p["kbFileSha256"],
                "triageMode": p["triageMode"],
                "triageStatus": c["triageStatus"],
                "recommendedDisposition": c["recommendedDisposition"],
                "summaryRationale": str(c["summaryRationale"]).strip(),
                "clinicalApproval": "NOT_GRANTED",
                "terminologyApproval": "NOT_GRANTED",
                "regulatoryApproval": "NOT_GRANTED",
                "runtimeEligible": False,
            }
        )

    case_decisions = decisions.get("cases") or []
    if {c["caseId"] for c in case_decisions} != set(plan_cases.keys()) or len(case_decisions) != len(
        plan_cases
    ):
        raise ValueError("Decisions cases must cover exact 20 WAVE-02 planned cases")

    cases_out = []
    case_disp_counts: Counter = Counter()
    unique_prioritized_pmids: Set[str] = set()
    unique_excluded_pmids: Set[str] = set()
    unique_prioritized_pmcids: Set[str] = set()
    total_prioritized_slots = 0
    total_excluded_slots = 0

    for c in sorted(case_decisions, key=lambda x: x["caseId"]):
        cid = c["caseId"]
        p = plan_cases[cid]
        if c["sourceScfId"] != p["sourceScfId"] or c["targetScfId"] != p["targetScfId"]:
            raise ValueError(f"Pair mismatch on {cid}")
        if c["caseDisposition"] not in ALLOWED_CASE_DISPOSITIONS:
            raise ValueError(f"Invalid caseDisposition on {cid}: {c['caseDisposition']}")
        if c["provisionalDirectionality"] not in base.ALLOWED_DIRECTIONALITY_CLASSES:
            raise ValueError(
                f"Invalid provisionalDirectionality on {cid}: {c['provisionalDirectionality']}"
            )

        prio = [_validate_citation_record(x, "prioritized", cid) for x in c["prioritizedCitations"]]
        excl = [_validate_citation_record(x, "excluded", cid) for x in c["excludedCitations"]]

        prio_ids = {x["pmid"] for x in prio}
        excl_ids = {x["pmid"] for x in excl}
        if len(prio_ids) != len(prio) or len(excl_ids) != len(excl):
            raise ValueError(f"Duplicate PMID within prioritized or excluded list in {cid}")
        overlap = prio_ids & excl_ids
        if overlap:
            raise ValueError(f"Overlapping prioritized/excluded PMIDs in {cid}: {sorted(overlap)}")
        if len(prio) + len(excl) != int(c["retainedCitationCount"]):
            raise ValueError(f"Triaged citation count mismatch on {cid}")

        for x in prio:
            unique_prioritized_pmids.add(x["pmid"])
            if x["pmcid"]:
                unique_prioritized_pmcids.add(x["pmcid"])
        for x in excl:
            unique_excluded_pmids.add(x["pmid"])
        total_prioritized_slots += len(prio)
        total_excluded_slots += len(excl)
        case_disp_counts[c["caseDisposition"]] += 1

        entry = {
            "caseId": cid,
            "sourceScfId": p["sourceScfId"],
            "sourcePreferredName": p["sourcePreferredName"],
            "targetScfId": p["targetScfId"],
            "targetPreferredName": p["targetPreferredName"],
            "triageMode": p["triageMode"],
            "totalPubmedHits": int(c["totalPubmedHits"]),
            "retainedCitationCount": int(c["retainedCitationCount"]),
            "prioritizedCount": len(prio),
            "excludedCount": len(excl),
            "caseDisposition": c["caseDisposition"],
            "provisionalDirectionality": c["provisionalDirectionality"],
            "triageRationale": str(c["triageRationale"]).strip(),
            "prioritizedCitations": prio,
            "excludedCitations": excl,
            "clinicalApproval": "NOT_GRANTED",
            "runtimeEligible": False,
        }
        entry["caseSha256"] = base.sha(entry)
        cases_out.append(entry)

    core = {
        "schemaVersion": 1,
        "artifact": "wave02-candidate-triage-dossier",
        "waveId": base.EXPECTED_WAVE_ID,
        "waveLabel": "Auditory & Special Senses (part 1 of 2)",
        "scope": DOSSIER_SCOPE,
        "generator": "scripts/automation/wave02_candidate_dossier.py",
        "sourcePlanSha256": plan["planSha256"],
        "sourceRetrievalRunSha256": decisions["sourceRetrievalRunSha256"],
        "sourceRetrievalUtc": decisions["sourceRetrievalUtc"],
        "clinicalApproval": "NOT_GRANTED",
        "terminologyApproval": "NOT_GRANTED",
        "regulatoryApproval": "NOT_GRANTED",
        "automatedMedicalApprovals": 0,
        "runtimeEligible": False,
        "medgemmaQuarantined": True,
        "abstractBodiesStored": 0,
        "dataTreeUntouched": True,
        "inputHashes": {
            "wave02TriagePlanSha256": base.file_sha(plan_path),
            "wave02CandidateDecisionsSha256": base.file_sha(decisions_path),
        },
        "summary": {
            "waveConditions": len(conditions_out),
            "casesTriaged": len(cases_out),
            "totalRetrievedCitationSlots": total_prioritized_slots + total_excluded_slots,
            "prioritizedCitationSlots": total_prioritized_slots,
            "excludedCitationSlots": total_excluded_slots,
            "uniquePrioritizedPmids": len(unique_prioritized_pmids),
            "uniquePrioritizedPmcids": len(unique_prioritized_pmcids),
            "uniqueExcludedPmids": len(unique_excluded_pmids),
            "uniqueTriagedPmidsTotal": len(unique_prioritized_pmids | unique_excluded_pmids),
            "conditionsByStatus": dict(sorted(cond_status_counts.items())),
            "conditionsByDisposition": dict(sorted(cond_disp_counts.items())),
            "casesByDisposition": dict(sorted(case_disp_counts.items())),
        },
        "conditions": conditions_out,
        "cases": cases_out,
    }
    return {**core, "dossierSha256": base.sha(core)}


def reconcile_with_live_retrieval(
    live_json_path: Path,
    dossier: Optional[dict] = None,
    require_matching_run_sha: bool = True,
) -> dict:
    live = base.validate_retrieval_artifact(live_json_path)
    doc = dossier if dossier is not None else build_dossier()
    if require_matching_run_sha and live["runSha256"] != doc["sourceRetrievalRunSha256"]:
        raise ValueError(
            f"Live runSha256 mismatch: live={live['runSha256']} vs dossier={doc['sourceRetrievalRunSha256']}"
        )
    live_by_case = {c["caseId"]: c for c in live["cases"]}
    for case in doc["cases"]:
        cid = case["caseId"]
        lc = live_by_case.get(cid)
        if lc is None:
            raise ValueError(f"Case missing from live retrieval: {cid}")
        live_pmids = {cit["pmid"] for cit in lc.get("citations") or []}
        dossier_pmids = {
            cit["pmid"]
            for cit in (case["prioritizedCitations"] + case["excludedCitations"])
        }
        invented = dossier_pmids - live_pmids
        if invented:
            raise ValueError(f"Dossier contains ungrounded/invented PMID(s) in {cid}: {sorted(invented)}")
        missing = live_pmids - dossier_pmids
        if missing:
            raise ValueError(f"Live retrieval PMID(s) untriaged in dossier for {cid}: {sorted(missing)}")
    return doc


def render_dossier_markdown(doc: dict) -> str:
    s = doc["summary"]
    lines = [
        "# Step 7 `WAVE-02` Candidate Triage Dossier (Auditory & Special Senses, Part 1 of 2)",
        "",
        f"- **Dossier SHA-256:** `{doc['dossierSha256']}`",
        f"- **Pinned Plan SHA-256:** `{doc['sourcePlanSha256']}`",
        f"- **Reconciled Live NCBI Run SHA-256:** `{doc['sourceRetrievalRunSha256']}` (`{doc['sourceRetrievalUtc']}`)",
        f"- **Totals:** `{s['waveConditions']}` conditions, `{s['casesTriaged']}` cases, `{s['totalRetrievedCitationSlots']}` retrieved slots (`{s['uniqueTriagedPmidsTotal']}` unique PMIDs) -> **`{s['uniquePrioritizedPmids']}` unique prioritized PMIDs** (`{s['uniquePrioritizedPmcids']}` with PMC full text) and **`{s['uniqueExcludedPmids']}` unique excluded PMIDs**.",
        "- **Governance & Isolation:** `clinicalApproval: \"NOT_GRANTED\"`, `terminologyApproval: \"NOT_GRANTED\"`, `regulatoryApproval: \"NOT_GRANTED\"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false`, `abstractBodiesStored: 0`, zero writes under `data/`.",
        "",
        "## Condition-Level Triage Dispositions (`8` Conditions)",
        "",
        "| `scfId` | Mode | Triage Status | Recommended Disposition | Rationale |",
        "| --- | --- | --- | --- | --- |",
    ]
    for c in doc["conditions"]:
        lines.append(
            f"| `{c['scfId']}` | `{c['triageMode']}` | `{c['triageStatus']}` | "
            f"`{c['recommendedDisposition']}` | {c['summaryRationale']} |"
        )

    lines.extend(
        [
            "",
            "## Case-Level Triage Matrix (`20` Cases)",
            "",
            "| Case | Source (`A`) | Target (`B`) | Hits / Retained | Prioritized | Excluded | Disposition |",
            "| --- | --- | --- | ---: | ---: | ---: | --- |",
        ]
    )
    for c in doc["cases"]:
        lines.append(
            f"| `{c['caseId']}` | `{c['sourceScfId']}` | `{c['targetScfId']}` | "
            f"{c['totalPubmedHits']} / {c['retainedCitationCount']} | {c['prioritizedCount']} | "
            f"{c['excludedCount']} | `{c['caseDisposition']}` |"
        )

    lines.extend(
        [
            "",
            "## Prioritized Full-Text Review Queue",
            "",
            "| Case | Pair | PMID | PMCID | Year / Journal | Triage Focus |",
            "| --- | --- | --- | --- | --- | --- |",
        ]
    )
    for c in doc["cases"]:
        for cit in c["prioritizedCitations"]:
            pmc = cit["pmcid"] or "—"
            lines.append(
                f"| `{c['caseId']}` | `{c['sourceScfId']} -> {c['targetScfId']}` | "
                f"`{cit['pmid']}` | `{pmc}` | {cit['pubDate']} ({cit['journal']}) | {cit['triageNote']} |"
            )

    lines.extend(
        [
            "",
            "## Reproducible Verification",
            "",
            "```sh",
            "python3 scripts/automation/wave02_candidate_dossier.py --check",
            "python3 scripts/automation/wave02_candidate_dossier.py --reconcile-live /tmp/scf-wave02-research/wave02-pubmed-retrieval.json",
            "python3 -m unittest tests/test_wave02_candidate_dossier.py -v",
            "```",
            "",
        ]
    )
    return "\n".join(lines)


def write_dossier(doc: dict, out_dir: Path = STAGING_DIR) -> None:
    base.assert_safe_output_path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "wave02-candidate-triage-dossier.json").write_text(
        json.dumps(doc, indent=2, ensure_ascii=False) + "\n", encoding="utf8"
    )
    (out_dir / "WAVE-02-CANDIDATE-TRIAGE-DOSSIER.md").write_text(
        render_dossier_markdown(doc), encoding="utf8"
    )


def check_dossier(out_dir: Path = STAGING_DIR) -> dict:
    base.check_offline_plan(out_dir)
    doc = build_dossier()
    expected_json = json.dumps(doc, indent=2, ensure_ascii=False) + "\n"
    expected_md = render_dossier_markdown(doc)
    json_path = out_dir / "wave02-candidate-triage-dossier.json"
    md_path = out_dir / "WAVE-02-CANDIDATE-TRIAGE-DOSSIER.md"
    if not json_path.exists() or not md_path.exists():
        raise FileNotFoundError(f"Missing committed WAVE-02 dossier files in {out_dir}")
    actual = sorted(p.name for p in out_dir.iterdir())
    if actual != DECLARED_STAGING_FILES:
        raise ValueError(f"Unexpected file set in {out_dir}: {actual}")
    if json_path.read_text(encoding="utf8") != expected_json:
        raise ValueError("wave02-candidate-triage-dossier.json drifted from deterministic build")
    if md_path.read_text(encoding="utf8") != expected_md:
        raise ValueError("WAVE-02-CANDIDATE-TRIAGE-DOSSIER.md drifted from deterministic build")
    return doc


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="Verify committed WAVE-02 dossier byte-for-byte (default)")
    mode.add_argument("--build", action="store_true", help="Regenerate committed WAVE-02 candidate dossier")
    mode.add_argument("--reconcile-live", type=Path, help="Reconcile dossier PMIDs against a live retrieval JSON")
    args = parser.parse_args(argv)

    if args.build:
        doc = build_dossier()
        write_dossier(doc)
        s = doc["summary"]
        print(
            f"Wrote WAVE-02 candidate triage dossier ({s['casesTriaged']} cases, "
            f"{s['uniquePrioritizedPmids']} prioritized PMIDs, {s['uniqueExcludedPmids']} excluded PMIDs, "
            f"sha={doc['dossierSha256'][:12]})"
        )
        return 0
    if args.reconcile_live:
        doc = reconcile_with_live_retrieval(args.reconcile_live)
        s = doc["summary"]
        print(
            f"RECONCILED WAVE-02 dossier against live retrieval ({s['totalRetrievedCitationSlots']} slots, "
            f"0 invented PMIDs, 0 untriaged PMIDs, sha={doc['dossierSha256'][:12]})"
        )
        return 0

    doc = check_dossier()
    s = doc["summary"]
    print(
        f"OK WAVE-02 candidate triage dossier matches byte-for-byte ({s['casesTriaged']} cases, "
        f"{s['uniquePrioritizedPmids']} prioritized PMIDs, {s['uniqueExcludedPmids']} excluded PMIDs, "
        f"sha={doc['dossierSha256'][:12]})"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
