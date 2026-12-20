import { createHash } from "node:crypto";

import {
  step9CohortPartitionAuditSchema,
  step9ManifestSchema,
  step9ReleaseScopeAndGatesSchema,
  step9TigerDevAndRunIdSchema,
  type Step9CohortPartitionAudit,
  type Step9Manifest,
  type Step9ReleaseScopeAndGates,
  type Step9TigerDevAndRunId,
} from "./step9-schemas";

export const STEP9_ARTIFACT_DIR = "data/reconciliation/step9-phase1-summary";

export const STEP9_ARTIFACT_FILES = [
  "cohort-partition-audit.json",
  "tiger-dev-and-runid-reconciliation.json",
  "release-scope-and-gates-ledger.json",
  "RECONCILIATION-SUMMARY.md",
  "manifest.json",
] as const;

export type Step9ArtifactFileName = (typeof STEP9_ARTIFACT_FILES)[number];

export const STEP9_EXPECTED = Object.freeze({
  historicalBaselineIdentities: 819,
  step6DraftCount: 324,
  step7NoSuggestionCount: 245,
  step7ResearchableCount: 242,
  step7QuarantinedCount: 3,
  step8PublishedCount: 250,
  distinct324OverlapCount: 128,
  totalActiveWaves: 68,
  step6Waves: 21,
  step7Waves: 30,
  step8Waves: 17,
  totalPathways: 875,
  step6Pathways: 517,
  step7Pathways: 0,
  step8Pathways: 358,
  step2InitialDirectionalPathways: 48,
  step2RemainderPathways: 827,
  totalReferences: 1704,
  verifiedReferences: 398,
  unverifiedReferences: 1306,
  digestedReferences: 4,
  digestExemptedReferences: 1700,
  actionableDigestReferences: 0,
  step4bExactLabelCandidates: 109,
  step4bNoExactLabelCandidates: 707,
  step4bQuarantinedPointers: 3,
  mondoNoExactMatchCount: 324,
  snomedCandidateCount: 0,
  tigerHistoricalEdition:
    "b24de5cf62e227e20e7da79b0c9acd3855413e30309638a55c474b1093bc2d21",
  tigerBaselineEdition:
    "b28559f00cdc447708e357112371560da160cdd2a360bb119b030085ca4d7214",
  tigerHistoricalPublishedConditions: 140,
  tigerHistoricalPublishedPathways: 248,
  tigerBaselinePublishedConditions: 250,
  tigerBaselinePublishedPathways: 358,
  tigerPublishedConditionDelta: 110,
  tigerPublishedPathwayDelta: 110,
  databaseResidentRunId:
    "85585354271f1b41a623d46c2ca93d49c131e9b4cf8f19d0269c70a6b9e12f1a",
  ciGeneratedRunIdAtBaseline:
    "5ec694f5b55d8a369c74135fbc15aed55fc38e8ac67294f6b1ee73d44e73401d",
  b6ScriptCount: 8,
  approvedAdmissions: 0,
  ownerRemovals: 0,
  releaseScopeManifestCount: 0,
  completedHumanReviews: 0,
  enrolledReviewers: 0,
  automatedMedicalApprovals: 0,
});

export const STEP9_VALIDATION_LAYERS = {
  L1_ARTIFACT_INTEGRITY: "STEP9_L1_ARTIFACT_INTEGRITY",
  L2_PARTITION_AND_PATHWAY_PARITY: "STEP9_L2_PARTITION_AND_PATHWAY_PARITY",
  L3_TIGER_DEV_AND_B6_RECONCILIATION: "STEP9_L3_TIGER_DEV_AND_B6_RECONCILIATION",
  L4_GOVERNANCE_AND_RELEASE_AUTHORITY: "STEP9_L4_GOVERNANCE_AND_RELEASE_AUTHORITY",
  L5_DYNAMIC_SCOPE_AND_ISOLATION: "STEP9_L5_DYNAMIC_SCOPE_AND_ISOLATION",
  L6_PHI_AND_FHIR_GUARD: "STEP9_L6_PHI_AND_FHIR_GUARD",
} as const;

export type Step9ValidationLayer =
  (typeof STEP9_VALIDATION_LAYERS)[keyof typeof STEP9_VALIDATION_LAYERS];

