import { z } from 'zod';
import type { LighthouseFailClosedResponse } from './fail-closed-contract';

export const LIGHTHOUSE_CONTRACT_VERSION = 'lighthouse-fail-closed-v1' as const;

export const LIGHTHOUSE_REPO_BASELINE = Object.freeze({
  commit: '9fce1cd0' as const,
  catalogBaselineCount: 250 as const,
  wipParkedRef: 'wip/citation-verification-batch-14@a50e79f0' as const,
});

export const LIGHTHOUSE_OPEN_GATES = Object.freeze({
  reviewerGates: [755, 757, 683, 688] as [755, 757, 683, 688],
  privacyLegalGates: [777, 539] as [777, 539],
  devFeeds: [729, 727, 724] as [729, 727, 724],
  scopeLocks: [690, 684] as [690, 684],
});

export const ISSUE_727_INTAKE_GAPS: LighthouseFailClosedResponse['intakeGaps'] = [
  {
    issueRef: 727,
    drugName: 'CIPROFLOXACIN HYDROCHLORIDE',
    drugClass: 'FLUOROQUINOLONE',
    flags: ['BOXED_WARNING_COHORT_HIT', 'PRIORITY_2_INTAKE_GAP'],
    intakeRecognized: false,
    blocksSilentEligibility: true,
  },
  {
    issueRef: 727,
    drugName: 'LEVOFLOXACIN',
    drugClass: 'FLUOROQUINOLONE',
    flags: ['BOXED_WARNING_COHORT_HIT', 'PRIORITY_2_INTAKE_GAP'],
    intakeRecognized: false,
    blocksSilentEligibility: true,
  },
  {
    issueRef: 727,
    drugName: 'MELOXICAM',
    drugClass: 'NSAID',
    flags: ['BOXED_WARNING_COHORT_HIT', 'PRIORITY_2_INTAKE_GAP'],
    intakeRecognized: false,
    blocksSilentEligibility: true,
  },
  {
    issueRef: 727,
    drugName: 'NAPROXEN',
    drugClass: 'NSAID',
    flags: ['BOXED_WARNING_COHORT_HIT', 'OPENFDA_LABEL_LAG_GT_30D', 'PRIORITY_2_INTAKE_GAP'],
    intakeRecognized: false,
    blocksSilentEligibility: true,
  },
];

const EdgeSchema = z
  .object({
    edgeId: z.string().min(1),
    sourceConditionId: z.string().min(1),
    targetConditionId: z.string().min(1),
    publicationState: z.enum(['PUBLISHED_FROZEN', 'DRAFT_HELD', 'QUARANTINED']),
    reviewStatus: z.enum([
      'PENDING_HUMAN_REVIEW',
      'CONTRADICTION_HOLD',
      'TERMINOLOGY_OVERLAP_HOLD',
    ]),
    evidenceClass: z.enum([
      'ASSOCIATION_ONLY',
      'NOT_ESTABLISHED',
      'UNVERIFIED_PROSE_CONFLICT',
    ]),
    causalClaimAllowed: z.literal(false),
    bidirectionalGuardRequired: z.boolean(),
    inAssociationCycle: z.boolean(),
    part4ExclusionHold: z.boolean(),
    clinicalApproval: z.literal('NOT_GRANTED'),
    terminologyApproval: z.literal('NOT_GRANTED'),
    runtimeEligible: z.literal(false),
  })
  .strict();

const IntakeGapSchema = z
  .object({
    issueRef: z.literal(727),
    drugName: z.enum([
      'CIPROFLOXACIN HYDROCHLORIDE',
      'LEVOFLOXACIN',
      'MELOXICAM',
      'NAPROXEN',
    ]),
    drugClass: z.enum(['FLUOROQUINOLONE', 'NSAID']),
    flags: z
      .array(
        z.enum([
          'BOXED_WARNING_COHORT_HIT',
          'OPENFDA_LABEL_LAG_GT_30D',
          'PRIORITY_2_INTAKE_GAP',
        ]),
      )
      .min(1),
    intakeRecognized: z.literal(false),
    blocksSilentEligibility: z.literal(true),
  })
  .strict();

