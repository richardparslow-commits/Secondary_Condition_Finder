import { z } from "zod";

const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/);

const step9GovernanceFields = {
  clinicalApproval: z.string().min(1),
  terminologyApproval: z.string().min(1),
  regulatoryApproval: z.string().min(1),
  automatedMedicalApprovals: z.number().int().nonnegative(),
  runtimeEligible: z.boolean(),
  releaseReady: z.boolean(),
};

const step9RefStepSummarySchema = z.object({
  total: z.number().int().nonnegative(),
  verified: z.number().int().nonnegative(),
  unverified: z.number().int().nonnegative(),
  digested: z.number().int().nonnegative(),
  digestExempted: z.number().int().nonnegative(),
  actionableDigest: z.number().int().nonnegative(),
});

const step9RegStepSummarySchema = z.object({
  exact: z.number().int().nonnegative(),
  noExact: z.number().int().nonnegative(),
  quarantined: z.number().int().nonnegative(),
});

export const step9CohortPartitionAuditSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step9-cohort-partition-audit"),
  plan: z.literal("Phase 1 Step 9"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  identityPartition: z.object({
    masterQueueIdentities: z.number().int().nonnegative(),
    step6DraftConditions: z.number().int().nonnegative(),
    step7NoSuggestionConditions: z.number().int().nonnegative(),
    step7ResearchableConditions: z.number().int().nonnegative(),
    step7QuarantinedPointers: z.number().int().nonnegative(),
    step8PublishedConditions: z.number().int().nonnegative(),
    unionCount: z.number().int().nonnegative(),
    exactDisjointPartition: z.boolean(),
    overlaps: z.object({
      step6AndStep7: z.number().int().nonnegative(),
      step6AndStep8: z.number().int().nonnegative(),
      step7AndStep8: z.number().int().nonnegative(),
    }),
    missingFromUnionCount: z.number().int().nonnegative(),
    extraOutsideQueueCount: z.number().int().nonnegative(),
  }),
  distinct324PopulationsGuard: z.object({
    step6DraftCohortCount: z.number().int().nonnegative(),
    mondoNoExactOntologyMatchCount: z.number().int().nonnegative(),
    overlapCount: z.number().int().nonnegative(),
    step6DraftOnlyCount: z.number().int().nonnegative(),
    noExactOntologyOnlyCount: z.number().int().nonnegative(),
    populationsAreDistinct: z.boolean(),
    policy: z.string().min(1),
  }),
  waveTotals: z.object({
    step6DraftWaves: z.number().int().nonnegative(),
    step7NoSuggestionWaves: z.number().int().nonnegative(),
    step8PublishedWaves: z.number().int().nonnegative(),
    totalActiveWaves: z.number().int().nonnegative(),
    quarantinedPointerHolds: z.number().int().nonnegative(),
    step5SizingBasis: z.object({
      step6DraftCohortCount: z.number().int().nonnegative(),
      step7NoSuggestionCohortCount: z.number().int().nonnegative(),
      step8PublishedReverificationCount: z.number().int().nonnegative(),
      recommendedInitialDraftBatchRange: z.tuple([
        z.number().int().positive(),
        z.number().int().positive(),
      ]),
      recommendedInitialNewResearchBatchRange: z.tuple([
        z.number().int().positive(),
        z.number().int().positive(),
      ]),
      sizingStatus: z.string().min(1),
    }),
  }),
  pathwayParity: z.object({
    totalAuthoredPathways: z.number().int().nonnegative(),
    step6DraftPathways: z.number().int().nonnegative(),
    step7NoSuggestionPathways: z.number().int().nonnegative(),
    step8PublishedPathways: z.number().int().nonnegative(),
    step2CampaignInitialDirectional: z.number().int().nonnegative(),
    step2CampaignRemainder: z.number().int().nonnegative(),
    step2AllPathwayIdsSha256: sha256Schema,
    derivedCohortPathwayIdsSha256: sha256Schema,
    exactPairSetParity: z.boolean(),
  }),
  referenceReconciliation: z.object({
    totalReferences: z.number().int().nonnegative(),
    verifiedReferences: z.number().int().nonnegative(),
    unverifiedReferences: z.number().int().nonnegative(),
    digestedReferences: z.number().int().nonnegative(),
    digestExemptedReferences: z.number().int().nonnegative(),
    actionableDigestReferences: z.number().int().nonnegative(),
    matchesStep1Baseline1704: z.boolean(),
    byStep: z.object({
      step6: step9RefStepSummarySchema,
      step7: step9RefStepSummarySchema,
      step8: step9RefStepSummarySchema,
    }),
    actionableDigestItems: z.array(
      z.object({
        scfId: z.string().min(1),
        targetConditionId: z.string().min(1),
        citation: z.string().min(1),
        sourceUrl: z.string().min(1),
      }),
    ),
  }),
  regulatoryStep4bReconciliation: z.object({
    exactLabelCandidates: z.number().int().nonnegative(),
    noExactLabelCandidates: z.number().int().nonnegative(),
    quarantinedPointers: z.number().int().nonnegative(),
    byStep: z.object({
      step6: step9RegStepSummarySchema,
      step7: step9RegStepSummarySchema,
      step8: step9RegStepSummarySchema,
    }),
    step4bPendingRegulatoryDecisions: z.number().int().nonnegative(),
    step4bPendingExclusions: z.number().int().nonnegative(),
    part4DiagnosticCodeRecords: z.number().int().nonnegative(),
    part4InventoryArtifact: z.string().min(1),
  }),
  terminologyCrosswalkSummary: z.object({
    totalIdentities: z.number().int().nonnegative(),
    activeCatalogIdentities: z.number().int().nonnegative(),
    quarantinedPointers: z.number().int().nonnegative(),
    mondoAuditStatus: z.record(z.string(), z.number().int().nonnegative()),
    icd10cmAuditStatus: z.record(z.string(), z.number().int().nonnegative()),
    snomedCtUsCandidateLinks: z.number().int().nonnegative(),
    adjudicationPacketCount: z.number().int().nonnegative(),
  }),
  ...step9GovernanceFields,
});

