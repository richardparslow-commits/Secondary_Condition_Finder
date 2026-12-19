import { createHash } from "node:crypto";

import {
  PILOT_CATEGORIES,
  pilotEvaluationReportSchema,
  pilotManifestSchema,
  pilotScenariosFileSchema,
  pilotThroughputLedgerSchema,
  type PilotEvaluationReport,
  type PilotManifest,
  type PilotScenariosFile,
  type PilotThroughputLedger,
} from "./step5-schemas";

export const PILOT_ARTIFACT_DIR = "data/pilot/step5-13-scenarios";

export const PILOT_ARTIFACT_FILES = [
  "scenarios.json",
  "pilot-evaluation-report.json",
  "reviewer-throughput-ledger.json",
  "REVIEW-INDEX.md",
  "manifest.json",
] as const;

export type PilotArtifactFileName = (typeof PILOT_ARTIFACT_FILES)[number];

export const PILOT_EXPECTED = Object.freeze({
  scenarioCount: 13,
  masterQueueIdentityCount: 819,
  part4EditionDate: "2026-12-11",
  quarantinedScenarioCount: 1,
  congenitalQTrapCount: 1,
  conflictingPart4DcCount: 1,
  snomedCandidateCount: 0,
  automatedMedicalApprovals: 0,
  completedReviews: 0,
  enrolledReviewers: 0,
  runtimeEligibleCount: 0,
});

export const PILOT_VALIDATION_LAYERS = {
  L1_ARTIFACT_INTEGRITY: "PILOT_L1_ARTIFACT_INTEGRITY",
  L2_SCENARIO_COVERAGE: "PILOT_L2_SCENARIO_COVERAGE",
  L3_CORPUS_GROUNDING: "PILOT_L3_CORPUS_GROUNDING",
  L4_APPROVAL_AND_RUNTIME_GATE: "PILOT_L4_APPROVAL_AND_RUNTIME_GATE",
  L5_QUARANTINE_AND_SNOMED_ISOLATION: "PILOT_L5_QUARANTINE_AND_SNOMED_ISOLATION",
  L6_PHI_AND_FHIR_GUARD: "PILOT_L6_PHI_AND_FHIR_GUARD",
} as const;

export type PilotValidationLayer =
  (typeof PILOT_VALIDATION_LAYERS)[keyof typeof PILOT_VALIDATION_LAYERS];

export const PILOT_REASON_CODES = {
  SCHEMA_INVALID: "PILOT_SCHEMA_INVALID",
  MANIFEST_DIGEST_MISMATCH: "PILOT_MANIFEST_DIGEST_MISMATCH",
  INPUT_DIGEST_MISMATCH: "PILOT_INPUT_DIGEST_MISMATCH",
  UNDECLARED_FILE: "PILOT_UNDECLARED_FILE",
  MISSING_ARTIFACT: "PILOT_MISSING_ARTIFACT",
  SCENARIO_COUNT_MISMATCH: "PILOT_SCENARIO_COUNT_MISMATCH",
  DUPLICATE_SCENARIO_ID: "PILOT_DUPLICATE_SCENARIO_ID",
  MISSING_REQUIRED_CATEGORY: "PILOT_MISSING_REQUIRED_CATEGORY",
  SCENARIO_REPORT_ID_MISMATCH: "PILOT_SCENARIO_REPORT_ID_MISMATCH",
  UNGROUNDED_SCF_ID: "PILOT_UNGROUNDED_SCF_ID",
  UNGROUNDED_PART4_CODE: "PILOT_UNGROUNDED_PART4_CODE",
  UNGROUNDED_PART4_SECTION: "PILOT_UNGROUNDED_PART4_SECTION",
  CONGENITAL_Q_TRAP_MISSING: "PILOT_CONGENITAL_Q_TRAP_MISSING",
  DRAFT_LEAKED_TO_RUNTIME: "PILOT_DRAFT_LEAKED_TO_RUNTIME",
  ASSOCIATION_UPGRADED_TO_CAUSATION: "PILOT_ASSOCIATION_UPGRADED_TO_CAUSATION",
  APPROVAL_GRANTED_WITHOUT_AUTHORITY: "PILOT_APPROVAL_GRANTED_WITHOUT_AUTHORITY",
  RUNTIME_ELIGIBLE_VIOLATION: "PILOT_RUNTIME_ELIGIBLE_VIOLATION",
  UNENROLLED_REVIEWER_DECISION: "PILOT_UNENROLLED_REVIEWER_DECISION",
  THROUGHPUT_LEDGER_NON_EMPTY: "PILOT_THROUGHPUT_LEDGER_NON_EMPTY",
  QUARANTINE_ISOLATION_VIOLATION: "PILOT_QUARANTINE_ISOLATION_VIOLATION",
  SNOMED_ISOLATION_VIOLATION: "PILOT_SNOMED_ISOLATION_VIOLATION",
  PHI_OR_FHIR_PATTERN_DETECTED: "PILOT_PHI_OR_FHIR_PATTERN_DETECTED",
} as const;

