"""Build review-only graphical regulatory candidates from pinned public sources.

Values are visual transcriptions, not clinician/regulatory approvals. Do not
import these records into the rating runtime or active coverage denominators.
"""
import argparse
import hashlib
import json
from pathlib import Path
import runpy

ROOT = Path(__file__).resolve().parents[2]
DIR = Path("docs/regulatory-source-review")
OUT = DIR / "graphic-candidate-register.json"
FR_PATH = DIR / "FR-1999-05-11-99-11768.pdf"
FR_HASH = "b6df8f5385bc5785e584266e3cc3137e4b53d2d793e2132de324336f0ecfb9fd"
ROMANS = "I II III IV V VI VII VIII IX X XI".split()
# Visually transcribed from printed page 459 of the 2025 CFR.
VI_ROWS = [
    "I I I II II II III III IV",
    "II II II III III III IV IV IV",
    "III III IV IV IV V V V V",
    "IV IV V V VI VI VII VII VII",
    "V V VI VI VII VII VIII VIII VIII",
    "VI VI VII VII VIII VIII VIII VIII IX",
    "VII VII VIII VIII VIII IX IX IX X",
    "VIII VIII VIII IX IX IX X X X",
    "IX X XI XI XI XI XI XI XI",
]
# Printed page 460. Triangular blanks are NOT zero.
VII_ROWS = [
    [100], [90,80], [80,70,60], [70,60,50,50], [60,60,50,40,40],
    [50,50,40,40,30,30], [40,40,40,30,30,20,20],
    [30,30,30,20,20,20,10,10], [20,20,20,20,20,10,10,10,0],
    [10,10,10,10,10,10,10,0,0,0], [10,10,0,0,0,0,0,0,0,0,0],
]
VI_COLS = [[0,41],[42,49],[50,57],[58,65],[66,73],[74,81],[82,89],[90,97],[98,None]]
VI_BANDS = [[92,100],[84,90],[76,82],[68,74],[60,66],[52,58],[44,50],[36,42],[0,34]]
VIA_COLS = [[0,41],[42,48],[49,55],[56,62],[63,69],[70,76],[77,83],[84,90],[91,97],[98,104],[105,None]]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def build(root=ROOT):
    historical = runpy.run_path(str(root / "scripts/regulatory/verify-step4a-graphic-evidence.py"))["verify"](root)
    pinned = runpy.run_path(str(root / "scripts/regulatory/verify-step4a-pinned-graphics.py"))["verify"](root)
    linked = {r["graphicReference"]: r for r in pinned["graphics"]}
    amendment = runpy.run_path(str(root / "scripts/regulatory/verify-step4a-amendment-evidence.py"))["verify"](root)
    require(amendment["coverageGate"] == "BLOCKED", "unexpected release state")
    fr = (root / FR_PATH).read_bytes()
    require(fr.startswith(b"%PDF-") and len(fr) == 251177 and sha(fr) == FR_HASH, "1999 rule PDF mismatch")
    inventory_bytes = (root / "data/regulatory/ecfr-part4-inventory/diagnostic-codes.json").read_bytes()
    inventory = json.loads(inventory_bytes)
    dc = [r for r in inventory["codes"] if r["code"] == "6100"]
    require(len(dc) == 1 and dc[0]["status"] == "transitional" and dc[0]["crossReferenceOnly"] is True
            and dc[0]["regulatoryApproval"] == "NOT_GRANTED", "6100 inventory changed; reconcile reviewed disposition")
    # Structured observations, no inferred rating from a diagram. Angle labels
    # are displayed normal motion references, not disability rating thresholds.
    observations = {
        "ec04no91.001": ("range_of_motion", {
            "unit": "degrees", "zeroReference": "see § 4.71 measurement position and exceptions",
            "depictedMovements": [
                ["shoulder_forward_elevation_flexion",180],["shoulder_abduction",180],
                ["shoulder_external_rotation",90],["shoulder_internal_rotation",90],
                ["elbow_flexion",145],["forearm_pronation",80],["forearm_supination",85],
                ["wrist_dorsiflexion_extension",70],["wrist_palmar_flexion",80],
                ["wrist_ulnar_deviation",45],["wrist_radial_deviation",20]],
            "relatedSections": ["4.71","4.71a"],
        }, "Confirm measurement positions and angle labels with reviewer; no rating thresholds inferred."),
        "ec04no91.002": ("range_of_motion", {
            "unit":"degrees","depictedMovements":[["ankle_dorsiflexion",20],["ankle_plantar_flexion",45],
                ["knee_flexion",140],["knee_extension_neutral",0],["hip_flexion",125],["hip_abduction",45]],
            "relatedSections":["4.71","4.71a"],
        }, "Confirm zero references and anatomical landmarks; no rating thresholds inferred."),
        "ec04no91.004": ("anatomical_reference", {
            "orientation":"right hand, volar surface",
            "labels":["carpals","lunate","triangular","pisiform","hamate","capitate","navicular",
                "greater multangular","lesser multangular","metacarpals","sesamoid bones","phalanges",
                "thumb","index finger","middle finger","ring finger","little finger",
                "proximal interphalangeal (PIP) joint","distal interphalangeal (DIP) joint"],
            "relatedSections":["4.71","4.71a"],
        }, "Validate anatomical label interpretations, amputation criteria and modern terminology separately."),
        "ec04no91.003": ("anatomical_reference", {
            "orientation":"right foot, dorsal surface",
            "labels":["tarsals","calcaneus","talus","cuboid","navicular","3rd cuneiform","2nd cuneiform","1st cuneiform",
                "metatarsals","1st body","2nd body","3rd body","4th body","5th body","head","phalanges","base","body"],
            "relatedSections":["4.71a"],
        }, "Validate limb/level and adjacent schedule criteria; diagram is not an independent rating rule."),
        "er27au03.003": ("range_of_motion", {
            "unit":"degrees","depictedMovements":[["cervical_flexion",45],["cervical_extension",45],
                ["cervical_lateral_flexion_left",45],["cervical_lateral_flexion_right",45],
                ["cervical_rotation_left",80],["cervical_rotation_right",80],
                ["thoracolumbar_flexion",90],["thoracolumbar_extension",30],
                ["thoracolumbar_lateral_flexion_left",30],["thoracolumbar_lateral_flexion_right",30],
                ["thoracolumbar_rotation_left",30],["thoracolumbar_rotation_right",30]],
            "relatedSections":["4.71a"],
        }, "Confirm normal angles, measurement orientation and associated General Rating Formula instructions."),
        "ec04no91.005": ("visual_field_chart", {
            "rightEyeExample":"normal field","leftEyeExample":"abnormal contraction",
            "principalMeridians":["temporally","down temporally","down","down nasally","nasally","up nasally","up","up temporally"],
            "normalDegreesFromAdjacentTableIII":[85,85,65,50,60,55,45,55],
            "illustratedLossDegreesFromAdjacentExample":[55,55,45,30,40,35,25,35],
            "normalTotalDegrees":500,"exampleLossTotalDegrees":320,"exampleRemainingDegrees":180,
            "exampleAverageContractionDegrees":22.5,"relatedSections":["4.76a","4.77"],
            "chartGeometryExtracted":False,
        }, "Chart contours and all meridian coordinates are not digitized; confirm geometry and adjacent text."),
        "ec04no91.006": ("goldmann_perimeter_chart", {
            "legendVisualAcuity":["5/200","15/200","20/200","20/100","20/70","20/40"],
            "relatedSections":["4.77","4.78","4.79"],"relatedTextDiagnosticCodes":["6090"],
            "chartGeometryExtracted":False,
            "locatorNote":"XML places Figure 2 in § 4.77; § 4.78 expressly refers to it for muscle function.",
        }, "Confirm quadrant, degree-range boundaries, legend interpretation and § 4.78/6090 interactions; no polygon or lookup inferred."),
        "er11my99.005": ("hearing_designation_tables", {
            "tables":[
                {"id":"VI","rowAxis":"speech discrimination percent","columnAxis":"puretone threshold average dB",
                 "rowBands":VI_BANDS,"columnBands":VI_COLS,"cells":[s.split() for s in VI_ROWS],
                 "unprintedValues":"Do not interpolate odd speech percentages or round inputs without a reviewed policy."},
                {"id":"VIA","columnAxis":"puretone threshold average dB","columnBands":VIA_COLS,
                 "cells":ROMANS,"footnote":"Use restricted to circumstances specified in §§ 4.85 and 4.86."}],
            "relatedSections":["4.85","4.86"],
            "originalRulePrintedPage":25208,
        }, "158 total hearing cells across three tables are candidate transcriptions; verify all and applicability, rounding and exceptional patterns."),
        "er11my99.006": ("hearing_percentage_table", {
            "table":{"id":"VII","diagnosticCode":"6100","rowAxis":"better ear","columnAxis":"poorer ear",
                "rowLevels":ROMANS[::-1],"columnLevels":ROMANS[::-1],
                "cells":[r+[None]*(11-len(r)) for r in VII_ROWS],
                "footnoteCells":[{"row":"XI","column":"XI","marker":"*","meaning":"Review special monthly compensation under § 3.350; not automatic entitlement."}]},
            "originalRulePrintedPage":25209,"relatedSections":["4.85","4.86","4.87","3.350","3.383"],
        }, "Confirm DC 6100 operative status and all table cells; separate entitlement and applicable prerequisites remain unapproved."),
    }
    # Independent dated-PNG transcription must agree with historical source
    # transcription before the review-only candidate can be produced.
    current = pinned["hearingVisualCrosscheck"]
    require(current["VI"] == [s.split() for s in VI_ROWS] and current["VIA"] == ROMANS
            and current["VII"] == [r+[None]*(11-len(r)) for r in VII_ROWS]
            and current["diagnosticCode"] == "6100" and current["reviewDecision"] == "PENDING",
            "dated PNG hearing transcription mismatch; review required")
    rows=[]
    for source in historical["graphics"]:
        identity=Path(source["graphicReference"]).stem
        kind,payload,hold=observations[identity]
        rows.append(dict(graphicReference=source["graphicReference"], section=source["section"],
                         printedPage=source["printedPage"], historicalEdition=historical["source"]["edition"],
                         sourcePdfSha256=historical["source"]["sha256"], decodedRgbPixelSha256=source["decodedRgbPixelSha256"],
                         kind=kind, observations=payload, holdReason=hold, reviewDecision="PENDING",
                         regulatoryApproval="NOT_GRANTED", clinicalApproval="NOT_GRANTED",
                         reviewer=None, reviewDate=None, runtimeEligible=False, coverageEligible=False,
                         exactPinnedEditionGraphicBytesVerified=False,
                         datedPageLinkedPng={k: linked[source["graphicReference"]][k] for k in
                             ("edition", "sectionUrl", "assetUrl", "path", "sha256", "byteLength", "dimensions", "observation")}))
    require(len(rows)==len(observations)==9, "graphic observation scope mismatch")
    require(len({r["graphicReference"] for r in rows}) == 9, "duplicate graphic")
    return dict(schemaVersion=1, status="REVIEW_ONLY_NOT_RUNTIME_NOT_COVERAGE", pinnedEdition="2026-12-11",
                historicalOfficialSource=historical["source"],
                corroboratingRule=dict(path=str(FR_PATH),url="https://www.govinfo.gov/content/pkg/FR-1999-05-11/pdf/99-11768.pdf",
                                       sha256=FR_HASH,byteLength=len(fr),publicationDate="1999-05-11",
                                       printedPages=[25208,25209],pdfPages=[7,8],
                                       comparison="AI visual transcription cross-check against both official editions; not independent qualified review."),
                diagnosticInventorySha256=sha(inventory_bytes),
                diagnosticCodeReconciliation=dict(code="6100",existingStatus=dc[0]["status"],
                    proposedReview="DISPUTED_REFERENCE_ONLY_EXCLUSION",observedOperativeTable="38 CFR 4.85 Table VII",
                    historicalOfficialLocators=["2025 CFR printed page 460","64 FR 25209"],
                    datedPageLinkedPngLocator=linked["/graphics/er11my99.006.gif"]["assetUrl"],
                    requiredAction="Qualified reviewer must reconcile eligibility and edition; existing inventory unchanged.",
                    regulatoryApproval="NOT_GRANTED",coverageEligible=False),
                summary=dict(graphicCandidateRecords=9,hearingTableCells=158,hearingTableBlankCells=55,
                    exactPinnedEditionGraphicBytesVerified=0,datedPageLinkedPngsVerified=9,qualifiedApprovals=0,coverageGate="BLOCKED"),
                graphics=rows)


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args=parser.parse_args()
    output=(json.dumps(build(),indent=2,ensure_ascii=False)+"\n").encode()
    path=ROOT/OUT
    if args.check:
        require(path.read_bytes()==output,"graphic candidate register drift")
    else:
        path.write_bytes(output)
    print("9 graphic candidates; 158 hearing cells; 9 dated-page-linked PNGs; exact legacy GIF bytes 0; approvals 0; BLOCKED")
