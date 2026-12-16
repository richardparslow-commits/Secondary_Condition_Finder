#!/usr/bin/env node
/**
 * Phase 1 Step 3 — deterministic master condition queue generator.
 *
 *   node scripts/build-master-condition-queue.mjs
 *
 * Emits one row per SCF catalog identity — 819 rows, no more, no fewer — with
 * three tracked axes kept as separate, independent columns: terminology review
 * (Phase 1 Step 4), relationship review (Steps 6-8) and 38 CFR Part 4 regulatory
 * review (Steps 4A/4B/4D). That separation is the point: a condition can have a
 * published, fully verified relationship and still have no confirmed terminology
 * mapping, and conflating the two is how the two distinct 324-condition cohorts
 * (ontology `NO_EXACT_ONTOLOGY_MATCH` and coverage-ledger `draftWithSuggestions`)
 * get silently merged into one. The regulatory axis is independent of both in the
 * same measurable way: 771 of the 819 identities already carry a rating-schedule
 * citation and 48 do not, and that split crosses all three relationship cohorts
 * and all three ontology statuses, so citation presence is not a proxy for either
 * of them. Nothing on the regulatory axis is claimed as reconciled — Step 4A has
 * not produced the Part 4 inventory, Step 4B has not run the two-way
 * reconciliation and no qualified regulatory reviewer has signed off, so every
 * derived regulatory field is an explicit unstarted placeholder.
 *
 * Inputs, all committed and read-only:
 *   - data/conditions/*.json                      (33 files, 819 identities)
 *   - data/knowledge-base/*.json                  (819 files, NON-recursive)
 *   - data/knowledge-base/graph/*.json            (5 CRG anchor nodes)
 *   - docs/mapping-coverage-ledger.json
 *   - scripts/automation/fixtures/mondo-v2026-10-06/app_audits.csv
 *   - scripts/automation/fixtures/mondo-v2026-10-06/app_candidates.csv
 *
 * Outputs:
 *   - docs/master-condition-queue.json
 *   - docs/master-condition-queue.csv
 *   - docs/master-condition-queue-reconciliation.md
 *
 * Determinism: every collection is iterated in sorted filename or sorted scf_id
 * order, byte-wise (C locale) rather than locale-aware, so the output is
 * reproducible across machines and safe to diff in review.
 *
 * This script never writes to data/, never touches a database, and makes no
 * clinical judgement. `clinicalApproval` stays NOT_GRANTED. Reviewer and owner
 * columns are emitted as UNASSIGNED rather than invented: assigning a qualified
 * reviewer is an owner decision (see issue 683), and fabricating a name here
 * would be exactly the untruthful provenance the rest of this repo's tooling
 * refuses to produce.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/* ─── Pinned expectations for the 08bb2dcc baseline ──────────────────────────
 * These are the figures Phase 1 Step 3 must confirm. They are asserted, not
 * merely reported: if the corpus moves, this generator fails and writes
 * nothing, so a stale queue can never be mistaken for a current one.
 */
const BASELINE_COMMIT = "08bb2dcce2ed48d3d7448fa533d0608079123b58";
const EXPECTED = {
  catalogIdentities: 819,
  knowledgeBaseFiles: 819,
  graphAnchorNodes: 5,
  mondoAudits: 819,
  mondoCandidates: 565,
  suggestionEdges: 875,
  cohort: { published: 250, draft: 324, no_suggestion: 245 },
  ontology: {
    UNIQUE_LEXICAL_CANDIDATE_REVIEW: 444,
    AMBIGUOUS_LEXICAL_CANDIDATES: 51,
    NO_EXACT_ONTOLOGY_MATCH: 324,
  },
  // Cross-tab of relationship_cohort against NO_EXACT_ONTOLOGY_MATCH at the
  // clean 08bb2dcc baseline. NOTE: the earlier diagnostic report quoted 127 and
  // 69 because it measured the dirty Batch-14 working tree (256 published).
  // `phantom-limb-pain` is the single condition that moves between the two, so
  // the clean-baseline values are 128 and 68. See the reconciliation document.
  noExactOverlap: { draft: 128, published: 68, no_suggestion: 128 },
  noSuggestionBodySystems: {
    "Musculoskeletal System": 61,
    Neurological: 31,
    "Skin Conditions": 25,
  },
  noSuggestionRemainingSystems: 128,
  quarantinedPointers: 3,
  /* Independent regulatory axis (Adjustment 2). The citation figures are read out
   * of data/conditions/*.json; the placeholder values are exactly what Steps
   * 4A/4B/4D have not produced yet. Both kinds are asserted, so a future run
   * cannot quietly report regulatory progress that has not happened.
   */
  regulatory: {
    withRatingCitations: 771,
    withoutRatingCitations: 48,
    ratingReferences: 780,
    ratingReferencesVerified: 0,
    codeStatus: "pending_4b_reconciliation",
    reviewRequiredRows: 819,
    reviewer: "UNASSIGNED",
    holdReason: "PENDING_STEP_4A_4D_38CFR_PART4_RECONCILIATION",
    // Citation presence is not a proxy for the relationship axis: every cohort
    // contains both cited and uncited conditions.
    citedByCohort: { published: 231, draft: 316, no_suggestion: 224 },
  },
};

const CATALOG_DIR = "data/conditions";
const KB_DIR = "data/knowledge-base";
const GRAPH_DIR = "data/knowledge-base/graph";
const LEDGER_PATH = "docs/mapping-coverage-ledger.json";
const MONDO_DIR = "scripts/automation/fixtures/mondo-v2026-10-06";
const OUT_JSON = "docs/master-condition-queue.json";
const OUT_CSV = "docs/master-condition-queue.csv";
const OUT_MD = "docs/master-condition-queue-reconciliation.md";

/* ─── Column order. Fixed, because the CSV is a reviewed artifact. ─────────── */
const COLUMNS = [
  "scf_id",
  "preferred_name",
  "aliases",
  "body_system",
  "relationship_cohort",
  "relationship_edges",
  "publication_status",
  "ontology_audit_status",
  "ontology_candidate_count",
  "ontology_candidate_ids",
  "terminology_review_status",
  "relationship_review_status",
  "evidence_status",
  "evidence_total_refs",
  "evidence_verified_refs",
  "hold_reason",
  "hold_way_forward",
  "terminology_reviewer",
  "clinical_reviewer",
  "owner",
  "graph_anchor_role",
  "quarantine_pointer_for",
  "open_todos",
  // Independent axis 3: 38 CFR Part 4 regulatory tracking (Steps 4A/4B/4D).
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

/* ─── Deterministic helpers ────────────────────────────────────────────────── */

/** Byte-wise ordering. Never `localeCompare`, which is locale-dependent. */
const byByte = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

const readJson = (file) =>
  JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));

/**
 * Non-recursive JSON listing. `data/knowledge-base/` contains a `graph/`
 * subdirectory whose 5 adjacency files are NOT condition mappings; a recursive
 * glob would report 824 files and silently corrupt every count below. This
 * mirrors `scripts/lib/kb-coverage.js` and `scripts/test-tiger-catalog.mjs`.
 */
function jsonFiles(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => entry.name)
    .sort(byByte);
}

/** RFC 4180 field escaping: quote when needed, double any embedded quote. */
function csvField(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Header-aware CSV reader, sufficient for the two pinned MONDO fixtures. */
function parseCsv(text) {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.length > 0);
  const header = lines[0].split(",");
  return lines.slice(1).map((line) => {
    const cells = line.split(",");
    assert.equal(cells.length, header.length, `Malformed CSV row: ${line}`);
    return Object.fromEntries(header.map((name, index) => [name, cells[index]]));
  });
}

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

/* ─── Input loading ────────────────────────────────────────────────────────── */

