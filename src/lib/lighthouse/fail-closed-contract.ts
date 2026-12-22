export type ApprovalState = 'NOT_GRANTED';

export interface LighthouseFailClosedResponse {
  contractVersion: 'lighthouse-fail-closed-v1';
  repoBaseline: {
    commit: '9fce1cd0';
    catalogBaselineCount: 250;
    wipParkedRef: 'wip/citation-verification-batch-14@a50e79f0';
  };
  scopeBoundary: 'VETERAN_ENTERED_NON_DIAGNOSTIC_DISCUSSION_ONLY';
  governance: {
    automatedMedicalApprovals: 0;
    clinicalApproval: ApprovalState;
    terminologyApproval: ApprovalState;
    runtimeEligible: false;
    phiInGit: false;
  };
  modelQuarantine: {
    medgemma: {
      status: 'QUARANTINED';
      runtimeEligible: false;
      approval: ApprovalState;
    };
    reason: string;
  };
  openGates: {
    reviewerGates: [755, 757, 683, 688];
    privacyLegalGates: [777, 539];
    devFeeds: [729, 727, 724];
    scopeLocks: [690, 684];
  };
  edges: Array<{
    edgeId: string;
    sourceConditionId: string;
    targetConditionId: string;
    publicationState: 'PUBLISHED_FROZEN' | 'DRAFT_HELD' | 'QUARANTINED';
    reviewStatus: 'PENDING_HUMAN_REVIEW' | 'CONTRADICTION_HOLD' | 'TERMINOLOGY_OVERLAP_HOLD';
    evidenceClass: 'ASSOCIATION_ONLY' | 'NOT_ESTABLISHED' | 'UNVERIFIED_PROSE_CONFLICT';
    causalClaimAllowed: false;
    bidirectionalGuardRequired: boolean;
    inAssociationCycle: boolean;
    part4ExclusionHold: boolean;
    clinicalApproval: ApprovalState;
    terminologyApproval: ApprovalState;
    runtimeEligible: false;
  }>;
  intakeGaps: Array<{
    issueRef: 727;
    drugName: 'CIPROFLOXACIN HYDROCHLORIDE' | 'LEVOFLOXACIN' | 'MELOXICAM' | 'NAPROXEN';
    drugClass: 'FLUOROQUINOLONE' | 'NSAID';
    flags: Array<'BOXED_WARNING_COHORT_HIT' | 'OPENFDA_LABEL_LAG_GT_30D' | 'PRIORITY_2_INTAKE_GAP'>;
    intakeRecognized: false;
    blocksSilentEligibility: true;
  }>;
}
