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
// @@SCHEMAS@@
