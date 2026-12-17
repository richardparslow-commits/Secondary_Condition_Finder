import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  effectiveDateRecordSchema,
  diagnosticCodeRecordSchema,
  exclusionRecordSchema,
  formatPart4ValidationIssues,
  validatePart4ArtifactSet,
  type Part4ArtifactSetInput,
} from "../src/lib/regulatory/schemas";
import {
  PINNED_PART4_EDITION_DATE,
  Q3_LAYER_CODES,
  Q3_REASON_CODES,
  buildPinnedInventory,
  validateDiagnosticCode,
  type PinnedCodeRecord,
} from "../src/lib/regulatory/diagnostic-code-validator";
import {
  HISTORICAL_TIGER_DEV_KB_REFERENCE_COUNT,
  HISTORICAL_RECOMPUTED_RAW_COUNT,
  computeFiveMetrics,
} from "../src/lib/regulatory/reference-metrics";

/**
 * Phase 1 Step 4A — the Q3/Q5 validator gate, run by Vitest (`npm test`).
 *
 * This suite exercises `src/lib/regulatory/` directly: the `.strict()` Zod
 * schemas over the committed artifacts, the five-layer diagnostic-code validator
 * (SCF-P1-REG-004) and the five-metric reference engine (SCF-P1-REG-005), so the
 * regulatory modules stay covered by the default Vitest run and not only by the
 * `node --test` inventory suite.
 */

const ROOT = process.cwd();
const ARTIFACT_DIR = join(ROOT, "data", "regulatory", "ecfr-part4-inventory");
const read = (name: string) => JSON.parse(readFileSync(join(ARTIFACT_DIR, name), "utf8")) as unknown;

const manifest = read("manifest.json") as Record<string, unknown>;
const diagnosticCodes = read("diagnostic-codes.json") as {
  codes: PinnedCodeRecord[];
  counts: { total: number; active: number; removed: number; transitional: number; conflicting: number };
  effectiveDateModel: { counts: { evidencedFromPinnedAppendixA: number; unresolvedNoCodeLevelDate: number; unresolvedConflictingAuthorities: number; total: number } };
};
const sectionInventory = read("section-and-rule-inventory.json") as Record<string, unknown>;
const reconciliation = read("reconciliation-anomalies.json") as {
  exclusionRecords: Array<{ candidateIdentity: string; approvalDecision: string; reviewer: unknown; reviewDate: unknown; exclusionCategory: string }>;
  exclusionCounts: { approved: number; pending: number };
};
const sourceProvenance = read("source-provenance.json") as Record<string, unknown>;

