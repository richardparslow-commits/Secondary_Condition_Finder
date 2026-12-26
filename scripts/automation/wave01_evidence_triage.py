#!/usr/bin/env python3
"""Deterministic, read-only primary-source PubMed/PMC discovery and directionality triage for WAVE-01.

Inputs (strictly read-only):
  - data/research/step7-no-suggestion-cohort/no-suggestion-packets.json
  - docs/master-condition-queue.json
  - scripts/automation/fixtures/wave01-primary-source-searches.json

Outputs:
  - Offline staging plan (committed, deterministic, timestamp-free):
      docs/research-dev/wave01-primary-source-triage/wave01-triage-plan.json
      docs/research-dev/wave01-primary-source-triage/WAVE-01-TRIAGE-REPORT.md
  - Live PubMed/PMC metadata snapshot (explicit --fetch-live only, local /tmp default):
      /tmp/scf-wave01-research/wave01-pubmed-retrieval.json
      /tmp/scf-wave01-research/wave01-pubmed-retrieval.csv
      /tmp/scf-wave01-research/WAVE-01-PUBMED-RETRIEVAL.md

Governance invariants:
  - Never writes to data/research/step7-no-suggestion-cohort/, data/conditions/, or data/knowledge-base/.
  - Never invokes MedGemma or any LLM (medgemma2:e4b remains QUARANTINED).
  - Never retains PubMed abstract bodies (abstractBodiesStored == 0); retains bibliographic metadata,
    PMIDs, PMCIDs, DOIs, and publication types only.
  - Clinical, terminology, and regulatory approvals remain NOT_GRANTED; runtimeEligible remains False.
"""
import argparse
import csv
import hashlib
import json
import re
import sys
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[2]
STEP7_PACKETS = ROOT / "data/research/step7-no-suggestion-cohort/no-suggestion-packets.json"
MASTER_QUEUE = ROOT / "docs/master-condition-queue.json"
FIXTURE_PATH = ROOT / "scripts/automation/fixtures/wave01-primary-source-searches.json"
STAGING_DIR = ROOT / "docs/research-dev/wave01-primary-source-triage"
PLAN_JSON = STAGING_DIR / "wave01-triage-plan.json"
PLAN_MD = STAGING_DIR / "WAVE-01-TRIAGE-REPORT.md"
DEFAULT_LIVE_OUT = Path("/tmp/scf-wave01-research")

FORBIDDEN_WRITE_PREFIXES = (
    (ROOT / "data").resolve(),
)

ESEARCH_URL = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi"
ESUMMARY_URL = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi"
ALLOWED_HOST = "eutils.ncbi.nlm.nih.gov"
ALLOWED_PATHS = {
    "/entrez/eutils/esearch.fcgi",
    "/entrez/eutils/esummary.fcgi",
}

PMID_RE = re.compile(r"[1-9][0-9]{3,8}\Z")
PMCID_RE = re.compile(r"PMC[1-9][0-9]{3,9}\Z")
MAX_MATCHES = 10
MAX_ESEARCH_BYTES = 200_000
MAX_ESUMMARY_BYTES = 500_000
REQUEST_DELAY_SECONDS = 0.35
EXPECTED_WAVE_ID = "WAVE-01"
EXPECTED_WAVE01_CONDITIONS = 7

ALLOWED_DIRECTIONALITY_CLASSES = (
    "NOT_ASSESSED",
    "CAUSATION",
    "AGGRAVATION",
    "TREATMENT_MEDIATED",
    "TREATMENT_INTERFERENCE",
    "ASSOCIATION_ONLY",
    "DEFER_INSUFFICIENT_EVIDENCE",
    "DEFER_SCOPE_DISPOSITION",
)

PLAN_SCOPE = "WAVE01_OFFLINE_PRIMARY_SOURCE_TRIAGE_PLAN_NOT_CLINICAL_VERIFICATION"
RETRIEVAL_SCOPE = "WAVE01_PUBMED_PMC_METADATA_RETRIEVAL_NOT_CLINICAL_VERIFICATION"


