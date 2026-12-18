import { z } from "zod";

/**
 * Phase 1 Step 4 — strict schemas for every committed clinical-terminology
 * crosswalk artifact under `data/terminology/crosswalk/`.
 *
 * Mirrors the Step 4A contract (`src/lib/regulatory/schemas.ts`): every object is
 * `.strict()`, so an artifact that grows a field the builder never declared is
 * rejected rather than silently accepted. An undeclared field is exactly how an
 * unreviewed clinical claim enters a governance artifact.
 *
 * The schemas encode promises, not only shapes:
 *  - a candidate id must satisfy the code format of the terminology it claims
 *    (MONDO CURIE, ICD-10-CM, SNOMED CT SCTID) — a malformed code never parses,
 *    let alone reaches a veteran's record;
 *  - every Step 4 record is unapproved and ineligible for runtime use; a granted
 *    approval must name a reviewer decision, a reviewer and a review date, and the
 *    validator then requires that reviewer to exist in the governed registry;
 *  - a MONDO audit status may not disagree with its own candidate count, and a
 *    candidate's mapping precision may not disagree with the audit status;
 *  - an authority whose source is PENDING carries no release pin, no digest, no
 *    committed files and no candidates;
 *  - SNOMED CT US Edition is UMLS affiliate content and must always carry
 *    `RESTRICTED_NO_GIT_REDISTRIBUTION`, so the licensing constraint cannot be
 *    edited away by whoever adds the next field.
 */

export const CROSSWALK_FORMAT_VERSION = 1;

export const MONDO_CURIE_PATTERN = /^MONDO:\d{7}$/;
/**
 * ICD-10-CM canonical (dotted) code format for the official FY 2027 table:
 *   - first character A-Z (includes the 5 U-chapter rows: U07, U07.0, U07.1,
 *     U09, U09.9 — provisional codes);
 *   - second character `[0-9A]` (includes the 28 FY 2027 `QA0*` rows whose
 *     second character is the letter A);
 *   - third character `[0-9AB]` (the `O9A` obstetric sub-chapter uses A/B here);
 *   - optional `.[0-9A-TV-Z]{1,4}` subcategory, capped at four characters.
 * The regex is a validation gate, never a generator. Verified to accept all
 * 98,403 official FY 2027 rows (dotted) and to reject "INVALID", "123",
 * "E11.99999", "QA.1" and "E11.U".
 */
export const ICD10CM_CODE_PATTERN = /^[A-Z][0-9A][0-9AB](?:\.[0-9A-TV-Z]{1,4})?$/;
export const SNOMED_SCTID_PATTERN = /^[1-9][0-9]{5,17}$/;

/**
 * Patient-identifier shapes that must never appear in a terminology artifact.
 * A crosswalk keys on catalog identities, so a FHIR `Patient/` reference, an
 * SSN-shaped value or an email address here is always a defect.
 */
export const CROSSWALK_PHI_PATTERNS = [
  { name: "FHIR_PATIENT_REFERENCE", pattern: /Patient\// },
  { name: "SSN_SHAPED_VALUE", pattern: /\b\d{3}-\d{2}-\d{4}\b/ },
  { name: "EMAIL_ADDRESS", pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/ },
] as const;

export const crosswalkArtifactNameSchema = z.enum([
  "terminology-crosswalk-manifest",
  "terminology-crosswalk-registry",
  "terminology-crosswalk-reconciliation-report",
  "terminology-crosswalk-source-provenance",
]);

const hex64 = z.string().regex(/^[0-9a-f]{64}$/, "Must be a lowercase SHA-256 digest.");
const text = z.string().trim().min(1);
const identitySchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "A catalog identity must be lowercase, digits and hyphens.");
const nonNegativeInt = z.number().int().nonnegative();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Must be an ISO calendar date (YYYY-MM-DD).");

export const planSchema = z
  .object({
    document: text,
    phase: z.number().int().positive(),
    step: z.number().int().positive(),
  })
  .strict();

/* Code formats. These are validation gates, never generators: nothing in this
 * repository may mint a clinical code. */
export const mondoConceptIdSchema = z
  .string()
  .regex(MONDO_CURIE_PATTERN, "A MONDO concept id must be MONDO: followed by exactly seven digits.");
export const icd10cmCodeSchema = z
  .string()
  .regex(ICD10CM_CODE_PATTERN, "An ICD-10-CM code must be letter, two digits, digit-or-A/B, plus an optional 1-4 character subcategory.");
export const snomedSctidSchema = z
  .string()
  .regex(SNOMED_SCTID_PATTERN, "A SNOMED CT SCTID must be 6-18 digits with no leading zero.");

