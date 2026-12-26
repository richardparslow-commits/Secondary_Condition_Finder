#!/usr/bin/env python3
"""Deterministic, offline-checked WAVE-01 candidate triage dossier builder and validator.

Inputs (strictly read-only):
  - docs/research-dev/wave01-primary-source-triage/wave01-triage-plan.json
  - scripts/automation/fixtures/wave01-candidate-triage-decisions.json
  - Optional live retrieval verification input (--reconcile-live):
      /tmp/scf-wave01-research/wave01-pubmed-retrieval.json

Outputs (under docs/research-dev/wave01-primary-source-triage/, zero writes to data/):
  - docs/research-dev/wave01-primary-source-triage/wave01-candidate-triage-dossier.json
  - docs/research-dev/wave01-primary-source-triage/WAVE-01-CANDIDATE-TRIAGE-DOSSIER.md

Governance invariants:
  - Never writes anywhere under data/.
  - Never invokes MedGemma or any LLM (medgemmaQuarantined == True).
  - Never stores abstract bodies (abstractBodiesStored == 0).
  - Clinical, terminology, and regulatory approvals remain NOT_GRANTED; runtimeEligible remains False.
"""
import argparse
import json
import sys
from collections import Counter
from pathlib import Path
from typing import Optional

sys.path.insert(0, str(Path(__file__).resolve().parent))
import wave01_evidence_triage as base

ROOT = base.ROOT
STAGING_DIR = base.STAGING_DIR
PLAN_JSON = base.PLAN_JSON
DECISIONS_FIXTURE = ROOT / "scripts/automation/fixtures/wave01-candidate-triage-decisions.json"
DOSSIER_JSON = STAGING_DIR / "wave01-candidate-triage-dossier.json"
DOSSIER_MD = STAGING_DIR / "WAVE-01-CANDIDATE-TRIAGE-DOSSIER.md"

DOSSIER_SCOPE = "WAVE01_CANDIDATE_TRIAGE_DOSSIER_NOT_CLINICAL_VERIFICATION"