function loadInputs() {
  // 1. Catalog: 33 files, 819 identities, in sorted filename order.
  const catalog = new Map();
  const catalogFiles = jsonFiles(CATALOG_DIR);
  for (const name of catalogFiles) {
    for (const condition of readJson(join(CATALOG_DIR, name)).conditions ?? []) {
      assert.ok(!catalog.has(condition.id), `Duplicate catalog identity: ${condition.id}`);
      catalog.set(condition.id, { ...condition, catalogFile: name });
    }
  }

  // 2. Knowledge base: strictly non-recursive, so data/knowledge-base/graph/ is
  //    excluded by construction rather than by a filter that could drift.
  const knowledgeBase = new Map();
  const kbFiles = jsonFiles(KB_DIR);
  for (const name of kbFiles) {
    const mapping = readJson(join(KB_DIR, name));
    assert.equal(mapping.id, name.replace(/\.json$/, ""),
      `${name}: KB id does not match its filename`);
    assert.ok(!knowledgeBase.has(mapping.id), `Duplicate KB identity: ${mapping.id}`);
    knowledgeBase.set(mapping.id, mapping);
  }

  // 3. CRG adjacency anchors: 5 node files, explicitly a separate directory.
  const graphFiles = jsonFiles(GRAPH_DIR);
  const anchorSources = new Set();
  const anchorTargets = new Set();
  const graphEdges = [];
  for (const name of graphFiles) {
    const node = readJson(join(GRAPH_DIR, name));
    assert.equal(node.nodeId, name.replace(/\.json$/, ""),
      `${name}: graph nodeId does not match its filename`);
    assert.ok(!anchorSources.has(node.nodeId), `Duplicate graph nodeId: ${node.nodeId}`);
    anchorSources.add(node.nodeId);
    for (const edge of node.outgoingEdges ?? []) {
      assert.equal(edge.sourceConditionId, node.nodeId,
        `${name}: edge source does not match the node root`);
      anchorTargets.add(edge.targetConditionId);
      graphEdges.push([edge.sourceConditionId, edge.targetConditionId]);
    }
  }

  // 4. Coverage ledger (generated by `npm run coverage:ledger`).
  const ledger = readJson(LEDGER_PATH);

  // 5-6. Pinned MONDO v2026-10-06 fixtures.
  const audits = new Map();
  for (const row of parseCsv(readFileSync(join(MONDO_DIR, "app_audits.csv"), "utf8"))) {
    assert.ok(!audits.has(row.condition_id), `Duplicate ontology audit: ${row.condition_id}`);
    audits.set(row.condition_id, row);
  }
  const candidates = new Map();
  const candidateRows = parseCsv(readFileSync(join(MONDO_DIR, "app_candidates.csv"), "utf8"));
  for (const row of candidateRows) {
    assert.match(row.concept_id, /^MONDO:\d{7}$/, `Invalid MONDO concept id: ${row.concept_id}`);
    const list = candidates.get(row.condition_id) ?? [];
    list.push(row.concept_id);
    candidates.set(row.condition_id, list);
  }

  return { catalog, catalogFiles, knowledgeBase, kbFiles, anchorSources, anchorTargets,
    graphEdges, graphFiles, ledger, audits, candidates, candidateRows };
}

/* ─── Status derivation ──────────────────────────────────────────────────────
 * Two independent axes. `terminology_*` describes the MONDO crosswalk question
 * (Phase 1 Step 4); `relationship_*` / `evidence_*` / `publication_*` describe
 * the authored secondary-claim question (Steps 6-8). A row can be at any
 * combination of the two, and the queue never collapses one into the other.
 */

/** Coverage-ledger cohort: the Step 6 / Step 7 work queue this identity sits in. */
function relationshipCohort(mapping) {
  const suggestions = mapping?.suggestions ?? [];
  if (suggestions.length === 0) return "no_suggestion";
  return mapping.draft === true ? "draft" : "published";
}

/** The KB record's own publication flag, kept distinct from the cohort. */
function publicationStatus(cohort, mapping) {
  if (cohort === "no_suggestion") return "NOT_AUTHORED";
  return mapping.draft === true ? "DRAFT" : "PUBLISHED";
}

/**
 * Terminology axis. Every status is a *pending* status: the pinned MONDO release
 * carries `clinical_status: UNREVIEWED_ONTOLOGY_MAPPING`, all 819 conditions are
 * `HUMAN_IDENTITY_REVIEW_REQUIRED`, and no qualified reviewer is enrolled yet
 * (issue 683 is open). Nothing here may claim a completed terminology review.
 */
function terminologyReviewStatus(auditStatus) {
  switch (auditStatus) {
    case "UNIQUE_LEXICAL_CANDIDATE_REVIEW":
      return "UNIQUE_CANDIDATE_PENDING_CONFIRMATION";
    case "AMBIGUOUS_LEXICAL_CANDIDATES":
      return "AMBIGUOUS_CANDIDATES_PENDING_DISAMBIGUATION";
    case "NO_EXACT_ONTOLOGY_MATCH":
      return "NO_EXACT_MATCH_PENDING_RESEARCH";
    default:
      throw new Error(`Unknown ontology audit_status: ${auditStatus}`);
  }
}

/**
 * Relationship axis. Published is NOT a terminal state here: Phase 1 Step 8
 * requires the 250 previously published entries to be checked against the same
 * evidence standard as everything else.
 */
function relationshipReviewStatus(cohort) {
  switch (cohort) {
    case "no_suggestion": return "NOT_AUTHORED_RESEARCH_REQUIRED";
    case "draft": return "DRAFT_PENDING_QUALIFIED_CLINICAL_REVIEW";
    case "published": return "PUBLISHED_PENDING_STEP8_EVIDENCE_RECHECK";
    default: throw new Error(`Unknown cohort: ${cohort}`);
  }
}

/** Citation-verification state of the identity's authored references. */
function evidenceStatus(suggestions) {
  const refs = suggestions.flatMap((s) => s.sourceReferences ?? []);
  if (refs.length === 0) return { status: "NO_AUTHORED_EVIDENCE", total: 0, verified: 0 };
  const verified = refs.filter((r) => r.verified === true).length;
  const status = verified === refs.length ? "ALL_REFERENCES_VERIFIED"
    : verified === 0 ? "NO_REFERENCES_VERIFIED"
    : "PARTIALLY_VERIFIED";
  return { status, total: refs.length, verified };
}

/**
 * One explicit hold per identity, with its way forward. Quarantined pointers are
 * separated from genuine research gaps: a pointer is a deliberate canonical-
 * identity election that must never be authored against, not work not yet done.
 */
function hold(mapping, cohort, evidence, bodySystem, noSuggestionRank) {
  const quarantine = mapping?.quarantine;
  if (quarantine) {
    return {
      reason: "QUARANTINED_POINTER_IDENTITY",
      wayForward: `Do not author here. Claims belong to canonical identity "${quarantine.canonicalId}" `
        + `(elected ${quarantine.recordedOn}); close with an explicit scope disposition `
        + `referencing ${quarantine.record}.`,
    };
  }
  if (cohort === "no_suggestion") {
    return {
      reason: "NO_AUTHORED_RELATIONSHIP",
      wayForward: `Step 7 body-system batch research (${bodySystem}; `
        + `position ${noSuggestionRank.of} of ${noSuggestionRank.total} in that system). Close with `
        + "supported edges, reviewed insufficient evidence, or an explicit scope disposition.",
    };
  }
  if (cohort === "draft") {
    const todos = mapping.todo ?? [];
    if (evidence.status === "ALL_REFERENCES_VERIFIED") {
      return {
        reason: "DRAFT_CITATIONS_VERIFIED_AWAITING_CLINICAL_REVIEW",
        wayForward: `Step 6 qualified clinical review: all ${evidence.total} references are already `
          + `verified, so resolve the ${todos.length} open todo(s) and take the promotion decision.`,
      };
    }
    return {
      reason: "DRAFT_PENDING_EVIDENCE_AND_CLINICAL_REVIEW",
      wayForward: `Step 6: verify the ${evidence.total - evidence.verified} of ${evidence.total} `
        + `unverified reference(s), resolve the ${todos.length} open todo(s), then qualified `
        + "clinical review of direction, mechanism, population and contrary evidence.",
    };
  }
  if (evidence.status !== "ALL_REFERENCES_VERIFIED") {
    return {
      reason: "PUBLISHED_WITH_UNVERIFIED_REFERENCES",
      wayForward: `Step 8: verify the ${evidence.total - evidence.verified} of ${evidence.total} `
        + "unverified reference(s) against the same evidence standard as the rest of the corpus.",
    };
  }
  return {
    reason: "PUBLISHED_EVIDENCE_RECHECK_PENDING",
    wayForward: "Step 8: re-check against the current evidence standard and record the review "
      + "decision; publication in Git review is not itself the evidence sign-off.",
  };
}

