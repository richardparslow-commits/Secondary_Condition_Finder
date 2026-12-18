import { z } from "zod";

import {
  icd10cmAuditStatusSchema,
  icd10cmCandidateSchema,
  ICD10CM_CODE_PATTERN,
  MONDO_CURIE_PATTERN,
  mondoAuditStatusSchema,
  mondoCandidateSchema,
  snomedSctidSchema,
  snomedSourceStatusSchema,
  terminologyReviewStatusSchema,
} from "./schemas";

/**
 * Phase 1 Step 4.3 — strict schemas for the offline terminology-adjudication
 * packets under `data/terminology/adjudication-packets/`.
 *
 * The Step 4 crosswalk states what is unreviewed. Step 4.3 states what a human is
 * being asked to decide, and in what words. These schemas are the contract for both
 * halves:
 *
 *  - every object is `.strict()`, so a packet that grows a field the builder never
 *    declared is rejected rather than silently accepted — an undeclared field is how
 *    an unreviewed clinical claim enters a governance artifact;
 *  - `reviewerDecisionSchema` is the intake contract a real reviewer's decision must
 *    fit. It validates the shape only; the validator
 *    (`src/lib/terminology/adjudication-validator.ts`) then requires the named
 *    reviewer to exist in `GOVERNED_TERMINOLOGY_REVIEWERS`, which is empty, so a
 *    self-asserted decision never becomes an approval;
 *  - `selectedCodes` is validated against the same MONDO CURIE and ICD-10-CM code
 *    regexes as the crosswalk (`src/lib/terminology/schemas.ts`), so a decision
 *    cannot smuggle a code that no pinned release produced;
 *  - a quarantined pointer has exactly one permissible action — `HOLD_QUARANTINED_POINTER`;
 *  - SNOMED CT US Edition is structurally empty in every item: pending licensed
 *    ingestion, `RESTRICTED_NO_GIT_REDISTRIBUTION`, zero candidates.
 *
 * The approval fields are deliberately enums rather than literals here: the shape
 * accepts a `GRANTED` value so that Layer 4 of the validator is the gate that
 * refuses it, with its own reason code, instead of a schema error hiding the intent.
 */

export const ADJUDICATION_FORMAT_VERSION = 1;

export const ADJUDICATION_TIERS = [
  "P0-quarantine-hold",
  "P1-dual-ambiguous",
  "P2-icd10cm-ambiguous",
  "P3-mondo-ambiguous",
  "P4-unique-candidate-review",
  "P5-no-exact-match-de-novo",
] as const;

export const ADJUDICATION_RISK_FLAGS = [
  "QUARANTINED_POINTER_DO_NOT_APPROVE",
  "ICD10CM_AMBIGUOUS_MULTI_CANDIDATE",
  "MONDO_AMBIGUOUS_MULTI_CANDIDATE",
  "ICD10CM_HEADER_ONLY",
  "ICD10CM_HEADER_AND_BILLABLE_MIX",
  "ICD10CM_ALIAS_ONLY_MATCH",
  "ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL",
  "CROSS_SYSTEM_MATCH_ASYMMETRY",
  "PUBLISHED_CONDITION_PRIORITY",
  "SNOMED_CT_PENDING_UMLS_INGESTION",
] as const;

export const ADJUDICATION_ACTIONS = [
  "HOLD_QUARANTINED_POINTER",
  "ACCEPT_CANDIDATE",
  "ACCEPT_SUBSET",
  "ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE",
  "REJECT_ALL_CANDIDATES_NO_EQUIVALENT",
  "DEFER_TO_CLINICAL_SPECIALIST",
] as const;

export const adjudicationTierSchema = z.enum(ADJUDICATION_TIERS);
export const adjudicationRiskFlagSchema = z.enum(ADJUDICATION_RISK_FLAGS);
export const adjudicationActionSchema = z.enum(ADJUDICATION_ACTIONS);
/** Reviewer workload bound: no packet may carry more items than this. */
export const PACKET_RECORD_CAP = 50;
/** Which authority a decision is recorded against. `NONE` is hold-only. */
export const adjudicationSystemSchema = z.enum(["MONDO", "ICD10CM", "NONE"]);

