import { createHash } from "node:crypto";

import {
  step8CohortBatchesSchema,
  step8ManifestSchema,
  step8PublishedPacketsFileSchema,
  step8ReverificationLedgerSchema,
  type Step8CohortBatches,
  type Step8Manifest,
  type Step8PublishedPacketsFile,
  type Step8ReverificationLedger,
} from "./step8-schemas";

export const STEP8_ARTIFACT_DIR = "data/reverification/step8-published-cohort";

export const STEP8_ARTIFACT_FILES = [
  "cohort-batches.json",
  "published-reverification-packets.json",
  "reverification-ledger.json",
  "REVIEW-INDEX.md",
  "manifest.json",
] as const;

export type Step8ArtifactFileName = (typeof STEP8_ARTIFACT_FILES)[number];

export const STEP8_EXPECTED = Object.freeze({
  cohortCount: 250,
  priorityCount: 22,
  causalOrAggravationConditionCount: 19,
  actionableDigestConditionCount: 3,
  anchorTargetCount: 2,
  waveCount: 18,
  priorityWaveCount: 2,
  wave1Count: 11,
  wave2Count: 11,
  minBatchSize: 10,
  maxBatchSize: 20,
  totalEdges: 358,
  associationOnlyEdges: 337,
  directCausationEdges: 19,
  aggravationEdges: 2,
  totalReferences: 380,
  verifiedReferences: 380,
  unverifiedReferences: 0,
  digestedReferences: 0,
  digestExemptedReferences: 376,
  actionableDigestReferences: 4,
  openTodos: 0,
  governanceNotes: 8,
  exactLabelCandidates: 59,
  noExactLabelCandidates: 191,
  snomedCandidateCount: 0,
  automatedMedicalApprovals: 0,
});

export const STEP8_VALIDATION_LAYERS = {
  L1_ARTIFACT_INTEGRITY: "STEP8_L1_ARTIFACT_INTEGRITY",
  L2_COHORT_AND_WAVE_PARTITION: "STEP8_L2_COHORT_AND_WAVE_PARTITION",
  L3_CORPUS_EXEMPTION_AND_REGULATORY_GROUNDING:
    "STEP8_L3_CORPUS_EXEMPTION_AND_REGULATORY_GROUNDING",
  L4_REVERIFICATION_AUTHORITY_GATE: "STEP8_L4_REVERIFICATION_AUTHORITY_GATE",
  L5_PUBLISHED_BASELINE_AND_SNOMED_ISOLATION:
    "STEP8_L5_PUBLISHED_BASELINE_AND_SNOMED_ISOLATION",
  L6_PHI_AND_FHIR_GUARD: "STEP8_L6_PHI_AND_FHIR_GUARD",
} as const;

export type Step8ValidationLayer =
  (typeof STEP8_VALIDATION_LAYERS)[keyof typeof STEP8_VALIDATION_LAYERS];

export const STEP8_REASON_CODES = {
  SCHEMA_INVALID: "STEP8_SCHEMA_INVALID",
  MANIFEST_DIGEST_MISMATCH: "STEP8_MANIFEST_DIGEST_MISMATCH",
  INPUT_DIGEST_MISMATCH: "STEP8_INPUT_DIGEST_MISMATCH",
  UNDECLARED_FILE: "STEP8_UNDECLARED_FILE",
  MISSING_ARTIFACT: "STEP8_MISSING_ARTIFACT",
  COHORT_COUNT_MISMATCH: "STEP8_COHORT_COUNT_MISMATCH",
  WAVE_BOUNDS_VIOLATION: "STEP8_WAVE_BOUNDS_VIOLATION",
  DUPLICATE_SCF_ID: "STEP8_DUPLICATE_SCF_ID",
  WAVE_PACKET_MISMATCH: "STEP8_WAVE_PACKET_MISMATCH",
  PRIORITY_WAVE_VIOLATION: "STEP8_PRIORITY_WAVE_VIOLATION",
  COUNT_RECONCILIATION_MISMATCH: "STEP8_COUNT_RECONCILIATION_MISMATCH",
  UNGROUNDED_SCF_ID: "STEP8_UNGROUNDED_SCF_ID",
  KB_DIGEST_MISMATCH: "STEP8_KB_DIGEST_MISMATCH",
  TERMINOLOGY_GROUNDING_MISMATCH: "STEP8_TERMINOLOGY_GROUNDING_MISMATCH",
  REGULATORY_GROUNDING_MISMATCH: "STEP8_REGULATORY_GROUNDING_MISMATCH",
  UNDECLARED_EXEMPTION_RULE: "STEP8_UNDECLARED_EXEMPTION_RULE",
  APPROVAL_GRANTED_WITHOUT_AUTHORITY: "STEP8_APPROVAL_GRANTED_WITHOUT_AUTHORITY",
  RUNTIME_ELIGIBLE_VIOLATION: "STEP8_RUNTIME_ELIGIBLE_VIOLATION",
  UNENROLLED_REVIEWER_DECISION: "STEP8_UNENROLLED_REVIEWER_DECISION",
  LEDGER_NON_EMPTY_WITHOUT_REVIEWERS: "STEP8_LEDGER_NON_EMPTY_WITHOUT_REVIEWERS",
  PUBLISHED_BASELINE_VIOLATION: "STEP8_PUBLISHED_BASELINE_VIOLATION",
  MISSING_FROM_PUBLISHED_RUNTIME: "STEP8_MISSING_FROM_PUBLISHED_RUNTIME",
  QUARANTINE_IN_PUBLISHED_COHORT: "STEP8_QUARANTINE_IN_PUBLISHED_COHORT",
  SNOMED_ISOLATION_VIOLATION: "STEP8_SNOMED_ISOLATION_VIOLATION",
  PREMATURE_REVERIFICATION_VIOLATION: "STEP8_PREMATURE_REVERIFICATION_VIOLATION",
  PHI_OR_FHIR_PATTERN_DETECTED: "STEP8_PHI_OR_FHIR_PATTERN_DETECTED",
} as const;