class _NoRedirectHandler(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ValueError(f"Redirects are forbidden for official NCBI E-utilities (HTTP {code})")


def canonical(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def sha(value):
    return hashlib.sha256(canonical(value).encode("utf8")).hexdigest()


def file_sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def assert_safe_output_path(path: Path) -> None:
    resolved = path.resolve()
    for forbidden in FORBIDDEN_WRITE_PREFIXES:
        if resolved == forbidden or forbidden in resolved.parents:
            raise ValueError(f"Refusing to write inside sealed or production path: {resolved}")


def load_inputs(
    packets_path: Path = STEP7_PACKETS,
    queue_path: Path = MASTER_QUEUE,
    fixture_path: Path = FIXTURE_PATH,
):
    packets_doc = json.loads(packets_path.read_text(encoding="utf8"))
    raw_packets = (
        packets_doc
        if isinstance(packets_doc, list)
        else packets_doc.get("packets") or packets_doc.get("items") or []
    )
    wave01_packets = {}
    for pkt in raw_packets:
        if pkt.get("waveId") != EXPECTED_WAVE_ID:
            continue
        if (
            pkt.get("isQuarantinedPointer") is not False
            or pkt.get("clinicalApproval") != "NOT_GRANTED"
            or pkt.get("runtimeEligible") is not False
        ):
            raise ValueError(f"Unexpected Step 7 governance state on WAVE-01 packet: {pkt.get('scfId')}")
        wave01_packets[pkt["scfId"]] = pkt
    if len(wave01_packets) != EXPECTED_WAVE01_CONDITIONS:
        raise ValueError(
            f"Expected {EXPECTED_WAVE01_CONDITIONS} WAVE-01 packets, found {len(wave01_packets)}"
        )

    queue_doc = json.loads(queue_path.read_text(encoding="utf8"))
    queue_rows = (
        queue_doc
        if isinstance(queue_doc, list)
        else queue_doc.get("rows") or queue_doc.get("queue") or []
    )
    catalog_by_id = {}
    quarantined_ids = set()
    for row in queue_rows:
        scf_id = row.get("scf_id")
        if not scf_id:
            continue
        catalog_by_id[scf_id] = row
        if row.get("quarantine_pointer_for"):
            quarantined_ids.add(scf_id)
    if len(catalog_by_id) < 800:
        raise ValueError(f"Unexpected master-condition-queue catalog size: {len(catalog_by_id)}")

    fixture = json.loads(fixture_path.read_text(encoding="utf8"))
    if (
        fixture.get("schemaVersion") != 1
        or fixture.get("waveId") != EXPECTED_WAVE_ID
        or fixture.get("clinicalApproval") != "NOT_GRANTED"
        or fixture.get("terminologyApproval") != "NOT_GRANTED"
        or fixture.get("regulatoryApproval") != "NOT_GRANTED"
        or fixture.get("automatedMedicalApprovals") != 0
        or fixture.get("runtimeEligible") is not False
        or fixture.get("medgemmaQuarantined") is not True
    ):
        raise ValueError("WAVE-01 search fixture governance header failed fail-closed validation")

    conditions = fixture.get("conditions", [])
    if len(conditions) != EXPECTED_WAVE01_CONDITIONS:
        raise ValueError(
            f"Expected {EXPECTED_WAVE01_CONDITIONS} conditions in fixture, found {len(conditions)}"
        )

    cond_by_id = {}
    for cond in conditions:
        scf_id = cond.get("scfId")
        if scf_id not in wave01_packets or scf_id in cond_by_id:
            raise ValueError(f"Fixture condition not in WAVE-01 or duplicated: {scf_id}")
        expected_kb_sha = wave01_packets[scf_id]["kbFileSha256"]
        if cond.get("kbFileSha256") != expected_kb_sha:
            raise ValueError(
                f"kbFileSha256 mismatch for {scf_id}: fixture={cond.get('kbFileSha256')} packet={expected_kb_sha}"
            )
        if cond.get("triageMode") not in ("OUTBOUND_DISCOVERY", "REOPENING_CHECK"):
            raise ValueError(f"Invalid triageMode for {scf_id}: {cond.get('triageMode')}")
        for pmid in cond.get("excludePriorPmids", []):
            if not isinstance(pmid, str) or not PMID_RE.fullmatch(pmid):
                raise ValueError(f"Invalid excludePriorPmid on {scf_id}: {pmid!r}")
        cond_by_id[scf_id] = cond

    if set(cond_by_id) != set(wave01_packets):
        raise ValueError("Fixture conditions do not match exact WAVE-01 packet set")

    cases = fixture.get("cases", [])
    if not cases:
        raise ValueError("Fixture contains zero search cases")

    seen_pairs = set()
    covered_sources = set()
    for case in cases:
        src = case.get("sourceId")
        tgt = case.get("targetId")
        query = case.get("query")
        dcheck = case.get("directionalityCheck")
        qmode = case.get("queryMode")
        if src not in cond_by_id:
            raise ValueError(f"Case sourceId not in WAVE-01: {src}")
        if tgt not in catalog_by_id:
            raise ValueError(f"Case targetId not in 819-condition catalog: {tgt}")
        if src == tgt:
            raise ValueError(f"Self-loop forbidden: {src} -> {tgt}")
        if src in quarantined_ids or tgt in quarantined_ids:
            raise ValueError(f"Quarantined pointer forbidden in search pair: {src} -> {tgt}")
        if (src, tgt) in seen_pairs:
            raise ValueError(f"Duplicate search pair: {src} -> {tgt}")
        if qmode != cond_by_id[src]["triageMode"]:
            raise ValueError(f"queryMode mismatch on {src} -> {tgt}: {qmode} != {cond_by_id[src]['triageMode']}")
        if (
            not isinstance(query, str)
            or not 20 <= len(query) <= 450
            or "[Title/Abstract]" not in query
            or "\n" in query
            or "\r" in query
        ):
            raise ValueError(f"Invalid or unbounded PubMed query for {src} -> {tgt}")
        if not isinstance(dcheck, str) or not 30 <= len(dcheck) <= 320:
            raise ValueError(f"Invalid directionalityCheck for {src} -> {tgt}")
        seen_pairs.add((src, tgt))
        covered_sources.add(src)

    if covered_sources != set(cond_by_id):
        missing = sorted(set(cond_by_id) - covered_sources)
        raise ValueError(f"WAVE-01 conditions missing search cases: {missing}")

    return {
        "wave01_packets": wave01_packets,
        "catalog_by_id": catalog_by_id,
        "fixture": fixture,
        "cond_by_id": cond_by_id,
        "input_hashes": {
            "step7PacketsSha256": file_sha(packets_path),
            "masterConditionQueueSha256": file_sha(queue_path),
            "searchFixtureSha256": file_sha(fixture_path),
        },
    }


def build_offline_plan(inputs=None) -> dict:
    ctx = inputs or load_inputs()
    wave01_packets = ctx["wave01_packets"]
    catalog_by_id = ctx["catalog_by_id"]
    fixture = ctx["fixture"]
    cond_by_id = ctx["cond_by_id"]

    condition_summaries = []
    for scf_id in sorted(cond_by_id):
        pkt = wave01_packets[scf_id]
        cond = cond_by_id[scf_id]
        case_count = sum(1 for c in fixture["cases"] if c["sourceId"] == scf_id)
        condition_summaries.append(
            {
                "scfId": scf_id,
                "preferredName": pkt["preferredName"],
                "bodySystem": pkt["bodySystem"],
                "graphAnchorRole": pkt["graphAnchorRole"],
                "kbFileSha256": pkt["kbFileSha256"],
                "triageMode": cond["triageMode"],
                "priorDeferralDate": cond["priorDeferralDate"],
                "riskFlags": list(pkt.get("riskFlags", [])),
                "terminology": pkt["terminology"],
                "terminologyAlerts": list(cond["terminologyAlerts"]),
                "excludedTargets": list(cond["excludedTargets"]),
                "excludePriorPmids": list(cond["excludePriorPmids"]),
                "catalogGapNotes": cond["catalogGapNotes"],
                "plannedQueryCount": case_count,
                "clinicalApproval": "NOT_GRANTED",
                "runtimeEligible": False,
            }
        )

    planned_cases = []
    sorted_cases = sorted(fixture["cases"], key=lambda c: (c["sourceId"], c["targetId"]))
    for case in sorted_cases:
        src = case["sourceId"]
        tgt = case["targetId"]
        src_pkt = wave01_packets[src]
        tgt_row = catalog_by_id[tgt]
        row_body = {
            "sourceId": src,
            "sourcePreferredName": src_pkt["preferredName"],
            "sourceBodySystem": src_pkt["bodySystem"],
            "sourceKbFileSha256": src_pkt["kbFileSha256"],
            "targetId": tgt,
            "targetPreferredName": tgt_row["preferred_name"],
            "targetBodySystem": tgt_row["body_system"],
            "targetRelationshipCohort": tgt_row["relationship_cohort"],
            "queryMode": case["queryMode"],
            "candidatePathwayClass": case["candidatePathwayClass"],
            "constitutiveProximityRisk": bool(case.get("constitutiveProximityRisk", False)),
            "query": case["query"],
            "directionalityCheck": case["directionalityCheck"],
            "excludePriorPmids": list(cond_by_id[src]["excludePriorPmids"]),
            "directionalityClassification": "NOT_ASSESSED",
            "medicalClaimVerification": "NOT_ASSESSED",
            "individualVaNexusAssessment": "NOT_ASSESSED",
            "publicationAuthorization": "NOT_GRANTED",
            "humanReviewerDecision": "PENDING",
            "medgemmaUsed": False,
        }
        row_body["rowSha256"] = sha(row_body)
        planned_cases.append(row_body)

    doc = {
        "schemaVersion": 1,
        "artifact": "wave01-primary-source-triage-plan",
        "waveId": EXPECTED_WAVE_ID,
        "scope": PLAN_SCOPE,
        "generator": "scripts/automation/wave01_evidence_triage.py",
        "sealedStep7Untouched": True,
        "knowledgeBaseUntouched": True,
        "clinicalApproval": "NOT_GRANTED",
        "terminologyApproval": "NOT_GRANTED",
        "regulatoryApproval": "NOT_GRANTED",
        "automatedMedicalApprovals": 0,
        "publicationChanges": 0,
        "runtimeEligible": False,
        "abstractBodiesStored": 0,
        "medgemmaQuarantined": True,
        "allowedDirectionalityClasses": list(ALLOWED_DIRECTIONALITY_CLASSES),
        "inputHashes": ctx["input_hashes"],
        "counts": {
            "wave01Conditions": len(condition_summaries),
            "outboundDiscoveryConditions": sum(
                1 for c in condition_summaries if c["triageMode"] == "OUTBOUND_DISCOVERY"
            ),
            "reopeningCheckConditions": sum(
                1 for c in condition_summaries if c["triageMode"] == "REOPENING_CHECK"
            ),
            "plannedSearchCases": len(planned_cases),
            "constitutiveProximityRiskCases": sum(
                1 for c in planned_cases if c["constitutiveProximityRisk"]
            ),
        },
        "conditions": condition_summaries,
        "cases": planned_cases,
    }
    doc["planSha256"] = sha(doc)
    return doc


def render_plan_markdown(plan: dict) -> str:
    lines = [
        "# WAVE-01 Primary-Source PubMed/PMC Triage Plan",
        "",
        "- **Wave:** `WAVE-01` (7 no-suggestion conditions; read-only companion to sealed Phase 1 Step 7)",
        f"- **Plan SHA-256:** `{plan['planSha256']}`",
        f"- **Planned queries:** `{plan['counts']['plannedSearchCases']}` (`{plan['counts']['outboundDiscoveryConditions']}` outbound discovery conditions, `{plan['counts']['reopeningCheckConditions']}` bounded reopening checks)",
        "- **Governance posture:** `clinicalApproval: \"NOT_GRANTED\"`, `terminologyApproval: \"NOT_GRANTED\"`, `regulatoryApproval: \"NOT_GRANTED\"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false`, `medgemmaQuarantined: true`",
        "- **Isolation:** Zero writes anywhere under `data/` (preserving `data/conditions/`, `data/knowledge-base/`, `data/research/step7-no-suggestion-cohort/`, and the frozen catalog-admission baseline).",
        "",
        "## Condition Summary",
        "",
        "| `scfId` | Body System | Mode | Anchor / Flags | Queries | Terminology & Scope Notes |",
        "| --- | --- | --- | --- | ---: | --- |",
    ]
    for c in plan["conditions"]:
        flags = ", ".join([c["graphAnchorRole"]] + c["riskFlags"])
        note = "; ".join(c["terminologyAlerts"])
        lines.append(
            f"| `{c['scfId']}` | {c['bodySystem']} | `{c['triageMode']}` | `{flags}` | {c['plannedQueryCount']} | {note} |"
        )

    lines.extend(
        [
            "",
            "## Planned Candidate Directionality Queries (`NOT_ASSESSED`)",
            "",
            "| Source (`A`) | Target (`B`) | Target Cohort | Mode | Constitutive Risk | Directionality & Confounding Guard |",
            "| --- | --- | --- | --- | --- | --- |",
        ]
    )
    for row in plan["cases"]:
        risk = "YES" if row["constitutiveProximityRisk"] else "no"
        lines.append(
            f"| `{row['sourceId']}` | `{row['targetId']}` | `{row['targetRelationshipCohort']}` | `{row['queryMode']}` | {risk} | {row['directionalityCheck']} |"
        )

    lines.extend(
        [
            "",
            "## Reproducible Commands",
            "",
            "```sh",
            "# Offline deterministic parity check (zero network calls)",
            "python3 scripts/automation/wave01_evidence_triage.py --check",
            "",
            "# Live PubMed + PMC metadata retrieval to /tmp (never writes to data/knowledge-base or step7)",
            "python3 scripts/automation/wave01_evidence_triage.py --fetch-live",
            "python3 scripts/automation/wave01_evidence_triage.py --validate /tmp/scf-wave01-research/wave01-pubmed-retrieval.json",
            "```",
            "",
        ]
    )
    return "\n".join(lines)


def _open_official_url(url: str, max_bytes: int) -> bytes:
    parsed = urlsplit(url)
    if (
        parsed.scheme != "https"
        or parsed.hostname != ALLOWED_HOST
        or parsed.path not in ALLOWED_PATHS
    ):
        raise ValueError(f"Refusing non-official NCBI E-utilities URL: {url}")
    opener = build_opener(ProxyHandler({}), _NoRedirectHandler())
    req = Request(url, headers={"User-Agent": "SCFWave01EvidenceTriageDev/1.0"})
    with opener.open(req, timeout=30) as response:
        final = urlsplit(response.url)
        if (
            final.scheme != "https"
            or final.hostname != ALLOWED_HOST
            or final.path not in ALLOWED_PATHS
        ):
            raise ValueError(f"Unexpected response URL from NCBI E-utilities: {response.url}")
        raw = response.read(max_bytes + 1)
    if len(raw) > max_bytes:
        raise ValueError(f"Oversized NCBI E-utilities response (> {max_bytes} bytes)")
    return raw


def parse_esearch_xml(raw_xml: bytes, exclude_pmids=()) -> tuple[int, list[str]]:
    root = ET.fromstring(raw_xml)
    if root.tag != "eSearchResult":
        raise ValueError(f"Unexpected esearch XML root: {root.tag}")
    count_text = root.findtext("Count")
    ids = [elem.text or "" for elem in root.findall("./IdList/Id")]
    if (
        count_text is None
        or not count_text.isdecimal()
        or len(ids) > MAX_MATCHES
        or any(not PMID_RE.fullmatch(x) for x in ids)
        or len(ids) != len(set(ids))
    ):
        raise ValueError("Invalid or unbounded esearch PMID list")
    total = int(count_text)
    if total < len(ids):
        raise ValueError("PubMed Count smaller than returned IdList")
    excluded = set(exclude_pmids)
    filtered = [pmid for pmid in ids if pmid not in excluded]
    return total, filtered


def parse_esummary_json(raw_json: bytes, expected_pmids: list[str]) -> dict[str, dict]:
    payload = json.loads(raw_json.decode("utf8"))
    result = payload.get("result")
    if not isinstance(result, dict):
        raise ValueError("Unexpected esummary JSON structure")
    records = {}
    for pmid in expected_pmids:
        entry = result.get(pmid)
        if not isinstance(entry, dict):
            continue
        pmcid = None
        doi = None
        for aid in entry.get("articleids", []):
            if not isinstance(aid, dict):
                continue
            idtype = str(aid.get("idtype", "")).lower()
            val = str(aid.get("value", "")).strip()
            if idtype == "pmc" and PMCID_RE.fullmatch(val):
                pmcid = val
            elif idtype == "doi" and val:
                doi = val
        pubtypes = sorted(
            {str(pt).strip() for pt in entry.get("pubtype", []) if str(pt).strip()}
        )
        records[pmid] = {
            "pmid": pmid,
            "pmcid": pmcid,
            "doi": doi,
            "title": str(entry.get("title", "")).strip()[:400],
            "journal": str(entry.get("fulljournalname") or entry.get("source") or "").strip()[:200],
            "pubDate": str(entry.get("pubdate", "")).strip()[:40],
            "pubTypes": pubtypes,
            "pubmedUrl": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
            "pmcUrl": f"https://pmc.ncbi.nlm.nih.gov/articles/{pmcid}/" if pmcid else None,
            "fullTextReviewed": False,
            "abstractRetainedInArtifact": False,
        }
    return records


def fetch_pubmed_candidates(query: str, exclude_pmids=(), fetch_fn=_open_official_url):
    esearch_url = ESEARCH_URL + "?" + urlencode(
        {
            "db": "pubmed",
            "term": query,
            "sort": "relevance",
            "retmax": MAX_MATCHES,
            "retmode": "xml",
            "tool": "SCFWave01EvidenceTriageDev",
        }
    )
    esearch_raw = fetch_fn(esearch_url, MAX_ESEARCH_BYTES)
    total_hits, pmids = parse_esearch_xml(esearch_raw, exclude_pmids=exclude_pmids)
    metadata_by_pmid = {}
    if pmids:
        time.sleep(REQUEST_DELAY_SECONDS)
        esummary_url = ESUMMARY_URL + "?" + urlencode(
            {
                "db": "pubmed",
                "id": ",".join(pmids),
                "retmode": "json",
                "tool": "SCFWave01EvidenceTriageDev",
            }
        )
        esummary_raw = fetch_fn(esummary_url, MAX_ESUMMARY_BYTES)
        metadata_by_pmid = parse_esummary_json(esummary_raw, pmids)
    candidates = [metadata_by_pmid[p] for p in pmids if p in metadata_by_pmid]
    return total_hits, candidates


def run_live_retrieval(out_dir: Path = DEFAULT_LIVE_OUT, fetch_fn=_open_official_url, sleep_seconds: float = REQUEST_DELAY_SECONDS) -> dict:
    assert_safe_output_path(out_dir)
    ctx = load_inputs()
    plan = build_offline_plan(ctx)
    retrieved_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    results = []
    unique_pmids = set()
    unique_pmcids = set()
    for idx, row in enumerate(plan["cases"]):
        if idx > 0 and sleep_seconds > 0:
            time.sleep(sleep_seconds)
        total_hits, candidates = fetch_pubmed_candidates(
            row["query"],
            exclude_pmids=row["excludePriorPmids"],
            fetch_fn=fetch_fn,
        )
        for cand in candidates:
            unique_pmids.add(cand["pmid"])
            if cand["pmcid"]:
                unique_pmcids.add(cand["pmcid"])
        case_out = {
            "sourceId": row["sourceId"],
            "targetId": row["targetId"],
            "queryMode": row["queryMode"],
            "candidatePathwayClass": row["candidatePathwayClass"],
            "constitutiveProximityRisk": row["constitutiveProximityRisk"],
            "query": row["query"],
            "directionalityCheck": row["directionalityCheck"],
            "totalPubmedHits": total_hits,
            "retainedCandidateCount": len(candidates),
            "candidates": candidates,
            "directionalityClassification": "NOT_ASSESSED",
            "medicalClaimVerification": "NOT_ASSESSED",
            "individualVaNexusAssessment": "NOT_ASSESSED",
            "publicationAuthorization": "NOT_GRANTED",
            "humanReviewerDecision": "PENDING",
            "medgemmaUsed": False,
        }
        case_out["rowSha256"] = sha(case_out)
        results.append(case_out)

    doc = {
        "schemaVersion": 1,
        "artifact": "wave01-pubmed-pmc-retrieval",
        "waveId": EXPECTED_WAVE_ID,
        "scope": RETRIEVAL_SCOPE,
        "retrievedAtUtc": retrieved_at,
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
            "casesSearched": len(results),
            "casesWithCandidates": sum(1 for r in results if r["retainedCandidateCount"] > 0),
            "uniquePmidsRetained": len(unique_pmids),
            "uniquePmcidsAvailable": len(unique_pmcids),
        },
        "cases": results,
    }
    doc["runSha256"] = sha(doc)

    out_dir.mkdir(parents=True, exist_ok=True)
    json_path = out_dir / "wave01-pubmed-retrieval.json"
    csv_path = out_dir / "wave01-pubmed-retrieval.csv"
    md_path = out_dir / "WAVE-01-PUBMED-RETRIEVAL.md"

    json_path.write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n", encoding="utf8")

    with csv_path.open("w", newline="", encoding="utf8") as fh:
        writer = csv.writer(fh)
        writer.writerow(
            [
                "sourceId",
                "targetId",
                "queryMode",
                "totalPubmedHits",
                "pmid",
                "pmcid",
                "doi",
                "pubDate",
                "pubTypes",
                "journal",
                "title",
                "directionalityClassification",
                "humanReviewerDecision",
            ]
        )
        for r in results:
            if not r["candidates"]:
                writer.writerow(
                    [
                        r["sourceId"],
                        r["targetId"],
                        r["queryMode"],
                        r["totalPubmedHits"],
                        "",
                        "",
                        "",
                        "",
                        "",
                        "",
                        "",
                        r["directionalityClassification"],
                        r["humanReviewerDecision"],
                    ]
                )
            for c in r["candidates"]:
                writer.writerow(
                    [
                        r["sourceId"],
                        r["targetId"],
                        r["queryMode"],
                        r["totalPubmedHits"],
                        c["pmid"],
                        c["pmcid"] or "",
                        c["doi"] or "",
                        c["pubDate"],
                        "; ".join(c["pubTypes"]),
                        c["journal"],
                        c["title"],
                        r["directionalityClassification"],
                        r["humanReviewerDecision"],
                    ]
                )

    md_lines = [
        "# WAVE-01 Primary-Source PubMed/PMC Metadata Retrieval (Unreviewed)",
        "",
        f"- **Retrieved (UTC):** `{retrieved_at}`",
        f"- **Plan SHA-256:** `{plan['planSha256']}`",
        f"- **Run SHA-256:** `{doc['runSha256']}`",
        f"- **Coverage:** `{doc['summary']['casesSearched']}` queries, `{doc['summary']['casesWithCandidates']}` with hits, `{doc['summary']['uniquePmidsRetained']}` unique PMIDs, `{doc['summary']['uniquePmcidsAvailable']}` open PMC IDs",
        "- **Governance:** `clinicalApproval: NOT_GRANTED`, `automatedMedicalApprovals: 0`, `abstractBodiesStored: 0`, `runtimeEligible: false`",
        "",
        "| Source (`A`) | Target (`B`) | Mode | Total Hits | Retained PMIDs | PMC Full-Text IDs |",
        "| --- | --- | --- | ---: | --- | --- |",
    ]
    for r in results:
        pmids = ", ".join(c["pmid"] for c in r["candidates"][:5]) or "—"
        pmcids = ", ".join([c["pmcid"] for c in r["candidates"] if c["pmcid"]][:5]) or "—"
        md_lines.append(
            f"| `{r['sourceId']}` | `{r['targetId']}` | `{r['queryMode']}` | {r['totalPubmedHits']} | {pmids} | {pmcids} |"
        )
    md_path.write_text("\n".join(md_lines) + "\n", encoding="utf8")
    return doc


def validate_retrieval_artifact(path: Path, expected_plan=None) -> dict:
    doc = json.loads(path.read_text(encoding="utf8"))
    plan = expected_plan or build_offline_plan()
    body = {k: v for k, v in doc.items() if k != "runSha256"}
    if (
        doc.get("schemaVersion") != 1
        or doc.get("waveId") != EXPECTED_WAVE_ID
        or doc.get("scope") != RETRIEVAL_SCOPE
        or doc.get("planSha256") != plan["planSha256"]
        or doc.get("clinicalApproval") != "NOT_GRANTED"
        or doc.get("terminologyApproval") != "NOT_GRANTED"
        or doc.get("regulatoryApproval") != "NOT_GRANTED"
        or doc.get("automatedMedicalApprovals") != 0
        or doc.get("publicationChanges") != 0
        or doc.get("runtimeEligible") is not False
        or doc.get("abstractBodiesStored") != 0
        or doc.get("medgemmaQuarantined") is not True
        or doc.get("runSha256") != sha(body)
    ):
        raise ValueError("Retrieval artifact failed fail-closed governance or SHA-256 verification")

    expected_pairs = {(c["sourceId"], c["targetId"]) for c in plan["cases"]}
    seen_pairs = set()
    for row in doc.get("cases", []):
        row_body = {k: v for k, v in row.items() if k != "rowSha256"}
        pair = (row.get("sourceId"), row.get("targetId"))
        if (
            pair not in expected_pairs
            or pair in seen_pairs
            or row.get("rowSha256") != sha(row_body)
            or row.get("directionalityClassification") != "NOT_ASSESSED"
            or row.get("medicalClaimVerification") != "NOT_ASSESSED"
            or row.get("individualVaNexusAssessment") != "NOT_ASSESSED"
            or row.get("publicationAuthorization") != "NOT_GRANTED"
            or row.get("humanReviewerDecision") != "PENDING"
            or row.get("medgemmaUsed") is not False
        ):
            raise ValueError(f"Retrieval case row failed governance/hash verification: {pair}")
        for cand in row.get("candidates", []):
            if (
                not PMID_RE.fullmatch(str(cand.get("pmid", "")))
                or cand.get("fullTextReviewed") is not False
                or cand.get("abstractRetainedInArtifact") is not False
            ):
                raise ValueError(f"Invalid candidate citation metadata in {pair}: {cand.get('pmid')}")
            if cand.get("pmcid") is not None and not PMCID_RE.fullmatch(str(cand["pmcid"])):
                raise ValueError(f"Invalid PMCID in {pair}: {cand.get('pmcid')}")
        seen_pairs.add(pair)

    if seen_pairs != expected_pairs:
        raise ValueError("Retrieval artifact does not match exact WAVE-01 planned pair set")
    return doc


def write_offline_plan(plan: dict, out_dir: Path = STAGING_DIR) -> None:
    assert_safe_output_path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "wave01-triage-plan.json").write_text(
        json.dumps(plan, indent=2, ensure_ascii=False) + "\n", encoding="utf8"
    )
    (out_dir / "WAVE-01-TRIAGE-REPORT.md").write_text(
        render_plan_markdown(plan), encoding="utf8"
    )


