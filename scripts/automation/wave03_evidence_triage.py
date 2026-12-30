#!/usr/bin/env python3
"""Deterministic, read-only primary-source PubMed/PMC discovery and directionality triage for WAVE-03.

Inputs (strictly read-only):
  - data/research/step7-no-suggestion-cohort/no-suggestion-packets.json
  - docs/master-condition-queue.json
  - scripts/automation/fixtures/wave03-primary-source-searches.json

Outputs:
  - Offline staging plan (committed, deterministic, timestamp-free):
      docs/research-dev/wave03-primary-source-triage/wave03-triage-plan.json
      docs/research-dev/wave03-primary-source-triage/WAVE-03-TRIAGE-REPORT.md
  - Live PubMed/PMC metadata snapshot (explicit --fetch-live only, local /tmp default):
      /tmp/scf-wave03-research/wave03-pubmed-retrieval.json
      /tmp/scf-wave03-research/wave03-pubmed-retrieval.csv
      /tmp/scf-wave03-research/WAVE-03-PUBMED-RETRIEVAL.md

Governance invariants:
  - Never writes to data/ (frozen catalog-admission baseline and sealed Step 7 artifacts).
  - Never invokes MedGemma or any LLM (medgemma2:e4b remains QUARANTINED).
  - Never retains PubMed abstract bodies (abstractBodiesStored == 0); retains bibliographic
    metadata, PMIDs, PMCIDs, DOIs, and publication types only.
  - Clinical, terminology, and regulatory approvals remain NOT_GRANTED; runtimeEligible=False.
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
from typing import Dict, List, Optional, Tuple
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[2]
STEP7_PACKETS = ROOT / "data/research/step7-no-suggestion-cohort/no-suggestion-packets.json"
MASTER_QUEUE = ROOT / "docs/master-condition-queue.json"
FIXTURE_PATH = ROOT / "scripts/automation/fixtures/wave03-primary-source-searches.json"
STAGING_DIR = ROOT / "docs/research-dev/wave03-primary-source-triage"
PLAN_JSON = STAGING_DIR / "wave03-triage-plan.json"
PLAN_MD = STAGING_DIR / "WAVE-03-TRIAGE-REPORT.md"
DEFAULT_LIVE_OUT = Path("/tmp/scf-wave03-research")

FORBIDDEN_WRITE_PREFIXES = ((ROOT / "data").resolve(),)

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
EXPECTED_WAVE_ID = "WAVE-03"
EXPECTED_WAVE03_CONDITIONS = 8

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

PLAN_SCOPE = "WAVE03_OFFLINE_PRIMARY_SOURCE_TRIAGE_PLAN_NOT_CLINICAL_VERIFICATION"
RETRIEVAL_SCOPE = "WAVE03_PUBMED_PMC_METADATA_RETRIEVAL_NOT_CLINICAL_VERIFICATION"


class _NoRedirectHandler(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ValueError(f"Redirects are forbidden for official NCBI E-utilities (HTTP {code})")


def canonical(value) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def sha(value) -> str:
    return hashlib.sha256(canonical(value).encode("utf8")).hexdigest()


def file_sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def assert_safe_output_path(path: Path) -> None:
    resolved = path.resolve()
    for forbidden in FORBIDDEN_WRITE_PREFIXES:
        if resolved == forbidden or forbidden in resolved.parents:
            raise ValueError(f"Refusing to write inside sealed or production path: {resolved}")


def assert_official_ncbi_url(url: str) -> None:
    parsed = urlsplit(url)
    if parsed.scheme != "https":
        raise ValueError(f"Only HTTPS is permitted for NCBI E-utilities: {url}")
    if parsed.hostname != ALLOWED_HOST:
        raise ValueError(f"Disallowed host for NCBI E-utilities: {parsed.hostname}")
    if parsed.path not in ALLOWED_PATHS:
        raise ValueError(f"Disallowed path for NCBI E-utilities: {parsed.path}")
    if parsed.username or parsed.password:
        raise ValueError("Credentials in NCBI URL are forbidden")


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
    wave03_packets = {}
    for pkt in raw_packets:
        if pkt.get("waveId") != EXPECTED_WAVE_ID:
            continue
        if (
            pkt.get("isQuarantinedPointer") is not False
            or pkt.get("clinicalApproval") != "NOT_GRANTED"
            or pkt.get("runtimeEligible") is not False
        ):
            raise ValueError(
                f"Unexpected Step 7 governance state on WAVE-03 packet: {pkt.get('scfId')}"
            )
        wave03_packets[pkt["scfId"]] = pkt
    if len(wave03_packets) != EXPECTED_WAVE03_CONDITIONS:
        raise ValueError(
            f"Expected {EXPECTED_WAVE03_CONDITIONS} WAVE-03 packets, found {len(wave03_packets)}"
        )

    queue_doc = json.loads(queue_path.read_text(encoding="utf8"))
    queue_rows = (
        queue_doc
        if isinstance(queue_doc, list)
        else queue_doc.get("rows") or queue_doc.get("queue") or []
    )
    catalog_by_id = {row["scf_id"]: row for row in queue_rows if row.get("scf_id")}

    fixture = json.loads(fixture_path.read_text(encoding="utf8"))
    if fixture.get("waveId") != EXPECTED_WAVE_ID:
        raise ValueError(f"Fixture waveId mismatch: {fixture.get('waveId')}")
    if (
        fixture.get("clinicalApproval") != "NOT_GRANTED"
        or fixture.get("terminologyApproval") != "NOT_GRANTED"
        or fixture.get("regulatoryApproval") != "NOT_GRANTED"
        or fixture.get("automatedMedicalApprovals") != 0
        or fixture.get("runtimeEligible") is not False
        or fixture.get("medgemmaQuarantined") is not True
    ):
        raise ValueError("Fixture failed fail-closed governance assertions")

    return wave03_packets, catalog_by_id, fixture


def build_offline_plan(
    packets_path: Path = STEP7_PACKETS,
    queue_path: Path = MASTER_QUEUE,
    fixture_path: Path = FIXTURE_PATH,
) -> dict:
    wave03_packets, catalog_by_id, fixture = load_inputs(packets_path, queue_path, fixture_path)

    fixture_cond_ids = [c["scfId"] for c in fixture["conditions"]]
    if set(fixture_cond_ids) != set(wave03_packets.keys()) or len(fixture_cond_ids) != len(
        wave03_packets
    ):
        raise ValueError("Fixture conditions must match exact 8 WAVE-03 Step 7 packets")

    cond_meta_by_id = {}
    conditions = []
    for c in sorted(fixture["conditions"], key=lambda x: x["scfId"]):
        scf_id = c["scfId"]
        pkt = wave03_packets[scf_id]
        if c["kbFileSha256"] != pkt["kbFileSha256"]:
            raise ValueError(
                f"kbFileSha256 mismatch for {scf_id}: fixture={c['kbFileSha256']} vs step7={pkt['kbFileSha256']}"
            )
        for pmid in c.get("excludePriorPmids", []):
            if not PMID_RE.match(str(pmid)):
                raise ValueError(f"Invalid excluded PMID '{pmid}' on {scf_id}")
        entry = {
            "scfId": scf_id,
            "preferredName": pkt["preferredName"],
            "bodySystem": pkt["bodySystem"],
            "catalogFile": pkt["catalogFile"],
            "kbFileSha256": pkt["kbFileSha256"],
            "triageMode": c["triageMode"],
            "priorDeferralDate": c["priorDeferralDate"],
            "ontologyAuditStatus": pkt["ontologyAuditStatus"],
            "icd10cmAuditStatus": pkt["terminology"]["icd10cmAuditStatus"],
            "regulatoryCandidateStatus": pkt["regulatoryCandidateStatus"],
            "existingRatingScheduleCitations": pkt["existingRatingScheduleCitations"],
            "terminologyAlerts": list(c["terminologyAlerts"]),
            "excludedTargets": list(c["excludedTargets"]),
            "excludePriorPmids": sorted(str(p) for p in c["excludePriorPmids"]),
            "catalogGapNotes": c["catalogGapNotes"],
            "openTodoCount": pkt["openTodoCount"],
            "governanceNoteCount": pkt["governanceNoteCount"],
            "clinicalApproval": "NOT_GRANTED",
            "terminologyApproval": "NOT_GRANTED",
            "regulatoryApproval": "NOT_GRANTED",
            "runtimeEligible": False,
        }
        cond_meta_by_id[scf_id] = entry
        conditions.append(entry)

    seen_case_ids = set()
    seen_pairs = set()
    cases = []
    for raw in fixture["cases"]:
        case_id = raw["caseId"]
        src = raw["sourceScfId"]
        dst = raw["targetScfId"]
        if case_id in seen_case_ids:
            raise ValueError(f"Duplicate caseId: {case_id}")
        seen_case_ids.add(case_id)
        if src not in wave03_packets:
            raise ValueError(f"Case {case_id} sourceScfId '{src}' is not in WAVE-03")
        if dst not in catalog_by_id:
            raise ValueError(
                f"Case {case_id} targetScfId '{dst}' missing from master-condition-queue.json"
            )
        if src == dst:
            raise ValueError(f"Self-loop forbidden in case {case_id}: {src}")
        pair = (src, dst)
        if pair in seen_pairs:
            raise ValueError(f"Duplicate planned pair: {src} -> {dst}")
        seen_pairs.add(pair)

        max_res = int(raw.get("maxResults", MAX_MATCHES))
        if not (1 <= max_res <= MAX_MATCHES):
            raise ValueError(f"maxResults out of bounds (1..{MAX_MATCHES}) on {case_id}: {max_res}")

        target_row = catalog_by_id[dst]
        case_entry = {
            "caseId": case_id,
            "sourceScfId": src,
            "sourcePreferredName": wave03_packets[src]["preferredName"],
            "targetScfId": dst,
            "targetPreferredName": target_row["preferred_name"],
            "targetBodySystem": target_row["body_system"],
            "targetRelationshipCohort": target_row["relationship_cohort"],
            "triageMode": cond_meta_by_id[src]["triageMode"],
            "clinicalQuestion": raw["clinicalQuestion"],
            "expectedMechanism": raw["expectedMechanism"],
            "directionalityTrap": raw["directionalityTrap"],
            "excludePriorPmids": cond_meta_by_id[src]["excludePriorPmids"],
            "pubmedQuery": raw["query"],
            "maxResults": max_res,
            "directionalityClass": "NOT_ASSESSED",
            "clinicalApproval": "NOT_GRANTED",
            "runtimeEligible": False,
        }
        case_entry["caseSha256"] = sha(case_entry)
        cases.append(case_entry)

    cases.sort(key=lambda x: x["caseId"])

    mode_counts: Dict[str, int] = {}
    for c in conditions:
        mode_counts[c["triageMode"]] = mode_counts.get(c["triageMode"], 0) + 1

    core = {
        "schemaVersion": 1,
        "artifact": "wave03-primary-source-triage-plan",
        "waveId": EXPECTED_WAVE_ID,
        "waveLabel": "Auditory & Special Senses (part 2 of 2)",
        "scope": PLAN_SCOPE,
        "generator": "scripts/automation/wave03_evidence_triage.py",
        "clinicalApproval": "NOT_GRANTED",
        "terminologyApproval": "NOT_GRANTED",
        "regulatoryApproval": "NOT_GRANTED",
        "automatedMedicalApprovals": 0,
        "runtimeEligible": False,
        "medgemmaQuarantined": True,
        "abstractBodiesStored": 0,
        "dataTreeUntouched": True,
        "inputHashes": {
            "step7NoSuggestionPacketsSha256": file_sha(packets_path),
            "masterConditionQueueSha256": file_sha(queue_path),
            "wave03SearchFixtureSha256": file_sha(fixture_path),
        },
        "counts": {
            "waveConditions": len(conditions),
            "plannedSearchCases": len(cases),
            "conditionsByTriageMode": dict(sorted(mode_counts.items())),
        },
        "conditions": conditions,
        "cases": cases,
    }
    return {**core, "planSha256": sha(core)}


def render_plan_markdown(plan: dict) -> str:
    counts = plan["counts"]
    lines = [
        "# Step 7 `WAVE-03` Primary-Source Triage Plan (Auditory & Special Senses, Part 2 of 2)",
        "",
        f"- **Plan SHA-256:** `{plan['planSha256']}`",
        f"- **Scope:** `{plan['scope']}`",
        f"- **Coverage:** `{counts['waveConditions']}` WAVE-03 conditions (`{counts['conditionsByTriageMode'].get('OUTBOUND_DISCOVERY', 0)}` `OUTBOUND_DISCOVERY`, `{counts['conditionsByTriageMode'].get('REOPENING_CHECK', 0)}` `REOPENING_CHECK`), `{counts['plannedSearchCases']}` bounded PubMed/PMC queries.",
        "- **Governance & Isolation:** `clinicalApproval: \"NOT_GRANTED\"`, `terminologyApproval: \"NOT_GRANTED\"`, `regulatoryApproval: \"NOT_GRANTED\"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false`, `abstractBodiesStored: 0`, zero writes under `data/`.",
        "",
        "## WAVE-03 Condition Posture (`8` Conditions)",
        "",
        "| `scfId` | Preferred Name | Triage Mode | Prior Deferral | MONDO / ICD-10-CM | Queries |",
        "| --- | --- | --- | --- | --- | ---: |",
    ]
    q_counts: Dict[str, int] = {}
    for case in plan["cases"]:
        q_counts[case["sourceScfId"]] = q_counts.get(case["sourceScfId"], 0) + 1

    for cond in plan["conditions"]:
        defer = cond["priorDeferralDate"] or "—"
        lines.append(
            f"| `{cond['scfId']}` | {cond['preferredName']} | `{cond['triageMode']}` | {defer} | "
            f"`{cond['ontologyAuditStatus']}` / `{cond['icd10cmAuditStatus']}` | {q_counts.get(cond['scfId'], 0)} |"
        )

    lines.extend(
        [
            "",
            f"## Planned Primary-Source Search Matrix (`{counts['plannedSearchCases']}` Queries)",
            "",
            "| Case | Source (`A`) | Target (`B`) | Mode | Directionality / Scope Trap Guard | Max |",
            "| --- | --- | --- | --- | --- | ---: |",
        ]
    )
    for case in plan["cases"]:
        lines.append(
            f"| `{case['caseId']}` | `{case['sourceScfId']}` | `{case['targetScfId']}` | "
            f"`{case['triageMode']}` | {case['directionalityTrap']} | {case['maxResults']} |"
        )

    lines.extend(
        [
            "",
            "## Reproducible Commands",
            "",
            "```sh",
            "python3 scripts/automation/wave03_evidence_triage.py --check",
            "python3 scripts/automation/wave03_evidence_triage.py --fetch-live --out /tmp/scf-wave03-research",
            "python3 -m unittest tests/test_wave03_evidence_triage.py -v",
            "```",
            "",
        ]
    )
    return "\n".join(lines)


def _fetch_official_bytes(url: str, max_bytes: int, timeout: int = 30) -> bytes:
    assert_official_ncbi_url(url)
    opener = build_opener(ProxyHandler({}), _NoRedirectHandler())
    req = Request(
        url,
        headers={
            "User-Agent": "SecondaryConditionFinder-ResearchDev/1.0 (read-only metadata audit)",
            "Accept": "application/xml, application/json",
        },
    )
    with opener.open(req, timeout=timeout) as resp:
        assert_official_ncbi_url(resp.geturl())
        data = resp.read(max_bytes + 1)
        if len(data) > max_bytes:
            raise ValueError(f"Response exceeded {max_bytes} byte safety cap for {url}")
        return data


def parse_esearch_xml(xml_bytes: bytes) -> Tuple[int, List[str]]:
    root = ET.fromstring(xml_bytes)
    if root.tag.strip().upper() == "ERROR":
        raise ValueError(
            f"NCBI ESearch returned an error payload: {(root.text or '').strip() or 'unknown error'}"
        )
    err_el = next(root.iter("ERROR"), None)
    if err_el is not None:
        raise ValueError(
            f"NCBI ESearch returned an error payload: {(err_el.text or '').strip() or 'unknown error'}"
        )
    count_el = root.find("Count")
    count_text = (count_el.text or "").strip() if count_el is not None else ""
    if not count_text:
        raise ValueError(
            "NCBI ESearch response is missing Count; refusing to record an API failure as zero hits"
        )
    try:
        total_count = int(count_text)
    except ValueError as exc:
        raise ValueError(f"NCBI ESearch response has a non-numeric Count: {count_text!r}") from exc
    if total_count < 0:
        raise ValueError(f"NCBI ESearch response has a negative Count: {total_count}")
    pmids: List[str] = []
    for el in root.findall("./IdList/Id"):
        if el.text:
            val = el.text.strip()
            if PMID_RE.match(val) and val not in pmids:
                pmids.append(val)
    return total_count, pmids


def parse_esummary_json(json_bytes: bytes, ordered_pmids: List[str]) -> List[dict]:
    payload = json.loads(json_bytes.decode("utf8"))
    if not isinstance(payload, dict):
        raise ValueError("NCBI ESummary response is not a JSON object")
    for error_key in ("error", "ERROR"):
        error_value = payload.get(error_key)
        if error_value:
            raise ValueError(f"NCBI ESummary returned an error payload: {error_value}")
    result = payload.get("result")
    if not isinstance(result, dict) or not result:
        raise ValueError(
            "NCBI ESummary response is missing result; refusing to record an API failure as zero citations"
        )
    records: List[dict] = []
    for pmid in ordered_pmids:
        item = result.get(pmid)
        if not isinstance(item, dict):
            continue
        pmcid: Optional[str] = None
        doi: Optional[str] = None
        for aid in item.get("articleids") or []:
            idtype = str(aid.get("idtype") or "").lower()
            val = str(aid.get("value") or "").strip()
            if idtype == "pmc":
                cand = val if val.startswith("PMC") else f"PMC{val}"
                if PMCID_RE.match(cand):
                    pmcid = cand
            elif idtype == "doi" and val:
                doi = val
        authors = [
            str(a.get("name")).strip()
            for a in (item.get("authors") or [])[:3]
            if isinstance(a, dict) and a.get("name")
        ]
        records.append(
            {
                "pmid": pmid,
                "pmcid": pmcid,
                "doi": doi,
                "title": str(item.get("title") or "").strip(),
                "journal": str(item.get("fulljournalname") or item.get("source") or "").strip(),
                "pubDate": str(item.get("pubdate") or "").strip(),
                "pubTypes": sorted(
                    str(t).strip() for t in (item.get("pubtype") or []) if str(t).strip()
                ),
                "firstAuthors": authors,
                "pubmedUrl": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
                "pmcUrl": f"https://pmc.ncbi.nlm.nih.gov/articles/{pmcid}/" if pmcid else None,
            }
        )
    return records


def run_live_retrieval(out_dir: Path = DEFAULT_LIVE_OUT) -> dict:
    assert_safe_output_path(out_dir)
    plan = build_offline_plan()
    retrieved_cases = []
    unique_pmids = set()
    unique_pmcids = set()

    for idx, case in enumerate(plan["cases"]):
        if idx > 0:
            time.sleep(REQUEST_DELAY_SECONDS)
        esearch_params = urlencode(
            {
                "db": "pubmed",
                "term": case["pubmedQuery"],
                "retmax": str(case["maxResults"]),
                "sort": "relevance",
                "retmode": "xml",
            }
        )
        esearch_bytes = _fetch_official_bytes(f"{ESEARCH_URL}?{esearch_params}", MAX_ESEARCH_BYTES)
        total_hits, pmids = parse_esearch_xml(esearch_bytes)

        excluded_set = set(case["excludePriorPmids"])
        filtered_pmids = [p for p in pmids if p not in excluded_set][: case["maxResults"]]

        citations: List[dict] = []
        if filtered_pmids:
            time.sleep(REQUEST_DELAY_SECONDS)
            esum_params = urlencode(
                {
                    "db": "pubmed",
                    "id": ",".join(filtered_pmids),
                    "retmode": "json",
                }
            )
            esum_bytes = _fetch_official_bytes(f"{ESUMMARY_URL}?{esum_params}", MAX_ESUMMARY_BYTES)
            citations = parse_esummary_json(esum_bytes, filtered_pmids)

        for c in citations:
            unique_pmids.add(c["pmid"])
            if c["pmcid"]:
                unique_pmcids.add(c["pmcid"])

        retrieved_cases.append(
            {
                "caseId": case["caseId"],
                "sourceScfId": case["sourceScfId"],
                "targetScfId": case["targetScfId"],
                "triageMode": case["triageMode"],
                "pubmedQuery": case["pubmedQuery"],
                "totalPubmedHits": total_hits,
                "excludedPriorPmidsSkipped": sorted(p for p in pmids if p in excluded_set),
                "retainedCitationCount": len(citations),
                "citations": citations,
                "directionalityClass": "NOT_ASSESSED",
                "clinicalApproval": "NOT_GRANTED",
            }
        )

    core = {
        "schemaVersion": 1,
        "artifact": "wave03-pubmed-metadata-retrieval",
        "waveId": EXPECTED_WAVE_ID,
        "scope": RETRIEVAL_SCOPE,
        "planSha256": plan["planSha256"],
        "retrievedAtUtc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "clinicalApproval": "NOT_GRANTED",
        "terminologyApproval": "NOT_GRANTED",
        "regulatoryApproval": "NOT_GRANTED",
        "automatedMedicalApprovals": 0,
        "runtimeEligible": False,
        "abstractBodiesStored": 0,
        "summary": {
            "casesSearched": len(retrieved_cases),
            "casesWithAtLeastOneCitation": sum(
                1 for c in retrieved_cases if c["retainedCitationCount"] > 0
            ),
            "uniquePmidsRetained": len(unique_pmids),
            "uniquePmcidsAvailable": len(unique_pmcids),
        },
        "cases": retrieved_cases,
    }
    doc = {**core, "runSha256": sha(core)}

    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "wave03-pubmed-retrieval.json").write_text(
        json.dumps(doc, indent=2, ensure_ascii=False) + "\n", encoding="utf8"
    )
    with (out_dir / "wave03-pubmed-retrieval.csv").open("w", newline="", encoding="utf8") as fp:
        writer = csv.writer(fp, lineterminator="\n")
        writer.writerow(
            [
                "caseId",
                "sourceScfId",
                "targetScfId",
                "triageMode",
                "totalPubmedHits",
                "pmid",
                "pmcid",
                "doi",
                "pubDate",
                "pubTypes",
                "journal",
                "title",
                "pubmedUrl",
            ]
        )
        for case in retrieved_cases:
            if not case["citations"]:
                writer.writerow(
                    [
                        case["caseId"],
                        case["sourceScfId"],
                        case["targetScfId"],
                        case["triageMode"],
                        case["totalPubmedHits"],
                        "",
                        "",
                        "",
                        "",
                        "",
                        "",
                        "",
                        "",
                    ]
                )
            for cit in case["citations"]:
                writer.writerow(
                    [
                        case["caseId"],
                        case["sourceScfId"],
                        case["targetScfId"],
                        case["triageMode"],
                        case["totalPubmedHits"],
                        cit["pmid"],
                        cit["pmcid"] or "",
                        cit["doi"] or "",
                        cit["pubDate"],
                        ";".join(cit["pubTypes"]),
                        cit["journal"],
                        cit["title"],
                        cit["pubmedUrl"],
                    ]
                )

    md_lines = [
        "# WAVE-03 Live PubMed/PMC Metadata Retrieval Snapshot",
        "",
        f"- **Run SHA-256:** `{doc['runSha256']}`",
        f"- **Plan SHA-256:** `{doc['planSha256']}`",
        f"- **Retrieved UTC:** `{doc['retrievedAtUtc']}`",
        f"- **Summary:** `{doc['summary']['casesSearched']}` queries, `{doc['summary']['casesWithAtLeastOneCitation']}` with hits, `{doc['summary']['uniquePmidsRetained']}` unique PMIDs (`{doc['summary']['uniquePmcidsAvailable']}` with PMCIDs), `abstractBodiesStored: 0`.",
        "",
        "| Case | Source | Target | Total Hits | Retained | Top PMIDs |",
        "| --- | --- | --- | ---: | ---: | --- |",
    ]
    for case in retrieved_cases:
        top_ids = ", ".join(c["pmid"] for c in case["citations"][:4]) or "—"
        md_lines.append(
            f"| `{case['caseId']}` | `{case['sourceScfId']}` | `{case['targetScfId']}` | "
            f"{case['totalPubmedHits']} | {case['retainedCitationCount']} | {top_ids} |"
        )
    (out_dir / "WAVE-03-PUBMED-RETRIEVAL.md").write_text("\n".join(md_lines) + "\n", encoding="utf8")
    return doc


def validate_retrieval_artifact(json_path: Path) -> dict:
    plan = build_offline_plan()
    doc = json.loads(json_path.read_text(encoding="utf8"))
    expected_sha = sha({k: v for k, v in doc.items() if k != "runSha256"})
    if doc.get("runSha256") != expected_sha:
        raise ValueError("Retrieval artifact runSha256 mismatch")
    if doc.get("planSha256") != plan["planSha256"]:
        raise ValueError("Retrieval artifact planSha256 does not match current WAVE-03 plan")
    if (
        doc.get("clinicalApproval") != "NOT_GRANTED"
        or doc.get("terminologyApproval") != "NOT_GRANTED"
        or doc.get("regulatoryApproval") != "NOT_GRANTED"
        or doc.get("automatedMedicalApprovals") != 0
        or doc.get("runtimeEligible") is not False
        or doc.get("abstractBodiesStored") != 0
    ):
        raise ValueError("Retrieval artifact violated fail-closed governance invariants")

    expected_pairs = {(c["caseId"], c["sourceScfId"], c["targetScfId"]) for c in plan["cases"]}
    seen_pairs = set()
    for case in doc.get("cases") or []:
        seen_pairs.add((case["caseId"], case["sourceScfId"], case["targetScfId"]))
        if case.get("clinicalApproval") != "NOT_GRANTED":
            raise ValueError("Retrieval artifact case violated fail-closed clinicalApproval invariant")
        for cit in case.get("citations") or []:
            if "abstract" in cit or "abstractText" in cit:
                raise ValueError("Abstract bodies must never be stored")
            if not PMID_RE.match(str(cit.get("pmid", ""))):
                raise ValueError(f"Invalid PMID in retrieval artifact: {cit.get('pmid')}")
    if seen_pairs != expected_pairs:
        raise ValueError("Retrieval artifact does not match exact WAVE-03 planned pair set")
    return doc


def write_offline_plan(plan: dict, out_dir: Path = STAGING_DIR) -> None:
    assert_safe_output_path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "wave03-triage-plan.json").write_text(
        json.dumps(plan, indent=2, ensure_ascii=False) + "\n", encoding="utf8"
    )
    (out_dir / "WAVE-03-TRIAGE-REPORT.md").write_text(
        render_plan_markdown(plan), encoding="utf8"
    )


def check_offline_plan(out_dir: Path = STAGING_DIR) -> dict:
    plan = build_offline_plan()
    expected_json = json.dumps(plan, indent=2, ensure_ascii=False) + "\n"
    expected_md = render_plan_markdown(plan)
    json_path = out_dir / "wave03-triage-plan.json"
    md_path = out_dir / "WAVE-03-TRIAGE-REPORT.md"
    if not json_path.exists() or not md_path.exists():
        raise FileNotFoundError(
            f"Missing committed WAVE-03 staging artifacts in {out_dir}; run --build-plan first"
        )
    declared_files = {
        "WAVE-03-CANDIDATE-TRIAGE-DOSSIER.md",
        "WAVE-03-TRIAGE-REPORT.md",
        "wave03-candidate-triage-dossier.json",
        "wave03-triage-plan.json",
    }
    actual_files = sorted(p.name for p in out_dir.iterdir())
    undeclared = sorted(set(actual_files) - declared_files)
    if undeclared:
        raise ValueError(f"Undeclared files in {out_dir}: {undeclared}")
    if json_path.read_text(encoding="utf8") != expected_json:
        raise ValueError("wave03-triage-plan.json drifted from deterministic regeneration")
    if md_path.read_text(encoding="utf8") != expected_md:
        raise ValueError("WAVE-03-TRIAGE-REPORT.md drifted from deterministic regeneration")
    return plan


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--check", action="store_true", help="Verify committed WAVE-03 offline plan byte-for-byte (default)"
    )
    mode.add_argument(
        "--build-plan", action="store_true", help="Regenerate committed offline WAVE-03 staging plan"
    )
    mode.add_argument(
        "--fetch-live", action="store_true", help="Query official NCBI E-utilities for PubMed/PMC metadata"
    )
    mode.add_argument("--validate", type=Path, help="Validate a live retrieval JSON artifact")
    parser.add_argument(
        "--out", type=Path, default=DEFAULT_LIVE_OUT, help="Output directory for --fetch-live"
    )
    args = parser.parse_args(argv)

    if args.build_plan:
        plan = build_offline_plan()
        write_offline_plan(plan)
        print(
            f"Wrote WAVE-03 offline triage plan ({plan['counts']['plannedSearchCases']} queries, "
            f"sha={plan['planSha256'][:12]})"
        )
        return 0
    if args.fetch_live:
        doc = run_live_retrieval(out_dir=args.out)
        print(
            f"Retrieved {doc['summary']['uniquePmidsRetained']} unique PMIDs "
            f"({doc['summary']['uniquePmcidsAvailable']} with PMC IDs) across "
            f"{doc['summary']['casesSearched']} WAVE-03 queries -> {args.out} "
            f"(sha={doc['runSha256'][:12]})"
        )
        return 0
    if args.validate:
        doc = validate_retrieval_artifact(args.validate)
        print(
            f"VALID WAVE-03 retrieval artifact ({doc['summary']['casesSearched']} cases, "
            f"sha={doc['runSha256'][:12]})"
        )
        return 0

    plan = check_offline_plan()
    print(
        f"OK WAVE-03 offline triage plan matches byte-for-byte "
        f"({plan['counts']['plannedSearchCases']} queries, sha={plan['planSha256'][:12]})"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
