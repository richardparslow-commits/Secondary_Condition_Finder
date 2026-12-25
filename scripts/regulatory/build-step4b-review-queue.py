"""Offline Step 4A independent XML check and Step 4B review preparation.

No mapping, exclusion, identity admission or clinical/regulatory approval is
authorized by this tool. Only exact normalized full-label matches are suggested.
"""
import argparse
import collections
import gzip
import hashlib
import json
from pathlib import Path
import re
import runpy
import unicodedata
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
PART4 = Path("data/regulatory/ecfr-part4-inventory")
OUT = Path("data/regulatory/reconciliation/step4b-review-preparation-v1.json")
CODE = re.compile(r"[5-9][0-9]{3}")
LEADING_CODE = re.compile(r"^([5-9][0-9]{3})(?:\s|[.:—]|$)")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def load(root, path):
    return json.loads((root / path).read_bytes())


def sha(data):
    return hashlib.sha256(data).hexdigest()


def unique(rows, key, label):
    indexed = {}
    for row in rows:
        identity = row[key]
        require(identity and identity not in indexed, f"{label}: duplicate/empty identity {identity}")
        indexed[identity] = row
    require(indexed, f"{label}: empty inventory")
    return indexed


def text(element):
    return " ".join("".join(element.itertext()).split())


def independent_inventory(xml, records):
    """Use ElementTree independently of the JS extraction/reconciliation."""
    part = ET.fromstring(xml)
    require(part.tag == "DIV5" and part.get("N") == "4", "Wrong source part")
    appendices = {x.get("N"): x for x in part.iter("DIV9")}
    require(set(appendices) == {f"Appendix {x} to Part 4" for x in "ABC"}, "Missing appendix")
    indexed = collections.defaultdict(list)
    for row in appendices["Appendix B to Part 4"].iter("TR"):
        if len(row) >= 2 and CODE.fullmatch(text(row[0])):
            indexed[text(row[0])].append(text(row[1]))
    operative = collections.defaultdict(set)
    sections = list(part.iter("DIV8"))
    for section in sections:
        for element in section.iter():
            if element.tag not in {"TR", "FP-2", "P", "FP", "FP-1", "P-1", "P-2"}:
                continue
            cell = element[0] if element.tag == "TR" and len(element) else element
            match = LEADING_CODE.match(text(cell))
            if match:
                operative[match[1]].add(section.get("N"))
    expected_index = {k for k, v in records.items() if v["appendixBStatus"] in {"indexed", "indexed_as_removed"}}
    expected_operative = {k for k, v in records.items() if v["operativeSectionStatus"].startswith("evaluated_")}
    require(set(indexed) == expected_index, f"Appendix B membership drift: {sorted(set(indexed) ^ expected_index)}")
    require(set(operative) == expected_operative, f"Schedule membership drift: {sorted(set(operative) ^ expected_operative)}")
    for code, locations in operative.items():
        require(locations <= set(records[code]["carryingSections"]), f"Schedule section mismatch for {code}")
    return {
        "method": "Independent Python ElementTree; Appendix B first-cell IDs and leading schedule table/paragraph IDs",
        "appendixBIdentities": len(indexed),
        "operativeLikeIdentities": len(operative),
        "xmlSectionNodesIncludingReservedRanges": len(sections),
        "appendices": sorted(appendices),
        "appendixBMembershipMismatch": [],
        "operativeMembershipMismatch": [],
        "operativeSectionMismatch": [],
        "limitations": "Checks the pinned XML membership, not legal effective dates, completeness of rule semantics, exclusions or regulatory approval.",
    }


def normalize(label):
    # No token similarity, stemming, synonym inference, fuzzy or AI matches.
    return " ".join(re.findall(r"[^\W_]+", unicodedata.normalize("NFKC", label).casefold()))