export type Step8ReasonCode = (typeof STEP8_REASON_CODES)[keyof typeof STEP8_REASON_CODES];

export interface GovernedStep8Reviewer {
  reviewerId: string;
  role: "clinical" | "terminology" | "regulatory";
  authorityEvidenceSha256: string;
}

/**
 * Intentionally empty until qualified human reviewers are formally enrolled via
 * a separately reviewed governance change with checksum-pinned authority evidence.
 */
export const GOVERNED_STEP8_REVIEWERS: readonly GovernedStep8Reviewer[] = [];

export interface Step8ValidationIssue {
  layer: Step8ValidationLayer;
  reasonCode: Step8ReasonCode;
  message: string;
  path?: string;
}

export interface Step8LayerResult {
  layer: Step8ValidationLayer;
  passed: boolean;
  issues: Step8ValidationIssue[];
}

export interface Step8CrosswalkSnapshot {
  isQuarantinedPointer: boolean;
  mondoAuditStatus: string;
  mondoCandidateIds: readonly string[];
  icd10cmAuditStatus: string;
  icd10cmCandidateCodes: readonly string[];
}

export interface Step8ArtifactSetInput {
  files: ReadonlyMap<string, string>;
  expectedInputDigests: Readonly<Record<string, string>>;
  expectedKbDigests: Readonly<Record<string, string>>;
  knownPublishedScfIds: ReadonlySet<string>;
  publishedRuntimeScfIds: ReadonlySet<string>;
  crosswalkByScfId: ReadonlyMap<string, Step8CrosswalkSnapshot>;
  step4bCandidateStatusByScfId: ReadonlyMap<string, string>;
  activeApprovedExemptionRuleIds: ReadonlySet<string>;
  enrolledReviewers?: readonly GovernedStep8Reviewer[];
}

