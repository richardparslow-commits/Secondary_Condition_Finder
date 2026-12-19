import { createHash } from "node:crypto";

import {
  step6CohortBatchesSchema,
  step6DraftRecoveryPacketsFileSchema,
  step6ManifestSchema,
  step6RecoveryLedgerSchema,
  type Step6CohortBatches,
  type Step6DraftRecoveryPacketsFile,
  type Step6Manifest,
  type Step6RecoveryLedger,
} from "./step6-schemas";

export const STEP6_ARTIFACT_DIR = "data/recovery/step6-draft-cohort";

export const STEP6_ARTIFACT_FILES = [
  "cohort-batches.json",
  "draft-recovery-packets.json",
  "recovery-ledger.json",
  "REVIEW-INDEX.md",
  "manifest.json",
] as const;

export type Step6ArtifactFileName = (typeof STEP6_ARTIFACT_FILES)[number];

export const STEP6_EXPECTED = Object.freeze({
  draftCount: 324,
  edgeCount: 517,
  totalRefs: 1324,
  verifiedRefs: 18,
  unverifiedRefs: 1306,
  exemptedRefs: 1324,
  openTodos: 927,
  waveCount: 21,
  wave1Count: 19,
  minBatchSize: 10,
  maxBatchSize: 20,
  exactLabelCandidates: 22,
  noExactLabelCandidates: 302,
  automatedMedicalApprovals: 0,
  completedReviews: 0,
  enrolledReviewers: 0,
  promotedToPublished: 0,
  heldOrRetired: 0,
  runtimeEligibleCount: 0,
});

export const STEP6_VALIDATION_LAYERS = {
  L1_ARTIFACT_INTEGRITY: "STEP6_L1_ARTIFACT_INTEGRITY",
  L2_COHORT_AND_WAVE_PARTITION: "STEP6_L2_COHORT_AND_WAVE_PARTITION",
  L3_CORPUS_AND_EXEMPTION_GROUNDING: "STEP6_L3_CORPUS_AND_EXEMPTION_GROUNDING",
  L4_APPROVAL_AND_RUNTIME_GATE: "STEP6_L4_APPROVAL_AND_RUNTIME_GATE",
  L5_DRAFT_AND_PUBLICATION_ISOLATION: "STEP6_L5_DRAFT_AND_PUBLICATION_ISOLATION",
  L6_PHI_AND_FHIR_GUARD: "STEP6_L6_PHI_AND_FHIR_GUARD",
} as const;

export type Step6ValidationLayer =
  (typeof STEP6_VALIDATION_LAYERS)[keyof typeof STEP6_VALIDATION_LAYERS];

export const STEP6_REASON_CODES = {
  SCHEMA_INVALID: "STEP6_SCHEMA_INVALID",
  MANIFEST_DIGEST_MISMATCH: "STEP6_MANIFEST_DIGEST_MISMATCH",
  INPUT_DIGEST_MISMATCH: "STEP6_INPUT_DIGEST_MISMATCH",
  UNDECLARED_FILE: "STEP6_UNDECLARED_FILE",
  MISSING_ARTIFACT: "STEP6_MISSING_ARTIFACT",
  COHORT_COUNT_MISMATCH: "STEP6_COHORT_COUNT_MISMATCH",
  WAVE_BOUNDS_VIOLATION: "STEP6_WAVE_BOUNDS_VIOLATION",
  DUPLICATE_SCF_ID: "STEP6_DUPLICATE_SCF_ID",
  WAVE_PACKET_MISMATCH: "STEP6_WAVE_PACKET_MISMATCH",
  WAVE1_PRIORITY_VIOLATION: "STEP6_WAVE1_PRIORITY_VIOLATION",
  COUNT_RECONCILIATION_MISMATCH: "STEP6_COUNT_RECONCILIATION_MISMATCH",
  UNGROUNDED_SCF_ID: "STEP6_UNGROUNDED_SCF_ID",
  KB_DIGEST_MISMATCH: "STEP6_KB_DIGEST_MISMATCH",
  REGULATORY_GROUNDING_MISMATCH: "STEP6_REGULATORY_GROUNDING_MISMATCH",
  EXEMPTION_GROUNDING_MISMATCH: "STEP6_EXEMPTION_GROUNDING_MISMATCH",
  APPROVAL_GRANTED_WITHOUT_AUTHORITY: "STEP6_APPROVAL_GRANTED_WITHOUT_AUTHORITY",
  RUNTIME_ELIGIBLE_VIOLATION: "STEP6_RUNTIME_ELIGIBLE_VIOLATION",
  UNENROLLED_REVIEWER_DECISION: "STEP6_UNENROLLED_REVIEWER_DECISION",
  LEDGER_NON_EMPTY_WITHOUT_REVIEWERS: "STEP6_LEDGER_NON_EMPTY_WITHOUT_REVIEWERS",
  DRAFT_FLAG_VIOLATION: "STEP6_DRAFT_FLAG_VIOLATION",
  DRAFT_LEAKED_TO_PUBLISHED_RUNTIME: "STEP6_DRAFT_LEAKED_TO_PUBLISHED_RUNTIME",
  PREMATURE_PROMOTION_VIOLATION: "STEP6_PREMATURE_PROMOTION_VIOLATION",
  PHI_OR_FHIR_PATTERN_DETECTED: "STEP6_PHI_OR_FHIR_PATTERN_DETECTED",
} as const;