DECLARED_STAGING_FILES = [
    "WAVE-01-CANDIDATE-TRIAGE-DOSSIER.md",
    "WAVE-01-TRIAGE-REPORT.md",
    "wave01-candidate-triage-dossier.json",
    "wave01-triage-plan.json",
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

ALLOWED_READING_PRIORITIES = {
    "P1_OPEN_PMC",
    "P1_NON_PMC",
    "P2_CONFIRMATION_CHECK",
}

ALLOWED_EXCLUSION_REASONS = {
    "REVERSE_DIRECTION_ONLY",
    "OFF_TARGET_NOISE",
    "CONFOUNDED_PRIMARY_ETIOLOGY",
    "CASE_REPORT_OR_SERIES_ONLY",
    "PEDIATRIC_POPULATION_ONLY",
    "NARRATIVE_REVIEW_OR_UNQUANTIFIED",
    "CONSTITUTIVE_PROXIMITY",
}


def _validate_citation_id(pmid, pmcid, label: str) -> None:
    if not isinstance(pmid, str) or not base.PMID_RE.fullmatch(pmid):
        raise ValueError(f"Invalid PMID in {label}: {pmid!r}")
    if pmcid is not None and (not isinstance(pmcid, str) or not base.PMCID_RE.fullmatch(pmcid)):
        raise ValueError(f"Invalid PMCID in {label}: {pmcid!r}")


def load_dossier_inputs(
    plan_path: Path = PLAN_JSON,
    decisions_path: Path = DECISIONS_FIXTURE,
):
    plan = json.loads(plan_path.read_text(encoding="utf8"))
    plan_body = {k: v for k, v in plan.items() if k != "planSha256"}
    if (
        plan.get("schemaVersion") != 1
        or plan.get("waveId") != base.EXPECTED_WAVE_ID
        or plan.get("clinicalApproval") != "NOT_GRANTED"
        or plan.get("runtimeEligible") is not False
        or plan.get("planSha256") != base.sha(plan_body)
    ):
        raise ValueError("Committed wave01-triage-plan.json failed integrity or governance verification")

    decisions = json.loads(decisions_path.read_text(encoding="utf8"))
    if (
        decisions.get("schemaVersion") != 1
        or decisions.get("waveId") != base.EXPECTED_WAVE_ID
        or decisions.get("reviewPurpose") != DOSSIER_SCOPE
        or decisions.get("planSha256") != plan["planSha256"]
        or decisions.get("clinicalApproval") != "NOT_GRANTED"
        or decisions.get("terminologyApproval") != "NOT_GRANTED"
        or decisions.get("regulatoryApproval") != "NOT_GRANTED"
        or decisions.get("automatedMedicalApprovals") != 0
        or decisions.get("runtimeEligible") is not False
        or decisions.get("abstractBodiesStored") != 0
        or decisions.get("medgemmaQuarantined") is not True
    ):
        raise ValueError("WAVE-01 candidate triage decisions fixture failed fail-closed validation")

    plan_conds = {c["scfId"]: c for c in plan["conditions"]}
    plan_cases = {(c["sourceId"], c["targetId"]): c for c in plan["cases"]}

    cond_decisions = {}
    for cond in decisions.get("conditions", []):
        scf_id = cond.get("scfId")
        if scf_id not in plan_conds or scf_id in cond_decisions:
            raise ValueError(f"Invalid or duplicate condition in decisions fixture: {scf_id}")
        if cond.get("conditionTriageStatus") not in ALLOWED_CONDITION_STATUSES:
            raise ValueError(f"Invalid conditionTriageStatus on {scf_id}: {cond.get('conditionTriageStatus')}")
        if cond.get("recommendedDisposition") not in ALLOWED_CONDITION_DISPOSITIONS:
            raise ValueError(f"Invalid recommendedDisposition on {scf_id}: {cond.get('recommendedDisposition')}")
        if not isinstance(cond.get("rationale"), str) or not 30 <= len(cond["rationale"]) <= 450:
            raise ValueError(f"Invalid rationale on {scf_id}")
        cond_decisions[scf_id] = cond

    if set(cond_decisions) != set(plan_conds):
        raise ValueError("Decisions fixture conditions do not match exact WAVE-01 condition set")

    case_decisions = {}
    for case in decisions.get("cases", []):
        pair = (case.get("sourceId"), case.get("targetId"))
        if pair not in plan_cases or pair in case_decisions:
            raise ValueError(f"Invalid or duplicate pair in decisions fixture: {pair}")
        disp = case.get("triageDisposition")
        if disp not in ALLOWED_CASE_DISPOSITIONS:
            raise ValueError(f"Invalid triageDisposition on {pair}: {disp}")
        notes = case.get("triageNotes")
        if not isinstance(notes, str) or not 30 <= len(notes) <= 450:
            raise ValueError(f"Invalid triageNotes on {pair}")

        seen_pmids = set()
        prioritized = case.get("prioritizedReading", [])
        excluded = case.get("excludedRecords", [])
        if not isinstance(prioritized, list) or not isinstance(excluded, list):
            raise ValueError(f"Reading/excluded lists must be arrays on {pair}")

        for rec in prioritized:
            _validate_citation_id(rec.get("pmid"), rec.get("pmcid"), f"{pair} prioritizedReading")
            if rec["pmid"] in seen_pmids:
                raise ValueError(f"Duplicate PMID within {pair}: {rec['pmid']}")
            if rec.get("readingPriority") not in ALLOWED_READING_PRIORITIES:
                raise ValueError(f"Invalid readingPriority on {pair} {rec['pmid']}: {rec.get('readingPriority')}")
            if rec["readingPriority"] == "P1_OPEN_PMC" and not rec.get("pmcid"):
                raise ValueError(f"P1_OPEN_PMC requires a valid PMCID on {pair} {rec['pmid']}")
            if not isinstance(rec.get("studyDesignTag"), str) or not rec["studyDesignTag"].strip():
                raise ValueError(f"Missing studyDesignTag on {pair} {rec['pmid']}")
            if not isinstance(rec.get("reviewPrompt"), str) or not 20 <= len(rec["reviewPrompt"]) <= 320:
                raise ValueError(f"Invalid reviewPrompt on {pair} {rec['pmid']}")
            seen_pmids.add(rec["pmid"])

        for rec in excluded:
            _validate_citation_id(rec.get("pmid"), rec.get("pmcid"), f"{pair} excludedRecords")
            if rec["pmid"] in seen_pmids:
                raise ValueError(f"PMID appears in both prioritized and excluded or duplicated on {pair}: {rec['pmid']}")
            if rec.get("exclusionReason") not in ALLOWED_EXCLUSION_REASONS:
                raise ValueError(f"Invalid exclusionReason on {pair} {rec['pmid']}: {rec.get('exclusionReason')}")
            if not isinstance(rec.get("note"), str) or not 15 <= len(rec["note"]) <= 320:
                raise ValueError(f"Invalid exclusion note on {pair} {rec['pmid']}")
            seen_pmids.add(rec["pmid"])

        if disp == "HOLD_REVERSE_DIRECTION_ONLY":
            if prioritized:
                raise ValueError(f"HOLD_REVERSE_DIRECTION_ONLY must have zero prioritizedReading on {pair}")
            if not any(r["exclusionReason"] == "REVERSE_DIRECTION_ONLY" for r in excluded):
                raise ValueError(f"HOLD_REVERSE_DIRECTION_ONLY requires at least one REVERSE_DIRECTION_ONLY exclusion on {pair}")

        if disp in ("REAFFIRM_DEFER_SCOPE_DISPOSITION", "REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE", "DEFER_SCOPE_DISPOSITION_CANDIDATE"):
            if prioritized:
                raise ValueError(f"Deferral disposition {disp} must have zero prioritizedReading on {pair}")

        case_decisions[pair] = case

    if set(case_decisions) != set(plan_cases):
        raise ValueError("Decisions fixture cases do not match exact WAVE-01 19-pair set")

    return {
        "plan": plan,
        "decisions": decisions,
        "plan_conds": plan_conds,
        "plan_cases": plan_cases,
        "cond_decisions": cond_decisions,
        "case_decisions": case_decisions,
        "input_hashes": {
            "wave01TriagePlanSha256": base.file_sha(plan_path),
            "wave01CandidateDecisionsSha256": base.file_sha(decisions_path),
        },
    }


def build_dossier(inputs=None) -> dict:
    ctx = inputs or load_dossier_inputs()
    plan = ctx["plan"]
    decisions = ctx["decisions"]
    plan_conds = ctx["plan_conds"]
    plan_cases = ctx["plan_cases"]
    cond_decisions = ctx["cond_decisions"]
    case_decisions = ctx["case_decisions"]

    conditions_out = []
    for scf_id in sorted(plan_conds):
        pcond = plan_conds[scf_id]
        dcond = cond_decisions[scf_id]
        pair_rows = [v for (src, _), v in case_decisions.items() if src == scf_id]
        prioritized_pmids = {r["pmid"] for row in pair_rows for r in row["prioritizedReading"]}
        prioritized_pmcids = {r["pmcid"] for row in pair_rows for r in row["prioritizedReading"] if r["pmcid"]}
        excluded_pmids = {r["pmid"] for row in pair_rows for r in row["excludedRecords"]}
        reverse_count = sum(
            1
            for row in pair_rows
            for r in row["excludedRecords"]
            if r["exclusionReason"] == "REVERSE_DIRECTION_ONLY"
        )
        conditions_out.append(
            {
                "scfId": scf_id,
                "preferredName": pcond["preferredName"],
                "bodySystem": pcond["bodySystem"],
                "graphAnchorRole": pcond["graphAnchorRole"],
                "kbFileSha256": pcond["kbFileSha256"],
                "triageMode": pcond["triageMode"],
                "priorDeferralDate": pcond["priorDeferralDate"],
                "terminologyAlerts": list(pcond["terminologyAlerts"]),
                "conditionTriageStatus": dcond["conditionTriageStatus"],
                "recommendedDisposition": dcond["recommendedDisposition"],
                "rationale": dcond["rationale"],
                "plannedQueryCount": pcond["plannedQueryCount"],
                "uniquePrioritizedPmids": len(prioritized_pmids),
                "uniquePrioritizedPmcids": len(prioritized_pmcids),
                "uniqueExcludedPmids": len(excluded_pmids),
                "reverseDirectionExclusions": reverse_count,
                "clinicalApproval": "NOT_GRANTED",
                "runtimeEligible": False,
            }
        )

    cases_out = []
    unique_reading_pmids = set()
    unique_reading_pmcids = set()
    unique_excluded_pmids = set()
    disposition_counts = Counter()
    exclusion_counts = Counter()

    for pair in sorted(plan_cases):
        pcase = plan_cases[pair]
        dcase = case_decisions[pair]
        disposition_counts[dcase["triageDisposition"]] += 1

        reading_out = []
        for rec in sorted(dcase["prioritizedReading"], key=lambda r: (r["readingPriority"], r["pmid"])):
            unique_reading_pmids.add(rec["pmid"])
            if rec["pmcid"]:
                unique_reading_pmcids.add(rec["pmcid"])
            reading_out.append(
                {
                    "pmid": rec["pmid"],
                    "pmcid": rec["pmcid"],
                    "pubmedUrl": f"https://pubmed.ncbi.nlm.nih.gov/{rec['pmid']}/",
                    "pmcUrl": f"https://pmc.ncbi.nlm.nih.gov/articles/{rec['pmcid']}/" if rec["pmcid"] else None,
                    "readingPriority": rec["readingPriority"],
                    "studyDesignTag": rec["studyDesignTag"],
                    "reviewPrompt": rec["reviewPrompt"],
                    "fullTextReviewed": False,
                    "abstractRetainedInArtifact": False,
                }
            )

        excluded_out = []
        for rec in sorted(dcase["excludedRecords"], key=lambda r: (r["exclusionReason"], r["pmid"])):
            unique_excluded_pmids.add(rec["pmid"])
            exclusion_counts[rec["exclusionReason"]] += 1
            excluded_out.append(
                {
                    "pmid": rec["pmid"],
                    "pmcid": rec["pmcid"],
                    "pubmedUrl": f"https://pubmed.ncbi.nlm.nih.gov/{rec['pmid']}/",
                    "exclusionReason": rec["exclusionReason"],
                    "note": rec["note"],
                    "fullTextReviewed": False,
                    "abstractRetainedInArtifact": False,
                }
            )

        row_body = {
            "sourceId": pcase["sourceId"],
            "sourcePreferredName": pcase["sourcePreferredName"],
            "targetId": pcase["targetId"],
            "targetPreferredName": pcase["targetPreferredName"],
            "targetRelationshipCohort": pcase["targetRelationshipCohort"],
            "queryMode": pcase["queryMode"],
            "constitutiveProximityRisk": pcase["constitutiveProximityRisk"],
            "planRowSha256": pcase["rowSha256"],
            "triageDisposition": dcase["triageDisposition"],
            "catalogGapFlag": dcase["catalogGapFlag"],
            "triageNotes": dcase["triageNotes"],
            "prioritizedReading": reading_out,
            "excludedRecords": excluded_out,
            "directionalityClassification": "NOT_ASSESSED",
            "medicalClaimVerification": "NOT_ASSESSED",
            "individualVaNexusAssessment": "NOT_ASSESSED",
            "publicationAuthorization": "NOT_GRANTED",
            "humanReviewerDecision": "PENDING",
            "medgemmaUsed": False,
        }
        row_body["rowSha256"] = base.sha(row_body)
        cases_out.append(row_body)

    doc = {
        "schemaVersion": 1,
        "artifact": "wave01-candidate-triage-dossier",
        "waveId": base.EXPECTED_WAVE_ID,
        "scope": DOSSIER_SCOPE,
        "generator": "scripts/automation/wave01_candidate_dossier.py",
        "planSha256": plan["planSha256"],
        "sourceRetrievalRunSha256": decisions["sourceRetrievalRunSha256"],
        "sourceRetrievalUtc": decisions["sourceRetrievalUtc"],
        "sealedStep7Untouched": True,
        "dataTreeUntouched": True,
        "clinicalApproval": "NOT_GRANTED",
        "terminologyApproval": "NOT_GRANTED",
        "regulatoryApproval": "NOT_GRANTED",
        "automatedMedicalApprovals": 0,
        "publicationChanges": 0,
        "runtimeEligible": False,
        "abstractBodiesStored": 0,
        "medgemmaQuarantined": True,
        "inputHashes": ctx["input_hashes"],
        "summary": {
            "wave01Conditions": len(conditions_out),
            "casesTriaged": len(cases_out),
            "uniquePrioritizedPmids": len(unique_reading_pmids),
            "uniquePrioritizedPmcids": len(unique_reading_pmcids),
            "uniqueExcludedPmids": len(unique_excluded_pmids),
            "reverseDirectionExclusionEntries": exclusion_counts.get("REVERSE_DIRECTION_ONLY", 0),
            "offTargetNoiseExclusionEntries": exclusion_counts.get("OFF_TARGET_NOISE", 0),
            "dispositionCounts": dict(sorted(disposition_counts.items())),
            "exclusionReasonCounts": dict(sorted(exclusion_counts.items())),
        },
        "conditions": conditions_out,
        "cases": cases_out,
    }
    doc["dossierSha256"] = base.sha(doc)
    return doc


def render_dossier_markdown(dossier: dict) -> str:
    s = dossier["summary"]
    lines = [
        "# WAVE-01 Candidate Primary-Source Triage Dossier (Unreviewed)",
        "",
        "- **Wave:** `WAVE-01` (`7` no-suggestion conditions, `19` candidate pairs)",
        f"- **Dossier SHA-256:** `{dossier['dossierSha256']}`",
        f"- **Pinned Plan SHA-256:** `{dossier['planSha256']}`",
        f"- **Source Live Retrieval SHA-256:** `{dossier['sourceRetrievalRunSha256']}` (`{dossier['sourceRetrievalUtc']}`)",
        f"- **Reading Queue:** `{s['uniquePrioritizedPmids']}` unique prioritized PMIDs (`{s['uniquePrioritizedPmcids']}` open PMC full-text IDs); `{s['uniqueExcludedPmids']}` unique excluded PMIDs (`{s['reverseDirectionExclusionEntries']}` reverse-direction traps, `{s['offTargetNoiseExclusionEntries']}` off-target noise drops)",
        "- **Governance posture:** `clinicalApproval: \"NOT_GRANTED\"`, `terminologyApproval: \"NOT_GRANTED\"`, `regulatoryApproval: \"NOT_GRANTED\"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false`, `abstractBodiesStored: 0`, `medgemmaQuarantined: true`",
        "- **Isolation:** Zero writes anywhere under `data/` (preserving `data/conditions/`, `data/knowledge-base/`, `data/research/step7-no-suggestion-cohort/`, and the frozen catalog-admission baseline).",
        "",
        "## Condition Triage Summary",
        "",
        "| `scfId` | Body System | Triage Status | Recommended Disposition | Prioritized PMIDs (PMC) | Excluded PMIDs | Rationale |",
        "| --- | --- | --- | --- | ---: | ---: | --- |",
    ]
    for c in dossier["conditions"]:
        lines.append(
            f"| `{c['scfId']}` | {c['bodySystem']} | `{c['conditionTriageStatus']}` | `{c['recommendedDisposition']}` | "
            f"{c['uniquePrioritizedPmids']} ({c['uniquePrioritizedPmcids']}) | {c['uniqueExcludedPmids']} | {c['rationale']} |"
        )

    lines.extend(
        [
            "",
            "## Prioritized Primary-Source Full-Text Reading Queue (`fullTextReviewed: false`)",
            "",
            "| Source (`A`) | Target (`B`) | Disposition | Priority | PMID | PMCID | Study Design | Review Focus |",
            "| --- | --- | --- | --- | --- | --- | --- | --- |",
        ]
    )
    for row in dossier["cases"]:
        for rec in row["prioritizedReading"]:
            pmcid = f"`{rec['pmcid']}`" if rec["pmcid"] else "—"
            lines.append(
                f"| `{row['sourceId']}` | `{row['targetId']}` | `{row['triageDisposition']}` | `{rec['readingPriority']}` | "
                f"`{rec['pmid']}` | {pmcid} | {rec['studyDesignTag']} | {rec['reviewPrompt']} |"
            )

    lines.extend(
        [
            "",
            "## Reverse-Direction Exclusions, Noise Drops & Deferrals",
            "",
            "| Source (`A`) | Target (`B`) | Disposition | Excluded PMID | Reason | Note |",
            "| --- | --- | --- | --- | --- | --- |",
        ]
    )
    for row in dossier["cases"]:
        for rec in row["excludedRecords"]:
            lines.append(
                f"| `{row['sourceId']}` | `{row['targetId']}` | `{row['triageDisposition']}` | "
                f"`{rec['pmid']}` | `{rec['exclusionReason']}` | {rec['note']} |"
            )

    lines.extend(
        [
            "",
            "## Reproducible Verification Commands",
            "",
            "```sh",
            "python3 scripts/automation/wave01_evidence_triage.py --check",
            "python3 scripts/automation/wave01_candidate_dossier.py --check",
            "python3 scripts/automation/wave01_candidate_dossier.py --reconcile-live /tmp/scf-wave01-research/wave01-pubmed-retrieval.json",
            "```",
            "",
        ]
    )
    return "\n".join(lines)


def write_dossier(dossier: dict, out_dir: Path = STAGING_DIR) -> None:
    base.assert_safe_output_path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "wave01-candidate-triage-dossier.json").write_text(
        json.dumps(dossier, indent=2, ensure_ascii=False) + "\n", encoding="utf8"
    )
    (out_dir / "WAVE-01-CANDIDATE-TRIAGE-DOSSIER.md").write_text(
        render_dossier_markdown(dossier), encoding="utf8"
    )


