"""Offline reviewer aid; not an authority approval or complete coverage claim."""
import argparse
import gzip
import hashlib
import json
import runpy
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
DIR = Path("data/regulatory/ecfr-part4-inventory")
OUT = Path("docs/phase1-step4a-source-review-packet.md")

# Independently located official records. Group-level research leads are not
# evidence that each code was amended by every linked document.
GROUPS = {
    "musculoskeletal": (
        "5018 5020 5022",
        "Verify each removal and its effective date; 5020 Appendix A date differs from the general rule effective date.",
        [("85 FR 76453 final rule", "https://www.govinfo.gov/content/pkg/FR-2020-11-30/html/2020-25450.htm"),
         ("85 FR 85523 correction", "https://www.govinfo.gov/content/pkg/FR-2020-12-29/html/2020-26907.htm"),
         ("86 FR 8142 correction", "https://www.govinfo.gov/content/pkg/FR-2021-02-04/html/2021-01289.htm")]),
    "eye": (
        "6003 6004 6005 6028 6031 6033 6064 6065 6067 6068 6069 6070 6071 6072 6073 6074 6075 6076 6077 6078 6079 6092",
        "Distinguish historical codes, duplicate index titles and operative rows; locate code-specific amendment instructions. The 2008 agenda entry is a locator, not the underlying final rule.",
        [("73 FR 66543 locator (official regulatory agenda)", "https://www.reginfo.gov/public/do/eAgendaViewRule?RIN=2900-AH43&pubId=200904"),
         ("83 FR 15316 final rule", "https://www.govinfo.gov/content/pkg/FR-2018-04-10/html/2018-06928.htm"),
         ("2025 CFR section 4.79", "https://www.govinfo.gov/content/pkg/CFR-2025-title38-vol1/xhtml/CFR-2025-title38-vol1-sec4-79.html")]),
    "hearing": (
        "6100 6260",
        "Priority: DC 6100 is printed in Table VII of the official 2025 CFR and 1999 final rule. The pinned XML represents tables as graphics. Do not approve its proposed exclusion. Reconcile the exact graphic bytes, intervening final rules and separate-evaluation notes.",
        [("1999 final rule, Table VII, printed page 25209", "https://www.govinfo.gov/content/pkg/FR-1999-05-11/pdf/99-11768.pdf#page=8"),
         ("2025 CFR section 4.85 Table VII", "https://www.govinfo.gov/content/pkg/CFR-2025-title38-vol1/pdf/CFR-2025-title38-vol1-sec4-85.pdf#page=4"),
         ("68 FR 25822 final-rule locator", "https://www.reginfo.gov/public/do/eAgendaViewRule?RIN=2900-AK86&pubId=200310")]),
    "digestive": (
        "7305 7306 7316 7321 7322 7324 7339 7340",
        "Check individual removal instructions and claim-period applicability against the final rule and corrections.",
        [("89 FR 19735 final rule", "https://www.govinfo.gov/content/pkg/FR-2024-03-20/html/2024-05138.htm")]),
    "hematologic": (
        "7700",
        "Verify the instruction removing 7700, historical claims, and applicable subsequent amendments; no automatic substitute code.",
        [("83 FR 54250 final rule", "https://www.govinfo.gov/content/pkg/FR-2018-10-29/html/2018-23517.htm")]),
    "skin": (
        "7803",
        "Review removal and legacy applicability; reconcile surviving cross-references in the pinned schedule without inferring current standalone evaluation.",
        [("73 FR 54708 final rule", "https://www.govinfo.gov/content/pkg/FR-2008-09-23/html/E8-21980.htm"),
         ("77 FR 2910 applicability correction", "https://www.govinfo.gov/content/pkg/FR-2012-01-20/pdf/2012-994.pdf#page=1"),
         ("2018 skin final rule", "https://www.govinfo.gov/content/pkg/FR-2018-07-13/pdf/2018-14957.pdf")]),
    "mental": (
        "9202 9203 9204 9205 9208 9326 9327",
        "Compare each code in the 2014 rule, the current operative schedule and Appendix A; resolve 9208 and 9326 conflicting authority without deciding medical identity.",
        [("79 FR 45093 interim final rule", "https://www.govinfo.gov/app/details/FR-2014-08-04/2014-18150"),
         ("80 FR 14308 final rule", "https://www.govinfo.gov/content/pkg/FR-2015-03-19/pdf/FR-2015-03-19.pdf#page=25")]),
    "numbering": (
        "9999",
        "Review numbering-range language and analogous-code rules; distinguish a numbering artifact from a rated identity.",
        [("2025 CFR section 4.27", "https://www.govinfo.gov/content/pkg/CFR-2025-title38-vol1/xhtml/CFR-2025-title38-vol1-sec4-27.html")]),
}

