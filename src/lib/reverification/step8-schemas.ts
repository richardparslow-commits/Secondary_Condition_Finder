import { z } from "zod";

export const STEP8_WAVE_SCOPE_TYPES = [
  "priority_causal_actionable_and_anchors",
  "combined_small_body_systems",
  "body_system_batch",
] as const;

export type Step8WaveScopeType = (typeof STEP8_WAVE_SCOPE_TYPES)[number];

export const STEP8_NEXUS_CLASSIFICATIONS = [
  "ASSOCIATION_ONLY",
  "DIRECT_CAUSATION",
  "AGGRAVATION",
] as const;

export type Step8NexusClassification = (typeof STEP8_NEXUS_CLASSIFICATIONS)[number];

export const STEP8_DIGEST_POSITIONS = ["digested", "exempt", "actionable"] as const;

export type Step8DigestPosition = (typeof STEP8_DIGEST_POSITIONS)[number];

export const STEP8_GRAPH_ANCHOR_ROLES = [
  "ANCHOR_SOURCE",
  "ANCHOR_TARGET",
  "NOT_ANCHORED",
] as const;

export const STEP8_ONTOLOGY_AUDIT_STATUSES = [
  "AMBIGUOUS_LEXICAL_CANDIDATES",
  "NO_EXACT_ONTOLOGY_MATCH",
  "UNIQUE_LEXICAL_CANDIDATE_REVIEW",
] as const;

export const STEP8_REGULATORY_CANDIDATE_STATUSES = [
  "EXACT_LABEL_CANDIDATES",
  "NO_EXACT_LABEL_CANDIDATE",
] as const;

export const STEP8_REVIEW_ACTIONS = [
  "REAFFIRM_PUBLISHED",
  "DOWNGRADE_TO_ASSOCIATION_ONLY",
  "WITHDRAW_TO_DRAFT",
  "CAPTURE_ACTIONABLE_DIGEST",
] as const;

export type Step8ReviewAction = (typeof STEP8_REVIEW_ACTIONS)[number];

const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/);
const waveIdSchema = z.string().regex(/^WAVE-\d{2}$/);
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const step8ReviewDispositionSchema = z.object({
  scfId: z.string().min(1),
  waveId: waveIdSchema,
  action: z.enum(STEP8_REVIEW_ACTIONS),
  reviewerId: z.string().min(1),
  reviewedAt: z.string().min(1),
  rationale: z.string().min(10),
});

export type Step8ReviewDisposition = z.infer<typeof step8ReviewDispositionSchema>;

const step8TopLevelGovernanceFields = {
  clinicalApproval: z.string().min(1),
  terminologyApproval: z.string().min(1),
  regulatoryApproval: z.string().min(1),
  automatedMedicalApprovals: z.number().int().nonnegative(),
  runtimeEligible: z.boolean(),
};

const step8PacketGovernanceFields = {
  clinicalApproval: z.string().min(1),
  terminologyApproval: z.string().min(1),
  regulatoryApproval: z.string().min(1),
  runtimeEligible: z.boolean(),
};

export const step8WaveSchema = z.object({
  waveId: waveIdSchema,
  label: z.string().min(1),
  scopeType: z.enum(STEP8_WAVE_SCOPE_TYPES),
  bodySystems: z.array(z.string().min(1)).min(1),
  conditionCount: z.number().int().positive(),
  scfIds: z.array(z.string().min(1)).min(1),
});

export const step8CohortBatchesSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step8-published-reverification-batches"),
  plan: z.literal("Phase 1 Step 8"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  sizingBasis: z.object({
    source: z.string().min(1),
    sizingStatus: z.string().min(1),
    recommendedBatchRange: z.tuple([z.number().int().positive(), z.number().int().positive()]),
  }),
  counts: z.object({
    totalPublishedConditions: z.number().int().nonnegative(),
    priorityConditions: z.number().int().nonnegative(),
    waves: z.number().int().nonnegative(),
    priorityWaves: z.number().int().nonnegative(),
    wave1Conditions: z.number().int().nonnegative(),
    wave2Conditions: z.number().int().nonnegative(),
    minWaveSize: z.number().int().nonnegative(),
    maxWaveSize: z.number().int().nonnegative(),
  }),
  ...step8TopLevelGovernanceFields,
  waves: z.array(step8WaveSchema),
});

export const step8ReferenceSchema = z.object({
  citation: z.string().min(1),
  sourceUrl: z.string().min(1),
  verified: z.boolean(),
  verificationScope: z.string().nullable(),
  authorityCategory: z.string().nullable(),
  hasContentDigest: z.boolean(),
  digestPosition: z.enum(STEP8_DIGEST_POSITIONS),
  digestExemptionIds: z.array(z.string().min(1)),
});

export const step8SuggestionSchema = z.object({
  conditionId: z.string().min(1),
  rank: z.number().int().positive(),
  nexusClassification: z.enum(STEP8_NEXUS_CLASSIFICATIONS),
  causationStatus: z.string().nullable(),
  referenceCount: z.number().int().nonnegative(),
  verifiedReferenceCount: z.number().int().nonnegative(),
  actionableDigestReferenceCount: z.number().int().nonnegative(),
  references: z.array(step8ReferenceSchema),
});

