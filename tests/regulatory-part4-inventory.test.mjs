import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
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


// Q3/Q5 validator tests are in tests/regulatory-part4-validator.test.ts (run by Vitest via npm test)
// They require TypeScript execution and are not part of the node:test suite.

