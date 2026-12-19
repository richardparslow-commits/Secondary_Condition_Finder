import { createHash } from "node:crypto";

import {
  step7CohortBatchesSchema,
  step7ManifestSchema,
  step7NoSuggestionPacketsFileSchema,
  step7ResearchLedgerSchema,
  type Step7CohortBatches,
  type Step7Manifest,
  type Step7NoSuggestionPacketsFile,
  type Step7ResearchLedger,
} from "./step7-schemas";

export const STEP7_ARTIFACT_DIR = "data/research/step7-no-suggestion-cohort";

export const STEP7_ARTIFACT_FILES = [
  "cohort-batches.json",
  "no-suggestion-packets.json",
  "research-ledger.json",
  "REVIEW-INDEX.md",
  "manifest.json",
] as const;

export type Step7ArtifactFileName = (typeof STEP7_ARTIFACT_FILES)[number];

export const STEP7_EXPECTED = Object.freeze({
  cohortCount: 245,
  researchableCount: 242,
  quarantinedPointerCount: 3,
  anchorTargetCount: 2,
  congenitalQTrapCount: 1,
  waveCount: 30,
  wave1Count: 7,
  minBatchSize: 5,
  maxBatchSize: 10,
  totalSuggestions: 0,
  openTodos: 481,
  governanceNotes: 198,
  exactLabelCandidates: 28,
  noExactLabelCandidates: 214,
  quarantinedRegulatoryStatusCount: 3,
  snomedCandidateCount: 0,
  automatedMedicalApprovals: 0,
  completedReviews: 0,
  enrolledReviewers: 0,
  authoredAndPromoted: 0,
  closedInsufficientEvidence: 0,
  closedScopeDisposition: 0,
  runtimeEligibleCount: 0,
});

export const STEP7_VALIDATION_LAYERS = {
  L1_ARTIFACT_INTEGRITY: "STEP7_L1_ARTIFACT_INTEGRITY",
  L2_COHORT_AND_WAVE_PARTITION: "STEP7_L2_COHORT_AND_WAVE_PARTITION",
  L3_CORPUS_TERMINOLOGY_AND_REGULATORY_GROUNDING:
    "STEP7_L3_CORPUS_TERMINOLOGY_AND_REGULATORY_GROUNDING",
  L4_APPROVAL_AND_RUNTIME_GATE: "STEP7_L4_APPROVAL_AND_RUNTIME_GATE",
  L5_QUARANTINE_DRAFT_AND_SNOMED_ISOLATION: "STEP7_L5_QUARANTINE_DRAFT_AND_SNOMED_ISOLATION",
  L6_PHI_AND_FHIR_GUARD: "STEP7_L6_PHI_AND_FHIR_GUARD",
} as const;

export type Step7ValidationLayer =
  (typeof STEP7_VALIDATION_LAYERS)[keyof typeof STEP7_VALIDATION_LAYERS];

export const STEP7_REASON_CODES = {
  SCHEMA_INVALID: "STEP7_SCHEMA_INVALID",
  MANIFEST_DIGEST_MISMATCH: "STEP7_MANIFEST_DIGEST_MISMATCH",
  INPUT_DIGEST_MISMATCH: "STEP7_INPUT_DIGEST_MISMATCH",
  UNDECLARED_FILE: "STEP7_UNDECLARED_FILE",
  MISSING_ARTIFACT: "STEP7_MISSING_ARTIFACT",
  COHORT_COUNT_MISMATCH: "STEP7_COHORT_COUNT_MISMATCH",
  WAVE_BOUNDS_VIOLATION: "STEP7_WAVE_BOUNDS_VIOLATION",
  DUPLICATE_SCF_ID: "STEP7_DUPLICATE_SCF_ID",
  WAVE_PACKET_MISMATCH: "STEP7_WAVE_PACKET_MISMATCH",
  WAVE1_PRIORITY_VIOLATION: "STEP7_WAVE1_PRIORITY_VIOLATION",
  COUNT_RECONCILIATION_MISMATCH: "STEP7_COUNT_RECONCILIATION_MISMATCH",
  UNGROUNDED_SCF_ID: "STEP7_UNGROUNDED_SCF_ID",
  KB_DIGEST_MISMATCH: "STEP7_KB_DIGEST_MISMATCH",
  TERMINOLOGY_GROUNDING_MISMATCH: "STEP7_TERMINOLOGY_GROUNDING_MISMATCH",
  REGULATORY_GROUNDING_MISMATCH: "STEP7_REGULATORY_GROUNDING_MISMATCH",
  CONGENITAL_Q_TRAP_MISSING: "STEP7_CONGENITAL_Q_TRAP_MISSING",
  APPROVAL_GRANTED_WITHOUT_AUTHORITY: "STEP7_APPROVAL_GRANTED_WITHOUT_AUTHORITY",
  RUNTIME_ELIGIBLE_VIOLATION: "STEP7_RUNTIME_ELIGIBLE_VIOLATION",
  UNENROLLED_REVIEWER_DECISION: "STEP7_UNENROLLED_REVIEWER_DECISION",
  LEDGER_NON_EMPTY_WITHOUT_REVIEWERS: "STEP7_LEDGER_NON_EMPTY_WITHOUT_REVIEWERS",
  QUARANTINE_ISOLATION_VIOLATION: "STEP7_QUARANTINE_ISOLATION_VIOLATION",
  DRAFT_OR_EMPTY_SUGGESTION_VIOLATION: "STEP7_DRAFT_OR_EMPTY_SUGGESTION_VIOLATION",
  LEAKED_TO_PUBLISHED_RUNTIME: "STEP7_LEAKED_TO_PUBLISHED_RUNTIME",
  SNOMED_ISOLATION_VIOLATION: "STEP7_SNOMED_ISOLATION_VIOLATION",
  PREMATURE_PROMOTION_VIOLATION: "STEP7_PREMATURE_PROMOTION_VIOLATION",
  PHI_OR_FHIR_PATTERN_DETECTED: "STEP7_PHI_OR_FHIR_PATTERN_DETECTED",
} as const;