function graphAnchorRole(id, anchorSources, anchorTargets) {
  const source = anchorSources.has(id);
  const target = anchorTargets.has(id);
  if (source && target) return "ANCHOR_SOURCE_AND_TARGET";
  if (source) return "ANCHOR_SOURCE";
  if (target) return "ANCHOR_TARGET";
  return "NOT_ANCHORED";
}

/* ─── Regulatory axis (Adjustment 2) ─────────────────────────────────────────
 * A third, independent tracking axis for 38 CFR Part 4 / VA diagnostic code
 * reconciliation, owned by Phase 1 Steps 4A, 4B and 4D. Only what already exists
 * in the catalog is harvested here: the rating-schedule citations that
 * data/conditions/*.json already records. Everything that would require work that
 * has not happened — the Part 4 inventory (4A), the two-way code reconciliation
 * (4B), a regulatory source version, a review date or a qualified reviewer
 * sign-off (4D) — is emitted as an explicit unstarted placeholder. Inventing a
 * disposition, a rule id or a reviewer name here would claim regulatory progress
 * that does not exist, which is the failure mode this whole queue exists to avoid.
 */
const REGULATORY_CODE_STATUS = "pending_4b_reconciliation";
const REGULATORY_HOLD_REASON = "PENDING_STEP_4A_4D_38CFR_PART4_RECONCILIATION";
const REGULATORY_HOLD_RESOLUTION = "Complete 38 CFR Part 4 inventory, two-way "
  + "reconciliation, and regulatory reviewer sign-off";

/**
 * The rating-schedule citations a catalog identity already carries.
 *
 * Source order is preserved, exactly as `aliases` is: `ratingSchedule[].citation`
 * runs in diagnostic-code order (for example `38 CFR 4.87` then `38 CFR 4.87a`),
 * and re-sorting it would lose that. An identity with no populated
 * `ratingSchedule` yields `[]`, never `null` and never a missing key, so the 48
 * unpopulated conditions stay countable and CSV-round-trippable.
 */
function ratingScheduleCitations(condition) {
  const schedule = condition.ratingSchedule ?? [];
  assert.ok(Array.isArray(schedule), `${condition.id}: ratingSchedule must be an array`);
  return schedule.map((entry) => {
    const citation = entry?.citation;
    // Fail loudly rather than drop a reference silently: skipping a blank citation
    // would shrink the pinned 780 total without anything noticing.
    assert.ok(typeof citation === "string" && citation.trim() !== "",
      `${condition.id}: ratingSchedule entry carries no usable citation string`);
    return citation;
  });
}

/* ─── Row construction ─────────────────────────────────────────────────────── */

function buildRows(inputs) {
  const { catalog, knowledgeBase, audits, candidates, ledger,
    anchorSources, anchorTargets } = inputs;

  // Position of each no-suggestion identity within its own body system, so the
  // Step 7 batching in `hold_way_forward` is actionable rather than abstract.
  const noSuggestionBySystem = new Map();
  for (const id of [...catalog.keys()].sort(byByte)) {
    if (relationshipCohort(knowledgeBase.get(id)) !== "no_suggestion") continue;
    const system = catalog.get(id).bodySystem;
    const list = noSuggestionBySystem.get(system) ?? [];
    list.push(id);
    noSuggestionBySystem.set(system, list);
  }
  const rank = new Map();
  for (const [system, ids] of noSuggestionBySystem) {
    ids.forEach((id, index) => rank.set(id, { of: index + 1, total: ids.length, system }));
  }

  const ledgerWithoutSuggestions = new Set(ledger.withoutSuggestionsIds ?? []);

  return [...catalog.keys()].sort(byByte).map((id) => {
    const condition = catalog.get(id);
    const mapping = knowledgeBase.get(id);
    const audit = audits.get(id);
    const suggestions = mapping?.suggestions ?? [];
    const cohort = relationshipCohort(mapping);
    const evidence = evidenceStatus(suggestions);
    const candidateIds = [...(candidates.get(id) ?? [])].sort(byByte);
    const holdInfo = hold(mapping, cohort, evidence, condition.bodySystem,
      rank.get(id) ?? { of: 0, total: 0 });
    const ratingCitations = ratingScheduleCitations(condition);

    return {
      scf_id: id,
      preferred_name: condition.name,
      aliases: [...(condition.aliases ?? [])],
      body_system: condition.bodySystem,
      catalog_file: condition.catalogFile,
      relationship_cohort: cohort,
      relationship_edges: suggestions.length,
      relationship_edge_targets: suggestions
        .map((s) => s.conditionId).sort(byByte),
      publication_status: publicationStatus(cohort, mapping),
      ontology_audit_status: audit.audit_status,
      ontology_candidate_count: Number(audit.candidate_count),
      ontology_candidate_ids: candidateIds,
      // Independent axis 1: terminology / crosswalk review (Phase 1 Step 4).
      terminology_review_status: terminologyReviewStatus(audit.audit_status),
      // Independent axis 2: relationship / clinical review (Steps 6-8).
      relationship_review_status: relationshipReviewStatus(cohort),
      evidence_status: evidence.status,
      evidence_total_refs: evidence.total,
      evidence_verified_refs: evidence.verified,
      evidence_unverified_refs: evidence.total - evidence.verified,
      hold_reason: holdInfo.reason,
      hold_way_forward: holdInfo.wayForward,
      // UNASSIGNED, never invented: no qualified reviewer is enrolled (issue 683
      // is open) and reviewer/owner assignment is an owner decision.
      terminology_reviewer: "UNASSIGNED",
      clinical_reviewer: "UNASSIGNED",
      owner: "UNASSIGNED",
      graph_anchor_role: graphAnchorRole(id, anchorSources, anchorTargets),
      quarantine_pointer_for: mapping?.quarantine?.canonicalId ?? "",
      open_todos: (mapping?.todo ?? []).length,
      rating_schedule_refs: ratingCitations.length,
      governance_notes: (mapping?.governanceNotes ?? []).length,
      in_ledger_without_suggestions: ledgerWithoutSuggestions.has(id),
      // Independent axis 3: 38 CFR Part 4 regulatory tracking (Steps 4A/4B/4D).
      // Only the catalog's existing citations are harvested; every field that
      // would imply completed reconciliation is an explicit placeholder.
      existing_rating_schedule_citations: [...ratingCitations],
      va_diagnostic_codes: [],
      regulatory_rule_ids: [],
      regulatory_code_status: REGULATORY_CODE_STATUS,
      regulatory_disposition: null,
      regulatory_source_version: null,
      regulatory_review_date: null,
      regulatory_review_required: true,
      regulatory_reviewer: "UNASSIGNED",
      regulatory_hold_reason: REGULATORY_HOLD_REASON,
      regulatory_hold_resolution: REGULATORY_HOLD_RESOLUTION,
    };
  });
}

/* ─── Hard assertions ────────────────────────────────────────────────────────
 * Every check below is a hard assertion. If any fails the generator throws and
 * writes nothing, so a partially correct queue can never be committed and later
 * mistaken for a reconciled one.
 */

const countBy = (rows, key) =>
  rows.reduce((acc, row) => acc.set(row[key], (acc.get(row[key]) ?? 0) + 1), new Map());