export const STEP9_REASON_CODES = {
  SCHEMA_INVALID: "STEP9_SCHEMA_INVALID",
  MANIFEST_DIGEST_MISMATCH: "STEP9_MANIFEST_DIGEST_MISMATCH",
  INPUT_DIGEST_MISMATCH: "STEP9_INPUT_DIGEST_MISMATCH",
  UNDECLARED_FILE: "STEP9_UNDECLARED_FILE",
  MISSING_ARTIFACT: "STEP9_MISSING_ARTIFACT",
  IDENTITY_PARTITION_VIOLATION: "STEP9_IDENTITY_PARTITION_VIOLATION",
  DISTINCT_324_GUARD_VIOLATION: "STEP9_DISTINCT_324_GUARD_VIOLATION",
  PATHWAY_PARITY_VIOLATION: "STEP9_PATHWAY_PARITY_VIOLATION",
  REFERENCE_RECONCILIATION_MISMATCH: "STEP9_REFERENCE_RECONCILIATION_MISMATCH",
  REGULATORY_RECONCILIATION_MISMATCH: "STEP9_REGULATORY_RECONCILIATION_MISMATCH",
  WAVE_COUNT_MISMATCH: "STEP9_WAVE_COUNT_MISMATCH",
  TIGER_DEV_OFFSET_MISMATCH: "STEP9_TIGER_DEV_OFFSET_MISMATCH",
  PREMATURE_RELEASE_EDITION: "STEP9_PREMATURE_RELEASE_EDITION",
  B6_RUNID_DRIFT_MISMATCH: "STEP9_B6_RUNID_DRIFT_MISMATCH",
  B6_SCRIPT_DIGEST_MISMATCH: "STEP9_B6_SCRIPT_DIGEST_MISMATCH",
  APPROVAL_GRANTED_WITHOUT_AUTHORITY: "STEP9_APPROVAL_GRANTED_WITHOUT_AUTHORITY",
  RUNTIME_OR_RELEASE_ELIGIBLE_VIOLATION: "STEP9_RUNTIME_OR_RELEASE_ELIGIBLE_VIOLATION",
  PREMATURE_HUMAN_SIGN_OFF: "STEP9_PREMATURE_HUMAN_SIGN_OFF",
  DYNAMIC_RELEASE_SCOPE_VIOLATION: "STEP9_DYNAMIC_RELEASE_SCOPE_VIOLATION",
  PENDING_PROPOSAL_ADMISSION_VIOLATION: "STEP9_PENDING_PROPOSAL_ADMISSION_VIOLATION",
  RUNTIME_CORPUS_PARITY_VIOLATION: "STEP9_RUNTIME_CORPUS_PARITY_VIOLATION",
  SNOMED_ISOLATION_VIOLATION: "STEP9_SNOMED_ISOLATION_VIOLATION",
  PHI_OR_FHIR_PATTERN_DETECTED: "STEP9_PHI_OR_FHIR_PATTERN_DETECTED",
} as const;

export type Step9ReasonCode = (typeof STEP9_REASON_CODES)[keyof typeof STEP9_REASON_CODES];

export interface GovernedStep9Approver {
  approverId: string;
  role: "clinical" | "terminology" | "regulatory" | "owner";
  authorityEvidenceSha256: string;
}

export const GOVERNED_STEP9_APPROVERS: readonly GovernedStep9Approver[] = [];

export interface Step9ValidationIssue {
  layer: Step9ValidationLayer;
  reasonCode: Step9ReasonCode;
  message: string;
  path?: string;
}

export interface Step9LayerResult {
  layer: Step9ValidationLayer;
  passed: boolean;
  issues: Step9ValidationIssue[];
}

export interface Step9ArtifactSetInput {
  files: ReadonlyMap<string, string>;
  expectedInputDigests: Readonly<Record<string, string>>;
  expectedAllPathwayIdsSha256: string;
  expectedB6ScriptDigests: Readonly<Record<string, string>>;
  publishedRuntimeScfIds: ReadonlySet<string>;
  quarantinedPointerScfIds: ReadonlySet<string>;
  enrolledApprovers?: readonly GovernedStep9Approver[];
}

export interface Step9SetValidationResult {
  passed: boolean;
  layers: Step9LayerResult[];
  issues: Step9ValidationIssue[];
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

export function canonicalStep9Text(value: unknown): string {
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
    automatedMedicalApprovals: number;
    runtimeEligible: boolean;
    releaseReady: boolean;
  },
  path: string,
  issues: Step9ValidationIssue[],
): void {
  if (
    target.clinicalApproval !== "NOT_GRANTED" ||
    target.terminologyApproval !== "NOT_GRANTED" ||
    target.regulatoryApproval !== "NOT_GRANTED" ||
    target.automatedMedicalApprovals !== 0
  ) {
    issues.push({
      layer: STEP9_VALIDATION_LAYERS.L4_GOVERNANCE_AND_RELEASE_AUTHORITY,
      reasonCode: STEP9_REASON_CODES.APPROVAL_GRANTED_WITHOUT_AUTHORITY,
      path,
      message: `${path} asserts granted or automated approval without governed authority.`,
    });
  }
  if (target.runtimeEligible !== false || target.releaseReady !== false) {
    issues.push({
      layer: STEP9_VALIDATION_LAYERS.L4_GOVERNANCE_AND_RELEASE_AUTHORITY,
      reasonCode: STEP9_REASON_CODES.RUNTIME_OR_RELEASE_ELIGIBLE_VIOLATION,
      path,
      message: `${path} sets runtimeEligible=true or releaseReady=true on an unapproved Step 9 artifact.`,
    });
  }
}