export const step8PublishedPacketSchema = z.object({
  scfId: z.string().min(1),
  preferredName: z.string().min(1),
  aliases: z.array(z.string().min(1)),
  bodySystem: z.string().min(1),
  catalogFile: z.string().min(1),
  waveId: waveIdSchema,
  isQuarantinedPointer: z.boolean(),
  currentlyPublishedInKb: z.boolean(),
  publicationInGitIsNotEvidenceSignOff: z.literal(true),
  evidenceStatus: z.literal("ALL_REFERENCES_VERIFIED"),
  holdReason: z.literal("PUBLISHED_EVIDENCE_RECHECK_PENDING"),
  holdWayForward: z.string().min(1),
  graphAnchorRole: z.enum(STEP8_GRAPH_ANCHOR_ROLES),
  ontologyAuditStatus: z.enum(STEP8_ONTOLOGY_AUDIT_STATUSES),
  regulatoryCandidateStatus: z.enum(STEP8_REGULATORY_CANDIDATE_STATUSES),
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
  edgeClassificationSummary: z.object({
    associationOnly: z.number().int().nonnegative(),
    directCausation: z.number().int().nonnegative(),
    aggravation: z.number().int().nonnegative(),
  }),
  openTodoCount: z.number().int().nonnegative(),
  openTodos: z.array(z.string().min(1)),
  governanceNoteCount: z.number().int().nonnegative(),
  governanceNotes: z.array(z.string().min(1)),
  referenceSummary: z.object({
    total: z.number().int().nonnegative(),
    verified: z.number().int().nonnegative(),
    unverified: z.number().int().nonnegative(),
    digested: z.number().int().nonnegative(),
    digestExempted: z.number().int().nonnegative(),
    actionableDigest: z.number().int().nonnegative(),
    exemptionRuleIds: z.array(z.string().min(1)),
  }),
  suggestions: z.array(step8SuggestionSchema),
  reviewDisposition: step8ReviewDispositionSchema.nullable(),
  ...step8PacketGovernanceFields,
});

export const step8PublishedPacketsFileSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step8-published-reverification-packets"),
  plan: z.literal("Phase 1 Step 8"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  exemptionAsOfDate: isoDateSchema,
  counts: z.object({
    conditions: z.number().int().nonnegative(),
    priorityConditions: z.number().int().nonnegative(),
    causalOrAggravationConditions: z.number().int().nonnegative(),
    actionableDigestConditions: z.number().int().nonnegative(),
    anchorTargets: z.number().int().nonnegative(),
    edges: z.number().int().nonnegative(),
    associationOnlyEdges: z.number().int().nonnegative(),
    directCausationEdges: z.number().int().nonnegative(),
    aggravationEdges: z.number().int().nonnegative(),
    references: z.number().int().nonnegative(),
    verifiedReferences: z.number().int().nonnegative(),
    unverifiedReferences: z.number().int().nonnegative(),
    digestedReferences: z.number().int().nonnegative(),
    digestExemptedReferences: z.number().int().nonnegative(),
    actionableDigestReferences: z.number().int().nonnegative(),
    openTodos: z.number().int().nonnegative(),
    governanceNotes: z.number().int().nonnegative(),
    exactLabelCandidates: z.number().int().nonnegative(),
    noExactLabelCandidates: z.number().int().nonnegative(),
    snomedCandidates: z.number().int().nonnegative(),
  }),
  ...step8TopLevelGovernanceFields,
  packets: z.array(step8PublishedPacketSchema),
});

export const step8ReverificationLedgerSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step8-reverification-ledger"),
  plan: z.literal("Phase 1 Step 8"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  completedReviews: z.number().int().nonnegative(),
  enrolledReviewers: z.number().int().nonnegative(),
  reaffirmedPublished: z.number().int().nonnegative(),
  downgradedToAssociation: z.number().int().nonnegative(),
  withdrawnToDraft: z.number().int().nonnegative(),
  ...step8TopLevelGovernanceFields,
  reviewStatus: z.string().min(1),
  entries: z.array(step8ReviewDispositionSchema),
});

export const step8ManifestSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step8-published-reverification-manifest"),
  plan: z.literal("Phase 1 Step 8"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  exemptionAsOfDate: isoDateSchema,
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
    totalPublishedConditions: z.number().int().nonnegative(),
    priorityConditions: z.number().int().nonnegative(),
    causalOrAggravationConditions: z.number().int().nonnegative(),
    actionableDigestConditions: z.number().int().nonnegative(),
    anchorTargets: z.number().int().nonnegative(),
    edges: z.number().int().nonnegative(),
    associationOnlyEdges: z.number().int().nonnegative(),
    directCausationEdges: z.number().int().nonnegative(),
    aggravationEdges: z.number().int().nonnegative(),
    references: z.number().int().nonnegative(),
    verifiedReferences: z.number().int().nonnegative(),
    unverifiedReferences: z.number().int().nonnegative(),
    digestedReferences: z.number().int().nonnegative(),
    digestExemptedReferences: z.number().int().nonnegative(),
    actionableDigestReferences: z.number().int().nonnegative(),
    openTodos: z.number().int().nonnegative(),
    governanceNotes: z.number().int().nonnegative(),
    exactLabelCandidates: z.number().int().nonnegative(),
    noExactLabelCandidates: z.number().int().nonnegative(),
    snomedCandidates: z.number().int().nonnegative(),
    waves: z.number().int().nonnegative(),
    wave1Conditions: z.number().int().nonnegative(),
    wave2Conditions: z.number().int().nonnegative(),
  }),
  ...step8TopLevelGovernanceFields,
});

export type Step8CohortBatches = z.infer<typeof step8CohortBatchesSchema>;
export type Step8PublishedPacket = z.infer<typeof step8PublishedPacketSchema>;
export type Step8PublishedPacketsFile = z.infer<typeof step8PublishedPacketsFileSchema>;
export type Step8ReverificationLedger = z.infer<typeof step8ReverificationLedgerSchema>;
export type Step8Manifest = z.infer<typeof step8ManifestSchema>;
