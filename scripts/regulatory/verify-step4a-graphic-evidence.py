"""Verify historical graphic evidence without counting it as current-edition coverage."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
EVIDENCE = Path("docs/regulatory-source-review/graphic-evidence-2025.json")
SOURCE = Path("docs/regulatory-source-review/CFR-2025-title38-vol1-part4.pdf")
PROVENANCE = Path("data/regulatory/ecfr-part4-inventory/source-provenance.json")
URL = "https://www.govinfo.gov/content/pkg/CFR-2025-title38-vol1/pdf/CFR-2025-title38-vol1-part4.pdf"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def verify(root=ROOT, *, manifest=None, pdf=None, extract=False):
    if manifest is None:
        manifest = json.loads((root / EVIDENCE).read_bytes())
    if pdf is None:
        pdf = (root / SOURCE).read_bytes()
    provenance = json.loads((root / PROVENANCE).read_bytes())
    xml_gz = (root / provenance["localFixture"]["path"]).read_bytes()
    require(sha(xml_gz) == provenance["localFixture"]["gzSha256"], "XML archive hash mismatch")
    xml = gzip.decompress(xml_gz)
    require(sha(xml) == provenance["xmlSha256"] == manifest["pinnedXml"]["sha256"], "XML hash mismatch")
    require(manifest["pinnedXml"]["edition"] == "2026-12-11", "unexpected XML edition")
    part = ET.fromstring(xml)
    expected = [(s.get("N"), i.get("src")) for s in part.iter("DIV8") for i in s.iter("img")]
    require(len(expected) == len(set(expected)) == len(list(part.iter("img"))) == 9, "XML graphic scope changed")
    source = manifest["source"]
    require(source["path"] == str(SOURCE) and source["url"] == URL, "source locator mismatch")
    require(source["edition"] == "2025-07-01", "historical edition mismatch")
    require(pdf.startswith(b"%PDF-") and len(pdf) == source["byteLength"] and sha(pdf) == source["sha256"], "PDF byte integrity mismatch")
    require(manifest["summary"] == dict(xmlReferences=9, historicalGraphicMatches=9,
                                        exactPinnedEditionGraphicBytesVerified=0,
                                        qualifiedGraphicApprovals=0, coverageGate="BLOCKED"), "historical evidence cannot close coverage")
    rows = manifest["graphics"]
    require([(r["section"], r["graphicReference"]) for r in rows] == expected, "graphic membership/order mismatch")
    require(len({r["pdfPage"] for r in rows}) == 9, "duplicate PDF page")
    for row in rows:
        require(row["annualCfrPrintedGraphicIdentifier"] == Path(row["graphicReference"]).stem.upper(), "graphic identifier mismatch")
        require(row["classification"] == "HISTORICAL_CORROBORATION_ONLY"
                and row["pinnedEditionGraphicBytesVerified"] is False
                and row["qualifiedReviewDecision"] == "PENDING", "unapproved current-edition assertion")
        require(0 < row["pdfPage"] <= source["pdfPageCount"] and row["printedPage"] == 410 + row["pdfPage"], "invalid locator")
    require([(r["graphicReference"], c) for r in rows for c in r["visuallyObservedDiagnosticCodes"]]
            == [("/graphics/er11my99.006.gif", "6100")], "historical diagnostic-code observation changed; review required")
    if extract:
        import io
        import pypdf
        require(source["extractor"] == "pypdf " + pypdf.__version__, "extraction tool version mismatch")
        reader = pypdf.PdfReader(io.BytesIO(pdf))
        require(len(reader.pages) == source["pdfPageCount"], "page count mismatch")
        require([i for i, p in enumerate(reader.pages, 1) if p.images] == [r["pdfPage"] for r in rows], "PDF graphic page coverage mismatch")
        for row in rows:
            page = reader.pages[row["pdfPage"] - 1]
            text = page.extract_text()
            require(row["annualCfrPrintedGraphicIdentifier"] + "</GPH>" in text.upper(), "printed identifier mismatch")
            require(int(text.splitlines()[0].strip()) == row["printedPage"], "printed page mismatch")
            require(len(page.images) == 1, "ambiguous embedded graphic")
            image = page.images[0]
            require(image.name == row["embeddedImageName"] and list(image.image.size) == row["extractedImageDimensions"]
                    and sha(image.image.convert("RGB").tobytes()) == row["decodedRgbPixelSha256"]
                    and len(image.image.convert("RGB").tobytes()) == row["decodedRgbPixelByteLength"], "embedded image derivative mismatch")
    return manifest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--extract", action="store_true", help="also reproduce the PDF image hashes with the pinned pypdf version")
    args = parser.parse_args()
    verify(extract=args.extract)
    print("9 historical graphics corroborated; exact 2026 bytes: 0; approvals: 0; coverage BLOCKED")