export const terminologyApprovalSchema = z.enum(["NOT_GRANTED", "GRANTED"]);
export const clinicalApprovalSchema = z.enum(["NOT_GRANTED", "GRANTED"]);
export const terminologyReviewStatusSchema = z.enum(["TERMINOLOGY_REVIEW_REQUIRED", "TERMINOLOGY_REVIEWED"]);
export const reviewerDecisionSchema = z.enum(["APPROVED", "REJECTED", "PENDING"]);
export const mondoAuditStatusSchema = z.enum([
  "UNIQUE_LEXICAL_CANDIDATE_REVIEW",
  "AMBIGUOUS_LEXICAL_CANDIDATES",
  "NO_EXACT_ONTOLOGY_MATCH",
]);
export const icd10cmAuditStatusSchema = z.enum([
  "UNIQUE_LEXICAL_CANDIDATE_REVIEW",
  "AMBIGUOUS_LEXICAL_CANDIDATES",
  "NO_EXACT_ICD10CM_MATCH",
]);
export const mondoMatchRuleSchema = z.enum(["LABEL", "EXACT_SYNONYM", "ALIAS_LABEL", "ALIAS_EXACT_SYNONYM"]);
export const icd10cmMatchRuleSchema = z.enum([
  "EXACT_PREFERRED_NAME",
  "EXACT_PREFERRED_NAME_UNSPECIFIED",
  "EXACT_ALIAS",
  "EXACT_ALIAS_UNSPECIFIED",
]);
export const mondoMappingPrecisionSchema = z.enum([
  "LEXICAL_CANDIDATE_UNREVIEWED",
  "AMBIGUOUS_CANDIDATE_UNREVIEWED",
  "QUARANTINED_POINTER",
]);
export const mondoSourceStatusSchema = z.enum(["PINNED_OFFLINE_AUDIT_SUBSET", "PENDING_OFFICIAL_SOURCE_PIN"]);
export const icd10cmSourceStatusSchema = z.enum([
  "PENDING_OFFICIAL_SOURCE_PIN",
  "PINNED_OFFICIAL_SOURCE",
  "PINNED_OFFLINE_OFFICIAL_TABLE",
]);
export const snomedSourceStatusSchema = z.enum(["PENDING_LICENSED_SOURCE_INGESTION", "PINNED_LICENSED_SOURCE"]);
export const terminologyNameSchema = z.enum(["MONDO", "ICD10CM", "SNOMED_CT_US"]);
export const terminologyLicenseSchema = z.enum(["CC-BY-4.0", "US_PUBLIC_DOMAIN", "UMLS_SNOMED_AFFILIATE"]);
export const redistributionPolicySchema = z.enum([
  "PERMITTED_WITH_ATTRIBUTION",
  "PERMITTED_PUBLIC_DOMAIN",
  "RESTRICTED_NO_GIT_REDISTRIBUTION",
]);


/* ─── crosswalk-registry.json ────────────────────────────────────────────── */

export const mondoCandidateSchema = z
  .object({
    conceptId: mondoConceptIdSchema,
    rule: mondoMatchRuleSchema,
    matchedTerm: text,
    mappingPrecision: mondoMappingPrecisionSchema,
  })
  .strict();

/**
 * A MONDO lexical candidate is a string match against the pinned audit subset. It
 * is not a diagnosis, not a mapping and not evidence: `mappingPrecision` says so,
 * and the audit status may not contradict the candidate list it carries.
 */