export function validateStep9Phase1ReconciliationArtifactSet(
  input: Step9ArtifactSetInput,
): Step9SetValidationResult {
  const approvers = input.enrolledApprovers ?? GOVERNED_STEP9_APPROVERS;

  const l1Issues: Step9ValidationIssue[] = [];
  const l2Issues: Step9ValidationIssue[] = [];
  const l3Issues: Step9ValidationIssue[] = [];
  const l4Issues: Step9ValidationIssue[] = [];
  const l5Issues: Step9ValidationIssue[] = [];
  const l6Issues: Step9ValidationIssue[] = [];

  const declaredSet = new Set<string>(STEP9_ARTIFACT_FILES);
  for (const rel of input.files.keys()) {
    if (!declaredSet.has(rel)) {
      l1Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP9_REASON_CODES.UNDECLARED_FILE,
        path: rel,
        message: `Undeclared file in Step 9 reconciliation artifact set: ${rel}`,
      });
    }
  }
  for (const reqFile of STEP9_ARTIFACT_FILES) {
    if (!input.files.has(reqFile)) {
      l1Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP9_REASON_CODES.MISSING_ARTIFACT,
        path: reqFile,
        message: `Missing required Step 9 reconciliation artifact: ${reqFile}`,
      });
    }
  }

  const parseAndValidate = <T>(
    fileName: Step9ArtifactFileName,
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
        layer: STEP9_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP9_REASON_CODES.SCHEMA_INVALID,
        path: fileName,
        message: `Invalid JSON in ${fileName}: ${parsedJson.error}`,
      });
      return null;
    }
    const validated = schema.safeParse(parsedJson.value);
    if (!validated.success) {
      l1Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: STEP9_REASON_CODES.SCHEMA_INVALID,
        path: fileName,
        message: `Schema failure in ${fileName}: ${validated.error.message}`,
      });
      return null;
    }
    return validated.data;
  };

  const partitionDoc: Step9CohortPartitionAudit | null = parseAndValidate(
    "cohort-partition-audit.json",
    step9CohortPartitionAuditSchema,
  );
  const tigerDoc: Step9TigerDevAndRunId | null = parseAndValidate(
    "tiger-dev-and-runid-reconciliation.json",
    step9TigerDevAndRunIdSchema,
  );
  const gatesDoc: Step9ReleaseScopeAndGates | null = parseAndValidate(
    "release-scope-and-gates-ledger.json",
    step9ReleaseScopeAndGatesSchema,
  );
  const manifestDoc: Step9Manifest | null = parseAndValidate("manifest.json", step9ManifestSchema);

  if (manifestDoc) {
    for (const name of STEP9_ARTIFACT_FILES) {
      if (name === "manifest.json") continue;
      const expectedSha = manifestDoc.outputs[name];
      if (!expectedSha) {
        l1Issues.push({
          layer: STEP9_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP9_REASON_CODES.MANIFEST_DIGEST_MISMATCH,
          path: `manifest.json#outputs.${name}`,
          message: `Manifest is missing output digest for ${name}.`,
        });
        continue;
      }
      const content = input.files.get(name);
      if (content === undefined) {
        l1Issues.push({
          layer: STEP9_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP9_REASON_CODES.MISSING_ARTIFACT,
          path: name,
          message: `Manifest declares ${name} but content is absent.`,
        });
        continue;
      }
      const actualSha = sha256Hex(content);
      if (actualSha !== expectedSha) {
        l1Issues.push({
          layer: STEP9_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP9_REASON_CODES.MANIFEST_DIGEST_MISMATCH,
          path: name,
          message: `Digest mismatch for ${name}: manifest=${expectedSha}, actual=${actualSha}.`,
        });
      }
    }

    for (const [key, expectedSha] of Object.entries(input.expectedInputDigests)) {
      const manifestSha = manifestDoc.inputs[key];
      if (manifestSha !== expectedSha) {
        l1Issues.push({
          layer: STEP9_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: STEP9_REASON_CODES.INPUT_DIGEST_MISMATCH,
          path: `manifest.json#inputs.${key}`,
          message: `Pinned input digest drift for ${key}: manifest=${manifestSha ?? "missing"}, disk=${expectedSha}.`,
        });
      }
    }
  }

  if (partitionDoc && manifestDoc) {
    const ip = partitionDoc.identityPartition;
    const sumSteps =
      ip.step6DraftConditions + ip.step7NoSuggestionConditions + ip.step8PublishedConditions;
    if (
      ip.masterQueueIdentities !== STEP9_EXPECTED.historicalBaselineIdentities ||
      ip.step6DraftConditions !== STEP9_EXPECTED.step6DraftCount ||
      ip.step7NoSuggestionConditions !== STEP9_EXPECTED.step7NoSuggestionCount ||
      ip.step7ResearchableConditions !== STEP9_EXPECTED.step7ResearchableCount ||
      ip.step7QuarantinedPointers !== STEP9_EXPECTED.step7QuarantinedCount ||
      ip.step7ResearchableConditions + ip.step7QuarantinedPointers !==
        ip.step7NoSuggestionConditions ||
      ip.step8PublishedConditions !== STEP9_EXPECTED.step8PublishedCount ||
      sumSteps !== ip.unionCount ||
      ip.unionCount !== ip.masterQueueIdentities ||
      ip.exactDisjointPartition !== true ||
      ip.overlaps.step6AndStep7 !== 0 ||
      ip.overlaps.step6AndStep8 !== 0 ||
      ip.overlaps.step7AndStep8 !== 0 ||
      ip.missingFromUnionCount !== 0 ||
      ip.extraOutsideQueueCount !== 0 ||
      manifestDoc.counts.exactDisjointPartitionUnion !== ip.unionCount
    ) {
      l2Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L2_PARTITION_AND_PATHWAY_PARITY,
        reasonCode: STEP9_REASON_CODES.IDENTITY_PARTITION_VIOLATION,
        path: "cohort-partition-audit.json#identityPartition",
        message: "Steps 6-8 identity partition invariant violated (324+245+250=819 disjoint required).",
      });
    }

    const d324 = partitionDoc.distinct324PopulationsGuard;
    if (
      d324.step6DraftCohortCount !== STEP9_EXPECTED.step6DraftCount ||
      d324.mondoNoExactOntologyMatchCount !== STEP9_EXPECTED.mondoNoExactMatchCount ||
      d324.overlapCount !== STEP9_EXPECTED.distinct324OverlapCount ||
      d324.overlapCount + d324.step6DraftOnlyCount !== d324.step6DraftCohortCount ||
      d324.overlapCount + d324.noExactOntologyOnlyCount !== d324.mondoNoExactOntologyMatchCount ||
      d324.populationsAreDistinct !== true ||
      manifestDoc.counts.distinct324OverlapCount !== d324.overlapCount
    ) {
      l2Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L2_PARTITION_AND_PATHWAY_PARITY,
        reasonCode: STEP9_REASON_CODES.DISTINCT_324_GUARD_VIOLATION,
        path: "cohort-partition-audit.json#distinct324PopulationsGuard",
        message: "B8 distinct-324 guard failed (expected 324 vs 324 with 128 overlap).",
      });
    }

    const wt = partitionDoc.waveTotals;
    const sumWaves = wt.step6DraftWaves + wt.step7NoSuggestionWaves + wt.step8PublishedWaves;
    if (
      wt.step6DraftWaves !== STEP9_EXPECTED.step6Waves ||
      wt.step7NoSuggestionWaves !== STEP9_EXPECTED.step7Waves ||
      wt.step8PublishedWaves !== STEP9_EXPECTED.step8Waves ||
      sumWaves !== wt.totalActiveWaves ||
      wt.totalActiveWaves !== STEP9_EXPECTED.totalActiveWaves ||
      wt.quarantinedPointerHolds !== STEP9_EXPECTED.step7QuarantinedCount ||
      manifestDoc.counts.totalActiveWaves !== wt.totalActiveWaves
    ) {
      l2Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L2_PARTITION_AND_PATHWAY_PARITY,
        reasonCode: STEP9_REASON_CODES.WAVE_COUNT_MISMATCH,
        path: "cohort-partition-audit.json#waveTotals",
        message: "Active wave total mismatch (expected 21+30+18=69 waves + 3 quarantine holds).",
      });
    }

    const pp = partitionDoc.pathwayParity;
    const sumPathways =
      pp.step6DraftPathways + pp.step7NoSuggestionPathways + pp.step8PublishedPathways;
    if (
      pp.totalAuthoredPathways !== STEP9_EXPECTED.totalPathways ||
      pp.step6DraftPathways !== STEP9_EXPECTED.step6Pathways ||
      pp.step7NoSuggestionPathways !== STEP9_EXPECTED.step7Pathways ||
      pp.step8PublishedPathways !== STEP9_EXPECTED.step8Pathways ||
      sumPathways !== pp.totalAuthoredPathways ||
      pp.step2CampaignInitialDirectional !== STEP9_EXPECTED.step2InitialDirectionalPathways ||
      pp.step2CampaignRemainder !== STEP9_EXPECTED.step2RemainderPathways ||
      pp.step2CampaignInitialDirectional + pp.step2CampaignRemainder !== pp.totalAuthoredPathways ||
      pp.step2AllPathwayIdsSha256 !== input.expectedAllPathwayIdsSha256 ||
      pp.derivedCohortPathwayIdsSha256 !== input.expectedAllPathwayIdsSha256 ||
      pp.exactPairSetParity !== true ||
      manifestDoc.counts.totalPathways !== pp.totalAuthoredPathways
    ) {
      l2Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L2_PARTITION_AND_PATHWAY_PARITY,
        reasonCode: STEP9_REASON_CODES.PATHWAY_PARITY_VIOLATION,
        path: "cohort-partition-audit.json#pathwayParity",
        message: "875-pathway pair-set parity mismatch against Step 2 campaign manifest.",
      });
    }

    const rr = partitionDoc.referenceReconciliation;
    const refSumTotal = rr.byStep.step6.total + rr.byStep.step7.total + rr.byStep.step8.total;
    const refSumVerified =
      rr.byStep.step6.verified + rr.byStep.step7.verified + rr.byStep.step8.verified;
    const refSumUnverified =
      rr.byStep.step6.unverified + rr.byStep.step7.unverified + rr.byStep.step8.unverified;
    const refSumDigested =
      rr.byStep.step6.digested + rr.byStep.step7.digested + rr.byStep.step8.digested;
    const refSumExempt =
      rr.byStep.step6.digestExempted +
      rr.byStep.step7.digestExempted +
      rr.byStep.step8.digestExempted;
    const refSumActionable =
      rr.byStep.step6.actionableDigest +
      rr.byStep.step7.actionableDigest +
      rr.byStep.step8.actionableDigest;

    if (
      rr.totalReferences !== STEP9_EXPECTED.totalReferences ||
      rr.verifiedReferences !== STEP9_EXPECTED.verifiedReferences ||
      rr.unverifiedReferences !== STEP9_EXPECTED.unverifiedReferences ||
      rr.digestedReferences !== STEP9_EXPECTED.digestedReferences ||
      rr.digestExemptedReferences !== STEP9_EXPECTED.digestExemptedReferences ||
      rr.actionableDigestReferences !== STEP9_EXPECTED.actionableDigestReferences ||
      refSumTotal !== rr.totalReferences ||
      refSumVerified !== rr.verifiedReferences ||
      refSumUnverified !== rr.unverifiedReferences ||
      refSumVerified + refSumUnverified !== rr.totalReferences ||
      refSumDigested !== rr.digestedReferences ||
      refSumExempt !== rr.digestExemptedReferences ||
      refSumActionable !== rr.actionableDigestReferences ||
      refSumDigested + refSumExempt + refSumActionable !== rr.totalReferences ||
      rr.actionableDigestItems.length !== rr.actionableDigestReferences ||
      rr.matchesStep1Baseline1704 !== true ||
      manifestDoc.counts.totalReferences !== rr.totalReferences ||
      manifestDoc.counts.verifiedReferences !== rr.verifiedReferences ||
      manifestDoc.counts.unverifiedReferences !== rr.unverifiedReferences ||
      manifestDoc.counts.digestedReferences !== rr.digestedReferences ||
      manifestDoc.counts.digestExemptedReferences !== rr.digestExemptedReferences ||
      manifestDoc.counts.actionableDigestReferences !== rr.actionableDigestReferences
    ) {
      l2Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L2_PARTITION_AND_PATHWAY_PARITY,
        reasonCode: STEP9_REASON_CODES.REFERENCE_RECONCILIATION_MISMATCH,
        path: "cohort-partition-audit.json#referenceReconciliation",
        message: "Cross-step reference reconciliation mismatch (expected 1,704 total).",
      });
    }

    const reg = partitionDoc.regulatoryStep4bReconciliation;
    const sumExact = reg.byStep.step6.exact + reg.byStep.step7.exact + reg.byStep.step8.exact;
    const sumNoExact =
      reg.byStep.step6.noExact + reg.byStep.step7.noExact + reg.byStep.step8.noExact;
    const sumQuar =
      reg.byStep.step6.quarantined + reg.byStep.step7.quarantined + reg.byStep.step8.quarantined;

    if (
      reg.exactLabelCandidates !== STEP9_EXPECTED.step4bExactLabelCandidates ||
      reg.noExactLabelCandidates !== STEP9_EXPECTED.step4bNoExactLabelCandidates ||
      reg.quarantinedPointers !== STEP9_EXPECTED.step4bQuarantinedPointers ||
      sumExact !== reg.exactLabelCandidates ||
      sumNoExact !== reg.noExactLabelCandidates ||
      sumQuar !== reg.quarantinedPointers ||
      sumExact + sumNoExact + sumQuar !== STEP9_EXPECTED.historicalBaselineIdentities ||
      manifestDoc.counts.step4bExactLabelCandidates !== reg.exactLabelCandidates ||
      manifestDoc.counts.step4bNoExactLabelCandidates !== reg.noExactLabelCandidates ||
      manifestDoc.counts.step4bQuarantinedPointers !== reg.quarantinedPointers
    ) {
      l2Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L2_PARTITION_AND_PATHWAY_PARITY,
        reasonCode: STEP9_REASON_CODES.REGULATORY_RECONCILIATION_MISMATCH,
        path: "cohort-partition-audit.json#regulatoryStep4bReconciliation",
        message: "Step 4B regulatory candidate reconciliation mismatch across Steps 6-8 (expected 109 / 707 / 3 = 819).",
      });
    }
  }

  if (tigerDoc && manifestDoc) {
    const hist = tigerDoc.tigerDevEditions.preservedHistoricalReference;
    const base = tigerDoc.tigerDevEditions.approvedEngineeringBaseline;
    const off = tigerDoc.tigerDevEditions.offsetExplained;
    const fut = tigerDoc.tigerDevEditions.futureReleaseEdition;

    if (
      hist.edition !== STEP9_EXPECTED.tigerHistoricalEdition ||
      base.edition !== STEP9_EXPECTED.tigerBaselineEdition ||
      hist.publishedConditions !== STEP9_EXPECTED.tigerHistoricalPublishedConditions ||
      hist.publishedPathways !== STEP9_EXPECTED.tigerHistoricalPublishedPathways ||
      base.publishedConditions !== STEP9_EXPECTED.tigerBaselinePublishedConditions ||
      base.publishedPathways !== STEP9_EXPECTED.tigerBaselinePublishedPathways ||
      off.publishedConditionsDelta !== base.publishedConditions - hist.publishedConditions ||
      off.publishedPathwaysDelta !== base.publishedPathways - hist.publishedPathways ||
      off.publishedConditionsDelta !== STEP9_EXPECTED.tigerPublishedConditionDelta ||
      off.publishedPathwaysDelta !== STEP9_EXPECTED.tigerPublishedPathwayDelta ||
      off.totalIdentitiesDelta !== 0 ||
      off.totalPathwaysDelta !== 0 ||
      manifestDoc.counts.tigerPublishedPathwayDelta !== off.publishedPathwaysDelta
    ) {
      l3Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L3_TIGER_DEV_AND_B6_RECONCILIATION,
        reasonCode: STEP9_REASON_CODES.TIGER_DEV_OFFSET_MISMATCH,
        path: "tiger-dev-and-runid-reconciliation.json#tigerDevEditions",
        message: "Tiger DEV edition offset does not match pinned b24de5cf (140/248) vs b28559f0 (250/358, +110 delta).",
      });
    }

    if (approvers.length === 0 && (fut.edition !== null || fut.status !== "NOT_YET_GENERATED")) {
      l3Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L3_TIGER_DEV_AND_B6_RECONCILIATION,
        reasonCode: STEP9_REASON_CODES.PREMATURE_RELEASE_EDITION,
        path: "tiger-dev-and-runid-reconciliation.json#tigerDevEditions.futureReleaseEdition",
        message: "FUTURE_RELEASE_EDITION cannot be minted or predicted before qualified human release approval.",
      });
    }

    const b6 = tigerDoc.runIdDriftBlockerB6;
    if (
      b6.databaseResidentRunId !== STEP9_EXPECTED.databaseResidentRunId ||
      b6.ciGeneratedRunIdAtBaseline !== STEP9_EXPECTED.ciGeneratedRunIdAtBaseline ||
      b6.isDataCorruption !== false ||
      b6.hardcodedScriptCount !== STEP9_EXPECTED.b6ScriptCount ||
      b6.hardcodedScripts.length !== STEP9_EXPECTED.b6ScriptCount ||
      manifestDoc.counts.b6HardcodedScriptsVerified !== b6.hardcodedScriptCount
    ) {
      l3Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L3_TIGER_DEV_AND_B6_RECONCILIATION,
        reasonCode: STEP9_REASON_CODES.B6_RUNID_DRIFT_MISMATCH,
        path: "tiger-dev-and-runid-reconciliation.json#runIdDriftBlockerB6",
        message: "Blocker B6 runId metadata drifted from migrated 85585354 / baseline 5ec694f5 across 8 scripts.",
      });
    }

    const seenB6 = new Set<string>();
    for (const s of b6.hardcodedScripts) {
      seenB6.add(s.scriptPath);
      const expectedSha = input.expectedB6ScriptDigests[s.scriptPath];
      if (!s.exists || !s.referencesDatabaseResidentRunId || !expectedSha || s.fileSha256 !== expectedSha) {
        l3Issues.push({
          layer: STEP9_VALIDATION_LAYERS.L3_TIGER_DEV_AND_B6_RECONCILIATION,
          reasonCode: STEP9_REASON_CODES.B6_SCRIPT_DIGEST_MISMATCH,
          path: `tiger-dev-and-runid-reconciliation.json#${s.scriptPath}`,
          message: `B6 script ${s.scriptPath} failed existence, 85585354 reference, or SHA-256 verification.`,
        });
      }
    }
    for (const reqScript of Object.keys(input.expectedB6ScriptDigests)) {
      if (!seenB6.has(reqScript)) {
        l3Issues.push({
          layer: STEP9_VALIDATION_LAYERS.L3_TIGER_DEV_AND_B6_RECONCILIATION,
          reasonCode: STEP9_REASON_CODES.B6_SCRIPT_DIGEST_MISMATCH,
          path: `tiger-dev-and-runid-reconciliation.json#${reqScript}`,
          message: `Expected B6 automation script ${reqScript} is absent from reconciliation ledger.`,
        });
      }
    }
  }

  if (partitionDoc) checkGovernanceFields(partitionDoc, "cohort-partition-audit.json", l4Issues);
  if (tigerDoc)
    checkGovernanceFields(tigerDoc, "tiger-dev-and-runid-reconciliation.json", l4Issues);
  if (gatesDoc) {
    checkGovernanceFields(gatesDoc, "release-scope-and-gates-ledger.json", l4Issues);
    if (
      approvers.length === 0 &&
      (gatesDoc.completedHumanReviews !== 0 ||
        gatesDoc.enrolledReviewers !== 0 ||
        gatesDoc.futureReleaseEditionStatus !== "NOT_YET_GENERATED")
    ) {
      l4Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L4_GOVERNANCE_AND_RELEASE_AUTHORITY,
        reasonCode: STEP9_REASON_CODES.PREMATURE_HUMAN_SIGN_OFF,
        path: "release-scope-and-gates-ledger.json",
        message: "Release gates ledger asserts completed reviews or release-edition generation while GOVERNED_STEP9_APPROVERS is empty.",
      });
    }
    for (const row of gatesDoc.phase1StepStatusMatrix) {
      if (approvers.length === 0 && !row.humanSignOffStatus.includes("NOT_GRANTED")) {
        l4Issues.push({
          layer: STEP9_VALIDATION_LAYERS.L4_GOVERNANCE_AND_RELEASE_AUTHORITY,
          reasonCode: STEP9_REASON_CODES.PREMATURE_HUMAN_SIGN_OFF,
          path: `release-scope-and-gates-ledger.json#${row.step}`,
          message: `Step status row "${row.step}" reports "${row.humanSignOffStatus}" without governed approvers.`,
        });
      }
    }
  }
  if (manifestDoc) checkGovernanceFields(manifestDoc, "manifest.json", l4Issues);

  if (gatesDoc && partitionDoc && manifestDoc) {
    const dyn = gatesDoc.dynamicReleaseScopeContract;
    const derivedScope =
      dyn.historicalBaselineIdentities + dyn.approvedAdmissionsCount - dyn.ownerRemovalsCount;
    if (
      dyn.computedDynamically !== true ||
      dyn.historicalBaselineNeverUsedAsReleaseDenominator !== true ||
      dyn.historicalBaselineIdentities !== STEP9_EXPECTED.historicalBaselineIdentities ||
      dyn.approvedAdmissionsCount !== STEP9_EXPECTED.approvedAdmissions ||
      dyn.ownerRemovalsCount !== STEP9_EXPECTED.ownerRemovals ||
      dyn.currentDerivedReleaseScopeIdentities !== derivedScope ||
      dyn.releaseScopeManifestCount !== STEP9_EXPECTED.releaseScopeManifestCount ||
      manifestDoc.counts.derivedReleaseScopeIdentities !== derivedScope ||
      manifestDoc.counts.approvedAdmissions !== dyn.approvedAdmissionsCount ||
      manifestDoc.counts.ownerRemovals !== dyn.ownerRemovalsCount
    ) {
      l5Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L5_DYNAMIC_SCOPE_AND_ISOLATION,
        reasonCode: STEP9_REASON_CODES.DYNAMIC_RELEASE_SCOPE_VIOLATION,
        path: "release-scope-and-gates-ledger.json#dynamicReleaseScopeContract",
        message: "Dynamic release-scope formula or admission counts drifted from pinned Step 9 baseline.",
      });
    }

    const chronicPain = dyn.preExistingPendingProposals.find(
      (p) => p.proposedConditionId === "chronic-pain",
    );
    if (
      !chronicPain ||
      chronicPain.recordedOutcomeInQueue !== "pending" ||
      chronicPain.admittedIntoRuntime !== false ||
      input.publishedRuntimeScfIds.has("chronic-pain")
    ) {
      l5Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L5_DYNAMIC_SCOPE_AND_ISOLATION,
        reasonCode: STEP9_REASON_CODES.PENDING_PROPOSAL_ADMISSION_VIOLATION,
        path: "release-scope-and-gates-ledger.json#preExistingPendingProposals",
        message: 'Pending chronic-pain proposal must remain outcome="pending" and absent from live runtime.',
      });
    }

    if (
      input.publishedRuntimeScfIds.size !== STEP9_EXPECTED.step8PublishedCount ||
      [...input.quarantinedPointerScfIds].some((id) => input.publishedRuntimeScfIds.has(id))
    ) {
      l5Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L5_DYNAMIC_SCOPE_AND_ISOLATION,
        reasonCode: STEP9_REASON_CODES.RUNTIME_CORPUS_PARITY_VIOLATION,
        path: "cohort-partition-audit.json#identityPartition",
        message: `Live published runtime corpus (${input.publishedRuntimeScfIds.size}) violated 250-published / 0-quarantined invariant.`,
      });
    }

    if (
      partitionDoc.terminologyCrosswalkSummary.snomedCtUsCandidateLinks !== 0 ||
      manifestDoc.counts.snomedCandidates !== 0
    ) {
      l5Issues.push({
        layer: STEP9_VALIDATION_LAYERS.L5_DYNAMIC_SCOPE_AND_ISOLATION,
        reasonCode: STEP9_REASON_CODES.SNOMED_ISOLATION_VIOLATION,
        path: "cohort-partition-audit.json#terminologyCrosswalkSummary",
        message: "SNOMED CT US isolation violated in Step 9 summary.",
      });
    }
  }

  for (const [rel, text] of input.files.entries()) {
    for (const pat of PHI_AND_FHIR_PATTERNS) {
      if (pat.regex.test(text)) {
        l6Issues.push({
          layer: STEP9_VALIDATION_LAYERS.L6_PHI_AND_FHIR_GUARD,
          reasonCode: STEP9_REASON_CODES.PHI_OR_FHIR_PATTERN_DETECTED,
          path: rel,
          message: `Detected disallowed ${pat.label} pattern in ${rel}.`,
        });
      }
    }
  }

  const layers: Step9LayerResult[] = [
    { layer: STEP9_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY, passed: l1Issues.length === 0, issues: l1Issues },
    {
      layer: STEP9_VALIDATION_LAYERS.L2_PARTITION_AND_PATHWAY_PARITY,
      passed: l2Issues.length === 0,
      issues: l2Issues,
    },
    {
      layer: STEP9_VALIDATION_LAYERS.L3_TIGER_DEV_AND_B6_RECONCILIATION,
      passed: l3Issues.length === 0,
      issues: l3Issues,
    },
    {
      layer: STEP9_VALIDATION_LAYERS.L4_GOVERNANCE_AND_RELEASE_AUTHORITY,
      passed: l4Issues.length === 0,
      issues: l4Issues,
    },
    {
      layer: STEP9_VALIDATION_LAYERS.L5_DYNAMIC_SCOPE_AND_ISOLATION,
      passed: l5Issues.length === 0,
      issues: l5Issues,
    },
    { layer: STEP9_VALIDATION_LAYERS.L6_PHI_AND_FHIR_GUARD, passed: l6Issues.length === 0, issues: l6Issues },
  ];

  const allIssues = layers.flatMap((l) => l.issues);
  return {
    passed: allIssues.length === 0,
    layers,
    issues: allIssues,
  };
}

export function formatStep9ValidationIssues(result: Step9SetValidationResult): string {
  if (result.passed) return "All 6 Step 9 cross-step reconciliation validation layers passed.";
  return result.issues
    .map((i) => `[${i.layer}] ${i.reasonCode}${i.path ? ` (${i.path})` : ""}: ${i.message}`)
    .join("\n");
}
