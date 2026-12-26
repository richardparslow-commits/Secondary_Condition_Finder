import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import {
  ROOT,
  assertSafeOutputDir,
  buildTriage,
  checkArtifacts,
  decomposeLabel,
} from "../scripts/automation/mondo-zero-hint-classifier.mjs";

test("offline MONDO zero-hint classifier is deterministic, pinned, and fail-closed", () => {
  const first = buildTriage();
  const second = buildTriage();
  assert.deepEqual(first, second);

  assert.equal(first.terminologyApproval, "NOT_GRANTED");
  assert.equal(first.clinicalApproval, "NOT_GRANTED");
  assert.equal(first.automatedTerminologyMappings, 0);
  assert.equal(first.catalogChangesAuthorized, 0);
  assert.equal(first.runtimeEligible, false);
  assert.equal(first.dataTreeUntouched, true);

  assert.equal(first.summary.totalIdentityReviewRecords, 375);
  assert.equal(first.summary.recordsWithExistingMondoHints, 195);
  assert.equal(first.summary.zeroHintExceptionsClassified, 180);
  assert.equal(first.summary.publishedNoExactTotal, 68);
  assert.equal(first.summary.publishedZeroHintPriorityCount, 33);
  assert.equal(first.summary.publishedWithExistingHintsCount, 35);
  assert.deepEqual(first.summary.countsByCohort, {
    draft: 73,
    no_suggestion: 74,
    published: 33,
  });

  for (const r of first.records) {
    assert.equal(r.mondoHintCount, 0);
    assert.equal(r.existingOntologyAudit, "NO_EXACT_ONTOLOGY_MATCH");
    assert.equal(r.terminologyApproval, "NOT_GRANTED");
    assert.equal(r.clinicalApproval, "NOT_GRANTED");
    assert.equal(r.catalogChangeAuthorized, false);
    assert.equal(r.runtimeEligible, false);
  }
});

test("label decomposition handles slash compounds, parentheticals, residuals, and abbreviations", () => {
  const hernia = decomposeLabel("Inguinal / Femoral / Ventral Hernia");
  assert.ok(hernia.decomposedSubTerms.includes("inguinal hernia"));
  assert.ok(hernia.decomposedSubTerms.includes("femoral hernia"));
  assert.ok(hernia.decomposedSubTerms.includes("ventral hernia"));

  const htn = decomposeLabel("Hypertensive Vascular Disease (Hypertension)");
  assert.ok(htn.decomposedSubTerms.includes("hypertension"));
  assert.ok(htn.decomposedSubTerms.includes("hypertensive vascular disease"));

  const osteo = decomposeLabel("Osteoporosis, Residuals of");
  assert.ok(osteo.decomposedSubTerms.includes("osteoporosis"));

  const tbi = decomposeLabel("Mild Tbi");
  assert.ok(tbi.decomposedSubTerms.includes("mild traumatic brain injury"));

  const triage = buildTriage();
  const byId = new Map(triage.records.map((r) => [r.scfId, r]));
  assert.equal(byId.get("abdominal-hernia").primaryBucket, "COMPOUND_SLASH_SPLIT");
  assert.equal(byId.get("hypertension").primaryBucket, "PARENTHETICAL_SYNONYM_OR_QUALIFIER");
  assert.equal(byId.get("osteoporosis").primaryBucket, "RESIDUAL_OR_POST_PROCEDURAL_STATE");
  assert.equal(byId.get("amputation-of-arm").primaryBucket, "TRAUMA_AMPUTATION_OR_ANATOMICAL_INJURY");
  assert.equal(byId.get("mild-tbi").primaryBucket, "ABBREVIATION_OR_LEXICAL_VARIANT");
  assert.ok(
    byId.get("abdominal-hernia").decomposedExactIcd10Matches.some((m) => m.code === "K40"),
    "Expected exact FY27 ICD-10-CM recovery for Inguinal hernia (K40)",
  );
});

test("committed docs/research-dev/mondo-zero-hint-triage artifacts match byte-for-byte", () => {
  const doc = checkArtifacts();
  assert.equal(doc.summary.zeroHintExceptionsClassified, 180);
});

test("refuses writes inside frozen data/ tree", () => {
  assert.throws(() => assertSafeOutputDir(path.join(ROOT, "data")));
  assert.throws(() =>
    assertSafeOutputDir(path.join(ROOT, "data/terminology/mondo-zero-hint-triage")),
  );
});