const diffIds = (a, b) => [...a].filter((x) => !b.has(x)).sort(byByte);

export function reconcile(rows, inputs) {
  const checks = [];
  const check = (id, claim, expected, actual) => {
    const pass = JSON.stringify(expected) === JSON.stringify(actual);
    checks.push({ id, claim, expected, actual, pass });
    return pass;
  };

  const { catalog, knowledgeBase, kbFiles, catalogFiles, audits, candidates,
    candidateRows, ledger, graphFiles, anchorSources, anchorTargets } = inputs;

  // -- A. Row count and identity parity across all five sources ---------------
  const ids = rows.map((r) => r.scf_id);
  const idSet = new Set(ids);
  check("A1", "queue emits exactly one row per catalog identity",
    EXPECTED.catalogIdentities, rows.length);
  check("A2", "scf_id values are unique", ids.length, idSet.size);
  check("A3", "rows are sorted by scf_id in byte order", true,
    ids.every((id, i) => i === 0 || byByte(ids[i - 1], id) < 0));
  check("A4", "zero missing/extra IDs vs data/conditions/*.json",
    { missing: [], extra: [] },
    { missing: diffIds(catalog.keys(), idSet), extra: diffIds(idSet, new Set(catalog.keys())) });
  check("A5", "zero missing/extra IDs vs data/knowledge-base/*.json (non-recursive)",
    { missing: [], extra: [] },
    { missing: diffIds(knowledgeBase.keys(), idSet),
      extra: diffIds(idSet, new Set(knowledgeBase.keys())) });
  check("A6", "zero missing/extra IDs vs MONDO app_audits.csv",
    { missing: [], extra: [] },
    { missing: diffIds(audits.keys(), idSet), extra: diffIds(idSet, new Set(audits.keys())) });
  check("A7", "every ledger withoutSuggestionsId exists in the queue", [],
    diffIds(new Set(ledger.withoutSuggestionsIds), idSet));
  check("A8", "every MONDO app_candidates condition_id exists in the queue", [],
    diffIds(new Set(candidates.keys()), idSet));
  check("A9", "source file and row counts",
    { catalogFiles: 33, kbFiles: EXPECTED.knowledgeBaseFiles,
      graphFiles: EXPECTED.graphAnchorNodes, mondoAudits: EXPECTED.mondoAudits,
      mondoCandidates: EXPECTED.mondoCandidates },
    { catalogFiles: catalogFiles.length, kbFiles: kbFiles.length,
      graphFiles: graphFiles.length, mondoAudits: audits.size,
      mondoCandidates: candidateRows.length });
  check("A10", "graph/ is excluded from the KB count (824 recursive vs 819 flat)",
    EXPECTED.knowledgeBaseFiles, kbFiles.length);

  // -- B. Relationship cohort and edge total ---------------------------------
  const cohort = countBy(rows, "relationship_cohort");
  const edges = rows.reduce((n, r) => n + r.relationship_edges, 0);
  check("B1", "relationship_cohort == 250 published / 324 draft / 245 no_suggestion",
    EXPECTED.cohort, {
      published: cohort.get("published") ?? 0,
      draft: cohort.get("draft") ?? 0,
      no_suggestion: cohort.get("no_suggestion") ?? 0,
    });
  check("B2", "total authored suggestion edges == 875", EXPECTED.suggestionEdges, edges);
  check("B3", "publication_status agrees with relationship_cohort on every row", 0,
    rows.filter((r) => r.publication_status !==
      (r.relationship_cohort === "published" ? "PUBLISHED"
        : r.relationship_cohort === "draft" ? "DRAFT" : "NOT_AUTHORED")).length);
  check("B4", "queue metrics equal the committed coverage ledger metrics", ledger.metrics, {
    catalogIdentities: rows.length,
    withAuthoredSuggestions: (cohort.get("published") ?? 0) + (cohort.get("draft") ?? 0),
    publishedWithSuggestions: cohort.get("published") ?? 0,
    draftWithSuggestions: cohort.get("draft") ?? 0,
    withoutSuggestions: cohort.get("no_suggestion") ?? 0,
    suggestionEdges: edges,
    catalogIdentitiesWithoutKnowledgeBaseFile: 0,
  });
  const ledgerNone = new Set(ledger.withoutSuggestionsIds);
  const computedNone = new Set(rows.filter((r) => r.relationship_cohort === "no_suggestion")
    .map((r) => r.scf_id));
  check("B5", "ledger withoutSuggestionsIds equals the computed no_suggestion cohort",
    { missing: [], extra: [] },
    { missing: diffIds(ledgerNone, computedNone), extra: diffIds(computedNone, ledgerNone) });
  check("B6", "every ledger bodySystems row matches the queue", [],
    ledger.bodySystems.filter((s) => {
      const inSystem = rows.filter((r) => r.body_system === s.bodySystem);
      const none = inSystem.filter((r) => r.relationship_cohort === "no_suggestion").length;
      const pub = inSystem.filter((r) => r.relationship_cohort === "published").length;
      const dr = inSystem.filter((r) => r.relationship_cohort === "draft").length;
      return s.catalogIdentities !== inSystem.length || s.published !== pub
        || s.draft !== dr || s.withoutSuggestions !== none
        || s.withAuthoredSuggestions !== pub + dr;
    }).map((s) => s.bodySystem));

  // -- C. Ontology audit distribution ---------------------------------------
  const ontology = countBy(rows, "ontology_audit_status");
  check("C1", "ontology_audit_status == 444 unique / 51 ambiguous / 324 no-exact-match",
    EXPECTED.ontology, {
      UNIQUE_LEXICAL_CANDIDATE_REVIEW: ontology.get("UNIQUE_LEXICAL_CANDIDATE_REVIEW") ?? 0,
      AMBIGUOUS_LEXICAL_CANDIDATES: ontology.get("AMBIGUOUS_LEXICAL_CANDIDATES") ?? 0,
      NO_EXACT_ONTOLOGY_MATCH: ontology.get("NO_EXACT_ONTOLOGY_MATCH") ?? 0,
    });
  check("C2", "app_audits candidate_count equals the app_candidates rows per ID", 0,
    rows.filter((r) => r.ontology_candidate_count !== r.ontology_candidate_ids.length).length);
  check("C3", "terminology_review_status is derived 1:1 from ontology_audit_status", 0,
    rows.filter((r) => r.terminology_review_status
      !== terminologyReviewStatus(r.ontology_audit_status)).length);

  // -- D. The two distinct 324 cohorts --------------------------------------
  const noExact = rows.filter((r) => r.ontology_audit_status === "NO_EXACT_ONTOLOGY_MATCH");
  const overlap = (c) => noExact.filter((r) => r.relationship_cohort === c).length;
  check("D1", "draft_324 ∩ NO_EXACT_ONTOLOGY_MATCH == 128 at clean 08bb2dcc",
    EXPECTED.noExactOverlap.draft, overlap("draft"));
  check("D2", "published_250 ∩ NO_EXACT_ONTOLOGY_MATCH == 68 at clean 08bb2dcc",
    EXPECTED.noExactOverlap.published, overlap("published"));
  check("D3", "no_suggestion_245 ∩ NO_EXACT_ONTOLOGY_MATCH == 128 at clean 08bb2dcc",
    EXPECTED.noExactOverlap.no_suggestion, overlap("no_suggestion"));
  check("D4", "the three overlaps partition all 324 NO_EXACT_ONTOLOGY_MATCH conditions",
    EXPECTED.ontology.NO_EXACT_ONTOLOGY_MATCH,
    overlap("draft") + overlap("published") + overlap("no_suggestion"));
  check("D5", "the 324 NO_EXACT cohort is NOT the same population as the 324 draft cohort",
    true, overlap("draft") !== EXPECTED.ontology.NO_EXACT_ONTOLOGY_MATCH);

  // -- E. Body-system breakdown of the 245 no-suggestion cohort --------------
  const noSuggestion = rows.filter((r) => r.relationship_cohort === "no_suggestion");
  const bySystem = countBy(noSuggestion, "body_system");
  const named = Object.keys(EXPECTED.noSuggestionBodySystems);
  check("E1", "no_suggestion_245: Musculoskeletal System == 61",
    EXPECTED.noSuggestionBodySystems["Musculoskeletal System"],
    bySystem.get("Musculoskeletal System") ?? 0);
  check("E2", "no_suggestion_245: Neurological == 31",
    EXPECTED.noSuggestionBodySystems["Neurological"], bySystem.get("Neurological") ?? 0);
  check("E3", "no_suggestion_245: Skin Conditions == 25",
    EXPECTED.noSuggestionBodySystems["Skin Conditions"], bySystem.get("Skin Conditions") ?? 0);
  const remaining = noSuggestion.length
    - named.reduce((n, k) => n + (bySystem.get(k) ?? 0), 0);
  check("E4", "no_suggestion_245: remaining eleven body systems == 128",
    EXPECTED.noSuggestionRemainingSystems, remaining);
  check("E5", "the four figures sum to the whole 245 cohort", noSuggestion.length,
    named.reduce((n, k) => n + (bySystem.get(k) ?? 0), 0) + remaining);

  // -- F. Quarantined pointers separated from genuine research gaps ----------
  const pointers = rows.filter((r) => r.quarantine_pointer_for !== "");
  check("F1", "quarantined pointer identities are counted, not treated as research debt",
    EXPECTED.quarantinedPointers, pointers.length);
  check("F2", "every quarantined pointer carries no authored suggestions", 0,
    pointers.filter((r) => r.relationship_edges !== 0).length);
  check("F3", "every quarantined pointer names an existing, different canonical identity", 0,
    pointers.filter((r) => !catalog.has(r.quarantine_pointer_for)
      || r.quarantine_pointer_for === r.scf_id).length);

  // -- G. Axis independence and column completeness -------------------------
  check("G1", "every row carries a non-empty hold_reason and hold_way_forward", 0,
    rows.filter((r) => !r.hold_reason || !r.hold_way_forward).length);
  check("G2", "reviewer/owner columns are explicit placeholders, never invented names", 0,
    rows.filter((r) => r.terminology_reviewer !== "UNASSIGNED"
      || r.clinical_reviewer !== "UNASSIGNED" || r.owner !== "UNASSIGNED").length);
  const combinations = new Set(rows.map(
    (r) => `${r.terminology_review_status}|${r.relationship_review_status}`));
  check("G3", "terminology and relationship axes vary independently (> 3 combinations)",
    true, combinations.size > 3);
  check("G4", "every CRG graph anchor resolves to a real catalog identity", true,
    [...anchorSources, ...anchorTargets].every((id) => catalog.has(id)));
  check("G5", "no row is missing any required CSV column", [],
    COLUMNS.filter((c) => rows.some((r) => r[c] === undefined)));

  /* -- H. Independent regulatory axis (38 CFR Part 4, Steps 4A/4B/4D) ---------
   * The citation counts are harvested facts read back out of the catalog; the
   * placeholder checks assert that nothing on this axis claims completed work.
   */
  const citedRows = rows.filter((r) => r.existing_rating_schedule_citations.length > 0);
  const uncitedRows = rows.filter((r) => r.existing_rating_schedule_citations.length === 0);
  const references = rows
    .reduce((n, r) => n + r.existing_rating_schedule_citations.length, 0);
  const catalogVerified = [...catalog.values()]
    .reduce((n, c) => n + (c.ratingSchedule ?? []).filter((e) => e.verified === true).length, 0);
  // Re-derive the citations straight from data/conditions so the queue cannot
  // drift from its own source, including the recorded order.
  const catalogCitations = new Map([...catalog.values()]
    .map((c) => [c.id, ratingScheduleCitations(c)]));
  check("H1", "conditions carrying an existing rating-schedule citation",
    EXPECTED.regulatory.withRatingCitations, citedRows.length);
  check("H2", "conditions carrying an explicit empty array, never null or a missing key",
    EXPECTED.regulatory.withoutRatingCitations, uncitedRows.length);
  check("H3", "the two regulatory groups partition every row",
    EXPECTED.catalogIdentities, citedRows.length + uncitedRows.length);
  check("H4", "total rating references, and how many are marked verified: true",
    { references: EXPECTED.regulatory.ratingReferences,
      verified: EXPECTED.regulatory.ratingReferencesVerified },
    { references, verified: catalogVerified });
  check("H5", "every emitted citation list equals the catalog's, in the recorded order", [],
    rows.filter((r) => JSON.stringify(r.existing_rating_schedule_citations)
      !== JSON.stringify(catalogCitations.get(r.scf_id) ?? [])).map((r) => r.scf_id));
  check("H6", "regulatory_review_required is true on every row",
    EXPECTED.regulatory.reviewRequiredRows,
    rows.filter((r) => r.regulatory_review_required === true).length);
  check("H7", "regulatory_code_status is pending_4b_reconciliation on every row",
    EXPECTED.catalogIdentities,
    rows.filter((r) => r.regulatory_code_status === EXPECTED.regulatory.codeStatus).length);
  check("H8", "unreconciled regulatory fields stay explicit placeholders, never invented values", 0,
    rows.filter((r) => r.regulatory_disposition !== null
      || r.regulatory_source_version !== null || r.regulatory_review_date !== null
      || r.regulatory_reviewer !== EXPECTED.regulatory.reviewer
      || r.regulatory_hold_reason !== EXPECTED.regulatory.holdReason
      || r.regulatory_hold_resolution !== REGULATORY_HOLD_RESOLUTION
      || !Array.isArray(r.va_diagnostic_codes) || r.va_diagnostic_codes.length !== 0
      || !Array.isArray(r.regulatory_rule_ids) || r.regulatory_rule_ids.length !== 0).length);
  // A third axis is only worth having if it is not derivable from the other two.
  const citedByCohort = {};
  for (const name of ["published", "draft", "no_suggestion"]) {
    citedByCohort[name] = rows.filter((r) => r.relationship_cohort === name
      && r.existing_rating_schedule_citations.length > 0).length;
  }
  check("H9", "cited conditions appear inside all three relationship cohorts",
    EXPECTED.regulatory.citedByCohort, citedByCohort);
  const cohortsWithUncited = ["published", "draft", "no_suggestion"]
    .filter((name) => rows.some((r) => r.relationship_cohort === name
      && r.existing_rating_schedule_citations.length === 0)).length;
  const ontologyWithCited = [...new Set(rows.map((r) => r.ontology_audit_status))]
    .filter((status) => rows.some((r) => r.ontology_audit_status === status
      && r.existing_rating_schedule_citations.length > 0)).length;
  check("H10", "citation presence varies inside every cohort and every ontology status",
    { cohorts: 3, ontologyStatuses: 3 },
    { cohorts: cohortsWithUncited, ontologyStatuses: ontologyWithCited });

  return { checks, cohort, ontology, bySystem, noSuggestion, noExact, pointers,
    remaining, combinations: [...combinations].sort(byByte),
    regulatory: {
      cited: citedRows.length, uncited: uncitedRows.length, references,
      verified: catalogVerified, citedByCohort,
      uncitedIds: uncitedRows.map((r) => r.scf_id).sort(byByte),
    } };
}

