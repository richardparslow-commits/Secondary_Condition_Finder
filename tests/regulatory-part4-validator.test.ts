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
describe("Step 4A regulatory artifacts", () => {
  it("validates the complete committed artifact set", () => {
    const result = validatePart4ArtifactSet(artifactSet());
    expect(result.ok, formatPart4ValidationIssues(result)).toBe(true);
  });

  it("fails strict validation for forged review or missing provenance", () => {
    const code = diagnosticCodes.codes[0];
    expect(diagnosticCodeRecordSchema.safeParse({ ...code, sourceChecksum: "invalid" }).success).toBe(false);
    expect(effectiveDateRecordSchema.safeParse({}).success).toBe(false);
    expect(exclusionRecordSchema.safeParse({}).success).toBe(false);
    const bad = structuredClone(artifactSet());
    (bad.manifest as Record<string, unknown>).edition = { date: "invalid" };
    expect(validatePart4ArtifactSet(bad).ok).toBe(false);
  });

  it("rejects an Appendix A event date mislabeled as a publication date", () => {
    const code = diagnosticCodes.codes.find((entry) => entry.code === "5018");
    expect(code).toBeDefined();
    expect(code?.effectiveEndDate).toBe("2021-02-07");
    expect(diagnosticCodeRecordSchema.safeParse({ ...code, amendmentPublicationDate: "2021-02-07" }).success).toBe(false);
    const good = diagnosticCodeRecordSchema.safeParse(code);
    expect(good.success).toBe(true);
  });

  it("keeps historical reference metrics independent of approval", () => {
    const metrics = computeFiveMetrics("3.310", join(ROOT, "data", "knowledge-base"));
    expect(metrics.rawOccurrences.authoritativeCount).toBe(HISTORICAL_TIGER_DEV_KB_REFERENCE_COUNT);
    expect(metrics.rawOccurrences.rawFileText.recursive).toBe(HISTORICAL_RECOMPUTED_RAW_COUNT);
    expect(metrics.verifiedRegulatoryReferences.count).toBe(0);
  });

  it("allows no approved mappings from the inventory", () => {
    const inventory = buildPinnedInventory(diagnosticCodes.codes);
    for (const record of diagnosticCodes.codes) {
      expect(validateDiagnosticCode({ code: record.code }, inventory).approved).toBe(false);
    }
  });
});