def check_dossier(out_dir: Path = STAGING_DIR) -> dict:
    dossier = build_dossier()
    expected_json = json.dumps(dossier, indent=2, ensure_ascii=False) + "\n"
    expected_md = render_dossier_markdown(dossier)
    json_path = out_dir / "wave01-candidate-triage-dossier.json"
    md_path = out_dir / "WAVE-01-CANDIDATE-TRIAGE-DOSSIER.md"
    if not json_path.exists() or not md_path.exists():
        raise FileNotFoundError(f"Missing committed WAVE-01 dossier files in {out_dir}; run --build first")
    actual_files = sorted(p.name for p in out_dir.iterdir())
    if actual_files != DECLARED_STAGING_FILES:
        raise ValueError(f"Unexpected file set in {out_dir}: {actual_files} != {DECLARED_STAGING_FILES}")
    if json_path.read_text(encoding="utf8") != expected_json:
        raise ValueError("wave01-candidate-triage-dossier.json drifted from deterministic regeneration")
    if md_path.read_text(encoding="utf8") != expected_md:
        raise ValueError("WAVE-01-CANDIDATE-TRIAGE-DOSSIER.md drifted from deterministic regeneration")
    return dossier


def reconcile_with_live_retrieval(live_path: Path, dossier: Optional[dict] = None) -> dict:
    dossier_doc = dossier or build_dossier()
    live_doc = base.validate_retrieval_artifact(live_path)
    if live_doc["runSha256"] != dossier_doc["sourceRetrievalRunSha256"]:
        raise ValueError(
            f"Live retrieval runSha256 mismatch: file={live_doc['runSha256']} dossier={dossier_doc['sourceRetrievalRunSha256']}"
        )
    if live_doc["retrievedAtUtc"] != dossier_doc["sourceRetrievalUtc"]:
        raise ValueError(
            f"Live retrieval timestamp mismatch: file={live_doc['retrievedAtUtc']} dossier={dossier_doc['sourceRetrievalUtc']}"
        )

    live_by_pair = {
        (row["sourceId"], row["targetId"]): {c["pmid"]: c["pmcid"] for c in row["candidates"]}
        for row in live_doc["cases"]
    }
    checked_refs = 0
    for row in dossier_doc["cases"]:
        pair = (row["sourceId"], row["targetId"])
        retrieved_map = live_by_pair.get(pair)
        if retrieved_map is None:
            raise ValueError(f"Pair missing from live retrieval artifact: {pair}")
        for rec in row["prioritizedReading"] + row["excludedRecords"]:
            pmid = rec["pmid"]
            if pmid not in retrieved_map:
                raise ValueError(f"Dossier cites PMID {pmid} not present in live retrieval for {pair}")
            if rec["pmcid"] != retrieved_map[pmid]:
                raise ValueError(
                    f"PMCID mismatch for {pair} PMID {pmid}: dossier={rec['pmcid']} live={retrieved_map[pmid]}"
                )
            checked_refs += 1
    return {
        "status": "RECONCILED_WITH_LIVE_RETRIEVAL",
        "checkedCitationEntries": checked_refs,
        "runSha256": live_doc["runSha256"],
        "dossierSha256": dossier_doc["dossierSha256"],
    }


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="Verify committed WAVE-01 dossier byte-for-byte (default)")
    mode.add_argument("--build", action="store_true", help="Regenerate committed WAVE-01 candidate triage dossier")
    mode.add_argument(
        "--reconcile-live",
        type=Path,
        help="Verify every dossier PMID/PMCID against a validated live retrieval JSON artifact",
    )
    args = parser.parse_args(argv)

    if args.build:
        dossier = build_dossier()
        write_dossier(dossier)
        s = dossier["summary"]
        print(
            f"Wrote WAVE-01 candidate triage dossier ({s['casesTriaged']} cases, "
            f"{s['uniquePrioritizedPmids']} prioritized PMIDs, {s['uniqueExcludedPmids']} excluded PMIDs, "
            f"sha={dossier['dossierSha256'][:12]})"
        )
        return 0
    if args.reconcile_live:
        res = reconcile_with_live_retrieval(args.reconcile_live)
        print(
            f"RECONCILED {res['checkedCitationEntries']} dossier citation entries against "
            f"live retrieval sha={res['runSha256'][:12]} (dossier sha={res['dossierSha256'][:12]})"
        )
        return 0

    dossier = check_dossier()
    s = dossier["summary"]
    print(
        f"OK WAVE-01 candidate triage dossier matches byte-for-byte ({s['casesTriaged']} cases, "
        f"{s['uniquePrioritizedPmids']} prioritized PMIDs, {s['uniqueExcludedPmids']} excluded PMIDs, "
        f"sha={dossier['dossierSha256'][:12]})"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