export const mondoSystemBlockSchema = z
  .object({
    auditStatus: mondoAuditStatusSchema,
    candidateCount: nonNegativeInt,
    candidates: z.array(mondoCandidateSchema),
    sourceStatus: mondoSourceStatusSchema,
    reviewStatus: terminologyReviewStatusSchema,
    terminologyApproval: terminologyApprovalSchema,
  })
  .strict()
  .superRefine((block, ctx) => {
    if (block.candidateCount !== block.candidates.length) {
      ctx.addIssue({
        code: "custom",
        path: ["candidateCount"],
        message: `candidateCount ${block.candidateCount} does not match the ${block.candidates.length} candidate(s) present.`,
      });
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
    const expectedPrecision = block.auditStatus === "AMBIGUOUS_LEXICAL_CANDIDATES"
      ? "AMBIGUOUS_CANDIDATE_UNREVIEWED"
      : "LEXICAL_CANDIDATE_UNREVIEWED";
    block.candidates.forEach((candidate, index) => {
      if (candidate.mappingPrecision !== expectedPrecision && candidate.mappingPrecision !== "QUARANTINED_POINTER") {
        ctx.addIssue({
          code: "custom",
          path: ["candidates", index, "mappingPrecision"],
          message: `A ${block.auditStatus} candidate must be ${expectedPrecision}.`,
        });
      }
    });
    if (count !== new Set(block.candidates.map((candidate) => candidate.conceptId)).size) {
      ctx.addIssue({ code: "custom", path: ["candidates"], message: "A MONDO block carries the same concept id more than once." });
    }
  });

/**
 * ICD-10-CM and SNOMED CT US Edition. Both blocks exist so the crosswalk states
 * what it does not have. A candidate may only appear once the corresponding
 * authority block in `source-provenance.json` is pinned, which the validator
 * enforces; the shape is deliberately a plain code list, so a guessed code is
 * rejected on format first and on provenance second.
 */
/**
 * An ICD-10-CM candidate is one official FY 2027 order-table row that exactly
 * matched a catalog name under one of the four conservative rules. It is a
 * string match pending terminology review, not a diagnosis and not an approval.
 * `isHeader` and `billable` are mutually exclusive by construction of the order
 * file (flag 0 vs flag 1).
 */
export const icd10cmCandidateSchema = z
  .object({
    code: icd10cmCodeSchema,
    rawOrderCode: z.string().regex(/^[A-Z][0-9A-Z]{2,6}$/, "Must be the undotted FY 2027 order-file code."),
    orderNumber: z.string().regex(/^\d{5}$/, "Must be the five-digit FY 2027 order-file row number."),
    longDescription: text,
    isHeader: z.boolean(),
    billable: z.boolean(),
    rule: icd10cmMatchRuleSchema,
    matchedTerm: text,
    mappingPrecision: mondoMappingPrecisionSchema,
  })
  .strict()
  .superRefine((candidate, ctx) => {
    if (candidate.isHeader === candidate.billable) {
      ctx.addIssue({
        code: "custom",
        path: ["isHeader"],
        message: "An ICD-10-CM candidate must be either a header row or a billable row, never both.",
      });
    }
    if (candidate.mappingPrecision === "QUARANTINED_POINTER") {
      ctx.addIssue({
        code: "custom",
        path: ["mappingPrecision"],
        message: "QUARANTINED_POINTER precision is reserved and currently unused by any emitted candidate.",
      });
    }
  });

export const icd10cmSystemBlockSchema = z
  .object({
    auditStatus: icd10cmAuditStatusSchema,
    candidateCount: nonNegativeInt,
    candidates: z.array(icd10cmCandidateSchema),
    sourceStatus: icd10cmSourceStatusSchema,
    reviewStatus: terminologyReviewStatusSchema,
    terminologyApproval: terminologyApprovalSchema,
  })
  .strict()
  .superRefine((block, ctx) => {
    if (block.candidateCount !== block.candidates.length) {
      ctx.addIssue({
        code: "custom",
        path: ["candidateCount"],
        message: `candidateCount ${block.candidateCount} does not match the ${block.candidates.length} candidate(s) present.`,
      });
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
    const expectedPrecision = block.auditStatus === "AMBIGUOUS_LEXICAL_CANDIDATES"
      ? "AMBIGUOUS_CANDIDATE_UNREVIEWED"
      : "LEXICAL_CANDIDATE_UNREVIEWED";
    block.candidates.forEach((candidate, index) => {
      if (candidate.mappingPrecision !== expectedPrecision) {
        ctx.addIssue({
          code: "custom",
          path: ["candidates", index, "mappingPrecision"],
          message: `A ${block.auditStatus} candidate must be ${expectedPrecision}.`,
        });
      }
    });
    if (count !== new Set(block.candidates.map((candidate) => candidate.code)).size) {
      ctx.addIssue({ code: "custom", path: ["candidates"], message: "An ICD-10-CM block carries the same code more than once." });
    }
    const sorted = block.candidates.map((candidate) => candidate.code).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    if (JSON.stringify(block.candidates.map((candidate) => candidate.code)) !== JSON.stringify(sorted)) {
      ctx.addIssue({ code: "custom", path: ["candidates"], message: "ICD-10-CM candidates must be sorted by code in byte order." });
    }
  });

export const snomedSystemBlockSchema = z
  .object({
    sourceStatus: snomedSourceStatusSchema,
    candidateCount: nonNegativeInt,
    candidates: z.array(snomedSctidSchema),
    reviewStatus: terminologyReviewStatusSchema,
    terminologyApproval: terminologyApprovalSchema,
  })
  .strict()
  .superRefine((block, ctx) => {
    if (block.candidateCount !== block.candidates.length) {
      ctx.addIssue({
        code: "custom",
        path: ["candidateCount"],
        message: `candidateCount ${block.candidateCount} does not match the ${block.candidates.length} candidate(s) present.`,
      });
    }
  });

export const crosswalkRecordSchema = z
  .object({
    scf_id: identitySchema,
    preferred_name: text,
    body_system: text,
    catalog_file: text,
    isQuarantinedPointer: z.boolean(),
    quarantinePointerFor: text.nullable(),
    systems: z
      .object({
        mondo: mondoSystemBlockSchema,
        icd10cm: icd10cmSystemBlockSchema,
        snomedCtUs: snomedSystemBlockSchema,
      })
      .strict(),
    terminologyApproval: terminologyApprovalSchema,
    clinicalApproval: clinicalApprovalSchema,
    runtimeEligible: z.boolean(),
    reviewerDecision: reviewerDecisionSchema.nullable(),
    reviewedBy: text.nullable(),
    reviewedAt: isoDate.nullable(),
    reopenOnSourceChange: z.boolean(),
  })
  .strict()
  .superRefine((record, ctx) => {
    if (record.isQuarantinedPointer) {
      if (record.quarantinePointerFor === null) {
        ctx.addIssue({ code: "custom", path: ["quarantinePointerFor"], message: "A quarantined pointer must name the canonical identity it points at." });
      } else if (record.quarantinePointerFor === record.scf_id) {
        ctx.addIssue({ code: "custom", path: ["quarantinePointerFor"], message: "A quarantined pointer may not point at itself." });
      }
    } else if (record.quarantinePointerFor !== null) {
      ctx.addIssue({ code: "custom", path: ["quarantinePointerFor"], message: "Only a quarantined pointer may name quarantinePointerFor." });
    }
    const decided = record.reviewerDecision !== null;
    if (decided && (record.reviewedBy === null || record.reviewedAt === null)) {
      ctx.addIssue({ code: "custom", path: ["reviewedBy"], message: "A recorded reviewer decision must name a reviewer and a review date." });
    }
    if (!decided && (record.reviewedBy !== null || record.reviewedAt !== null)) {
      ctx.addIssue({ code: "custom", path: ["reviewedBy"], message: "A reviewer or review date without a reviewer decision is not a review." });
    }
    const granted = record.terminologyApproval === "GRANTED" || record.clinicalApproval === "GRANTED";
    if (granted && (record.reviewerDecision !== "APPROVED" || record.reviewedBy === null || record.reviewedAt === null)) {
      ctx.addIssue({
        code: "custom",
        path: ["terminologyApproval"],
        message: "A granted approval must be backed by an APPROVED reviewer decision with a reviewer and a review date (SCF-P1-TERM-002).",
      });
    }
  });

export const crosswalkRegistrySchema = z
  .object({ records: z.array(crosswalkRecordSchema) })
  .strict()
  .superRefine((registry, ctx) => {
    if (registry.records.length === 0) {
      ctx.addIssue({ code: "custom", path: ["records"], message: "The crosswalk registry is empty." });
      return;
    }
    const ids = registry.records.map((record) => record.scf_id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: "custom", path: ["records"], message: "The crosswalk registry carries a duplicate scf_id." });
    }
    const sorted = [...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    if (JSON.stringify(ids) !== JSON.stringify(sorted)) {
      ctx.addIssue({ code: "custom", path: ["records"], message: "The crosswalk registry must be sorted by scf_id in byte order." });
    }
  });

/* ─── source-provenance.json ─────────────────────────────────────────────── */

const committedFileSchema = z
  .object({
    path: text,
    sha256: hex64,
    role: text,
    rows: nonNegativeInt.nullable(),
  })
  .strict();

export const authoritySourceStatusSchema = z.enum([
  "PINNED_OFFLINE_AUDIT_SUBSET",
  "PINNED_OFFLINE_OFFICIAL_TABLE",
  "PENDING_OFFICIAL_SOURCE_PIN",
  "PENDING_LICENSED_SOURCE_INGESTION",
]);

export const terminologyAuthoritySchema = z
  .object({
    terminology: terminologyNameSchema,
    title: text,
    authority: text,
    license: terminologyLicenseSchema,
    redistributionPolicy: redistributionPolicySchema,
    attribution: text.optional(),
    sourceStatus: authoritySourceStatusSchema,
    pinnedRelease: text.nullable(),
    version: text.optional(),
    release: text.optional(),
    fiscalYear: nonNegativeInt.optional(),
    effectiveDate: isoDate.optional(),
    effectiveThrough: isoDate.optional(),
    sourceUrl: text.optional(),
    sourceZipName: text.optional(),
    sourceZipBytes: nonNegativeInt.optional(),
    sourceSha256: hex64.nullable(),
    gzipSha256: hex64.optional(),
    uncompressedSha256: hex64.optional(),
    snapshot: hex64.optional(),
    counts: z
      .object({
        totalRows: nonNegativeInt,
        headerRows: nonNegativeInt,
        billableRows: nonNegativeInt,
      })
      .strict()
      .optional(),
    committedFiles: z.array(committedFileSchema),
    candidateCount: nonNegativeInt,
    note: text,
  })
  .strict()
  .superRefine((entry, ctx) => {
    const pending = entry.sourceStatus.startsWith("PENDING_");
    if (pending) {
      if (entry.pinnedRelease !== null) {
        ctx.addIssue({ code: "custom", path: ["pinnedRelease"], message: "A pending authority cannot have a pinned release." });
      }
      if (entry.sourceSha256 !== null) {
        ctx.addIssue({ code: "custom", path: ["sourceSha256"], message: "A pending authority cannot have a pinned source digest." });
      }
      if (entry.committedFiles.length > 0) {
        ctx.addIssue({ code: "custom", path: ["committedFiles"], message: "A pending authority cannot have committed source files." });
      }
      if (entry.candidateCount > 0) {
        ctx.addIssue({ code: "custom", path: ["candidateCount"], message: `A pending authority cannot carry ${entry.candidateCount} candidate(s) (SCF-P1-TERM-001).` });
      }
    } else if (entry.pinnedRelease === null || entry.sourceSha256 === null) {
      ctx.addIssue({ code: "custom", path: ["pinnedRelease"], message: "A pinned authority must name its release and its source digest." });
    }

    if (entry.terminology === "MONDO") {
      if (entry.license !== "CC-BY-4.0" || entry.redistributionPolicy !== "PERMITTED_WITH_ATTRIBUTION") {
        ctx.addIssue({ code: "custom", path: ["license"], message: "MONDO must be recorded as CC-BY-4.0 with attribution permitted." });
      }
      if (entry.attribution === undefined || entry.sourceUrl === undefined) {
        ctx.addIssue({ code: "custom", path: ["attribution"], message: "MONDO must state its attribution and the release it is pinned to." });
      }
      if (entry.sourceStatus === "PINNED_OFFLINE_AUDIT_SUBSET" && entry.committedFiles.length === 0) {
        ctx.addIssue({ code: "custom", path: ["committedFiles"], message: "A pinned MONDO subset must list the committed files that carry it." });
      }
    }
    if (entry.terminology === "ICD10CM") {
      if (entry.license !== "US_PUBLIC_DOMAIN" || entry.redistributionPolicy !== "PERMITTED_PUBLIC_DOMAIN") {
        ctx.addIssue({ code: "custom", path: ["license"], message: "ICD-10-CM must be recorded as U.S. public-domain content." });
      }
      if (entry.sourceStatus === "PINNED_OFFLINE_OFFICIAL_TABLE") {
        if (entry.release === undefined || entry.effectiveDate === undefined || entry.effectiveThrough === undefined) {
          ctx.addIssue({ code: "custom", path: ["release"], message: "A pinned ICD-10-CM authority must state its release and its effective window." });
        }
        if (entry.committedFiles.length === 0) {
          ctx.addIssue({ code: "custom", path: ["committedFiles"], message: "A pinned ICD-10-CM authority must list the committed fixture files that carry it." });
        }
        if (entry.gzipSha256 === undefined || entry.uncompressedSha256 === undefined) {
          ctx.addIssue({ code: "custom", path: ["gzipSha256"], message: "A pinned ICD-10-CM authority must pin both the gzip and uncompressed digests." });
        }
      }
    }
    if (entry.terminology === "SNOMED_CT_US") {
      if (entry.license !== "UMLS_SNOMED_AFFILIATE") {
        ctx.addIssue({ code: "custom", path: ["license"], message: "SNOMED CT US Edition is UMLS affiliate content under its own licence." });
      }
      if (entry.redistributionPolicy !== "RESTRICTED_NO_GIT_REDISTRIBUTION") {
        ctx.addIssue({
          code: "custom",
          path: ["redistributionPolicy"],
          message: "SNOMED CT US Edition release files may not be redistributed into Git (RESTRICTED_NO_GIT_REDISTRIBUTION).",
        });
      }
      if (entry.committedFiles.length > 0) {
        ctx.addIssue({ code: "custom", path: ["committedFiles"], message: "No SNOMED CT release file may be committed to this repository." });
      }
    }
  });

export const crosswalkSourceProvenanceSchema = z
  .object({
    formatVersion: z.literal(CROSSWALK_FORMAT_VERSION),
    artifact: z.literal("terminology-crosswalk-source-provenance"),
    plan: planSchema,
    authorities: z.array(terminologyAuthoritySchema),
    terminologyApproval: terminologyApprovalSchema,
    clinicalApproval: clinicalApprovalSchema,
    automatedMedicalApprovals: z.literal(0),
    reviewStatus: terminologyReviewStatusSchema,
    runtimeEligible: z.literal(false),
  })
  .strict()
  .superRefine((provenance, ctx) => {
    const names = provenance.authorities.map((entry) => entry.terminology);
    if (provenance.authorities.length !== 3 || new Set(names).size !== 3) {
      ctx.addIssue({ code: "custom", path: ["authorities"], message: "The crosswalk must state all three authorities: MONDO, ICD10CM and SNOMED_CT_US." });
    }
    const sorted = [...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    if (JSON.stringify(names) !== JSON.stringify(sorted)) {
      ctx.addIssue({ code: "custom", path: ["authorities"], message: "Authority blocks must be ordered by terminology." });
    }
    if (provenance.terminologyApproval !== "NOT_GRANTED" || provenance.clinicalApproval !== "NOT_GRANTED") {
      ctx.addIssue({ code: "custom", path: ["terminologyApproval"], message: "Step 4 provenance grants nothing (SCF-P1-TERM-002)." });
    }
    if (provenance.reviewStatus !== "TERMINOLOGY_REVIEW_REQUIRED") {
      ctx.addIssue({ code: "custom", path: ["reviewStatus"], message: "Step 4 provenance is always awaiting terminology review." });
    }
  });

/* ─── reconciliation-report.json ─────────────────────────────────────────── */

export const crosswalkCountsSchema = z
  .object({
    totalIdentities: nonNegativeInt,
    quarantinedPointers: nonNegativeInt,
    activeCatalogIdentities: nonNegativeInt,
    mondoAuditStatus: z
      .object({
        UNIQUE_LEXICAL_CANDIDATE_REVIEW: nonNegativeInt,
        AMBIGUOUS_LEXICAL_CANDIDATES: nonNegativeInt,
        NO_EXACT_ONTOLOGY_MATCH: nonNegativeInt,
      })
      .strict(),
    mondoCandidateLinks: nonNegativeInt,
    mondoDistinctConceptIds: nonNegativeInt,
    icd10cmAuditStatus: z
      .object({
        UNIQUE_LEXICAL_CANDIDATE_REVIEW: nonNegativeInt,
        AMBIGUOUS_LEXICAL_CANDIDATES: nonNegativeInt,
        NO_EXACT_ICD10CM_MATCH: nonNegativeInt,
      })
      .strict(),
    icd10cmCandidateLinks: nonNegativeInt,
    icd10cmDistinctCodes: nonNegativeInt,
    icd10cmHeaderCandidateLinks: nonNegativeInt,
    icd10cmBillableCandidateLinks: nonNegativeInt,
    snomedCtUsCandidateLinks: nonNegativeInt,
    grantedTerminologyOrClinicalApprovals: nonNegativeInt,
    recordedReviewerDecisions: nonNegativeInt,
    runtimeEligibleRecords: nonNegativeInt,
  })
  .strict();

export const crosswalkReconciliationCheckSchema = z
  .object({
    id: text,
    claim: text,
    expected: z.unknown(),
    actual: z.unknown(),
    pass: z.boolean(),
  })
  .strict();

export const crosswalkReconciliationReportSchema = z
  .object({
    formatVersion: z.literal(CROSSWALK_FORMAT_VERSION),
    artifact: z.literal("terminology-crosswalk-reconciliation-report"),
    plan: planSchema,
    counts: crosswalkCountsSchema,
    checks: z.array(crosswalkReconciliationCheckSchema),
    terminologyApproval: terminologyApprovalSchema,
    clinicalApproval: clinicalApprovalSchema,
    automatedMedicalApprovals: z.literal(0),
    reviewStatus: terminologyReviewStatusSchema,
    runtimeEligible: z.literal(false),
  })
  .strict()
  .superRefine((report, ctx) => {
    const ids = report.checks.map((entry) => entry.id);
    if (report.checks.length === 0) {
      ctx.addIssue({ code: "custom", path: ["checks"], message: "The reconciliation report carries no checks." });
    }
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: "custom", path: ["checks"], message: "Reconciliation check ids must be unique." });
    }
    const idOrder = (a: string, b: string): number => {
      const numberOrder = Number(a.replace(/\D/g, "")) - Number(b.replace(/\D/g, ""));
      return numberOrder !== 0 ? numberOrder : (a < b ? -1 : a > b ? 1 : 0);
    };
    const sorted = [...ids].sort(idOrder);
    if (JSON.stringify(ids) !== JSON.stringify(sorted)) {
      ctx.addIssue({ code: "custom", path: ["checks"], message: "Reconciliation checks must be ordered by id." });
    }
    const failed = report.checks.filter((entry) => entry.pass !== true);
    if (failed.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["checks"],
        message: `A published reconciliation report may not contain a failing check: ${failed.map((entry) => entry.id).join(", ")}.`,
      });
    }
    const cohorts = report.counts.mondoAuditStatus;
    if (cohorts.UNIQUE_LEXICAL_CANDIDATE_REVIEW + cohorts.AMBIGUOUS_LEXICAL_CANDIDATES + cohorts.NO_EXACT_ONTOLOGY_MATCH !== report.counts.totalIdentities) {
      ctx.addIssue({ code: "custom", path: ["counts", "mondoAuditStatus"], message: "The MONDO cohorts do not partition the identity total." });
    }
    const icd10cmCohorts = report.counts.icd10cmAuditStatus;
    if (icd10cmCohorts.UNIQUE_LEXICAL_CANDIDATE_REVIEW + icd10cmCohorts.AMBIGUOUS_LEXICAL_CANDIDATES + icd10cmCohorts.NO_EXACT_ICD10CM_MATCH !== report.counts.totalIdentities) {
      ctx.addIssue({ code: "custom", path: ["counts", "icd10cmAuditStatus"], message: "The ICD-10-CM cohorts do not partition the identity total." });
    }
    if (report.counts.totalIdentities - report.counts.quarantinedPointers !== report.counts.activeCatalogIdentities) {
      ctx.addIssue({ code: "custom", path: ["counts", "activeCatalogIdentities"], message: "Active identities must be the total minus the quarantined pointers." });
    }
    if (report.terminologyApproval !== "NOT_GRANTED" || report.clinicalApproval !== "NOT_GRANTED") {
      ctx.addIssue({ code: "custom", path: ["terminologyApproval"], message: "The reconciliation report grants nothing." });
    }
    if (report.counts.grantedTerminologyOrClinicalApprovals !== 0 || report.counts.runtimeEligibleRecords !== 0) {
      ctx.addIssue({ code: "custom", path: ["counts"], message: "Step 4 reports zero granted approvals and zero runtime-eligible records." });
    }
  });

