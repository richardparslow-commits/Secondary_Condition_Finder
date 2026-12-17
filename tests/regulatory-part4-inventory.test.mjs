import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildPart4Inventory, summarize, buildReconciliation, assembleArtifacts, generateArtifacts } from "../scripts/regulatory/build-part4-inventory.mjs";
import { parsePart4Spans } from "../scripts/regulatory/lib/part4-xml.mjs";
import { parseXmlSections } from "../scripts/lib/ecfr-title38-collect.mjs";
import { loadPinnedPart4Xml, fixturePathForEdition, sourceManifestBlock } from "../scripts/regulatory/lib/part4-source.mjs";
import { PINNED_EDITION_DATE, EXTRACTOR_VERSION } from "../scripts/regulatory/build-part4-inventory.mjs";

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "data", "regulatory", "ecfr-part4-inventory");
const TIGER_PIN_PATH = join(OUT_DIR, "tiger-dev-inventory-pin.json");
const PROV_PATH = join(OUT_DIR, "source-provenance.json");

const tigerPin = JSON.parse(readFileSync(TIGER_PIN_PATH, "utf8"));
/** @type {{localFixture: {gzSha256: string, gzBytes: number}, xmlSha256: string, xmlBytes: number, editionDate: string}} */
const provenance = JSON.parse(readFileSync(PROV_PATH, "utf8"));
/** @type {{editionDate: string, xml: string, xmlBytes: number, xmlSha256: string, fixturePath: string, fixtureSha256: string, gzBytes: number}} */
const loaded = loadPinnedPart4Xml({ repoRoot: ROOT, provenance });
const source = sourceManifestBlock(loaded, provenance);

const build = () => buildPart4Inventory({ xml: loaded.xml, tigerPin, provenance, source });
const result = build();
const summary = summarize(result);
const anomalies = buildReconciliation(result, summary);
const artifacts = assembleArtifacts(result, tigerPin, provenance, summary, anomalies);
/** @type {Array<{code: string, status: string}>} */
const codes = artifacts.diagnosticCodesArtifact.codes;
const serialize = (value) => `${JSON.stringify(value, null, 2)}\n`;

// ===== PRESERVED ORIGINAL 10 TESTS (adapted for offline provisioning) =====

test("buildPart4Inventory produces deterministic output on repeated runs", () => {
  assert.deepEqual(build(), build(), "Re-running the builder over the same pinned inputs must produce identical output");
  assert.deepEqual(summarize(result), summary);
  assert.deepEqual(buildReconciliation(result, summary), anomalies);
});

test("the compressed fixture decompresses to the pinned digest and edition", () => {
  assert.equal(loaded.fixturePath, fixturePathForEdition(PINNED_EDITION_DATE));
  assert.equal(loaded.editionDate, PINNED_EDITION_DATE);
  assert.equal(loaded.xmlBytes, 1_058_489);
  assert.equal(loaded.xmlSha256, "dd3e05f1952d0f4c4fc75c45423b943e048f9a45140dc455ee29ab19b864af57");
  assert.equal(loaded.xmlSha256, provenance.xmlSha256);
  assert.equal(loaded.xmlBytes, provenance.xmlBytes);
  assert.equal(loaded.fixtureSha256, provenance.localFixture.gzSha256);
  assert.equal(loaded.gzBytes, provenance.localFixture.gzBytes);
  assert.deepEqual([...readFileSync(join(ROOT, loaded.fixturePath)).subarray(0, 2)], [0x1f, 0x8b]);
});

test("section checksums match the pinned Tiger DEV inventory", () => {
  assert.equal(anomalies.checksumFindings.filter((f) => f.finding === "CHECKSUM_DIVERGED").length, 0);
  assert.equal(anomalies.checksumFindings.filter((f) => f.finding === "MISSING_FROM_TIGER_PIN").length, 0);
  assert.equal(anomalies.checksumFindings.length, 0);
});

test("summary counts reconcile across sources", () => {
  assert.equal(summary.codes.appendixBIndex, 752);
  assert.equal(summary.codes.tigerDevLexicalDistinct, 142);
  assert.equal(summary.codes.identityUniverse, 761);
  assert.equal(summary.codes.total, 760);
  assert.equal(summary.codes.active + summary.codes.removed + summary.codes.transitional + summary.codes.conflicting, summary.codes.total);
});

test("validator layer 4: removed/superseded/conflicting code detection", () => {
  for (const code of ["9202", "9203", "9204", "9205", "9327"]) {
    const entry = codes.find((e) => e.code === code);
    assert.ok(entry, `Code ${code} must exist`);
    assert.equal(entry.status, "removed", `Code ${code} must be status removed`);
  }
});

test("validator layer 5: provenance and reviewer-decision enforcement", () => {
  for (const entry of codes) {
    assert.ok(entry.sourceLocator, `Code ${entry.code} must have a sourceLocator`);
    assert.ok(entry.sourceChecksum, `Code ${entry.code} must have a sourceChecksum`);
    assert.equal(entry.reviewStatus, "REGULATORY_REVIEW_REQUIRED");
    assert.equal(entry.regulatoryApproval, "NOT_GRANTED");
  }
});

