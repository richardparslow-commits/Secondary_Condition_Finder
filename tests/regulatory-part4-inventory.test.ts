import assert from "node:assert/strict";
import { it } from "vitest";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

import {
  EFFECTIVE_DATE_VERIFICATION_STATUSES,
  EXCLUSION_CATEGORIES,
  PINNED_EDITION_DATE,
  assembleArtifacts,
  buildPart4Inventory,
  buildReconciliation,
  generateArtifacts,
  summarize,
} from "../scripts/regulatory/build-part4-inventory.mjs";
import { fixturePathForEdition, loadPinnedPart4Xml, sourceManifestBlock } from "../scripts/regulatory/lib/part4-source.mjs";
import { parsePart4Spans } from "../scripts/regulatory/lib/part4-xml.mjs";
import { parseXmlSections } from "../scripts/lib/ecfr-title38-collect.mjs";

/**
 * Phase 1 Step 4A — the Part 4 inventory gate.
 *
 * The source is the committed compressed fixture, so a clean checkout runs this
 * suite with no cache directory and no network (SCF-P1-REG-006). The counts are
 * pinned here, and the committed artifacts are compared byte-for-byte against a
 * regeneration, so editing an artifact without editing the builder fails.
 *
 * Harness: this file is collected by Vitest (`npm test`, and the `npm test` step
 * of `.github/workflows/ci.yml`), so it uses Vitest's `it()` — assertions are
 * plain `node:assert/strict`, which Vitest reports unchanged. The dependency-free
 * mirror that CI runs under `node --test` before any test framework is involved is
 * `tests/regulatory-part4-inventory.test.mjs`; a `node:test`-based file cannot be
 * collected by Vitest (it reports "No test suite found in file" and fails), so the
 * two files must not be merged into one runner.
 */

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "data", "regulatory", "ecfr-part4-inventory");
const TIGER_PIN_PATH = join(OUT_DIR, "tiger-dev-inventory-pin.json");
const PROV_PATH = join(OUT_DIR, "source-provenance.json");

const tigerPin = JSON.parse(readFileSync(TIGER_PIN_PATH, "utf8"));
const provenance = JSON.parse(readFileSync(PROV_PATH, "utf8"));
const loaded = loadPinnedPart4Xml({ repoRoot: ROOT, provenance });
const source = sourceManifestBlock(loaded, provenance);

/**
 * `build-part4-inventory.mjs` is plain JS with no type declarations, so TypeScript
 * infers its optional `source` key as `null | undefined` from the JS default
 * parameter. Every call in this suite supplies the manifest block that
 * `sourceManifestBlock()` returns, so the input is widened once here — never with
 * an `any`, and never by weakening the builder.
 */
type BuilderInput = Parameters<typeof buildPart4Inventory>[0];

const build = () => buildPart4Inventory({ xml: loaded.xml, tigerPin, provenance, source } as unknown as BuilderInput);
const result = build();
const summary = summarize(result);
const anomalies = buildReconciliation(result, summary);
const artifacts = assembleArtifacts(result, tigerPin, provenance, summary, anomalies);
const codes = artifacts.diagnosticCodesArtifact.codes;
const codeByIdentity = new Map(codes.map((entry: { code: string }) => [entry.code, entry]));

const serialize = (value: object): string => `${JSON.stringify(value, null, 2)}\n`;

