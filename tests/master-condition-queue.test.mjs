import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildQueue, reconcile } from "../scripts/build-master-condition-queue.mjs";

/**
 * Regression coverage for the Phase 1 Step 3 master condition queue generator.
 *
 * The generator is the only thing that may write `docs/master-condition-queue*`,
 * and it refuses to write anything unless every reconciliation check passes.
 * These tests pin that contract from the outside: the figures Phase 1 Step 3
 * has to confirm, the independence of the terminology and relationship axes,
 * CSV integrity, determinism, and the rule that reviewer and owner are never
 * invented.
 */

// Built once; the generator only reads committed data and writes nothing here.
const built = buildQueue();
const { rows, report, csv, inputs } = built;
const byId = new Map(rows.map((r) => [r.scf_id, r]));

const check = (id) => {
  const found = report.checks.find((c) => c.id === id);
  assert.ok(found, `reconciliation check ${id} is missing`);
  return found;
};

test("every reconciliation check passes and none is silently absent", () => {
  const failed = report.checks.filter((c) => !c.pass);
  assert.deepEqual(failed.map((c) => `${c.id}: ${c.claim}`), []);
  assert.equal(report.checks.length, 37);
  const ids = report.checks.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate check ids");
});

test("emits exactly 819 rows, one per catalog identity, sorted and unique", () => {
  assert.equal(rows.length, 819);
  assert.equal(check("A1").actual, 819);
  const ids = rows.map((r) => r.scf_id);
  assert.equal(new Set(ids).size, 819);
  assert.deepEqual(ids, [...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  assert.equal(check("A3").pass, true);
});

test("zero missing or extra IDs against catalog, KB, ledger and MONDO app_audits", () => {
  for (const id of ["A4", "A5", "A6"]) {
    assert.deepEqual(check(id).actual, { missing: [], extra: [] }, `${id} reported drift`);
  }
  assert.deepEqual(check("A7").actual, [], "ledger withoutSuggestionsIds not all present");
  assert.deepEqual(check("A8").actual, [], "MONDO candidate condition_ids not all present");
  // Independently re-derive the same parity from the raw inputs.
  const sorted = (iterable) => [...iterable].sort();
  const queueIds = sorted(rows.map((r) => r.scf_id));
  assert.deepEqual(queueIds, sorted(inputs.catalog.keys()));
  assert.deepEqual(queueIds, sorted(inputs.knowledgeBase.keys()));
  assert.deepEqual(queueIds, sorted(inputs.audits.keys()));
});

test("data/knowledge-base/graph is excluded: 819 flat, never 824 recursive", () => {
  assert.equal(inputs.kbFiles.length, 819);
  assert.equal(inputs.graphFiles.length, 5);
  assert.equal(inputs.kbFiles.some((n) => n.includes("/")), false,
    "a recursive listing leaked a graph/ path into the KB set");
  assert.equal(inputs.kbFiles.length + inputs.graphFiles.length, 824,
    "the trap this guard exists for changed shape");
  assert.equal(check("A10").actual, 819);
});

test("relationship_cohort is 250 published / 324 draft / 245 no_suggestion", () => {
  assert.deepEqual(check("B1").actual, { published: 250, draft: 324, no_suggestion: 245 });
  const counts = rows.reduce((acc, r) => {
    acc[r.relationship_cohort] = (acc[r.relationship_cohort] ?? 0) + 1;
    return acc;
  }, {});
  assert.deepEqual(counts, { published: 250, draft: 324, no_suggestion: 245 });
});

test("total authored edges are 875 and agree with every row's edge list", () => {
  assert.equal(check("B2").actual, 875);
  assert.equal(rows.reduce((n, r) => n + r.relationship_edges, 0), 875);
  for (const row of rows) {
    assert.equal(row.relationship_edges, row.relationship_edge_targets.length);
    assert.equal(row.relationship_edges === 0, row.relationship_cohort === "no_suggestion");
  }
});

test("ontology_audit_status is 444 unique / 51 ambiguous / 324 no-exact-match", () => {
  assert.deepEqual(check("C1").actual, {
    UNIQUE_LEXICAL_CANDIDATE_REVIEW: 444,
    AMBIGUOUS_LEXICAL_CANDIDATES: 51,
    NO_EXACT_ONTOLOGY_MATCH: 324,
  });
  for (const row of rows) {
    assert.equal(row.ontology_candidate_count, row.ontology_candidate_ids.length);
  }
  assert.equal(rows.reduce((n, r) => n + r.ontology_candidate_count, 0), 565);
});
test("the draft/NO_EXACT overlap is 128 and the published/NO_EXACT overlap is 68", () => {
  assert.equal(check("D1").actual, 128);
  assert.equal(check("D2").actual, 68);
  assert.equal(check("D3").actual, 128);
  assert.equal(check("D4").actual, 324);
  assert.equal(128 + 68 + 128, 324);
  // The two 324 cohorts are different populations; merging them would mis-scope
  // Step 4 (terminology) and Step 6 (draft relationship review) at once.
  assert.equal(check("D5").actual, true);
  const draftNoExact = rows.filter((r) => r.relationship_cohort === "draft"
    && r.ontology_audit_status === "NO_EXACT_ONTOLOGY_MATCH");
  assert.equal(draftNoExact.length, 128);
  assert.notEqual(draftNoExact.length, 324);
});

test("the published NO_EXACT cohort is listed in full in the reconciliation document", () => {
  const publishedNoExact = rows.filter((r) => r.relationship_cohort === "published"
    && r.ontology_audit_status === "NO_EXACT_ONTOLOGY_MATCH").map((r) => r.scf_id);
  assert.equal(publishedNoExact.length, 68);
  assert.match(built.markdown, /The 68 published conditions carrying NO_EXACT_ONTOLOGY_MATCH/);
  for (const id of publishedNoExact) {
    assert.ok(built.markdown.includes(`\`${id}\``),
      `${id} is not listed in the reconciliation document`);
  }
  // 127/69 belong to the dirty Batch-14 tree (256 published), not this baseline.
  // `phantom-limb-pain` is the single condition that moves between the two.
  assert.match(built.markdown, /phantom-limb-pain/);
  assert.equal(byId.get("phantom-limb-pain").relationship_cohort, "draft");
  assert.equal(byId.get("phantom-limb-pain").ontology_audit_status, "NO_EXACT_ONTOLOGY_MATCH");
});

test("no_suggestion body systems are 61 musculoskeletal, 31 neurological, 25 skin, 128 remaining", () => {
  assert.equal(check("E1").actual, 61);
  assert.equal(check("E2").actual, 31);
  assert.equal(check("E3").actual, 25);
  assert.equal(check("E4").actual, 128);
  assert.equal(check("E5").actual, 245);
  assert.equal(61 + 31 + 25 + 128, 245);
  const noSuggestion = rows.filter((r) => r.relationship_cohort === "no_suggestion");
  const bySystem = noSuggestion.reduce((acc, r) => {
    acc[r.body_system] = (acc[r.body_system] ?? 0) + 1;
    return acc;
  }, {});
  assert.equal(bySystem["Musculoskeletal System"], 61);
  assert.equal(bySystem.Neurological, 31);
  assert.equal(bySystem["Skin Conditions"], 25);
  const named = ["Musculoskeletal System", "Neurological", "Skin Conditions"];
  const remaining = Object.entries(bySystem)
    .filter(([system]) => !named.includes(system))
    .reduce((n, [, count]) => n + count, 0);
  assert.equal(remaining, 128);
  assert.equal(Object.keys(bySystem).length, 14);
});

test("terminology and relationship axes are independent, not derivable from each other", () => {
  assert.equal(check("G3").actual, true);
  assert.ok(report.combinations.length > 3,
    `expected a real cross product, got ${report.combinations.length}`);
  for (const terminology of new Set(rows.map((r) => r.terminology_review_status))) {
    const partners = new Set(rows.filter((r) => r.terminology_review_status === terminology)
      .map((r) => r.relationship_review_status));
    assert.ok(partners.size > 1, `${terminology} only ever pairs with one relationship status`);
  }
  for (const relationship of new Set(rows.map((r) => r.relationship_review_status))) {
    const partners = new Set(rows.filter((r) => r.relationship_review_status === relationship)
      .map((r) => r.terminology_review_status));
    assert.ok(partners.size > 1, `${relationship} only ever pairs with one terminology status`);
  }
});

test("every row carries an explicit hold and its way forward", () => {
  assert.equal(check("G1").actual, 0);
  for (const row of rows) {
    assert.ok(row.hold_reason.length > 0);
    assert.ok(row.hold_way_forward.length > 0);
    assert.match(row.hold_way_forward, /Step [4678]|Do not author here/,
      `${row.scf_id}: way forward names no owning Step`);
  }
  const reasons = new Set(rows.map((r) => r.hold_reason));
  assert.ok(reasons.has("NO_AUTHORED_RELATIONSHIP"));
  assert.ok(reasons.has("QUARANTINED_POINTER_IDENTITY"));
});

test("reviewer and owner are placeholders and never invented names", () => {
  assert.equal(check("G2").actual, 0);
  for (const row of rows) {
    assert.equal(row.terminology_reviewer, "UNASSIGNED");
    assert.equal(row.clinical_reviewer, "UNASSIGNED");
    assert.equal(row.owner, "UNASSIGNED");
  }
});
test("quarantined pointers are separated from genuine research gaps", () => {
  assert.equal(check("F1").actual, 3);
  assert.equal(check("F2").actual, 0);
  assert.equal(check("F3").actual, 0);
  const pointers = rows.filter((r) => r.quarantine_pointer_for !== "");
  assert.equal(pointers.length, 3);
  for (const pointer of pointers) {
    assert.equal(pointer.relationship_edges, 0);
    assert.equal(pointer.relationship_cohort, "no_suggestion");
    assert.notEqual(pointer.quarantine_pointer_for, pointer.scf_id);
    assert.ok(byId.has(pointer.quarantine_pointer_for),
      `${pointer.scf_id} points at an unknown canonical identity`);
    assert.equal(pointer.hold_reason, "QUARANTINED_POINTER_IDENTITY");
  }
  // So Step 7 has 242 real research gaps, not 245.
  assert.equal(rows.filter((r) => r.relationship_cohort === "no_suggestion"
    && r.hold_reason === "NO_AUTHORED_RELATIONSHIP").length, 242);
});

test("graph anchors resolve to real catalog identities and are labelled", () => {
  assert.equal(check("G4").actual, true);
  assert.equal(inputs.anchorSources.size, 5);
  const sources = rows.filter((r) => r.graph_anchor_role === "ANCHOR_SOURCE");
  assert.equal(sources.length, 5);
  for (const source of sources) assert.ok(inputs.anchorSources.has(source.scf_id));
  const targets = rows.filter((r) => r.graph_anchor_role === "ANCHOR_TARGET");
  assert.equal(targets.length, inputs.anchorTargets.size);
  assert.ok(rows.some((r) => r.graph_anchor_role === "NOT_ANCHORED"));
});

test("CSV is 819 data rows by 23 columns with balanced quoting", () => {
  const lines = csv.split("\n").filter((line) => line.length > 0);
  assert.equal(lines.length, 820, "header plus 819 rows");
  const header = lines[0].split(",");
  assert.equal(header.length, 23);
  assert.equal(header[0], "scf_id");
  for (const required of ["relationship_cohort", "ontology_audit_status",
    "terminology_review_status", "relationship_review_status", "evidence_status",
    "publication_status", "hold_reason", "hold_way_forward", "terminology_reviewer",
    "clinical_reviewer", "owner"]) {
    assert.ok(header.includes(required), `CSV is missing required column ${required}`);
  }
  // Free-text fields contain commas, so they must be quoted and balanced.
  const quoted = lines.slice(1).filter((line) => line.includes('"'));
  assert.ok(quoted.length > 0, "expected at least one quoted CSV field");
  assert.ok(quoted.every((line) => (line.match(/"/g) ?? []).length % 2 === 0),
    "unbalanced CSV quoting");
  const json = JSON.parse(built.json);
  assert.equal(json.rowCount, 819);
  assert.equal(json.rows.length, 819);
  assert.deepEqual(json.columns, header);
});

test("the generator is deterministic across repeated runs", () => {
  const again = buildQueue();
  assert.equal(again.csv, csv);
  assert.equal(again.json, built.json);
  assert.equal(again.markdown, built.markdown);
});

test("a single changed row makes reconciliation fail", () => {
  const tampered = rows.map((r) => ({ ...r }));
  tampered[0].relationship_cohort = "draft";
  const result = reconcile(tampered, inputs);
  const failed = result.checks.filter((c) => !c.pass);
  assert.ok(failed.length > 0, "reconcile accepted a tampered row");
  assert.ok(failed.some((c) => c.id === "B1"), "the cohort check did not catch it");
});

test("dropping a row is caught by every identity-parity check", () => {
  const result = reconcile(rows.slice(0, 818), inputs);
  const failed = result.checks.filter((c) => !c.pass).map((c) => c.id);
  for (const id of ["A1", "A4", "A5", "A6"]) {
    assert.ok(failed.includes(id), `check ${id} did not fire on a dropped row`);
  }
});

test("the emitted artifacts on disk match a fresh build byte for byte", () => {
  assert.equal(readFileSync("docs/master-condition-queue.csv", "utf8"), csv);
  assert.equal(readFileSync("docs/master-condition-queue.json", "utf8"), built.json);
  assert.equal(readFileSync("docs/master-condition-queue-reconciliation.md", "utf8"),
    built.markdown);
});

test("no clinical approval is claimed anywhere in the outputs", () => {
  const json = JSON.parse(built.json);
  assert.equal(json.clinicalApproval, "NOT_GRANTED");
  assert.equal(json.automatedMedicalApprovals, 0);
  assert.equal(json.baselineCommit, "08bb2dcce2ed48d3d7448fa533d0608079123b58");
  assert.ok(!/"clinicalApproval": "GRANTED"/.test(built.json));
});

test("the reconciliation document reports a clean run with no failures rendered", () => {
  assert.match(built.markdown, /\| Checks run \| 37 \|/);
  assert.match(built.markdown, /\| Checks passed \| 37 \|/);
  assert.match(built.markdown, /\| Checks failed \| 0 \|/);
  assert.ok(!built.markdown.includes("**FAIL**"), "a failed check was rendered into the document");
  assert.ok(!built.markdown.includes("**MISMATCH**"));
});