/* ─── Output writers ───────────────────────────────────────────────────────── */

/** Columns serialized as `; `-joined lists in CSV, so they round-trip back. */
const LIST_COLUMNS = new Set([
  "aliases",
  "ontology_candidate_ids",
  "relationship_edge_targets",
  "existing_rating_schedule_citations",
  "va_diagnostic_codes",
  "regulatory_rule_ids",
]);

function toCsv(rows) {
  const lines = [COLUMNS.map(csvField).join(",")];
  for (const row of rows) {
    lines.push(COLUMNS.map((column) => csvField(
      LIST_COLUMNS.has(column) ? (row[column] ?? []).join("; ") : row[column],
    )).join(","));
  }
  return `${lines.join("\n")}\n`;
}

function toJsonDocument(rows, report, inputs, digests) {
  return {
    formatVersion: 1,
    artifact: "master-condition-queue",
    title: "Phase 1 Step 3 master condition queue — one row per SCF catalog identity",
    plan: { document: "SCF-Lighthouse-Master-Plan.md", phase: 1, step: 3 },
    generatedBy: "node scripts/build-master-condition-queue.mjs",
    baselineCommit: BASELINE_COMMIT,
    clinicalApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    rowCount: rows.length,
    columns: COLUMNS,
    inputs: {
      catalogDir: CATALOG_DIR, catalogFiles: inputs.catalogFiles.length,
      knowledgeBaseDir: KB_DIR, knowledgeBaseFiles: inputs.kbFiles.length,
      knowledgeBaseRecursiveExclusion: "data/knowledge-base/graph/ is excluded (5 CRG anchor nodes)",
      graphDir: GRAPH_DIR, graphAnchorNodes: inputs.graphFiles.length,
      coverageLedger: LEDGER_PATH,
      mondoAudits: `${MONDO_DIR}/app_audits.csv`,
      mondoCandidates: `${MONDO_DIR}/app_candidates.csv`,
    },
    digests,
    summary: {
      relationshipCohort: Object.fromEntries([...report.cohort].sort(byByte)),
      ontologyAuditStatus: Object.fromEntries([...report.ontology].sort(byByte)),
      evidenceStatus: Object.fromEntries(
        [...countBy(rows, "evidence_status")].sort(byByte)),
      terminologyReviewStatus: Object.fromEntries(
        [...countBy(rows, "terminology_review_status")].sort(byByte)),
      relationshipReviewStatus: Object.fromEntries(
        [...countBy(rows, "relationship_review_status")].sort(byByte)),
      holdReason: Object.fromEntries([...countBy(rows, "hold_reason")].sort(byByte)),
      graphAnchorRole: Object.fromEntries([...countBy(rows, "graph_anchor_role")].sort(byByte)),
      terminologyByRelationshipCombinations: report.combinations,
      regulatoryAxis: {
        withRatingCitations: report.regulatory.cited,
        withoutRatingCitations: report.regulatory.uncited,
        ratingReferences: report.regulatory.references,
        ratingReferencesVerified: report.regulatory.verified,
        codeStatus: Object.fromEntries(
          [...countBy(rows, "regulatory_code_status")].sort(byByte)),
        reviewRequired: Object.fromEntries(
          [...countBy(rows, "regulatory_review_required")].sort(byByte)),
        citedByCohort: report.regulatory.citedByCohort,
        // Steps 4A/4B/4D have not run, so nothing on this axis is reconciled.
        reconciled: false,
      },
      totalSuggestionEdges: rows.reduce((n, r) => n + r.relationship_edges, 0),
      quarantinedPointers: report.pointers.map((r) => ({
        scf_id: r.scf_id, canonicalId: r.quarantine_pointer_for })),
    },
    reconciliation: {
      allChecksPassed: report.checks.every((c) => c.pass),
      checkCount: report.checks.length,
      checks: report.checks,
    },
    rows,
  };
}

