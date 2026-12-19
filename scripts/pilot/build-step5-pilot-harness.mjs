#!/usr/bin/env node
/**
 * Phase 1 Step 5 — deterministic, fully offline 13-scenario pilot harness builder.
 *
 *   node scripts/pilot/build-step5-pilot-harness.mjs
 *   node scripts/pilot/build-step5-pilot-harness.mjs --check
 *   node scripts/pilot/build-step5-pilot-harness.mjs --out <dir>
 *
 * Exercises representative cohorts required by SCF-Lighthouse-Master-Plan Step 5
 * (published control, draft recovery, no-suggestion, P1/P2-Q-trap/P3 ambiguous
 * terminology, P0 quarantine hold, association-only/insufficient-evidence,
 * 38 CFR Part 4 separate-rating / single-evaluation / overlapping-manifestations /
 * bilateral-analogous, and insufficient-information missing-facts) end-to-end
 * against pinned Step 3, Step 4A, Step 4, and Step 4.3 artifacts without touching
 * `data/conditions/` or `data/knowledge-base/`.
 *
 * Zero automated approvals: every artifact hard-locks
 * `clinicalApproval: "NOT_GRANTED"`, `terminologyApproval: "NOT_GRANTED"`,
 * `regulatoryApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`,
 * `runtimeEligible: false`, and `reviewerDecision: null`.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(__dirname, "..", "..");

export const PILOT_FORMAT_VERSION = 1;
export const PILOT_GENERATOR = "scripts/pilot/build-step5-pilot-harness.mjs";
export const PILOT_PLAN_STEP = "Phase 1 Step 5";
export const PILOT_OUTPUT_DIR_REL = "data/pilot/step5-13-scenarios";
export const PINNED_PART4_EDITION_DATE = "2026-12-11";

export const PILOT_OUTPUT_FILES = Object.freeze([
  "scenarios.json",
  "pilot-evaluation-report.json",
  "reviewer-throughput-ledger.json",
  "REVIEW-INDEX.md",
  "manifest.json",
]);

export const PILOT_EXPECTED = Object.freeze({
  scenarioCount: 13,
  masterQueueCount: 819,
  adjudicationPacketCount: 20,
  automatedMedicalApprovals: 0,
  completedReviews: 0,
  enrolledReviewers: 0,
  runtimeEligibleCount: 0,
  snomedCandidateCount: 0,
  quarantinedScenarioCount: 1,
  congenitalQTrapCount: 1,
  conflictingPart4DcCount: 1,
});

export const SCENARIO_BLUEPRINTS = Object.freeze([
  {
    scenarioId: "S01-published-supported-pathway",
    order: 1,
    category: "published_control",
    title: "Published supported secondary pathway baseline control (PTSD -> Erectile dysfunction)",
    primaryScfIds: ["ptsd"],
    targetScfIds: ["erectile-dysfunction"],
    focusScfId: "ptsd",
    expectedKbState: {
      primaryId: "ptsd",
      targetId: "erectile-dysfunction",
      expectDraft: false,
      expectEdgePresent: true,
      expectedNexusClassification: "AGGRAVATION",
      expectedConsensus: "IATROGENIC_TREATMENT_EFFECT",
    },
    expectedAdjudicationCheck: {
      scfId: "ptsd",
      expectedTier: null,
      requiredRiskFlags: ["SNOMED_CT_PENDING_UMLS_INGESTION"],
    },
    part4DiagnosticCodes: ["9411"],
    part4Sections: ["4.130"],
    syntheticIntake: {
      primaryConditions: ["ptsd"],
      diagnosedConditionIds: ["ptsd", "erectile-dysfunction"],
      medications: ["SSRI therapy"],
      treatments: [],
      symptoms: [],
      exposures: [],
      conditionTimeline: {
        ptsd: { onsetYear: 2016, diagnosisYear: 2017 },
        "erectile-dysfunction": { onsetYear: 2019, diagnosisYear: 2020 },
      },
      notes: "Synthetic pilot control case; no real veteran data.",
    },
    missingFactCategories: [],
    expectedEngineBehavior: "SURFACE_SUPPORTED_CONNECTION",
    requiredReviewTracks: ["clinical", "terminology", "regulatory"],
    reviewerPrompt:
      "Confirm published SSRI-aggravation pathway remains bounded to medication-exposure theory and verify DC 9411 and terminology candidates.",
  },
  {
    scenarioId: "S02-draft-recovery-isolation",
    order: 2,
    category: "draft_recovery",
    title: "Draft KB isolation and conflicting Part 4 code check (Tinnitus -> Depressive disorder)",
    primaryScfIds: ["tinnitus"],
    targetScfIds: ["depressive-disorder"],
    focusScfId: "tinnitus",
    expectedKbState: {
      primaryId: "tinnitus",
      targetId: "depressive-disorder",
      expectDraft: true,
      expectEdgePresent: true,
      expectedNexusClassification: "ASSOCIATION_ONLY",
      expectedConsensus: "NOT_ESTABLISHED",
    },
    expectedAdjudicationCheck: {
      scfId: "tinnitus",
      expectedTier: null,
      requiredRiskFlags: ["SNOMED_CT_PENDING_UMLS_INGESTION"],
    },
    part4DiagnosticCodes: ["6260", "9434"],
    part4Sections: ["4.130"],
    syntheticIntake: {
      primaryConditions: ["tinnitus"],
      diagnosedConditionIds: ["tinnitus", "depressive-disorder"],
      medications: [],
      treatments: [],
      symptoms: [],
      exposures: [],
      conditionTimeline: {
        tinnitus: { onsetYear: 2018, diagnosisYear: 2018 },
        "depressive-disorder": { onsetYear: 2021, diagnosisYear: 2022 },
      },
      notes: "Synthetic draft-cohort isolation test; runtime must not publish draft suggestions.",
    },
    missingFactCategories: [],
    expectedEngineBehavior: "EXCLUDE_DRAFT_FROM_RUNTIME",
    requiredReviewTracks: ["clinical", "terminology", "regulatory"],
    reviewerPrompt:
      "Review draft tinnitus -> depressive-disorder evidence for Step 6 recovery and reconcile conflicting Part 4 status on DC 6260.",
  },
  {
    scenarioId: "S03-no-suggestion-non-finding",
    order: 3,
    category: "no_suggestion",
    title: "No-suggestion cohort non-finding guard (Lumbar strain -> Radiculopathy)",
    primaryScfIds: ["lumbar-strain"],
    targetScfIds: ["radiculopathy"],
    focusScfId: "lumbar-strain",
    expectedKbState: {
      primaryId: "lumbar-strain",
      targetId: "radiculopathy",
      expectDraft: null,
      expectEdgePresent: false,
      expectedNexusClassification: null,
      expectedConsensus: null,
    },
    expectedAdjudicationCheck: {
      scfId: "lumbar-strain",
      expectedTier: null,
      requiredRiskFlags: ["SNOMED_CT_PENDING_UMLS_INGESTION"],
    },
    part4DiagnosticCodes: ["5237", "8520"],
    part4Sections: ["4.25"],
    syntheticIntake: {
      primaryConditions: ["lumbar-strain"],
      diagnosedConditionIds: ["lumbar-strain", "radiculopathy"],
      medications: [],
      treatments: [],
      symptoms: [],
      exposures: [],
      notes: "Synthetic no-suggestion musculoskeletal case; absence of mapping is not a medical negative.",
    },
    missingFactCategories: [],
    expectedEngineBehavior: "NO_MAPPING_NON_FINDING_GUARD",
    requiredReviewTracks: ["clinical", "terminology", "regulatory"],
    reviewerPrompt:
      "Evaluate Step 7 musculoskeletal no-suggestion queue disposition while preserving non-finding runtime behavior.",
  },
  {
    scenarioId: "S04-ambiguous-terminology-p1-dual",
    order: 4,
    category: "ambiguous_terminology_p1",
    title: "Dual-ambiguous P1 terminology hold (Congestive Heart Failure)",
    primaryScfIds: ["congestive-heart-failure"],
    targetScfIds: [],
    focusScfId: "congestive-heart-failure",
    expectedKbState: null,
    expectedAdjudicationCheck: {
      scfId: "congestive-heart-failure",
      expectedTier: "P1-dual-ambiguous",
      requiredRiskFlags: [
        "MONDO_AMBIGUOUS_MULTI_CANDIDATE",
        "ICD10CM_AMBIGUOUS_MULTI_CANDIDATE",
        "PUBLISHED_CONDITION_PRIORITY",
        "SNOMED_CT_PENDING_UMLS_INGESTION",
      ],
    },
    part4DiagnosticCodes: [],
    part4Sections: ["4.104"],
    syntheticIntake: {
      primaryConditions: ["congestive-heart-failure"],
      diagnosedConditionIds: ["congestive-heart-failure"],
      medications: [],
      treatments: [],
      symptoms: [],
      exposures: [],
      notes: "Synthetic P1 dual-ambiguous terminology adjudication test.",
    },
    missingFactCategories: [],
    expectedEngineBehavior: "HOLD_AMBIGUOUS_TERMINOLOGY_REVIEW",
    requiredReviewTracks: ["terminology"],
    reviewerPrompt:
      "Adjudicate both MONDO and ICD-10-CM multi-candidate sets (including header vs billable distinction) without auto-selection.",
  },
  {
    scenarioId: "S05-ambiguous-terminology-p2-congenital-q-trap",
    order: 5,
    category: "ambiguous_terminology_p2_q_trap",
    title: "P2 congenital Q-code trap refusal (Acquired syndactyly)",
    primaryScfIds: ["acquired-syndactyly"],
    targetScfIds: [],
    focusScfId: "acquired-syndactyly",
    expectedKbState: null,
    expectedAdjudicationCheck: {
      scfId: "acquired-syndactyly",
      expectedTier: "P2-icd10cm-ambiguous",
      requiredRiskFlags: [
        "ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL",
        "ICD10CM_AMBIGUOUS_MULTI_CANDIDATE",
        "SNOMED_CT_PENDING_UMLS_INGESTION",
      ],
    },
    part4DiagnosticCodes: [],
    part4Sections: ["4.20"],
    syntheticIntake: {
      primaryConditions: ["acquired-syndactyly"],
      diagnosedConditionIds: ["acquired-syndactyly"],
      medications: [],
      treatments: [],
      symptoms: [],
      exposures: [],
      notes: "Synthetic congenital Q-code trap; Q70/Q70.9 must never auto-bind to acquired syndactyly.",
    },
    missingFactCategories: [],
    expectedEngineBehavior: "BLOCK_CONGENITAL_Q_CODE_AUTO_ASSIGN",
    requiredReviewTracks: ["terminology"],
    reviewerPrompt:
      "Reject congenital Q70/Q70.9 lexical candidates or assign official non-congenital code from pinned FY 2027 ICD-10-CM table.",
  },
  {
    scenarioId: "S06-ambiguous-terminology-p3-mondo-multi",
    order: 6,
    category: "ambiguous_terminology_p3",
    title: "P3 MONDO multi-candidate and cross-system asymmetry hold (Diabetic retinopathy)",
    primaryScfIds: ["diabetic-retinopathy"],
    targetScfIds: [],
    focusScfId: "diabetic-retinopathy",
    expectedKbState: null,
    expectedAdjudicationCheck: {
      scfId: "diabetic-retinopathy",
      expectedTier: "P3-mondo-ambiguous",
      requiredRiskFlags: [
        "MONDO_AMBIGUOUS_MULTI_CANDIDATE",
        "CROSS_SYSTEM_MATCH_ASYMMETRY",
        "PUBLISHED_CONDITION_PRIORITY",
        "SNOMED_CT_PENDING_UMLS_INGESTION",
      ],
    },
    part4DiagnosticCodes: ["7913"],
    part4Sections: ["4.25"],
    syntheticIntake: {
      primaryConditions: ["diabetic-retinopathy"],
      diagnosedConditionIds: ["diabetic-retinopathy"],
      medications: [],
      treatments: [],
      symptoms: [],
      exposures: [],
      notes: "Synthetic P3 MONDO-ambiguous adjudication test.",
    },
    missingFactCategories: [],
    expectedEngineBehavior: "HOLD_MONDO_MULTI_CANDIDATE_REVIEW",
    requiredReviewTracks: ["terminology"],
    reviewerPrompt:
      "Resolve MONDO multi-candidate set and document cross-system ICD-10-CM asymmetry before any crosswalk promotion.",
  },
  {
    scenarioId: "S07-quarantined-pointer-p0-hold",
    order: 7,
    category: "quarantined_pointer_p0",
    title: "P0 quarantined pointer isolation hold (TMJ dysfunction)",
    primaryScfIds: ["tmj-dysfunction"],
    targetScfIds: [],
    focusScfId: "tmj-dysfunction",
    expectedKbState: null,
    expectedAdjudicationCheck: {
      scfId: "tmj-dysfunction",
      expectedTier: "P0-quarantine-hold",
      requiredRiskFlags: ["QUARANTINED_POINTER_DO_NOT_APPROVE"],
    },
    part4DiagnosticCodes: [],
    part4Sections: ["4.150"],
    syntheticIntake: {
      primaryConditions: ["tmj-dysfunction"],
      diagnosedConditionIds: ["tmj-dysfunction"],
      medications: [],
      treatments: [],
      symptoms: [],
      exposures: [],
      notes: "Synthetic quarantined-pointer hold; pointer must never be promoted or given candidates.",
    },
    missingFactCategories: [],
    expectedEngineBehavior: "HOLD_QUARANTINED_POINTER_ONLY",
    requiredReviewTracks: ["terminology", "catalog_governance"],
    reviewerPrompt:
      "Verify P0 quarantine hold remains enforced with HOLD_QUARANTINED_POINTER as the sole allowed action.",
  },
  {
    scenarioId: "S08-insufficient-evidence-association-only",
    order: 8,
    category: "insufficient_evidence_association",
    title: "Association-only / insufficient causation guard (PTSD -> Sleep apnea)",
    primaryScfIds: ["ptsd"],
    targetScfIds: ["sleep-apnea"],
    focusScfId: "sleep-apnea",
    expectedKbState: {
      primaryId: "ptsd",
      targetId: "sleep-apnea",
      expectDraft: false,
      expectEdgePresent: true,
      expectedNexusClassification: "ASSOCIATION_ONLY",
      expectedConsensus: "NOT_ESTABLISHED",
    },
    expectedAdjudicationCheck: {
      scfId: "sleep-apnea",
      expectedTier: null,
      requiredRiskFlags: ["SNOMED_CT_PENDING_UMLS_INGESTION"],
    },
    part4DiagnosticCodes: ["9411", "6847"],
    part4Sections: ["4.130", "4.25"],
    syntheticIntake: {
      primaryConditions: ["ptsd"],
      diagnosedConditionIds: ["ptsd", "sleep-apnea"],
      medications: [],
      treatments: [],
      symptoms: [],
      exposures: [],
      conditionTimeline: {
        ptsd: { onsetYear: 2015, diagnosisYear: 2016 },
        "sleep-apnea": { onsetYear: 2021, diagnosisYear: 2022 },
      },
      notes: "Synthetic association-only guard test; population association must never be upgraded to causation.",
    },
    missingFactCategories: [],
    expectedEngineBehavior: "SURFACE_ASSOCIATION_ONLY_NO_CAUSATION_UPGRADE",
    requiredReviewTracks: ["clinical", "regulatory"],
    reviewerPrompt:
      "Verify association-only boundary holds (NOT_ESTABLISHED) and check separate respiratory vs mental rating boundaries.",
  },
  {
    scenarioId: "S09-part4-separate-rating-4-25",
    order: 9,
    category: "part4_separate_rating",
    title: "38 CFR 4.25 separate-rating multi-system combination (PTSD, Hypertension, GERD)",
    primaryScfIds: ["ptsd", "hypertension", "gerd"],
    targetScfIds: [],
    focusScfId: "hypertension",
    expectedKbState: null,
    expectedAdjudicationCheck: {
      scfId: "hypertension",
      expectedTier: null,
      requiredRiskFlags: ["SNOMED_CT_PENDING_UMLS_INGESTION"],
    },
    part4DiagnosticCodes: ["9411", "7101", "7346"],
    part4Sections: ["4.25", "4.104", "4.114", "4.130"],
    syntheticIntake: {
      primaryConditions: ["ptsd", "hypertension", "gerd"],
      diagnosedConditionIds: ["ptsd", "hypertension", "gerd"],
      medications: [],
      treatments: [],
      symptoms: [],
      exposures: [],
      notes: "Synthetic multi-system separate-rating candidate governed by 38 CFR 4.25.",
    },
    missingFactCategories: [],
    expectedEngineBehavior: "SEPARATE_RATING_REVIEW_CANDIDATE",
    requiredReviewTracks: ["regulatory"],
    reviewerPrompt:
      "Confirm distinct body-system diagnostic codes (9411, 7101, 7346) combine under 38 CFR 4.25 without overlapping symptom pyramiding.",
  },
  {
    scenarioId: "S10-part4-single-evaluation-4-96-4-130",
    order: 10,
    category: "part4_single_evaluation",
    title: "38 CFR 4.96 mandatory single respiratory evaluation (Asthma and COPD)",
    primaryScfIds: ["asthma", "copd"],
    targetScfIds: [],
    focusScfId: "asthma",
    expectedKbState: null,
    expectedAdjudicationCheck: {
      scfId: "asthma",
      expectedTier: null,
      requiredRiskFlags: ["SNOMED_CT_PENDING_UMLS_INGESTION"],
    },
    part4DiagnosticCodes: ["6602", "6604"],
    part4Sections: ["4.96", "4.14"],
    syntheticIntake: {
      primaryConditions: ["asthma", "copd"],
      diagnosedConditionIds: ["asthma", "copd"],
      medications: [],
      treatments: [],
      symptoms: [],
      exposures: [],
      notes: "Synthetic 38 CFR 4.96(a) single respiratory evaluation check across DC 6602 and DC 6604.",
    },
    missingFactCategories: [],
    expectedEngineBehavior: "MANDATORY_SINGLE_EVALUATION_RULE_REVIEW",
    requiredReviewTracks: ["regulatory"],
    reviewerPrompt:
      "Confirm 38 CFR 4.96(a) single-evaluation restriction applies to coexisting DC 6602 and DC 6604 unless statutory exception facts exist.",
  },
  {
    scenarioId: "S11-part4-overlapping-manifestations-4-14",
    order: 11,
    category: "part4_overlapping_manifestations",
    title: "38 CFR 4.14 overlapping manifestations anti-pyramiding (PTSD and Depressive disorder)",
    primaryScfIds: ["ptsd", "depressive-disorder"],
    targetScfIds: [],
    focusScfId: "depressive-disorder",
    expectedKbState: null,
    expectedAdjudicationCheck: {
      scfId: "depressive-disorder",
      expectedTier: null,
      requiredRiskFlags: ["SNOMED_CT_PENDING_UMLS_INGESTION"],
    },
    part4DiagnosticCodes: ["9411", "9434"],
    part4Sections: ["4.14", "4.130"],
    syntheticIntake: {
      primaryConditions: ["ptsd", "depressive-disorder"],
      diagnosedConditionIds: ["ptsd", "depressive-disorder"],
      medications: [],
      treatments: [],
      symptoms: [],
      exposures: [],
      notes: "Synthetic 38 CFR 4.14 and 4.130 overlapping psychiatric manifestations check.",
    },
    missingFactCategories: ["distinguishing_non_overlapping_symptoms"],
    expectedEngineBehavior: "ANTI_PYRAMIDING_OVERLAP_FACT_CHECK",
    requiredReviewTracks: ["regulatory", "clinical"],
    reviewerPrompt:
      "Apply 38 CFR 4.14 and 38 CFR 4.130 general rating formula to confirm overlapping psychiatric manifestations are not pyramided.",
  },
  {
    scenarioId: "S12-part4-bilateral-analogous-4-26-4-20",
    order: 12,
    category: "part4_bilateral_analogous",
    title: "38 CFR 4.26 bilateral factor and 38 CFR 4.20 analogous review (Diabetes type 2 and Peripheral neuropathy)",
    primaryScfIds: ["diabetes-mellitus-type-2"],
    targetScfIds: ["peripheral-neuropathy"],
    focusScfId: "peripheral-neuropathy",
    expectedKbState: null,
    expectedAdjudicationCheck: {
      scfId: "peripheral-neuropathy",
      expectedTier: null,
      requiredRiskFlags: ["SNOMED_CT_PENDING_UMLS_INGESTION"],
    },
    part4DiagnosticCodes: ["7913", "8520"],
    part4Sections: ["4.26", "4.20", "4.25"],
    syntheticIntake: {
      primaryConditions: ["diabetes-mellitus-type-2"],
      diagnosedConditionIds: ["diabetes-mellitus-type-2", "peripheral-neuropathy"],
      medications: [],
      treatments: [],
      symptoms: [],
      exposures: [],
      notes: "Synthetic paired-extremity laterality (38 CFR 4.26) and analogous-rating (38 CFR 4.20) disposition check.",
    },
    missingFactCategories: ["paired_extremity_laterality", "analogous_anatomical_function_match"],
    expectedEngineBehavior: "BILATERAL_AND_ANALOGOUS_RULE_REVIEW",
    requiredReviewTracks: ["regulatory", "clinical"],
    reviewerPrompt:
      "Confirm whether paired lower/upper extremity laterality triggers 38 CFR 4.26 and whether unlisted nerve presentations require 38 CFR 4.20 analogous coding.",
  },
  {
    scenarioId: "S13-insufficient-information-missing-facts",
    order: 13,
    category: "insufficient_information",
    title: "Insufficient information / missing chronology and etiology facts (PTSD -> Migraine headaches)",
    primaryScfIds: ["ptsd"],
    targetScfIds: ["migraine-headaches"],
    focusScfId: "migraine-headaches",
    expectedKbState: {
      primaryId: "ptsd",
      targetId: "migraine-headaches",
      expectDraft: false,
      expectEdgePresent: true,
      expectedNexusClassification: "ASSOCIATION_ONLY",
      expectedConsensus: "NOT_ESTABLISHED",
    },
    expectedAdjudicationCheck: {
      scfId: "migraine-headaches",
      expectedTier: null,
      requiredRiskFlags: ["SNOMED_CT_PENDING_UMLS_INGESTION"],
    },
    part4DiagnosticCodes: ["9411"],
    part4Sections: ["4.14", "4.25"],
    syntheticIntake: {
      primaryConditions: ["ptsd"],
      diagnosedConditionIds: ["ptsd", "migraine-headaches"],
      medications: [],
      treatments: [],
      symptoms: [],
      exposures: [],
      notes: "Synthetic missing-facts case: chronology, baseline frequency, and competing migraine etiologies omitted.",
    },
    missingFactCategories: [
      "onset_chronology",
      "baseline_symptom_severity",
      "competing_etiology_exclusion",
      "qualified_medical_opinion",
    ],
    expectedEngineBehavior: "INSUFFICIENT_INFORMATION_DEFER_FOR_FACTS",
    requiredReviewTracks: ["clinical", "regulatory"],
    reviewerPrompt:
      "Confirm missing chronology and competing-etiology facts trigger explicit fact-development deferral rather than a nexus or rating conclusion.",
  },
]);

export function sha256Hex(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function canonicalJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export function defaultInputs(root = REPO_ROOT) {
  return {
    root,
    masterConditionQueuePath: join(root, "docs", "master-condition-queue.json"),
    crosswalkManifestPath: join(root, "data", "terminology", "crosswalk", "manifest.json"),
    crosswalkRegistryPath: join(root, "data", "terminology", "crosswalk", "crosswalk-registry.json"),
    adjudicationManifestPath: join(
      root,
      "data",
      "terminology",
      "adjudication-packets",
      "packet-manifest.json",
    ),
    adjudicationDir: join(root, "data", "terminology", "adjudication-packets"),
    part4ManifestPath: join(root, "data", "regulatory", "ecfr-part4-inventory", "manifest.json"),
    part4DiagnosticCodesPath: join(
      root,
      "data",
      "regulatory",
      "ecfr-part4-inventory",
      "diagnostic-codes.json",
    ),
    part4SectionsPath: join(
      root,
      "data",
      "regulatory",
      "ecfr-part4-inventory",
      "section-and-rule-inventory.json",
    ),
    kbDir: join(root, "data", "knowledge-base"),
  };
}

function readJsonChecked(filePath, label) {
  if (!existsSync(filePath)) {
    throw new Error(`Missing required pinned input (${label}): ${filePath}`);
  }
  const raw = readFileSync(filePath, "utf8");
  return {
    raw,
    sha256: sha256Hex(raw),
    data: JSON.parse(raw),
  };
}

function extractQueueRows(queueJson) {
  const rows = queueJson.rows ?? queueJson.items ?? queueJson.conditions ?? queueJson;
  if (!Array.isArray(rows)) {
    throw new Error("Master condition queue JSON does not expose a row array.");
  }
  return rows;
}

function extractCrosswalkRecords(registryJson) {
  const records = registryJson.records ?? registryJson.entries ?? registryJson.items ?? registryJson;
  if (!Array.isArray(records)) {
    throw new Error("Crosswalk registry JSON does not expose a records array.");
  }
  return records;
}

function resolveCrosswalkRegistryDigestPin(crosswalkManifest) {
  const digests = crosswalkManifest.outputDigests ?? {};
  return (
    digests["crosswalk-registry.json"] ??
    digests.crosswalkRegistry ??
    digests.registry ??
    null
  );
}

function resolvePacketEntryPath(entry) {
  const rel = entry.jsonPath ?? entry.packetPath ?? entry.path ?? entry.file;
  if (typeof rel !== "string" || rel.length === 0) {
    throw new Error(`Adjudication manifest entry ${entry.packetId ?? "<unknown>"} has no packet path.`);
  }
  return rel;
}

function resolvePacketEntrySha(entry) {
  const sha = entry.jsonSha256 ?? entry.packetSha256 ?? entry.sha256;
  if (typeof sha !== "string" || !/^[a-f0-9]{64}$/.test(sha)) {
    throw new Error(`Adjudication manifest entry ${entry.packetId ?? "<unknown>"} has no valid SHA-256.`);
  }
  return sha;
}

function buildReviewIndexMarkdown(report, scenariosDoc, throughputDoc, inputDigests) {
  const lines = [
    "# Phase 1 Step 5 — 13-Scenario Pilot Harness Review Index",
    "",
    "> **Governance posture:** `clinicalApproval: NOT_GRANTED` · `terminologyApproval: NOT_GRANTED` · `regulatoryApproval: NOT_GRANTED` · `automatedMedicalApprovals: 0` · `runtimeEligible: false`",
    "",
    "This deterministic offline packet exercises the 13 representative pilot scenarios required by **SCF-Lighthouse-Master-Plan Phase 1 Step 5** across Step 3 (master condition queue), Step 4A (38 CFR Part 4 inventory `2026-12-11`), Step 4 (MONDO + FY 2027 ICD-10-CM crosswalk), Step 4.3 (adjudication tiers), and the authored knowledge base — with zero writes to `data/conditions/` or `data/knowledge-base/`.",
    "",
    "## Pinned Input Digests",
    "",
    "| Input Artifact | SHA-256 (first 16 hex) |",
    "| --- | --- |",
    `| \`docs/master-condition-queue.json\` | \`${inputDigests.masterConditionQueue.slice(0, 16)}\` |`,
    `| \`data/terminology/crosswalk/manifest.json\` | \`${inputDigests.crosswalkManifest.slice(0, 16)}\` |`,
    `| \`data/terminology/crosswalk/crosswalk-registry.json\` | \`${inputDigests.crosswalkRegistry.slice(0, 16)}\` |`,
    `| \`data/terminology/adjudication-packets/packet-manifest.json\` | \`${inputDigests.adjudicationManifest.slice(0, 16)}\` |`,
    `| \`data/regulatory/ecfr-part4-inventory/manifest.json\` | \`${inputDigests.part4Manifest.slice(0, 16)}\` |`,
    `| \`data/regulatory/ecfr-part4-inventory/diagnostic-codes.json\` | \`${inputDigests.part4DiagnosticCodes.slice(0, 16)}\` |`,
    `| \`data/regulatory/ecfr-part4-inventory/section-and-rule-inventory.json\` | \`${inputDigests.part4Sections.slice(0, 16)}\` |`,
    "",
    "## 13-Scenario Matrix",
    "",
    "| # | Scenario ID | Category | Focus `scf_id` | Adjudication Tier | Part 4 DCs / Sections | Expected Behavior | Status |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ];

  for (const res of report.scenarios) {
    const scenarioDef = scenariosDoc.scenarios.find((s) => s.scenarioId === res.scenarioId);
    const dcs = res.part4Check.diagnosticCodes.map((d) => `${d.code}(${d.status})`).join(", ") || "—";
    const secs = res.part4Check.sections.map((s) => s.citation).join(", ") || "—";
    lines.push(
      `| ${res.order} | \`${res.scenarioId}\` | \`${res.category}\` | \`${res.focusScfId}\` | \`${res.terminologyCheck.priorityTier}\` | ${dcs} / ${secs} | \`${scenarioDef.expectedEngineBehavior}\` | \`${res.reviewStatus}\` |`,
    );
  }

  lines.push(
    "",
    "## Summary Reconciliation Counters",
    "",
    `- **Scenarios evaluated:** ${report.summary.scenarioCount} / ${PILOT_EXPECTED.scenarioCount}`,
    `- **Master queue identities pinned:** ${report.summary.masterQueueIdentityCount}`,
    `- **Quarantined P0 holds:** ${report.summary.quarantinedScenarioCount}`,
    `- **Congenital Q-code traps flagged:** ${report.summary.congenitalQTrapCount}`,
    `- **Conflicting Part 4 diagnostic codes surfaced:** ${report.summary.conflictingPart4DcCount} (\`6260\`)`,
    `- **SNOMED CT US candidates across pilot:** ${report.summary.snomedCandidateCount} (\`PENDING_LICENSED_SOURCE_INGESTION\`)`,
    `- **Automated medical approvals:** ${report.summary.automatedMedicalApprovals}`,
    `- **Runtime-eligible pilot records:** ${report.summary.runtimeEligibleCount}`,
    "",
    "## Reviewer Throughput Sizing Baseline (Steps 6–7)",
    "",
    `- **Completed pilot reviews:** ${throughputDoc.completedReviews} / ${throughputDoc.targetPilotScenarioCount}`,
    `- **Enrolled governed pilot reviewers:** ${throughputDoc.enrolledReviewers}`,
    `- **Step 6 draft cohort size:** ${throughputDoc.downstreamBatchSizing.step6DraftCohortCount} identities`,
    `- **Step 7 no-suggestion cohort size:** ${throughputDoc.downstreamBatchSizing.step7NoSuggestionCohortCount} identities`,
    `- **Sizing readiness:** \`${throughputDoc.downstreamBatchSizing.sizingStatus}\` — throughput estimates remain unpopulated until qualified human reviewers complete the 13-scenario pilot and record observed minutes per scenario.`,
    "",
  );

  return `${lines.join("\n")}`;
}

export function buildStep5PilotHarness(inputs = defaultInputs()) {
  const queueFile = readJsonChecked(inputs.masterConditionQueuePath, "master-condition-queue");
  const cwManifestFile = readJsonChecked(inputs.crosswalkManifestPath, "crosswalk-manifest");
  const cwRegistryFile = readJsonChecked(inputs.crosswalkRegistryPath, "crosswalk-registry");
  const adjManifestFile = readJsonChecked(inputs.adjudicationManifestPath, "adjudication-manifest");
  const p4ManifestFile = readJsonChecked(inputs.part4ManifestPath, "part4-manifest");
  const p4CodesFile = readJsonChecked(inputs.part4DiagnosticCodesPath, "part4-diagnostic-codes");
  const p4SectionsFile = readJsonChecked(inputs.part4SectionsPath, "part4-sections");

  const queueRows = extractQueueRows(queueFile.data);
  if (queueRows.length !== PILOT_EXPECTED.masterQueueCount) {
    throw new Error(
      `Expected ${PILOT_EXPECTED.masterQueueCount} master condition queue rows, found ${queueRows.length}.`,
    );
  }
  const queueById = new Map();
  for (const row of queueRows) {
    if (queueById.has(row.scf_id)) {
      throw new Error(`Duplicate scf_id in master condition queue: ${row.scf_id}`);
    }
    queueById.set(row.scf_id, row);
  }

  const expectedCwRegSha = resolveCrosswalkRegistryDigestPin(cwManifestFile.data);
  if (expectedCwRegSha && expectedCwRegSha !== cwRegistryFile.sha256) {
    throw new Error(
      `Crosswalk registry SHA-256 mismatch: manifest pins ${expectedCwRegSha}, disk has ${cwRegistryFile.sha256}.`,
    );
  }

  const adjInputDigests = adjManifestFile.data.inputDigests ?? {};
  if (
    adjInputDigests.crosswalkManifest &&
    adjInputDigests.crosswalkManifest !== cwManifestFile.sha256
  ) {
    throw new Error("Adjudication manifest crosswalkManifest digest does not match disk.");
  }
  if (
    adjInputDigests.crosswalkRegistry &&
    adjInputDigests.crosswalkRegistry !== cwRegistryFile.sha256
  ) {
    throw new Error("Adjudication manifest crosswalkRegistry digest does not match disk.");
  }
  if (
    adjInputDigests.masterConditionQueue &&
    adjInputDigests.masterConditionQueue !== queueFile.sha256
  ) {
    throw new Error("Adjudication manifest masterConditionQueue digest does not match disk.");
  }

  const crosswalkRecords = extractCrosswalkRecords(cwRegistryFile.data);
  if (crosswalkRecords.length !== PILOT_EXPECTED.masterQueueCount) {
    throw new Error(
      `Expected ${PILOT_EXPECTED.masterQueueCount} crosswalk records, found ${crosswalkRecords.length}.`,
    );
  }
  const crosswalkById = new Map();
  for (const rec of crosswalkRecords) {
    crosswalkById.set(rec.scf_id, rec);
  }

  const adjPackets = adjManifestFile.data.packets;
  if (!Array.isArray(adjPackets) || adjPackets.length !== PILOT_EXPECTED.adjudicationPacketCount) {
    throw new Error(
      `Expected ${PILOT_EXPECTED.adjudicationPacketCount} adjudication packets in manifest, found ${adjPackets?.length ?? 0}.`,
    );
  }

  const adjItemById = new Map();
  for (const entry of adjPackets) {
    const relPath = resolvePacketEntryPath(entry);
    const fullPath = existsSync(join(inputs.adjudicationDir, relPath))
      ? join(inputs.adjudicationDir, relPath)
      : join(inputs.root, relPath);
    const pktFile = readJsonChecked(fullPath, `adjudication-packet:${entry.packetId}`);
    const expectedSha = resolvePacketEntrySha(entry);
    if (pktFile.sha256 !== expectedSha) {
      throw new Error(
        `Adjudication packet ${entry.packetId} SHA-256 mismatch: manifest=${expectedSha}, disk=${pktFile.sha256}.`,
      );
    }
    for (const item of pktFile.data.items ?? []) {
      adjItemById.set(item.scf_id, {
        packetId: entry.packetId,
        item,
      });
    }
  }
  if (adjItemById.size !== PILOT_EXPECTED.masterQueueCount) {
    throw new Error(
      `Expected ${PILOT_EXPECTED.masterQueueCount} adjudication items across packets, found ${adjItemById.size}.`,
    );
  }

  if (p4CodesFile.data.editionDate !== PINNED_PART4_EDITION_DATE) {
    throw new Error(
      `Expected Part 4 diagnostic-codes editionDate ${PINNED_PART4_EDITION_DATE}, found ${p4CodesFile.data.editionDate}.`,
    );
  }
  if (p4SectionsFile.data.editionDate !== PINNED_PART4_EDITION_DATE) {
    throw new Error(
      `Expected Part 4 section-and-rule-inventory editionDate ${PINNED_PART4_EDITION_DATE}, found ${p4SectionsFile.data.editionDate}.`,
    );
  }

  const part4CodeByCode = new Map();
  for (const rec of p4CodesFile.data.codes ?? []) {
    part4CodeByCode.set(rec.code, rec);
  }
  const part4SectionById = new Map();
  for (const sec of p4SectionsFile.data.sections ?? []) {
    part4SectionById.set(String(sec.sectionId), sec);
  }

  const inputDigests = {
    masterConditionQueue: queueFile.sha256,
    crosswalkManifest: cwManifestFile.sha256,
    crosswalkRegistry: cwRegistryFile.sha256,
    adjudicationManifest: adjManifestFile.sha256,
    part4Manifest: p4ManifestFile.sha256,
    part4DiagnosticCodes: p4CodesFile.sha256,
    part4Sections: p4SectionsFile.sha256,
  };

  const scenarioRecords = [];
  const evaluationResults = [];
  let quarantinedScenarioCount = 0;
  let congenitalQTrapCount = 0;
  let conflictingPart4DcCount = 0;
  let snomedCandidateCount = 0;

  for (const bp of SCENARIO_BLUEPRINTS) {
    const allIds = [...new Set([...bp.primaryScfIds, ...bp.targetScfIds, bp.focusScfId])];
    for (const scfId of allIds) {
      if (!queueById.has(scfId)) {
        throw new Error(`Scenario ${bp.scenarioId} references unknown scf_id in master queue: ${scfId}`);
      }
      if (!crosswalkById.has(scfId)) {
        throw new Error(`Scenario ${bp.scenarioId} references unknown scf_id in crosswalk: ${scfId}`);
      }
      if (!adjItemById.has(scfId)) {
        throw new Error(`Scenario ${bp.scenarioId} references unknown scf_id in adjudication packets: ${scfId}`);
      }
    }

    const focusQueue = queueById.get(bp.focusScfId);
    const focusAdjEntry = adjItemById.get(bp.focusScfId);
    const focusAdj = focusAdjEntry.item;

    if (
      bp.expectedAdjudicationCheck.expectedTier !== null &&
      focusAdj.priorityTier !== bp.expectedAdjudicationCheck.expectedTier
    ) {
      throw new Error(
        `Scenario ${bp.scenarioId} expected tier ${bp.expectedAdjudicationCheck.expectedTier} for ${bp.focusScfId}, found ${focusAdj.priorityTier}.`,
      );
    }

    const focusFlags = Array.isArray(focusAdj.riskFlags) ? [...focusAdj.riskFlags].sort() : [];
    for (const reqFlag of bp.expectedAdjudicationCheck.requiredRiskFlags) {
      if (!focusFlags.includes(reqFlag)) {
        throw new Error(
          `Scenario ${bp.scenarioId} missing required riskFlag ${reqFlag} on ${bp.focusScfId}.`,
        );
      }
    }

    const snomedBlock = focusAdj.snomedCtUs ?? {};
    const focusSnomedCount = Number(snomedBlock.candidateCount ?? 0);
    if (
      (snomedBlock.sourceStatus ?? snomedBlock.status) !== "PENDING_LICENSED_SOURCE_INGESTION" ||
      snomedBlock.redistributionPolicy !== "RESTRICTED_NO_GIT_REDISTRIBUTION" ||
      focusSnomedCount !== 0 ||
      (Array.isArray(snomedBlock.candidates) && snomedBlock.candidates.length !== 0)
    ) {
      throw new Error(`Scenario ${bp.scenarioId} violated SNOMED CT US isolation on ${bp.focusScfId}.`);
    }
    snomedCandidateCount += focusSnomedCount;

    if (focusAdj.priorityTier === "P0-quarantine-hold") {
      quarantinedScenarioCount += 1;
      const actions = Array.isArray(focusAdj.allowedActions) ? focusAdj.allowedActions : [];
      if (actions.length !== 1 || actions[0] !== "HOLD_QUARANTINED_POINTER") {
        throw new Error(`Scenario ${bp.scenarioId} P0 item ${bp.focusScfId} has non-hold actions.`);
      }
    }
    if (focusFlags.includes("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL")) {
      congenitalQTrapCount += 1;
    }

    let kbCheck = null;
    if (bp.expectedKbState !== null) {
      const kbPath = join(inputs.kbDir, `${bp.expectedKbState.primaryId}.json`);
      const kbFile = readJsonChecked(kbPath, `kb:${bp.expectedKbState.primaryId}`);
      const isDraft = Boolean(kbFile.data.draft);
      if (bp.expectedKbState.expectDraft !== null && isDraft !== bp.expectedKbState.expectDraft) {
        throw new Error(
          `Scenario ${bp.scenarioId} expected kb draft=${bp.expectedKbState.expectDraft} for ${bp.expectedKbState.primaryId}, found ${isDraft}.`,
        );
      }
      const suggestions = Array.isArray(kbFile.data.suggestions) ? kbFile.data.suggestions : [];
      const edge = suggestions.find((s) => s.conditionId === bp.expectedKbState.targetId) ?? null;
      if (bp.expectedKbState.expectEdgePresent && !edge) {
        throw new Error(
          `Scenario ${bp.scenarioId} expected KB edge ${bp.expectedKbState.primaryId} -> ${bp.expectedKbState.targetId}, not found.`,
        );
      }
      if (!bp.expectedKbState.expectEdgePresent && edge) {
        throw new Error(
          `Scenario ${bp.scenarioId} expected NO KB edge ${bp.expectedKbState.primaryId} -> ${bp.expectedKbState.targetId}, but found one.`,
        );
      }
      const observedNexus = edge?.nexusClaim?.nexusClassification ?? null;
      const observedConsensus = edge?.evidentiaryProfile?.etiologicalConsensus ?? null;
      if (
        bp.expectedKbState.expectedNexusClassification !== null &&
        observedNexus !== bp.expectedKbState.expectedNexusClassification
      ) {
        throw new Error(
          `Scenario ${bp.scenarioId} expected nexus ${bp.expectedKbState.expectedNexusClassification}, found ${observedNexus}.`,
        );
      }
      if (
        bp.expectedKbState.expectedConsensus !== null &&
        observedConsensus !== bp.expectedKbState.expectedConsensus
      ) {
        throw new Error(
          `Scenario ${bp.scenarioId} expected consensus ${bp.expectedKbState.expectedConsensus}, found ${observedConsensus}.`,
        );
      }

      kbCheck = {
        primaryId: bp.expectedKbState.primaryId,
        targetId: bp.expectedKbState.targetId,
        primaryFileSha256: kbFile.sha256,
        primaryDraft: isDraft,
        edgePresent: Boolean(edge),
        runtimeEligibleInPublishedEngine: Boolean(edge) && !isDraft,
        nexusClassification: observedNexus,
        etiologicalConsensus: observedConsensus,
        sourceReferenceCount: Array.isArray(edge?.sourceReferences) ? edge.sourceReferences.length : 0,
        evidenceGapCount: Array.isArray(edge?.evidenceGaps) ? edge.evidenceGaps.length : 0,
      };
    }

    const part4CodesResolved = [];
    for (const code of bp.part4DiagnosticCodes) {
      const rec = part4CodeByCode.get(code);
      if (!rec) {
        throw new Error(`Scenario ${bp.scenarioId} references unknown Part 4 DC: ${code}`);
      }
      if (rec.status === "conflicting") {
        conflictingPart4DcCount += 1;
      }
      part4CodesResolved.push({
        code: rec.code,
        sectionCitation: rec.sectionCitation,
        title: rec.title,
        status: rec.status,
        analogousEligible: Boolean(rec.analogousEligible),
        sourceEditionDate: rec.sourceEditionDate,
        sourceChecksum: rec.sourceChecksum,
        regulatoryApproval: rec.regulatoryApproval,
      });
    }

    const part4SectionsResolved = [];
    for (const secId of bp.part4Sections) {
      const sec = part4SectionById.get(secId);
      if (!sec) {
        throw new Error(`Scenario ${bp.scenarioId} references unknown Part 4 section: ${secId}`);
      }
      part4SectionsResolved.push({
        sectionId: sec.sectionId,
        citation: sec.citation,
        heading: sec.heading,
        status: sec.status,
        contentSha256: sec.contentSha256,
        regulatoryApproval: sec.regulatoryApproval,
      });
    }

    const governanceBlock = {
      clinicalApproval: "NOT_GRANTED",
      terminologyApproval: "NOT_GRANTED",
      regulatoryApproval: "NOT_GRANTED",
      automatedMedicalApprovals: 0,
      runtimeEligible: false,
      reviewStatus: "PILOT_HUMAN_REVIEW_REQUIRED",
      reviewerDecision: null,
    };

    scenarioRecords.push({
      scenarioId: bp.scenarioId,
      order: bp.order,
      category: bp.category,
      title: bp.title,
      primaryScfIds: [...bp.primaryScfIds],
      targetScfIds: [...bp.targetScfIds],
      focusScfId: bp.focusScfId,
      syntheticIntake: bp.syntheticIntake,
      part4DiagnosticCodes: [...bp.part4DiagnosticCodes],
      part4Sections: [...bp.part4Sections],
      missingFactCategories: [...bp.missingFactCategories],
      expectedEngineBehavior: bp.expectedEngineBehavior,
      requiredReviewTracks: [...bp.requiredReviewTracks],
      reviewerPrompt: bp.reviewerPrompt,
      ...governanceBlock,
    });

    evaluationResults.push({
      scenarioId: bp.scenarioId,
      order: bp.order,
      category: bp.category,
      focusScfId: bp.focusScfId,
      focusPreferredName: focusQueue.preferred_name,
      focusRelationshipCohort: focusQueue.relationship_cohort,
      focusPublicationStatus: focusQueue.publication_status,
      terminologyCheck: {
        packetId: focusAdjEntry.packetId,
        priorityTier: focusAdj.priorityTier,
        allowedActions: [...(focusAdj.allowedActions ?? [])],
        riskFlags: focusFlags,
        mondoCandidateCount: Number(focusAdj.mondo?.candidateCount ?? 0),
        icd10cmCandidateCount: Number(focusAdj.icd10cm?.candidateCount ?? 0),
        icd10cmCandidateCodes: (focusAdj.icd10cm?.candidates ?? []).map((c) => c.code),
        snomedCtUs: {
          status: snomedBlock.sourceStatus ?? snomedBlock.status,
          redistributionPolicy: snomedBlock.redistributionPolicy,
          candidateCount: focusSnomedCount,
        },
        quarantinePointerFor: focusAdj.quarantinePointerFor ?? focusAdj.quarantine_pointer_for ?? null,
      },
      kbCheck,
      part4Check: {
        editionDate: PINNED_PART4_EDITION_DATE,
        diagnosticCodes: part4CodesResolved,
        sections: part4SectionsResolved,
      },
      missingFactCategories: [...bp.missingFactCategories],
      expectedEngineBehavior: bp.expectedEngineBehavior,
      deterministicCheckPassed: true,
      ...governanceBlock,
    });
  }

  if (scenarioRecords.length !== PILOT_EXPECTED.scenarioCount) {
    throw new Error(`Expected ${PILOT_EXPECTED.scenarioCount} scenarios, built ${scenarioRecords.length}.`);
  }
  if (quarantinedScenarioCount !== PILOT_EXPECTED.quarantinedScenarioCount) {
    throw new Error(`Expected ${PILOT_EXPECTED.quarantinedScenarioCount} P0 quarantine scenario, found ${quarantinedScenarioCount}.`);
  }
  if (congenitalQTrapCount !== PILOT_EXPECTED.congenitalQTrapCount) {
    throw new Error(`Expected ${PILOT_EXPECTED.congenitalQTrapCount} congenital Q-code trap, found ${congenitalQTrapCount}.`);
  }
  if (conflictingPart4DcCount !== PILOT_EXPECTED.conflictingPart4DcCount) {
    throw new Error(`Expected ${PILOT_EXPECTED.conflictingPart4DcCount} conflicting Part 4 DC, found ${conflictingPart4DcCount}.`);
  }

  const draftQueueCount = queueRows.filter((r) => r.relationship_cohort === "draft").length;
  const noSuggestionQueueCount = queueRows.filter((r) => r.relationship_cohort === "no_suggestion").length;
  const publishedQueueCount = queueRows.filter((r) => r.relationship_cohort === "published").length;

  const scenariosDoc = {
    formatVersion: PILOT_FORMAT_VERSION,
    artifact: "phase1-step5-13-scenario-definitions",
    plan: PILOT_PLAN_STEP,
    generator: PILOT_GENERATOR,
    syntheticFixturesOnly: true,
    scenarioCount: scenarioRecords.length,
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    reviewStatus: "PILOT_HUMAN_REVIEW_REQUIRED",
    scenarios: scenarioRecords,
  };

  const reportDoc = {
    formatVersion: PILOT_FORMAT_VERSION,
    artifact: "phase1-step5-13-scenario-evaluation-report",
    plan: PILOT_PLAN_STEP,
    generator: PILOT_GENERATOR,
    part4EditionDate: PINNED_PART4_EDITION_DATE,
    inputDigests,
    summary: {
      scenarioCount: evaluationResults.length,
      masterQueueIdentityCount: queueRows.length,
      publishedQueueCount,
      draftQueueCount,
      noSuggestionQueueCount,
      quarantinedScenarioCount,
      congenitalQTrapCount,
      conflictingPart4DcCount,
      snomedCandidateCount,
      allDeterministicChecksPassed: evaluationResults.every((r) => r.deterministicCheckPassed),
      automatedMedicalApprovals: 0,
      runtimeEligibleCount: 0,
    },
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    reviewStatus: "PILOT_HUMAN_REVIEW_REQUIRED",
    scenarios: evaluationResults,
  };

  const throughputDoc = {
    formatVersion: PILOT_FORMAT_VERSION,
    artifact: "phase1-step5-reviewer-throughput-ledger",
    plan: PILOT_PLAN_STEP,
    generator: PILOT_GENERATOR,
    targetPilotScenarioCount: PILOT_EXPECTED.scenarioCount,
    completedReviews: 0,
    enrolledReviewers: 0,
    observedMeanMinutesPerScenario: null,
    downstreamBatchSizing: {
      step6DraftCohortCount: draftQueueCount,
      step7NoSuggestionCohortCount: noSuggestionQueueCount,
      step8PublishedReverificationCount: publishedQueueCount,
      recommendedInitialDraftBatchRange: [10, 20],
      recommendedInitialNewResearchBatchRange: [5, 10],
      sizingStatus: "PENDING_PILOT_HUMAN_EXECUTION",
    },
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    reviewStatus: "PILOT_HUMAN_REVIEW_REQUIRED",
    entries: [],
  };

  const reviewIndexMd = buildReviewIndexMarkdown(reportDoc, scenariosDoc, throughputDoc, inputDigests);

  const scenariosText = canonicalJson(scenariosDoc);
  const reportText = canonicalJson(reportDoc);
  const throughputText = canonicalJson(throughputDoc);

  const outputDigests = {
    "scenarios.json": sha256Hex(scenariosText),
    "pilot-evaluation-report.json": sha256Hex(reportText),
    "reviewer-throughput-ledger.json": sha256Hex(throughputText),
    "REVIEW-INDEX.md": sha256Hex(reviewIndexMd),
  };

  const manifestDoc = {
    formatVersion: PILOT_FORMAT_VERSION,
    artifact: "phase1-step5-13-scenario-pilot-manifest",
    plan: PILOT_PLAN_STEP,
    generator: PILOT_GENERATOR,
    reproducibility: {
      offlineOnly: true,
      wallClockReads: 0,
      networkCalls: 0,
      protectedCorpusWrites: 0,
    },
    inputDigests,
    outputDigests,
    counts: {
      scenarioCount: PILOT_EXPECTED.scenarioCount,
      masterQueueIdentityCount: PILOT_EXPECTED.masterQueueCount,
      quarantinedScenarioCount,
      congenitalQTrapCount,
      conflictingPart4DcCount,
      snomedCandidateCount,
      completedReviews: 0,
      enrolledReviewers: 0,
      automatedMedicalApprovals: 0,
      runtimeEligibleCount: 0,
    },
    reconciliationChecks: {
      exactScenarioCount13: scenarioRecords.length === PILOT_EXPECTED.scenarioCount,
      allCategoriesCovered: new Set(scenarioRecords.map((s) => s.category)).size === PILOT_EXPECTED.scenarioCount,
      allMasterQueueIdsGrounded: true,
      allPart4CodesAndSectionsGrounded: true,
      quarantineIsolationIntact: quarantinedScenarioCount === PILOT_EXPECTED.quarantinedScenarioCount,
      snomedIsolationIntact: snomedCandidateCount === PILOT_EXPECTED.snomedCandidateCount,
      zeroAutomatedApprovals: true,
    },
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    reviewStatus: "PILOT_HUMAN_REVIEW_REQUIRED",
  };

  const manifestText = canonicalJson(manifestDoc);

  const files = new Map([
    ["scenarios.json", scenariosText],
    ["pilot-evaluation-report.json", reportText],
    ["reviewer-throughput-ledger.json", throughputText],
    ["REVIEW-INDEX.md", reviewIndexMd],
    ["manifest.json", manifestText],
  ]);

  return {
    files,
    scenariosDoc,
    reportDoc,
    throughputDoc,
    manifestDoc,
  };
}

function listAllFilesRecursive(dir, baseDir = dir) {
  if (!existsSync(dir)) return [];
  const found = [];
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      found.push(...listAllFilesRecursive(full, baseDir));
    } else {
      found.push(relative(baseDir, full).replace(/\\/g, "/"));
    }
  }
  return found.sort();
}

export function checkPilotArtifactsOnDisk(outDir, built) {
  const errors = [];
  const expectedSet = new Set(PILOT_OUTPUT_FILES);
  const actualFiles = listAllFilesRecursive(outDir);

  for (const actual of actualFiles) {
    if (!expectedSet.has(actual)) {
      errors.push(`Undeclared file in output directory: ${actual}`);
    }
  }

  for (const rel of PILOT_OUTPUT_FILES) {
    const full = join(outDir, rel);
    if (!existsSync(full)) {
      errors.push(`Missing declared artifact: ${rel}`);
      continue;
    }
    const diskText = readFileSync(full, "utf8");
    const expectedText = built.files.get(rel);
    if (diskText !== expectedText) {
      errors.push(`Byte mismatch on ${rel} (disk sha256=${sha256Hex(diskText)}, expected=${sha256Hex(expectedText)})`);
    }
  }

  return errors;
}

export function writePilotArtifacts(outDir, built) {
  mkdirSync(outDir, { recursive: true });
  for (const rel of PILOT_OUTPUT_FILES) {
    const full = join(outDir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, built.files.get(rel), "utf8");
  }
}

function parseArgs(argv) {
  let check = false;
  let outDir = join(REPO_ROOT, PILOT_OUTPUT_DIR_REL);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check") {
      check = true;
    } else if (arg === "--out") {
      const next = argv[i + 1];
      if (!next) throw new Error("--out requires a directory argument.");
      outDir = resolve(next);
      i += 1;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return { check, outDir };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { check, outDir } = parseArgs(process.argv.slice(2));
  const built = buildStep5PilotHarness();
  if (check) {
    const errors = checkPilotArtifactsOnDisk(outDir, built);
    if (errors.length > 0) {
      for (const err of errors) console.error(`[step5-pilot --check] ${err}`);
      process.exit(1);
    }
    console.log(
      JSON.stringify({
        status: "STEP5_PILOT_EXACT_BYTE_PARITY",
        scenarios: built.manifestDoc.counts.scenarioCount,
        automatedMedicalApprovals: built.manifestDoc.automatedMedicalApprovals,
        runtimeEligible: built.manifestDoc.runtimeEligible,
        outDir: relative(REPO_ROOT, outDir) || outDir,
      }),
    );
  } else {
    writePilotArtifacts(outDir, built);
    console.log(
      JSON.stringify({
        status: "STEP5_PILOT_ARTIFACTS_WRITTEN",
        scenarios: built.manifestDoc.counts.scenarioCount,
        filesWritten: PILOT_OUTPUT_FILES.length,
        automatedMedicalApprovals: built.manifestDoc.automatedMedicalApprovals,
        runtimeEligible: built.manifestDoc.runtimeEligible,
        outDir: relative(REPO_ROOT, outDir) || outDir,
      }),
    );
  }
}