export type Step7ReasonCode = (typeof STEP7_REASON_CODES)[keyof typeof STEP7_REASON_CODES];

export interface GovernedStep7Reviewer {
  reviewerId: string;
  role: "clinical" | "terminology" | "regulatory";
  authorityEvidenceSha256: string;
}

/**
 * Intentionally empty until qualified human reviewers are formally enrolled via
 * a separately reviewed governance change with checksum-pinned authority evidence.
 */
export const GOVERNED_STEP7_REVIEWERS: readonly GovernedStep7Reviewer[] = [];

export interface Step7ValidationIssue {
  layer: Step7ValidationLayer;
  reasonCode: Step7ReasonCode;
  message: string;
  path?: string;
}

export interface Step7LayerResult {
  layer: Step7ValidationLayer;
  passed: boolean;
  issues: Step7ValidationIssue[];
}

export interface Step7CrosswalkSnapshot {
  isQuarantinedPointer: boolean;
  quarantinePointerFor: string | null;
  mondoAuditStatus: string;
  mondoCandidateIds: readonly string[];
  icd10cmAuditStatus: string;
  icd10cmCandidateCodes: readonly string[];
}

export interface Step7ArtifactSetInput {
  files: ReadonlyMap<string, string>;
  expectedInputDigests: Readonly<Record<string, string>>;
  expectedKbDigests: Readonly<Record<string, string>>;
  knownNoSuggestionScfIds: ReadonlySet<string>;
  publishedRuntimeScfIds: ReadonlySet<string>;
  crosswalkByScfId: ReadonlyMap<string, Step7CrosswalkSnapshot>;
  step4bCandidateStatusByScfId: ReadonlyMap<string, string>;
  enrolledReviewers?: readonly GovernedStep7Reviewer[];
}

export interface Step7SetValidationResult {
  passed: boolean;
  layers: Step7LayerResult[];
  issues: Step7ValidationIssue[];
}