/* ─── manifest.json ──────────────────────────────────────────────────────── */

const digestEntrySchema = z
  .object({ sha256: hex64, bytes: nonNegativeInt, entries: nonNegativeInt })
  .strict();

export const crosswalkManifestArtifactMapSchema = z
  .object({
    "crosswalk-registry.json": digestEntrySchema,
    "reconciliation-report.json": digestEntrySchema,
    "source-provenance.json": digestEntrySchema,
  })
  .strict();

export const crosswalkInputDigestsSchema = z
  .object({
    masterConditionQueue: hex64,
    masterConditionQueueCsv: hex64,
    mondoFixtureManifest: hex64,
    mondoAppAudits: hex64,
    mondoAppCandidates: hex64,
    mondoSource: hex64,
    mondoSnapshot: hex64,
    icd10cmFixtureManifest: hex64,
    icd10cmGzip: hex64,
    icd10cmUncompressed: hex64,
  })
  .strict();

export const crosswalkOutputDigestsSchema = z
  .object({
    "crosswalk-registry.json": hex64,
    "reconciliation-report.json": hex64,
    "source-provenance.json": hex64,
  })
  .strict();

const manifestCountsSchema = crosswalkCountsSchema.extend({
  terminologyAuthorities: nonNegativeInt,
  pinnedTerminologyAuthorities: nonNegativeInt,
  pendingTerminologyAuthorities: nonNegativeInt,
  reconciliationChecks: nonNegativeInt,
}).strict();

