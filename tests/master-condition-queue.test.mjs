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

/** The 11 columns Adjustment 2 adds as a third, independent tracking axis. */
const REGULATORY_COLUMNS = [
  "existing_rating_schedule_citations",
  "va_diagnostic_codes",
  "regulatory_rule_ids",
  "regulatory_code_status",
  "regulatory_disposition",
  "regulatory_source_version",
  "regulatory_review_date",
  "regulatory_review_required",
  "regulatory_reviewer",
  "regulatory_hold_reason",
  "regulatory_hold_resolution",
];
/** Columns whose CSV cell is empty because the row value is `null`. */
const NULLABLE_COLUMNS = new Set([
  "regulatory_disposition", "regulatory_source_version", "regulatory_review_date",
]);
/** Columns serialized as `; `-joined lists rather than a bare String(). */
const LIST_COLUMNS = new Set([
  "aliases", "ontology_candidate_ids", "relationship_edge_targets",
  "existing_rating_schedule_citations", "va_diagnostic_codes", "regulatory_rule_ids",
]);

/** RFC 4180 record decoder, written independently of the generator. */
function decodeCsvLine(line) {
  const cells = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quoted) {
      if (char === '"') {
        if (line[index + 1] === '"') { cell += '"'; index += 1; } else quoted = false;
      } else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { cells.push(cell); cell = ""; }
    else cell += char;
  }
  cells.push(cell);
  return cells;
}

/** RFC 4180 encoder, quoting only where the value requires it. */
function encodeCsvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