test("Section and rule inventory: 99 sections (97 active + 2 removed), 27 Subpart A, 72 Subpart B, 3 appendices", () => {
  assert.equal(summary.sections.total, 99);
  assert.equal(summary.sections.subparts.A, 27);
  assert.equal(summary.sections.subparts.B, 72);
  assert.equal(summary.sections.active, 97);
  assert.equal(summary.sections.removed, 2);
  assert.equal(summary.sections.appendices, 3);
});

test("parsePart4Spans checksum parity with collector", () => {
  const blocks = parsePart4Spans(loaded.xml);
  const sections = blocks.filter((b) => typeof b.id === "string" && /^4\.\d+[a-z]?$/.test(b.id));
  const collectorMap = parseXmlSections(loaded.xml, 4);
  for (const [id, value] of collectorMap) {
    const mine = sections.find((s) => s.id === id);
    assert.ok(mine, `Collector section ${id} missing from parsePart4Spans`);
    assert.equal(mine.contentSha256, value.contentSha256, `Checksum mismatch for ${id}`);
  }
});

test("Manifest contains correct edition date, source URL, full XML SHA-256, per-section checksums, extractor version", () => {
  const anomalies = buildReconciliation(result, summarize(result));
  const { manifest } = assembleArtifacts(result, tigerPin, provenance, summarize(result), anomalies);
  assert.equal(manifest.edition.date, "2026-12-11");
  assert.ok(manifest.edition.sourceUrls.fullXml.includes("2026-12-11"));
  assert.equal(manifest.source.xmlSha256, "dd3e05f1952d0f4c4fc75c45423b943e048f9a45140dc455ee29ab19b864af57");
  assert.ok(Array.isArray(manifest.sectionChecksums) && manifest.sectionChecksums.length === 99);
  assert.equal(manifest.extractor.version, EXTRACTOR_VERSION);
});

test("Diagnostic-codes artifact schema: every entry has required fields", () => {
  for (const entry of codes) {
    assert.ok(entry.code.match(/^[5-9]\d{3}$/), `Code ${entry.code} must match 4-digit pattern`);
    assert.ok(["standard_4digit"].includes(entry.codeFormat));
    assert.ok(["active", "removed", "transitional", "conflicting"].includes(entry.status));
    assert.ok(entry.carryingSections.length > 0 || entry.sectionCitation.includes("Appendix B"));
    const unresolved = ["UNRESOLVED_NO_CODE_LEVEL_DATED_AUTHORITY", "UNRESOLVED_CONFLICTING_AUTHORITIES"];
    assert.ok(entry.effectiveStartDate !== null || entry.effectiveEndDate !== null || unresolved.includes(entry.effectiveDateVerificationStatus), `Code ${entry.code} has both dates null but status is ${entry.effectiveDateVerificationStatus}`);
    assert.ok(entry.amendmentDateEvidence.length >= 0);
    assert.equal(entry.reviewStatus, "REGULATORY_REVIEW_REQUIRED");
    assert.equal(entry.regulatoryApproval, "NOT_GRANTED");
  }
});

test("Reconciliation anomalies: itemized disposition for Appendix-B-only, table-only, Tiger-only, prose-only codes", () => {
  assert.equal(anomalies.appendixBOnly.length, 29);
  assert.equal(anomalies.operativeNotIndexed.filter((x) => x.status === "active").length, 1);
  assert.equal(anomalies.tigerOnly.length, 1);
  assert.equal(anomalies.tigerOnly[0].code, "6100");
  assert.equal(anomalies.crossReferenceOnly.length, 2);
  for (const entry of anomalies.appendixBOnly) assert.ok(entry.disposition);
  for (const entry of anomalies.tigerOnly) assert.ok(entry.disposition);
  for (const entry of anomalies.operativeNotIndexed) assert.ok(entry.disposition);
});

// ===== NEW NEGATIVE TESTS for REG-001 through REG-006 =====

test("REG-001: canonical identity accounting - no missing candidates or unexplained extras", () => {
  const accounting = anomalies.identityAccounting;
  assert.equal(accounting.missingCandidates, 0);
  assert.equal(accounting.unexplainedExtraIdentities, 0);
  assert.deepEqual(accounting.diagnosticIdentitiesWithoutCodeRecord, []);
  assert.equal(accounting.bucketsPartitionTheIdentitySet, true);
  assert.deepEqual(anomalies.unresolvedIdentities, []);
});

test("REG-001: cross-artifact totals agree exactly", () => {
  assert.equal(artifacts.manifest.counts.codes.total, codes.length);
  assert.equal(artifacts.diagnosticCodesArtifact.counts.total, codes.length);
  assert.equal(anomalies.identityAccounting.diagnosticCodeRecordTotal, codes.length);
  assert.equal(artifacts.manifest.inventoryAccountingCompleteness.canonicalIdentityTotal, anomalies.identityAccounting.canonicalIdentityTotal);
  assert.equal(artifacts.diagnosticCodesArtifact.identityAccounting.canonicalIdentityTotal, anomalies.identityAccounting.canonicalIdentityTotal);
});