const artifactSet = (): Part4ArtifactSetInput => ({
  manifest,
  diagnosticCodes,
  sectionInventory,
  reconciliation,
  sourceProvenance,
});
describe("Step 4A strict Zod schemas (committed artifacts)", () => {
  it("validates every committed artifact against its strict schema and the cross-artifact promises", () => {
    const result = validatePart4ArtifactSet(artifactSet());
    expect(result.issues).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.checkedArtifacts).toEqual([
      "manifest.json",
      "diagnostic-codes.json",
      "section-and-rule-inventory.json",
      "reconciliation-anomalies.json",
      "source-provenance.json",
    ]);
  });

  it("rejects an undeclared field — .strict() refuses artifact drift (SCF-P1-REG-003)", () => {
    const drifted = JSON.parse(JSON.stringify(diagnosticCodes)) as typeof diagnosticCodes;
    (drifted.codes[0] as unknown as Record<string, unknown>).effectiveDate = "2026-12-11";
    const result = validatePart4ArtifactSet({ ...artifactSet(), diagnosticCodes: drifted });
    expect(result.ok).toBe(false);
    expect(formatPart4ValidationIssues(result)).toContain("Unrecognized key");
  });

  it("rejects an out-of-enum status and a malformed identity", () => {
    const badStatus = JSON.parse(JSON.stringify(diagnosticCodes)) as typeof diagnosticCodes;
    (badStatus.codes[0] as unknown as Record<string, unknown>).status = "maybe-removed";
    expect(validatePart4ArtifactSet({ ...artifactSet(), diagnosticCodes: badStatus }).ok).toBe(false);

    const badIdentity = JSON.parse(JSON.stringify(diagnosticCodes)) as typeof diagnosticCodes;
    (badIdentity.codes[0] as unknown as Record<string, unknown>).code = "0500";
    expect(validatePart4ArtifactSet({ ...artifactSet(), diagnosticCodes: badIdentity }).ok).toBe(false);
  });

  it("refuses an invented effective date that is not evidenced from a pinned authority", () => {
    const invented = {
      sourceEditionDate: PINNED_PART4_EDITION_DATE,
      amendmentPublicationDate: null,
      effectiveStartDate: "2026-01-01",
      effectiveEndDate: null,
      applicabilityDate: null,
      effectiveDateAuthority: "a note I read somewhere",
      effectiveDateVerificationStatus: "UNRESOLVED_NO_CODE_LEVEL_DATED_AUTHORITY",
      effectiveDateReviewRequired: true,
      amendmentDateEvidence: [],
    };
    expect(effectiveDateRecordSchema.safeParse(invented).success).toBe(false);
  });

  it("refuses an approved exclusion record with no reviewer and no review date (SCF-P1-REG-002)", () => {
    const base = reconciliation.exclusionRecords[0];
    const unapproved = { ...base, approvalDecision: "PENDING", reviewer: null, reviewDate: null };
    expect(exclusionRecordSchema.safeParse(unapproved).success).toBe(true);
    const approvedWithoutReviewer = { ...base, approvalDecision: "APPROVED", reviewer: null, reviewDate: null };
    expect(exclusionRecordSchema.safeParse(approvedWithoutReviewer).success).toBe(false);
  });

  it("publishes every code as NOT_GRANTED / REGULATORY_REVIEW_REQUIRED until a reviewer signs", () => {
    for (const record of diagnosticCodes.codes) {
      const parsed = diagnosticCodeRecordSchema.parse(record);
      expect(parsed.regulatoryApproval).toBe("NOT_GRANTED");
      expect(parsed.reviewStatus).toBe("REGULATORY_REVIEW_REQUIRED");
    }
    expect(diagnosticCodes.counts.total).toBe(760);
    expect(diagnosticCodes.counts.active).toBe(716);
    expect(diagnosticCodes.counts.removed).toBe(18);
    expect(diagnosticCodes.counts.transitional).toBe(14);
    expect(diagnosticCodes.counts.conflicting).toBe(12);
  });

  it("reconciles the effective-date model with the manifest (SCF-P1-REG-003)", () => {
    const counts = diagnosticCodes.effectiveDateModel.counts;
    expect(counts.evidencedFromPinnedAppendixA).toBe(172);
    expect(counts.unresolvedNoCodeLevelDate).toBe(576);
    expect(counts.unresolvedConflictingAuthorities).toBe(12);
    expect(counts.evidencedFromPinnedAppendixA + counts.unresolvedNoCodeLevelDate + counts.unresolvedConflictingAuthorities).toBe(counts.total);
    expect(reconciliation.exclusionRecords.length).toBe(45);
    expect(reconciliation.exclusionCounts.approved).toBe(0);
    expect(reconciliation.exclusionCounts.pending).toBe(45);
  });
});
describe("Q3 five-layer diagnostic-code validator (SCF-P1-REG-004)", () => {
  const inventory = buildPinnedInventory(diagnosticCodes.codes);

  it("runs all five layers in order and never promotes an unapproved candidate", () => {
    const result = validateDiagnosticCode({ code: "5000" }, inventory);
    expect(result.layers.map((layer) => layer.layer)).toEqual([
      Q3_LAYER_CODES.LAYER_1_FORMAT_IDENTITY,
      Q3_LAYER_CODES.LAYER_2_PINNED_INVENTORY_MEMBERSHIP,
      Q3_LAYER_CODES.LAYER_3_EFFECTIVE_DATE_APPLICABILITY,
      Q3_LAYER_CODES.LAYER_4_STATUS_ENFORCEMENT,
      Q3_LAYER_CODES.LAYER_5_PROVENANCE_AND_REVIEWER_APPROVAL,
    ]);
    expect(result.approved).toBe(false);
    expect(result.layers[4].reasonCodes).toContain(Q3_REASON_CODES.LAYER5_NO_QUALIFIED_REVIEWER_APPROVAL);
  });

  it("rejects malformed tokens and non-code sentinels at Layer 1 only", () => {
    for (const code of ["", "N/A", "UNKNOWN", "9999", "ABCD", "123", "12345"]) {
      const result = validateDiagnosticCode({ code }, inventory);
      expect(result.overall).toBe("INVALID");
      expect(result.layers).toHaveLength(1);
    }
  });

  it("resolves composites and ranges from the pinned edition, not from the token shape", () => {
    expect(validateDiagnosticCode({ code: "5001-5250" }, inventory).layers[1].outcome).toBe("VALID");
    expect(validateDiagnosticCode({ code: "5013-5024" }, inventory).layers[1].outcome).toBe("VALID");
    expect(validateDiagnosticCode({ code: "5990-5999" }, inventory).layers[1].reasonCodes)
      .toContain(Q3_REASON_CODES.LAYER2_HYPHENATED_UNLISTED);
    expect(validateDiagnosticCode({ code: "5999" }, inventory).layers[1].reasonCodes)
      .toContain(Q3_REASON_CODES.LAYER2_NOT_IN_INVENTORY);
  });

  it("rejects removed and conflicting codes and holds transitional codes for review", () => {
    expect(validateDiagnosticCode({ code: "9202" }, inventory).overall).toBe("INVALID");
    expect(validateDiagnosticCode({ code: "9208" }, inventory).overall).toBe("INVALID");
    expect(validateDiagnosticCode({ code: "6100" }, inventory).layers[3].outcome).toBe("REVIEW_REQUIRED");
  });

  it("reports unverified effective dates as INSUFFICIENT_INFORMATION and conflicting authorities as REVIEW_REQUIRED", () => {
    expect(validateDiagnosticCode({ code: "5000" }, inventory).overall).toBe("INSUFFICIENT_INFORMATION");
    expect(validateDiagnosticCode({ code: "9208" }, inventory).layers[2].outcome).toBe("REVIEW_REQUIRED");
    expect(validateDiagnosticCode({ code: "9202" }, inventory).layers[2].reasonCodes)
      .toContain(Q3_REASON_CODES.LAYER3_OUTSIDE_EFFECTIVE_WINDOW);
  });

  it("blocks every one of the 760 candidates from being a VALID approved mapping", () => {
    let valid = 0;
    for (const record of diagnosticCodes.codes) {
      const result = validateDiagnosticCode({ code: record.code }, inventory);
      if (result.overall === "VALID") valid += 1;
      expect(result.approved).toBe(false);
    }
    expect(valid).toBe(0);
    expect(inventory.byCode.size).toBe(760);
    expect(inventory.editionDate).toBe(PINNED_PART4_EDITION_DATE);
  });
});
describe("Q5 five-metric reference engine (SCF-P1-REG-005)", () => {
  const report = computeFiveMetrics("3.310", join(ROOT, "data", "knowledge-base"));

  it("bounds the three source populations and keeps graph outside the primary denominator", () => {
    expect(report.populations.primaryCatalog.fileCount).toBe(819);
    expect(report.populations.graph.fileCount).toBe(5);
    expect(report.populations.recursive.fileCount).toBe(824);
    expect(report.populations.primaryCatalog.fileCount + report.populations.graph.fileCount)
      .toBe(report.populations.recursive.fileCount);
  });

  it("computes all five metrics independently", () => {
    expect(report.rawOccurrences.metric).toBe(1);
    expect(report.distinctIdentities.metric).toBe(2);
    expect(report.structuredCitations.metric).toBe(3);
    expect(report.graphReferences.metric).toBe(4);
    expect(report.verifiedRegulatoryReferences.metric).toBe(5);

    expect(report.rawOccurrences.canonicalJson.recursive).toBe(312);
    expect(report.distinctIdentities.count).toBe(214);
    expect(report.structuredCitations.count).toBe(6);
    expect(report.graphReferences.count).toBe(1);
    expect(report.verifiedRegulatoryReferences.count).toBe(0);
  });

  it("reconciles the historical 312 with the recomputed 311 exactly", () => {
    expect(report.reconciliation.historicalTigerDevCount).toBe(HISTORICAL_TIGER_DEV_KB_REFERENCE_COUNT);
    expect(report.reconciliation.recomputedCanonicalJsonRecursive).toBe(HISTORICAL_TIGER_DEV_KB_REFERENCE_COUNT);
    expect(report.reconciliation.recomputedRawFileTextRecursive).toBe(HISTORICAL_RECOMPUTED_RAW_COUNT);
    expect(report.reconciliation.deltaBetweenHistoricalAndRaw).toBe(1);
    expect(report.reconciliation.deltaEvidence).toHaveLength(1);
    expect(report.reconciliation.deltaEvidence[0].occurrenceCount).toBe(1);
    expect(report.reconciliation.deltaEvidence[0].path.endsWith("bipolar-disorder.json")).toBe(true);
    expect(report.reconciliation.proof).toContain("312");
  });

  it("proves prose volume and graph files cannot inflate identity or verified coverage", () => {
    expect(report.distinctIdentities.graphNewIdentities).toBe(0);
    expect(report.distinctIdentities.recursiveCount).toBe(report.distinctIdentities.count);
    expect(report.rawOccurrences.authoritativeCount).toBeGreaterThan(report.distinctIdentities.count);
    expect(report.structuredCitations.identities.length).toBeLessThanOrEqual(report.distinctIdentities.count);
    expect(report.verifiedRegulatoryReferences.count).toBe(0);
    expect(report.verifiedRegulatoryReferences.citationVerifiedOnly).toBe(6);
    for (const invariant of report.coverageInvariants) {
      expect(invariant.holds, `${invariant.name}: ${invariant.detail}`).toBe(true);
    }
  });
});