def prepare(catalog, queue, records, identity_records, exclusions):
    require(set(catalog) == set(queue), "SCF queue/catalog identity drift")
    require(set(records) == {k for k, v in identity_records.items() if v["hasCodeRecord"]}, "Code universe drift")
    require(set(exclusions) <= set(identity_records), "Unaccounted exclusion")
    require(all(v["approvalDecision"] == "PENDING" for v in exclusions.values()), "Unexpected exclusion approval")
    for key, row in identity_records.items():
        require(row["regulatoryApproval"] == "NOT_GRANTED" and row["reviewStatus"] == "REGULATORY_REVIEW_REQUIRED", f"Unexpected regulatory decision: {key}")
    expected_exclusions = {key for key, row in identity_records.items() if row["status"] != "active"}
    require(set(exclusions) == expected_exclusions, "Pending exclusion identity mismatch")
    labels = collections.defaultdict(list)
    for key, code in records.items():
        require(code["regulatoryApproval"] == "NOT_GRANTED" and code["reviewStatus"] == "REGULATORY_REVIEW_REQUIRED", f"Unexpected code approval: {key}")
        require(code["status"] == identity_records[key]["status"], f"Code status drift: {key}")
        if code["title"] and normalize(code["title"]):
            labels[normalize(code["title"])].append(key)
    by_scf, by_code = [], collections.defaultdict(list)
    for key, condition in sorted(catalog.items()):
        q = queue[key]
        citations = [entry["citation"] for entry in condition["ratingSchedule"]]
        require(q["preferred_name"] == condition["name"] and q["aliases"] == condition["aliases"] and q["existing_rating_schedule_citations"] == citations, f"Queue/catalog label or citation drift: {key}")
        pointer = q["quarantine_pointer_for"]
        require(not pointer or (pointer in catalog and pointer != key), f"Invalid quarantine pointer: {key}")
        require(q["regulatory_code_status"] == "pending_4b_reconciliation" and not q["va_diagnostic_codes"] and q["regulatory_disposition"] is None, f"Unexpected existing mapping: {key}")
        matches = collections.defaultdict(list)
        if not pointer:
            for kind, label in [("preferred_name", condition["name"])] + [("alias", a) for a in condition["aliases"]]:
                for code in labels.get(normalize(label), []):
                    matches[code].append({"field": kind, "label": label})
        candidates = []
        for code, matched in sorted(matches.items()):
            item = records[code]
            section = item["sectionCitation"]
            candidate = {
                "code": code, "title": item["title"], "codeStatus": item["status"],
                "matchedLabels": matched, "sourceLocator": item["sourceLocator"],
                "sourceChecksum": item["sourceChecksum"],
                "catalogSectionCorroboration": "MATCH" if section in citations else ("NO_CITATIONS" if not citations else "NO_MATCH"),
                "reviewStatus": "PENDING_QUALIFIED_REVIEW",
                "mappingApproval": "NOT_GRANTED",
            }
            candidates.append(candidate)
            by_code[code].append(key)
        by_scf.append({
            "scfId": key, "preferredName": condition["name"], "bodySystem": condition["bodySystem"],
            "existingSectionCitations": citations, "quarantinePointerFor": pointer or None,
            "candidateStatus": "QUARANTINED_POINTER" if pointer else ("EXACT_LABEL_CANDIDATES" if candidates else "NO_EXACT_LABEL_CANDIDATE"),
            "candidates": candidates, "regulatoryDisposition": None, "reviewer": None,
            "mappingApproval": "NOT_GRANTED",
        })
    code_rows = []
    for code, identity in sorted(identity_records.items()):
        record = records.get(code)
        cands = sorted(by_code.get(code, []))
        exclusion = exclusions.get(code)
        code_rows.append({
            "candidateIdentity": code, "identityKind": identity["identityKind"],
            "codeStatus": identity["status"], "title": record["title"] if record else None,
            "sourceLocator": (record or exclusion)["sourceLocator"],
            "sourceChecksum": (record or exclusion)["sourceChecksum"],
            "exactLabelCandidateScfIds": cands,
            "candidateStatus": "PENDING_EXCLUSION_REVIEW" if exclusion else ("EXACT_LABEL_CANDIDATES" if cands else "NO_EXACT_LABEL_CANDIDATE"),
            "exclusionCategory": exclusion["exclusionCategory"] if exclusion else None,
            "regulatoryDisposition": None, "reviewer": None, "mappingApproval": "NOT_GRANTED",
        })
    return by_scf, code_rows


