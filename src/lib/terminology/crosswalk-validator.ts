/**
 * Phase 1 Step 4 — fail-closed validator for the clinical-terminology crosswalk
 * (SCF-P1-TERM-001 … 006).
 *
 * The Step 4 artifacts describe a crosswalk that has not been approved. This
 * module's job is to make sure nothing pretends otherwise. It mirrors the Step 4A
 * five-layer design (`src/lib/regulatory/diagnostic-code-validator.ts`): each
 * layer returns structured issues with reason codes, so a reviewer can see exactly
 * which gate stopped a candidate rather than guessing from a stack trace.
 *
 *   Layer 1  schema + digest integrity  — every artifact parses against its
 *            `.strict()` schema, and every byte hashes to what `manifest.json`
 *            publishes. A record edited by hand changes a digest.
 *   Layer 2  identity parity            — exactly one record per
 *            `docs/master-condition-queue.json` row: no missing, duplicate or
 *            unknown `scf_id`.
 *   Layer 3  source-pin enforcement     — no ICD-10-CM or SNOMED CT candidate may
 *            exist while that authority's source is PENDING. A code nobody can
 *            trace to a pinned release is a guess, and a guess is rejected here
 *            even if it happens to be clinically correct.
 *   Layer 4  approval + runtime gate    — no granted terminology or clinical
 *            approval, no `runtimeEligible: true`, no automated medical approval,
 *            and no reviewer decision unless an independent governed reviewer
 *            registry names that reviewer against checksum-pinned authority
 *            evidence. Self-assertion is not review.
 *   Layer 5  PHI / FHIR guard           — no `Patient/` reference, SSN-shaped
 *            value or email address anywhere in the emitted bytes.
 *   Layer 6  quarantine isolation       — a quarantined pointer stays a pointer:
 *            it may not be promoted, approved or given a candidate of its own.
 *
 * No clock, network or environment reads: the same rules run in CI, in a unit
 * test and in a review tool.
 */
import { createHash } from "node:crypto";

import {
  CROSSWALK_PHI_PATTERNS,
  crosswalkManifestSchema,
  crosswalkRegistrySchema,
  crosswalkReconciliationReportSchema,
  crosswalkSourceProvenanceSchema,
  issuesFromZod,
  ICD10CM_CODE_PATTERN,
  MONDO_CURIE_PATTERN,
  SNOMED_SCTID_PATTERN,
  type CrosswalkArtifactValidationIssue,
  type CrosswalkArtifactValidationResult,
  type CrosswalkManifest,
  type CrosswalkRegistry,
  type CrosswalkReconciliationReport,
  type CrosswalkSourceProvenance,
  type TerminologyAuthority,
} from "./schemas";

export const CROSSWALK_ARTIFACT_NAMES = [
  "crosswalk-registry.json",
  "manifest.json",
  "reconciliation-report.json",
  "source-provenance.json",
] as const;

export type CrosswalkArtifactName = (typeof CROSSWALK_ARTIFACT_NAMES)[number];

export const CROSSWALK_VALIDATION_LAYERS = {
  LAYER_1_SCHEMA_AND_DIGEST: "LAYER_1_SCHEMA_AND_DIGEST",
  LAYER_2_IDENTITY_PARITY: "LAYER_2_IDENTITY_PARITY",
  LAYER_3_SOURCE_PIN_ENFORCEMENT: "LAYER_3_SOURCE_PIN_ENFORCEMENT",
  LAYER_4_APPROVAL_AND_RUNTIME_GATE: "LAYER_4_APPROVAL_AND_RUNTIME_GATE",
  LAYER_5_PHI_GUARD: "LAYER_5_PHI_GUARD",
  LAYER_6_QUARANTINE_ISOLATION: "LAYER_6_QUARANTINE_ISOLATION",
} as const;

export type LayerCode = (typeof CROSSWALK_VALIDATION_LAYERS)[keyof typeof CROSSWALK_VALIDATION_LAYERS];