const hex64 = z.string().regex(/^[0-9a-f]{64}$/, "Must be a lowercase SHA-256 digest.");
const text = z.string().trim().min(1);
const identitySchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "A catalog identity must be lowercase, digits and hyphens.");
const nonNegativeInt = z.number().int().nonnegative();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Must be an ISO calendar date (YYYY-MM-DD).");

export const adjudicationPlanSchema = z
  .object({
    document: text,
    phase: z.literal(1),
    step: z.literal("4.3"),
  })
  .strict();

export const adjudicationReproducibilitySchema = z
  .object({
    networkAccess: z.literal("NONE"),
    clockRead: z.literal(false),
    environmentRead: z.literal(false),
    thirdPartyImports: z.literal(0),
    serialization: text,
    ordering: text,
    note: text,
  })
  .strict();

export const adjudicationInputDigestsSchema = z
  .object({
    crosswalkManifest: hex64,
    crosswalkRegistry: hex64,
    crosswalkSourceProvenance: hex64,
    masterConditionQueue: hex64,
  })
  .strict();

/* ─── reviewerDecisionSchema: the future human intake contract ───────────── */

/**
 * What a recorded reviewer decision must look like. It is validated for shape here;
 * authority is a separate question the validator answers, because naming yourself a
 * reviewer is not the same as being governed as one.
 */
export const reviewerDecisionSchema = z
  .object({
    action: adjudicationActionSchema,
    system: adjudicationSystemSchema,
    selectedCodes: z.array(z.string()),
    pinnedSourceRelease: text,
    reviewerId: text,
    reviewedAt: isoDate,
    rationale: z.string().trim().min(20),
  })
  .strict()
  .superRefine((decision, ctx) => {
    const codes = decision.selectedCodes;
    if (codes.length !== new Set(codes).size) {
      ctx.addIssue({ code: "custom", path: ["selectedCodes"], message: "A reviewer decision names the same code more than once." });
    }
    if (decision.system === "NONE") {
      if (codes.length > 0) {
        ctx.addIssue({ code: "custom", path: ["selectedCodes"], message: `A ${decision.action} decision against system NONE cannot select codes.` });
      }
    } else {
      const pattern = decision.system === "MONDO" ? MONDO_CURIE_PATTERN : ICD10CM_CODE_PATTERN;
      const shape = decision.system === "MONDO" ? "MONDO:<seven digits>" : "an official ICD-10-CM code";
      codes.forEach((code, index) => {
        if (!pattern.test(code)) {
          ctx.addIssue({ code: "custom", path: ["selectedCodes", index], message: `A ${decision.system} decision may only select ${shape}, not "${code}".` });
        }
      });
    }
    if (decision.action === "ACCEPT_CANDIDATE" && codes.length !== 1) {
      ctx.addIssue({ code: "custom", path: ["selectedCodes"], message: `ACCEPT_CANDIDATE accepts exactly one candidate, not ${codes.length}.` });
    }
    if (decision.action === "ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE" && codes.length !== 1) {
      ctx.addIssue({ code: "custom", path: ["selectedCodes"], message: `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE names exactly one code, not ${codes.length}.` });
    }
    if (decision.action === "ACCEPT_SUBSET" && codes.length < 1) {
      ctx.addIssue({ code: "custom", path: ["selectedCodes"], message: "ACCEPT_SUBSET must name at least one selected candidate." });
    }
    if (decision.action === "REJECT_ALL_CANDIDATES_NO_EQUIVALENT" && codes.length > 0) {
      ctx.addIssue({ code: "custom", path: ["selectedCodes"], message: "REJECT_ALL_CANDIDATES_NO_EQUIVALENT selects no code." });
    }
    if (decision.action === "DEFER_TO_CLINICAL_SPECIALIST" && codes.length > 0) {
      ctx.addIssue({ code: "custom", path: ["selectedCodes"], message: "DEFER_TO_CLINICAL_SPECIALIST records no code selection." });
    }
    if (decision.action === "HOLD_QUARANTINED_POINTER") {
      if (decision.system !== "NONE" || codes.length > 0) {
        ctx.addIssue({ code: "custom", path: ["system"], message: "HOLD_QUARANTINED_POINTER holds the identity and selects no terminology." });
      }
    }
  });