export type Step6ReasonCode = (typeof STEP6_REASON_CODES)[keyof typeof STEP6_REASON_CODES];

export interface GovernedStep6Reviewer {
  reviewerId: string;
  role: "clinical" | "terminology" | "regulatory";
  authorityEvidenceSha256: string;
}

/**
 * Intentionally empty until qualified human reviewers are formally enrolled via
 * a separately reviewed governance change with checksum-pinned authority evidence.
 */
export const GOVERNED_STEP6_REVIEWERS: readonly GovernedStep6Reviewer[] = [];

export interface Step6ValidationIssue {
  layer: Step6ValidationLayer;
  reasonCode: Step6ReasonCode;
  message: string;
  path?: string;
}

export interface Step6LayerResult {
  layer: Step6ValidationLayer;
  passed: boolean;
  issues: Step6ValidationIssue[];
}

export interface Step6ArtifactSetInput {
  files: ReadonlyMap<string, string>;
  expectedInputDigests: Readonly<Record<string, string>>;
  expectedKbDigests: Readonly<Record<string, string>>;
  knownDraftScfIds: ReadonlySet<string>;
  publishedRuntimeScfIds: ReadonlySet<string>;
  step4bCandidateStatusByScfId: ReadonlyMap<string, string>;
  knownExemptionRuleIds: ReadonlySet<string>;
  enrolledReviewers?: readonly GovernedStep6Reviewer[];
}

