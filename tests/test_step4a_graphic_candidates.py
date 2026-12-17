"""Independent source-oriented checks of historical graphical transcriptions."""
import hashlib
import json
from pathlib import Path
import runpy
import unittest

ROOT=Path(__file__).resolve().parents[1]
MODULE=runpy.run_path(str(ROOT/"scripts/regulatory/build-step4a-graphic-candidates.py"))
REGISTER=MODULE["build"](ROOT)
ROMAN={s:i for i,s in enumerate("I II III IV V VI VII VIII IX X XI".split(),1)}
# Second-source visual comparison: 1999 final rule, printed pages 25208–25209.
# Numeric encodings here are separate from the 2025 Roman-numeral transcription.
FR_VI=[
    [1,1,1,2,2,2,3,3,4],[2,2,2,3,3,3,4,4,4],[3,3,4,4,4,5,5,5,5],
    [4,4,5,5,6,6,7,7,7],[5,5,6,6,7,7,8,8,8],[6,6,7,7,8,8,8,8,9],
    [7,7,8,8,8,9,9,9,10],[8,8,8,9,9,9,10,10,10],[9,10,11,11,11,11,11,11,11],
]
# Read VII by printed column (poorer ear XI down to I), not row.
FR_VII_COLUMNS=[
    [100,90,80,70,60,50,40,30,20,10,10],
    [80,70,60,60,50,40,30,20,10,10],
    [60,50,50,40,40,30,20,10,0],
    [50,40,40,30,20,20,10,0],
    [40,30,30,20,20,10,0],
    [30,20,20,10,10,0],
    [20,10,10,10,0],
    [10,10,0,0],
    [0,0,0],
    [0,0],
    [0],
]
INDEX={r["kind"]:r for r in REGISTER["graphics"]}


class GraphicCandidateTests(unittest.TestCase):
    def test_register_deterministic(self):
        self.assertEqual(json.loads((ROOT/MODULE["OUT"]).read_bytes()),REGISTER)

    def test_all_nine_pending(self):
        self.assertEqual(len({r["graphicReference"] for r in REGISTER["graphics"]}),9)
        for r in REGISTER["graphics"]:
            self.assertEqual(r["reviewDecision"],"PENDING")
            self.assertEqual(r["regulatoryApproval"],"NOT_GRANTED")
            self.assertEqual(r["clinicalApproval"],"NOT_GRANTED")
            self.assertIsNone(r["reviewer"])
            self.assertFalse(r["runtimeEligible"])
            self.assertFalse(r["coverageEligible"])
            self.assertFalse(r["exactPinnedEditionGraphicBytesVerified"])
        self.assertEqual(REGISTER["summary"]["coverageGate"],"BLOCKED")

    def test_all_81_table_vi_cells_against_original_rule(self):
        vi=INDEX["hearing_designation_tables"]["observations"]["tables"][0]
        self.assertEqual([[ROMAN[x] for x in r] for r in vi["cells"]],FR_VI)
        self.assertEqual(vi["rowBands"],[[92,100],[84,90],[76,82],[68,74],[60,66],[52,58],[44,50],[36,42],[0,34]])
        self.assertEqual(vi["columnBands"],[[0,41],[42,49],[50,57],[58,65],[66,73],[74,81],[82,89],[90,97],[98,None]])

    def test_all_11_table_via_cells_and_restricted_use(self):
        via=INDEX["hearing_designation_tables"]["observations"]["tables"][1]
        self.assertEqual([ROMAN[x] for x in via["cells"]],list(range(1,12)))
        self.assertEqual(via["columnBands"],[[0,41],[42,48],[49,55],[56,62],[63,69],[70,76],[77,83],[84,90],[91,97],[98,104],[105,None]])
        self.assertIn("4.85 and 4.86",via["footnote"])

    def test_all_66_table_vii_cells_against_original_rule_columns(self):
        vii=INDEX["hearing_percentage_table"]["observations"]["table"]
        self.assertEqual(vii["rowLevels"],list(ROMAN)[::-1])
        self.assertEqual(vii["columnLevels"],list(ROMAN)[::-1])
        self.assertEqual(vii["rowAxis"],"better ear")
        self.assertEqual(vii["columnAxis"],"poorer ear")
        self.assertEqual([[x for x in col if x is not None] for col in zip(*vii["cells"])],FR_VII_COLUMNS)
        self.assertEqual(sum(x is not None for row in vii["cells"] for x in row),66)
        self.assertEqual(sum(x is None for row in vii["cells"] for x in row),55)
        for i,row in enumerate(vii["cells"]):
            self.assertTrue(all(x is not None for x in row[:i+1]))
            self.assertTrue(all(x is None for x in row[i+1:]))
        self.assertEqual(vii["footnoteCells"][0]["row"],"XI")
        self.assertEqual(vii["footnoteCells"][0]["column"],"XI")
        self.assertIn("3.350",vii["footnoteCells"][0]["meaning"])

    def test_medgemma_public_image_observation_never_approves(self):
        m=json.loads((ROOT/MODULE["DIR"]/"medgemma-graphic-crosscheck.json").read_bytes())
        self.assertEqual(m["digestBefore"],m["digestAfter"])
        self.assertEqual(hashlib.sha256((ROOT/m["inputPath"]).read_bytes()).hexdigest(),m["inputSha256"])
        self.assertEqual(m["parsedOutput"],{"diagnosticCode":"6100","firstPrintedCell":"100*"})
        self.assertEqual(m["result"],"LIMITED_TRANSCRIPTION_MATCH_ONLY")
        self.assertTrue(m["thinking"])
        self.assertTrue(m["reviewRequired"])
        self.assertEqual(m["clinicalApproval"],"NOT_GRANTED")
        self.assertEqual(m["regulatoryApproval"],"NOT_GRANTED")
        self.assertEqual(m["claimSpecificEvidenceAssessment"],"NOT_ASSESSED")
        self.assertFalse(m["coverageEligible"])
        self.assertFalse(m["runtimeEligible"])

    def test_dc6100_dispute_not_promotion(self):
        d=REGISTER["diagnosticCodeReconciliation"]
        self.assertEqual(d["code"],"6100")
        self.assertEqual(d["existingStatus"],"transitional")
        self.assertEqual(d["proposedReview"],"DISPUTED_REFERENCE_ONLY_EXCLUSION")
        self.assertFalse(d["coverageEligible"])

    def test_visual_field_example_and_geometry_hold(self):
        v=INDEX["visual_field_chart"]["observations"]
        self.assertEqual(sum(v["normalDegreesFromAdjacentTableIII"]),500)
        self.assertEqual(sum(v["illustratedLossDegreesFromAdjacentExample"]),320)
        self.assertEqual((500-320)/8,v["exampleAverageContractionDegrees"])
        self.assertFalse(v["chartGeometryExtracted"])
        g=INDEX["goldmann_perimeter_chart"]["observations"]
        self.assertFalse(g["chartGeometryExtracted"])
        self.assertEqual(len(g["legendVisualAcuity"]),6)


if __name__=="__main__":
    unittest.main()