export type PilotReasonCode = (typeof PILOT_REASON_CODES)[keyof typeof PILOT_REASON_CODES];

export interface GovernedPilotReviewer {
  reviewerId: string;
  role: "clinical" | "terminology" | "regulatory";
  authorityEvidenceSha256: string;
}

/**
 * Intentionally empty until qualified human reviewers are formally enrolled via
 * a separately reviewed governance change with checksum-pinned authority evidence.
 */
export const GOVERNED_PILOT_REVIEWERS: readonly GovernedPilotReviewer[] = [];

export interface PilotValidationIssue {
  layer: PilotValidationLayer;
  reasonCode: PilotReasonCode;
  message: string;
  path?: string;
}

export interface PilotLayerResult {
  layer: PilotValidationLayer;
  passed: boolean;
  issues: PilotValidationIssue[];
}

export interface PilotArtifactSetInput {
  files: ReadonlyMap<string, string>;
  expectedInputDigests: Readonly<Record<string, string>>;
  knownScfIds: ReadonlySet<string>;
  knownPart4Codes: ReadonlySet<string>;
  knownPart4Sections: ReadonlySet<string>;
  enrolledReviewers?: readonly GovernedPilotReviewer[];
}

export interface PilotSetValidationResult {
  passed: boolean;
  layers: PilotLayerResult[];
  issues: PilotValidationIssue[];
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

export function canonicalPilotText(value: unknown): string {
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
  },
  path: string,
  issues: PilotValidationIssue[],
): void {
  if (
    target.clinicalApproval !== "NOT_GRANTED" ||
    target.terminologyApproval !== "NOT_GRANTED" ||
    target.regulatoryApproval !== "NOT_GRANTED" ||
    target.automatedMedicalApprovals !== 0
  ) {
    issues.push({
      layer: PILOT_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
      reasonCode: PILOT_REASON_CODES.APPROVAL_GRANTED_WITHOUT_AUTHORITY,
      path,
      message: `${path} asserts granted or automated approval without governed authority.`,
    });
  }
  if (target.runtimeEligible !== false) {
    issues.push({
      layer: PILOT_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
      reasonCode: PILOT_REASON_CODES.RUNTIME_ELIGIBLE_VIOLATION,
      path,
      message: `${path} sets runtimeEligible=true on an unapproved pilot artifact.`,
    });
  }
}

