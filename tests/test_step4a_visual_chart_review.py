"""Review geometry must not become a rating calculation or coverage credit."""
import gzip
import json
from pathlib import Path
import runpy
import unittest
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
M=runpy.run_path(str(ROOT/"scripts/regulatory/build-step4a-visual-chart-review.py"))


class VisualChartReviewTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.report=M["build"](ROOT)
        p=ROOT/"data/regulatory/ecfr-part4-inventory/source/part4-2026-12-11.xml.gz"
        cls.sections={s.get("N"):s for s in ET.fromstring(gzip.decompress(p.read_bytes())).iter("DIV8")}

    def test_deterministic_and_unapproved(self):
        self.assertEqual((json.dumps(self.report,indent=2,ensure_ascii=False)+"\n").encode(),(ROOT/M["OUT"]).read_bytes())
        self.assertFalse(self.report["coverageEligible"])
        self.assertFalse(self.report["runtimeEligible"])
        self.assertEqual(self.report["reviewDecision"],"PENDING")
        self.assertEqual(self.report["regulatoryApproval"],"NOT_GRANTED")
        self.assertEqual(self.report["clinicalApproval"],"NOT_GRANTED")
        self.assertIsNone(self.report["qualifiedReviewer"])

    def test_figure1_source_example_and_eye_orientation(self):
        f=self.report["figure1"]
        v=f["geometry"]["vertices"]
        self.assertEqual(len(v),8)
        self.assertEqual([x["normalRightExtentDegrees"] for x in v],[85,85,65,50,60,55,45,55])
        self.assertEqual([x["exampleLeftRemainingDegrees"] for x in v],[30,30,20,20,20,20,20,20])
        self.assertEqual(f["geometry"]["exampleAverageDegrees"],22.5)
        self.assertEqual(v[0]["rightEyeBearingDegrees"],0)
        self.assertEqual(v[0]["leftEyeBearingDegrees"],180)
        self.assertEqual(f["examinationDocumentation"]["minimumMeridiansPerEye"],16)
        self.assertEqual(f["examinationDocumentation"]["spacingDegrees"],22.5)

    def test_figure2_seven_zones_and_unresolved_edges(self):
        geo=self.report["figure2"]["geometry"]
        self.assertEqual(geo["diagonalRaysDegrees"],[45,135,225,315])
        self.assertEqual([(z["radialBandDegrees"],z["quadrant"],z["equivalentVisualAcuity"].split()[0]) for z in geo["zones"]],
                         [([0,20],"central","5/200"),([21,30],"down","15/200"),
                          ([21,30],"lateral","20/100"),([21,30],"up","20/70"),
                          ([31,40],"down","20/200"),([31,40],"lateral","20/70"),([31,40],"up","20/40")])
        for k in ("exactBoundaryAssignment","outside40Degrees","fractionalBandHandling"):
            self.assertEqual(geo[k],"UNRESOLVED_NOT_INFERRED")
        self.assertIn("occasional",self.report["figure2"]["note"])

    def test_source_drift_in_visual_field_example_is_not_silent(self):
        bad=ET.fromstring(ET.tostring(self.sections["4.76a"]))
        t=list(bad.iter("TR"))[1][1]
        t.text="80"
        with self.assertRaises(ValueError):
            M["meridians"](bad)

    def test_diplopia_header_and_note_drift_is_not_silent(self):
        bad=ET.fromstring(ET.tostring(self.sections["4.79"]))
        hit=next(r for r in bad.iter("TR") if list(r) and "6090 Diplopia" in M["text"](r[0]))
        hit[0].text="DIFFERENT"
        for child in list(hit[0]):
            hit[0].remove(child)
        with self.assertRaises(ValueError):
            M["diplopia_zones"](bad)


if __name__=="__main__":
    unittest.main()
