import { z } from "zod";

export const STEP6_WAVE_SCOPE_TYPES = [
  "priority_readiness_and_anchors",
  "body_system_batch",
  "multi_system_tail",
] as const;

export type Step6WaveScopeType = (typeof STEP6_WAVE_SCOPE_TYPES)[number];

export const STEP6_EVIDENCE_STATUSES = [
  "ALL_REFERENCES_VERIFIED",
  "PARTIALLY_VERIFIED",
  "NO_REFERENCES_VERIFIED",
] as const;

export type Step6EvidenceStatus = (typeof STEP6_EVIDENCE_STATUSES)[number];

export const STEP6_GRAPH_ANCHOR_ROLES = [
  "ANCHOR_SOURCE",
  "ANCHOR_TARGET",
  "NOT_ANCHORED",
] as const;

export type Step6GraphAnchorRole = (typeof STEP6_GRAPH_ANCHOR_ROLES)[number];

export const STEP6_ONTOLOGY_AUDIT_STATUSES = [
  "AMBIGUOUS_LEXICAL_CANDIDATES",
  "NO_EXACT_ONTOLOGY_MATCH",
  "UNIQUE_LEXICAL_CANDIDATE_REVIEW",
] as const;

export type Step6OntologyAuditStatus = (typeof STEP6_ONTOLOGY_AUDIT_STATUSES)[number];

export const STEP6_REGULATORY_CANDIDATE_STATUSES = [
  "EXACT_LABEL_CANDIDATES",
  "NO_EXACT_LABEL_CANDIDATE",
  "MISSING",
] as const;

export type Step6RegulatoryCandidateStatus = (typeof STEP6_REGULATORY_CANDIDATE_STATUSES)[number];

export const STEP6_REVIEW_DISPOSITIONS = [
  "PROMOTE_TO_PUBLISHED_CANDIDATE",
  "HOLD_PENDING_CITATIONS",
  "HOLD_PENDING_CLINICAL_REVIEW",
  "RETIRE_CONDITION",
] as const;

export type Step6ReviewDispositionAction = (typeof STEP6_REVIEW_DISPOSITIONS)[number];

const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/);
const waveIdSchema = z.string().regex(/^WAVE-\d{2}$/);

export const step6ReviewDispositionSchema = z.object({
  scfId: z.string().min(1),
  waveId: waveIdSchema,
  disposition: z.enum(STEP6_REVIEW_DISPOSITIONS),
  reviewerId: z.string().min(1),
  reviewedAt: z.string().min(1),
  rationale: z.string().min(10),
});

export type Step6ReviewDisposition = z.infer<typeof step6ReviewDispositionSchema>;

const step6TopLevelGovernanceFields = {
  clinicalApproval: z.string().min(1),
  terminologyApproval: z.string().min(1),
  regulatoryApproval: z.string().min(1),
  automatedMedicalApprovals: z.number().int().nonnegative(),
  runtimeEligible: z.boolean(),
};

const step6PacketGovernanceFields = {
  clinicalApproval: z.string().min(1),
  terminologyApproval: z.string().min(1),
  regulatoryApproval: z.string().min(1),
  runtimeEligible: z.boolean(),
};

export const step6WaveSchema = z.object({
  waveId: waveIdSchema,
  label: z.string().min(1),
  scopeType: z.enum(STEP6_WAVE_SCOPE_TYPES),
  bodySystems: z.array(z.string().min(1)).min(1),
  conditionCount: z.number().int().positive(),
  scfIds: z.array(z.string().min(1)).min(1),
});

export const step6CohortBatchesSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step6-cohort-batches"),
  plan: z.literal("Phase 1 Step 6"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  sizingBasis: z.object({
    source: z.string().min(1),
    sizingStatus: z.string().min(1),
    recommendedBatchRange: z.tuple([z.number().int().positive(), z.number().int().positive()]),
  }),
  counts: z.object({
    draftConditions: z.number().int().nonnegative(),
    waves: z.number().int().nonnegative(),
    wave1Conditions: z.number().int().nonnegative(),
    minWaveSize: z.number().int().nonnegative(),
    maxWaveSize: z.number().int().nonnegative(),
  }),
  ...step6TopLevelGovernanceFields,
  waves: z.array(step6WaveSchema),
});

export const step6ReferenceDetailSchema = z.object({
  citation: z.string(),
  sourceUrl: z.string(),
  verified: z.boolean(),
  verificationScope: z.string().nullable(),
  authorityCategory: z.string().nullable(),
  digestExemptionIds: z.array(z.string().min(1)),
});