/** Reason codes each layer may emit; callers persist these in audit trails. */
export const CROSSWALK_REASON_CODES = {
  // Layer 1 — schema, digests and cross-artifact totals.
  SCHEMA_INVALID: "SCHEMA_INVALID",
  DIGEST_MISMATCH: "DIGEST_MISMATCH",
  ARTIFACT_COUNT_MISMATCH: "ARTIFACT_COUNT_MISMATCH",
  // Layer 2 — identity parity.
  IDENTITY_MISSING: "IDENTITY_MISSING",
  IDENTITY_UNKNOWN: "IDENTITY_UNKNOWN",
  IDENTITY_DUPLICATE: "IDENTITY_DUPLICATE",
  // Layer 3 — source-pin enforcement.
  CANDIDATE_WITHOUT_PINNED_SOURCE: "CANDIDATE_WITHOUT_PINNED_SOURCE",
  AUTHORITY_STATE_INCONSISTENT: "AUTHORITY_STATE_INCONSISTENT",
  CANDIDATE_FORMAT_INVALID: "CANDIDATE_FORMAT_INVALID",
  CANDIDATE_OUTSIDE_PINNED_SUBSET: "CANDIDATE_OUTSIDE_PINNED_SUBSET",
  // Layer 4 — approval and runtime gate.
  APPROVAL_NOT_PERMITTED: "APPROVAL_NOT_PERMITTED",
  SELF_ASSERTED_REVIEW: "SELF_ASSERTED_REVIEW",
  RUNTIME_ELIGIBILITY_ASSERTED: "RUNTIME_ELIGIBILITY_ASSERTED",
  AUTOMATED_MEDICAL_APPROVAL_ASSERTED: "AUTOMATED_MEDICAL_APPROVAL_ASSERTED",
  REVIEW_STATUS_ASSERTED: "REVIEW_STATUS_ASSERTED",
  // Layer 5 — PHI guard.
  PHI_PATTERN_PRESENT: "PHI_PATTERN_PRESENT",
  // Layer 6 — quarantine isolation.
  QUARANTINE_PROMOTION: "QUARANTINE_PROMOTION",
  QUARANTINE_POINTER_UNRESOLVED: "QUARANTINE_POINTER_UNRESOLVED",
  QUARANTINE_COUNT_MISMATCH: "QUARANTINE_COUNT_MISMATCH",
} as const;

export type ReasonCode = (typeof CROSSWALK_REASON_CODES)[keyof typeof CROSSWALK_REASON_CODES];

/**
 * A reviewer the project governs: a named person or body, the credential that
 * qualifies them, and the digest of the authority evidence that credential rests
 * on. A record may not invent its own reviewer — the reviewer has to already be
 * enrolled here, through its own reviewed change.
 */
export interface GovernedTerminologyReviewer {
  reviewerId: string;
  displayName: string;
  credential: string;
  /** Where the credential came from, stated so a reviewer can go and check it. */
  authoritySource: string;
  /** SHA-256 of the authority evidence this entry is keyed to. */
  authorityEvidenceSha256: string;
}

/**
 * The governed terminology-reviewer registry. It is deliberately empty: as of
 * Phase 1 Step 4 no qualified terminology reviewer has been enrolled, so no
 * approval in a Step 4 artifact can be backed by governed authority, and every
 * granted approval or reviewer decision the crosswalk contains is rejected.
 * Enrolling a reviewer is an owner decision recorded in its own reviewed change
 * with its own evidence digest — never inferred from the artifact that wants to
 * be approved.
 */
export const GOVERNED_TERMINOLOGY_REVIEWERS: readonly GovernedTerminologyReviewer[] = [];

/** The rows this validator checks the registry against. */
export interface MasterConditionQueueInput {
  rowCount?: number;
  rows: ReadonlyArray<{
    scf_id: string;
    hold_reason?: string | null;
    quarantine_pointer_for?: string | null;
  }>;
}

export type CrosswalkArtifactSetInput = {
  manifest: unknown;
  crosswalkRegistry: unknown;
  reconciliationReport: unknown;
  sourceProvenance: unknown;
  masterConditionQueue: MasterConditionQueueInput;
  /**
   * Raw artifact text, when the caller read it from disk. Digest checks hash this
   * when present; otherwise they hash the canonical re-serialization, which is the
   * exact form the builder writes.
   */
  artifactText?: Partial<Record<CrosswalkArtifactName, string>>;
  governedReviewers?: readonly GovernedTerminologyReviewer[];
};

export type CrosswalkLayerResult = {
  layer: LayerCode;
  ok: boolean;
  issues: CrosswalkArtifactValidationIssue[];
};

