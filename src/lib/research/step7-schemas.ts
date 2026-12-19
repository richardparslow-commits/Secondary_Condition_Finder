import { z } from "zod";

export const STEP7_WAVE_SCOPE_TYPES = [
  "priority_anchors_and_small_system_cohort",
  "body_system_batch",
] as const;

export type Step7WaveScopeType = (typeof STEP7_WAVE_SCOPE_TYPES)[number];

export const STEP7_HOLD_REASONS = [
  "NO_AUTHORED_RELATIONSHIP",
  "QUARANTINED_POINTER_IDENTITY",
] as const;

export type Step7HoldReason = (typeof STEP7_HOLD_REASONS)[number];

export const STEP7_GRAPH_ANCHOR_ROLES = [
  "ANCHOR_SOURCE",
  "ANCHOR_TARGET",
  "NOT_ANCHORED",
] as const;

export type Step7GraphAnchorRole = (typeof STEP7_GRAPH_ANCHOR_ROLES)[number];

export const STEP7_ONTOLOGY_AUDIT_STATUSES = [
  "AMBIGUOUS_LEXICAL_CANDIDATES",
  "NO_EXACT_ONTOLOGY_MATCH",
  "UNIQUE_LEXICAL_CANDIDATE_REVIEW",
] as const;

export type Step7OntologyAuditStatus = (typeof STEP7_ONTOLOGY_AUDIT_STATUSES)[number];

export const STEP7_REGULATORY_CANDIDATE_STATUSES = [
  "EXACT_LABEL_CANDIDATES",
  "NO_EXACT_LABEL_CANDIDATE",
  "QUARANTINED_POINTER",
] as const;

export type Step7RegulatoryCandidateStatus = (typeof STEP7_REGULATORY_CANDIDATE_STATUSES)[number];

export const STEP7_REVIEW_ACTIONS = [
  "HOLD_QUARANTINED_POINTER",
  "AUTHOR_SUPPORTED_EDGES",
  "CLOSE_INSUFFICIENT_EVIDENCE",
  "CLOSE_SCOPE_DISPOSITION",
] as const;

export type Step7ReviewAction = (typeof STEP7_REVIEW_ACTIONS)[number];

const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/);
const researchWaveIdSchema = z.string().regex(/^WAVE-\d{2}$/);
const packetWaveIdSchema = z.union([researchWaveIdSchema, z.literal("QUARANTINE-HOLD")]);

export const step7ReviewDispositionSchema = z.object({
  scfId: z.string().min(1),
  waveId: packetWaveIdSchema,
  action: z.enum(STEP7_REVIEW_ACTIONS),
  reviewerId: z.string().min(1),
  reviewedAt: z.string().min(1),
  rationale: z.string().min(10),
});

export type Step7ReviewDisposition = z.infer<typeof step7ReviewDispositionSchema>;

const step7TopLevelGovernanceFields = {
  clinicalApproval: z.string().min(1),
  terminologyApproval: z.string().min(1),
  regulatoryApproval: z.string().min(1),
  automatedMedicalApprovals: z.number().int().nonnegative(),
  runtimeEligible: z.boolean(),
};

const step7PacketGovernanceFields = {
  clinicalApproval: z.string().min(1),
  terminologyApproval: z.string().min(1),
  regulatoryApproval: z.string().min(1),
  runtimeEligible: z.boolean(),
};

export const step7WaveSchema = z.object({
  waveId: researchWaveIdSchema,
  label: z.string().min(1),
  scopeType: z.enum(STEP7_WAVE_SCOPE_TYPES),
  bodySystems: z.array(z.string().min(1)).min(1),
  conditionCount: z.number().int().positive(),
  scfIds: z.array(z.string().min(1)).min(1),
});

export const step7QuarantineHoldSchema = z.object({
  waveId: z.literal("QUARANTINE-HOLD"),
  label: z.string().min(1),
  scopeType: z.literal("quarantine_pointer_hold"),
  authoringAllowed: z.boolean(),
  allowedActions: z.array(z.enum(STEP7_REVIEW_ACTIONS)).min(1),
  bodySystems: z.array(z.string().min(1)).min(1),
  conditionCount: z.number().int().nonnegative(),
  scfIds: z.array(z.string().min(1)),
});

export const step7CohortBatchesSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step7-no-suggestion-cohort-batches"),
  plan: z.literal("Phase 1 Step 7"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  sizingBasis: z.object({
    source: z.string().min(1),
    sizingStatus: z.string().min(1),
    recommendedBatchRange: z.tuple([z.number().int().positive(), z.number().int().positive()]),
  }),
  counts: z.object({
    totalNoSuggestionConditions: z.number().int().nonnegative(),
    researchableConditions: z.number().int().nonnegative(),
    quarantinedPointers: z.number().int().nonnegative(),
    waves: z.number().int().nonnegative(),
    wave1Conditions: z.number().int().nonnegative(),
    minWaveSize: z.number().int().nonnegative(),
    maxWaveSize: z.number().int().nonnegative(),
  }),
  ...step7TopLevelGovernanceFields,
  quarantineHold: step7QuarantineHoldSchema,
  waves: z.array(step7WaveSchema),
});

