import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildPart4Inventory, summarize, buildReconciliation, assembleArtifacts } from "../scripts/regulatory/build-part4-inventory.mjs";
import { parsePart4Spans } from "../scripts/regulatory/lib/part4-xml.mjs";
import { parseXmlSections } from "../scripts/lib/ecfr-title38-collect.mjs";

const ROOT = process.cwd();
const XML_PATH = join(ROOT, "tmp", "ecfr-cache", "part4-2026-12-11.xml");
const TIGER_PIN_PATH = join(ROOT, "data", "regulatory", "ecfr-part4-inventory", "tiger-dev-inventory-pin.json");
const PROV_PATH = join(ROOT, "data", "regulatory", "ecfr-part4-inventory", "source-provenance.json");
const OUT_DIR = join(ROOT, "data", "regulatory", "ecfr-part4-inventory");

const xml = readFileSync(XML_PATH, "utf8");
const tigerPin = JSON.parse(readFileSync(TIGER_PIN_PATH, "utf8"));
const provenance = JSON.parse(readFileSync(PROV_PATH, "utf8"));
test("buildPart4Inventory produces deterministic output on repeated runs", () => {
  const result1 = buildPart4Inventory({ xml, tigerPin, provenance });
  const result2 = buildPart4Inventory({ xml, tigerPin, provenance });
  assert.deepEqual(result1, result2, "Re-running builder over same inputs must be byte-identical");
});

test("buildPart4Inventory checksums match the pinned Tiger DEV inventory", () => {
  const result = buildPart4Inventory({ xml, tigerPin, provenance });
  assert.equal(result.checksumFindings.filter((f) => f.finding === "CHECKSUM_DIVERGED").length, 0,
    "All 97 active section checksums must match the pinned Tiger DEV inventory");
  assert.equal(result.checksumFindings.filter((f) => f.finding === "MISSING_FROM_TIGER_PIN").length, 0,
    "No edition section should be missing from the pinned pin");
});

test("summary counts reconcile across sources", () => {
  const result = buildPart4Inventory({ xml, tigerPin, provenance });
  const summary = summarize(result);
  assert.equal(summary.codes.appendixBIndex, 752);
  assert.equal(summary.codes.tigerDevLexicalDistinct, 142);
  assert.equal(summary.codes.reconciledCandidates, 759);
});

test("validator layer 4: removed/superseded/conflicting code detection", () => {
  const result = buildPart4Inventory({ xml, tigerPin, provenance });
  for (const code of ["9202", "9203", "9204", "9205", "9327"]) {
    const entry = result.codes.find((e) => e.code === code);
    assert.ok(entry, `Code ${code} must exist`);
    assert.equal(entry.status, "removed", `Code ${code} must be status removed`);
  }
});

test("validator layer 5: provenance and reviewer-decision enforcement", () => {
  const result = buildPart4Inventory({ xml, tigerPin, provenance });
  for (const entry of result.codes) {
    assert.ok(entry.sourceLocator, `Code ${entry.code} must have a sourceLocator`);
    assert.ok(entry.sourceChecksum, `Code ${entry.code} must have a sourceChecksum`);
    assert.equal(entry.reviewStatus, "REGULATORY_REVIEW_REQUIRED");
    assert.equal(entry.regulatoryApproval, "NOT_GRANTED");
    assert.ok(entry.effectiveDate, `Code ${entry.code} must have effectiveDate`);
  }
});

test("Section and rule inventory: 99 sections (97 active + 2 removed), 27 Subpart A, 72 Subpart B, 3 appendices", () => {
  const result = buildPart4Inventory({ xml, tigerPin, provenance });
  const summary = summarize(result);
  assert.equal(summary.sections.total, 99);
  assert.equal(summary.sections.subparts.A, 27);
  assert.equal(summary.sections.subparts.B, 72);
  assert.equal(summary.sections.active, 97);
  assert.equal(summary.sections.removed, 2);
  assert.equal(summary.sections.appendices, 3);
});

test("parsePart4Spans checksum parity with collector", () => {
  const xml = readFileSync(join(process.cwd(), "tmp", "ecfr-cache", "part4-2026-12-11.xml"), "utf8");
  const blocks = parsePart4Spans(xml);
  const sections = blocks.filter((b) => /^4\.\d+[a-z]?$/.test(b.id));
  const collectorMap = parseXmlSections(xml, 4);
  for (const [id, value] of collectorMap) {
    const mine = sections.find((s) => s.id === id);
    assert.ok(mine, `Collector section ${id} missing from parsePart4Spans`);
    assert.equal(mine.contentSha256, value.contentSha256, `Checksum mismatch for ${id}`);
  }
});

test("Manifest contains correct edition date, source URL, full XML SHA-256, per-section checksums, extractor version", () => {
  const result = buildPart4Inventory({ xml, tigerPin, provenance });
  const summary = summarize(result);
  const { manifest } = assembleArtifacts(result, JSON.parse(readFileSync(join(ROOT, "data", "regulatory", "ecfr-part4-inventory", "tiger-dev-inventory-pin.json"), "utf8")), JSON.parse(readFileSync(join(ROOT, "data", "regulatory", "ecfr-part4-inventory", "source-provenance.json"), "utf8")), summarize(result));
  assert.equal(manifest.edition.date, "2026-12-11");
  assert.ok(manifest.edition.sourceUrls.fullXml.includes("2026-12-11"));
  assert.equal(manifest.source.xmlSha256, "dd3e05f1952d0f4c4fc75c45423b943e048f9a45140dc455ee29ab19b864af57");
  assert.ok(Array.isArray(manifest.sectionChecksums) && manifest.sectionChecksums.length === 99);
  assert.equal(manifest.extractor.version, "1.0.0");
});

test("Diagnostic-codes artifact schema: every entry has required fields", () => {
  const result = buildPart4Inventory({ xml, tigerPin, provenance });
  for (const entry of result.codes) {
    assert.ok(entry.code.match(/^[5-9]\d{3}$/), `Code ${entry.code} must match 4-digit pattern`);
    assert.ok(["standard_4digit", "hyphenated_analogous"].includes(entry.codeFormat));
    assert.ok(["active", "removed", "transitional", "conflicting"].includes(entry.status));
    assert.ok(entry.carryingSections.length > 0 || entry.sectionCitation.includes("Appendix B"));
    assert.ok(entry.effectiveDate);
    assert.ok(entry.amendmentDatesInEdition);
    assert.equal(entry.reviewStatus, "REGULATORY_REVIEW_REQUIRED");
    assert.equal(entry.regulatoryApproval, "NOT_GRANTED");
  }
});

test("Reconciliation anomalies: itemized disposition for Appendix-B-only, table-only, Tiger-only, prose-only codes", () => {
  const result = buildPart4Inventory({ xml, tigerPin, provenance });
  const summary = summarize(result);
  const anomalies = buildReconciliation(result, summary);
  assert.equal(anomalies.appendixBOnly.length, 29);
  assert.equal(anomalies.operativeNotIndexed.filter((x) => x.status === "active").length, 1);
  assert.equal(anomalies.tigerOnly.length, 1);
  assert.equal(anomalies.tigerOnly[0].code, "6100");
  assert.equal(anomalies.proseOnlySurfaced.length, 2);
  for (const entry of anomalies.proseOnlySurfaced) assert.ok(entry.disposition);
  for (const entry of anomalies.appendixBOnly) assert.ok(entry.disposition);
  for (const entry of anomalies.tigerOnly) assert.ok(entry.disposition);
  for (const entry of anomalies.operativeNotIndexed) assert.ok(entry.disposition);
});

