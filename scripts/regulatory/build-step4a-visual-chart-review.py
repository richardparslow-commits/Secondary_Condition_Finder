"""Build source-bound review geometry, not a clinical or rating calculator."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import runpy
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
DIR = Path("docs/regulatory-source-review/pinned-edition-graphics")
OUT = DIR / "visual-chart-review.json"
PROVENANCE = Path("data/regulatory/ecfr-part4-inventory/source-provenance.json")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def text(element):
    return " ".join("".join(element.itertext()).split())


def rows(section):
    return [[text(cell) for cell in row] for row in section.iter("TR")]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def meridians(section):
    table = rows(section)
    require(table[0] == ["Meridian", "Normal degrees"] and table[10] == ["Loss", "Degrees"], "Table III headers changed")
    normal, loss = table[1:9], table[11:19]
    names = ["Temporally", "Down temporally", "Down", "Down nasally", "Nasally", "Up nasally", "Up", "Up temporally"]
    require([r[0] for r in normal] == [r[0] for r in loss] == names, "meridian ordering changed")
    normal = [int(r[1]) for r in normal]
    loss = [int(r[1]) for r in loss]
    require(table[9] == ["Total", str(sum(normal))] and table[19] == ["Total loss", str(sum(loss))], "printed totals mismatch")
    require(all(0 <= l <= n for n, l in zip(normal, loss)), "example loss outside normal extent")
    remaining = [n-l for n, l in zip(normal, loss)]
    require(sum(normal) == 500 and sum(loss) == 320 and sum(remaining) == 180, "published example changed")
    # Figure 1 uses 0 degrees at the right, 90 up, 180 left, 270 down.
    # Anatomical temporal versus nasal reverses by eye. These are reference
    # vertices, not interpolated curves or a patient result.
    right = [0,315,270,225,180,135,90,45]
    left = [180,225,270,315,0,45,90,135]
    return [{"meridian": name, "rightEyeBearingDegrees": r, "normalRightExtentDegrees": n,
             "leftEyeBearingDegrees": l, "exampleLeftLossDegrees": drop,
             "exampleLeftRemainingDegrees": remain}
            for name,r,n,l,drop,remain in zip(names,right,normal,left,loss,remaining)]


def diplopia_zones(section):
    table = rows(section)
    matches = [i for i, row in enumerate(table) if row and row[0] == "6090 Diplopia (double vision):"]
    require(len(matches) == 1, "DC 6090 missing or duplicated")
    i = matches[0]
    block = table[i:i+12]
    require(len(block) == 12 and block[2][0] == "(b) 21 degrees to 30 degrees" and
            block[6][0] == "(c) 31 degrees to 40 degrees" and block[11][0].startswith("6091"), "DC 6090 rows changed")
    require(block[1][0] == "(a) Central 20 degrees", "central zone changed")
    expected = ["(1) Down","(2) Lateral","(3) Up"]
    require([r[0] for r in block[3:6]] == [r[0] for r in block[7:10]] == expected, "quadrant order changed")
    require(block[10][0].startswith("Note:") and "occasional" in block[10][0] and "spectacles" in block[10][0], "DC 6090 note changed")
    # Seven text-defined lookup entries; Lateral covers two mirror sectors.
    # The diagonal rays are visible on Figure 2. No exact-ray assignment,
    # fractional-degree interpolation or >40 degree rule is inferred.
    zones = [{"radialBandDegrees":[0,20],"quadrant":"central","equivalentVisualAcuity":block[1][1]}]
    for band, group in [([21,30],block[3:6]),([31,40],block[7:10])]:
        for r in group:
            zones.append({"radialBandDegrees":band,"quadrant":r[0].split(") ")[1].lower(),"equivalentVisualAcuity":r[1]})
    require(len(zones) == 7, "zone count changed")
    return zones, block[10][0]


def build(root=ROOT):
    pinned = runpy.run_path(str(root/"scripts/regulatory/verify-step4a-pinned-graphics.py"))["verify"](root)
    refs={r["identifier"]:r for r in pinned["graphics"]}
    provenance=json.loads((root/PROVENANCE).read_bytes())
    gz=(root/provenance["localFixture"]["path"]).read_bytes()
    xml=gzip.decompress(gz)
    require(sha(gz)==provenance["localFixture"]["gzSha256"] and sha(xml)==pinned["sourceXmlSha256"],"source hash mismatch")
    sections={s.get("N"):s for s in ET.fromstring(xml).iter("DIV8")}
    mer=meridians(sections["4.76a"])
    zones,note=diplopia_zones(sections["4.79"])
    t77,t78=text(sections["4.77"]),text(sections["4.78"])
    # These anchors deliberately fail on changed operative requirements;
    # link section digests and original locators, not an inferred claim rule.
    for phrase in ["at least 16 meridians", "eight principal meridians 45 degrees apart", "dividing the sum by eight", "Goldmann's equivalent III/4e", "Goldmann's equivalent IV/4e"]:
        require(phrase in t77,"section 4.77 applicability changed")
    for phrase in ["central field (20 degrees or less)", "quadrant and degree range that provides the highest evaluation", "two separate areas of the same eye", "must not exceed a level of 5/200", "only one eye"]:
        require(phrase in t78,"section 4.78 applicability changed")
    provenance={"edition":pinned["edition"],"sourceXmlSha256":sha(xml),
                "pinnedPngManifestSha256":sha((root/DIR/"manifest.json").read_bytes()),
                "sectionSha256":{k:sha(ET.tostring(sections[k],encoding="utf-8")) for k in ["4.76a","4.77","4.78","4.79"]}}
    return {"schemaVersion":1,"status":"REVIEW_ONLY_NOT_RUNTIME_NOT_COVERAGE",
      "source":provenance,"attribution":"ChatGPT Dot, 2026-12-25; AI source comparison, not qualified review.",
      "figure1":{"graphic":refs["EC04NO91.005"]["assetUrl"],"sha256":refs["EC04NO91.005"]["sha256"],
       "applicabilityLocator":"38 CFR 4.76a Table III and example; 4.77(a)-(c)",
       "geometry":{"basis":"Text-defined eight principal meridians, historical image visually corroborates eye orientation and bearings; not a raw-pixel tracing.",
          "axisConvention":"0° right, 90° up, 180° left, 270° down; temporal orientation reverses by eye.",
          "vertices":mer,"normalTotalDegrees":sum(x["normalRightExtentDegrees"] for x in mer),
          "exampleLossTotalDegrees":sum(x["exampleLeftLossDegrees"] for x in mer),
          "exampleRemainingTotalDegrees":sum(x["exampleLeftRemainingDegrees"] for x in mer),
          "exampleAverageDegrees":sum(x["exampleLeftRemainingDegrees"] for x in mer)/8},
       "examinationDocumentation":{"minimumMeridiansPerEye":16,"spacingDegrees":22.5,"evaluationPrincipalMeridians":8,"evaluationSpacingDegrees":45,
         "requiresGoldmannEquivalentDocumentation":True,"reference":"4.77(a)-(b)"},
       "limits":"Do not reconstruct missing measurements, interpolate intermediate contours, infer a patient result or treat the eight reference vertices as a complete examination."},
      "figure2":{"graphic":refs["EC04NO91.006"]["assetUrl"],"sha256":refs["EC04NO91.006"]["sha256"],
       "applicabilityLocator":"Figure 2 in 4.77; 4.78(a)-(b); 4.79 diagnostic code 6090",
       "geometry":{"basis":"Normative radial bands from DC 6090 and visible diagonal rays in the high-resolution historical Figure 2.",
        "axisConvention":"0° right, 90° up, 180° left, 270° down.",
        "diagonalRaysDegrees":[45,135,225,315],
        "visualSectorInteriors":{"up":[45,135],"leftLateral":[135,225],"down":[225,315],"rightLateral":[[315,360],[0,45]]},
        "exactBoundaryAssignment":"UNRESOLVED_NOT_INFERRED","outside40Degrees":"UNRESOLVED_NOT_INFERRED","fractionalBandHandling":"UNRESOLVED_NOT_INFERRED",
        "zones":zones},
       "noteLocator":"4.79 DC 6090 note","note":note,
       "applicabilityReview":[{"locator":"4.78(a)","topic":"Examiner documents quadrant(s), degree range(s) and test method."},
       {"locator":"4.78(b)(1)","topic":"One eye only; combined visual impairment adjustment and cap require review."},
       {"locator":"4.78(b)(2)","topic":"Multiple quadrants or radial ranges: select highest evaluation, not lowest or average."},
       {"locator":"4.78(b)(3)","topic":"Two separate areas in same eye: next poorer equivalent acuity capped at 5/200."},
       {"locator":"4.79 DC 6090 note","topic":"Occasional or spectacle-correctable diplopia note; no clinical inference."}],
       "limits":"The diagram and text define review geometry; no patient-level or exact boundary lookup, fractional-degree interpolation, or rating is authorized."},
      "reviewDecision":"PENDING","qualifiedReviewer":None,"regulatoryApproval":"NOT_GRANTED","clinicalApproval":"NOT_GRANTED",
      "runtimeEligible":False,"coverageEligible":False}


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check",action="store_true")
    args=parser.parse_args()
    data=(json.dumps(build(),indent=2,ensure_ascii=False)+"\n").encode()
    path=ROOT/OUT
    if args.check:require(path.read_bytes()==data,"visual chart review artifact drift")
    else:path.write_bytes(data)
    print("Two source-bound visual chart review geometries; no rating or coverage approval")