export function validateStep5PilotArtifactSet(
  input: PilotArtifactSetInput,
): PilotSetValidationResult {
  const reviewers = input.enrolledReviewers ?? GOVERNED_PILOT_REVIEWERS;
  const reviewerIds = new Set(reviewers.map((r) => r.reviewerId));

  const l1Issues: PilotValidationIssue[] = [];
  const l2Issues: PilotValidationIssue[] = [];
  const l3Issues: PilotValidationIssue[] = [];
  const l4Issues: PilotValidationIssue[] = [];
  const l5Issues: PilotValidationIssue[] = [];
  const l6Issues: PilotValidationIssue[] = [];

  const declaredSet = new Set<string>(PILOT_ARTIFACT_FILES);
  for (const rel of input.files.keys()) {
    if (!declaredSet.has(rel)) {
      l1Issues.push({
        layer: PILOT_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: PILOT_REASON_CODES.UNDECLARED_FILE,
        path: rel,
        message: `Undeclared file in Step 5 pilot artifact set: ${rel}`,
      });
    }
  }
  for (const reqFile of PILOT_ARTIFACT_FILES) {
    if (!input.files.has(reqFile)) {
      l1Issues.push({
        layer: PILOT_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: PILOT_REASON_CODES.MISSING_ARTIFACT,
        path: reqFile,
        message: `Missing required Step 5 pilot artifact: ${reqFile}`,
      });
    }
  }

  let scenariosDoc: PilotScenariosFile | null = null;
  let reportDoc: PilotEvaluationReport | null = null;
  let throughputDoc: PilotThroughputLedger | null = null;
  let manifestDoc: PilotManifest | null = null;

  const parseAndValidate = <T>(
    fileName: PilotArtifactFileName,
    schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { message: string } } },
  ): T | null => {
    const raw = input.files.get(fileName);
    if (raw === undefined) return null;
    const parsedJson = parseJsonSafe(raw);
    if (!parsedJson.ok) {
      l1Issues.push({
        layer: PILOT_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: PILOT_REASON_CODES.SCHEMA_INVALID,
        path: fileName,
        message: `Invalid JSON in ${fileName}: ${parsedJson.error}`,
      });
      return null;
    }
    const validated = schema.safeParse(parsedJson.value);
    if (!validated.success) {
      l1Issues.push({
        layer: PILOT_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
        reasonCode: PILOT_REASON_CODES.SCHEMA_INVALID,
        path: fileName,
        message: `Schema failure in ${fileName}: ${validated.error.message}`,
      });
      return null;
    }
    return validated.data;
  };

  scenariosDoc = parseAndValidate("scenarios.json", pilotScenariosFileSchema);
  reportDoc = parseAndValidate("pilot-evaluation-report.json", pilotEvaluationReportSchema);
  throughputDoc = parseAndValidate("reviewer-throughput-ledger.json", pilotThroughputLedgerSchema);
  manifestDoc = parseAndValidate("manifest.json", pilotManifestSchema);

  if (manifestDoc) {
    for (const [name, expectedSha] of Object.entries(manifestDoc.outputDigests)) {
      const content = input.files.get(name);
      if (content === undefined) {
        l1Issues.push({
          layer: PILOT_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: PILOT_REASON_CODES.MISSING_ARTIFACT,
          path: name,
          message: `Manifest declares ${name} but content is absent.`,
        });
        continue;
      }
      const actualSha = sha256Hex(content);
      if (actualSha !== expectedSha) {
        l1Issues.push({
          layer: PILOT_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: PILOT_REASON_CODES.MANIFEST_DIGEST_MISMATCH,
          path: name,
          message: `Digest mismatch for ${name}: manifest=${expectedSha}, actual=${actualSha}.`,
        });
      }
    }

    for (const [key, expectedSha] of Object.entries(input.expectedInputDigests)) {
      const manifestSha = manifestDoc.inputDigests[key];
      if (manifestSha !== expectedSha) {
        l1Issues.push({
          layer: PILOT_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY,
          reasonCode: PILOT_REASON_CODES.INPUT_DIGEST_MISMATCH,
          path: `manifest.json#inputDigests.${key}`,
          message: `Pinned input digest drift for ${key}: manifest=${manifestSha ?? "missing"}, disk=${expectedSha}.`,
        });
      }
    }
  }

  if (scenariosDoc && reportDoc) {
    if (
      scenariosDoc.scenarios.length !== PILOT_EXPECTED.scenarioCount ||
      scenariosDoc.scenarioCount !== PILOT_EXPECTED.scenarioCount ||
      reportDoc.scenarios.length !== PILOT_EXPECTED.scenarioCount ||
      reportDoc.summary.scenarioCount !== PILOT_EXPECTED.scenarioCount
    ) {
      l2Issues.push({
        layer: PILOT_VALIDATION_LAYERS.L2_SCENARIO_COVERAGE,
        reasonCode: PILOT_REASON_CODES.SCENARIO_COUNT_MISMATCH,
        message: `Expected exactly ${PILOT_EXPECTED.scenarioCount} pilot scenarios across definitions and report.`,
      });
    }

    const seenIds = new Set<string>();
    const seenCategories = new Set<string>();
    for (const s of scenariosDoc.scenarios) {
      if (seenIds.has(s.scenarioId)) {
        l2Issues.push({
          layer: PILOT_VALIDATION_LAYERS.L2_SCENARIO_COVERAGE,
          reasonCode: PILOT_REASON_CODES.DUPLICATE_SCENARIO_ID,
          path: `scenarios.json#${s.scenarioId}`,
          message: `Duplicate scenarioId: ${s.scenarioId}`,
        });
      }
      seenIds.add(s.scenarioId);
      seenCategories.add(s.category);
    }

    for (const cat of PILOT_CATEGORIES) {
      if (!seenCategories.has(cat)) {
        l2Issues.push({
          layer: PILOT_VALIDATION_LAYERS.L2_SCENARIO_COVERAGE,
          reasonCode: PILOT_REASON_CODES.MISSING_REQUIRED_CATEGORY,
          message: `Missing required Step 5 pilot category: ${cat}`,
        });
      }
    }

    const reportIds = new Set(reportDoc.scenarios.map((r) => r.scenarioId));
    if (reportIds.size !== seenIds.size || [...seenIds].some((id) => !reportIds.has(id))) {
      l2Issues.push({
        layer: PILOT_VALIDATION_LAYERS.L2_SCENARIO_COVERAGE,
        reasonCode: PILOT_REASON_CODES.SCENARIO_REPORT_ID_MISMATCH,
        message: "Scenario IDs in scenarios.json and pilot-evaluation-report.json do not match 1:1.",
      });
    }

    // Layer 3: Corpus & Part 4 grounding
    let sawQTrap = false;
    for (const s of scenariosDoc.scenarios) {
      const ids = [...s.primaryScfIds, ...s.targetScfIds, s.focusScfId];
      for (const scfId of ids) {
        if (!input.knownScfIds.has(scfId)) {
          l3Issues.push({
            layer: PILOT_VALIDATION_LAYERS.L3_CORPUS_GROUNDING,
            reasonCode: PILOT_REASON_CODES.UNGROUNDED_SCF_ID,
            path: `scenarios.json#${s.scenarioId}`,
            message: `Scenario ${s.scenarioId} references ungrounded scf_id: ${scfId}`,
          });
        }
      }
      for (const code of s.part4DiagnosticCodes) {
        if (!input.knownPart4Codes.has(code)) {
          l3Issues.push({
            layer: PILOT_VALIDATION_LAYERS.L3_CORPUS_GROUNDING,
            reasonCode: PILOT_REASON_CODES.UNGROUNDED_PART4_CODE,
            path: `scenarios.json#${s.scenarioId}`,
            message: `Scenario ${s.scenarioId} references ungrounded Part 4 DC: ${code}`,
          });
        }
      }
      for (const sec of s.part4Sections) {
        if (!input.knownPart4Sections.has(sec)) {
          l3Issues.push({
            layer: PILOT_VALIDATION_LAYERS.L3_CORPUS_GROUNDING,
            reasonCode: PILOT_REASON_CODES.UNGROUNDED_PART4_SECTION,
            path: `scenarios.json#${s.scenarioId}`,
            message: `Scenario ${s.scenarioId} references ungrounded Part 4 section: ${sec}`,
          });
        }
      }
    }

    for (const r of reportDoc.scenarios) {
      if (
        r.category === "ambiguous_terminology_p2_q_trap" &&
        r.focusScfId === "acquired-syndactyly" &&
        r.terminologyCheck.riskFlags.includes("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL")
      ) {
        sawQTrap = true;
      }
      if (r.category === "draft_recovery" && r.kbCheck?.runtimeEligibleInPublishedEngine) {
        l3Issues.push({
          layer: PILOT_VALIDATION_LAYERS.L3_CORPUS_GROUNDING,
          reasonCode: PILOT_REASON_CODES.DRAFT_LEAKED_TO_RUNTIME,
          path: `pilot-evaluation-report.json#${r.scenarioId}`,
          message: `Draft scenario ${r.scenarioId} marked runtimeEligibleInPublishedEngine=true.`,
        });
      }
      if (
        r.category === "insufficient_evidence_association" &&
        r.kbCheck?.nexusClassification !== "ASSOCIATION_ONLY"
      ) {
        l3Issues.push({
          layer: PILOT_VALIDATION_LAYERS.L3_CORPUS_GROUNDING,
          reasonCode: PILOT_REASON_CODES.ASSOCIATION_UPGRADED_TO_CAUSATION,
          path: `pilot-evaluation-report.json#${r.scenarioId}`,
          message: `Association-only scenario ${r.scenarioId} drifted from ASSOCIATION_ONLY.`,
        });
      }
    }

    if (!sawQTrap) {
      l3Issues.push({
        layer: PILOT_VALIDATION_LAYERS.L3_CORPUS_GROUNDING,
        reasonCode: PILOT_REASON_CODES.CONGENITAL_Q_TRAP_MISSING,
        message: "Acquired-syndactyly congenital Q-code trap flag is missing from Step 5 pilot report.",
      });
    }
  }

  // Layer 4: Approval, runtime eligibility, and reviewer enrollment gate
  if (manifestDoc) checkGovernanceFields(manifestDoc, "manifest.json", l4Issues);
  if (scenariosDoc) {
    checkGovernanceFields(scenariosDoc, "scenarios.json", l4Issues);
    for (const s of scenariosDoc.scenarios) {
      checkGovernanceFields(s, `scenarios.json#${s.scenarioId}`, l4Issues);
      if (s.reviewerDecision !== null && !reviewerIds.has(s.reviewerDecision.reviewerId)) {
        l4Issues.push({
          layer: PILOT_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
          reasonCode: PILOT_REASON_CODES.UNENROLLED_REVIEWER_DECISION,
          path: `scenarios.json#${s.scenarioId}`,
          message: `Unenrolled reviewerId "${s.reviewerDecision.reviewerId}" asserted decision on ${s.scenarioId}.`,
        });
      }
    }
  }
  if (reportDoc) {
    checkGovernanceFields(reportDoc, "pilot-evaluation-report.json", l4Issues);
    for (const r of reportDoc.scenarios) {
      checkGovernanceFields(r, `pilot-evaluation-report.json#${r.scenarioId}`, l4Issues);
      if (r.reviewerDecision !== null && !reviewerIds.has(r.reviewerDecision.reviewerId)) {
        l4Issues.push({
          layer: PILOT_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
          reasonCode: PILOT_REASON_CODES.UNENROLLED_REVIEWER_DECISION,
          path: `pilot-evaluation-report.json#${r.scenarioId}`,
          message: `Unenrolled reviewerId "${r.reviewerDecision.reviewerId}" asserted decision in report for ${r.scenarioId}.`,
        });
      }
    }
  }
  if (throughputDoc) {
    checkGovernanceFields(throughputDoc, "reviewer-throughput-ledger.json", l4Issues);
    if (
      reviewers.length === 0 &&
      (throughputDoc.completedReviews !== 0 ||
        throughputDoc.enrolledReviewers !== 0 ||
        throughputDoc.entries.length !== 0)
    ) {
      l4Issues.push({
        layer: PILOT_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE,
        reasonCode: PILOT_REASON_CODES.THROUGHPUT_LEDGER_NON_EMPTY,
        path: "reviewer-throughput-ledger.json",
        message: "Throughput ledger reports completed reviews while GOVERNED_PILOT_REVIEWERS is empty.",
      });
    }
  }

  // Layer 5: Quarantine & SNOMED CT US isolation
  if (reportDoc) {
    for (const r of reportDoc.scenarios) {
      if (r.category === "quarantined_pointer_p0") {
        const actions = r.terminologyCheck.allowedActions;
        if (
          r.terminologyCheck.priorityTier !== "P0-quarantine-hold" ||
          actions.length !== 1 ||
          actions[0] !== "HOLD_QUARANTINED_POINTER" ||
          !r.terminologyCheck.riskFlags.includes("QUARANTINED_POINTER_DO_NOT_APPROVE")
        ) {
          l5Issues.push({
            layer: PILOT_VALIDATION_LAYERS.L5_QUARANTINE_AND_SNOMED_ISOLATION,
            reasonCode: PILOT_REASON_CODES.QUARANTINE_ISOLATION_VIOLATION,
            path: `pilot-evaluation-report.json#${r.scenarioId}`,
            message: `Quarantined P0 scenario ${r.scenarioId} broke HOLD_QUARANTINED_POINTER isolation.`,
          });
        }
      }
      if (
        r.terminologyCheck.snomedCtUs.status !== "PENDING_LICENSED_SOURCE_INGESTION" ||
        r.terminologyCheck.snomedCtUs.redistributionPolicy !== "RESTRICTED_NO_GIT_REDISTRIBUTION" ||
        r.terminologyCheck.snomedCtUs.candidateCount !== 0
      ) {
        l5Issues.push({
          layer: PILOT_VALIDATION_LAYERS.L5_QUARANTINE_AND_SNOMED_ISOLATION,
          reasonCode: PILOT_REASON_CODES.SNOMED_ISOLATION_VIOLATION,
          path: `pilot-evaluation-report.json#${r.scenarioId}`,
          message: `Scenario ${r.scenarioId} violated SNOMED CT US isolation.`,
        });
      }
    }
  }

  // Layer 6: PHI / FHIR boundary guard across all artifacts
  for (const [rel, text] of input.files.entries()) {
    for (const pat of PHI_AND_FHIR_PATTERNS) {
      if (pat.regex.test(text)) {
        l6Issues.push({
          layer: PILOT_VALIDATION_LAYERS.L6_PHI_AND_FHIR_GUARD,
          reasonCode: PILOT_REASON_CODES.PHI_OR_FHIR_PATTERN_DETECTED,
          path: rel,
          message: `Detected disallowed ${pat.label} pattern in ${rel}.`,
        });
      }
    }
  }

  const layers: PilotLayerResult[] = [
    { layer: PILOT_VALIDATION_LAYERS.L1_ARTIFACT_INTEGRITY, passed: l1Issues.length === 0, issues: l1Issues },
    { layer: PILOT_VALIDATION_LAYERS.L2_SCENARIO_COVERAGE, passed: l2Issues.length === 0, issues: l2Issues },
    { layer: PILOT_VALIDATION_LAYERS.L3_CORPUS_GROUNDING, passed: l3Issues.length === 0, issues: l3Issues },
    { layer: PILOT_VALIDATION_LAYERS.L4_APPROVAL_AND_RUNTIME_GATE, passed: l4Issues.length === 0, issues: l4Issues },
    { layer: PILOT_VALIDATION_LAYERS.L5_QUARANTINE_AND_SNOMED_ISOLATION, passed: l5Issues.length === 0, issues: l5Issues },
    { layer: PILOT_VALIDATION_LAYERS.L6_PHI_AND_FHIR_GUARD, passed: l6Issues.length === 0, issues: l6Issues },
  ];

  const allIssues = layers.flatMap((l) => l.issues);
  return {
    passed: allIssues.length === 0,
    layers,
    issues: allIssues,
  };
}

export function formatPilotValidationIssues(result: PilotSetValidationResult): string {
  if (result.passed) return "All 6 Step 5 pilot validation layers passed.";
  return result.issues
    .map((i) => `[${i.layer}] ${i.reasonCode}${i.path ? ` (${i.path})` : ""}: ${i.message}`)
    .join("\n");
}
