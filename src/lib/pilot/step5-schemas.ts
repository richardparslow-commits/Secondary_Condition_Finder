import { z } from "zod";

export const PILOT_CATEGORIES = [
  "published_control",
  "draft_recovery",
  "no_suggestion",
  "ambiguous_terminology_p1",
  "ambiguous_terminology_p2_q_trap",
  "ambiguous_terminology_p3",
  "quarantined_pointer_p0",
  "insufficient_evidence_association",
  "part4_separate_rating",
  "part4_single_evaluation",
  "part4_overlapping_manifestations",
  "part4_bilateral_analogous",
  "insufficient_information",
] as const;

export type PilotCategory = (typeof PILOT_CATEGORIES)[number];

export const PILOT_REVIEW_ACTIONS = [
  "HOLD_QUARANTINED_POINTER",
  "ACCEPT_PILOT_BASELINE",
  "REVISE_EVIDENCE_OR_CODE",
  "WITHHOLD_INSUFFICIENT_EVIDENCE",
  "DEFER_FOR_FACT_DEVELOPMENT",
] as const;

export type PilotReviewAction = (typeof PILOT_REVIEW_ACTIONS)[number];

const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/);

export const pilotReviewerDecisionSchema = z.object({
  scenarioId: z.string().min(1),
  action: z.enum(PILOT_REVIEW_ACTIONS),
  reviewerId: z.string().min(1),
  reviewedAt: z.string().min(1),
  observedMinutes: z.number().positive(),
  rationale: z.string().min(10),
});

export type PilotReviewerDecision = z.infer<typeof pilotReviewerDecisionSchema>;

const pilotGovernanceFields = {
  clinicalApproval: z.string().min(1),
  terminologyApproval: z.string().min(1),
  regulatoryApproval: z.string().min(1),
  automatedMedicalApprovals: z.number().int().nonnegative(),
  runtimeEligible: z.boolean(),
  reviewStatus: z.string().min(1),
};

export const pilotSyntheticIntakeSchema = z.object({
  primaryConditions: z.array(z.string().min(1)).min(1),
  diagnosedConditionIds: z.array(z.string().min(1)).min(1),
  medications: z.array(z.string()),
  treatments: z.array(z.string()),
  symptoms: z.array(z.string()),
  exposures: z.array(z.string()),
  conditionTimeline: z
    .record(
      z.string(),
      z.object({
        onsetYear: z.number().int().min(1900).max(2100).optional(),
        diagnosisYear: z.number().int().min(1900).max(2100).optional(),
      }),
    )
    .optional(),
  notes: z.string(),
});

export const pilotScenarioDefinitionSchema = z.object({
  scenarioId: z.string().min(1),
  order: z.number().int().min(1).max(13),
  category: z.enum(PILOT_CATEGORIES),
  title: z.string().min(1),
  primaryScfIds: z.array(z.string().min(1)).min(1),
  targetScfIds: z.array(z.string().min(1)),
  focusScfId: z.string().min(1),
  syntheticIntake: pilotSyntheticIntakeSchema,
  part4DiagnosticCodes: z.array(z.string().min(1)),
  part4Sections: z.array(z.string().min(1)),
  missingFactCategories: z.array(z.string().min(1)),
  expectedEngineBehavior: z.string().min(1),
  requiredReviewTracks: z.array(z.string().min(1)).min(1),
  reviewerPrompt: z.string().min(1),
  reviewerDecision: pilotReviewerDecisionSchema.nullable(),
  ...pilotGovernanceFields,
});

export const pilotScenariosFileSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step5-13-scenario-definitions"),
  plan: z.literal("Phase 1 Step 5"),
  generator: z.string().min(1),
  syntheticFixturesOnly: z.literal(true),
  scenarioCount: z.number().int().nonnegative(),
  ...pilotGovernanceFields,
  scenarios: z.array(pilotScenarioDefinitionSchema),
});