const PHI_AND_FHIR_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: "SSN", regex: /\b\d{3}-\d{2}-\d{4}\b/ },
  { label: "MRN", regex: /\bMRN\s*[:#]\s*[A-Za-z0-9-]{3,}/i },
  { label: "DOB", regex: /\bDOB\s*[:=]\s*\d{1,4}[-/]\d{1,2}[-/]\d{1,4}/i },
  {
    label: "FHIR_RESOURCE_PATH",
    regex: /\b(Patient|Condition|Observation|Encounter|MedicationRequest|DiagnosticReport)\/[A-Za-z0-9._-]+/,
  },
  { label: "EMAIL", regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
];

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function canonicalStep7Text(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function parseJsonSafe(raw: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(raw) as unknown };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function arraysEqual(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

function checkGovernanceFields(
  target: {
    clinicalApproval: string;
    terminologyApproval: string;
    regulatoryApproval: string;
    automatedMedicalApprovals?: number;
    runtimeEligible: boolean;
  },
  path: string,
  issues: Step7ValidationIssue[],
): void {
  const autoCount = target.automatedMedicalApprovals ?? 0;
  if (
    target.clinicalApproval !== "NOT_GRANTED" ||
    target.terminologyApproval !== "NOT_GRANTED" ||
    target.regulatoryApproval !== "NOT_GRANTED" ||
    autoCount !== 0
  ) {
    issues.push({
      layer: STEP7_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
      reasonCode: STEP7_REASON_CODES.APPROVAL_GRANTED_WITHOUT_AUTHORITY,
      path,
      message: `${path} asserts granted or automated approval without governed authority.`,
    });
  }
  if (target.runtimeEligible !== false) {
    issues.push({
      layer: STEP7_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
      reasonCode: STEP7_REASON_CODES.RUNTIME_ELIGIBLE_VIOLATION,
      path,
      message: `${path} sets runtimeEligible=true on an unapproved Step 7 research artifact.`,
    });
  }
}

export function validateStep7NoSuggestionArtifactSet(
  input: Step7ArtifactSetInput,
): Step7SetValidationResult {
  const reviewers = input.enrolledReviewers ?? GOVERNED_STEP7_REVIEWERS;
  const reviewerIds = new Set(reviewers.map((r) => r.reviewerId));

  const l1Issues: Step7ValidationIssue[] = [];
  const l2Issues: Step7ValidationIssue[] = [];
  const l3Issues: Step7ValidationIssue[] = [];
  const l4Issues: Step7ValidationIssue[] = [];
  const l5Issues: Step7ValidationIssue[] = [];
  const l6Issues: Step7ValidationIssue[] = [];

  // Layer 1: Artifact integrity, Zod schemas, output digests, and pinned input digests
  const declaredSet = new Set<string>(STEP7_ARTIFACT_FILES);
  for (const rel of input.files.keys()) {
    if (!declaredSet.has(rel)) {
      l1Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP7_REASON_CODES.UNDECLARED_FILE,
        path: rel,
        message: `Undeclared file in Step 7 research artifact set: ${rel}`,
      });
    }
  }
  for (const reqFile of STEP7_ARTIFACT_FILES) {
    if (!input.files.has(reqFile)) {
      l1Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP7_REASON_CODES.MISSING_ARTIFACT,
        path: reqFile,
        message: `Missing required Step 7 research artifact: ${reqFile}`,
      });
    }
  }

  const parseAndValidate = <T>(
    fileName: Step7ArtifactFileName,
    schema: {
      safeParse: (
        v: unknown,
      ) => { success: true; data: T } | { success: false; error: { message: string } };
    },
  ): T | null => {
    const raw = input.files.get(fileName);
    if (raw === undefined) return null;
    const parsedJson = parseJsonSafe(raw);
    if (!parsedJson.ok) {
      l1Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP7_REASON_CODES.SCHEMA_INVALID,
        path: fileName,
        message: `Invalid JSON in ${fileName}: ${parsedJson.error}`,
      });
      return null;
    }
    const validated = schema.safeParse(parsedJson.value);
    if (!validated.success) {
      l1Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP7_REASON_CODES.SCHEMA_INVALID,
        path: fileName,
        message: `Schema failure in ${fileName}: ${validated.error.message}`,
      });
      return null;
    }
    return validated.data;
  };

  const batchesDoc: Step7CohortBatches | null = parseAndValidate(
    "cohort-batches.json",
    step7CohortBatchesSchema,
  );
  const packetsDoc: Step7NoSuggestionPacketsFile | null = parseAndValidate(
    "no-suggestion-packets.json",
    step7NoSuggestionPacketsFileSchema,
  );
  const ledgerDoc: Step7ResearchLedger | null = parseAndValidate(
    "research-ledger.json",
    step7ResearchLedgerSchema,
  );
  const manifestDoc: Step7Manifest | null = parseAndValidate(
    "manifest.json",
    step7ManifestSchema,
  );

  if (manifestDoc) {
    for (const name of STEP7_ARTIFACT_FILES) {
      if (name === "manifest.json") continue;
      const expectedSha = manifestDoc.outputs[name];
      if (!expectedSha) {
        l1Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP7_REASON_CODES.MANIFEST_DIGEST_MISMATCH,
          path: `manifest.json#outputs.${name}`,
          message: `Manifest is missing output digest for ${name}.`,
        });
        continue;
      }
      const content = input.files.get(name);
      if (content === undefined) {
        l1Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP7_REASON_CODES.MISSING_ARTIFACT,
          path: name,
          message: `Manifest declares ${name} but content is absent.`,
        });
        continue;
      }
      const actualSha = sha256Hex(content);
      if (actualSha !== expectedSha) {
        l1Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP7_REASON_CODES.MANIFEST_DIGEST_MISMATCH,
          path: name,
          message: `Digest mismatch for ${name}: manifest=${expectedSha}, actual=${actualSha}.`,
        });
      }
    }

    for (const [key, expectedSha] of Object.entries(input.expectedInputDigests)) {
      const manifestSha = manifestDoc.inputs[key];
      if (manifestSha !== expectedSha) {
        l1Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP7_REASON_CODES.INPUT_DIGEST_MISMATCH,
          path: `manifest.json#inputs.${key}`,
          message: `Pinned input digest drift for ${key}: manifest=${manifestSha ?? "missing"}, disk=${expectedSha}.`,
        });
      }
    }

    const sortedKbDigests: Record<string, string> = {};
    for (const key of Object.keys(input.expectedKbDigests).sort()) {
      sortedKbDigests[key] = input.expectedKbDigests[key];
    }
    const expectedKbCount = Object.keys(sortedKbDigests).length;
    const expectedKbDigestsSha = sha256Hex(canonicalStep7Text(sortedKbDigests));
    if (
      manifestDoc.kbFileCount !== expectedKbCount ||
      manifestDoc.kbDigestsSha256 !== expectedKbDigestsSha
    ) {
      l1Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP7_REASON_CODES.INPUT_DIGEST_MISMATCH,
        path: "manifest.json#kbDigestsSha256",
        message: `KB digest rollup mismatch: manifest=(count=${manifestDoc.kbFileCount}, sha=${manifestDoc.kbDigestsSha256}), expected=(count=${expectedKbCount}, sha=${expectedKbDigestsSha}).`,
      });
    }
  }

  // Layer 2: Cohort partitioning, [5, 10] wave bounds, and array-derived count reconciliation
  if (batchesDoc && packetsDoc && manifestDoc) {
    if (
      batchesDoc.counts.totalNoSuggestionConditions !== STEP7_EXPECTED.cohortCount ||
      batchesDoc.counts.researchableConditions !== STEP7_EXPECTED.researchableCount ||
      batchesDoc.counts.quarantinedPointers !== STEP7_EXPECTED.quarantinedPointerCount ||
      packetsDoc.counts.conditions !== STEP7_EXPECTED.cohortCount ||
      packetsDoc.packets.length !== STEP7_EXPECTED.cohortCount ||
      manifestDoc.counts.totalNoSuggestionConditions !== STEP7_EXPECTED.cohortCount
    ) {
      l2Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP7_REASON_CODES.COHORT_COUNT_MISMATCH,
        message: `Expected ${STEP7_EXPECTED.cohortCount} total (${STEP7_EXPECTED.researchableCount} researchable + ${STEP7_EXPECTED.quarantinedPointerCount} quarantined) across all artifacts.`,
      });
    }

    const [minBatch, maxBatch] = batchesDoc.sizingBasis.recommendedBatchRange;
    if (
      batchesDoc.waves.length !== STEP7_EXPECTED.waveCount ||
      batchesDoc.counts.waves !== STEP7_EXPECTED.waveCount ||
      manifestDoc.counts.waves !== STEP7_EXPECTED.waveCount ||
      minBatch !== STEP7_EXPECTED.minBatchSize ||
      maxBatch !== STEP7_EXPECTED.maxBatchSize
    ) {
      l2Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP7_REASON_CODES.WAVE_BOUNDS_VIOLATION,
        message: `Expected ${STEP7_EXPECTED.waveCount} active research waves within [${STEP7_EXPECTED.minBatchSize}, ${STEP7_EXPECTED.maxBatchSize}].`,
      });
    }

    const membership = new Map<string, string>();
    for (const id of batchesDoc.quarantineHold.scfIds) {
      if (membership.has(id)) {
        l2Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP7_REASON_CODES.DUPLICATE_SCF_ID,
          path: "cohort-batches.json#quarantineHold",
          message: `Duplicate scfId "${id}" in quarantineHold.`,
        });
      }
      membership.set(id, "QUARANTINE-HOLD");
    }
    if (batchesDoc.quarantineHold.conditionCount !== batchesDoc.quarantineHold.scfIds.length) {
      l2Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP7_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
        path: "cohort-batches.json#quarantineHold",
        message: "quarantineHold.conditionCount does not match quarantineHold.scfIds.length.",
      });
    }

    for (const w of batchesDoc.waves) {
      if (
        w.conditionCount !== w.scfIds.length ||
        w.conditionCount < minBatch ||
        w.conditionCount > maxBatch
      ) {
        l2Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP7_REASON_CODES.WAVE_BOUNDS_VIOLATION,
          path: `cohort-batches.json#${w.waveId}`,
          message: `Wave ${w.waveId} count (${w.conditionCount}, ids=${w.scfIds.length}) violates [${minBatch}, ${maxBatch}].`,
        });
      }
      for (const id of w.scfIds) {
        if (membership.has(id)) {
          l2Issues.push({
            layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
            reasonCode: STEP7_REASON_CODES.DUPLICATE_SCF_ID,
            path: `cohort-batches.json#${w.waveId}`,
            message: `Duplicate scfId "${id}" across Step 7 cohorts.`,
          });
        }
        membership.set(id, w.waveId);
      }
    }

    const packetIds = new Set<string>();
    let aggResearchable = 0;
    let aggQuarantined = 0;
    let aggAnchors = 0;
    let aggQTraps = 0;
    let aggSuggestions = 0;
    let aggTodos = 0;
    let aggGovNotes = 0;
    let aggExactReg = 0;
    let aggNoExactReg = 0;
    let aggQuarReg = 0;
    let aggSnomed = 0;
    let wave1Seen = 0;

    for (const p of packetsDoc.packets) {
      if (packetIds.has(p.scfId)) {
        l2Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP7_REASON_CODES.DUPLICATE_SCF_ID,
          path: `no-suggestion-packets.json#${p.scfId}`,
          message: `Duplicate packet scfId: ${p.scfId}`,
        });
      }
      packetIds.add(p.scfId);

      const expectedWave = membership.get(p.scfId);
      if (expectedWave !== p.waveId) {
        l2Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP7_REASON_CODES.WAVE_PACKET_MISMATCH,
          path: `no-suggestion-packets.json#${p.scfId}`,
          message: `Packet ${p.scfId} waveId="${p.waveId}" does not match cohort-batches assignment="${expectedWave ?? "missing"}".`,
        });
      }

      // Derive every per-packet summary count directly from its actual arrays
      const derivedTodos = p.openTodos.length;
      const derivedGovNotes = p.governanceNotes.length;
      const derivedMondoCount = p.terminology.mondoCandidateIds.length;
      const derivedIcdCount = p.terminology.icd10cmCandidateCodes.length;
      if (
        p.openTodoCount !== derivedTodos ||
        p.governanceNoteCount !== derivedGovNotes ||
        p.terminology.mondoCandidateCount !== derivedMondoCount ||
        p.terminology.icd10cmCandidateCount !== derivedIcdCount
      ) {
        l2Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP7_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
          path: `no-suggestion-packets.json#${p.scfId}`,
          message: `Packet ${p.scfId} summary counts do not match actual arrays (todos=${derivedTodos}, govNotes=${derivedGovNotes}, mondo=${derivedMondoCount}, icd10cm=${derivedIcdCount}).`,
        });
      }

      const isQTrap = p.riskFlags.includes("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL");
      if (
        !p.isQuarantinedPointer &&
        (p.graphAnchorRole !== "NOT_ANCHORED" || isQTrap) &&
        p.waveId !== "WAVE-01"
      ) {
        l2Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP7_REASON_CODES.WAVE1_PRIORITY_VIOLATION,
          path: `no-suggestion-packets.json#${p.scfId}`,
          message: `Priority anchor or congenital Q-code trap ${p.scfId} must be assigned to WAVE-01 (got ${p.waveId}).`,
        });
      }
      if (p.waveId === "WAVE-01") wave1Seen += 1;

      if (p.isQuarantinedPointer) aggQuarantined += 1;
      else aggResearchable += 1;
      if (p.graphAnchorRole === "ANCHOR_TARGET") aggAnchors += 1;
      if (isQTrap) aggQTraps += 1;
      aggSuggestions += p.suggestionCount;
      aggTodos += derivedTodos;
      aggGovNotes += derivedGovNotes;
      if (p.regulatoryCandidateStatus === "EXACT_LABEL_CANDIDATES") aggExactReg += 1;
      if (p.regulatoryCandidateStatus === "NO_EXACT_LABEL_CANDIDATE") aggNoExactReg += 1;
      if (p.regulatoryCandidateStatus === "QUARANTINED_POINTER") aggQuarReg += 1;
      aggSnomed += p.terminology.snomedCtUs.candidateCount;
    }

    if (
      membership.size !== packetIds.size ||
      [...membership.keys()].some((id) => !packetIds.has(id))
    ) {
      l2Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP7_REASON_CODES.WAVE_PACKET_MISMATCH,
        message: "scfIds in cohort-batches.json and no-suggestion-packets.json do not match 1:1.",
      });
    }

    if (
      wave1Seen !== STEP7_EXPECTED.wave1Count ||
      batchesDoc.counts.wave1Conditions !== STEP7_EXPECTED.wave1Count ||
      manifestDoc.counts.wave1Conditions !== STEP7_EXPECTED.wave1Count
    ) {
      l2Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP7_REASON_CODES.WAVE1_PRIORITY_VIOLATION,
        message: `Expected exactly ${STEP7_EXPECTED.wave1Count} Wave 1 conditions (saw ${wave1Seen}).`,
      });
    }

    const derivedMinWave =
      batchesDoc.waves.length > 0 ? Math.min(...batchesDoc.waves.map((w) => w.scfIds.length)) : 0;
    const derivedMaxWave =
      batchesDoc.waves.length > 0 ? Math.max(...batchesDoc.waves.map((w) => w.scfIds.length)) : 0;

    if (
      aggResearchable !== STEP7_EXPECTED.researchableCount ||
      aggQuarantined !== STEP7_EXPECTED.quarantinedPointerCount ||
      aggAnchors !== STEP7_EXPECTED.anchorTargetCount ||
      aggQTraps !== STEP7_EXPECTED.congenitalQTrapCount ||
      aggSuggestions !== STEP7_EXPECTED.totalSuggestions ||
      aggTodos !== STEP7_EXPECTED.openTodos ||
      aggGovNotes !== STEP7_EXPECTED.governanceNotes ||
      aggExactReg !== STEP7_EXPECTED.exactLabelCandidates ||
      aggNoExactReg !== STEP7_EXPECTED.noExactLabelCandidates ||
      aggQuarReg !== STEP7_EXPECTED.quarantinedRegulatoryStatusCount ||
      aggSnomed !== STEP7_EXPECTED.snomedCandidateCount ||
      batchesDoc.counts.minWaveSize !== derivedMinWave ||
      batchesDoc.counts.maxWaveSize !== derivedMaxWave ||
      packetsDoc.counts.researchableConditions !== aggResearchable ||
      packetsDoc.counts.quarantinedPointers !== aggQuarantined ||
      packetsDoc.counts.anchorTargets !== aggAnchors ||
      packetsDoc.counts.congenitalQTraps !== aggQTraps ||
      packetsDoc.counts.authoredSuggestions !== aggSuggestions ||
      packetsDoc.counts.openTodos !== aggTodos ||
      packetsDoc.counts.governanceNotes !== aggGovNotes ||
      packetsDoc.counts.exactLabelCandidates !== aggExactReg ||
      packetsDoc.counts.noExactLabelCandidates !== aggNoExactReg ||
      packetsDoc.counts.quarantinedRegulatoryStatus !== aggQuarReg ||
      packetsDoc.counts.snomedCandidates !== aggSnomed ||
      manifestDoc.counts.researchableConditions !== aggResearchable ||
      manifestDoc.counts.quarantinedPointers !== aggQuarantined ||
      manifestDoc.counts.anchorTargets !== aggAnchors ||
      manifestDoc.counts.congenitalQTraps !== aggQTraps ||
      manifestDoc.counts.authoredSuggestions !== aggSuggestions ||
      manifestDoc.counts.openTodos !== aggTodos ||
      manifestDoc.counts.governanceNotes !== aggGovNotes ||
      manifestDoc.counts.exactLabelCandidates !== aggExactReg ||
      manifestDoc.counts.noExactLabelCandidates !== aggNoExactReg ||
      manifestDoc.counts.quarantinedRegulatoryStatus !== aggQuarReg ||
      manifestDoc.counts.snomedCandidates !== aggSnomed
    ) {
      l2Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP7_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
        message: `Aggregate array-derived counts drifted from pinned Step 7 baseline (researchable=${aggResearchable}, quarantined=${aggQuarantined}, todos=${aggTodos}, govNotes=${aggGovNotes}, suggestions=${aggSuggestions}).`,
      });
    }
  }

  // Layer 3: Corpus, KB digest, crosswalk terminology, and Step 4B regulatory grounding
  if (packetsDoc) {
    let sawQTrapOnAcquiredSyndactyly = false;

    for (const p of packetsDoc.packets) {
      if (!input.knownNoSuggestionScfIds.has(p.scfId)) {
        l3Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L3_CORPUS_TERMINOLOGY_AND_REGULATORY_GROUNDING,
          reasonCode: STEP7_REASON_CODES.UNGROUNDED_SCF_ID,
          path: `no-suggestion-packets.json#${p.scfId}`,
          message: `Packet references scfId "${p.scfId}" not present in master-condition-queue no_suggestion cohort.`,
        });
      }

      const expectedKbSha = input.expectedKbDigests[p.scfId];
      if (!expectedKbSha || p.kbFileSha256 !== expectedKbSha) {
        l3Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L3_CORPUS_TERMINOLOGY_AND_REGULATORY_GROUNDING,
          reasonCode: STEP7_REASON_CODES.KB_DIGEST_MISMATCH,
          path: `no-suggestion-packets.json#${p.scfId}`,
          message: `KB file SHA-256 mismatch for ${p.scfId}: packet=${p.kbFileSha256}, disk=${expectedKbSha ?? "missing"}.`,
        });
      }

      const cw = input.crosswalkByScfId.get(p.scfId);
      if (
        !cw ||
        cw.isQuarantinedPointer !== p.isQuarantinedPointer ||
        cw.quarantinePointerFor !== p.quarantinePointerFor ||
        cw.mondoAuditStatus !== p.terminology.mondoAuditStatus ||
        !arraysEqual(cw.mondoCandidateIds, p.terminology.mondoCandidateIds) ||
        cw.icd10cmAuditStatus !== p.terminology.icd10cmAuditStatus ||
        !arraysEqual(cw.icd10cmCandidateCodes, p.terminology.icd10cmCandidateCodes)
      ) {
        l3Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L3_CORPUS_TERMINOLOGY_AND_REGULATORY_GROUNDING,
          reasonCode: STEP7_REASON_CODES.TERMINOLOGY_GROUNDING_MISMATCH,
          path: `no-suggestion-packets.json#${p.scfId}`,
          message: `Crosswalk terminology metadata mismatch for ${p.scfId}.`,
        });
      }

      const expectedReg = input.step4bCandidateStatusByScfId.get(p.scfId);
      if (!expectedReg || p.regulatoryCandidateStatus !== expectedReg) {
        l3Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L3_CORPUS_TERMINOLOGY_AND_REGULATORY_GROUNDING,
          reasonCode: STEP7_REASON_CODES.REGULATORY_GROUNDING_MISMATCH,
          path: `no-suggestion-packets.json#${p.scfId}`,
          message: `Step 4B regulatory candidate status mismatch for ${p.scfId}: packet=${p.regulatoryCandidateStatus}, step4b=${expectedReg ?? "missing"}.`,
        });
      }

      if (
        p.scfId === "acquired-syndactyly" &&
        p.riskFlags.includes("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL")
      ) {
        sawQTrapOnAcquiredSyndactyly = true;
      }
    }

    if (!sawQTrapOnAcquiredSyndactyly) {
      l3Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L3_CORPUS_TERMINOLOGY_AND_REGULATORY_GROUNDING,
        reasonCode: STEP7_REASON_CODES.CONGENITAL_Q_TRAP_MISSING,
        message: "acquired-syndactyly congenital Q-code trap flag is missing from Step 7 packets.",
      });
    }
  }

  // Layer 4: Governance, approval authority, runtime eligibility, and reviewer enrollment gate
  if (manifestDoc) checkGovernanceFields(manifestDoc, "manifest.json", l4Issues);
  if (batchesDoc) checkGovernanceFields(batchesDoc, "cohort-batches.json", l4Issues);
  if (packetsDoc) {
    checkGovernanceFields(packetsDoc, "no-suggestion-packets.json", l4Issues);
    for (const p of packetsDoc.packets) {
      checkGovernanceFields(p, `no-suggestion-packets.json#${p.scfId}`, l4Issues);
      if (p.reviewDisposition !== null && !reviewerIds.has(p.reviewDisposition.reviewerId)) {
        l4Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
          reasonCode: STEP7_REASON_CODES.UNENROLLED_REVIEWER_DECISION,
          path: `no-suggestion-packets.json#${p.scfId}`,
          message: `Unenrolled reviewerId "${p.reviewDisposition.reviewerId}" asserted disposition on ${p.scfId}.`,
        });
      }
    }
  }
  if (ledgerDoc) {
    checkGovernanceFields(ledgerDoc, "research-ledger.json", l4Issues);
    for (const entry of ledgerDoc.entries) {
      if (!reviewerIds.has(entry.reviewerId)) {
        l4Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
          reasonCode: STEP7_REASON_CODES.UNENROLLED_REVIEWER_DECISION,
          path: `research-ledger.json#${entry.scfId}`,
          message: `Unenrolled reviewerId "${entry.reviewerId}" present in research-ledger.json.`,
        });
      }
    }
    if (
      reviewers.length === 0 &&
      (ledgerDoc.completedReviews !== 0 ||
        ledgerDoc.enrolledReviewers !== 0 ||
        ledgerDoc.closedInsufficientEvidence !== 0 ||
        ledgerDoc.closedScopeDisposition !== 0 ||
        ledgerDoc.entries.length !== 0)
    ) {
      l4Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
        reasonCode: STEP7_REASON_CODES.LEDGER_NON_EMPTY_WITHOUT_REVIEWERS,
        path: "research-ledger.json",
        message: "Research ledger reports reviews while GOVERNED_STEP7_REVIEWERS is empty.",
      });
    }
  }

  // Layer 5: Quarantine pointer isolation, draft/empty-suggestion lock, published-runtime & SNOMED isolation
  if (batchesDoc) {
    if (
      batchesDoc.quarantineHold.authoringAllowed !== false ||
      batchesDoc.quarantineHold.allowedActions.length !== 1 ||
      batchesDoc.quarantineHold.allowedActions[0] !== "HOLD_QUARANTINED_POINTER"
    ) {
      l5Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L5_QUARANTINE_DRAFT_AND_SNOMED_ISOLATION,
        reasonCode: STEP7_REASON_CODES.QUARANTINE_ISOLATION_VIOLATION,
        path: "cohort-batches.json#quarantineHold",
        message: "quarantineHold broke HOLD_QUARANTINED_POINTER / authoringAllowed=false isolation.",
      });
    }
  }
  if (packetsDoc) {
    for (const p of packetsDoc.packets) {
      if (p.draftFlag !== true || p.suggestionCount !== 0) {
        l5Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L5_QUARANTINE_DRAFT_AND_SNOMED_ISOLATION,
          reasonCode: STEP7_REASON_CODES.DRAFT_OR_EMPTY_SUGGESTION_VIOLATION,
          path: `no-suggestion-packets.json#${p.scfId}`,
          message: `Packet ${p.scfId} violated draftFlag=true / suggestionCount=0 invariant.`,
        });
      }
      if (input.publishedRuntimeScfIds.has(p.scfId)) {
        l5Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L5_QUARANTINE_DRAFT_AND_SNOMED_ISOLATION,
          reasonCode: STEP7_REASON_CODES.LEAKED_TO_PUBLISHED_RUNTIME,
          path: `no-suggestion-packets.json#${p.scfId}`,
          message: `Step 7 no_suggestion condition ${p.scfId} is present in publishedRuntimeScfIds.`,
        });
      }
      if (p.isQuarantinedPointer) {
        if (
          p.waveId !== "QUARANTINE-HOLD" ||
          p.authoringAllowed !== false ||
          p.allowedActions.length !== 1 ||
          p.allowedActions[0] !== "HOLD_QUARANTINED_POINTER" ||
          !p.riskFlags.includes("QUARANTINED_POINTER_DO_NOT_AUTHOR") ||
          !p.quarantine ||
          p.quarantine.status !== "pointer" ||
          p.quarantine.canonicalId !== p.quarantinePointerFor
        ) {
          l5Issues.push({
            layer: STEP7_VALIDATION_LAYERS.L5_QUARANTINE_DRAFT_AND_SNOMED_ISOLATION,
            reasonCode: STEP7_REASON_CODES.QUARANTINE_ISOLATION_VIOLATION,
            path: `no-suggestion-packets.json#${p.scfId}`,
            message: `Quarantined pointer ${p.scfId} broke HOLD_QUARANTINED_POINTER isolation.`,
          });
        }
      }
      if (
        p.terminology.snomedCtUs.sourceStatus !== "PENDING_LICENSED_SOURCE_INGESTION" ||
        p.terminology.snomedCtUs.redistributionPolicy !== "RESTRICTED_NO_GIT_REDISTRIBUTION" ||
        p.terminology.snomedCtUs.candidateCount !== 0
      ) {
        l5Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L5_QUARANTINE_DRAFT_AND_SNOMED_ISOLATION,
          reasonCode: STEP7_REASON_CODES.SNOMED_ISOLATION_VIOLATION,
          path: `no-suggestion-packets.json#${p.scfId}`,
          message: `Packet ${p.scfId} violated SNOMED CT US isolation.`,
        });
      }
    }
  }
  if (ledgerDoc) {
    if (
      reviewers.length === 0 &&
      (ledgerDoc.authoredAndPromoted !== 0 ||
        ledgerDoc.reviewStatus !== "QUALIFIED_CLINICAL_RESEARCH_REQUIRED")
    ) {
      l5Issues.push({
        layer: STEP7_VALIDATION_LAYERS.L5_QUARANTINE_DRAFT_AND_SNOMED_ISOLATION,
        reasonCode: STEP7_REASON_CODES.PREMATURE_PROMOTION_VIOLATION,
        path: "research-ledger.json",
        message: `Premature promotion or reviewStatus drift (${ledgerDoc.reviewStatus}, promoted=${ledgerDoc.authoredAndPromoted}) without enrolled reviewers.`,
      });
    }
  }

  // Layer 6: PHI / FHIR boundary guard across all artifacts
  for (const [rel, text] of input.files.entries()) {
    for (const pat of PHI_AND_FHIR_PATTERNS) {
      if (pat.regex.test(text)) {
        l6Issues.push({
          layer: STEP7_VALIDATION_LAYERS.L6_PHI_AND_FHIR_GUARD,
          reasonCode: STEP7_REASON_CODES.PHI_OR_FHIR_PATTERN_DETECTED,
          path: rel,
          message: `Detected disallowed ${pat.label} pattern in ${rel}.`,
        });
      }
    }
  }

  const layers: Step7LayerResult[] = [
    { layer: STEP7_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY, passed: l1Issues.length === 0, issues: l1Issues },
    { layer: STEP7_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION, passed: l2Issues.length === 0, issues: l2Issues },
    {
      layer: STEP7_VALIDATION_LAYERS.L3_CORPUS_TERMINOLOGY_AND_REGULATORY_GROUNDING,
      passed: l3Issues.length === 0,
      issues: l3Issues,
    },
    { layer: STEP7_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE, passed: l4Issues.length === 0, issues: l4Issues },
    {
      layer: STEP7_VALIDATION_LAYERS.L5_QUARANTINE_DRAFT_AND_SNOMED_ISOLATION,
      passed: l5Issues.length === 0,
      issues: l5Issues,
    },
    { layer: STEP7_VALIDATION_LAYERS.L6_PHI_AND_FHIR_GUARD, passed: l6Issues.length === 0, issues: l6Issues },
  ];

  const allIssues = layers.flatMap((l) => l.issues);
  return {
    passed: allIssues.length === 0,
    layers,
    issues: allIssues,
  };
}

export function formatStep7ValidationIssues(result: Step7SetValidationResult): string {
  if (result.passed) return "All 6 Step 7 no-suggestion cohort validation layers passed.";
  return result.issues
    .map((i) => `[${i.layer}] ${i.reasonCode}${i.path ? ` (${i.path})` : ""}: ${i.message}`)
    .join("\n");
}