export const step6SuggestionSummarySchema = z.object({
  conditionId: z.string().min(1),
  rank: z.number().int().nonnegative(),
  nexusClassification: z.string().nullable(),
  causationStatus: z.string().nullable(),
  etiologicalConsensus: z.string().nullable(),
  requiresSpecificDbqEvidence: z.boolean(),
  referenceCount: z.number().int().nonnegative(),
  verifiedReferenceCount: z.number().int().nonnegative(),
  references: z.array(step6ReferenceDetailSchema),
});

export const step6DraftRecoveryPacketSchema = z.object({
  scfId: z.string().min(1),
  preferredName: z.string().min(1),
  bodySystem: z.string().min(1),
  waveId: waveIdSchema,
  evidenceStatus: z.enum(STEP6_EVIDENCE_STATUSES),
  holdReason: z.string().min(1),
  holdWayForward: z.string().min(1),
  graphAnchorRole: z.enum(STEP6_GRAPH_ANCHOR_ROLES),
  ontologyAuditStatus: z.enum(STEP6_ONTOLOGY_AUDIT_STATUSES),
  regulatoryCandidateStatus: z.enum(STEP6_REGULATORY_CANDIDATE_STATUSES),
  existingRatingScheduleCitations: z.array(z.string().min(1)),
  kbFileSha256: sha256Schema,
  draftFlag: z.boolean(),
  openTodoCount: z.number().int().nonnegative(),
  openTodos: z.array(z.string().min(1)),
  suggestionCount: z.number().int().nonnegative(),
  referenceSummary: z.object({
    total: z.number().int().nonnegative(),
    verified: z.number().int().nonnegative(),
    unverified: z.number().int().nonnegative(),
    digestExempted: z.number().int().nonnegative(),
    exemptionRuleIds: z.array(z.string().min(1)),
  }),
  suggestions: z.array(step6SuggestionSummarySchema),
  reviewDisposition: step6ReviewDispositionSchema.nullable(),
  ...step6PacketGovernanceFields,
});

export const step6DraftRecoveryPacketsFileSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step6-draft-recovery-packets"),
  plan: z.literal("Phase 1 Step 6"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  counts: z.object({
    conditions: z.number().int().nonnegative(),
    suggestionEdges: z.number().int().nonnegative(),
    totalReferences: z.number().int().nonnegative(),
    verifiedReferences: z.number().int().nonnegative(),
    unverifiedReferences: z.number().int().nonnegative(),
    digestExemptedReferences: z.number().int().nonnegative(),
    openTodos: z.number().int().nonnegative(),
  }),
  ...step6TopLevelGovernanceFields,
  packets: z.array(step6DraftRecoveryPacketSchema),
});

export const step6RecoveryLedgerSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step6-recovery-ledger"),
  plan: z.literal("Phase 1 Step 6"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  completedReviews: z.number().int().nonnegative(),
  enrolledReviewers: z.number().int().nonnegative(),
  promotedToPublished: z.number().int().nonnegative(),
  heldOrRetired: z.number().int().nonnegative(),
  ...step6TopLevelGovernanceFields,
  reviewStatus: z.string().min(1),
  entries: z.array(step6ReviewDispositionSchema),
});

export const step6ManifestSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step6-recovery-manifest"),
  plan: z.literal("Phase 1 Step 6"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  inputs: z.record(z.string(), z.union([sha256Schema, z.number().int().nonnegative()])),
  kbFileCount: z.number().int().nonnegative().optional(),
  kbDigestsSha256: sha256Schema.optional(),
  outputs: z.record(z.string(), sha256Schema),
  counts: z.object({
    draftConditions: z.number().int().nonnegative(),
    suggestionEdges: z.number().int().nonnegative(),
    totalReferences: z.number().int().nonnegative(),
    verifiedReferences: z.number().int().nonnegative(),
    unverifiedReferences: z.number().int().nonnegative(),
    digestExemptedReferences: z.number().int().nonnegative(),
    openTodos: z.number().int().nonnegative(),
    waves: z.number().int().nonnegative(),
    wave1Conditions: z.number().int().nonnegative(),
  }),
  ...step6TopLevelGovernanceFields,
});

export type Step6CohortBatches = z.infer<typeof step6CohortBatchesSchema>;
export type Step6DraftRecoveryPacket = z.infer<typeof step6DraftRecoveryPacketSchema>;
export type Step6DraftRecoveryPacketsFile = z.infer<typeof step6DraftRecoveryPacketsFileSchema>;
export type Step6RecoveryLedger = z.infer<typeof step6RecoveryLedgerSchema>;
export type Step6Manifest = z.infer<typeof step6ManifestSchema>;
