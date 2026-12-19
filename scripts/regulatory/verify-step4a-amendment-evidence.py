"""Reproduce the dated XML and amendment-index comparison; never approve graphics."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import re
import runpy
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
DIR = Path("docs/regulatory-source-review/amendment-evidence")
SECTIONS = ("4.71", "4.71a", "4.76a", "4.77", "4.85")
START, END = "2025-07-01", "2026-12-11"
FR_DOCUMENTS = {
    "2025-18829": ("Proposed Rule", "4.118"),
    "2025-19229": ("Proposed Rule", "4.116"),
    "2026-01875": ("Proposed Rule", "4.104"),
    "2026-03068": ("Rule", "4.10"),
    "2026-03940": ("Rule", "4.10"),
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def parse_sections(xml):
    rows = list(ET.fromstring(xml).iter("DIV8"))
    result = {r.get("N"): r for r in rows}
    require(len(rows) == len(result) == 101, "section universe changed")
    return result


def verify(root=ROOT, *, manifest=None, overrides=None):
    base = root / DIR
    if manifest is None:
        manifest = json.loads((base / "source-manifest.json").read_bytes())
    require((manifest["windowStart"], manifest["windowEnd"]) == (START, END), "edition window mismatch")
    entries = manifest["sources"]
    expected = {"ecfr-2025.xml.gz", "ecfr-versions.json", "ecfr-corrections.json", "fr-part4.json"} | {d + ".htm.gz" for d in FR_DOCUMENTS}
    require(len(entries) == len(expected) and {x["file"] for x in entries} == expected, "source membership mismatch")
    data = {}
    for entry in entries:
        name = entry["file"]
        raw = (overrides or {}).get(name)
        if raw is None:
            raw = (base / name).read_bytes()
        require(len(raw) == entry["storedBytes"] and sha(raw) == entry["storedSha256"], "source integrity mismatch: " + name)
        raw = gzip.decompress(raw) if name.endswith(".gz") else raw
        require(len(raw) == entry["sourceBytes"] and sha(raw) == entry["sourceSha256"], "decoded source integrity mismatch: " + name)
        data[name[:-3] if name.endswith(".htm.gz") else name] = raw
    graphic = runpy.run_path(str(root / "scripts/regulatory/verify-step4a-graphic-evidence.py"))["verify"](root)
    prov = json.loads((root / "data/regulatory/ecfr-part4-inventory/source-provenance.json").read_bytes())
    now = gzip.decompress((root / prov["localFixture"]["path"]).read_bytes())
    require(sha(now) == graphic["pinnedXml"]["sha256"] == prov["xmlSha256"], "current XML mismatch")
    old, new = parse_sections(data["ecfr-2025.xml.gz"]), parse_sections(now)
    require(old.keys() == new.keys(), "section membership differs")
    changed = sorted(k for k in old if ET.tostring(old[k]) != ET.tostring(new[k]))
    require(changed == ["4.10"], "unexpected section change")
    # Compare the operative non-citation children, retaining original serialized structure.
    require([ET.tostring(e) for e in old["4.10"] if e.tag != "CITA"] ==
            [ET.tostring(e) for e in new["4.10"] if e.tag != "CITA"], "4.10 operative text changed")
    require("91 FR 9712" in "".join(new["4.10"].find("CITA").itertext()), "rescission citation missing")
    rows = []
    for section in SECTIONS:
        old_bytes, new_bytes = ET.tostring(old[section]), ET.tostring(new[section])
        require(old_bytes == new_bytes, "graphic-bearing section differs")
        refs = [e.get("src") for e in new[section].iter("img")]
        require(refs == [r["graphicReference"] for r in graphic["graphics"] if r["section"] == section], "graphic references differ")
        rows.append(dict(section=section, serializedElementSha256=sha(new_bytes), graphicReferences=refs))
    versions = json.loads(data["ecfr-versions.json"])
    all_versions = versions["content_versions"]
    require(len(all_versions) == int(versions["meta"]["result_count"]) == 311, "incomplete version index")
    in_window = [r for r in all_versions if any(START <= r[k] <= END for k in ("date", "amendment_date", "issue_date"))]
    require([(r["identifier"], r["date"]) for r in in_window] == [("4.10", "2026-02-17"), ("4.10", "2026-02-27")], "unexpected version event")
    corrections = json.loads(data["ecfr-corrections.json"])["ecfr_corrections"]
    relevant = [c for c in corrections if any(r.get("hierarchy", {}).get("section") in SECTIONS for r in c["cfr_references"])]
    require(not any(START <= c[k] <= END for c in relevant for k in ("error_corrected", "error_occurred")), "intervening graphic section correction")
    fr = json.loads(data["fr-part4.json"])
    require(fr["total_pages"] == 1 and fr["count"] == len(fr["results"]) == 5, "incomplete Federal Register result")
    require({r["document_number"] for r in fr["results"]} == FR_DOCUMENTS.keys(), "unexpected Federal Register membership")
    for doc in fr["results"]:
        number = doc["document_number"]
        typ, section = FR_DOCUMENTS[number]
        require(doc["type"] == typ and START <= doc["publication_date"] <= END, "Federal Register metadata mismatch")
        body = data[number + ".htm"].decode()
        require("[FR Doc No: " + number + "]" in body and re.search(r"Sec\.\s+" + re.escape(section) + r"\b", body), "Federal Register document mismatch")
        require(not re.search(r"Sec\.\s+(?:4\.71a?|4\.76a|4\.77|4\.85)\b", body), "graphic section referenced in document; review required")
    require("Revise Sec.  4.10" in data["2026-03068.htm"].decode() and
            "Revise and republish Sec.  4.10" in data["2026-03940.htm"].decode(), "amendatory instructions missing")
    return dict(sectionCount=101, changedSections=changed, graphicSectionMatches=rows, historicalGraphicMatches=9,
                indexedPart4VersionEvents=2, indexedGraphicSectionCorrectionsInWindow=0,
                indexedFederalRegisterDocuments=5, exactPinnedEditionGraphicBytesVerified=0,
                qualifiedApprovals=0, coverageGate="BLOCKED")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    output = (json.dumps(verify(), indent=2) + "\n").encode()
    path = ROOT / DIR / "comparison-report.json"
    if args.check:
        require(path.read_bytes() == output, "comparison report drift")
    else:
        path.write_bytes(output)
    print("Five graphic-bearing sections match; nine references; exact bytes 0; approvals 0; BLOCKED")