const step9TigerEditionSchema = z.object({
  edition: sha256Schema,
  role: z.string().min(1),
  gitRevision: z.string().min(1),
  conditions: z.number().int().nonnegative(),
  publishedConditions: z.number().int().nonnegative(),
  publishedPathways: z.number().int().nonnegative(),
  draftPathways: z.number().int().nonnegative(),
  totalPathways: z.number().int().nonnegative(),
  disposition: z.string().min(1),
});

export const step9TigerDevAndRunIdSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step9-tiger-dev-and-runid-reconciliation"),
  plan: z.literal("Phase 1 Step 9"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  tigerDevEditions: z.object({
    preservedHistoricalReference: step9TigerEditionSchema,
    approvedEngineeringBaseline: step9TigerEditionSchema,
    offsetExplained: z.object({
      publishedConditionsDelta: z.number().int(),
      publishedPathwaysDelta: z.number().int(),
      totalIdentitiesDelta: z.number().int(),
      totalPathwaysDelta: z.number().int(),
      explanation: z.string().min(1),
    }),
    futureReleaseEdition: z.object({
      edition: z.string().nullable(),
      role: z.string().min(1),
      status: z.string().min(1),
      generatedAfter: z.string().min(1),
    }),
  }),
  runIdDriftBlockerB6: z.object({
    blockerId: z.literal("B6"),
    databaseResidentRunId: sha256Schema,
    ciGeneratedRunIdAtBaseline: sha256Schema,
    ciRunIdPresentInDatabase: z.boolean(),
    isDataCorruption: z.boolean(),
    explanation: z.string().min(1),
    hardcodedScriptCount: z.number().int().nonnegative(),
    hardcodedScripts: z.array(
      z.object({
        scriptPath: z.string().min(1),
        exists: z.boolean(),
        referencesDatabaseResidentRunId: z.boolean(),
        fileSha256: sha256Schema.nullable(),
      }),
    ),
    reconciliationDisposition: z.string().min(1),
    allowedOwnerOptions: z.array(z.string().min(1)).min(1),
  }),
  ...step9GovernanceFields,
});

export const step9ReleaseScopeAndGatesSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step9-release-scope-and-gates-ledger"),
  plan: z.literal("Phase 1 Step 9"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  dynamicReleaseScopeContract: z.object({
    computedDynamically: z.boolean(),
    historicalBaselineNeverUsedAsReleaseDenominator: z.boolean(),
    derivationFormula: z.string().min(1),
    historicalBaselineIdentities: z.number().int().nonnegative(),
    approvedAdmissionsCount: z.number().int().nonnegative(),
    ownerRemovalsCount: z.number().int().nonnegative(),
    currentDerivedReleaseScopeIdentities: z.number().int().nonnegative(),
    releaseScopeManifestCount: z.number().int().nonnegative(),
    admissionQueueEntries: z.number().int().nonnegative(),
    preExistingPendingProposals: z.array(
      z.object({
        proposalId: z.string().min(1),
        proposedConditionId: z.string().min(1),
        proposalPath: z.string().min(1),
        recordedOutcomeInQueue: z.string().min(1),
        admittedIntoRuntime: z.boolean(),
      }),
    ),
  }),
  phase1StepStatusMatrix: z.array(
    z.object({
      step: z.string().min(1),
      scope: z.string().min(1),
      offlineArtifactsCommitted: z.boolean(),
      humanSignOffStatus: z.string().min(1),
    }),
  ),
  humanExecutionGatesBlockingRelease: z.array(
    z.object({
      gateId: z.string().min(1),
      status: z.string().min(1),
      detail: z.string().min(1),
    }),
  ),
  completedHumanReviews: z.number().int().nonnegative(),
  enrolledReviewers: z.number().int().nonnegative(),
  ...step9GovernanceFields,
  futureReleaseEditionStatus: z.string().min(1),
});

export const step9ManifestSchema = z.object({
  formatVersion: z.literal(1),
  artifact: z.literal("phase1-step9-reconciliation-manifest"),
  plan: z.literal("Phase 1 Step 9"),
  generator: z.string().min(1),
  baselineCommit: z.string().min(1),
  reproducibility: z.object({
    offlineOnly: z.literal(true),
    wallClockReads: z.literal(0),
    networkCalls: z.literal(0),
    protectedCorpusWrites: z.literal(0),
    historicalManifestMutations: z.literal(0),
  }),
  inputs: z.record(z.string(), sha256Schema),
  outputs: z.record(z.string(), sha256Schema),
  counts: z.object({
    historicalBaselineIdentities: z.number().int().nonnegative(),
    step6DraftConditions: z.number().int().nonnegative(),
    step7NoSuggestionConditions: z.number().int().nonnegative(),
    step7ResearchableConditions: z.number().int().nonnegative(),
    step7QuarantinedPointers: z.number().int().nonnegative(),
    step8PublishedConditions: z.number().int().nonnegative(),
    exactDisjointPartitionUnion: z.number().int().nonnegative(),
    distinct324OverlapCount: z.number().int().nonnegative(),
    totalActiveWaves: z.number().int().nonnegative(),
    totalPathways: z.number().int().nonnegative(),
    totalReferences: z.number().int().nonnegative(),
    verifiedReferences: z.number().int().nonnegative(),
    unverifiedReferences: z.number().int().nonnegative(),
    digestedReferences: z.number().int().nonnegative(),
    digestExemptedReferences: z.number().int().nonnegative(),
    actionableDigestReferences: z.number().int().nonnegative(),
    step4bExactLabelCandidates: z.number().int().nonnegative(),
    step4bNoExactLabelCandidates: z.number().int().nonnegative(),
    step4bQuarantinedPointers: z.number().int().nonnegative(),
    snomedCandidates: z.number().int().nonnegative(),
    tigerPublishedPathwayDelta: z.number().int(),
    b6HardcodedScriptsVerified: z.number().int().nonnegative(),
    approvedAdmissions: z.number().int().nonnegative(),
    ownerRemovals: z.number().int().nonnegative(),
    derivedReleaseScopeIdentities: z.number().int().nonnegative(),
    releaseScopeManifestCount: z.number().int().nonnegative(),
    completedHumanReviews: z.number().int().nonnegative(),
    enrolledReviewers: z.number().int().nonnegative(),
  }),
  ...step9GovernanceFields,
});

export type Step9CohortPartitionAudit = z.infer<typeof step9CohortPartitionAuditSchema>;
export type Step9TigerDevAndRunId = z.infer<typeof step9TigerDevAndRunIdSchema>;
export type Step9ReleaseScopeAndGates = z.infer<typeof step9ReleaseScopeAndGatesSchema>;
export type Step9Manifest = z.infer<typeof step9ManifestSchema>;