/* ─── Per-system blocks, copied verbatim from the crosswalk ──────────────── */

export const adjudicationMondoBlockSchema = z
  .object({
    auditStatus: mondoAuditStatusSchema,
    candidateCount: nonNegativeInt,
    candidates: z.array(mondoCandidateSchema),
  })
  .strict()
  .superRefine((block, ctx) => {
    if (block.candidateCount !== block.candidates.length) {
      ctx.addIssue({ code: "custom", path: ["candidateCount"], message: `candidateCount ${block.candidateCount} does not match the ${block.candidates.length} candidate(s) present.` });
    }
    const count = block.candidates.length;
    if (block.auditStatus === "NO_EXACT_ONTOLOGY_MATCH" && count !== 0) {
      ctx.addIssue({ code: "custom", path: ["auditStatus"], message: `NO_EXACT_ONTOLOGY_MATCH cannot carry ${count} candidate(s).` });
    }
    if (block.auditStatus === "UNIQUE_LEXICAL_CANDIDATE_REVIEW" && count !== 1) {
      ctx.addIssue({ code: "custom", path: ["auditStatus"], message: `UNIQUE_LEXICAL_CANDIDATE_REVIEW requires exactly one candidate, not ${count}.` });
    }
    if (block.auditStatus === "AMBIGUOUS_LEXICAL_CANDIDATES" && count < 2) {
      ctx.addIssue({ code: "custom", path: ["auditStatus"], message: `AMBIGUOUS_LEXICAL_CANDIDATES requires at least two candidates, not ${count}.` });
    }
  });

export const adjudicationIcd10cmBlockSchema = z
  .object({
    auditStatus: icd10cmAuditStatusSchema,
    candidateCount: nonNegativeInt,
    candidates: z.array(icd10cmCandidateSchema),
  })
  .strict()
  .superRefine((block, ctx) => {
    if (block.candidateCount !== block.candidates.length) {
      ctx.addIssue({ code: "custom", path: ["candidateCount"], message: `candidateCount ${block.candidateCount} does not match the ${block.candidates.length} candidate(s) present.` });
    }
    const count = block.candidates.length;
    if (block.auditStatus === "NO_EXACT_ICD10CM_MATCH" && count !== 0) {
      ctx.addIssue({ code: "custom", path: ["auditStatus"], message: `NO_EXACT_ICD10CM_MATCH cannot carry ${count} candidate(s).` });
    }
    if (block.auditStatus === "UNIQUE_LEXICAL_CANDIDATE_REVIEW" && count !== 1) {
      ctx.addIssue({ code: "custom", path: ["auditStatus"], message: `UNIQUE_LEXICAL_CANDIDATE_REVIEW requires exactly one candidate, not ${count}.` });
    }
    if (block.auditStatus === "AMBIGUOUS_LEXICAL_CANDIDATES" && count < 2) {
      ctx.addIssue({ code: "custom", path: ["auditStatus"], message: `AMBIGUOUS_LEXICAL_CANDIDATES requires at least two candidates, not ${count}.` });
    }
    const codes = block.candidates.map((candidate) => candidate.code);
    if (JSON.stringify(codes) !== JSON.stringify([...codes].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)))) {
      ctx.addIssue({ code: "custom", path: ["candidates"], message: "ICD-10-CM candidates must be sorted by code in byte order." });
    }
  });

/**
 * SNOMED CT US Edition is stated as absent. `RESTRICTED_NO_GIT_REDISTRIBUTION` is a
 * literal, so the licensing constraint cannot be edited away by the next field.
 */
export const adjudicationSnomedBlockSchema = z
  .object({
    sourceStatus: snomedSourceStatusSchema,
    redistributionPolicy: z.literal("RESTRICTED_NO_GIT_REDISTRIBUTION"),
    candidateCount: nonNegativeInt,
    candidates: z.array(snomedSctidSchema),
  })
  .strict()
  .superRefine((block, ctx) => {
    if (block.candidateCount !== block.candidates.length) {
      ctx.addIssue({ code: "custom", path: ["candidateCount"], message: `candidateCount ${block.candidateCount} does not match the ${block.candidates.length} candidate(s) present.` });
    }
  });