const show = (value) => (typeof value === "object" ? JSON.stringify(value) : String(value));

function toMarkdown(rows, report, inputs) {
  const { checks, cohort, ontology, bySystem, noSuggestion, noExact, pointers,
    regulatory } = report;
  const publishedNoExact = noExact
    .filter((r) => r.relationship_cohort === "published").map((r) => r.scf_id);
  const crossTab = {};
  for (const c of ["published", "draft", "no_suggestion"]) {
    crossTab[c] = {};
    for (const status of Object.keys(EXPECTED.ontology)) {
      crossTab[c][status] = rows.filter(
        (r) => r.relationship_cohort === c && r.ontology_audit_status === status).length;
    }
  }
  const systemTable = [...bySystem].sort((a, b) => b[1] - a[1] || byByte(a[0], b[0]));
  const out = [];
  const w = (line = "") => out.push(line);

  w("# Master condition queue reconciliation");
  w();
  w("Generated by `node scripts/build-master-condition-queue.mjs`. Every figure below is");
  w("asserted by the generator before any file is written; if a check fails the generator");
  w("throws and writes nothing, so this document cannot describe a queue that does not hold.");
  w();
  w("| Item | Value |");
  w("|---|---|");
  w(`| Baseline commit | \`${BASELINE_COMMIT}\` |`);
  w(`| Queue rows | ${rows.length} |`);
  w(`| Columns per row | ${COLUMNS.length} |`);
  w(`| Checks run | ${checks.length} |`);
  w(`| Checks passed | ${checks.filter((c) => c.pass).length} |`);
  w(`| Checks failed | ${checks.filter((c) => !c.pass).length} |`);
  w("| Clinical approval | NOT_GRANTED |");
  w();
  w("## Inputs");
  w();
  w("| Input | Count |");
  w("|---|---|");
  w(`| \`data/conditions/*.json\` | ${inputs.catalogFiles.length} files, ${rows.length} identities |`);
  w(`| \`data/knowledge-base/*.json\` (non-recursive) | ${inputs.kbFiles.length} files |`);
  w(`| \`data/knowledge-base/graph/*.json\` | ${inputs.graphFiles.length} CRG anchor nodes |`);
  w(`| \`docs/mapping-coverage-ledger.json\` | ${inputs.ledger.withoutSuggestionsIds.length} withoutSuggestionsIds |`);
  w(`| \`${MONDO_DIR}/app_audits.csv\` | ${inputs.audits.size} rows |`);
  w(`| \`${MONDO_DIR}/app_candidates.csv\` | ${inputs.candidateRows.length} rows |`);
  w();
  w("A recursive glob of `data/knowledge-base/` would report 824 files, because `graph/` holds");
  w("5 CRG adjacency nodes that are not condition mappings. The loader is non-recursive, so");
  w("the exclusion is structural rather than a filter that could drift. Check A10 pins it.");
  w();
  w("## Hard assertions");
  w();
  w("| ID | Assertion | Expected | Actual | Result |");
  w("|---|---|---|---|---|");
  for (const c of checks) {
    w(`| ${c.id} | ${c.claim} | \`${show(c.expected)}\` | \`${show(c.actual)}\` | ${c.pass ? "PASS" : "**FAIL**"} |`);
  }
  w();

  w("## Cohort against ontology audit status");
  w();
  w("The two axes are independent. Reading down a column gives the ontology distribution;");
  w("reading across a row gives the relationship cohort.");
  w();
  w("| relationship_cohort | UNIQUE_LEXICAL_CANDIDATE_REVIEW | AMBIGUOUS_LEXICAL_CANDIDATES | NO_EXACT_ONTOLOGY_MATCH | Total |");
  w("|---|---|---|---|---|");
  for (const c of ["published", "draft", "no_suggestion"]) {
    const t = crossTab[c];
    w(`| ${c} | ${t.UNIQUE_LEXICAL_CANDIDATE_REVIEW} | ${t.AMBIGUOUS_LEXICAL_CANDIDATES} | ${t.NO_EXACT_ONTOLOGY_MATCH} | ${cohort.get(c) ?? 0} |`);
  }
  w(`| **Total** | **${ontology.get("UNIQUE_LEXICAL_CANDIDATE_REVIEW") ?? 0}** | **${ontology.get("AMBIGUOUS_LEXICAL_CANDIDATES") ?? 0}** | **${ontology.get("NO_EXACT_ONTOLOGY_MATCH") ?? 0}** | **${rows.length}** |`);
  w();
  w("### The two 324s are different populations");
  w();
  w("The ontology `NO_EXACT_ONTOLOGY_MATCH` cohort has 324 members and the coverage-ledger");
  w("`draftWithSuggestions` cohort also has 324 members at this baseline, but they overlap in");
  w(`only ${crossTab.draft.NO_EXACT_ONTOLOGY_MATCH} identities. Merging them would silently mis-scope both Phase 1 Step 4`);
  w("(terminology crosswalk) and Phase 1 Step 6 (draft relationship review). The queue keeps them");
  w("in separate columns — `ontology_audit_status` / `terminology_review_status` against");
  w("`relationship_cohort` / `relationship_review_status` — so neither is derivable from the other.");
  w();
  w("| Overlap | Count |");
  w("|---|---|");
  w(`| \`draft\` and \`NO_EXACT_ONTOLOGY_MATCH\` | ${crossTab.draft.NO_EXACT_ONTOLOGY_MATCH} |`);
  w(`| \`published\` and \`NO_EXACT_ONTOLOGY_MATCH\` | ${crossTab.published.NO_EXACT_ONTOLOGY_MATCH} |`);
  w(`| \`no_suggestion\` and \`NO_EXACT_ONTOLOGY_MATCH\` | ${crossTab.no_suggestion.NO_EXACT_ONTOLOGY_MATCH} |`);
  w(`| **Total** | **${noExact.length}** |`);
  w();
  w("### Note on the 127 / 69 figures quoted earlier");
  w();
  w("The Phase 1 Steps 1-3 diagnostic reported the draft/NO_EXACT overlap as 127 and the");
  w("published/NO_EXACT overlap as 69. Those figures were measured against the *dirty* Batch-14");
  w("working tree, which carried 256 published and 318 draft conditions. This queue is built from");
  w(`clean \`${BASELINE_COMMIT.slice(0, 8)}\`, which carries 250 published and 324 draft, so the correct`);
  w("values here are **128 and 68**.");
  w();
  w("Exactly one condition accounts for the difference: **`phantom-limb-pain`**, which carries");
  w("`NO_EXACT_ONTOLOGY_MATCH` and is one of the six uncommitted Batch-14 draft-to-published");
  w("promotions preserved on branch `wip/citation-verification-batch-14`. Promoting it moves one");
  w("member from the draft overlap to the published overlap, giving 127 and 69. Both pairs are");
  w("correct for their own revision; neither is wrong. The generator asserts the clean-baseline");
  w("pair so the distinction cannot drift silently.");
  w();
  w(`### The ${publishedNoExact.length} published conditions carrying NO_EXACT_ONTOLOGY_MATCH`);
  w();
  w("Published relationships whose terminology crosswalk is still unresolved — the highest-value");
  w("Step 4 targets, because the clinical relationship is already in production use while no exact");
  w("MONDO concept has been matched.");
  w();
  w("| # | scf_id | preferred_name | body_system | edges |");
  w("|---|---|---|---|---|");
  const byId = new Map(rows.map((r) => [r.scf_id, r]));
  publishedNoExact.forEach((id, index) => {
    const r = byId.get(id);
    w(`| ${index + 1} | \`${id}\` | ${r.preferred_name} | ${r.body_system} | ${r.relationship_edges} |`);
  });
  w();
  w(`## Body-system breakdown of the ${noSuggestion.length} no-suggestion cohort`);
  w();
  w("| body_system | no_suggestion | Plan figure | Result |");
  w("|---|---|---|---|");
  const named = new Set(Object.keys(EXPECTED.noSuggestionBodySystems));
  for (const [system, count] of systemTable) {
    const expected = EXPECTED.noSuggestionBodySystems[system];
    const verdict = expected === undefined ? "" : expected === count ? "confirmed" : "**MISMATCH**";
    w(`| ${system} | ${count} | ${expected ?? "—"} | ${verdict} |`);
  }
  const namedTotal = systemTable.filter(([s]) => named.has(s)).reduce((n, [, c]) => n + c, 0);
  const restCount = systemTable.filter(([s]) => !named.has(s)).length;
  w(`| **Named three systems** | **${namedTotal}** | **117** | ${namedTotal === 117 ? "confirmed" : "**MISMATCH**"} |`);
  w(`| **Remaining ${restCount} systems** | **${report.remaining}** | **128** | ${report.remaining === EXPECTED.noSuggestionRemainingSystems ? "confirmed" : "**MISMATCH**"} |`);
  w(`| **TOTAL** | **${noSuggestion.length}** | **245** | ${noSuggestion.length === EXPECTED.cohort.no_suggestion ? "confirmed" : "**MISMATCH**"} |`);
  w();
  w(`Of the ${noSuggestion.length}, ${pointers.length} are quarantined pointer identities rather than research debt:`);
  w();
  for (const p of pointers) {
    w(`- \`${p.scf_id}\` points to canonical identity \`${p.quarantine_pointer_for}\`. It must never be`);
    w("  authored against; it closes with an explicit scope disposition, not with new edges.");
  }
  w();
  w(`That leaves ${noSuggestion.length - pointers.length} genuine Step 7 research gaps.`);
  w();
  w("## Regulatory axis (38 CFR Part 4): tracked, not reconciled");
  w();
  w("This is a third axis, independent of terminology review and relationship review. It records");
  w("only what the catalog already cites, and states plainly that none of it has been reconciled.");
  w();
  w("| Item | Value |");
  w("|---|---|");
  w(`| Identities with an existing rating-schedule citation | ${regulatory.cited} |`);
  w(`| Identities with no rating-schedule citation | ${regulatory.uncited} |`);
  w(`| Total rating-schedule references | ${regulatory.references} |`);
  w(`| References marked \`verified: true\` | ${regulatory.verified} |`);
  w(`| Rows with \`regulatory_review_required\` true | ${rows.length} |`);
  w(`| Rows at \`pending_4b_reconciliation\` | ${rows.length} |`);
  w("| Clinical approval | NOT_GRANTED |");
  w();
  w("Citation presence is not a stand-in for either other axis. Both groups appear inside every");
  w("relationship cohort, so a published condition can be uncited and a no-suggestion condition");
  w("can be fully cited:");
  w();
  w("| relationship_cohort | with citations | without citations |");
  w("|---|---|---|");
  for (const name of ["published", "draft", "no_suggestion"]) {
    const total = cohort.get(name) ?? 0;
    const withCitations = regulatory.citedByCohort[name];
    w(`| \`${name}\` | ${withCitations} | ${total - withCitations} |`);
  }
  w();
  w("Nothing here is complete. `regulatory_rule_ids` and `va_diagnostic_codes` are empty on every");
  w("row, and `regulatory_disposition`, `regulatory_source_version` and `regulatory_review_date`");
  w("are `null` on every row, because Step 4A has produced no 38 CFR Part 4 inventory, Step 4B has");
  w("run no two-way code reconciliation, and Step 4D has recorded no qualified regulatory reviewer");
  w("sign-off. The hold clears only when all three exist.");
  w();
  w(`### The ${regulatory.uncited} identities with no rating-schedule citation`);
  w();
  w("These need a Part 4 citation authored from scratch rather than verified against one the");
  w("catalog already records, so they are the longest path on this axis:");
  w();
  w("| # | scf_id | relationship_cohort | body_system |");
  w("|---|---|---|---|");
  const uncitedRows = rows.filter((r) => r.existing_rating_schedule_citations.length === 0);
  uncitedRows.forEach((row, index) => {
    w(`| ${index + 1} | \`${row.scf_id}\` | ${row.relationship_cohort} | ${row.body_system} |`);
  });
  w();

  w("## Column dictionary");
  w();
  w("| Column | Axis | Meaning |");
  w("|---|---|---|");
  w("| `scf_id` | identity | Stable catalog identity; never rewritten |");
  w("| `preferred_name` | identity | Catalog `name` |");
  w("| `aliases` | identity | Catalog `aliases`, semicolon-joined in CSV |");
  w("| `body_system` | identity | Catalog `bodySystem`; the Step 7 batching key |");
  w("| `relationship_cohort` | relationship | `published` / `draft` / `no_suggestion`, matching the coverage ledger |");
  w("| `relationship_edges` | relationship | Count of authored outgoing suggestions |");
  w("| `publication_status` | relationship | `PUBLISHED` / `DRAFT` / `NOT_AUTHORED` from the KB `draft` flag |");
  w("| `ontology_audit_status` | terminology | Pinned MONDO v2026-10-06 lexical audit result |");
  w("| `ontology_candidate_count` | terminology | MONDO candidates matched for this identity |");
  w("| `ontology_candidate_ids` | terminology | The matched `MONDO:nnnnnnn` concepts |");
  w("| `terminology_review_status` | terminology | Step 4 crosswalk state; always pending while the release is `UNREVIEWED_ONTOLOGY_MAPPING` |");
  w("| `relationship_review_status` | relationship | Steps 6-8 state; published is not terminal, Step 8 re-checks it |");
  w("| `evidence_status` | evidence | `ALL_REFERENCES_VERIFIED` / `PARTIALLY_VERIFIED` / `NO_REFERENCES_VERIFIED` / `NO_AUTHORED_EVIDENCE` |");
  w("| `evidence_total_refs` | evidence | Authored `sourceReferences` across all suggestions |");
  w("| `evidence_verified_refs` | evidence | Those carrying `verified: true` |");
  w("| `hold_reason` | hold | The single explicit reason this identity is not complete |");
  w("| `hold_way_forward` | hold | The concrete next action, naming the Step that owns it |");
  w("| `terminology_reviewer` | ownership | `UNASSIGNED`; no qualified reviewer is enrolled (issue 683 open) |");
  w("| `clinical_reviewer` | ownership | `UNASSIGNED`; assignment is an owner decision, never fabricated |");
  w("| `owner` | ownership | `UNASSIGNED` |");
  w("| `graph_anchor_role` | graph | `ANCHOR_SOURCE` / `ANCHOR_TARGET` / `ANCHOR_SOURCE_AND_TARGET` / `NOT_ANCHORED` |");
  w("| `quarantine_pointer_for` | identity | Canonical identity when this row is a quarantined pointer |");
  w("| `open_todos` | relationship | Count of unresolved `todo` entries |");
  // Independent axis 3: 38 CFR Part 4 regulatory tracking.
  w("| `existing_rating_schedule_citations` | regulatory | Catalog `ratingSchedule[].citation`, in recorded order; `[]` for the 48 unpopulated identities |");
  w("| `va_diagnostic_codes` | regulatory | `[]` — the diagnostic-code crosswalk is Step 4B output and does not exist yet |");
  w("| `regulatory_rule_ids` | regulatory | `[]` — the 38 CFR Part 4 inventory is Step 4A output and does not exist yet |");
  w("| `regulatory_code_status` | regulatory | `pending_4b_reconciliation` on every row |");
  w("| `regulatory_disposition` | regulatory | `null` — nothing may be dispositioned before sign-off (empty CSV cell) |");
  w("| `regulatory_source_version` | regulatory | `null` — no Part 4 source version is pinned yet (empty CSV cell) |");
  w("| `regulatory_review_date` | regulatory | `null` — nothing has been reviewed yet (empty CSV cell) |");
  w("| `regulatory_review_required` | regulatory | `true` on every row; no identity is exempt |");
  w("| `regulatory_reviewer` | regulatory | `UNASSIGNED` — no qualified regulatory reviewer is enrolled |");
  w("| `regulatory_hold_reason` | regulatory | `PENDING_STEP_4A_4D_38CFR_PART4_RECONCILIATION` |");
  w("| `regulatory_hold_resolution` | regulatory | The concrete work that clears the hold |");
  w();
  w("Reviewer and owner columns — `terminology_reviewer`, `clinical_reviewer`, `owner` and");
  w("`regulatory_reviewer` — are emitted as `UNASSIGNED` rather than populated. Assigning a");
  w("qualified clinical, terminology or regulatory reviewer is an owner decision, and issue 683");
  w("(enrol the first qualified clinical-evidence reviewer) is still open, so any name written");
  w("here today would be fabricated provenance. The same rule holds `regulatory_disposition`,");
  w("`regulatory_source_version` and `regulatory_review_date` at `null` and both id lists empty:");
  w("Steps 4A, 4B and 4D have produced no inventory, no reconciliation and no sign-off, so");
  w("there is nothing truthful to put in those fields yet.");
  w();
  w("### Future Step 4C admissions and versioned release manifests");
  w();
  w("When Phase 1 Step 4C (two-way 38 CFR Part 4 reconciliation) produces approved admissions");
  w("through `scripts/catalog-identity-admission.ts`, those admitted identities will be recorded");
  w("in a **versioned release scope manifest** — never by editing the 819 historical baseline or");
  w("this queue. The historical baseline of 819 identities at `08bb2dcc` remains immutable;");
  w("release inventories and regulatory denominators are computed dynamically from approved");
  w("release identities at report time. Campaign scope manifests are superseded by successor");
  w("versions rather than edited in place. This queue's 34-column structure and 819-row count");
  w("are pinned to the historical baseline and will not change when new admissions are approved.");
  w();
  w("## Regenerating");
  w();
  w("```");
  w("node scripts/build-master-condition-queue.mjs");
  w("```");
  w();
  w("The generator is deterministic: identical inputs produce byte-identical outputs. It reads");
  w("only the six committed inputs listed above, writes only the three `docs/master-condition-queue*`");
  w("artifacts, never touches `data/`, and never connects to a database.");
  w();
  return out.join("\n");
}