test("REG-002: every exclusion record is explicit, unapproved, and reopenable", () => {
  const records = anomalies.exclusionRecords;
  assert.equal(records.length, 45);
  assert.equal(anomalies.exclusionCounts.approved, 0);
  assert.equal(anomalies.exclusionCounts.pending, 45);
  for (const record of records) {
    assert.equal(record.approvalDecision, "PENDING");
    assert.equal(record.reviewer, null);
    assert.equal(record.reviewDate, null);
    assert.ok(record.requiredReReviewConditions.length >= 3);
    assert.ok(record.sourceChecksum.match(/^[0-9a-f]{64}$/));
    assert.ok(record.rationale.length > 40);
  }
  // No active code has an exclusion record
  const activeCodes = new Set(codes.filter((c) => c.status === "active").map((c) => c.code));
  for (const record of records) {
    assert.ok(!activeCodes.has(record.candidateIdentity), `Active code ${record.candidateIdentity} must not have exclusion record`);
  }
});

test("REG-002: exclusion categories match the pinned inventory", () => {
  const byCat = anomalies.exclusionCounts.byCategory;
  assert.deepEqual(byCat, {
    removed_index_row: 12,
    transitional_no_operative_row: 13,
    duplicate_index_title: 9,
    dangling_cross_reference: 2,
    conflicting_authorities: 3,
    removed_schedule_entry: 5,
    non_code_numbering_artifact: 1,
  });
});

test("REG-003: effective-date model - no invented dates, all fields present", () => {
  const requiredFields = [
    "sourceEditionDate", "amendmentPublicationDate", "effectiveStartDate",
    "effectiveEndDate", "applicabilityDate", "effectiveDateAuthority",
    "effectiveDateVerificationStatus", "effectiveDateReviewRequired",
    "amendmentDateEvidence",
  ];
  for (const entry of codes) {
    assert.equal("effectiveDate" in entry, false, `Code ${entry.code} must not carry retired effectiveDate`);
    for (const field of requiredFields) {
      assert.ok(field in entry, `Code ${entry.code} missing ${field}`);
    }
    assert.equal(entry.sourceEditionDate, "2026-12-11");
    assert.equal(entry.applicabilityDate, null);
    assert.equal(entry.amendmentPublicationDate, null, "Appendix A event dates are not publication dates");
  }
  // Conflicting codes have no effective dates
  for (const entry of codes.filter((c) => c.status === "conflicting")) {
    assert.equal(entry.effectiveStartDate, null);
    assert.equal(entry.effectiveEndDate, null);
    assert.equal(entry.effectiveDateVerificationStatus, "UNRESOLVED_CONFLICTING_AUTHORITIES");
  }
  // Codes with evidenced dates must name authority
  for (const entry of codes.filter((c) => c.effectiveStartDate !== null || c.effectiveEndDate !== null)) {
    assert.equal(entry.effectiveDateVerificationStatus, "EVIDENCED_FROM_PINNED_APPENDIX_A");
    assert.ok(entry.effectiveDateAuthority);
  }
});

test("REG-003: effective-date verification statuses are only the three declared values", () => {
  const validStatuses = [
    "EVIDENCED_FROM_PINNED_APPENDIX_A",
    "UNRESOLVED_NO_CODE_LEVEL_DATED_AUTHORITY",
    "UNRESOLVED_CONFLICTING_AUTHORITIES",
  ];
  for (const entry of codes) {
    assert.ok(validStatuses.includes(entry.effectiveDateVerificationStatus));
  }
});

test("REG-006: fail-closed source provisioning - all failure modes refuse to build", () => {
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: ROOT, provenance, editionDate: "2027-01-01" }), /unexpected edition/);
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: ROOT, provenance: { ...provenance, xmlSha256: "0".repeat(64) } }), /source digest mismatch/);
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: ROOT, provenance: { ...provenance, xmlBytes: 12 } }), /source length mismatch/);
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: ROOT, provenance: { ...provenance, localFixture: { ...provenance.localFixture, gzSha256: "f".repeat(64) } } }), /fixture digest mismatch/);
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: ROOT, provenance: { ...provenance, editionDate: "2020-01-01", localFixture: { ...provenance.localFixture, path: "" } } }), /missing source fixture/);
  assert.throws(() => buildPart4Inventory({ xml: loaded.xml, tigerPin: { ...tigerPin, editionDate: "2020-01-01" }, provenance }), /not 2026-12-11/);
  assert.throws(() => buildPart4Inventory({ xml: "<DIV5/>", tigerPin, provenance }), /missing or truncated/);
});