export const step7NoSuggestionPacketSchema = z.object({
  scfId: z.string().min(1),
  preferredName: z.string().min(1),
  aliases: z.array(z.string().min(1)),
  bodySystem: z.string().min(1),
  catalogFile: z.string().min(1),
  waveId: packetWaveIdSchema,
  isQuarantinedPointer: z.boolean(),
  quarantinePointerFor: z.string().min(1).nullable(),
  authoringAllowed: z.boolean(),
  allowedActions: z.array(z.enum(STEP7_REVIEW_ACTIONS)).min(1),
  evidenceStatus: z.literal("NO_AUTHORED_EVIDENCE"),
  holdReason: z.enum(STEP7_HOLD_REASONS),
  holdWayForward: z.string().min(1),
  graphAnchorRole: z.enum(STEP7_GRAPH_ANCHOR_ROLES),
  ontologyAuditStatus: z.enum(STEP7_ONTOLOGY_AUDIT_STATUSES),
  regulatoryCandidateStatus: z.enum(STEP7_REGULATORY_CANDIDATE_STATUSES),
  existingRatingScheduleCitations: z.array(z.string().min(1)),
  riskFlags: z.array(z.string().min(1)),
  terminology: z.object({
    mondoAuditStatus: z.string().min(1),
    mondoCandidateCount: z.number().int().nonnegative(),
    mondoCandidateIds: z.array(z.string().min(1)),
    icd10cmAuditStatus: z.string().min(1),
    icd10cmCandidateCount: z.number().int().nonnegative(),
    icd10cmCandidateCodes: z.array(z.string().min(1)),
    snomedCtUs: z.object({
      sourceStatus: z.string().min(1),
      redistributionPolicy: z.string().min(1),
      candidateCount: z.number().int().nonnegative(),
    }),
  }),
  kbFileSha256: sha256Schema,
  draftFlag: z.boolean(),
  suggestionCount: z.number().int().nonnegative(),
  openTodoCount: z.number().int().nonnegative(),
  openTodos: z.array(z.string().min(1)),
  governanceNoteCount: z.number().int().nonnegative(),
  governanceNotes: z.array(z.string().min(1)),
  quarantine: z
    .object({
      status: z.string().min(1),
      canonicalId: z.string().min(1),
      recordedOn: z.string().min(1),
      record: z.string().min(1),
    })
    .nullable(),
  reviewDisposition: step7ReviewDispositionSchema.nullable(),
  ...step7PacketGovernanceFields,
});

export const step7NoSuggestionPacketsFileSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step7-no-suggestion-packets"),
  plan: z.literal("Phase 1 Step 7"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  counts: z.object({
    conditions: z.number().int().nonnegative(),
    researchableConditions: z.number().int().nonnegative(),
    quarantinedPointers: z.number().int().nonnegative(),
    anchorTargets: z.number().int().nonnegative(),
    congenitalQTraps: z.number().int().nonnegative(),
    authoredSuggestions: z.number().int().nonnegative(),
    openTodos: z.number().int().nonnegative(),
    governanceNotes: z.number().int().nonnegative(),
    exactLabelCandidates: z.number().int().nonnegative(),
    noExactLabelCandidates: z.number().int().nonnegative(),
    quarantinedRegulatoryStatus: z.number().int().nonnegative(),
    snomedCandidates: z.number().int().nonnegative(),
  }),
  ...step7TopLevelGovernanceFields,
  packets: z.array(step7NoSuggestionPacketSchema),
});

export const step7ResearchLedgerSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step7-research-ledger"),
  plan: z.literal("Phase 1 Step 7"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  completedReviews: z.number().int().nonnegative(),
  enrolledReviewers: z.number().int().nonnegative(),
  authoredAndPromoted: z.number().int().nonnegative(),
  closedInsufficientEvidence: z.number().int().nonnegative(),
  closedScopeDisposition: z.number().int().nonnegative(),
  ...step7TopLevelGovernanceFields,
  reviewStatus: z.string().min(1),
  entries: z.array(step7ReviewDispositionSchema),
});

export const step7ManifestSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step7-no-suggestion-manifest"),
  plan: z.literal("Phase 1 Step 7"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  reproducibility: z.object({
    offlineOnly: z.literal(true),
    wallClockReads: z.literal(0),
    networkCalls: z.literal(0),
    protectedCorpusWrites: z.literal(0),
  }),
  inputs: z.record(z.string(), sha256Schema),
  kbFileCount: z.number().int().nonnegative(),
  kbDigestsSha256: sha256Schema,
  outputs: z.record(z.string(), sha256Schema),
  counts: z.object({
    totalNoSuggestionConditions: z.number().int().nonnegative(),
    researchableConditions: z.number().int().nonnegative(),
    quarantinedPointers: z.number().int().nonnegative(),
    anchorTargets: z.number().int().nonnegative(),
    congenitalQTraps: z.number().int().nonnegative(),
    authoredSuggestions: z.number().int().nonnegative(),
    openTodos: z.number().int().nonnegative(),
    governanceNotes: z.number().int().nonnegative(),
    exactLabelCandidates: z.number().int().nonnegative(),
    noExactLabelCandidates: z.number().int().nonnegative(),
    quarantinedRegulatoryStatus: z.number().int().nonnegative(),
    snomedCandidates: z.number().int().nonnegative(),
    waves: z.number().int().nonnegative(),
    wave1Conditions: z.number().int().nonnegative(),
  }),
  ...step7TopLevelGovernanceFields,
});

export type Step7CohortBatches = z.infer<typeof step7CohortBatchesSchema>;
export type Step7NoSuggestionPacket = z.infer<typeof step7NoSuggestionPacketSchema>;
export type Step7NoSuggestionPacketsFile = z.infer<typeof step7NoSuggestionPacketsFileSchema>;
export type Step7ResearchLedger = z.infer<typeof step7ResearchLedgerSchema>;
export type Step7Manifest = z.infer<typeof step7ManifestSchema>;