def check_offline_plan(out_dir: Path = STAGING_DIR) -> dict:
    plan = build_offline_plan()
    expected_json = json.dumps(plan, indent=2, ensure_ascii=False) + "\n"
    expected_md = render_plan_markdown(plan)
    json_path = out_dir / "wave01-triage-plan.json"
    md_path = out_dir / "WAVE-01-TRIAGE-REPORT.md"
    if not json_path.exists() or not md_path.exists():
        raise FileNotFoundError(
            f"Missing committed WAVE-01 staging artifacts in {out_dir}; run --build-plan first"
        )
    declared_files = {
        "WAVE-01-CANDIDATE-TRIAGE-DOSSIER.md",
        "WAVE-01-TRIAGE-REPORT.md",
        "wave01-candidate-triage-dossier.json",
        "wave01-triage-plan.json",
    }
    actual_files = sorted(p.name for p in out_dir.iterdir())
    undeclared = sorted(set(actual_files) - declared_files)
    if undeclared:
        raise ValueError(f"Undeclared files in {out_dir}: {undeclared}")
    if json_path.read_text(encoding="utf8") != expected_json:
        raise ValueError("wave01-triage-plan.json drifted from deterministic regeneration")
    if md_path.read_text(encoding="utf8") != expected_md:
        raise ValueError("WAVE-01-TRIAGE-REPORT.md drifted from deterministic regeneration")
    return plan


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="Verify committed WAVE-01 offline plan byte-for-byte (default)")
    mode.add_argument("--build-plan", action="store_true", help="Regenerate committed offline WAVE-01 staging plan")
    mode.add_argument("--fetch-live", action="store_true", help="Query official NCBI E-utilities for PubMed/PMC metadata")
    mode.add_argument("--validate", type=Path, help="Validate a live retrieval JSON artifact")
    parser.add_argument("--out", type=Path, default=DEFAULT_LIVE_OUT, help="Output directory for --fetch-live")
    args = parser.parse_args(argv)

    if args.build_plan:
        plan = build_offline_plan()
        write_offline_plan(plan)
        print(f"Wrote WAVE-01 offline triage plan ({plan['counts']['plannedSearchCases']} queries, sha={plan['planSha256'][:12]})")
        return 0
    if args.fetch_live:
        doc = run_live_retrieval(out_dir=args.out)
        print(
            f"Retrieved {doc['summary']['uniquePmidsRetained']} unique PMIDs "
            f"({doc['summary']['uniquePmcidsAvailable']} with PMC IDs) across "
            f"{doc['summary']['casesSearched']} WAVE-01 queries -> {args.out} "
            f"(sha={doc['runSha256'][:12]})"
        )
        return 0
    if args.validate:
        doc = validate_retrieval_artifact(args.validate)
        print(f"VALID WAVE-01 retrieval artifact ({doc['summary']['casesSearched']} cases, sha={doc['runSha256'][:12]})")
        return 0

    plan = check_offline_plan()
    print(f"OK WAVE-01 offline triage plan matches byte-for-byte ({plan['counts']['plannedSearchCases']} queries, sha={plan['planSha256'][:12]})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