const pinnedInputFileSchema = z
  .object({ path: text, sha256: hex64 })
  .strict();

export const crosswalkManifestSchema = z
  .object({
    formatVersion: z.literal(CROSSWALK_FORMAT_VERSION),
    artifact: z.literal("terminology-crosswalk-manifest"),
    plan: planSchema,
    generator: text,
    reproducibility: z
      .object({
        networkAccess: z.literal("NONE"),
        clockRead: z.literal(false),
        environmentRead: z.literal(false),
        thirdPartyImports: z.literal(0),
        serialization: text,
        ordering: text,
        note: text,
      })
      .strict(),
    inputs: z
      .object({
        masterConditionQueue: pinnedInputFileSchema.extend({ rowCount: nonNegativeInt }).strict(),
        mondoFixtureManifest: pinnedInputFileSchema,
        mondoAppAudits: pinnedInputFileSchema.extend({ rows: nonNegativeInt }).strict(),
        mondoAppCandidates: pinnedInputFileSchema.extend({ rows: nonNegativeInt }).strict(),
        icd10cmFixtureManifest: pinnedInputFileSchema,
        icd10cmOrderGzip: pinnedInputFileSchema.extend({ rows: nonNegativeInt }).strict(),
      })
      .strict(),
    inputDigests: crosswalkInputDigestsSchema,
    artifacts: crosswalkManifestArtifactMapSchema,
    outputDigests: crosswalkOutputDigestsSchema,
    counts: manifestCountsSchema,
    terminologyApproval: terminologyApprovalSchema,
    clinicalApproval: clinicalApprovalSchema,
    automatedMedicalApprovals: z.literal(0),
    reviewStatus: terminologyReviewStatusSchema,
    runtimeEligible: z.literal(false),
  })
  .strict()
  .superRefine((manifest, ctx) => {
    const artifactKeys = Object.keys(manifest.artifacts) as Array<keyof typeof manifest.artifacts>;
    for (const name of artifactKeys) {
      if (manifest.outputDigests[name] !== manifest.artifacts[name].sha256) {
        ctx.addIssue({
          code: "custom",
          path: ["outputDigests", name as string],
          message: `outputDigests and artifacts disagree about the digest of ${String(name)}.`,
        });
      }
    }
    if (manifest.counts.reconciliationChecks !== manifest.artifacts["reconciliation-report.json"].entries) {
      ctx.addIssue({ code: "custom", path: ["counts", "reconciliationChecks"], message: "The manifest must publish the same number of checks the report contains." });
    }
    if (manifest.plan.phase !== 1 || manifest.plan.step !== 4) {
      ctx.addIssue({ code: "custom", path: ["plan"], message: "These artifacts belong to Phase 1 Step 4." });
    }
    if (manifest.terminologyApproval !== "NOT_GRANTED" || manifest.clinicalApproval !== "NOT_GRANTED") {
      ctx.addIssue({ code: "custom", path: ["terminologyApproval"], message: "Step 4 grants nothing (SCF-P1-TERM-002)." });
    }
    if (manifest.inputDigests.mondoAppAudits !== manifest.inputs.mondoAppAudits.sha256
      || manifest.inputDigests.mondoAppCandidates !== manifest.inputs.mondoAppCandidates.sha256
      || manifest.inputDigests.masterConditionQueue !== manifest.inputs.masterConditionQueue.sha256
      || manifest.inputDigests.icd10cmFixtureManifest !== manifest.inputs.icd10cmFixtureManifest.sha256
      || manifest.inputDigests.icd10cmGzip !== manifest.inputs.icd10cmOrderGzip.sha256) {
      ctx.addIssue({ code: "custom", path: ["inputDigests"], message: "The manifest's input digest blocks must name the same pinned files." });
    }
  });