export type CrosswalkSetValidationResult = CrosswalkArtifactValidationResult & {
  layers: CrosswalkLayerResult[];
};

/** The one serialization rule the builder and `--check` both use. */
export function canonicalArtifactText(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

const byteCompare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function issue(
  artifact: string,
  path: string,
  code: ReasonCode,
  message: string,
): CrosswalkArtifactValidationIssue {
  return { artifact, path, code, message };
}

function summarize(ids: string[]): string {
  const shown = ids.slice(0, 8).join(", ");
  return ids.length > 8 ? `${shown}, … (${ids.length} total)` : shown;
}

/* ─── Layer 2: exact 1:1 identity parity with the Step 3 queue ───────────── */

export function validateIdentityParity(
  registry: CrosswalkRegistry,
  queue: MasterConditionQueueInput,
): CrosswalkArtifactValidationIssue[] {
  const issues: CrosswalkArtifactValidationIssue[] = [];
  const recordIds = registry.records.map((record) => record.scf_id);
  const recordSet = new Set(recordIds);
  if (recordSet.size !== recordIds.length) {
    issues.push(issue("crosswalk-registry.json", "records", CROSSWALK_REASON_CODES.IDENTITY_DUPLICATE,
      "The registry carries a scf_id more than once."));
  }
  const queueIds = queue.rows.map((row) => row.scf_id);
  const queueSet = new Set(queueIds);
  if (queueIds.length !== queueSet.size) {
    issues.push(issue("crosswalk-registry.json", "records", CROSSWALK_REASON_CODES.IDENTITY_DUPLICATE,
      "The master condition queue itself carries a duplicate scf_id."));
  }
  if (queue.rowCount !== undefined && queue.rowCount !== queueIds.length) {
    issues.push(issue("crosswalk-registry.json", "records", CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      `The queue declares rowCount ${queue.rowCount} but carries ${queueIds.length} rows.`));
  }
  const missing = [...queueSet].filter((id) => !recordSet.has(id)).sort(byteCompare);
  if (missing.length > 0) {
    issues.push(issue("crosswalk-registry.json", "records", CROSSWALK_REASON_CODES.IDENTITY_MISSING,
      `A catalog identity has no crosswalk record: ${summarize(missing)}.`));
  }
  const unknown = [...recordSet].filter((id) => !queueSet.has(id)).sort(byteCompare);
  if (unknown.length > 0) {
    issues.push(issue("crosswalk-registry.json", "records", CROSSWALK_REASON_CODES.IDENTITY_UNKNOWN,
      `A crosswalk record names an identity the queue never produced: ${summarize(unknown)}.`));
  }
  return issues;
}

/* ─── Layer 3: no candidate without a pinned official source ─────────────── */

export function validateSourcePins(
  registry: CrosswalkRegistry,
  provenance: CrosswalkSourceProvenance,
): CrosswalkArtifactValidationIssue[] {
  const issues: CrosswalkArtifactValidationIssue[] = [];
  const authority = new Map(provenance.authorities.map((entry) => [entry.terminology, entry]));
  const mondo = authority.get("MONDO");
  const icd10cm = authority.get("ICD10CM");
  const snomed = authority.get("SNOMED_CT_US");
  if (!mondo || !icd10cm || !snomed) {
    issues.push(issue("source-provenance.json", "authorities", CROSSWALK_REASON_CODES.AUTHORITY_STATE_INCONSISTENT,
      "source-provenance.json must state MONDO, ICD10CM and SNOMED_CT_US."));
    return issues;
  }

  const counts = { MONDO: 0, ICD10CM: 0, SNOMED_CT_US: 0 };
  for (const record of registry.records) {
    const blocks = [
      { terminology: "MONDO" as const, status: record.systems.mondo.sourceStatus, codes: record.systems.mondo.candidates.map((candidate) => candidate.conceptId) },
      { terminology: "ICD10CM" as const, status: record.systems.icd10cm.sourceStatus, codes: record.systems.icd10cm.candidates.map((candidate) => candidate.code) },
      { terminology: "SNOMED_CT_US" as const, status: record.systems.snomedCtUs.sourceStatus, codes: record.systems.snomedCtUs.candidates },
    ];
    for (const block of blocks) {
      counts[block.terminology] += block.codes.length;
      const entry = authority.get(block.terminology) as TerminologyAuthority;
      if (block.status !== entry.sourceStatus) {
        issues.push(issue("crosswalk-registry.json", `records.${record.scf_id}.systems.${block.terminology}.sourceStatus`,
          CROSSWALK_REASON_CODES.AUTHORITY_STATE_INCONSISTENT,
          `${block.terminology} is ${entry.sourceStatus} in source-provenance.json but ${block.status} on record ${record.scf_id}.`));
      }
      if (block.codes.length === 0) continue;
      if (entry.sourceStatus.startsWith("PENDING_")) {
        issues.push(issue("crosswalk-registry.json", `records.${record.scf_id}.systems.${block.terminology}.candidates`,
          CROSSWALK_REASON_CODES.CANDIDATE_WITHOUT_PINNED_SOURCE,
          `${block.terminology} carries ${block.codes.length} candidate(s) on ${record.scf_id} while its source is ${entry.sourceStatus}. Only a checksum-pinned official release may emit a candidate code (SCF-P1-TERM-001).`));
      }
      for (const code of block.codes) {
        const pattern = block.terminology === "MONDO" ? MONDO_CURIE_PATTERN
          : block.terminology === "ICD10CM" ? ICD10CM_CODE_PATTERN : SNOMED_SCTID_PATTERN;
        if (!pattern.test(code)) {
          issues.push(issue("crosswalk-registry.json", `records.${record.scf_id}.systems.${block.terminology}.candidates`,
            CROSSWALK_REASON_CODES.CANDIDATE_FORMAT_INVALID,
            `"${code}" is not a valid ${block.terminology} identifier.`));
        }
      }
    }
  }

  if (mondo.committedFiles.length === 0 && counts.MONDO > 0) {
    issues.push(issue("source-provenance.json", "authorities.MONDO.committedFiles",
      CROSSWALK_REASON_CODES.CANDIDATE_OUTSIDE_PINNED_SUBSET,
      `The registry carries ${counts.MONDO} MONDO candidate(s) with no committed pinned source file behind them.`));
  }
  for (const [terminology, entry] of [["MONDO", mondo], ["ICD10CM", icd10cm], ["SNOMED_CT_US", snomed]] as const) {
    if (entry.candidateCount !== counts[terminology]) {
      issues.push(issue("source-provenance.json", `authorities.${terminology}.candidateCount`,
        CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
        `${terminology} publishes ${entry.candidateCount} candidate(s) but the registry contains ${counts[terminology]}.`));
    }
  }
  return issues;
}

/* ─── ICD-10-CM pinned-block consistency (code grounding) ────────────────── */

export function validateIcd10cmConsistency(registry: CrosswalkRegistry): CrosswalkArtifactValidationIssue[] {
  const issues: CrosswalkArtifactValidationIssue[] = [];
  for (const record of registry.records) {
    const block = record.systems.icd10cm;
    const path = `records.${record.scf_id}.systems.icd10cm`;
    if (block.candidateCount !== block.candidates.length) {
      issues.push(issue("crosswalk-registry.json", `${path}.candidateCount`,
        CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
        `Record ${record.scf_id} publishes ${block.candidateCount} ICD-10-CM candidate(s) but carries ${block.candidates.length}.`));
    }
    const expectedStatus = block.candidates.length === 0
      ? "NO_EXACT_ICD10CM_MATCH"
      : block.candidates.length === 1
        ? "UNIQUE_LEXICAL_CANDIDATE_REVIEW"
        : "AMBIGUOUS_LEXICAL_CANDIDATES";
    if (block.auditStatus !== expectedStatus) {
      issues.push(issue("crosswalk-registry.json", `${path}.auditStatus`,
        CROSSWALK_REASON_CODES.AUTHORITY_STATE_INCONSISTENT,
        `Record ${record.scf_id} is audited as ${block.auditStatus} but carries ${block.candidates.length} candidate(s).`));
    }
    if (block.terminologyApproval !== "NOT_GRANTED") {
      issues.push(issue("crosswalk-registry.json", `${path}.terminologyApproval`,
        CROSSWALK_REASON_CODES.APPROVAL_NOT_PERMITTED,
        `Record ${record.scf_id} carries a granted ICD-10-CM approval. Step 4 grants nothing (SCF-P1-TERM-002).`));
    }
    const codes = block.candidates.map((candidate) => candidate.code);
    if (new Set(codes).size !== codes.length) {
      issues.push(issue("crosswalk-registry.json", `${path}.candidates`,
        CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
        `Record ${record.scf_id} carries the same ICD-10-CM code more than once.`));
    }
    const sorted = [...codes].sort(byteCompare);
    if (JSON.stringify(codes) !== JSON.stringify(sorted)) {
      issues.push(issue("crosswalk-registry.json", `${path}.candidates`,
        CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
        `Record ${record.scf_id} ICD-10-CM candidates must be sorted by code in byte order.`));
    }
    for (const candidate of block.candidates) {
      if (candidate.isHeader === candidate.billable) {
        issues.push(issue("crosswalk-registry.json", `${path}.candidates`,
          CROSSWALK_REASON_CODES.AUTHORITY_STATE_INCONSISTENT,
          `Record ${record.scf_id} candidate ${candidate.code} is not exactly one of header/billable.`));
      }
    }
  }
  return issues;
}

/* ─── Layer 4: approval and runtime gate, with a governed reviewer ────────── */

export function validateApprovalAndRuntimeGate(
  registry: CrosswalkRegistry,
  manifest: CrosswalkManifest,
  reconciliation: CrosswalkReconciliationReport,
  reviewers: readonly GovernedTerminologyReviewer[],
): CrosswalkArtifactValidationIssue[] {
  const issues: CrosswalkArtifactValidationIssue[] = [];
  const reviewerIds = new Set(reviewers.map((entry) => entry.reviewerId));
  let grantedApprovals = 0;
  let runtimeEligibleRecords = 0;
  let recordedDecisions = 0;

  for (const record of registry.records) {
    const approved = record.terminologyApproval !== "NOT_GRANTED" || record.clinicalApproval !== "NOT_GRANTED";
    if (approved) {
      grantedApprovals += 1;
      issues.push(issue("crosswalk-registry.json", `records.${record.scf_id}.terminologyApproval`,
        CROSSWALK_REASON_CODES.APPROVAL_NOT_PERMITTED,
        `Record ${record.scf_id} carries a granted approval. The unreviewed Step 4 crosswalk grants nothing (SCF-P1-TERM-002).`));
    }
    if (record.reviewerDecision !== null) {
      recordedDecisions += 1;
      if (record.reviewedBy === null || !reviewerIds.has(record.reviewedBy)) {
        issues.push(issue("crosswalk-registry.json", `records.${record.scf_id}.reviewedBy`,
          CROSSWALK_REASON_CODES.SELF_ASSERTED_REVIEW,
          `Record ${record.scf_id} records a ${record.reviewerDecision} decision from "${record.reviewedBy ?? "no reviewer"}", who is not in the governed reviewer registry. A reviewer is admitted by its own reviewed change with checksum-pinned authority evidence, never self-asserted.`));
      }
    }
    if (record.runtimeEligible !== false) {
      runtimeEligibleRecords += 1;
      issues.push(issue("crosswalk-registry.json", `records.${record.scf_id}.runtimeEligible`,
        CROSSWALK_REASON_CODES.RUNTIME_ELIGIBILITY_ASSERTED,
        `Record ${record.scf_id} is marked runtimeEligible. Nothing in the unreviewed Step 4 crosswalk may reach runtime.`));
    }
    for (const system of ["mondo", "icd10cm", "snomedCtUs"] as const) {
      if (record.systems[system].reviewStatus === "TERMINOLOGY_REVIEWED" && record.reviewerDecision === null) {
        issues.push(issue("crosswalk-registry.json", `records.${record.scf_id}.systems.${system}.reviewStatus`,
          CROSSWALK_REASON_CODES.REVIEW_STATUS_ASSERTED,
          `Record ${record.scf_id} claims ${system} was reviewed without recording a reviewer decision.`));
      }
    }
  }

  if (manifest.automatedMedicalApprovals !== 0) {
    issues.push(issue("manifest.json", "automatedMedicalApprovals",
      CROSSWALK_REASON_CODES.AUTOMATED_MEDICAL_APPROVAL_ASSERTED,
      `The manifest reports ${manifest.automatedMedicalApprovals} automated medical approval(s). Step 4 reports zero.`));
  }
  if (reconciliation.counts.grantedTerminologyOrClinicalApprovals !== grantedApprovals) {
    issues.push(issue("reconciliation-report.json", "counts.grantedTerminologyOrClinicalApprovals",
      CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      `The report claims ${reconciliation.counts.grantedTerminologyOrClinicalApprovals} granted approval(s) but the registry carries ${grantedApprovals}.`));
  }
  if (reconciliation.counts.runtimeEligibleRecords !== runtimeEligibleRecords) {
    issues.push(issue("reconciliation-report.json", "counts.runtimeEligibleRecords",
      CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      `The report claims ${reconciliation.counts.runtimeEligibleRecords} runtime-eligible record(s) but the registry carries ${runtimeEligibleRecords}.`));
  }
  if (reconciliation.counts.recordedReviewerDecisions !== recordedDecisions) {
    issues.push(issue("reconciliation-report.json", "counts.recordedReviewerDecisions",
      CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      `The report claims ${reconciliation.counts.recordedReviewerDecisions} reviewer decision(s) but the registry carries ${recordedDecisions}.`));
  }
  return issues;
}

/* ─── Layer 5: PHI and FHIR guard ────────────────────────────────────────── */

export function validatePhiGuard(texts: ReadonlyMap<CrosswalkArtifactName, string>): CrosswalkArtifactValidationIssue[] {
  const issues: CrosswalkArtifactValidationIssue[] = [];
  for (const [artifact, text] of texts) {
    for (const rule of CROSSWALK_PHI_PATTERNS) {
      if (rule.pattern.test(text)) {
        issues.push(issue(artifact, "PHI",
          CROSSWALK_REASON_CODES.PHI_PATTERN_PRESENT,
          `The ${artifact} text matches the ${rule.name} PHI pattern. No patient identifier belongs in a terminology artifact.`));
      }
    }
  }
  return issues;
}

/* ─── Layer 6: quarantine isolation ──────────────────────────────────────── */

export function validateQuarantineIsolation(
  registry: CrosswalkRegistry,
  queue: MasterConditionQueueInput,
): CrosswalkArtifactValidationIssue[] {
  const issues: CrosswalkArtifactValidationIssue[] = [];
  const pointers = registry.records.filter((record) => record.isQuarantinedPointer);
  const queuePointers = queue.rows.filter((row) => row.hold_reason === "QUARANTINED_POINTER_IDENTITY");
  if (pointers.length !== queuePointers.length) {
    issues.push(issue("crosswalk-registry.json", "records",
      CROSSWALK_REASON_CODES.QUARANTINE_COUNT_MISMATCH,
      `The registry marks ${pointers.length} quarantined pointer(s) but the queue names ${queuePointers.length}.`));
  }
  const ids = new Set(registry.records.map((record) => record.scf_id));
  for (const record of pointers) {
    if (record.quarantinePointerFor === null
      || record.quarantinePointerFor === record.scf_id
      || !ids.has(record.quarantinePointerFor)) {
      issues.push(issue("crosswalk-registry.json", `records.${record.scf_id}.quarantinePointerFor`,
        CROSSWALK_REASON_CODES.QUARANTINE_POINTER_UNRESOLVED,
        `Quarantined pointer ${record.scf_id} does not resolve to a different, existing catalog identity.`));
    }
    if (record.runtimeEligible !== false
      || record.terminologyApproval !== "NOT_GRANTED"
      || record.clinicalApproval !== "NOT_GRANTED"
      || record.reviewerDecision !== null
      || record.systems.mondo.candidates.length > 0) {
      issues.push(issue("crosswalk-registry.json", `records.${record.scf_id}`,
        CROSSWALK_REASON_CODES.QUARANTINE_PROMOTION,
        `Quarantined pointer ${record.scf_id} was promoted: a pointer may not be runtime-eligible, approved, reviewed or given candidate codes of its own.`));
    }
  }
  for (const record of registry.records) {
    if (!record.isQuarantinedPointer && record.quarantinePointerFor !== null) {
      issues.push(issue("crosswalk-registry.json", `records.${record.scf_id}.quarantinePointerFor`,
        CROSSWALK_REASON_CODES.QUARANTINE_POINTER_UNRESOLVED,
        `Record ${record.scf_id} names a quarantine pointer target without being marked as a quarantined pointer.`));
    }
  }
  return issues;
}

/* ─── The set validator ──────────────────────────────────────────────────── */

/** The pinned identity total the Step 3 queue must publish. */
export const CROSSWALK_QUEUE_ROW_COUNT = 819;

export function validateCrosswalkArtifactSet(input: CrosswalkArtifactSetInput): CrosswalkSetValidationResult {
  const reviewers = input.governedReviewers ?? GOVERNED_TERMINOLOGY_REVIEWERS;

  const manifestParse = crosswalkManifestSchema.safeParse(input.manifest);
  const registryParse = crosswalkRegistrySchema.safeParse(input.crosswalkRegistry);
  const reconciliationParse = crosswalkReconciliationReportSchema.safeParse(input.reconciliationReport);
  const provenanceParse = crosswalkSourceProvenanceSchema.safeParse(input.sourceProvenance);

  const schemaIssues = [
    ...issuesFromZod("manifest.json", manifestParse),
    ...issuesFromZod("crosswalk-registry.json", registryParse),
    ...issuesFromZod("reconciliation-report.json", reconciliationParse),
    ...issuesFromZod("source-provenance.json", provenanceParse),
  ];
  if (!manifestParse.success || !registryParse.success || !reconciliationParse.success || !provenanceParse.success) {
    return {
      ok: false,
      checkedArtifacts: [...CROSSWALK_ARTIFACT_NAMES],
      issues: schemaIssues,
      layers: [{ layer: CROSSWALK_VALIDATION_LAYERS.LAYER_1_SCHEMA_AND_DIGEST, ok: false, issues: schemaIssues }],
    };
  }

  const manifest = manifestParse.data;
  const registry = registryParse.data;
  const reconciliation = reconciliationParse.data;
  const provenance = provenanceParse.data;

  const layer1Issues: CrosswalkArtifactValidationIssue[] = [];
  const textByName = new Map<CrosswalkArtifactName, string>([
    ["crosswalk-registry.json", input.artifactText?.["crosswalk-registry.json"] ?? canonicalArtifactText(registry)],
    ["reconciliation-report.json", input.artifactText?.["reconciliation-report.json"] ?? canonicalArtifactText(reconciliation)],
    ["source-provenance.json", input.artifactText?.["source-provenance.json"] ?? canonicalArtifactText(provenance)],
    ["manifest.json", input.artifactText?.["manifest.json"] ?? canonicalArtifactText(manifest)],
  ]);

  for (const name of ["crosswalk-registry.json", "reconciliation-report.json", "source-provenance.json"] as const) {
    const text = textByName.get(name) as string;
    const digest = sha256Hex(text);
    if (digest !== manifest.artifacts[name].sha256) {
      layer1Issues.push(issue(name, "sha256", CROSSWALK_REASON_CODES.DIGEST_MISMATCH,
        `Regenerated digest ${digest} does not match the digest the manifest pins (${manifest.artifacts[name].sha256}).`));
    }
    const bytes = new TextEncoder().encode(text).length;
    if (bytes !== manifest.artifacts[name].bytes) {
      layer1Issues.push(issue(name, "bytes", CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
        `Regenerated byte length ${bytes} does not match the manifest's ${manifest.artifacts[name].bytes}.`));
    }
  }
  if (manifest.artifacts["crosswalk-registry.json"].entries !== registry.records.length) {
    layer1Issues.push(issue("manifest.json", "artifacts.crosswalk-registry.json.entries", CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      `The manifest pins ${manifest.artifacts["crosswalk-registry.json"].entries} records but the registry has ${registry.records.length}.`));
  }
  if (manifest.artifacts["reconciliation-report.json"].entries !== reconciliation.checks.length) {
    layer1Issues.push(issue("manifest.json", "artifacts.reconciliation-report.json.entries", CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      `The manifest pins ${manifest.artifacts["reconciliation-report.json"].entries} checks but the report has ${reconciliation.checks.length}.`));
  }
  if (manifest.artifacts["source-provenance.json"].entries !== provenance.authorities.length) {
    layer1Issues.push(issue("manifest.json", "artifacts.source-provenance.json.entries", CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      `The manifest pins ${manifest.artifacts["source-provenance.json"].entries} authorities but the provenance has ${provenance.authorities.length}.`));
  }
  for (const key of [
    "totalIdentities", "quarantinedPointers", "activeCatalogIdentities", "mondoCandidateLinks",
    "mondoDistinctConceptIds", "icd10cmCandidateLinks", "icd10cmDistinctCodes",
    "icd10cmHeaderCandidateLinks", "icd10cmBillableCandidateLinks",
    "snomedCtUsCandidateLinks",
    "grantedTerminologyOrClinicalApprovals", "recordedReviewerDecisions", "runtimeEligibleRecords",
  ] as const) {
    if (manifest.counts[key] !== reconciliation.counts[key]) {
      layer1Issues.push(issue("manifest.json", `counts.${key}`, CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
        `The manifest reports ${manifest.counts[key]} but the reconciliation report reports ${reconciliation.counts[key]}.`));
    }
  }
  if (JSON.stringify(manifest.counts.icd10cmAuditStatus) !== JSON.stringify(reconciliation.counts.icd10cmAuditStatus)) {
    layer1Issues.push(issue("manifest.json", "counts.icd10cmAuditStatus", CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      "The manifest and the reconciliation report disagree about the ICD-10-CM cohorts."));
  }
  if (JSON.stringify(manifest.counts.mondoAuditStatus) !== JSON.stringify(reconciliation.counts.mondoAuditStatus)) {
    layer1Issues.push(issue("manifest.json", "counts.mondoAuditStatus", CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      "The manifest and the reconciliation report disagree about the MONDO cohorts."));
  }

  const layer2Issues = validateIdentityParity(registry, input.masterConditionQueue);
  if (input.masterConditionQueue.rowCount !== undefined && input.masterConditionQueue.rowCount !== CROSSWALK_QUEUE_ROW_COUNT) {
    layer2Issues.push(issue("crosswalk-registry.json", "records", CROSSWALK_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      `The queue rowCount must be ${CROSSWALK_QUEUE_ROW_COUNT}, not ${input.masterConditionQueue.rowCount}.`));
  }
  const layer3Issues = [
    ...validateSourcePins(registry, provenance),
    ...validateIcd10cmConsistency(registry),
  ];
  const layer4Issues = validateApprovalAndRuntimeGate(registry, manifest, reconciliation, reviewers);
  const layer5Issues = validatePhiGuard(textByName);
  const layer6Issues = validateQuarantineIsolation(registry, input.masterConditionQueue);

  const layers: CrosswalkLayerResult[] = [
    { layer: CROSSWALK_VALIDATION_LAYERS.LAYER_1_SCHEMA_AND_DIGEST, ok: layer1Issues.length === 0, issues: layer1Issues },
    { layer: CROSSWALK_VALIDATION_LAYERS.LAYER_2_IDENTITY_PARITY, ok: layer2Issues.length === 0, issues: layer2Issues },
    { layer: CROSSWALK_VALIDATION_LAYERS.LAYER_3_SOURCE_PIN_ENFORCEMENT, ok: layer3Issues.length === 0, issues: layer3Issues },
    { layer: CROSSWALK_VALIDATION_LAYERS.LAYER_4_APPROVAL_AND_RUNTIME_GATE, ok: layer4Issues.length === 0, issues: layer4Issues },
    { layer: CROSSWALK_VALIDATION_LAYERS.LAYER_5_PHI_GUARD, ok: layer5Issues.length === 0, issues: layer5Issues },
    { layer: CROSSWALK_VALIDATION_LAYERS.LAYER_6_QUARANTINE_ISOLATION, ok: layer6Issues.length === 0, issues: layer6Issues },
  ];
  const issues = [...layer1Issues, ...layer2Issues, ...layer3Issues, ...layer4Issues, ...layer5Issues, ...layer6Issues];
  return { ok: issues.length === 0, checkedArtifacts: [...CROSSWALK_ARTIFACT_NAMES], issues, layers };
}

/** One line per issue, the form CI and review tooling print. */
export function formatCrosswalkValidationIssues(result: CrosswalkSetValidationResult): string {
  return result.issues
    .map((entry) => `${entry.artifact} ${entry.path} [${entry.code}]: ${entry.message}`)
    .join("\n");
}