/* ─── adjudicationItemSchema ─────────────────────────────────────────────── */

export const adjudicationItemSchema = z
  .object({
    scf_id: identitySchema,
    preferred_name: text,
    aliases: z.array(text),
    body_system: text,
    catalog_file: text,
    relationship_cohort: z.enum(["published", "draft", "no_suggestion"]),
    publication_status: text,
    va_diagnostic_codes: z.array(text),
    isQuarantinedPointer: z.boolean(),
    quarantinePointerFor: text.nullable(),
    priorityTier: adjudicationTierSchema,
    riskFlags: z.array(adjudicationRiskFlagSchema),
    allowedActions: z.array(adjudicationActionSchema).min(1),
    mondo: adjudicationMondoBlockSchema,
    icd10cm: adjudicationIcd10cmBlockSchema,
    snomedCtUs: adjudicationSnomedBlockSchema,
    terminologyApproval: z.enum(["NOT_GRANTED", "GRANTED"]),
    clinicalApproval: z.enum(["NOT_GRANTED", "GRANTED"]),
    runtimeEligible: z.boolean(),
    reviewStatus: terminologyReviewStatusSchema,
    reviewerDecision: reviewerDecisionSchema.nullable(),
  })
  .strict()
  .superRefine((item, ctx) => {
    if (item.riskFlags.length !== new Set(item.riskFlags).size) {
      ctx.addIssue({ code: "custom", path: ["riskFlags"], message: "An item states the same risk flag more than once." });
    }
    const sorted = [...item.riskFlags].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    if (JSON.stringify(item.riskFlags) !== JSON.stringify(sorted)) {
      ctx.addIssue({ code: "custom", path: ["riskFlags"], message: "Risk flags must be sorted byte-wise." });
    }
    if (item.allowedActions.length !== new Set(item.allowedActions).size) {
      ctx.addIssue({ code: "custom", path: ["allowedActions"], message: "An item offers the same action more than once." });
    }
    if (item.isQuarantinedPointer) {
      if (item.quarantinePointerFor === null) {
        ctx.addIssue({ code: "custom", path: ["quarantinePointerFor"], message: "A quarantined pointer must name the canonical identity it points at." });
      } else if (item.quarantinePointerFor === item.scf_id) {
        ctx.addIssue({ code: "custom", path: ["quarantinePointerFor"], message: "A quarantined pointer may not point at itself." });
      }
    } else if (item.quarantinePointerFor !== null) {
      ctx.addIssue({ code: "custom", path: ["quarantinePointerFor"], message: "Only a quarantined pointer may name quarantinePointerFor." });
    }
  });

/* ─── adjudicationPacketSchema ───────────────────────────────────────────── */

export const adjudicationPacketIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*-\d{2}$/, "A packet id is a lowercase tier prefix plus a two-digit index.");

export const adjudicationPacketSchema = z
  .object({
    formatVersion: z.literal(ADJUDICATION_FORMAT_VERSION),
    artifact: z.literal("terminology-adjudication-packet"),
    plan: adjudicationPlanSchema,
    generator: text,
    packetId: adjudicationPacketIdSchema,
    tier: adjudicationTierSchema,
    tierPacketIndex: z.number().int().positive(),
    tierPacketTotal: z.number().int().positive(),
    recordCount: nonNegativeInt,
    publishedCount: nonNegativeInt,
    inputDigests: adjudicationInputDigestsSchema,
    items: z.array(adjudicationItemSchema).min(1),
    terminologyApproval: z.enum(["NOT_GRANTED", "GRANTED"]),
    clinicalApproval: z.enum(["NOT_GRANTED", "GRANTED"]),
    reviewStatus: terminologyReviewStatusSchema,
    runtimeEligible: z.boolean(),
    recordedReviewerDecisions: nonNegativeInt,
  })
  .strict()
  .superRefine((packet, ctx) => {
    if (packet.items.length !== packet.recordCount) {
      ctx.addIssue({ code: "custom", path: ["recordCount"], message: `Packet ${packet.packetId} declares ${packet.recordCount} record(s) and carries ${packet.items.length}.` });
    }
    const publishedCount = packet.items.filter((item) => item.relationship_cohort === "published").length;
    if (publishedCount !== packet.publishedCount) {
      ctx.addIssue({ code: "custom", path: ["publishedCount"], message: `Packet ${packet.packetId} declares ${packet.publishedCount} published item(s) and carries ${publishedCount}.` });
    }
    if (packet.items.length > PACKET_RECORD_CAP) {
      ctx.addIssue({ code: "custom", path: ["items"], message: `Packet ${packet.packetId} carries ${packet.items.length} items, above the ${PACKET_RECORD_CAP}-item bound.` });
    }
    const ids = packet.items.map((item) => item.scf_id);
    if (ids.length !== new Set(ids).size) {
      ctx.addIssue({ code: "custom", path: ["items"], message: `Packet ${packet.packetId} carries a duplicate scf_id.` });
    }
    packet.items.forEach((item, index) => {
      if (item.priorityTier !== packet.tier) {
        ctx.addIssue({ code: "custom", path: ["items", index, "priorityTier"], message: `Item ${item.scf_id} is tier ${item.priorityTier} inside packet tier ${packet.tier}.` });
      }
    });
  });