it("the pinned edition is provisioned offline: a build never reaches the network", () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = () => {
    throw new Error("test guard: a Step 4A build attempted a network call");
  };
  try {
    const offline = loadPinnedPart4Xml({ repoRoot: ROOT, provenance });
    const offlineResult = buildPart4Inventory({
      xml: offline.xml,
      tigerPin,
      provenance,
      source: sourceManifestBlock(offline, provenance),
    } as unknown as BuilderInput);
    assert.equal(offlineResult.codes.length, 760);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

it("buildPart4Inventory is deterministic on repeated runs", () => {
  assert.deepEqual(build(), build(), "Re-running the builder over the same pinned inputs must produce identical output");
  assert.deepEqual(summarize(result), summary);
  assert.deepEqual(buildReconciliation(result, summary), anomalies);
});

it("the compressed fixture decompresses to the pinned digest and edition", () => {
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

it("section checksums match the pinned Tiger DEV inventory", () => {
  assert.equal(anomalies.checksumFindings.filter((finding: { finding: string }) => finding.finding === "CHECKSUM_DIVERGED").length, 0);
  assert.equal(anomalies.checksumFindings.filter((finding: { finding: string }) => finding.finding === "MISSING_FROM_TIGER_PIN").length, 0);
  assert.equal(anomalies.checksumFindings.length, 0);
});

it("parsePart4Spans keeps checksum parity with the collector", () => {
  const blocks = parsePart4Spans(loaded.xml);
  const sections = blocks.filter((block) => typeof block.id === "string" && /^4\.\d+[a-z]?$/.test(block.id)) as Array<{ id: string; contentSha256: string }>;
  const collectorMap = parseXmlSections(loaded.xml, 4);
  for (const [id, value] of collectorMap) {
    const mine = sections.find((section) => section.id === id);
    assert.ok(mine, `Collector section ${id} missing from parsePart4Spans`);
    assert.equal(mine.contentSha256, value.contentSha256, `Checksum mismatch for ${id}`);
  }
});

it("sections and appendices: 99 sections (97 active + 2 removed), 27 Subpart A, 72 Subpart B, 3 appendices", () => {
  assert.equal(summary.sections.total, 99);
  assert.equal(summary.sections.subparts.A, 27);
  assert.equal(summary.sections.subparts.B, 72);
  assert.equal(summary.sections.subparts.other, 0);
  assert.equal(summary.sections.active, 97);
  assert.equal(summary.sections.removed, 2);
  assert.equal(summary.sections.appendices, 3);
  assert.equal(summary.sections.reservedRanges, 4);
  assert.equal(anomalies.removedSections.map((entry) => entry.sectionId).join(","), "4.110,4.111");
});

it("canonical identity accounting: one set, exact set difference, nothing unaccounted (REG-001)", () => {
  const accounting = anomalies.identityAccounting;
  assert.equal(accounting.canonicalIdentityTotal, 761);
  assert.equal(accounting.diagnosticCodeIdentities, 760);
  assert.equal(accounting.nonCodeArtifactIdentities, 1);
  assert.equal(accounting.dispositionedIdentityTotal, 761);
  assert.equal(accounting.diagnosticCodeRecordTotal, codes.length);
  assert.equal(accounting.duplicateCodeKeys, 0);
  assert.equal(accounting.missingCandidates, 0);
  assert.equal(accounting.unexplainedExtraIdentities, 0);
  assert.deepEqual(accounting.diagnosticIdentitiesWithoutCodeRecord, []);
  assert.equal(accounting.bucketsPartitionTheIdentitySet, true);
  assert.deepEqual(anomalies.unresolvedIdentities, []);
  assert.equal(anomalies.identityDispositions.length, accounting.canonicalIdentityTotal);

  const bucketIdentities = new Set([
    ...anomalies.appendixBOnly.map((entry: { code: string }) => entry.code),
    ...anomalies.operativeNotIndexed.map((entry: { code: string }) => entry.code),
    ...anomalies.tigerOnly.map((entry: { code: string }) => entry.code),
    ...anomalies.crossReferenceOnly.map((entry: { code: string }) => entry.code),
  ]);
  assert.equal(bucketIdentities.size + anomalies.buckets.indexedAndOperative, 761);
  assert.equal(anomalies.buckets.appendixBIndexTotal, 752);
  assert.equal(anomalies.buckets.tigerDevLexicalTotal, 142);
  assert.equal(anomalies.buckets.operativeEvaluatedTotal, 729);
});

it("manifest.json, diagnostic-codes.json and reconciliation-anomalies.json agree exactly", () => {
  assert.equal(artifacts.manifest.counts.codes.total, codes.length);
  assert.equal(artifacts.diagnosticCodesArtifact.counts.total, codes.length);
  assert.equal(anomalies.identityAccounting.diagnosticCodeRecordTotal, codes.length);
  assert.equal(artifacts.manifest.inventoryAccountingCompleteness.canonicalIdentityTotal, anomalies.identityAccounting.canonicalIdentityTotal);
  assert.equal(artifacts.diagnosticCodesArtifact.identityAccounting.canonicalIdentityTotal, anomalies.identityAccounting.canonicalIdentityTotal);
  assert.equal(artifacts.manifest.inventoryAccountingCompleteness.diagnosticCodeIdentities, codes.length);
  assert.equal(
    artifacts.diagnosticCodesArtifact.counts.active + artifacts.diagnosticCodesArtifact.counts.removed
      + artifacts.diagnosticCodesArtifact.counts.transitional + artifacts.diagnosticCodesArtifact.counts.conflicting,
    codes.length,
  );
  assert.equal(artifacts.sectionArtifact.counts.notes, summary.sections.notes);
  assert.equal(artifacts.sectionArtifact.coverage.notesCaptured, summary.sections.notes);
});

it("the committed artifacts are byte-identical to a regeneration from the pinned source", () => {
  const regenerated = generateArtifacts({ xml: loaded.xml, tigerPin, provenance, source });
  const pairs: Array<[string, Record<string, unknown>]> = [
    ["manifest.json", regenerated.manifest as Record<string, unknown>],
    ["diagnostic-codes.json", regenerated.diagnosticCodesArtifact as Record<string, unknown>],
    ["section-and-rule-inventory.json", regenerated.sectionArtifact as Record<string, unknown>],
    ["reconciliation-anomalies.json", regenerated.anomalies as Record<string, unknown>],
  ];
  for (const [name, value] of pairs) {
    const expectedStr = String(serialize(value as Record<string, unknown>));
    assert.equal(readFileSync(join(OUT_DIR, name), "utf8"), expectedStr, `${name} is not what the builder produces`);
  }
});

it("status totals and the named dispositions (REG-001 provenance)", () => {
  assert.equal(artifacts.diagnosticCodesArtifact.counts.active, 716);
  assert.equal(artifacts.diagnosticCodesArtifact.counts.removed, 18);
  assert.equal(artifacts.diagnosticCodesArtifact.counts.transitional, 14);
  assert.equal(artifacts.diagnosticCodesArtifact.counts.conflicting, 12);

  /*
   * 6100 appears exactly once in the pinned edition: inside the § 4.87 DC 6260
   * Note (1) combination rule. §§ 4.85 and 4.86 are active and govern audiometric
   * hearing impairment, but they rate through Tables VI/VIa/VII and assign no
   * numeric code; Appendix B holds no 61xx row at all. So 6100 is unscheduled in
   * this edition, not removed and not active.
   */
  const code6100 = codeByIdentity.get("6100") as { status: string; crossReferenceOnly: boolean; appendixBStatus: string; carryingSections: string[]; extractionSource: string };
  assert.equal(code6100.status, "transitional");
  assert.equal(code6100.crossReferenceOnly, true);
  assert.equal(code6100.appendixBStatus, "absent");
  assert.deepEqual(code6100.carryingSections, ["4.87"]);
  assert.equal(code6100.extractionSource, "tiger_only");
  assert.equal(anomalies.tigerOnly.length, 1);
  assert.equal(anomalies.tigerOnly[0].code, "6100");

  /* 6037 Pinguecula: § 4.79 rates it live; Appendix B never indexed it. */
  const code6037 = codeByIdentity.get("6037") as { status: string; appendixBStatus: string; operativeSectionStatus: string; sectionCitation: string };
  assert.equal(code6037.status, "active");
  assert.equal(code6037.appendixBStatus, "absent");
  assert.equal(code6037.operativeSectionStatus, "evaluated_by_rating_table");
  assert.equal(code6037.sectionCitation, "38 CFR 4.79");

  /* 7803: Appendix A dates its removal to 2008-10-23; only § 4.118 still cites it. */
  const code7803 = codeByIdentity.get("7803") as { status: string; crossReferenceOnly: boolean; effectiveEndDate: string; carryingSections: string[] };
  assert.equal(code7803.status, "removed");
  assert.equal(code7803.crossReferenceOnly, true);
  assert.equal(code7803.effectiveEndDate, "2008-10-23");
  assert.deepEqual(code7803.carryingSections, ["4.118"]);

  /* 9202-9205 and 9327: [Removed] § 4.130 schedule entries with Appendix A dates. */
  for (const code of ["9202", "9203", "9204", "9205", "9327"]) {
    const entry = codeByIdentity.get(code) as { status: string; effectiveEndDate: string; effectiveDateVerificationStatus: string; removedMarkerPresent: boolean };
    assert.equal(entry.status, "removed", `code ${code} must be removed`);
    assert.equal(entry.effectiveEndDate, "2014-08-04", `code ${code} must carry its Appendix A removal date`);
    assert.equal(entry.effectiveDateVerificationStatus, "EVIDENCED_FROM_PINNED_APPENDIX_A");
    assert.equal(entry.removedMarkerPresent, true);
  }

  /* 9208: Appendix A says removed 1996-11-07 while § 4.130 still evaluates it. */
  const code9208 = codeByIdentity.get("9208") as { status: string; conflictReasons: string[]; effectiveEndDate: string | null };
  assert.equal(code9208.status, "conflicting");
  assert.deepEqual(code9208.conflictReasons, ["appendix-a-removed-while-still-scheduled"]);
  assert.equal(code9208.effectiveEndDate, null);
});

it("effective-date model: independent nullable fields, no invented effective date (REG-003)", () => {
  const modelFields = [
    "sourceEditionDate", "amendmentPublicationDate", "effectiveStartDate",
    "effectiveEndDate", "applicabilityDate", "effectiveDateAuthority",
    "effectiveDateVerificationStatus",
  ];
  for (const entry of codes) {
    assert.equal("effectiveDate" in entry, false, `code ${entry.code} must not carry the old derived effectiveDate`);
    for (const field of modelFields) {
      assert.ok(field in entry, `code ${entry.code} is missing ${field}`);
    }
    assert.equal(entry.sourceEditionDate, PINNED_EDITION_DATE);
    assert.equal(entry.applicabilityDate, null);
    assert.ok(EFFECTIVE_DATE_VERIFICATION_STATUSES.includes(entry.effectiveDateVerificationStatus));
    if (entry.effectiveStartDate !== null || entry.effectiveEndDate !== null) {
      assert.equal(entry.effectiveDateVerificationStatus, "EVIDENCED_FROM_PINNED_APPENDIX_A");
      assert.ok(entry.effectiveDateAuthority, "a populated effective date must name its authority");
    }
    if (entry.status === "conflicting") {
      assert.equal(entry.effectiveDateVerificationStatus, "UNRESOLVED_CONFLICTING_AUTHORITIES");
      assert.equal(entry.effectiveStartDate, null);
      assert.equal(entry.effectiveEndDate, null);
    }
    if (entry.amendmentDateEvidence.length === 0 && entry.status !== "conflicting") {
      assert.equal(entry.amendmentPublicationDate, null);
      assert.equal(entry.effectiveDateVerificationStatus, "UNRESOLVED_NO_CODE_LEVEL_DATED_AUTHORITY");
    }
    if (entry.effectiveEndDate !== null) {
      assert.ok(entry.amendmentDateEvidence.some((event: { label: string; date: string }) => event.label === "removed" && event.date === entry.effectiveEndDate));
    }
    assert.ok(entry.amendmentDateEvidence.every((event: { scope: string }) => ["code", "section"].includes(event.scope)));
    assert.ok(entry.amendmentDateEvidence.every((event: { date: string }) => /^\d{4}-\d{2}-\d{2}$/.test(event.date)));
  }

  const counts = artifacts.manifest.regulatoryVerificationCompleteness.effectiveDates;
  assert.equal(
    counts.evidencedFromPinnedAppendixA,
    codes.filter((entry: { effectiveDateVerificationStatus: string }) => entry.effectiveDateVerificationStatus === "EVIDENCED_FROM_PINNED_APPENDIX_A").length,
  );
  assert.equal(
    counts.unresolvedConflictingAuthorities,
    codes.filter((entry: { effectiveDateVerificationStatus: string }) => entry.effectiveDateVerificationStatus === "UNRESOLVED_CONFLICTING_AUTHORITIES").length,
  );
  assert.equal(counts.total, codes.length);
  assert.ok(counts.unresolvedNoCodeLevelDate > 0, "unresolved effective dates must be reported, not hidden");
  assert.equal(
    counts.evidencedFromPinnedAppendixA + counts.unresolvedNoCodeLevelDate + counts.unresolvedConflictingAuthorities,
    codes.length,
  );
});

it("exclusion records: every excluded identity is explicit, unapproved and reopenable (REG-002)", () => {
  const records = anomalies.exclusionRecords;
  const excludedCodes = codes.filter((entry: { status: string; code: string }) => entry.status !== "active").map((entry: { code: string }) => entry.code);

  assert.equal(records.length, 45);
  assert.equal(new Set(records.map((record) => record.candidateIdentity)).size, records.length);
  assert.deepEqual(records.map((record) => record.candidateIdentity).sort(), [...excludedCodes, "9999"].sort());
  assert.ok(records.every((record) => !codes.some((entry: { status: string; code: string }) => entry.status === "active" && entry.code === record.candidateIdentity)),
    "no active code may carry an exclusion record");

  const fields = [
    "candidateIdentity", "exclusionCategory", "sourceEdition", "sourceLocator",
    "sourceChecksum", "rationale", "reviewer", "reviewDate", "approvalDecision",
    "requiredReReviewConditions",
  ];
  for (const record of records) {
    for (const field of fields) {
      assert.ok(field in record, `exclusion ${record.candidateIdentity} is missing ${field}`);
    }
    assert.ok(Object.prototype.hasOwnProperty.call(EXCLUSION_CATEGORIES, record.exclusionCategory));
    assert.ok(record.sourceEdition.includes(PINNED_EDITION_DATE));
    assert.ok(record.sourceLocator);
    assert.ok(/^[0-9a-f]{64}$/.test(record.sourceChecksum), `exclusion ${record.candidateIdentity} must carry the digest of its source block`);
    assert.ok(record.rationale.length > 40);
    assert.equal(record.reviewer, null);
    assert.equal(record.reviewDate, null);
    assert.equal(record.approvalDecision, "PENDING");
    assert.ok(record.requiredReReviewConditions.length >= 3);
  }

  assert.deepEqual(anomalies.exclusionCounts.byCategory, {
    removed_index_row: 12,
    transitional_no_operative_row: 13,
    duplicate_index_title: 9,
    dangling_cross_reference: 2,
    conflicting_authorities: 3,
    removed_schedule_entry: 5,
    non_code_numbering_artifact: 1,
  });
  assert.equal(anomalies.exclusionCounts.total, records.length);
  assert.equal(anomalies.exclusionCounts.pending, records.length);
  assert.equal(anomalies.exclusionCounts.approved, 0);

  const verification = artifacts.manifest.regulatoryVerificationCompleteness;
  assert.equal(verification.approvedExclusions, 0);
  assert.equal(verification.pendingExclusions, records.length);
  assert.equal(verification.pendingRegulatoryDecisions, anomalies.identityAccounting.canonicalIdentityTotal);
  assert.equal(verification.qualifiedReviewerRecorded, false);
  assert.equal(verification.regulatoryApproval, "NOT_GRANTED");
  assert.equal(verification.removedSectionIdentities, 2);

  const nonCodeRecord = records.find((record) => record.candidateIdentity === "9999");
  assert.ok(nonCodeRecord, "non-code exclusion record for 9999 must exist");
  assert.equal(nonCodeRecord.identityKind, "non_code_artifact");
  assert.equal(nonCodeRecord.exclusionCategory, "non_code_numbering_artifact");
  assert.equal(nonCodeRecord.sourceLocator, "38 CFR 4.27 DIV8");

  const danglingRecord = records.find((record) => record.candidateIdentity === "7803");
  assert.ok(danglingRecord, "exclusion record for 7803 must exist");
  assert.equal(danglingRecord.exclusionCategory, "dangling_cross_reference");
  assert.deepEqual(danglingRecord.secondaryExclusionCategories, ["removed_by_appendix_a"]);
});

it("notes and rules are recorded as preliminary discovery, never as complete extraction", () => {
  const coverage = artifacts.manifest.extractionCoverage;
  assert.equal(coverage.notesCaptured, 317);
  assert.equal(coverage.specialRuleOccurrencesCaptured, 46);
  assert.equal(coverage.sectionsWithSpecialRulesCaptured, 28);
  assert.equal(coverage.coverageClass, "PRELIMINARY_DISCOVERY_NOT_COMPLETE_EXTRACTION");
  assert.ok(coverage.claim.includes("not the number of notes or rating rules Part 4 contains"));
  assert.ok(coverage.knownLimitations.length >= 4);
  assert.ok(coverage.method.length >= 3);
  assert.equal(coverage.reviewStatus, "REGULATORY_REVIEW_REQUIRED");
  assert.equal(summary.sections.notes, 317);
  assert.equal(summary.sections.ruleOccurrences, 46);
  assert.equal(artifacts.sectionArtifact.coverage.coverageClass, coverage.coverageClass);
});

it("fail-closed source provisioning: every failure mode refuses to build (REG-006)", () => {
  /* An unpinned edition is never fetched, never substituted and never guessed. */
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: ROOT, provenance, editionDate: "2027-01-01" }), /unexpected edition/);
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: ROOT, provenance: { ...provenance, xmlSha256: "0".repeat(64) } }), /source digest mismatch/);
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: ROOT, provenance: { ...provenance, xmlBytes: 12 } }), /source length mismatch/);
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: ROOT, provenance: { ...provenance, localFixture: { ...provenance.localFixture, gzSha256: "f".repeat(64) } } }), /fixture digest mismatch/);
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: ROOT, provenance: { ...provenance, localFixture: { ...provenance.localFixture, path: "data/regulatory/ecfr-part4-inventory/source/part4-2027-01-01.xml.gz" } } }), /fixture drift/);
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: ROOT, provenance: { ...provenance, editionDate: "2020-01-01", localFixture: { ...provenance.localFixture, path: "" } } }), /missing source fixture/);

  /* Malformed bytes, wrong documents and truncated editions, in a throwaway root. */
  const tempRoot = mkdtempSync(join(tmpdir(), "scf-4a-offline-"));
  const tempSourceDir = join(tempRoot, "data", "regulatory", "ecfr-part4-inventory", "source");
  mkdirSync(tempSourceDir, { recursive: true });
  const writeFixture = (xmlText: string) => {
    const gz = gzipSync(Buffer.from(xmlText));
    writeFileSync(join(tempSourceDir, `part4-${PINNED_EDITION_DATE}.xml.gz`), gz);
    return {
      ...provenance,
      xmlBytes: Buffer.byteLength(xmlText),
      xmlSha256: createHash("sha256").update(xmlText).digest("hex"),
      localFixture: { ...provenance.localFixture, gzSha256: createHash("sha256").update(gz).digest("hex") },
    };
  };

  writeFileSync(join(tempSourceDir, `part4-${PINNED_EDITION_DATE}.xml.gz`), Buffer.from("this is not gzip"));
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: tempRoot, provenance }), /invalid compressed fixture/);

  const notPart4 = '<?xml version="1.0"?><html><body>nope</body></html>';
  writeFixture(notPart4);
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: tempRoot, provenance: writeFixture(notPart4) }), /is not a CFR Part 4 DIV5 document/);

  const empty = `<?xml version="1.0"?>\n<DIV5 N="4" TYPE="PART"><HEAD>PART 4</HEAD></DIV5>`;
  assert.throws(() => loadPinnedPart4Xml({ repoRoot: tempRoot, provenance: writeFixture(empty) }), /empty or truncated extraction/);

  /* The builder still fails closed on a bad pin even when the bytes look right. */
  assert.throws(() => buildPart4Inventory({ xml: loaded.xml, tigerPin: { ...tigerPin, editionDate: "2020-01-01" }, provenance }), /not 2026-12-11/);
  assert.throws(() => buildPart4Inventory({ xml: "<DIV5/>", tigerPin, provenance }), /missing or truncated/);
  assert.throws(() => buildPart4Inventory({ xml: loaded.xml, tigerPin, provenance: { ...provenance, xmlSha256: "1".repeat(64) } }), /does not match the pinned provenance/);
  assert.throws(() => buildPart4Inventory({
    xml: loaded.xml,
    tigerPin: {
      ...tigerPin,
      sections: [
        ...tigerPin.sections,
        {
          sectionId: "4.120",
          sectionType: "section",
          subpart: "A",
          heading: "§ 4.120 Test section",
          amendmentDate: "2020-01-01",
          issueDate: "2020-01-01",
          versionCount: 1,
          substantive: true,
          removed: false,
          correctionCount: 0,
          latestCorrectionDate: null,
          diagnosticCodes: [],
          kbReferenceCount: 0,
          contentSha256: "0".repeat(64),
          metadataSha256: "0".repeat(64),
          titleUpToDateAsOf: PINNED_EDITION_DATE,
          titleLatestAmendedOn: "2020-01-01",
          checkedAt: "2020-01-01T00:00:00.00Z",
        },
      ],
    },
    provenance,
  }), /checksum\(s\) diverge|absent from the pinned edition XML/);
});

it("the fetch tool is not wired into the builder: pinning is a human operation", () => {
  const builderSource = readFileSync(join(ROOT, "scripts", "regulatory", "build-part4-inventory.mjs"), "utf8");
  assert.ok(!builderSource.includes("fetch-ecfr-part4-source.mjs"), "the builder must never invoke the download script");
  const fetchScript = readFileSync(join(ROOT, "scripts", "regulatory", "fetch-ecfr-part4-source.mjs"), "utf8");
  assert.ok(fetchScript.includes("--allow-network"), "the fetch script must require an explicit network flag");
  assert.ok(fetchScript.includes("--rewrite-provenance"), "repinning must be explicit and separate from fetching");
});