test("every reconciliation check passes and none is silently absent", () => {
  const failed = report.checks.filter((c) => !c.pass);
  assert.deepEqual(failed.map((c) => `${c.id}: ${c.claim}`), []);
  assert.equal(report.checks.length, 47);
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

test("reviewer and owner columns are placeholders and never invented names", () => {
  assert.equal(check("G2").actual, 0);
  assert.equal(check("H8").actual, 0);
  for (const row of rows) {
    assert.equal(row.terminology_reviewer, "UNASSIGNED");
    assert.equal(row.clinical_reviewer, "UNASSIGNED");
    assert.equal(row.owner, "UNASSIGNED");
    // The regulatory axis is held to the same rule: no reviewer, no disposition,
    // no source version and no review date until Steps 4A/4B/4D actually run.
    assert.equal(row.regulatory_reviewer, "UNASSIGNED");
    assert.equal(row.regulatory_disposition, null);
    assert.equal(row.regulatory_source_version, null);
    assert.equal(row.regulatory_review_date, null);
  }
});

test("all 34 columns are present on every one of the 819 rows", () => {
  const json = JSON.parse(built.json);
  assert.equal(json.columns.length, 34);
  assert.equal(new Set(json.columns).size, 34, "duplicate column names");
  assert.deepEqual(json.columns.slice(23), REGULATORY_COLUMNS,
    "the regulatory axis must append after the 23 existing columns");
  for (const row of rows) {
    for (const column of json.columns) {
      assert.ok(Object.hasOwn(row, column), `${row.scf_id} is missing column ${column}`);
    }
  }
  // Each axis keeps its own status column; none of the three is renamed over
  // another, which is what keeps them from being silently merged.
  for (const status of ["terminology_review_status", "relationship_review_status",
    "regulatory_code_status"]) {
    assert.ok(json.columns.includes(status), `${status} is not an emitted column`);
  }
});

test("the regulatory axis is harvested from the catalog and reports nothing reconciled", () => {
  assert.equal(check("H1").actual, 771);
  assert.equal(check("H2").actual, 48);
  assert.equal(check("H3").actual, 819);
  assert.deepEqual(check("H4").actual, { references: 780, verified: 0 });
  assert.deepEqual(check("H5").actual, []);
  assert.equal(check("H6").actual, 819);
  assert.equal(check("H7").actual, 819);

  // Recounted from the rows rather than trusted from reconcile().
  const cited = rows.filter((r) => r.existing_rating_schedule_citations.length > 0);
  const uncited = rows.filter((r) => r.existing_rating_schedule_citations.length === 0);
  assert.equal(cited.length, 771);
  assert.equal(uncited.length, 48);
  assert.equal(cited.length + uncited.length, rows.length);
  assert.equal(rows.reduce((n, r) => n + r.existing_rating_schedule_citations.length, 0), 780);
  for (const row of rows) {
    assert.ok(Array.isArray(row.existing_rating_schedule_citations));
    assert.equal(row.existing_rating_schedule_citations.length, row.rating_schedule_refs);
    for (const citation of row.existing_rating_schedule_citations) {
      assert.match(citation, /^38 CFR /, `${row.scf_id}: unexpected citation shape`);
    }
    assert.deepEqual(row.va_diagnostic_codes, [], `${row.scf_id}: codes must stay empty`);
    assert.deepEqual(row.regulatory_rule_ids, [], `${row.scf_id}: rule ids must stay empty`);
    assert.equal(row.regulatory_review_required, true);
    assert.equal(row.regulatory_code_status, "pending_4b_reconciliation");
    assert.equal(row.regulatory_hold_reason, "PENDING_STEP_4A_4D_38CFR_PART4_RECONCILIATION");
    assert.equal(row.regulatory_hold_resolution,
      "Complete 38 CFR Part 4 inventory, two-way reconciliation, and regulatory reviewer sign-off");
  }
});

test("the regulatory citations are re-derivable from data/conditions independently", () => {
  const catalog = new Map();
  for (const name of inputs.catalogFiles) {
    const file = JSON.parse(readFileSync(`data/conditions/${name}`, "utf8").replace(/^\uFEFF/, ""));
    for (const condition of file.conditions ?? []) catalog.set(condition.id, condition);
  }
  assert.equal(catalog.size, 819);
  let references = 0;
  let withCitations = 0;
  for (const row of rows) {
    const list = (catalog.get(row.scf_id).ratingSchedule ?? []).map((entry) => entry.citation);
    references += list.length;
    if (list.length > 0) withCitations += 1;
    // Same values in the same recorded order, so the artifact stays diffable.
    assert.deepEqual(row.existing_rating_schedule_citations, list, row.scf_id);
  }
  assert.equal(references, 780);
  assert.equal(withCitations, 771);
  assert.equal(rows.length - withCitations, 48);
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

test("CSV is 819 data rows by 34 columns with balanced quoting", () => {
  const lines = csv.split("\n").filter((line) => line.length > 0);
  assert.equal(lines.length, 820, "header plus 819 rows");
  const header = lines[0].split(",");
  assert.equal(header.length, 34);
  assert.equal(header[0], "scf_id");
  for (const required of ["relationship_cohort", "ontology_audit_status",
    "terminology_review_status", "relationship_review_status", "evidence_status",
    "publication_status", "hold_reason", "hold_way_forward", "terminology_reviewer",
    "clinical_reviewer", "owner", ...REGULATORY_COLUMNS]) {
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

test("every CSV cell round-trips back to its JSON row value", () => {
  const lines = csv.split("\n").filter((line) => line.length > 0);
  const header = lines[0].split(",");
  const json = JSON.parse(built.json);
  assert.equal(header.length, 34);
  assert.equal(lines.length - 1, json.rows.length, "one CSV row per JSON row");
  let citationCells = 0;
  let multiCitationCells = 0;
  for (let index = 1; index < lines.length; index += 1) {
    const cells = decodeCsvLine(lines[index]);
    assert.equal(cells.length, 34, `row ${index} decoded to ${cells.length} cells`);
    // Re-encoding the decoded cells must reproduce the original line exactly,
    // which is what proves the escaping is reversible rather than lossy.
    assert.equal(cells.map(encodeCsvCell).join(","), lines[index],
      `row ${index} does not re-encode to the original line`);
    const row = json.rows[index - 1];
    assert.equal(cells[0], row.scf_id, "CSV row order must match the JSON rows");
    for (let position = 0; position < 34; position += 1) {
      const name = header[position];
      const value = row[name];
      const cell = cells[position];
      if (LIST_COLUMNS.has(name)) {
        assert.deepEqual(cell === "" ? [] : cell.split("; "), value,
          `${row.scf_id}.${name}: list did not round-trip`);
        if (name === "existing_rating_schedule_citations" && cell !== "") {
          citationCells += 1;
          if (cell.includes("; ")) multiCitationCells += 1;
        }
      } else if (NULLABLE_COLUMNS.has(name)) {
        assert.equal(cell, "", `${row.scf_id}.${name}: null must render as an empty cell`);
        assert.equal(value, null, `${row.scf_id}.${name}: JSON side must stay null`);
      } else {
        assert.equal(cell, String(value), `${row.scf_id}.${name}: scalar mismatch`);
      }
    }
  }
  // The new axis is genuinely exercised by the round trip, not merely present.
  assert.equal(citationCells, 771);
  assert.equal(multiCitationCells, 9, "expected nine two-citation conditions");
});

test("the regulatory axis is independent of the terminology and relationship axes", () => {
  assert.deepEqual(check("H9").actual, { published: 231, draft: 316, no_suggestion: 224 });
  assert.deepEqual(check("H10").actual, { cohorts: 3, ontologyStatuses: 3 });
  for (const cohort of ["published", "draft", "no_suggestion"]) {
    const inCohort = rows.filter((r) => r.relationship_cohort === cohort);
    const cited = inCohort
      .filter((r) => r.existing_rating_schedule_citations.length > 0).length;
    assert.ok(cited > 0 && cited < inCohort.length,
      `${cohort}: citation presence is determined by the cohort alone`);
  }
  for (const status of [...new Set(rows.map((r) => r.ontology_audit_status))].sort()) {
    const inStatus = rows.filter((r) => r.ontology_audit_status === status);
    const cited = inStatus
      .filter((r) => r.existing_rating_schedule_citations.length > 0).length;
    assert.ok(cited > 0 && cited < inStatus.length,
      `${status}: citation presence is determined by the ontology status alone`);
  }
  // The unstarted placeholders are uniform on purpose: no cohort, ontology status
  // or evidence state may imply that regulatory reconciliation has happened.
  for (const column of ["regulatory_code_status", "regulatory_review_required",
    "regulatory_reviewer", "regulatory_hold_reason"]) {
    assert.equal(new Set(rows.map((r) => String(r[column]))).size, 1, `${column} varies`);
  }
  // The original two axes still vary against each other.
  assert.equal(check("G3").actual, true);
  const pairs = new Set(rows
    .map((r) => `${r.terminology_review_status}|${r.relationship_review_status}`));
  assert.ok(pairs.size > 3, `only ${pairs.size} terminology/relationship combinations`);
});

test("the generator is deterministic across repeated runs", () => {
  const again = buildQueue();
  assert.equal(again.csv, csv);
  assert.equal(again.json, built.json);
  assert.equal(again.markdown, built.markdown);
  // The regulatory columns are derived, not read from a cache, so they must be
  // identical across runs too.
  assert.deepEqual(again.rows.map((r) => r.existing_rating_schedule_citations),
    rows.map((r) => r.existing_rating_schedule_citations));
});

test("claiming regulatory progress fails reconciliation", () => {
  const reconciled = rows.map((r) => ({ ...r }));
  reconciled[0].regulatory_code_status = "RECONCILED";
  assert.ok(reconcile(reconciled, inputs).checks
    .some((c) => c.id === "H7" && !c.pass), "H7 accepted a reconciled code status");

  const signed = rows.map((r) => ({ ...r }));
  signed[0].regulatory_reviewer = "Dr. Imagined Reviewer";
  assert.ok(reconcile(signed, inputs).checks
    .some((c) => c.id === "H8" && !c.pass), "an invented regulatory reviewer slipped through");

  const dispositioned = rows.map((r) => ({ ...r }));
  dispositioned[0].regulatory_disposition = "APPROVED";
  assert.ok(reconcile(dispositioned, inputs).checks
    .some((c) => c.id === "H8" && !c.pass), "an invented disposition slipped through");

  const wiped = rows.map((r) => ({ ...r, existing_rating_schedule_citations: [] }));
  const failed = reconcile(wiped, inputs).checks.filter((c) => !c.pass).map((c) => c.id);
  for (const id of ["H1", "H2", "H4", "H5"]) {
    assert.ok(failed.includes(id), `check ${id} did not fire on wiped citations`);
  }

  // Order is part of the harvested value, so reversing it is a real divergence.
  const reversed = rows.map((r) => ({ ...r,
    existing_rating_schedule_citations: [...r.existing_rating_schedule_citations].reverse() }));
  assert.ok(reconcile(reversed, inputs).checks
    .some((c) => c.id === "H5" && !c.pass), "reversed citation order slipped through");
});

test("the reconciliation document renders the regulatory axis in full", () => {
  assert.match(built.markdown, /## Regulatory axis \(38 CFR Part 4\): tracked, not reconciled/);
  assert.match(built.markdown, /\| Identities with an existing rating-schedule citation \| 771 \|/);
  assert.match(built.markdown, /\| Identities with no rating-schedule citation \| 48 \|/);
  assert.match(built.markdown, /\| Total rating-schedule references \| 780 \|/);
  assert.match(built.markdown, /\| References marked `verified: true` \| 0 \|/);
  assert.match(built.markdown, /\| relationship_cohort \| with citations \| without citations \|/);
  assert.match(built.markdown, /### The 48 identities with no rating-schedule citation/);
  assert.match(built.markdown, /\| `regulatory_hold_resolution` \| regulatory \|/);
  assert.match(built.markdown, /\| Columns per row \| 34 \|/);
  // Every uncited identity is listed by name, so Step 4A has an actual worklist.
  const uncited = rows.filter((r) => r.existing_rating_schedule_citations.length === 0);
  assert.equal(uncited.length, 48);
  const listed = built.markdown
    .match(/\| \d+ \| `[^`]+` \| (published|draft|no_suggestion) \|/g) ?? [];
  assert.equal(listed.length, 48, "the uncited worklist is not rendered in full");
  for (const row of uncited) {
    assert.ok(built.markdown.includes(`\`${row.scf_id}\` | ${row.relationship_cohort} |`),
      `${row.scf_id} is missing from the uncited worklist`);
  }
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
  assert.match(built.markdown, /\| Checks run \| 47 \|/);
  assert.match(built.markdown, /\| Checks passed \| 47 \|/);
  assert.match(built.markdown, /\| Checks failed \| 0 \|/);
  assert.ok(!built.markdown.includes("**FAIL**"), "a failed check was rendered into the document");
  assert.ok(!built.markdown.includes("**MISMATCH**"));
});