export interface Step6SetValidationResult {
  passed: boolean;
  layers: Step6LayerResult[];
  issues: Step6ValidationIssue[];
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

export function canonicalStep6Text(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function parseJsonSafe(raw: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(raw) as unknown };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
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
  issues: Step6ValidationIssue[],
): void {
  const autoCount = target.automatedMedicalApprovals ?? 0;
  if (
    target.clinicalApproval !== "NOT_GRANTED" ||
    target.terminologyApproval !== "NOT_GRANTED" ||
    target.regulatoryApproval !== "NOT_GRANTED" ||
    autoCount !== 0
  ) {
    issues.push({
      layer: STEP6_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
      reasonCode: STEP6_REASON_CODES.APPROVAL_GRANTED_WITHOUT_AUTHORITY,
      path,
      message: `${path} asserts granted or automated approval without governed authority.`,
    });
  }
  if (target.runtimeEligible !== false) {
    issues.push({
      layer: STEP6_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
      reasonCode: STEP6_REASON_CODES.RUNTIME_ELIGIBLE_VIOLATION,
      path,
      message: `${path} sets runtimeEligible=true on an unapproved Step 6 draft recovery artifact.`,
    });
  }
}

export function validateStep6DraftRecoveryArtifactSet(
  input: Step6ArtifactSetInput,
): Step6SetValidationResult {
  const reviewers = input.enrolledReviewers ?? GOVERNED_STEP6_REVIEWERS;
  const reviewerIds = new Set(reviewers.map((r) => r.reviewerId));

  const l1Issues: Step6ValidationIssue[] = [];
  const l2Issues: Step6ValidationIssue[] = [];
  const l3Issues: Step6ValidationIssue[] = [];
  const l4Issues: Step6ValidationIssue[] = [];
  const l5Issues: Step6ValidationIssue[] = [];
  const l6Issues: Step6ValidationIssue[] = [];

  // Layer 1: Artifact integrity, Zod schema validation, and digest verification
  const declaredSet = new Set<string>(STEP6_ARTIFACT_FILES);
  for (const rel of input.files.keys()) {
    if (!declaredSet.has(rel)) {
      l1Issues.push({
        layer: STEP6_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP6_REASON_CODES.UNDECLARED_FILE,
        path: rel,
        message: `Undeclared file in Step 6 recovery artifact set: ${rel}`,
      });
    }
  }
  for (const reqFile of STEP6_ARTIFACT_FILES) {
    if (!input.files.has(reqFile)) {
      l1Issues.push({
        layer: STEP6_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP6_REASON_CODES.MISSING_ARTIFACT,
        path: reqFile,
        message: `Missing required Step 6 recovery artifact: ${reqFile}`,
      });
    }
  }

  const parseAndValidate = <T>(
    fileName: Step6ArtifactFileName,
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
        layer: STEP6_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP6_REASON_CODES.SCHEMA_INVALID,
        path: fileName,
        message: `Invalid JSON in ${fileName}: ${parsedJson.error}`,
      });
      return null;
    }
    const validated = schema.safeParse(parsedJson.value);
    if (!validated.success) {
      l1Issues.push({
        layer: STEP6_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP6_REASON_CODES.SCHEMA_INVALID,
        path: fileName,
        message: `Schema failure in ${fileName}: ${validated.error.message}`,
      });
      return null;
    }
    return validated.data;
  };

  const batchesDoc: Step6CohortBatches | null = parseAndValidate(
    "cohort-batches.json",
    step6CohortBatchesSchema,
  );
  const packetsDoc: Step6DraftRecoveryPacketsFile | null = parseAndValidate(
    "draft-recovery-packets.json",
    step6DraftRecoveryPacketsFileSchema,
  );
  const ledgerDoc: Step6RecoveryLedger | null = parseAndValidate(
    "recovery-ledger.json",
    step6RecoveryLedgerSchema,
  );
  const manifestDoc: Step6Manifest | null = parseAndValidate(
    "manifest.json",
    step6ManifestSchema,
  );

  if (manifestDoc) {
    const expectedNonManifestFiles = STEP6_ARTIFACT_FILES.filter((f) => f !== "manifest.json");
    for (const name of expectedNonManifestFiles) {
      const expectedSha = manifestDoc.outputs[name];
      if (!expectedSha) {
        l1Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP6_REASON_CODES.MANIFEST_DIGEST_MISMATCH,
          path: `manifest.json#outputs.${name}`,
          message: `Manifest is missing output digest for ${name}.`,
        });
        continue;
      }
      const content = input.files.get(name);
      if (content === undefined) {
        l1Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP6_REASON_CODES.MISSING_ARTIFACT,
          path: name,
          message: `Manifest declares ${name} but content is absent.`,
        });
        continue;
      }
      const actualSha = sha256Hex(content);
      if (actualSha !== expectedSha) {
        l1Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP6_REASON_CODES.MANIFEST_DIGEST_MISMATCH,
          path: name,
          message: `Digest mismatch for ${name}: manifest=${expectedSha}, actual=${actualSha}.`,
        });
      }
    }

    for (const [key, expectedSha] of Object.entries(input.expectedInputDigests)) {
      const manifestVal = manifestDoc.inputs[key];
      if (manifestVal !== expectedSha) {
        l1Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP6_REASON_CODES.INPUT_DIGEST_MISMATCH,
          path: `manifest.json#inputs.${key}`,
          message: `Pinned input digest drift for ${key}: manifest=${String(manifestVal ?? "missing")}, disk=${expectedSha}.`,
        });
      }
    }

    const sortedKbDigests: Record<string, string> = {};
    for (const key of Object.keys(input.expectedKbDigests).sort()) {
      sortedKbDigests[key] = input.expectedKbDigests[key];
    }
    const expectedKbCount = Object.keys(sortedKbDigests).length;
    const expectedKbDigestsSha = sha256Hex(canonicalStep6Text(sortedKbDigests));
    const manifestKbCount =
      typeof manifestDoc.kbFileCount === "number"
        ? manifestDoc.kbFileCount
        : manifestDoc.inputs.kbFileCount;
    const manifestKbDigestsSha =
      typeof manifestDoc.kbDigestsSha256 === "string"
        ? manifestDoc.kbDigestsSha256
        : manifestDoc.inputs.kbDigestsSha256;

    if (manifestKbCount !== expectedKbCount || manifestKbDigestsSha !== expectedKbDigestsSha) {
      l1Issues.push({
        layer: STEP6_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP6_REASON_CODES.INPUT_DIGEST_MISMATCH,
        path: "manifest.json#kbDigestsSha256",
        message: `KB digest rollup mismatch: manifest=(count=${String(manifestKbCount)}, sha=${String(manifestKbDigestsSha)}), expected=(count=${expectedKbCount}, sha=${expectedKbDigestsSha}).`,
      });
    }
  }

  // Layer 2: Deterministic cohort & wave partitioning and cross-artifact count reconciliation
  if (batchesDoc && packetsDoc && manifestDoc) {
    if (
      batchesDoc.counts.draftConditions !== STEP6_EXPECTED.draftCount ||
      packetsDoc.counts.conditions !== STEP6_EXPECTED.draftCount ||
      packetsDoc.packets.length !== STEP6_EXPECTED.draftCount ||
      manifestDoc.counts.draftConditions !== STEP6_EXPECTED.draftCount
    ) {
      l2Issues.push({
        layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP6_REASON_CODES.COHORT_COUNT_MISMATCH,
        message: `Expected exactly ${STEP6_EXPECTED.draftCount} draft conditions across cohort-batches, packets, and manifest.`,
      });
    }

    const [minBatch, maxBatch] = batchesDoc.sizingBasis.recommendedBatchRange;
    if (
      batchesDoc.waves.length !== STEP6_EXPECTED.waveCount ||
      batchesDoc.counts.waves !== STEP6_EXPECTED.waveCount ||
      manifestDoc.counts.waves !== STEP6_EXPECTED.waveCount ||
      minBatch !== STEP6_EXPECTED.minBatchSize ||
      maxBatch !== STEP6_EXPECTED.maxBatchSize
    ) {
      l2Issues.push({
        layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP6_REASON_CODES.WAVE_BOUNDS_VIOLATION,
        message: `Expected ${STEP6_EXPECTED.waveCount} waves within [${STEP6_EXPECTED.minBatchSize}, ${STEP6_EXPECTED.maxBatchSize}].`,
      });
    }

    const waveMembership = new Map<string, string>();
    for (const w of batchesDoc.waves) {
      if (
        w.conditionCount !== w.scfIds.length ||
        w.conditionCount < minBatch ||
        w.conditionCount > maxBatch
      ) {
        l2Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP6_REASON_CODES.WAVE_BOUNDS_VIOLATION,
          path: `cohort-batches.json#${w.waveId}`,
          message: `Wave ${w.waveId} count (${w.conditionCount}, ids=${w.scfIds.length}) violates [${minBatch}, ${maxBatch}].`,
        });
      }
      for (const id of w.scfIds) {
        if (waveMembership.has(id)) {
          l2Issues.push({
            layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
            reasonCode: STEP6_REASON_CODES.DUPLICATE_SCF_ID,
            path: `cohort-batches.json#${w.waveId}`,
            message: `Duplicate scfId "${id}" across cohort waves.`,
          });
        }
        waveMembership.set(id, w.waveId);
      }
    }

    const packetIds = new Set<string>();
    let aggEdges = 0;
    let aggRefs = 0;
    let aggVerified = 0;
    let aggExempted = 0;
    let aggTodos = 0;
    let wave1Seen = 0;

    for (const p of packetsDoc.packets) {
      if (packetIds.has(p.scfId)) {
        l2Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP6_REASON_CODES.DUPLICATE_SCF_ID,
          path: `draft-recovery-packets.json#${p.scfId}`,
          message: `Duplicate packet scfId: ${p.scfId}`,
        });
      }
      packetIds.add(p.scfId);

      const expectedWave = waveMembership.get(p.scfId);
      if (expectedWave !== p.waveId) {
        l2Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP6_REASON_CODES.WAVE_PACKET_MISMATCH,
          path: `draft-recovery-packets.json#${p.scfId}`,
          message: `Packet ${p.scfId} waveId="${p.waveId}" does not match cohort-batches wave="${expectedWave ?? "missing"}".`,
        });
      }

      const isPriority =
        p.evidenceStatus !== "NO_REFERENCES_VERIFIED" || p.graphAnchorRole !== "NOT_ANCHORED";
      if (isPriority && p.waveId !== "WAVE-01") {
        l2Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP6_REASON_CODES.WAVE1_PRIORITY_VIOLATION,
          path: `draft-recovery-packets.json#${p.scfId}`,
          message: `Priority readiness or CRG anchor condition ${p.scfId} must be assigned to WAVE-01 (got ${p.waveId}).`,
        });
      }
      if (p.waveId === "WAVE-01") {
        wave1Seen += 1;
        if (!isPriority) {
          l2Issues.push({
            layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
            reasonCode: STEP6_REASON_CODES.WAVE1_PRIORITY_VIOLATION,
            path: `draft-recovery-packets.json#${p.scfId}`,
            message: `Non-priority condition ${p.scfId} was placed in WAVE-01.`,
          });
        }
      }

      const derivedOpenTodos = p.openTodos.length;
      const derivedSuggestions = p.suggestions.length;
      let derivedPacketRefs = 0;
      let derivedPacketVerified = 0;
      let derivedPacketExempted = 0;
      const derivedPacketExemptionIds = new Set<string>();

      for (const s of p.suggestions) {
        const derivedSuggestionRefs = s.references.length;
        let derivedSuggestionVerified = 0;
        for (const ref of s.references) {
          derivedPacketRefs += 1;
          if (ref.verified === true) {
            derivedSuggestionVerified += 1;
            derivedPacketVerified += 1;
          }
          if (ref.digestExemptionIds.length > 0) {
            derivedPacketExempted += 1;
            for (const ruleId of ref.digestExemptionIds) {
              derivedPacketExemptionIds.add(ruleId);
            }
          }
        }
        if (
          s.referenceCount !== derivedSuggestionRefs ||
          s.verifiedReferenceCount !== derivedSuggestionVerified
        ) {
          l2Issues.push({
            layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
            reasonCode: STEP6_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
            path: `draft-recovery-packets.json#${p.scfId}/${s.conditionId}`,
            message: `Suggestion summary counts (refs=${s.referenceCount}, verified=${s.verifiedReferenceCount}) do not match actual references array (refs=${derivedSuggestionRefs}, verified=${derivedSuggestionVerified}).`,
          });
        }
      }

      const derivedPacketUnverified = derivedPacketRefs - derivedPacketVerified;
      const derivedSortedRuleIds = [...derivedPacketExemptionIds].sort();
      const summaryRuleIds = [...p.referenceSummary.exemptionRuleIds].sort();
      const ruleIdsMatch =
        derivedSortedRuleIds.length === summaryRuleIds.length &&
        derivedSortedRuleIds.every((id, idx) => id === summaryRuleIds[idx]);

      if (
        p.openTodoCount !== derivedOpenTodos ||
        p.suggestionCount !== derivedSuggestions ||
        p.referenceSummary.total !== derivedPacketRefs ||
        p.referenceSummary.verified !== derivedPacketVerified ||
        p.referenceSummary.unverified !== derivedPacketUnverified ||
        p.referenceSummary.digestExempted !== derivedPacketExempted ||
        !ruleIdsMatch
      ) {
        l2Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
          reasonCode: STEP6_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
          path: `draft-recovery-packets.json#${p.scfId}`,
          message: `Packet summary does not match actual arrays on ${p.scfId} (derived refs=${derivedPacketRefs}, verified=${derivedPacketVerified}, exempted=${derivedPacketExempted}, todos=${derivedOpenTodos}, suggestions=${derivedSuggestions}).`,
        });
      }

      aggEdges += derivedSuggestions;
      aggRefs += derivedPacketRefs;
      aggVerified += derivedPacketVerified;
      aggExempted += derivedPacketExempted;
      aggTodos += derivedOpenTodos;
    }

    if (
      waveMembership.size !== packetIds.size ||
      [...waveMembership.keys()].some((id) => !packetIds.has(id))
    ) {
      l2Issues.push({
        layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP6_REASON_CODES.WAVE_PACKET_MISMATCH,
        message: "scfIds in cohort-batches.json and draft-recovery-packets.json do not match 1:1.",
      });
    }

    if (
      wave1Seen !== STEP6_EXPECTED.wave1Count ||
      batchesDoc.counts.wave1Conditions !== STEP6_EXPECTED.wave1Count ||
      manifestDoc.counts.wave1Conditions !== STEP6_EXPECTED.wave1Count
    ) {
      l2Issues.push({
        layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP6_REASON_CODES.WAVE1_PRIORITY_VIOLATION,
        message: `Expected exactly ${STEP6_EXPECTED.wave1Count} Wave 1 priority conditions (saw ${wave1Seen}).`,
      });
    }

    const aggUnverified = aggRefs - aggVerified;
    if (
      aggEdges !== STEP6_EXPECTED.edgeCount ||
      aggRefs !== STEP6_EXPECTED.totalRefs ||
      aggVerified !== STEP6_EXPECTED.verifiedRefs ||
      aggUnverified !== STEP6_EXPECTED.unverifiedRefs ||
      aggExempted !== STEP6_EXPECTED.exemptedRefs ||
      aggTodos !== STEP6_EXPECTED.openTodos ||
      packetsDoc.counts.suggestionEdges !== aggEdges ||
      packetsDoc.counts.totalReferences !== aggRefs ||
      packetsDoc.counts.verifiedReferences !== aggVerified ||
      packetsDoc.counts.unverifiedReferences !== aggUnverified ||
      packetsDoc.counts.digestExemptedReferences !== aggExempted ||
      packetsDoc.counts.openTodos !== aggTodos ||
      manifestDoc.counts.suggestionEdges !== aggEdges ||
      manifestDoc.counts.totalReferences !== aggRefs ||
      manifestDoc.counts.verifiedReferences !== aggVerified ||
      manifestDoc.counts.unverifiedReferences !== aggUnverified ||
      manifestDoc.counts.digestExemptedReferences !== aggExempted ||
      manifestDoc.counts.openTodos !== aggTodos
    ) {
      l2Issues.push({
        layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION,
        reasonCode: STEP6_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
        message: `Aggregate counts drifted from pinned baseline (edges=${aggEdges}, refs=${aggRefs}, verified=${aggVerified}, exempted=${aggExempted}, todos=${aggTodos}).`,
      });
    }
  }

  // Layer 3: Corpus, KB digest, Step 4B regulatory candidate, and citation exemption grounding
  if (packetsDoc) {
    let exactLabelCount = 0;
    let noExactLabelCount = 0;

    for (const p of packetsDoc.packets) {
      if (!input.knownDraftScfIds.has(p.scfId)) {
        l3Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L3_CORPUS_AND_EXEMPTION_GROUNDING,
          reasonCode: STEP6_REASON_CODES.UNGROUNDED_SCF_ID,
          path: `draft-recovery-packets.json#${p.scfId}`,
          message: `Packet references scfId "${p.scfId}" not present in master-condition-queue draft cohort.`,
        });
      }

      const expectedKbSha = input.expectedKbDigests[p.scfId];
      if (!expectedKbSha || p.kbFileSha256 !== expectedKbSha) {
        l3Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L3_CORPUS_AND_EXEMPTION_GROUNDING,
          reasonCode: STEP6_REASON_CODES.KB_DIGEST_MISMATCH,
          path: `draft-recovery-packets.json#${p.scfId}`,
          message: `KB file SHA-256 mismatch for ${p.scfId}: packet=${p.kbFileSha256}, disk=${expectedKbSha ?? "missing"}.`,
        });
      }

      const expectedRegStatus = input.step4bCandidateStatusByScfId.get(p.scfId);
      if (
        p.regulatoryCandidateStatus === "MISSING" ||
        !expectedRegStatus ||
        p.regulatoryCandidateStatus !== expectedRegStatus
      ) {
        l3Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L3_CORPUS_AND_EXEMPTION_GROUNDING,
          reasonCode: STEP6_REASON_CODES.REGULATORY_GROUNDING_MISMATCH,
          path: `draft-recovery-packets.json#${p.scfId}`,
          message: `Step 4B regulatory candidate status mismatch for ${p.scfId}: packet=${p.regulatoryCandidateStatus}, step4b=${expectedRegStatus ?? "missing"}.`,
        });
      }
      if (p.regulatoryCandidateStatus === "EXACT_LABEL_CANDIDATES") exactLabelCount += 1;
      if (p.regulatoryCandidateStatus === "NO_EXACT_LABEL_CANDIDATE") noExactLabelCount += 1;

      if (
        p.openTodoCount !== p.openTodos.length ||
        p.suggestionCount !== p.suggestions.length ||
        p.referenceSummary.total !== p.referenceSummary.verified + p.referenceSummary.unverified
      ) {
        l3Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L3_CORPUS_AND_EXEMPTION_GROUNDING,
          reasonCode: STEP6_REASON_CODES.EXEMPTION_GROUNDING_MISMATCH,
          path: `draft-recovery-packets.json#${p.scfId}`,
          message: `Per-packet todo/suggestion/reference summary arithmetic mismatch on ${p.scfId}.`,
        });
      }

      for (const ruleId of p.referenceSummary.exemptionRuleIds) {
        if (!input.knownExemptionRuleIds.has(ruleId)) {
          l3Issues.push({
            layer: STEP6_VALIDATION_LAYERS.L3_CORPUS_AND_EXEMPTION_GROUNDING,
            reasonCode: STEP6_REASON_CODES.EXEMPTION_GROUNDING_MISMATCH,
            path: `draft-recovery-packets.json#${p.scfId}`,
            message: `Packet ${p.scfId} references undeclared citation exemption rule "${ruleId}".`,
          });
        }
      }

      for (const s of p.suggestions) {
        for (const ref of s.references) {
          for (const ruleId of ref.digestExemptionIds) {
            if (!input.knownExemptionRuleIds.has(ruleId)) {
              l3Issues.push({
                layer: STEP6_VALIDATION_LAYERS.L3_CORPUS_AND_EXEMPTION_GROUNDING,
                reasonCode: STEP6_REASON_CODES.EXEMPTION_GROUNDING_MISMATCH,
                path: `draft-recovery-packets.json#${p.scfId}/${s.conditionId}`,
                message: `Reference on ${p.scfId} -> ${s.conditionId} uses undeclared exemption rule "${ruleId}".`,
              });
            }
          }
        }
      }
    }

    if (
      exactLabelCount !== STEP6_EXPECTED.exactLabelCandidates ||
      noExactLabelCount !== STEP6_EXPECTED.noExactLabelCandidates
    ) {
      l3Issues.push({
        layer: STEP6_VALIDATION_LAYERS.L3_CORPUS_AND_EXEMPTION_GROUNDING,
        reasonCode: STEP6_REASON_CODES.REGULATORY_GROUNDING_MISMATCH,
        message: `Expected Step 4B split ${STEP6_EXPECTED.exactLabelCandidates}/${STEP6_EXPECTED.noExactLabelCandidates}, got ${exactLabelCount}/${noExactLabelCount}.`,
      });
    }
  }

  // Layer 4: Governance, approval authority, runtime eligibility, and reviewer enrollment gate
  if (manifestDoc) checkGovernanceFields(manifestDoc, "manifest.json", l4Issues);
  if (batchesDoc) checkGovernanceFields(batchesDoc, "cohort-batches.json", l4Issues);
  if (packetsDoc) {
    checkGovernanceFields(packetsDoc, "draft-recovery-packets.json", l4Issues);
    for (const p of packetsDoc.packets) {
      checkGovernanceFields(p, `draft-recovery-packets.json#${p.scfId}`, l4Issues);
      if (p.reviewDisposition !== null && !reviewerIds.has(p.reviewDisposition.reviewerId)) {
        l4Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
          reasonCode: STEP6_REASON_CODES.UNENROLLED_REVIEWER_DECISION,
          path: `draft-recovery-packets.json#${p.scfId}`,
          message: `Unenrolled reviewerId "${p.reviewDisposition.reviewerId}" asserted disposition on ${p.scfId}.`,
        });
      }
    }
  }
  if (ledgerDoc) {
    checkGovernanceFields(ledgerDoc, "recovery-ledger.json", l4Issues);
    for (const entry of ledgerDoc.entries) {
      if (!reviewerIds.has(entry.reviewerId)) {
        l4Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
          reasonCode: STEP6_REASON_CODES.UNENROLLED_REVIEWER_DECISION,
          path: `recovery-ledger.json#${entry.scfId}`,
          message: `Unenrolled reviewerId "${entry.reviewerId}" present in recovery-ledger.json.`,
        });
      }
    }
    if (
      reviewers.length === 0 &&
      (ledgerDoc.completedReviews !== 0 ||
        ledgerDoc.enrolledReviewers !== 0 ||
        ledgerDoc.heldOrRetired !== 0 ||
        ledgerDoc.entries.length !== 0)
    ) {
      l4Issues.push({
        layer: STEP6_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
        reasonCode: STEP6_REASON_CODES.LEDGER_NON_EMPTY_WITHOUT_REVIEWERS,
        path: "recovery-ledger.json",
        message: "Recovery ledger reports reviews while GOVERNED_STEP6_REVIEWERS is empty.",
      });
    }
  }

  // Layer 5: Draft flag and published-runtime isolation
  if (packetsDoc) {
    for (const p of packetsDoc.packets) {
      if (p.draftFlag !== true) {
        l5Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L5_DRAFT_AND_PUBLICATION_ISOLATION,
          reasonCode: STEP6_REASON_CODES.DRAFT_FLAG_VIOLATION,
          path: `draft-recovery-packets.json#${p.scfId}`,
          message: `Packet ${p.scfId} has draftFlag=${String(p.draftFlag)} (must remain true).`,
        });
      }
      if (input.publishedRuntimeScfIds.has(p.scfId)) {
        l5Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L5_DRAFT_AND_PUBLICATION_ISOLATION,
          reasonCode: STEP6_REASON_CODES.DRAFT_LEAKED_TO_PUBLISHED_RUNTIME,
          path: `draft-recovery-packets.json#${p.scfId}`,
          message: `Step 6 draft condition ${p.scfId} is present in publishedRuntimeScfIds.`,
        });
      }
    }
  }
  if (ledgerDoc) {
    if (
      reviewers.length === 0 &&
      (ledgerDoc.promotedToPublished !== 0 ||
        ledgerDoc.reviewStatus !== "QUALIFIED_CLINICAL_REVIEW_REQUIRED")
    ) {
      l5Issues.push({
        layer: STEP6_VALIDATION_LAYERS.L5_DRAFT_AND_PUBLICATION_ISOLATION,
        reasonCode: STEP6_REASON_CODES.PREMATURE_PROMOTION_VIOLATION,
        path: "recovery-ledger.json",
        message: `Premature promotion or reviewStatus drift (${ledgerDoc.reviewStatus}, promoted=${ledgerDoc.promotedToPublished}) without enrolled reviewers.`,
      });
    }
  }

  // Layer 6: PHI / FHIR boundary guard across all artifacts
  for (const [rel, text] of input.files.entries()) {
    for (const pat of PHI_AND_FHIR_PATTERNS) {
      if (pat.regex.test(text)) {
        l6Issues.push({
          layer: STEP6_VALIDATION_LAYERS.L6_PHI_AND_FHIR_GUARD,
          reasonCode: STEP6_REASON_CODES.PHI_OR_FHIR_PATTERN_DETECTED,
          path: rel,
          message: `Detected disallowed ${pat.label} pattern in ${rel}.`,
        });
      }
    }
  }

  const layers: Step6LayerResult[] = [
    { layer: STEP6_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY, passed: l1Issues.length === 0, issues: l1Issues },
    { layer: STEP6_VALIDATION_LAYERS.L2_COHORT_AND_WAVE_PARTITION, passed: l2Issues.length === 0, issues: l2Issues },
    { layer: STEP6_VALIDATION_LAYERS.L3_CORPUS_AND_EXEMPTION_GROUNDING, passed: l3Issues.length === 0, issues: l3Issues },
    { layer: STEP6_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE, passed: l4Issues.length === 0, issues: l4Issues },
    { layer: STEP6_VALIDATION_LAYERS.L5_DRAFT_AND_PUBLICATION_ISOLATION, passed: l5Issues.length === 0, issues: l5Issues },
    { layer: STEP6_VALIDATION_LAYERS.L6_PHI_AND_FHIR_GUARD, passed: l6Issues.length === 0, issues: l6Issues },
  ];

  const allIssues = layers.flatMap((l) => l.issues);
  return {
    passed: allIssues.length === 0,
    layers,
    issues: allIssues,
  };
}

export function formatStep6ValidationIssues(result: Step6SetValidationResult): string {
  if (result.passed) return "All 6 Step 6 draft cohort recovery validation layers passed.";
  return result.issues
    .map((i) => `[${i.layer}] ${i.reasonCode}${i.path ? ` (${i.path})` : ""}: ${i.message}`)
    .join("\n");
}