/* ─── adjudicationPacketManifestSchema ───────────────────────────────────── */

export const adjudicationPacketEntrySchema = z
  .object({
    packetId: adjudicationPacketIdSchema,
    tier: adjudicationTierSchema,
    jsonPath: text,
    jsonSha256: hex64,
    worksheetPath: text.nullable(),
    worksheetSha256: hex64.nullable(),
    recordCount: nonNegativeInt,
    publishedCount: nonNegativeInt,
  })
  .strict()
  .superRefine((entry, ctx) => {
    if (!entry.jsonPath.endsWith(`${entry.packetId}.json`)) {
      ctx.addIssue({ code: "custom", path: ["jsonPath"], message: `jsonPath must name the packet ${entry.packetId}.json it declares.` });
    }
    if (entry.worksheetPath !== null && !entry.worksheetPath.endsWith(`${entry.packetId}.md`)) {
      ctx.addIssue({ code: "custom", path: ["worksheetPath"], message: `worksheetPath must name the worksheet ${entry.packetId}.md it declares.` });
    }
    if (entry.worksheetPath === null && entry.worksheetSha256 !== null) {
      ctx.addIssue({ code: "custom", path: ["worksheetSha256"], message: "A packet with no worksheet cannot declare a worksheet digest." });
    }
  });

export const adjudicationReconciliationCheckSchema = z
  .object({
    id: text,
    claim: text,
    expected: z.unknown(),
    actual: z.unknown(),
    pass: z.boolean(),
  })
  .strict();

export const adjudicationCountsSchema = z
  .object({
    totalIdentities: nonNegativeInt,
    tierCounts: z.record(adjudicationTierSchema, nonNegativeInt),
    totalIcd10cmAmbiguous: nonNegativeInt,
    totalMondoAmbiguous: nonNegativeInt,
    totalQuarantinedPointers: nonNegativeInt,
    packetCount: nonNegativeInt,
    worksheetCount: nonNegativeInt,
    maxPacketRecords: nonNegativeInt,
    riskFlagCounts: z.record(adjudicationRiskFlagSchema, nonNegativeInt),
    grantedApprovals: nonNegativeInt,
    recordedReviewerDecisions: nonNegativeInt,
    runtimeEligibleRecords: nonNegativeInt,
    snomedCtUsCandidateLinks: nonNegativeInt,
  })
  .strict();

