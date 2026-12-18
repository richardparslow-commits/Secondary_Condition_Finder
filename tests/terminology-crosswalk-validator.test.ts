import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  canonicalArtifactText,
  sha256Hex,
  validateCrosswalkArtifactSet,
  CROSSWALK_REASON_CODES,
  CROSSWALK_QUEUE_ROW_COUNT,
  type CrosswalkArtifactName,
  type CrosswalkSetValidationResult,
  type GovernedTerminologyReviewer,
  type MasterConditionQueueInput,
} from "../src/lib/terminology/crosswalk-validator";

/**
 * Phase 1 Step 4 — the strict fail-closed validator gate, run by Vitest
 * (`npm test`).
 *
 * Happy path: the committed `data/terminology/crosswalk/` artifacts pass all six
 * layers. Every other test breaks exactly one invariant and asserts the reason
 * code it should produce — a guessed ICD-10-CM or SNOMED CT code while the source
 * is unpinned, a malformed MONDO/ICD-10-CM/SCTID identifier, a self-asserted
 * approval, `runtimeEligible: true`, broken identity parity, a promoted
 * quarantined pointer, and a FHIR/PHI pattern. The manifest digest is re-derived
 * where a mutation is not supposed to trip Layer 1, so each test reaches the layer
 * it is named after.
 */

const ROOT = process.cwd();
const ARTIFACT_DIR = join(ROOT, "data", "terminology", "crosswalk");
const read = (name: string) => readFileSync(join(ARTIFACT_DIR, name), "utf8");

const artifactText: Record<CrosswalkArtifactName, string> = {
  "crosswalk-registry.json": read("crosswalk-registry.json"),
  "manifest.json": read("manifest.json"),
  "reconciliation-report.json": read("reconciliation-report.json"),
  "source-provenance.json": read("source-provenance.json"),
};
const manifest = JSON.parse(artifactText["manifest.json"]) as unknown;
const registry = JSON.parse(artifactText["crosswalk-registry.json"]) as unknown;
const reconciliation = JSON.parse(artifactText["reconciliation-report.json"]) as unknown;
const sourceProvenance = JSON.parse(artifactText["source-provenance.json"]) as unknown;

type AnyRecord = { records: Array<Record<string, unknown>> };
type AnyManifest = {
  artifacts: Record<string, { sha256: string; bytes: number; entries: number }>;
  outputDigests: Record<string, string>;
  counts: Record<string, unknown>;
};
type AnyProvenance = {
  authorities: Array<Record<string, unknown> & { terminology: string }>;
};

const queue = (() => {
  const raw = JSON.parse(readFileSync(join(ROOT, "docs", "master-condition-queue.json"), "utf8")) as {
    rowCount: number;
    rows: Array<{ scf_id: string; hold_reason?: string | null; quarantine_pointer_for?: string | null }>;
  };
  return {
    rowCount: raw.rowCount,
    rows: raw.rows.map((row) => ({
      scf_id: row.scf_id,
      hold_reason: row.hold_reason ?? null,
      quarantine_pointer_for: row.quarantine_pointer_for ?? null,
    })),
  };
})();

function run(input: {
  manifestValue?: unknown;
  registryValue?: unknown;
  reconciliationValue?: unknown;
  provenanceValue?: unknown;
  queueValue?: MasterConditionQueueInput;
  reviewers?: readonly GovernedTerminologyReviewer[];
}): CrosswalkSetValidationResult {
  // Raw text is only authentic for the committed artifacts. A mutated registry is
  // judged by its canonical re-serialization, so its digest is whatever the
  // re-pinned manifest says it is.
  const rawText = input.registryValue === undefined ? artifactText : undefined;
  return validateCrosswalkArtifactSet({
    manifest: input.manifestValue ?? manifest,
    crosswalkRegistry: input.registryValue ?? registry,
    reconciliationReport: input.reconciliationValue ?? reconciliation,
    sourceProvenance: input.provenanceValue ?? sourceProvenance,
    masterConditionQueue: input.queueValue ?? queue,
    artifactText: rawText,
    governedReviewers: input.reviewers,
  });
}

const hasCode = (result: CrosswalkSetValidationResult, code: string) => result.issues.some((entry) => entry.code === code);
const cloneRegistry = () => structuredClone(registry) as AnyRecord;

