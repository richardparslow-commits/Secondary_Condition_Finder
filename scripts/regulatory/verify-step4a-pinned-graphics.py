"""Verify the dated eCFR page-linked PNG evidence, never infer approvals."""
import gzip
import hashlib
import json
from pathlib import Path
import struct
import xml.etree.ElementTree as ET
import zlib

ROOT = Path(__file__).resolve().parents[2]
DIR = Path("docs/regulatory-source-review/pinned-edition-graphics")
MANIFEST = DIR / "manifest.json"
PROVENANCE = Path("data/regulatory/ecfr-part4-inventory/source-provenance.json")
GROUPS = {
    "4.71": "ECFRd3005f7d828ea7b", "4.71a": "ECFRd3005f7d828ea7b",
    "4.76a": "ECFRaef02c2cebadb31", "4.77": "ECFRaef02c2cebadb31",
    "4.85": "ECFR378242b2776122d",
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def png_dimensions(raw):
    require(raw.startswith(b"\x89PNG\r\n\x1a\n"), "not a PNG")
    pos, dims, idat, ended = 8, None, False, False
    while pos + 12 <= len(raw):
        length = struct.unpack_from(">I", raw, pos)[0]
        end = pos + 12 + length
        require(end <= len(raw), "truncated PNG")
        chunk = raw[pos + 4:pos + 8 + length]
        require(zlib.crc32(chunk) == struct.unpack_from(">I", raw, end - 4)[0], "PNG CRC mismatch")
        if chunk[:4] == b"IHDR":
            require(pos == 8 and length == 13, "invalid PNG header")
            dims = list(struct.unpack_from(">II", chunk, 4))
        elif chunk[:4] == b"IDAT":
            require(dims is not None, "missing PNG header")
            idat = True
        elif chunk[:4] == b"IEND":
            require(length == 0 and end == len(raw), "invalid PNG end")
            ended = True
            break
        pos = end
    require(dims and all(0 < d <= 10000 for d in dims) and idat and ended, "incomplete PNG")
    return dims


def verify(root=ROOT, *, manifest=None, read_bytes=None):
    read = read_bytes or (lambda p: (root / p).read_bytes())
    manifest = json.loads(read(MANIFEST)) if manifest is None else manifest
    provenance = json.loads(read(PROVENANCE))
    gz = read(Path(provenance["localFixture"]["path"]))
    require(sha(gz) == provenance["localFixture"]["gzSha256"], "XML archive hash mismatch")
    xml = gzip.decompress(gz)
    require(sha(xml) == provenance["xmlSha256"] == manifest["sourceXmlSha256"], "XML hash mismatch")
    require(manifest["edition"] == provenance["editionDate"] == "2026-12-11", "edition mismatch")
    part = ET.fromstring(xml)
    expected = [(s.get("N"), i.get("src")) for s in part.iter("DIV8") for i in s.iter("img")]
    rows = manifest["graphics"]
    require(len(expected) == len(set(expected)) == len(list(part.iter("img"))) == 9, "XML graphic scope mismatch")
    require([(r["section"], r["graphicReference"]) for r in rows] == expected, "graphics membership mismatch")
    require(manifest["summary"] == dict(xmlReferences=9, datedPageLinkedPngsVerified=9,
            exactLegacyGifBytesVerified=0, qualifiedApprovals=0, coverageEligible=0,
            coverageGate="BLOCKED"), "unapproved coverage assertion")
    require(manifest["observationAttribution"] and manifest["retrievalDate"] == "2026-12-25", "missing provenance")
    for row in rows:
        sec, ref = row["section"], row["graphicReference"]
        ident = Path(ref).stem.upper()
        path = DIR / (ident + ".png")
        require(row["identifier"] == ident and row["path"] == str(path), "asset identity mismatch")
        require(row["edition"] == manifest["edition"], "asset edition mismatch")
        require(row["sectionUrl"] == f"https://www.ecfr.gov/on/2026-12-11/title-38/chapter-I/part-4/subpart-B/subject-group-{GROUPS[sec]}/section-{sec}", "section URL mismatch")
        require(row["assetUrl"] == f"https://img.federalregister.gov/{ident}/{ident}_original_size.png", "publisher URL mismatch")
        data = read(path)
        require(len(data) == row["byteLength"] and sha(data) == row["sha256"], "asset byte integrity mismatch")
        require(png_dimensions(data) == row["dimensions"], "PNG dimensions mismatch")
        require(row["reviewDecision"] == "PENDING" and row["clinicalApproval"] == row["regulatoryApproval"] == "NOT_GRANTED"
                and row["runtimeEligible"] is False and row["coverageEligible"] is False, "unapproved graphic cannot be covered")
        require(row["kind"] and row["observation"], "missing visual observation")
    require([(r["graphicReference"], c) for r in rows for c in r["observedDiagnosticCodes"]]
            == [("/graphics/er11my99.006.gif", "6100")], "diagnostic identity discrepancy")
    hearing = manifest["hearingVisualCrosscheck"]
    require(hearing["reviewDecision"] == "PENDING" and hearing["diagnosticCode"] == "6100"
            and hearing["sourceGraphicIdentifiers"] == ["ER11MY99.005", "ER11MY99.006"]
            and hearing["attribution"], "invalid or approved hearing transcription")
    require(len(hearing["VI"]) == 9 and all(len(row) == 9 for row in hearing["VI"])
            and len(hearing["VIA"]) == 11 and len(hearing["VII"]) == 11
            and all(len(row) == 11 and all(v is not None for v in row[:i+1])
                    and all(v is None for v in row[i+1:]) for i, row in enumerate(hearing["VII"])),
            "hearing table shape or blank-cell drift")
    require(hearing["VIIStarCell"]["row"] == hearing["VIIStarCell"]["column"] == "XI"
            and hearing["VIIStarCell"]["marker"] == "*" and hearing["VII"][0][0] == 100,
            "hearing footnote mismatch")
    return manifest


if __name__ == "__main__":
    verify()
    print("9 dated-page-linked PNGs verified; legacy GIF bytes 0; qualified approvals 0; coverage BLOCKED")