export const adjudicationPacketManifestSchema = z
  .object({
    formatVersion: z.literal(ADJUDICATION_FORMAT_VERSION),
    artifact: z.literal("terminology-adjudication-packet-manifest"),
    plan: adjudicationPlanSchema,
    generator: text,
    reproducibility: adjudicationReproducibilitySchema,
    inputDigests: adjudicationInputDigestsSchema,
    packets: z.array(adjudicationPacketEntrySchema).min(1),
    reviewIndexPath: text,
    reviewIndexSha256: hex64,
    counts: adjudicationCountsSchema,
    reconciliationChecks: z.array(adjudicationReconciliationCheckSchema).min(1),
    terminologyApproval: z.enum(["NOT_GRANTED", "GRANTED"]),
    clinicalApproval: z.enum(["NOT_GRANTED", "GRANTED"]),
    automatedMedicalApprovals: nonNegativeInt,
    reviewStatus: terminologyReviewStatusSchema,
    runtimeEligible: z.boolean(),
  })
  .strict()
  .superRefine((manifest, ctx) => {
    const packetIds = manifest.packets.map((entry) => entry.packetId);
    if (packetIds.length !== new Set(packetIds).size) {
      ctx.addIssue({ code: "custom", path: ["packets"], message: "The manifest declares the same packet twice." });
    }
    for (const tier of ADJUDICATION_TIERS) {
      if (!(tier in manifest.counts.tierCounts)) {
        ctx.addIssue({ code: "custom", path: ["counts", "tierCounts", tier], message: `The manifest must record a count for tier ${tier}, even when it is 0.` });
      }
    }
    const tierTotal = ADJUDICATION_TIERS.reduce((total, tier) => total + (manifest.counts.tierCounts[tier] ?? 0), 0);
    if (tierTotal !== manifest.counts.totalIdentities) {
      ctx.addIssue({ code: "custom", path: ["counts", "tierCounts"], message: `Tier counts sum to ${tierTotal}, not the declared ${manifest.counts.totalIdentities} identities.` });
    }
    const packetTotal = manifest.packets.reduce((total, entry) => total + entry.recordCount, 0);
    if (packetTotal !== manifest.counts.totalIdentities) {
      ctx.addIssue({ code: "custom", path: ["packets"], message: `Declared packets carry ${packetTotal} records, not ${manifest.counts.totalIdentities}.` });
    }
    if (manifest.packets.length !== manifest.counts.packetCount) {
      ctx.addIssue({ code: "custom", path: ["counts", "packetCount"], message: `The manifest declares ${manifest.packets.length} packet(s) and counts ${manifest.counts.packetCount}.` });
    }
    const worksheetEntries = manifest.packets.filter((entry) => entry.worksheetPath !== null).length;
    if (worksheetEntries !== manifest.counts.worksheetCount) {
      ctx.addIssue({ code: "custom", path: ["counts", "worksheetCount"], message: `The manifest declares ${worksheetEntries} worksheet(s) and counts ${manifest.counts.worksheetCount}.` });
    }
    for (const flag of ADJUDICATION_RISK_FLAGS) {
      if (!(flag in manifest.counts.riskFlagCounts)) {
        ctx.addIssue({ code: "custom", path: ["counts", "riskFlagCounts", flag], message: `The manifest must record a count for risk flag ${flag}, even when it is 0.` });
      }
    }
    const checkIds = manifest.reconciliationChecks.map((entry) => entry.id);
    if (checkIds.length !== new Set(checkIds).size) {
      ctx.addIssue({ code: "custom", path: ["reconciliationChecks"], message: "Reconciliation check ids must be unique." });
    }
    const failing = manifest.reconciliationChecks.filter((entry) => entry.pass !== true);
    if (failing.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["reconciliationChecks"],
        message: `A published packet manifest may not contain a failing check: ${failing.map((entry) => entry.id).join(", ")}.`,
      });
    }
  });

/* ─── Exported types ─────────────────────────────────────────────────────── */

export type AdjudicationReviewerDecision = z.infer<typeof reviewerDecisionSchema>;
export type AdjudicationItem = z.infer<typeof adjudicationItemSchema>;
export type AdjudicationPacket = z.infer<typeof adjudicationPacketSchema>;
export type AdjudicationPacketEntry = z.infer<typeof adjudicationPacketEntrySchema>;
export type AdjudicationCounts = z.infer<typeof adjudicationCountsSchema>;
export type AdjudicationReconciliationCheck = z.infer<typeof adjudicationReconciliationCheckSchema>;
export type AdjudicationPacketManifest = z.infer<typeof adjudicationPacketManifestSchema>;
export type AdjudicationTier = (typeof ADJUDICATION_TIERS)[number];
export type AdjudicationRiskFlag = (typeof ADJUDICATION_RISK_FLAGS)[number];
export type AdjudicationAction = (typeof ADJUDICATION_ACTIONS)[number];