/* ─── Exported types and issue plumbing ──────────────────────────────────── */

export type CrosswalkRecord = z.infer<typeof crosswalkRecordSchema>;
export type CrosswalkRegistry = z.infer<typeof crosswalkRegistrySchema>;
export type CrosswalkSourceProvenance = z.infer<typeof crosswalkSourceProvenanceSchema>;
export type TerminologyAuthority = z.infer<typeof terminologyAuthoritySchema>;
export type CrosswalkReconciliationReport = z.infer<typeof crosswalkReconciliationReportSchema>;
export type CrosswalkReconciliationCheck = z.infer<typeof crosswalkReconciliationCheckSchema>;
export type CrosswalkCounts = z.infer<typeof crosswalkCountsSchema>;
export type CrosswalkManifest = z.infer<typeof crosswalkManifestSchema>;

export type CrosswalkArtifactValidationIssue = {
  artifact: string;
  path: string;
  code: string;
  message: string;
};

export type CrosswalkArtifactValidationResult = {
  ok: boolean;
  checkedArtifacts: string[];
  issues: CrosswalkArtifactValidationIssue[];
};

export function issuesFromZod(artifact: string, result: z.ZodSafeParseResult<unknown>): CrosswalkArtifactValidationIssue[] {
  if (result.success) return [];
  return result.error.issues.map((issue: z.ZodIssue) => ({
    artifact,
    path: issue.path.length > 0 ? issue.path.join(".") : artifact,
    code: "SCHEMA_INVALID",
    message: issue.message,
  }));
}