def read(root, name):
    return (root / DIR / name).read_bytes()

def require(condition, message):
    if not condition:
        raise ValueError(message)

def digest(data):
    return hashlib.sha256(data).hexdigest()

def build(root):
    p = json.loads(read(root, "source-provenance.json"))
    gz = (root / p["localFixture"]["path"]).read_bytes()
    require(digest(gz) == p["localFixture"]["gzSha256"], "compressed digest mismatch")
    xml = gzip.decompress(gz)
    require(digest(xml) == p["xmlSha256"], "XML digest mismatch")
    exclusions_bytes = read(root, "reconciliation-anomalies.json")
    exclusions = json.loads(exclusions_bytes)["exclusionRecords"]
    ids = [r["candidateIdentity"] for r in exclusions]
    require(len(set(ids)) == len(ids) and ids, "duplicate or empty exclusions")
    expected = {}
    for group, (codes, question, sources) in GROUPS.items():
        require(sources and question, "missing source research")
        for code in codes.split():
            require(code not in expected, "duplicate research identity")
            expected[code] = group
    require(set(expected) == set(ids), "exclusion universe changed; review source leads")
    require(all(r["approvalDecision"] == "PENDING" and r["reviewer"] is None and r["reviewDate"] is None for r in exclusions), "unexpected exclusion decision")
    part = ET.fromstring(xml)
    graphics = [(section.get("N"), image.get("src")) for section in part.iter("DIV8") for image in section.iter("img")]
    require(len(graphics) == len(list(part.iter("img"))), "image outside section inventory")
    require(len(graphics) == len(set(graphics)), "duplicate graphic references")
    inventory_bytes = read(root, "diagnostic-codes.json")
    inventory = {r["code"]: r for r in json.loads(inventory_bytes)["codes"]}
    historical = runpy.run_path(str(root / "scripts/regulatory/verify-step4a-graphic-evidence.py"))["verify"](root)
    pinned = runpy.run_path(str(root / 'scripts/regulatory/verify-step4a-pinned-graphics.py'))['verify'](root)
    chart = runpy.run_path(str(root / "scripts/regulatory/build-step4a-visual-chart-review.py"))
    chart_bytes = (json.dumps(chart["build"](root), indent=2, ensure_ascii=False) + "\n").encode()
    require((root / chart["OUT"]).read_bytes() == chart_bytes, "visual chart review artifact drift")
    lines = [
        "# Step 4A source-review packet — pending exclusions and graphic coverage",
        "",
        "Status: **BLOCKED_PENDING_QUALIFIED_REVIEW_AND_GRAPHIC_SOURCE_RECONCILIATION**.",
        "",
        "Research leads only; no clinical or regulatory disposition is approved. This is not a complete legal-edition reconciliation, and most official source links have not been provisioned as checksum-pinned documents. The pinned 2025 annual CFR PDF is historical relative to the 2026-12-11 XML edition.",
        "",
        f"- Pinned XML SHA-256: `{digest(xml)}`",
        f"- Diagnostic inventory SHA-256: `{digest(inventory_bytes)}`",
        f"- Exclusion ledger SHA-256: `{digest(exclusions_bytes)}`",
        f"- Pending exclusion records: **{len(ids)}**; approved: **0**.",
        f"- Graphic references located: **{len(graphics)}**; exact legacy XML GIF bytes verified: **0**; historical graphic matches: **9**; qualified approvals: **0**.",
        f"- Dated eCFR-linked Federal Register PNGs verified: **{pinned['summary']['datedPageLinkedPngsVerified']}**; no coverage or qualified approval inferred.",
        "",
        "## Completeness blocker: graphical schedule content",
        "",
        "Tracked in [issue #757](https://github.com/richardparslow-commits/Secondary_Condition_Finder/issues/757) and the qualified-review gate #755.",
        "",
        "The XML contains references, not embedded graphic bytes. The text-parser parity result therefore does not cover these figures. The official annual CFR and 1999 final rule identify DC 6100 in Table VII; the proposed dangling-reference exclusion is disputed by that evidence. The legacy XML GIF bytes remain unavailable, but the dated eCFR pages link to nine acquired Federal Register PNGs. Do not treat this as a final current-code reclassification or as verified rating coverage.",
        "",
        "| Section | Referenced graphic | Disposition |",
        "| --- | --- | --- |",
    ]
    for section, graphic in graphics:
        lines.append(f"| {section} | `{graphic}` | Dated-page-linked PNG acquired; qualified review pending |")
    lines += [
        "",
        "### Dated eCFR page-linked graphics (December 11, 2026)",
        "",
        "[Pinned PNG evidence manifest](regulatory-source-review/pinned-edition-graphics/manifest.json) records the exact dated section, publisher URL, SHA-256, byte length, pixel dimensions, and AI-attributed visual observation for all nine graphics. The files were acquired December 25, 2026 from the original-size Federal Register links displayed by the dated eCFR sections, not from guessed GIF endpoints. This is direct publisher-linked evidence for the pinned edition, not authenticated annual-edition legal acceptance or proof that original GIF bytes were identical at the pin date.",
        "",
        "| Section | Dated page-linked PNG | Observation |",
        "| --- | --- | --- |",
    ]
    for row in pinned["graphics"]:
        label = Path(row["path"]).name
        lines.append(f"| [{row['section']}]({row['sectionUrl']}) | [{label}](regulatory-source-review/pinned-edition-graphics/{label}) | {row['observation']} |")
    lines += [
        "",
        "The directly linked Table VII visibly identifies DC 6100. An AI-attributed visual transcription of all 158 populated hearing-table cells and 55 blank cells in the two linked PNGs matches the prior candidate transcription. Retain its disputed exclusion and review-only status until qualified regulatory reconciliation. All nine files are source evidence, not coverage credit; no geometry or rating inference is made. Step 4B preparation now validates this supplemental manifest and all image bytes before generating candidates, with historical output and denominator unchanged.",
        "",
        "Reproduce byte, format, scope and fail-closed checks with `python3 scripts/regulatory/verify-step4a-pinned-graphics.py`.",
        "",
        "### Historical official graphic evidence (not current-edition proof)",
        "",
        "[GovInfo 2025 annual CFR source PDF](regulatory-source-review/CFR-2025-title38-vol1-part4.pdf) and [graphic evidence manifest](regulatory-source-review/graphic-evidence-2025.json) are pinned in Git. All nine PDF footer identifiers match the XML references; the images were visually inspected for research leads. The direct eCFR request returned an HTML access-request page and the 2026 annual PDF endpoint returned a not-found page. No exact 2026 GIF bytes were acquired in that historical acquisition attempt. Do not infer unchanged legal content from matching identifiers alone.",
        "",
        f"- PDF SHA-256: `{historical['source']['sha256']}` ({historical['source']['byteLength']} bytes).",
        "- Decoded RGB pixel hashes are reproducible derivative evidence, not original GIF hashes. The PDF remains the source artifact.",
        "- DC 6100 appears explicitly in Table VII, printed page 460. Reopen the proposed exclusion for qualified reconciliation; this is not a current-edition classification.",
        "",
        "| XML graphic | Annual CFR printed page | Visual research lead |",
        "| --- | --- | --- |",
    ]
    for row in historical["graphics"]:
        lines.append(f"| `{row['graphicReference']}` | {row['printedPage']} | {row['visualLabel']}: {row['reviewImpact']} |")
    amendment = runpy.run_path(str(root / "scripts/regulatory/verify-step4a-amendment-evidence.py"))["verify"](root)
    lines += [
        "",
        "### Intervening amendment reconciliation (engineering evidence)",
        "",
        "[Source manifest](regulatory-source-review/amendment-evidence/source-manifest.json) and [comparison report](regulatory-source-review/amendment-evidence/comparison-report.json) pin the July 1, 2025 eCFR Part 4 XML, version and correction indexes, Federal Register search response and all five linked GovInfo documents. The December 11, 2026 XML is the existing pinned source.",
        "",
        f"- All {amendment['sectionCount']} XML section/range identifiers match between editions. The only changed serialized section element is § 4.10, whose operative text matches after the February 27, 2026 rescission (91 FR 9712); its source citation changed.",
        "- All five graphic-bearing sections have identical serialized XML elements and the same nine graphic references. The Part 4 version index lists only the two § 4.10 events in the interval; the correction index lists no intervening corrections to the five sections.",
        "- The Federal Register Part 4 query returned five records across one page: three proposals (§§ 4.118, 4.116, 4.104) and two rules (§ 4.10 interim rule and rescission). GovInfo amendatory text was checked for each. Proposals are not treated as enacted amendments.",
        "- These mutually supporting sources are strong edition-equivalence evidence for the regulatory text and graphic reference identifiers. Indexed results are not proof against every possible unindexed action; unchanged references do not establish byte identity or exclude image replacement. Exact GIF verification remains zero, and qualified regulatory review is pending. Do not promote DC 6100 or close the gate solely from this engineering comparison.",
        "",
        "Reproduce with `python3 scripts/regulatory/verify-step4a-amendment-evidence.py --check`.",
        "",
        "Reproduce offline byte and scope verification with `python3 scripts/regulatory/verify-step4a-graphic-evidence.py`. With the recorded pypdf version and Pillow installed, add `--extract` to reproduce decoded pixel hashes and footer locators.",
        "",
        "### Structured graphic candidates (review only)",
        "",
        "[Graphic candidate register](regulatory-source-review/graphic-candidate-register.json) contains nine candidates with source locators, range-of-motion labels, anatomical labels, visual-field example values, the Goldmann chart legend, and all 158 populated hearing table cells (81 in VI, 11 in VIA, 66 in VII; 55 printed blank cells remain null). The [1999 original hearing final rule](regulatory-source-review/FR-1999-05-11-99-11768.pdf) is checksum-pinned and visibly corroborates the three hearing tables. DC 6100 is explicitly disputed, not promoted. No runtime or coverage eligibility is granted.",
        "",
        "A limited [local MedGemma public-image cross-check](regulatory-source-review/medgemma-graphic-crosscheck.json) matched DC 6100 and the first printed Table VII cell after an initial unparseable response. Model digest matched before and after inference. No patient data or claim assessment was used. This two-field check carries no approval or coverage credit and is not a full-table model benchmark.",
        "",
        "[Visual chart review geometry](regulatory-source-review/pinned-edition-graphics/visual-chart-review.json) independently reconciles Figure 1’s eight text-defined principal meridians and published left-eye example (180 degrees / 8 = 22.5 degrees) against the normal right-eye figure and the separate 16-meridian examination requirement. Figure 2 reconciles seven DC 6090 entries and four visual sectors, plus the 4.78 applicability notes. This is polar reference geometry, not patient measurement or pixel contour digitization: exact ray boundaries, fractional-band handling and outside-40-degree cases remain unresolved; no interpolation. All nine candidates require qualified review of the dated-page-linked PNG evidence or accepted legally authoritative equivalent scope, and rule/applicability verification. Historical comparison is not clinical approval. Reproduce the register with `python3 scripts/regulatory/build-step4a-graphic-candidates.py --check`; the offline CI tests check every populated hearing cell against the original rule transcription and preserve blank cells.",
        "",
        "Before Step 4A acceptance: review the nine acquired source figures and their pinned edition/URL/byte length/SHA-256, independently verify every diagnostic code, rating table, note or rule, and resolve legal-edition applicability. Independently reconcile against the text-only inventory and reopen affected exclusions, effective dates, tests and denominators. Do not count nine placeholder references as nine reviewed figures.",
        "",
        "## Official-source research groups",
        "",
    ]
    for group, (codes, question, sources) in GROUPS.items():
        lines += [f"### {group.title()}", "", f"Records: {len(codes.split())}. {question}", ""]
        lines += [f"- [{title}]({url})" for title, url in sources]
        lines += [""]
    lines += [
        "## Item-level review index", "",
        "Every row is pending. The category is the existing inventory proposal, not a reviewed exclusion. Record the individual official locator and source digest, edition, effective/applicability evidence, decision, rationale, reviewer and review date in the controlled reviewer register; no decision is written here.",
        "",
        "| Identity | Proposed category | XML source locator | Research group | Decision |",
        "| --- | --- | --- | --- | --- |",
    ]
    for r in exclusions:
        code = r["candidateIdentity"]
        require(code in inventory or r["identityKind"] == "non_code_artifact", "unaccounted identity")
        lines.append(f"| {code} | {r['exclusionCategory']} | {r['sourceLocator']} | {expected[code]} | Pending |")
    lines += ["", "## Reviewer acceptance", "",
              "Finish the official legal-edition and Federal Register amendment/correction reconciliation, including intervening actions through the pinned date. Assess all 45 exclusion proposals individually and all graphic content; attach attributable qualified review. This packet makes no claim that every source or applicable date has been verified.", ""]
    return "\n".join(lines)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    output = build(ROOT).encode()
    path = ROOT / OUT
    if args.check:
        require(path.read_bytes() == output, "source review packet drift")
    else:
        path.write_bytes(output)
    print("Source review packet reproduced; approvals NOT GRANTED; graphical coverage pending")

if __name__ == "__main__":
    main()