/* ─── Entry point ──────────────────────────────────────────────────────────── */

export function buildQueue() {
  const inputs = loadInputs();
  const rows = buildRows(inputs);
  const report = reconcile(rows, inputs);

  const failed = report.checks.filter((c) => !c.pass);
  if (failed.length > 0) {
    // Nothing is written on failure, so a stale queue can never be mistaken for
    // a reconciled one.
    const detail = failed
      .map((c) => `  ${c.id}: ${c.claim}\n     expected ${show(c.expected)}\n     actual   ${show(c.actual)}`)
      .join("\n");
    throw new Error(
      `Master condition queue reconciliation failed ${failed.length} of `
      + `${report.checks.length} checks; no output was written.\n${detail}`,
    );
  }

  const csv = toCsv(rows);
  const json = `${JSON.stringify(toJsonDocument(rows, report, inputs, {
    csvSha256: sha256(csv),
    inputDigests: {
      conditions: sha256(JSON.stringify(inputs.catalogFiles)),
      knowledgeBase: sha256(inputs.kbFiles.join("\n")),
      graph: sha256(inputs.graphFiles.join("\n")),
      ledger: sha256(readFileSync(LEDGER_PATH)),
      appAudits: sha256(readFileSync(join(MONDO_DIR, "app_audits.csv"))),
      appCandidates: sha256(readFileSync(join(MONDO_DIR, "app_candidates.csv"))),
    },
  }), null, 2)}\n`;
  const markdown = toMarkdown(rows, report, inputs);

  return { rows, report, csv, json, markdown, inputs };
}

function main() {
  const { rows, report, csv, json, markdown } = buildQueue();
  writeFileSync(OUT_JSON, json);
  writeFileSync(OUT_CSV, csv);
  writeFileSync(OUT_MD, markdown);
  const cohort = Object.fromEntries([...report.cohort].sort(byByte));
  console.log(
    `wrote ${OUT_JSON}, ${OUT_CSV} and ${OUT_MD}\n`
    + `  ${rows.length} rows, ${COLUMNS.length} columns, `
    + `${report.checks.length}/${report.checks.length} reconciliation checks passed\n`
    + `  cohort ${cohort.published} published / ${cohort.draft} draft / `
    + `${cohort.no_suggestion} no_suggestion, `
    + `${rows.reduce((n, r) => n + r.relationship_edges, 0)} edges`,
  );
}

if (process.argv[1] && process.argv[1].endsWith("build-master-condition-queue.mjs")) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