export const pilotScenarioEvaluationSchema = z.object({
  scenarioId: z.string().min(1),
  order: z.number().int().min(1).max(13),
  category: z.enum(PILOT_CATEGORIES),
  focusScfId: z.string().min(1),
  focusPreferredName: z.string().min(1),
  focusRelationshipCohort: z.string().min(1),
  focusPublicationStatus: z.string().min(1),
  terminologyCheck: z.object({
    packetId: z.string().min(1),
    priorityTier: z.string().min(1),
    allowedActions: z.array(z.string().min(1)),
    riskFlags: z.array(z.string().min(1)),
    mondoCandidateCount: z.number().int().nonnegative(),
    icd10cmCandidateCount: z.number().int().nonnegative(),
    icd10cmCandidateCodes: z.array(z.string().min(1)),
    snomedCtUs: z.object({
      status: z.string().min(1),
      redistributionPolicy: z.string().min(1),
      candidateCount: z.number().int().nonnegative(),
    }),
    quarantinePointerFor: z.string().nullable(),
  }),
  kbCheck: z
    .object({
      primaryId: z.string().min(1),
      targetId: z.string().min(1),
      primaryFileSha256: sha256Schema,
      primaryDraft: z.boolean(),
      edgePresent: z.boolean(),
      runtimeEligibleInPublishedEngine: z.boolean(),
      nexusClassification: z.string().nullable(),
      etiologicalConsensus: z.string().nullable(),
      sourceReferenceCount: z.number().int().nonnegative(),
      evidenceGapCount: z.number().int().nonnegative(),
    })
    .nullable(),
  part4Check: z.object({
    editionDate: z.string().min(1),
    diagnosticCodes: z.array(
      z.object({
        code: z.string().min(1),
        sectionCitation: z.string().min(1),
        title: z.string().min(1),
        status: z.string().min(1),
        analogousEligible: z.boolean(),
        sourceEditionDate: z.string().min(1),
        sourceChecksum: sha256Schema,
        regulatoryApproval: z.string().min(1),
      }),
    ),
    sections: z.array(
      z.object({
        sectionId: z.string().min(1),
        citation: z.string().min(1),
        heading: z.string().min(1),
        status: z.string().min(1),
        contentSha256: sha256Schema,
        regulatoryApproval: z.string().min(1),
      }),
    ),
  }),
  missingFactCategories: z.array(z.string().min(1)),
  expectedEngineBehavior: z.string().min(1),
  deterministicCheckPassed: z.boolean(),
  reviewerDecision: pilotReviewerDecisionSchema.nullable(),
  ...pilotGovernanceFields,
});

export const pilotEvaluationReportSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step5-13-scenario-evaluation-report"),
  plan: z.literal("Phase 1 Step 5"),
  generator: z.string().min(1),
  part4EditionDate: z.string().min(1),
  inputDigests: z.record(z.string(), sha256Schema),
  summary: z.object({
    scenarioCount: z.number().int().nonnegative(),
    masterQueueIdentityCount: z.number().int().nonnegative(),
    publishedQueueCount: z.number().int().nonnegative(),
    draftQueueCount: z.number().int().nonnegative(),
    noSuggestionQueueCount: z.number().int().nonnegative(),
    quarantinedScenarioCount: z.number().int().nonnegative(),
    congenitalQTrapCount: z.number().int().nonnegative(),
    conflictingPart4DcCount: z.number().int().nonnegative(),
    snomedCandidateCount: z.number().int().nonnegative(),
    allDeterministicChecksPassed: z.boolean(),
    automatedMedicalApprovals: z.number().int().nonnegative(),
    runtimeEligibleCount: z.number().int().nonnegative(),
  }),
  ...pilotGovernanceFields,
  scenarios: z.array(pilotScenarioEvaluationSchema),
});

export const pilotThroughputLedgerSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step5-reviewer-throughput-ledger"),
  plan: z.literal("Phase 1 Step 5"),
  generator: z.string().min(1),
  targetPilotScenarioCount: z.number().int().positive(),
  completedReviews: z.number().int().nonnegative(),
  enrolledReviewers: z.number().int().nonnegative(),
  observedMeanMinutesPerScenario: z.number().positive().nullable(),
  downstreamBatchSizing: z.object({
    step6DraftCohortCount: z.number().int().nonnegative(),
    step7NoSuggestionCohortCount: z.number().int().nonnegative(),
    step8PublishedReverificationCount: z.number().int().nonnegative(),
    recommendedInitialDraftBatchRange: z.tuple([z.number().int().positive(), z.number().int().positive()]),
    recommendedInitialNewResearchBatchRange: z.tuple([z.number().int().positive(), z.number().int().positive()]),
    sizingStatus: z.string().min(1),
  }),
  ...pilotGovernanceFields,
  entries: z.array(pilotReviewerDecisionSchema),
});

export const pilotManifestSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step5-13-scenario-pilot-manifest"),
  plan: z.literal("Phase 1 Step 5"),
  generator: z.string().min(1),
  reproducibility: z.object({
    offlineOnly: z.literal(true),
    wallClockReads: z.literal(0),
    networkCalls: z.literal(0),
    protectedCorpusWrites: z.literal(0),
  }),
  inputDigests: z.record(z.string(), sha256Schema),
  outputDigests: z.record(z.string(), sha256Schema),
  counts: z.object({
    scenarioCount: z.number().int().nonnegative(),
    masterQueueIdentityCount: z.number().int().nonnegative(),
    quarantinedScenarioCount: z.number().int().nonnegative(),
    congenitalQTrapCount: z.number().int().nonnegative(),
    conflictingPart4DcCount: z.number().int().nonnegative(),
    snomedCandidateCount: z.number().int().nonnegative(),
    completedReviews: z.number().int().nonnegative(),
    enrolledReviewers: z.number().int().nonnegative(),
    automatedMedicalApprovals: z.number().int().nonnegative(),
    runtimeEligibleCount: z.number().int().nonnegative(),
  }),
  reconciliationChecks: z.record(z.string(), z.boolean()),
  ...pilotGovernanceFields,
});

export type PilotScenariosFile = z.infer<typeof pilotScenariosFileSchema>;
export type PilotEvaluationReport = z.infer<typeof pilotEvaluationReportSchema>;
export type PilotThroughputLedger = z.infer<typeof pilotThroughputLedgerSchema>;
export type PilotManifest = z.infer<typeof pilotManifestSchema>;