export const LighthouseFailClosedResponseSchema = z
  .object({
    contractVersion: z.literal(LIGHTHOUSE_CONTRACT_VERSION),
    repoBaseline: z
      .object({
        commit: z.literal('9fce1cd0'),
        catalogBaselineCount: z.literal(250),
        wipParkedRef: z.literal('wip/citation-verification-batch-14@a50e79f0'),
      })
      .strict(),
    scopeBoundary: z.literal('VETERAN_ENTERED_NON_DIAGNOSTIC_DISCUSSION_ONLY'),
    governance: z
      .object({
        automatedMedicalApprovals: z.literal(0),
        clinicalApproval: z.literal('NOT_GRANTED'),
        terminologyApproval: z.literal('NOT_GRANTED'),
        runtimeEligible: z.literal(false),
        phiInGit: z.literal(false),
      })
      .strict(),
    modelQuarantine: z
      .object({
        medgemma: z
          .object({
            status: z.literal('QUARANTINED'),
            runtimeEligible: z.literal(false),
            approval: z.literal('NOT_GRANTED'),
          })
          .strict(),
        reason: z.string().min(1),
      })
      .strict(),
    openGates: z
      .object({
        reviewerGates: z.tuple([z.literal(755), z.literal(757), z.literal(683), z.literal(688)]),
        privacyLegalGates: z.tuple([z.literal(777), z.literal(539)]),
        devFeeds: z.tuple([z.literal(729), z.literal(727), z.literal(724)]),
        scopeLocks: z.tuple([z.literal(690), z.literal(684)]),
      })
      .strict(),
    edges: z.array(EdgeSchema),
    intakeGaps: z.array(IntakeGapSchema).length(4),
  })
  .strict();

export type EdgeInput = Omit<
  LighthouseFailClosedResponse['edges'][number],
  'causalClaimAllowed' | 'clinicalApproval' | 'terminologyApproval' | 'runtimeEligible'
>;

export function buildFailClosedLighthouseResponse(
  edges: EdgeInput[] = [],
  quarantineReason = 'MedGemma remains quarantined pending qualified clinical and terminology review.',
): LighthouseFailClosedResponse {
  const payload: LighthouseFailClosedResponse = {
    contractVersion: LIGHTHOUSE_CONTRACT_VERSION,
    repoBaseline: { ...LIGHTHOUSE_REPO_BASELINE },
    scopeBoundary: 'VETERAN_ENTERED_NON_DIAGNOSTIC_DISCUSSION_ONLY',
    governance: {
      automatedMedicalApprovals: 0,
      clinicalApproval: 'NOT_GRANTED',
      terminologyApproval: 'NOT_GRANTED',
      runtimeEligible: false,
      phiInGit: false,
    },
    modelQuarantine: {
      medgemma: {
        status: 'QUARANTINED',
        runtimeEligible: false,
        approval: 'NOT_GRANTED',
      },
      reason: quarantineReason,
    },
    openGates: {
      reviewerGates: [...LIGHTHOUSE_OPEN_GATES.reviewerGates] as [755, 757, 683, 688],
      privacyLegalGates: [...LIGHTHOUSE_OPEN_GATES.privacyLegalGates] as [777, 539],
      devFeeds: [...LIGHTHOUSE_OPEN_GATES.devFeeds] as [729, 727, 724],
      scopeLocks: [...LIGHTHOUSE_OPEN_GATES.scopeLocks] as [690, 684],
    },
    edges: edges.map((edge) => ({
      ...edge,
      causalClaimAllowed: false,
      clinicalApproval: 'NOT_GRANTED',
      terminologyApproval: 'NOT_GRANTED',
      runtimeEligible: false,
    })),
    intakeGaps: ISSUE_727_INTAKE_GAPS.map((gap) => ({
      ...gap,
      flags: [...gap.flags],
    })),
  };

  return LighthouseFailClosedResponseSchema.parse(payload);
}

export interface GateRejection {
  allowed: false;
  httpStatus: 409 | 503;
  code: 'MEDGEMMA_QUARANTINED' | 'LIGHTHOUSE_FREEZE_HOLD';
  blockingGates?: number[];
  message: string;
}

export function guardMedGemmaPromotion(modelId: string): GateRejection | { allowed: true } {
  if (/medgemma/i.test(modelId)) {
    return {
      allowed: false,
      httpStatus: 409,
      code: 'MEDGEMMA_QUARANTINED',
      message: 'MedGemma is quarantined (approval: NOT_GRANTED, runtimeEligible: false).',
    };
  }
  return { allowed: true };
}

export function evaluateExternalFreezeGate(
  unresolvedAdvisories: string[] = [],
): GateRejection {
  const blockingGates = [
    ...LIGHTHOUSE_OPEN_GATES.reviewerGates,
    ...LIGHTHOUSE_OPEN_GATES.privacyLegalGates,
  ];
  const gateList = blockingGates.map((g) => `#${g}`).join(', ');
  const advisorySuffix =
    unresolvedAdvisories.length > 0
      ? ` and advisories (${unresolvedAdvisories.join(', ')})`
      : '';
  return {
    allowed: false,
    httpStatus: 503,
    code: 'LIGHTHOUSE_FREEZE_HOLD',
    blockingGates,
    message: `External Lighthouse promotion blocked by open gates (${gateList})${advisorySuffix}.`,
  };
}