type CrosswalkRecordShape = {
  scf_id: string;
  preferred_name: string;
  terminologyApproval: string;
  clinicalApproval: string;
  runtimeEligible: boolean;
  reviewerDecision: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  systems: {
    mondo: { candidates: Array<{ conceptId: string }>; reviewStatus: string };
    icd10cm: {
      auditStatus: string;
      sourceStatus: string;
      candidateCount: number;
      candidates: Array<{
        code: string;
        isHeader: boolean;
        billable: boolean;
        rule?: string;
        matchedTerm?: string;
        mappingPrecision?: string;
      }>;
    };
    snomedCtUs: { sourceStatus: string; candidateCount: number; candidates: string[] };
  };
};

function recordOf(value: AnyRecord, scfId: string): CrosswalkRecordShape {
  const record = value.records.find((entry) => entry.scf_id === scfId) as CrosswalkRecordShape | undefined;
  expect(record, `record ${scfId} exists`).toBeDefined();
  return record as CrosswalkRecordShape;
}

/** A schema-shaped ICD-10-CM candidate object for negative tests. */
type IcdCandidateShape = {
  code: string;
  rawOrderCode: string;
  orderNumber: string;
  longDescription: string;
  isHeader: boolean;
  billable: boolean;
  rule: string;
  matchedTerm: string;
  mappingPrecision: string;
};

function icdCandidate(code: string, overrides: Record<string, unknown> = {}): IcdCandidateShape {
  return {
    code,
    rawOrderCode: code.replace(".", ""),
    orderNumber: "00001",
    longDescription: `Test description for ${code}`,
    isHeader: false,
    billable: true,
    rule: "EXACT_PREFERRED_NAME",
    matchedTerm: "test",
    mappingPrecision: "LEXICAL_CANDIDATE_UNREVIEWED",
    ...overrides,
  } as IcdCandidateShape;
}

/**
 * Re-pins the manifest registry digest and entry count to a mutated registry so
 * the mutation is judged by the layer it belongs to, not by Layer 1 digest drift.
 */
function rehashedManifest(registryValue: AnyRecord, provenanceValue?: unknown): AnyManifest {
  const next = structuredClone(manifest) as unknown as AnyManifest;
  const text = canonicalArtifactText(registryValue);
  next.artifacts["crosswalk-registry.json"].sha256 = sha256Hex(text);
  next.artifacts["crosswalk-registry.json"].bytes = new TextEncoder().encode(text).length;
  next.artifacts["crosswalk-registry.json"].entries = registryValue.records.length;
  next.outputDigests["crosswalk-registry.json"] = next.artifacts["crosswalk-registry.json"].sha256;
  if (provenanceValue !== undefined) {
    const ptext = canonicalArtifactText(provenanceValue);
    next.artifacts["source-provenance.json"].sha256 = sha256Hex(ptext);
    next.artifacts["source-provenance.json"].bytes = new TextEncoder().encode(ptext).length;
    next.artifacts["source-provenance.json"].entries = (provenanceValue as AnyProvenance).authorities.length;
    next.outputDigests["source-provenance.json"] = next.artifacts["source-provenance.json"].sha256;
  }
  return next;
}

/** Mocks the ICD-10-CM authority back to the unpinned state for the source-pin negative test. */
function mockUnpinnedIcdProvenance(): AnyProvenance {
  const next = structuredClone(sourceProvenance) as AnyProvenance;
  const icd = next.authorities.find((entry) => entry.terminology === "ICD10CM");
  expect(icd, "ICD10CM authority block exists").toBeDefined();
  Object.assign(icd!, {
    sourceStatus: "PENDING_OFFICIAL_SOURCE_PIN",
    pinnedRelease: null,
    release: undefined,
    fiscalYear: undefined,
    effectiveDate: undefined,
    effectiveThrough: undefined,
    sourceZipName: undefined,
    sourceZipBytes: undefined,
    sourceSha256: null,
    gzipSha256: undefined,
    uncompressedSha256: undefined,
    counts: undefined,
    committedFiles: [],
    candidateCount: 0,
  });
  return next;
}