export interface Step8SetValidationResult {
  passed: boolean;
  layers: Step8LayerResult[];
  issues: Step8ValidationIssue[];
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

export function canonicalStep8Text(value: unknown): string {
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
  issues: Step8ValidationIssue[],
): void {
  const autoCount = target.automatedMedicalApprovals ?? 0;
  if (
    target.clinicalApproval !== "NOT_GRANTED" ||
    target.terminologyApproval !== "NOT_GRANTED" ||
    target.regulatoryApproval !== "NOT_GRANTED" ||
    autoCount !== 0
  ) {
    issues.push({
      layer: STEP8_VALIDATION_LAYERS.L4_REVERIFICATION_AUTHORITY_GATE,
      reasonCode: STEP8_REASON_CODES.APPROVAL_GRANTED_WITHOUT_AUTHORITY,
      path,
      message: `${path} asserts granted or automated approval without governed authority.`,
    });
  }
  if (target.runtimeEligible !== false) {
    issues.push({
      layer: STEP8_VALIDATION_LAYERS.L4_REVERIFICATION_AUTHORITY_GATE,
      reasonCode: STEP8_REASON_CODES.RUNTIME_ELIGIBLE_VIOLATION,
      path,
      message: `${path} sets runtimeEligible=true on an unapproved Step 8 re-verification artifact.`,
    });
  }
}

export function validateStep8PublishedReverificationArtifactSet(
  input: Step8ArtifactSetInput,
): Step8SetValidationResult {
  const reviewers = input.enrolledReviewers ?? GOVERNED_STEP8_REVIEWERS;
  const reviewerIds = new Set(reviewers.map((r) => r.reviewerId));

  const l1Issues: Step8ValidationIssue[] = [];
  const l2Issues: Step8ValidationIssue[] = [];
  const l3Issues: Step8ValidationIssue[] = [];
  const l4Issues: Step8ValidationIssue[] = [];
  const l5Issues: Step8ValidationIssue[] = [];
  const l6Issues: Step8ValidationIssue[] = [];

  // Layer 1: Artifact integrity, Zod schemas, output digests, and pinned input digests
  const declaredSet = new Set<string>(STEP8_ARTIFACT_FILES);
  for (const rel of input.files.keys()) {
    if (!declaredSet.has(rel)) {
      l1Issues.push({
        layer: STEP8_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP8_REASON_CODES.UNDECLARED_FILE,
        path: rel,
        message: `Undeclared file in Step 8 re-verification artifact set: ${rel}`,
      });
    }
  }
  for (const reqFile of STEP8_ARTIFACT_FILES) {
    if (!input.files.has(reqFile)) {
      l1Issues.push({
        layer: STEP8_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP8_REASON_CODES.MISSING_ARTIFACT,
        path: reqFile,
        message: `Missing required Step 8 re-verification artifact: ${reqFile}`,
      });
    }
  }

  const parseAndValidate = <T>(
    fileName: Step8ArtifactFileName,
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
        layer: STEP8_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP8_REASON_CODES.SCHEMA_INVALID,
        path: fileName,
        message: `Invalid JSON in ${fileName}: ${parsedJson.error}`,
      });
      return null;
    }
    const validated = schema.safeParse(parsedJson.value);
    if (!validated.success) {
      l1Issues.push({
        layer: STEP8_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP8_REASON_CODES.SCHEMA_INVALID,
        path: fileName,
        message: `Schema failure in ${fileName}: ${validated.error.message}`,
      });
      return null;
    }
    return validated.data;
  };

  const batchesDoc: Step8CohortBatches | null = parseAndValidate(
    "cohort-batches.json",
    step8CohortBatchesSchema,
  );
  const packetsDoc: Step8PublishedPacketsFile | null = parseAndValidate(
    "published-reverification-packets.json",
    step8PublishedPacketsFileSchema,
  );
  const ledgerDoc: Step8ReverificationLedger | null = parseAndValidate(
    "reverification-ledger.json",
    step8ReverificationLedgerSchema,
  );
  const manifestDoc: Step8Manifest | null = parseAndValidate(
    "manifest.json",
    step8ManifestSchema,
  );

  if (manifestDoc) {
    for (const name of STEP8_ARTIFACT_FILES) {
      if (name === "manifest.json") continue;
      const expectedSha = manifestDoc.outputs[name];
      if (!expectedSha) {
        l1Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP8_REASON_CODES.MANIFEST_DIGEST_MISMATCH,
          path: `manifest.json#outputs.${name}`,
          message: `Manifest is missing output digest for ${name}.`,
        });
        continue;
      }
      const content = input.files.get(name);
      if (content === undefined) {
        l1Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP8_REASON_CODES.MISSING_ARTIFACT,
          path: name,
          message: `Manifest declares ${name} but content is absent.`,
        });
        continue;
      }
      const actualSha = sha256Hex(content);
      if (actualSha !== expectedSha) {
        l1Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP8_REASON_CODES.MANIFEST_DIGEST_MISMATCH,
          path: name,
          message: `Digest mismatch for ${name}: manifest=${expectedSha}, actual=${actualSha}.`,
        });
      }
    }

    for (const [key, expectedSha] of Object.entries(input.expectedInputDigests)) {
      const manifestSha = manifestDoc.inputs[key];
      if (manifestSha !== expectedSha) {
        l1Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP8_REASON_CODES.INPUT_DIGEST_MISMATCH,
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
    const expectedKbDigestsSha = sha256Hex(canonicalStep8Text(sortedKbDigests));
    if (
      manifestDoc.kbFileCount !== expectedKbCount ||
      manifestDoc.kbDigestsSha256 !== expectedKbDigestsSha
    ) {
      l1Issues.push({
        layer: STEP8_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP8_REASON_CODES.INPUT_DIGEST_MISMATCH,
        path: "manifest.json#kbDigestsSha256",
        message: `KB digest rollup mismatch: manifest=(count=${manifestDoc.kbFileCount}, sha=${manifestDoc.kbDigestsSha256}), expected=(count=${expectedKbCount}, sha=${expectedKbDigestsSha}).`,
      });
    }
  }

  // Layer 2: Cohort partitioning, [10, 20] wave bounds, priority placement, and full array-derived reconciliation
  if (batchesDoc && packetsDoc && manifestDoc) {
    if (
      batchesDoc.counts.totalPublishedConditions !== STEP8_EXPECTED.cohortCount ||
      packetsDoc.counts.conditions !== STEP8_EXPECTED.cohortCount ||
      packetsDoc.packets.length !== STEP8_EXPECTED.cohortCount ||
      manifestDoc.counts.totalPublishedConditions !== STEP8_EXPECTED.cohortCount
    ) {
      l2Issues.push({
        layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP8_REASON_CODES.COHORT_COUNT_MISMATCH,
        message: `Expected ${STEP8_EXPECTED.cohortCount} published conditions across all Step 8 artifacts.`,
      });
    }

    const [minBatch, maxBatch] = batchesDoc.sizingBasis.recommendedBatchRange;
    const priorityWaves = batchesDoc.waves.filter(
      (w) => w.scopeType === "priority_causal_actionable_and_anchors",
    );
    const priorityWaveIds = new Set(priorityWaves.map((w) => w.waveId));

    if (
      batchesDoc.waves.length !== STEP8_EXPECTED.waveCount ||
      batchesDoc.counts.waves !== STEP8_EXPECTED.waveCount ||
      manifestDoc.counts.waves !== STEP8_EXPECTED.waveCount ||
      priorityWaves.length !== STEP8_EXPECTED.priorityWaveCount ||
      batchesDoc.counts.priorityWaves !== STEP8_EXPECTED.priorityWaveCount ||
      minBatch !== STEP8_EXPECTED.minBatchSize ||
      maxBatch !== STEP8_EXPECTED.maxBatchSize
    ) {
      l2Issues.push({
        layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP8_REASON_CODES.WAVE_BOUNDS_VIOLATION,
        message: `Expected ${STEP8_EXPECTED.waveCount} waves (${STEP8_EXPECTED.priorityWaveCount} priority) within [${STEP8_EXPECTED.minBatchSize}, ${STEP8_EXPECTED.maxBatchSize}].`,
      });
    }

    const membership = new Map<string, string>();
    for (const w of batchesDoc.waves) {
      if (
        w.conditionCount !== w.scfIds.length ||
        w.conditionCount < minBatch ||
        w.conditionCount > maxBatch
      ) {
        l2Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP8_REASON_CODES.WAVE_BOUNDS_VIOLATION,
          path: `cohort-batches.json#${w.waveId}`,
          message: `Wave ${w.waveId} count (${w.conditionCount}, ids=${w.scfIds.length}) violates [${minBatch}, ${maxBatch}].`,
        });
      }
      for (const id of w.scfIds) {
        if (membership.has(id)) {
          l2Issues.push({
            layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
            reasonCode: STEP8_REASON_CODES.DUPLICATE_SCF_ID,
            path: `cohort-batches.json#${w.waveId}`,
            message: `Duplicate scfId "${id}" across Step 8 waves.`,
          });
        }
        membership.set(id, w.waveId);
      }
    }

    const packetIds = new Set<string>();
    let aggPriority = 0;
    let aggCausalConditions = 0;
    let aggActionableConditions = 0;
    let aggAnchors = 0;
    let aggEdges = 0;
    let aggAssocEdges = 0;
    let aggDirectEdges = 0;
    let aggAggravEdges = 0;
    let aggRefs = 0;
    let aggVerified = 0;
    let aggDigested = 0;
    let aggExempted = 0;
    let aggActionable = 0;
    let aggTodos = 0;
    let aggGovNotes = 0;
    let aggExactReg = 0;
    let aggNoExactReg = 0;
    let aggSnomed = 0;
    let wave1Seen = 0;
    let wave2Seen = 0;

    for (const p of packetsDoc.packets) {
      if (packetIds.has(p.scfId)) {
        l2Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP8_REASON_CODES.DUPLICATE_SCF_ID,
          path: `published-reverification-packets.json#${p.scfId}`,
          message: `Duplicate packet scfId: ${p.scfId}`,
        });
      }
      packetIds.add(p.scfId);

      const expectedWave = membership.get(p.scfId);
      if (expectedWave !== p.waveId) {
        l2Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP8_REASON_CODES.WAVE_PACKET_MISMATCH,
          path: `published-reverification-packets.json#${p.scfId}`,
          message: `Packet ${p.scfId} waveId="${p.waveId}" does not match cohort-batches assignment="${expectedWave ?? "missing"}".`,
        });
      }

      const derivedSuggestions = p.suggestions.length;
      const derivedTodos = p.openTodos.length;
      const derivedGovNotes = p.governanceNotes.length;
      const derivedMondoCount = p.terminology.mondoCandidateIds.length;
      const derivedIcdCount = p.terminology.icd10cmCandidateCodes.length;

      let derivedAssoc = 0;
      let derivedDirect = 0;
      let derivedAggrav = 0;
      let derivedRefs = 0;
      let derivedVerified = 0;
      let derivedDigested = 0;
      let derivedExempted = 0;
      let derivedActionable = 0;
      const derivedExemptionRuleIds = new Set<string>();

      for (const s of p.suggestions) {
        if (s.nexusClassification === "ASSOCIATION_ONLY") derivedAssoc += 1;
        else if (s.nexusClassification === "DIRECT_CAUSATION") derivedDirect += 1;
        else if (s.nexusClassification === "AGGRAVATION") derivedAggrav += 1;

        const derivedSugRefs = s.references.length;
        let derivedSugVerified = 0;
        let derivedSugActionable = 0;

        for (const ref of s.references) {
          derivedRefs += 1;
          if (ref.verified === true) {
            derivedSugVerified += 1;
            derivedVerified += 1;
          }
          if (ref.digestPosition === "digested") {
            derivedDigested += 1;
          } else if (ref.digestPosition === "exempt") {
            derivedExempted += 1;
          } else {
            derivedActionable += 1;
            derivedSugActionable += 1;
          }

          if (
            (ref.digestPosition === "exempt" && ref.digestExemptionIds.length === 0) ||
            (ref.digestPosition !== "exempt" && ref.digestExemptionIds.length > 0)
          ) {
            l2Issues.push({
              layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
              reasonCode: STEP8_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
              path: `published-reverification-packets.json#${p.scfId}/${s.conditionId}`,
              message: `Reference digestPosition="${ref.digestPosition}" disagrees with digestExemptionIds=[${ref.digestExemptionIds.join(", ")}].`,
            });
          }

          for (const ruleId of ref.digestExemptionIds) {
            derivedExemptionRuleIds.add(ruleId);
          }
        }

        if (
          s.referenceCount !== derivedSugRefs ||
          s.verifiedReferenceCount !== derivedSugVerified ||
          s.actionableDigestReferenceCount !== derivedSugActionable
        ) {
          l2Issues.push({
            layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
            reasonCode: STEP8_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
            path: `published-reverification-packets.json#${p.scfId}/${s.conditionId}`,
            message: `Suggestion summary counts (refs=${s.referenceCount}, verified=${s.verifiedReferenceCount}, actionable=${s.actionableDigestReferenceCount}) do not match actual references array (refs=${derivedSugRefs}, verified=${derivedSugVerified}, actionable=${derivedSugActionable}).`,
          });
        }
      }

      const derivedUnverified = derivedRefs - derivedVerified;
      const derivedRuleIdsSorted = [...derivedExemptionRuleIds].sort();
      const summaryRuleIdsSorted = [...p.referenceSummary.exemptionRuleIds].sort();

      if (
        p.suggestionCount !== derivedSuggestions ||
        p.openTodoCount !== derivedTodos ||
        p.governanceNoteCount !== derivedGovNotes ||
        p.terminology.mondoCandidateCount !== derivedMondoCount ||
        p.terminology.icd10cmCandidateCount !== derivedIcdCount ||
        p.edgeClassificationSummary.associationOnly !== derivedAssoc ||
        p.edgeClassificationSummary.directCausation !== derivedDirect ||
        p.edgeClassificationSummary.aggravation !== derivedAggrav ||
        p.referenceSummary.total !== derivedRefs ||
        p.referenceSummary.verified !== derivedVerified ||
        p.referenceSummary.unverified !== derivedUnverified ||
        p.referenceSummary.digested !== derivedDigested ||
        p.referenceSummary.digestExempted !== derivedExempted ||
        p.referenceSummary.actionableDigest !== derivedActionable ||
        !arraysEqual(derivedRuleIdsSorted, summaryRuleIdsSorted)
      ) {
        l2Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP8_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
          path: `published-reverification-packets.json#${p.scfId}`,
          message: `Packet summary counts do not match actual arrays on ${p.scfId}.`,
        });
      }

      const hasCausalOrAggrav = derivedDirect > 0 || derivedAggrav > 0;
      const hasActionable = derivedActionable > 0;
      const isPriorityPkt = hasCausalOrAggrav || hasActionable || p.graphAnchorRole !== "NOT_ANCHORED";

      if (isPriorityPkt !== priorityWaveIds.has(p.waveId)) {
        l2Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP8_REASON_CODES.PRIORITY_WAVE_VIOLATION,
          path: `published-reverification-packets.json#${p.scfId}`,
          message: `Priority classification mismatch for ${p.scfId}: isPriority=${String(isPriorityPkt)}, waveId=${p.waveId}.`,
        });
      }

      if (isPriorityPkt) aggPriority += 1;
      if (hasCausalOrAggrav) aggCausalConditions += 1;
      if (hasActionable) aggActionableConditions += 1;
      if (p.graphAnchorRole === "ANCHOR_TARGET") aggAnchors += 1;
      if (p.waveId === "WAVE-01") wave1Seen += 1;
      if (p.waveId === "WAVE-02") wave2Seen += 1;

      aggEdges += derivedSuggestions;
      aggAssocEdges += derivedAssoc;
      aggDirectEdges += derivedDirect;
      aggAggravEdges += derivedAggrav;
      aggRefs += derivedRefs;
      aggVerified += derivedVerified;
      aggDigested += derivedDigested;
      aggExempted += derivedExempted;
      aggActionable += derivedActionable;
      aggTodos += derivedTodos;
      aggGovNotes += derivedGovNotes;
      if (p.regulatoryCandidateStatus === "EXACT_LABEL_CANDIDATES") aggExactReg += 1;
      if (p.regulatoryCandidateStatus === "NO_EXACT_LABEL_CANDIDATE") aggNoExactReg += 1;
      aggSnomed += p.terminology.snomedCtUs.candidateCount;
    }

    if (
      membership.size !== packetIds.size ||
      [...membership.keys()].some((id) => !packetIds.has(id))
    ) {
      l2Issues.push({
        layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP8_REASON_CODES.WAVE_PACKET_MISMATCH,
        message: "scfIds in cohort-batches.json and published-reverification-packets.json do not match 1:1.",
      });
    }

    if (
      aggPriority !== STEP8_EXPECTED.priorityCount ||
      wave1Seen !== STEP8_EXPECTED.wave1Count ||
      wave2Seen !== STEP8_EXPECTED.wave2Count ||
      batchesDoc.counts.priorityConditions !== aggPriority ||
      batchesDoc.counts.wave1Conditions !== wave1Seen ||
      batchesDoc.counts.wave2Conditions !== wave2Seen
    ) {
      l2Issues.push({
        layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP8_REASON_CODES.PRIORITY_WAVE_VIOLATION,
        message: `Expected ${STEP8_EXPECTED.priorityCount} priority conditions split ${STEP8_EXPECTED.wave1Count}/${STEP8_EXPECTED.wave2Count} across WAVE-01/WAVE-02 (saw ${aggPriority}, ${wave1Seen}/${wave2Seen}).`,
      });
    }

    const derivedMinWave =
      batchesDoc.waves.length > 0 ? Math.min(...batchesDoc.waves.map((w) => w.scfIds.length)) : 0;
    const derivedMaxWave =
      batchesDoc.waves.length > 0 ? Math.max(...batchesDoc.waves.map((w) => w.scfIds.length)) : 0;
    const aggUnverified = aggRefs - aggVerified;

    if (
      aggCausalConditions !== STEP8_EXPECTED.causalOrAggravationConditionCount ||
      aggActionableConditions !== STEP8_EXPECTED.actionableDigestConditionCount ||
      aggAnchors !== STEP8_EXPECTED.anchorTargetCount ||
      aggEdges !== STEP8_EXPECTED.totalEdges ||
      aggAssocEdges !== STEP8_EXPECTED.associationOnlyEdges ||
      aggDirectEdges !== STEP8_EXPECTED.directCausationEdges ||
      aggAggravEdges !== STEP8_EXPECTED.aggravationEdges ||
      aggRefs !== STEP8_EXPECTED.totalReferences ||
      aggVerified !== STEP8_EXPECTED.verifiedReferences ||
      aggUnverified !== STEP8_EXPECTED.unverifiedReferences ||
      aggDigested !== STEP8_EXPECTED.digestedReferences ||
      aggExempted !== STEP8_EXPECTED.digestExemptedReferences ||
      aggActionable !== STEP8_EXPECTED.actionableDigestReferences ||
      aggTodos !== STEP8_EXPECTED.openTodos ||
      aggGovNotes !== STEP8_EXPECTED.governanceNotes ||
      aggExactReg !== STEP8_EXPECTED.exactLabelCandidates ||
      aggNoExactReg !== STEP8_EXPECTED.noExactLabelCandidates ||
      aggSnomed !== STEP8_EXPECTED.snomedCandidateCount ||
      batchesDoc.counts.minWaveSize !== derivedMinWave ||
      batchesDoc.counts.maxWaveSize !== derivedMaxWave ||
      packetsDoc.counts.priorityConditions !== aggPriority ||
      packetsDoc.counts.causalOrAggravationConditions !== aggCausalConditions ||
      packetsDoc.counts.actionableDigestConditions !== aggActionableConditions ||
      packetsDoc.counts.anchorTargets !== aggAnchors ||
      packetsDoc.counts.edges !== aggEdges ||
      packetsDoc.counts.associationOnlyEdges !== aggAssocEdges ||
      packetsDoc.counts.directCausationEdges !== aggDirectEdges ||
      packetsDoc.counts.aggravationEdges !== aggAggravEdges ||
      packetsDoc.counts.references !== aggRefs ||
      packetsDoc.counts.verifiedReferences !== aggVerified ||
      packetsDoc.counts.unverifiedReferences !== aggUnverified ||
      packetsDoc.counts.digestedReferences !== aggDigested ||
      packetsDoc.counts.digestExemptedReferences !== aggExempted ||
      packetsDoc.counts.actionableDigestReferences !== aggActionable ||
      packetsDoc.counts.openTodos !== aggTodos ||
      packetsDoc.counts.governanceNotes !== aggGovNotes ||
      packetsDoc.counts.exactLabelCandidates !== aggExactReg ||
      packetsDoc.counts.noExactLabelCandidates !== aggNoExactReg ||
      packetsDoc.counts.snomedCandidates !== aggSnomed ||
      manifestDoc.counts.priorityConditions !== aggPriority ||
      manifestDoc.counts.causalOrAggravationConditions !== aggCausalConditions ||
      manifestDoc.counts.actionableDigestConditions !== aggActionableConditions ||
      manifestDoc.counts.anchorTargets !== aggAnchors ||
      manifestDoc.counts.edges !== aggEdges ||
      manifestDoc.counts.associationOnlyEdges !== aggAssocEdges ||
      manifestDoc.counts.directCausationEdges !== aggDirectEdges ||
      manifestDoc.counts.aggravationEdges !== aggAggravEdges ||
      manifestDoc.counts.references !== aggRefs ||
      manifestDoc.counts.verifiedReferences !== aggVerified ||
      manifestDoc.counts.unverifiedReferences !== aggUnverified ||
      manifestDoc.counts.digestedReferences !== aggDigested ||
      manifestDoc.counts.digestExemptedReferences !== aggExempted ||
      manifestDoc.counts.actionableDigestReferences !== aggActionable ||
      manifestDoc.counts.openTodos !== aggTodos ||
      manifestDoc.counts.governanceNotes !== aggGovNotes ||
      manifestDoc.counts.exactLabelCandidates !== aggExactReg ||
      manifestDoc.counts.noExactLabelCandidates !== aggNoExactReg ||
      manifestDoc.counts.snomedCandidates !== aggSnomed ||
      manifestDoc.counts.wave1Conditions !== wave1Seen ||
      manifestDoc.counts.wave2Conditions !== wave2Seen
    ) {
      l2Issues.push({
        layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP8_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
        message: `Aggregate array-derived counts drifted from pinned Step 8 baseline (edges=${aggEdges}, refs=${aggRefs}, verified=${aggVerified}, exempt=${aggExempted}, actionable=${aggActionable}).`,
      });
    }
  }

  // Layer 3: Corpus, KB digest, crosswalk terminology, Step 4B regulatory, and active exemption grounding
  if (packetsDoc) {
    for (const p of packetsDoc.packets) {
      if (!input.knownPublishedScfIds.has(p.scfId)) {
        l3Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L3_CORPUS_EXEMPTION_AND_REGULATORY_GROUNDING,
          reasonCode: STEP8_REASON_CODES.UNGROUNDED_SCF_ID,
          path: `published-reverification-packets.json#${p.scfId}`,
          message: `Packet references scfId "${p.scfId}" not present in master-condition-queue published cohort.`,
        });
      }

      const expectedKbSha = input.expectedKbDigests[p.scfId];
      if (!expectedKbSha || p.kbFileSha256 !== expectedKbSha) {
        l3Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L3_CORPUS_EXEMPTION_AND_REGULATORY_GROUNDING,
          reasonCode: STEP8_REASON_CODES.KB_DIGEST_MISMATCH,
          path: `published-reverification-packets.json#${p.scfId}`,
          message: `KB file SHA-256 mismatch for ${p.scfId}: packet=${p.kbFileSha256}, disk=${expectedKbSha ?? "missing"}.`,
        });
      }

      const cw = input.crosswalkByScfId.get(p.scfId);
      if (
        !cw ||
        cw.isQuarantinedPointer !== false ||
        cw.mondoAuditStatus !== p.terminology.mondoAuditStatus ||
        !arraysEqual(cw.mondoCandidateIds, p.terminology.mondoCandidateIds) ||
        cw.icd10cmAuditStatus !== p.terminology.icd10cmAuditStatus ||
        !arraysEqual(cw.icd10cmCandidateCodes, p.terminology.icd10cmCandidateCodes)
      ) {
        l3Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L3_CORPUS_EXEMPTION_AND_REGULATORY_GROUNDING,
          reasonCode: STEP8_REASON_CODES.TERMINOLOGY_GROUNDING_MISMATCH,
          path: `published-reverification-packets.json#${p.scfId}`,
          message: `Crosswalk terminology metadata mismatch for ${p.scfId}.`,
        });
      }

      const expectedReg = input.step4bCandidateStatusByScfId.get(p.scfId);
      if (!expectedReg || p.regulatoryCandidateStatus !== expectedReg) {
        l3Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L3_CORPUS_EXEMPTION_AND_REGULATORY_GROUNDING,
          reasonCode: STEP8_REASON_CODES.REGULATORY_GROUNDING_MISMATCH,
          path: `published-reverification-packets.json#${p.scfId}`,
          message: `Step 4B regulatory status mismatch for ${p.scfId}: packet=${p.regulatoryCandidateStatus}, step4b=${expectedReg ?? "missing"}.`,
        });
      }

      for (const s of p.suggestions) {
        for (const ref of s.references) {
          for (const ruleId of ref.digestExemptionIds) {
            if (!input.activeApprovedExemptionRuleIds.has(ruleId)) {
              l3Issues.push({
                layer: STEP8_VALIDATION_LAYERS.L3_CORPUS_EXEMPTION_AND_REGULATORY_GROUNDING,
                reasonCode: STEP8_REASON_CODES.UNDECLARED_EXEMPTION_RULE,
                path: `published-reverification-packets.json#${p.scfId}/${s.conditionId}`,
                message: `Reference cites non-approved or undeclared exemption rule "${ruleId}".`,
              });
            }
          }
        }
      }
    }
  }

  // Layer 4: Governance, approval authority, runtime eligibility, and reviewer enrollment gate
  if (manifestDoc) checkGovernanceFields(manifestDoc, "manifest.json", l4Issues);
  if (batchesDoc) checkGovernanceFields(batchesDoc, "cohort-batches.json", l4Issues);
  if (packetsDoc) {
    checkGovernanceFields(packetsDoc, "published-reverification-packets.json", l4Issues);
    for (const p of packetsDoc.packets) {
      checkGovernanceFields(p, `published-reverification-packets.json#${p.scfId}`, l4Issues);
      if (p.reviewDisposition !== null && !reviewerIds.has(p.reviewDisposition.reviewerId)) {
        l4Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L4_REVERIFICATION_AUTHORITY_GATE,
          reasonCode: STEP8_REASON_CODES.UNENROLLED_REVIEWER_DECISION,
          path: `published-reverification-packets.json#${p.scfId}`,
          message: `Unenrolled reviewerId "${p.reviewDisposition.reviewerId}" asserted disposition on ${p.scfId}.`,
        });
      }
    }
  }
  if (ledgerDoc) {
    checkGovernanceFields(ledgerDoc, "reverification-ledger.json", l4Issues);
    for (const entry of ledgerDoc.entries) {
      if (!reviewerIds.has(entry.reviewerId)) {
        l4Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L4_REVERIFICATION_AUTHORITY_GATE,
          reasonCode: STEP8_REASON_CODES.UNENROLLED_REVIEWER_DECISION,
          path: `reverification-ledger.json#${entry.scfId}`,
          message: `Unenrolled reviewerId "${entry.reviewerId}" present in reverification-ledger.json.`,
        });
      }
    }
    if (
      reviewers.length === 0 &&
      (ledgerDoc.completedReviews !== 0 ||
        ledgerDoc.enrolledReviewers !== 0 ||
        ledgerDoc.entries.length !== 0)
    ) {
      l4Issues.push({
        layer: STEP8_VALIDATION_LAYERS.L4_REVERIFICATION_AUTHORITY_GATE,
        reasonCode: STEP8_REASON_CODES.LEDGER_NON_EMPTY_WITHOUT_REVIEWERS,
        path: "reverification-ledger.json",
        message: "Re-verification ledger reports completed reviews while GOVERNED_STEP8_REVIEWERS is empty.",
      });
    }
  }

  // Layer 5: Published KB baseline parity, non-quarantine, and SNOMED CT US isolation
  if (packetsDoc) {
    for (const p of packetsDoc.packets) {
      if (p.draftFlag !== false || p.currentlyPublishedInKb !== true || p.suggestionCount < 1) {
        l5Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L5_PUBLISHED_BASELINE_AND_SNOMED_ISOLATION,
          reasonCode: STEP8_REASON_CODES.PUBLISHED_BASELINE_VIOLATION,
          path: `published-reverification-packets.json#${p.scfId}`,
          message: `Packet ${p.scfId} violated draftFlag=false / currentlyPublishedInKb=true / suggestionCount>=1 invariant.`,
        });
      }
      if (p.isQuarantinedPointer !== false) {
        l5Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L5_PUBLISHED_BASELINE_AND_SNOMED_ISOLATION,
          reasonCode: STEP8_REASON_CODES.QUARANTINE_IN_PUBLISHED_COHORT,
          path: `published-reverification-packets.json#${p.scfId}`,
          message: `Published Step 8 packet ${p.scfId} cannot be flagged as a quarantined pointer.`,
        });
      }
      if (!input.publishedRuntimeScfIds.has(p.scfId)) {
        l5Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L5_PUBLISHED_BASELINE_AND_SNOMED_ISOLATION,
          reasonCode: STEP8_REASON_CODES.MISSING_FROM_PUBLISHED_RUNTIME,
          path: `published-reverification-packets.json#${p.scfId}`,
          message: `Step 8 published condition ${p.scfId} is absent from live publishedRuntimeScfIds.`,
        });
      }
      if (
        p.terminology.snomedCtUs.sourceStatus !== "PENDING_LICENSED_SOURCE_INGESTION" ||
        p.terminology.snomedCtUs.redistributionPolicy !== "RESTRICTED_NO_GIT_REDISTRIBUTION" ||
        p.terminology.snomedCtUs.candidateCount !== 0
      ) {
        l5Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L5_PUBLISHED_BASELINE_AND_SNOMED_ISOLATION,
          reasonCode: STEP8_REASON_CODES.SNOMED_ISOLATION_VIOLATION,
          path: `published-reverification-packets.json#${p.scfId}`,
          message: `Packet ${p.scfId} violated SNOMED CT US isolation.`,
        });
      }
    }
  }
  if (ledgerDoc) {
    if (
      reviewers.length === 0 &&
      (ledgerDoc.reaffirmedPublished !== 0 ||
        ledgerDoc.downgradedToAssociation !== 0 ||
        ledgerDoc.withdrawnToDraft !== 0 ||
        ledgerDoc.reviewStatus !== "QUALIFIED_CLINICAL_REVERIFICATION_REQUIRED")
    ) {
      l5Issues.push({
        layer: STEP8_VALIDATION_LAYERS.L5_PUBLISHED_BASELINE_AND_SNOMED_ISOLATION,
        reasonCode: STEP8_REASON_CODES.PREMATURE_REVERIFICATION_VIOLATION,
        path: "reverification-ledger.json",
        message: `Premature re-verification disposition or status drift (${ledgerDoc.reviewStatus}) without enrolled reviewers.`,
      });
    }
  }

  // Layer 6: PHI / FHIR boundary guard across all artifacts
  for (const [rel, text] of input.files.entries()) {
    for (const pat of PHI_AND_FHIR_PATTERNS) {
      if (pat.regex.test(text)) {
        l6Issues.push({
          layer: STEP8_VALIDATION_LAYERS.L6_PHI_AND_FHIR_GUARD,
          reasonCode: STEP8_REASON_CODES.PHI_OR_FHIR_PATTERN_DETECTED,
          path: rel,
          message: `Detected disallowed ${pat.label} pattern in ${rel}.`,
        });
      }
    }
  }

  const layers: Step8LayerResult[] = [
    { layer: STEP8_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY, passed: l1Issues.length === 0, issues: l1Issues },
    { layer: STEP8_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION, passed: l2Issues.length === 0, issues: l2Issues },
    {
      layer: STEP8_VALIDATION_LAYERS.L3_CORPUS_EXEMPTION_AND_REGULATORY_GROUNDING,
      passed: l3Issues.length === 0,
      issues: l3Issues,
    },
    {
      layer: STEP8_VALIDATION_LAYERS.L4_REVERIFICATION_AUTHORITY_GATE,
      passed: l4Issues.length === 0,
      issues: l4Issues,
    },
    {
      layer: STEP8_VALIDATION_LAYERS.L5_PUBLISHED_BASELINE_AND_SNOMED_ISOLATION,
      passed: l5Issues.length === 0,
      issues: l5Issues,
    },
    { layer: STEP8_VALIDATION_LAYERS.L6_PHI_AND_FHIR_GUARD, passed: l6Issues.length === 0, issues: l6Issues },
  ];

  const allIssues = layers.flatMap((l) => l.issues);
  return {
    passed: allIssues.length === 0,
    layers,
    issues: allIssues,
  };
}

export function formatStep8ValidationIssues(result: Step8SetValidationResult): string {
  if (result.passed) return "All 6 Step 8 published re-verification validation layers passed.";
  return result.issues
    .map((i) => `[${i.layer}] ${i.reasonCode}${i.path ? ` (${i.path})` : ""}: ${i.message}`)
    .join("\n");
}