def build(root):
    # Supplemental acquisition gate: verify every dated graphic and explicitly
    # unapproved state; do not rewrite historical candidate lineage or counts.
    runpy.run_path(str(root / "scripts/regulatory/verify-step4a-pinned-graphics.py"))["verify"](root)
    chart = runpy.run_path(str(root / "scripts/regulatory/build-step4a-visual-chart-review.py"))
    require((root / chart["OUT"]).read_bytes() == (json.dumps(chart["build"](root), indent=2, ensure_ascii=False) + "\n").encode(),
            "visual chart review artifact drift")
    inventory_path = PART4 / "diagnostic-codes.json"
    reconciliation_path = PART4 / "reconciliation-anomalies.json"
    provenance_path = PART4 / "source-provenance.json"
    queue_path = Path("docs/master-condition-queue.json")
    inventory, reconciliation, provenance, queue = (load(root, p) for p in [inventory_path, reconciliation_path, provenance_path, queue_path])
    require(inventory["editionDate"] == reconciliation["editionDate"] == provenance["editionDate"], "Edition mismatch")
    fixture_path = Path(provenance["localFixture"]["path"])
    gz = (root / fixture_path).read_bytes()
    xml = gzip.decompress(gz)
    require(sha(gz) == provenance["localFixture"]["gzSha256"] and len(gz) == provenance["localFixture"]["gzBytes"], "Compressed source mismatch")
    require(sha(xml) == inventory["sourceXmlSha256"] == provenance["xmlSha256"] and len(xml) == provenance["xmlBytes"], "Pinned XML mismatch")
    codes = unique(inventory["codes"], "code", "diagnostic codes")
    identities = unique(reconciliation["identityDispositions"], "candidateIdentity", "regulatory candidates")
    exclusions = unique(reconciliation["exclusionRecords"], "candidateIdentity", "exclusions")
    require(len(codes) == inventory["counts"]["total"] and len(identities) == inventory["identityAccounting"]["canonicalIdentityTotal"], "Inventory total mismatch")
    catalog_paths = sorted((root / "data/conditions").glob("*.json"))
    catalog = unique([c for p in catalog_paths for c in json.loads(p.read_bytes())["conditions"]], "id", "SCF catalog")
    scf_queue = unique(queue["rows"], "scf_id", "master queue")
    require(len(scf_queue) == queue["rowCount"], "Queue count mismatch")
    review = independent_inventory(xml, codes)
    by_scf, by_code = prepare(catalog, scf_queue, codes, identities, exclusions)
    return {
        "schemaVersion": 1, "artifact": "step4b-review-preparation",
        "status": "DRAFT_BLOCKED_PENDING_STEP4A_SIGNOFF",
        "regulatoryApproval": "NOT_GRANTED", "clinicalApproval": "NOT_GRANTED",
        "automatedMedicalApprovals": 0, "approvedMappings": 0, "approvedExclusions": 0,
        "coverageClaim": "NONE; enumeration and lexical discovery are not verified regulatory coverage",
        "sourceEdition": inventory["editionDate"],
        "sourceXmlSha256": sha(xml),
        "historicalScfBaselineCommit": queue["baselineCommit"],
        "inputs": {str(p): sha((root / p).read_bytes()) for p in (inventory_path, reconciliation_path, provenance_path, queue_path, fixture_path, *[p.relative_to(root) for p in catalog_paths])},
        "independentXmlCheck": review,
        "summary": {
            "scfIdentities": len(by_scf), "regulatoryCandidates": len(by_code), "diagnosticCodeRecords": len(codes),
            "scfCandidateStatuses": dict(sorted(collections.Counter(r["candidateStatus"] for r in by_scf).items())),
            "regulatoryCandidateStatuses": dict(sorted(collections.Counter(r["candidateStatus"] for r in by_code).items())),
            "candidatePairs": sum(len(r["candidates"]) for r in by_scf),
            "candidatePairsByCodeStatus": dict(sorted(collections.Counter(c["codeStatus"] for r in by_scf for c in r["candidates"]).items())),
            "candidatePairsBySectionCorroboration": dict(sorted(collections.Counter(c["catalogSectionCorroboration"] for r in by_scf for c in r["candidates"]).items())),
            "pendingRegulatoryDecisions": len(by_code),
            "pendingExclusions": len(exclusions),
        },
        "limitations": [
            "Exact full-label equality is only a search hint, including aliases; not clinical equivalence or VA rating eligibility.",
            "A section-only citation is not a diagnostic code. No section-only pairs are generated.",
            "Absence of a lexical candidate does not prove absence of a counterpart or justify admission.",
            "Quarantined pointers are retained for disposition but cannot generate mapping candidates.",
            "Nonactive and non-code identities remain in the review universe and are not eligible for automated approval.",
            "Review decisions, clinical terminology crosswalks, legal effective dates and condition admissions require the governing later steps.",
        ],
        "scfToRegulatory": by_scf, "regulatoryToScf": by_code,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify committed output byte-for-byte; never write")
    args = parser.parse_args()
    data = build(ROOT)
    payload = (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode()
    path = ROOT / OUT
    if args.check:
        require(path.read_bytes() == payload, "Review queue drift; regenerate deliberately")
    else:
        path.write_bytes(payload)
    print(json.dumps(data["summary"], indent=2))


if __name__ == "__main__":
    main()