describe("Step 4 terminology crosswalk artifact set", () => {
  it("validates the complete committed artifact set across all six layers", () => {
    const result = run({});
    expect(result.ok).toBe(true);
    expect(result.checkedArtifacts).toEqual([
      "crosswalk-registry.json",
      "manifest.json",
      "reconciliation-report.json",
      "source-provenance.json",
    ]);
    for (const layer of result.layers) {
      expect(layer.ok, `${layer.layer} has issues`).toBe(true);
      expect(layer.issues).toEqual([]);
    }
    expect((registry as { records: unknown[] }).records.length).toBe(CROSSWALK_QUEUE_ROW_COUNT);
  });

  it("rejects a guessed ICD-10-CM code while the ICD-10-CM source is unpinned", () => {
    const reg = cloneRegistry();
    const record = recordOf(reg, "acne");
    record.systems.icd10cm.auditStatus = "UNIQUE_LEXICAL_CANDIDATE_REVIEW";
    record.systems.icd10cm.sourceStatus = "PENDING_OFFICIAL_SOURCE_PIN";
    record.systems.icd10cm.candidateCount = 1;
    record.systems.icd10cm.candidates = [icdCandidate("E11.9")];
    const provenanceValue = mockUnpinnedIcdProvenance();
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg, provenanceValue), provenanceValue });
    expect(hasCode(result, CROSSWALK_REASON_CODES.CANDIDATE_WITHOUT_PINNED_SOURCE)).toBe(true);
  });

  it("rejects a guessed SNOMED CT code while the licensed ingestion is pending", () => {
    const reg = cloneRegistry();
    const record = recordOf(reg, "acne");
    record.systems.snomedCtUs.candidates = ["609096000"];
    record.systems.snomedCtUs.candidateCount = 1;
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.CANDIDATE_WITHOUT_PINNED_SOURCE)).toBe(true);
  });

  it("rejects a malformed MONDO CURIE", () => {
    const reg = cloneRegistry();
    const record = recordOf(reg, "acne");
    record.systems.mondo.candidates[0].conceptId = "MONDO:1234";
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.SCHEMA_INVALID)).toBe(true);
    expect(record.systems.mondo.candidates[0].conceptId).not.toMatch(/^MONDO:\d{7}$/);
  });

  it("rejects a malformed ICD-10-CM identifier", () => {
    const reg = cloneRegistry();
    const record = recordOf(reg, "acne");
    record.systems.icd10cm.auditStatus = "UNIQUE_LEXICAL_CANDIDATE_REVIEW";
    record.systems.icd10cm.candidateCount = 1;
    record.systems.icd10cm.candidates = [icdCandidate("99999")];
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.SCHEMA_INVALID)).toBe(true);
  });

  it("rejects an ICD-10-CM candidate that is both header and billable", () => {
    const reg = cloneRegistry();
    const record = recordOf(reg, "acne");
    record.systems.icd10cm.auditStatus = "UNIQUE_LEXICAL_CANDIDATE_REVIEW";
    record.systems.icd10cm.candidateCount = 1;
    record.systems.icd10cm.candidates = [icdCandidate("E11.9", { isHeader: true, billable: true })];
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.SCHEMA_INVALID)).toBe(true);
  });

  it("rejects an ICD-10-CM auditStatus that contradicts the candidate count", () => {
    const reg = cloneRegistry();
    const record = recordOf(reg, "acne");
    record.systems.icd10cm.auditStatus = "AMBIGUOUS_LEXICAL_CANDIDATES";
    record.systems.icd10cm.candidateCount = 1;
    record.systems.icd10cm.candidates = [icdCandidate("E11.9")];
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.SCHEMA_INVALID)).toBe(true);
  });

  it("rejects a malformed SNOMED CT SCTID", () => {
    const reg = cloneRegistry();
    const record = recordOf(reg, "acne");
    record.systems.snomedCtUs.candidates = ["0123456789"];
    record.systems.snomedCtUs.candidateCount = 1;
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.SCHEMA_INVALID)).toBe(true);
  });

  it("rejects a self-asserted GRANTED approval and its invented reviewer", () => {
    const reg = cloneRegistry();
    const record = recordOf(reg, "acne");
    record.terminologyApproval = "GRANTED";
    record.reviewerDecision = "APPROVED";
    record.reviewedBy = "Dr. Invented";
    record.reviewedAt = "2026-12-17";
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.APPROVAL_NOT_PERMITTED)).toBe(true);
    expect(hasCode(result, CROSSWALK_REASON_CODES.SELF_ASSERTED_REVIEW)).toBe(true);
  });

  it("rejects runtimeEligible: true on any record", () => {
    const reg = cloneRegistry();
    const record = recordOf(reg, "abdominal-hernia");
    record.runtimeEligible = true;
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.RUNTIME_ELIGIBILITY_ASSERTED)).toBe(true);
  });

  it("rejects a duplicate scf_id at the schema layer", () => {
    const reg = cloneRegistry();
    reg.records.push(structuredClone(reg.records[0]));
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(result.ok).toBe(false);
    expect(result.issues.some((entry) => entry.message.toLowerCase().includes("duplicate"))).toBe(true);
  });

  it("rejects a registry identity the queue never produced", () => {
    const reg = cloneRegistry();
    recordOf(reg, "abdominal-hernia").scf_id = "aaaaaaaa";
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.IDENTITY_UNKNOWN)).toBe(true);
  });

  it("rejects a queue identity the registry dropped", () => {
    const reg = cloneRegistry();
    reg.records = reg.records.slice(0, -1);
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.IDENTITY_MISSING)).toBe(true);
  });

  it("rejects a queue whose rowCount drifted", () => {
    const result = run({ queueValue: { ...queue, rowCount: queue.rowCount - 1 } });
    expect(hasCode(result, CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH)).toBe(true);
  });

  it("rejects a promoted quarantined pointer", () => {
    const reg = cloneRegistry();
    const pointer = recordOf(reg, "skier-s-thumb");
    expect(pointer.runtimeEligible).toBe(false);
    pointer.runtimeEligible = true;
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.QUARANTINE_PROMOTION)).toBe(true);
  });

  it("rejects a quarantined pointer holding a granted approval", () => {
    const reg = cloneRegistry();
    const pointer = recordOf(reg, "tmj-dysfunction");
    pointer.terminologyApproval = "GRANTED";
    pointer.reviewerDecision = "APPROVED";
    pointer.reviewedBy = "Dr. Invented";
    pointer.reviewedAt = "2026-12-17";
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.QUARANTINE_PROMOTION)).toBe(true);
    expect(hasCode(result, CROSSWALK_REASON_CODES.APPROVAL_NOT_PERMITTED)).toBe(true);
  });

  it("rejects a FHIR Patient reference and SSN-shaped value in a record", () => {
    const reg = cloneRegistry();
    recordOf(reg, "abdominal-hernia").preferred_name = "Patient/123-45-6789";
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.PHI_PATTERN_PRESENT)).toBe(true);
  });

  it("rejects an email address in a record", () => {
    const reg = cloneRegistry();
    recordOf(reg, "abdominal-hernia").preferred_name = "someone@example.com";
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg) });
    expect(hasCode(result, CROSSWALK_REASON_CODES.PHI_PATTERN_PRESENT)).toBe(true);
  });

  it("keeps a governed reviewer from unlocking an approval in the unreviewed Step 4 registry", () => {
    const reg = cloneRegistry();
    const record = recordOf(reg, "acne");
    record.terminologyApproval = "GRANTED";
    record.reviewerDecision = "APPROVED";
    record.reviewedBy = "governed-reviewer-1";
    record.reviewedAt = "2026-12-17";
    const reviewers: GovernedTerminologyReviewer[] = [{
      reviewerId: "governed-reviewer-1",
      displayName: "A governed reviewer",
      credential: "Clinical terminologist",
      authoritySource: "checksum-pinned credential evidence",
      authorityEvidenceSha256: "a".repeat(64),
    }];
    const result = run({ registryValue: reg, manifestValue: rehashedManifest(reg), reviewers });
    // The reviewer is governed, so no SELF_ASSERTED_REVIEW — but Step 4 grants
    // nothing yet, so the approval itself is still rejected.
    expect(hasCode(result, CROSSWALK_REASON_CODES.SELF_ASSERTED_REVIEW)).toBe(false);
    expect(hasCode(result, CROSSWALK_REASON_CODES.APPROVAL_NOT_PERMITTED)).toBe(true);
  });
});