test("REG-006: builder never reaches network", () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = () => { throw new Error("test guard: network call attempted"); };
  try {
    const offline = loadPinnedPart4Xml({ repoRoot: ROOT, provenance });
    const offlineResult = buildPart4Inventory({ xml: offline.xml, tigerPin, provenance, source: sourceManifestBlock(offline, provenance) });
    assert.equal(offlineResult.codes.length, 760);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("REG-006: committed artifacts are byte-identical to regeneration", () => {
  const regenerated = generateArtifacts({ xml: loaded.xml, tigerPin, provenance, source });
  const pairs = [
    ["manifest.json", regenerated.manifest],
    ["diagnostic-codes.json", regenerated.diagnosticCodesArtifact],
    ["section-and-rule-inventory.json", regenerated.sectionArtifact],
    ["reconciliation-anomalies.json", regenerated.anomalies],
  ];
  for (const [name, value] of pairs) {
    const expectedStr = serialize(value);
    assert.equal(readFileSync(join(OUT_DIR, name), "utf8"), expectedStr, `${name} is not what the builder produces`);
  }
});


// ===== Q3 FIVE-LAYER VALIDATOR (SCF-P1-REG-004) =====
// Imported from src/lib/regulatory with zero third-party dependencies, so this
// suite also runs in a clean checkout that has no node_modules (SCF-P1-REG-006).
const {
  PINNED_PART4_EDITION_DATE,
  Q3_REASON_CODES,
  aggregateOutcome,
  buildPinnedInventory,
  classifyCodeFormat,
  spanNumbers,
  validateDiagnosticCode,
  validateLayer1,
  validateLayer2,
  validateLayer3,
  validateLayer4,
  validateLayer5,
} = await import("../src/lib/regulatory/diagnostic-code-validator.ts");

const inventory = buildPinnedInventory(codes);
assert.equal(inventory.byCode.size, 760);
assert.equal(inventory.editionDate, PINNED_PART4_EDITION_DATE);
const analogousEligibleCode = codes.find((entry) => entry.analogousEligible === true).code;

test("Q3 Layer 1: malformed tokens, sentinels and out-of-range numbers are rejected", () => {
  for (const code of ["N/A", "NA", "UNKNOWN", "NONE", "NULL", "TBD", "9999"]) {
    const result = validateDiagnosticCode({ code }, inventory);
    assert.equal(result.overall, "INVALID", `${code} must be INVALID at Layer 1`);
    assert.equal(result.layers.length, 1, "Layer 1 rejection stops the run");
    assert.ok(result.layers[0].reasonCodes.includes(Q3_REASON_CODES.LAYER1_NON_CODE_SENTINEL), `${code} must be a non-code sentinel`);
  }
  for (const code of ["", "ABCD", "code 5000", "DC-5000", "§ 5000"]) {
    const result = validateDiagnosticCode({ code }, inventory);
    assert.equal(result.overall, "INVALID", `${JSON.stringify(code)} must be INVALID`);
    assert.ok(result.layers[0].reasonCodes.includes(Q3_REASON_CODES.LAYER1_MALFORMED), `${JSON.stringify(code)} must be malformed`);
  }
  for (const code of ["123", "500", "4999", "12345", "05000", "10000"]) {
    const result = validateDiagnosticCode({ code }, inventory);
    assert.equal(result.overall, "INVALID", `${code} must be INVALID`);
    assert.ok(result.layers[0].reasonCodes.includes(Q3_REASON_CODES.LAYER1_OUT_OF_RANGE), `${code} must be outside 5000-9999`);
  }
  // 9999 is the numbering artifact the inventory itself publishes as a non-code identity.
  assert.equal(classifyCodeFormat("9999").kind, "sentinel");
  assert.ok(anomalies.exclusionRecords.some((record) => record.candidateIdentity === "9999"));
});

test("Q3 Layer 1: standard, hyphenated and analogous forms are accepted as syntax only", () => {
  assert.equal(classifyCodeFormat("5000").kind, "standard_4digit");
  assert.equal(classifyCodeFormat("5001-5250").kind, "hyphenated_expression");
  assert.equal(classifyCodeFormat("5013-5024").kind, "hyphenated_expression");
  assert.equal(classifyCodeFormat("DC 7800").kind, "analogous_reference");
  assert.equal(classifyCodeFormat("7800 analog").kind, "analogous_reference");
  assert.deepEqual(classifyCodeFormat("5013-5024").segments, ["5013", "5024"]);
  assert.equal(spanNumbers(["5013", "5024"]).length, 12);
  assert.equal(spanNumbers(["5024", "5013"]).length, 0, "a reversed span is not a range");
  for (const code of ["5000", "5001-5250", "5013-5024", "DC 7800", "7800 analog"]) {
    assert.equal(validateLayer1({ code }).outcome, "VALID", `${code} must pass the format layer`);
  }
});

test("Q3 Layer 2: membership is decided by the pinned edition, not by the token shape", () => {
  const missing = validateDiagnosticCode({ code: "5999" }, inventory);
  assert.equal(missing.overall, "INVALID");
  assert.ok(missing.layers[1].reasonCodes.includes(Q3_REASON_CODES.LAYER2_NOT_IN_INVENTORY));

  const unlistedExpression = validateDiagnosticCode({ code: "5990-5999" }, inventory);
  assert.equal(unlistedExpression.overall, "INVALID");
  assert.ok(unlistedExpression.layers[1].reasonCodes.includes(Q3_REASON_CODES.LAYER2_HYPHENATED_UNLISTED));

  const composite = validateLayer2({ code: "5001-5250" }, inventory);
  assert.equal(composite.outcome, "VALID");
  assert.deepEqual(inventory.hyphenated.get("5001-5250").listedCodes, ["5001", "5250"]);
  assert.equal(inventory.hyphenated.get("5001-5250").listedAsComposite, true);

  const range = validateLayer2({ code: "5013-5024" }, inventory);
  assert.equal(range.outcome, "VALID");
  assert.equal(inventory.hyphenated.get("5013-5024").listedAsRange, true);
  assert.equal(inventory.hyphenated.get("5013-5024").listedCodes.length, 12);
  assert.deepEqual(inventory.hyphenated.get("5013-5024").spanGaps, []);

  // A real span gap: the edition lists 6061-6091 without rating every number inside it.
  const gapped = inventory.hyphenated.get("6061-6091");
  assert.ok(gapped, "6061-6091 must be listed in the pinned edition");
  assert.ok(gapped.spanGaps.length > 0, "the span gap must be recorded, never silently expanded");
  assert.ok(gapped.spanGaps.every((value) => !inventory.byCode.has(value)));

  const analogousNotEligible = validateLayer2({ code: "DC 5000" }, inventory);
  assert.equal(analogousNotEligible.outcome, "REVIEW_REQUIRED");
  assert.ok(analogousNotEligible.reasonCodes.includes(Q3_REASON_CODES.LAYER2_ANALOGOUS_NOT_VERIFIED));

  const analogousEligible = validateLayer2({ code: `DC ${analogousEligibleCode}` }, inventory);
  assert.equal(analogousEligible.outcome, "VALID");

  // A hyphenated expression whose members the edition does not list is refused.
  const badComposite = validateLayer2({ code: "5001-9998" }, inventory);
  assert.equal(badComposite.outcome, "INVALID");
  assert.ok(badComposite.reasonCodes.includes(Q3_REASON_CODES.LAYER2_HYPHENATED_UNLISTED));
});

test("Q3 Layer 3: effective-date windows, unverified dates and conflicting authorities", () => {
  // Removed codes carry an Appendix A removal date, so the pinned edition date is outside the window.
  for (const code of ["9202", "9203", "9204", "9205", "9327"]) {
    const result = validateLayer3({ code }, inventory);
    assert.equal(result.outcome, "INVALID", `${code} must be outside its effective window at the pinned edition date`);
    assert.ok(result.reasonCodes.includes(Q3_REASON_CODES.LAYER3_OUTSIDE_EFFECTIVE_WINDOW));
    const record = inventory.byCode.get(code);
    const inside = validateLayer3({ code, asOfDate: "2010-01-01" }, inventory);
    assert.equal(inside.outcome, "VALID", `${code} must be applicable inside [${record.effectiveStartDate}, ${record.effectiveEndDate}]`);
  }
  // Unverified effective dates are reported, never invented.
  const unresolved = validateDiagnosticCode({ code: "5000" }, inventory);
  assert.equal(unresolved.layers[2].outcome, "INSUFFICIENT_INFORMATION");
  assert.ok(unresolved.layers[2].reasonCodes.includes(Q3_REASON_CODES.LAYER3_EFFECTIVE_DATES_UNVERIFIED));
  assert.notEqual(unresolved.overall, "VALID");
  // Conflicting authorities block automatic applicability.
  const conflicting = validateLayer3({ code: "9208" }, inventory);
  assert.equal(conflicting.outcome, "REVIEW_REQUIRED");
  assert.ok(conflicting.reasonCodes.includes(Q3_REASON_CODES.LAYER3_CONFLICTING_AUTHORITIES));
  // A malformed as-of date cannot be silently treated as "no constraint".
  assert.equal(validateLayer3({ code: "5000", asOfDate: "not-a-date" }, inventory).outcome, "INSUFFICIENT_INFORMATION");
  // The default as-of date is the pinned edition, so the validator reads no clock.
  const defaulted = validateLayer3({ code: "9202" }, inventory);
  assert.deepEqual(defaulted, validateLayer3({ code: "9202", asOfDate: PINNED_PART4_EDITION_DATE }, inventory));
  assert.ok(defaulted.detail.includes(PINNED_PART4_EDITION_DATE));
});

test("Q3 Layer 4: removed, superseded, transitional and conflicting statuses", () => {
  for (const code of ["9202", "9203", "9204", "9205", "9327"]) {
    const result = validateDiagnosticCode({ code, asOfDate: "2010-01-01" }, inventory);
    assert.equal(result.overall, "INVALID", `${code} is removed and must never map, even on a date inside its window`);
    assert.ok(result.layers[3].reasonCodes.includes(Q3_REASON_CODES.LAYER4_REMOVED));
  }
  const conflicting = validateDiagnosticCode({ code: "9208" }, inventory);
  assert.equal(conflicting.overall, "INVALID");
  assert.ok(conflicting.layers[3].reasonCodes.includes(Q3_REASON_CODES.LAYER4_CONFLICTING));
  const transitional = validateDiagnosticCode({ code: "6100" }, inventory);
  assert.equal(transitional.layers[3].outcome, "REVIEW_REQUIRED");
  assert.ok(transitional.layers[3].reasonCodes.includes(Q3_REASON_CODES.LAYER4_TRANSITIONAL));
  for (const entry of codes.filter((candidate) => candidate.status === "transitional")) {
    assert.equal(validateLayer4({ code: entry.code }, inventory).outcome, "REVIEW_REQUIRED", `${entry.code} is transitional`);
  }
  assert.equal(validateLayer4({ code: "5000" }, inventory).outcome, "VALID");
  // A superseded status is enforced as INVALID, not carried as a soft flag.
  const supersededInventory = buildPinnedInventory([{ ...inventory.byCode.get("5000"), conflictReasons: ["superseded-by-5205"] }]);
  const superseded = validateLayer4({ code: "5000" }, supersededInventory);
  assert.equal(superseded.outcome, "INVALID");
  assert.ok(superseded.reasonCodes.includes(Q3_REASON_CODES.LAYER4_SUPERSEDED));
});

test("Q3 Layer 5: provenance is mandatory and nothing is VALID without a qualified reviewer", () => {
  const unapproved = validateDiagnosticCode({ code: "5000" }, inventory);
  assert.notEqual(unapproved.overall, "VALID", "an unapproved candidate can never be a VALID mapping");
  assert.equal(unapproved.approved, false);
  assert.ok(unapproved.layers[4].reasonCodes.includes(Q3_REASON_CODES.LAYER5_NO_QUALIFIED_REVIEWER_APPROVAL));

  // An approval must be attributable: no reviewer name or no ISO date is not approval.
  const unnamed = validateLayer5({ code: "5000", reviewerApproval: { reviewer: "", reviewDate: "2026-12-11", decision: "APPROVED" } }, inventory);
  assert.equal(unnamed.outcome, "REVIEW_REQUIRED");
  assert.ok(unnamed.reasonCodes.includes(Q3_REASON_CODES.LAYER5_APPROVAL_RECORD_INCOMPLETE));
  const undated = validateLayer5({ code: "5000", reviewerApproval: { reviewer: "Qualified Reviewer", reviewDate: "whenever", decision: "APPROVED" } }, inventory);
  assert.equal(undated.outcome, "REVIEW_REQUIRED");
  assert.ok(undated.reasonCodes.includes(Q3_REASON_CODES.LAYER5_APPROVAL_RECORD_INCOMPLETE));

  // Approval cannot substitute for an unverified effective date.
  const approved = validateDiagnosticCode({ code: "5000", reviewerApproval: { reviewer: "Qualified Reviewer", reviewDate: "2026-12-11", decision: "APPROVED" } }, inventory);
  assert.notEqual(approved.overall, "VALID", "approval does not manufacture an evidenced effective date");
  assert.equal(approved.layers[2].outcome, "INSUFFICIENT_INFORMATION");
  assert.equal(approved.layers[4].outcome, "REVIEW_REQUIRED");
  const active = codes.find((entry) => entry.status === "active" && validateLayer3({ code: entry.code }, inventory).outcome === "VALID");
  assert.ok(active);
  const forged = buildPinnedInventory([{ ...active, regulatoryApproval: "APPROVED", reviewStatus: "APPROVED" }]);
  const asserted = validateDiagnosticCode({ code: active.code, reviewerApproval: { reviewer: "Invented", reviewDate: "2026-12-11", decision: "APPROVED" } }, forged);
  assert.equal(asserted.overall, "REVIEW_REQUIRED");
  assert.equal(asserted.approved, false);
  assert.equal(validateLayer3({code: active.code, asOfDate: "2026-02-30"}, inventory).outcome, "INSUFFICIENT_INFORMATION");

  // Missing provenance is fatal.
  const noChecksum = buildPinnedInventory([{ ...inventory.byCode.get("5000"), sourceChecksum: "not-a-digest" }]);
  const missing = validateLayer5({ code: "5000" }, noChecksum);
  assert.equal(missing.outcome, "INVALID");
  assert.ok(missing.reasonCodes.includes(Q3_REASON_CODES.LAYER5_NO_PROVENANCE));

  // A candidate that resolves to no record at all has no provenance to review.
  const orphan = validateLayer5({ code: "5999" }, inventory);
  assert.equal(orphan.outcome, "INVALID");
  assert.ok(orphan.reasonCodes.includes(Q3_REASON_CODES.LAYER5_NO_PROVENANCE));
});

test("Q3 whole inventory: 760 candidates, zero VALID, zero approved mappings", () => {
  const tally = { VALID: 0, INVALID: 0, REVIEW_REQUIRED: 0, INSUFFICIENT_INFORMATION: 0 };
  for (const entry of codes) {
    const result = validateDiagnosticCode({ code: entry.code }, inventory);
    assert.equal(result.approved, false, `code ${entry.code} cannot be approved without a qualified reviewer`);
    tally[result.overall] += 1;
  }
  assert.equal(tally.VALID, 0, "no Step 4A candidate may be a VALID approved mapping before regulatory review");
  assert.equal(tally.INVALID, 30, "18 removed + 12 conflicting codes are INVALID");
  assert.equal(tally.REVIEW_REQUIRED, 154, "the 154 active codes with evidenced effective dates wait only on reviewer approval");
  assert.equal(tally.INSUFFICIENT_INFORMATION, 576, "576 codes have no code-level dated authority in the pinned edition");
  assert.equal(tally.INVALID + tally.REVIEW_REQUIRED + tally.INSUFFICIENT_INFORMATION, codes.length);
  for (const entry of codes.filter((candidate) => candidate.status === "transitional")) {
    assert.ok(validateDiagnosticCode({ code: entry.code }, inventory).layers.some((layer) => layer.reasonCodes.includes(Q3_REASON_CODES.LAYER4_TRANSITIONAL)), `${entry.code} must be flagged transitional`);
  }
  assert.equal(aggregateOutcome(validateDiagnosticCode({ code: "5000" }, inventory).layers), "INSUFFICIENT_INFORMATION");
});

// ===== Q5 FIVE-METRIC ENGINE (SCF-P1-REG-005) =====
const {
  CFR_REFERENCE_PATTERN,
  HISTORICAL_RECOMPUTED_RAW_COUNT,
  HISTORICAL_TIGER_DEV_KB_REFERENCE_COUNT,
  REFERENCE_METRICS_VERSION,
  assertCoverageIsolation,
  buildPopulations,
  computeFiveMetrics,
  computeVerifiedRegulatoryReferences,
  identityKey,
} = await import("../src/lib/regulatory/reference-metrics.ts");

const q5 = computeFiveMetrics("3.310", join(ROOT, "data", "knowledge-base"));

test("Q5 populations are named and bounded: 819 primary, 5 graph, 824 recursive", () => {
  assert.equal(q5.populations.primaryCatalog.fileCount, 819);
  assert.equal(q5.populations.graph.fileCount, 5);
  assert.equal(q5.populations.recursive.fileCount, 824);
  assert.equal(q5.populations.primaryCatalog.fileCount + q5.populations.graph.fileCount, q5.populations.recursive.fileCount);
  assert.ok(q5.populations.primaryCatalog.boundary.includes("non-recursive"));
  assert.ok(q5.populations.graph.boundary.includes("never merged"));
  const populations = buildPopulations(join(ROOT, "data", "knowledge-base"));
  assert.equal(populations.recursive.fileCount, 824);
});

test("Q5 Metric 1: raw occurrences reproduce both recorded figures under named semantics", () => {
  // canonical-json is exactly what inventoryReferences() does: JSON.parse then JSON.stringify.
  assert.equal(q5.rawOccurrences.canonicalJson.recursive, 312);
  assert.equal(q5.rawOccurrences.canonicalJson.primaryCatalog, 311);
  assert.equal(q5.rawOccurrences.canonicalJson.graph, 1);
  assert.equal(q5.rawOccurrences.authoritativeCount, HISTORICAL_TIGER_DEV_KB_REFERENCE_COUNT);
  // raw-file-text is the 311 recomputation.
  assert.equal(q5.rawOccurrences.rawFileText.recursive, HISTORICAL_RECOMPUTED_RAW_COUNT);
  assert.equal(q5.rawOccurrences.rawFileText.primaryCatalog, 310);
  assert.equal(q5.rawOccurrences.rawFileText.graph, 1);
  assert.equal(q5.rawOccurrences.canonicalJson.recursive - q5.rawOccurrences.rawFileText.recursive, 1);
  assert.equal(CFR_REFERENCE_PATTERN.test("bare 3.310 without prefix"), false, "a bare section number never counts");
  assert.equal(REFERENCE_METRICS_VERSION.length > 0, true);
});

test("Q5 Metric 2: distinct SCF condition identities are 214 over the 819 primary records", () => {
  assert.equal(q5.distinctIdentities.count, 214);
  assert.equal(q5.distinctIdentities.identities.length, 214);
  assert.equal(new Set(q5.distinctIdentities.identities).size, 214, "identity keys must be deduplicated");
  assert.equal(q5.distinctIdentities.recursiveCount, 214);
  assert.equal(q5.distinctIdentities.graphNewIdentities, 0);
  assert.ok(q5.distinctIdentities.count <= q5.populations.primaryCatalog.fileCount);
  assert.ok(q5.distinctIdentities.identities.includes("rheumatoid-arthritis"));
  // A record with no id or nodeId cannot contribute an identity through a path key.
  assert.throws(() => identityKey("data/knowledge-base/anon.json", { name: "no identity" }), /no top-level id or nodeId/);
});

test("Q5 Metric 3: structured citations are 6 entries over 4 identities, never prose", () => {
  assert.equal(q5.structuredCitations.count, 6);
  assert.deepEqual(q5.structuredCitations.byField, {
    sourceReferences_citation: 5,
    sourceReferences_sourceLocator: 1,
    ratingSchedule_citation: 0,
  });
  assert.deepEqual(q5.structuredCitations.identities, ["abdominal-hernia", "ocd", "rheumatoid-arthritis", "stomach-cancer"]);
  assert.equal(q5.structuredCitations.occurrences, 6);
  assert.equal(q5.rawOccurrences.structuredBearingOccurrences, 6);
  assert.equal(q5.rawOccurrences.proseOccurrences, 305);
  assert.equal(q5.rawOccurrences.proseOccurrences + q5.rawOccurrences.structuredBearingOccurrences, q5.rawOccurrences.canonicalJson.primaryCatalog);
  assert.ok(q5.structuredCitations.identities.length <= q5.distinctIdentities.count);
});

test("Q5 Metric 4: graph references stay outside the 819 primary records", () => {
  assert.equal(q5.graphReferences.count, 1);
  assert.equal(q5.graphReferences.files.length, 1);
  assert.ok(q5.graphReferences.files[0].endsWith("graph/liver-cancer.json"));
  assert.equal(q5.graphReferences.structuredEdgeReferences, 0, "no CRG edge carries a structured reference to 3.310");
  assert.equal(q5.graphReferences.separatedFromPrimaryRecords, true);
  assert.equal(q5.graphReferences.primaryRecordCount, 819);
  assert.equal(q5.rawOccurrences.canonicalJson.recursive - q5.rawOccurrences.canonicalJson.primaryCatalog, q5.graphReferences.count);
});

test("Q5 Metric 5: verified regulatory references remain 0 while citation verification is reported apart", () => {
  assert.equal(q5.verifiedRegulatoryReferences.count, 0);
  assert.deepEqual(q5.verifiedRegulatoryReferences.identities, []);
  // 6 structured citations carry citation verification; that is not regulatory approval.
  assert.equal(q5.verifiedRegulatoryReferences.citationVerifiedOnly, 6);
  assert.ok(q5.verifiedRegulatoryReferences.requires.some((rule) => rule.includes("APPROVED")));
  assert.ok(q5.verifiedRegulatoryReferences.note.includes("not regulatory approval"));
  assert.equal(artifacts.diagnosticCodesArtifact.codes.every((entry) => entry.regulatoryApproval === "NOT_GRANTED"), true);
});

test("Q5 reconciliation: the 312 vs 311 delta is attributed to one file and one escape", () => {
  const reconciliation = q5.reconciliation;
  assert.equal(reconciliation.historicalTigerDevCount, 312);
  assert.equal(reconciliation.recomputedCanonicalJsonRecursive, 312);
  assert.equal(reconciliation.recomputedRawFileTextRecursive, 311);
  assert.equal(reconciliation.canonicalNonRecursive, 311);
  assert.equal(reconciliation.rawNonRecursive, 310);
  assert.equal(reconciliation.deltaBetweenHistoricalAndRaw, 1);
  assert.equal(reconciliation.graphOccurrenceContribution, 1);
  assert.equal(reconciliation.graphIdentityContribution, 0);
  assert.equal(reconciliation.recursiveCarryingFiles, 215);
  assert.equal(reconciliation.nonRecursiveCarryingFiles, 214);
  assert.equal(reconciliation.deltaEvidence.length, 1);
  const [delta] = reconciliation.deltaEvidence;
  assert.ok(delta.path.endsWith("data/knowledge-base/bipolar-disorder.json"), `unexpected delta file ${delta.path}`);
  assert.equal(delta.occurrenceCount, 1);
  assert.equal(delta.canonicalJsonSnippet, "38 CFR § 3.310");
  assert.ok(delta.rawFileTextSnippet.includes("\\u00a7"), "the raw bytes store the section sign as a JSON escape");
  assert.ok(reconciliation.proof.includes("312") && reconciliation.proof.includes("311"));
  assert.ok(reconciliation.deduplicationRules.length >= 4);
  assert.ok(reconciliation.recursiveBoundary.includes("824"));
  // The same numbers hold when the engine re-reads the tree, so the proof is reproducible.
  const again = computeFiveMetrics("3.310", join(ROOT, "data", "knowledge-base"));
  assert.deepEqual(again.reconciliation, reconciliation);
});

test("Q5 coverage isolation: prose and graph volume cannot inflate identity or verified coverage", () => {
  assert.equal(q5.coverageInvariants.every((invariant) => invariant.holds), true);
  assertCoverageIsolation(q5);

  // If a graph node ever introduced a new identity, the gate must fail.
  const inflated = structuredClone(q5);
  inflated.distinctIdentities.graphNewIdentities = 3;
  inflated.distinctIdentities.recursiveCount = 217;
  assert.throws(() => assertCoverageIsolation(inflated), /graph-adds-no-identities/);

  // If a citation-verification flag were read as regulatory approval, the gate must fail.
  const verified = structuredClone(q5);
  verified.verifiedRegulatoryReferences.count = 6;
  assert.throws(() => assertCoverageIsolation(verified), /verified-regulatory-coverage-is-zero/);

  // If occurrence volume were reported as coverage, the gate must fail.
  const asCoverage = structuredClone(q5);
  asCoverage.rawOccurrences.authoritativeCount = 214;
  assert.throws(() => assertCoverageIsolation(asCoverage), /occurrences-are-not-coverage/);

  // Structured citations can never cover more identities than the citation itself.
  const overClaimed = structuredClone(q5);
  overClaimed.structuredCitations.identities = new Array(215).fill(0).map((_, index) => `identity-${index}`);
  assert.throws(() => assertCoverageIsolation(overClaimed), /structured-identities-bounded-by-distinct-identities/);

  // Identity coverage can never exceed the primary-record denominator.
  const beyondPrimary = structuredClone(q5);
  beyondPrimary.graphReferences.primaryRecordCount = 200;
  assert.throws(() => assertCoverageIsolation(beyondPrimary), /identity-coverage-bounded-by-primary-records/);

  // A hand-edited report cannot pass by carrying its own all-pass invariant list.
  const doctored = structuredClone(q5);
  doctored.distinctIdentities.graphNewIdentities = 9;
  doctored.coverageInvariants = doctored.coverageInvariants.map((invariant) => ({ ...invariant, holds: true }));
  assert.throws(() => assertCoverageIsolation(doctored), /graph-adds-no-identities/);
});






test("Q5 rejects self-asserted regulatory approval even with a valid-looking hash", () => {
  const dir = mkdtempSync(join(tmpdir(), "scf-reg-approval-"));
  try {
    const file = join(dir, "example.json");
    writeFileSync(file, JSON.stringify({sourceReferences: [{citation: "38 CFR 3.310", regulatoryVerification: {decision: "APPROVED", reviewer: "Invented Reviewer", reviewDate: "2026-12-11", authoritySha256: "a".repeat(64)}}]}));
    assert.throws(() => computeVerifiedRegulatoryReferences([file], "3.310", q5.structuredCitations), /Untrusted regulatory approval/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});
