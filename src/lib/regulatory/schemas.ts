import { z } from "zod";

/**
 * Phase 1 Step 4A — strict schemas for every committed 38 CFR Part 4 inventory
 * artifact under `data/regulatory/ecfr-part4-inventory/`.
 *
 * Every object here is `.strict()`: an artifact that grows a field the builder
 * did not declare is rejected, not silently accepted. That is the point — these
 * artifacts are the regulatory evidence base, and an undeclared field is exactly
 * how an unreviewed claim enters one.
 *
 * The schemas encode the invariants the artifacts claim, not only their shape:
 *  - no code record may carry the retired derived `effectiveDate` (SCF-P1-REG-003);
 *  - a populated effective date must name the authority it came from;
 *  - a code with conflicting authorities may not have resolved effective dates;
 *  - every exclusion record stays unapproved until a qualified regulatory
 *    reviewer records one (SCF-P1-REG-002), and an approved exclusion must name
 *    the reviewer and the review date;
 *  - the three artifacts must publish the same identity totals (SCF-P1-REG-001).
 */

export const PART4_ARTIFACT_SCHEMA_VERSION = 2;
export const PART4_SOURCE_PROVENANCE_SCHEMA_VERSION = 1;

export const part4ArtifactNameSchema = z.enum([
  "ecfr-part4-manifest",
  "ecfr-part4-diagnostic-codes",
  "ecfr-part4-section-and-rule-inventory",
  "ecfr-part4-reconciliation-anomalies",
  "ecfr-part4-source-provenance",
]);

const hex64 = z.string().regex(/^[0-9a-f]{64}$/, "Must be a lowercase SHA-256 digest.");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Must be an ISO calendar date (YYYY-MM-DD).");
const isoTimestamp = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/, "Must be an ISO-8601 UTC timestamp.");
/** A Tiger DEV probe-window stamp: Postgres text form, not ISO-8601. */
const postgresTimestamp = z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?\+00$/, "Must be a Postgres UTC timestamp.");
const text = z.string().trim().min(1);
const nonNegativeInt = z.number().int().nonnegative();
const sectionIdSchema = z.string().regex(/^4\.\d+[a-z]?$/);

/** A diagnostic code is one four-digit identity in 5000..9999 (SCF-P1-REG-001). */
export const diagnosticCodeIdentitySchema = z
  .string()
  .regex(/^[5-9]\d{3}$/, "A diagnostic code must be exactly four digits beginning 5-9.");

/**
 * A code *record* is one canonical four-digit identity. Hyphenated composites,
 * ranges and analogous-rating references exist in the edition, but they are
 * recorded as section-level evidence (`hyphenatedComposites`, `rangeExpressions`)
 * and resolved by the validator — never as a code record with a looser key.
 */
export const diagnosticCodeFormatSchema = z.enum(["standard_4digit"]);
export const diagnosticCodeStatusSchema = z.enum(["active", "removed", "transitional", "conflicting"]);
export const identityKindSchema = z.enum(["diagnostic_code", "non_code_artifact"]);
export const reviewStatusSchema = z.enum(["REGULATORY_REVIEW_REQUIRED"]);
export const regulatoryApprovalSchema = z.enum(["NOT_GRANTED", "APPROVED"]);
export const appendixBStatusSchema = z.enum(["indexed", "indexed_as_removed", "absent"]);
export const operativeSectionStatusSchema = z.enum([
  "evaluated_by_rating_table",
  "evaluated_by_schedule_entry",
  "referenced_only",
  "absent",
]);
export const extractionSourceSchema = z.enum(["table", "prose_or_note", "appendix_b_only", "tiger_only"]);
export const discoveryBucketSchema = z.enum([
  "indexed-and-operative",
  "appendix-b-index-only",
  "operative-not-indexed",
  "tiger-dev-lexical-only",
  "cross-reference-only",
]);
export const effectiveDateVerificationStatusSchema = z.enum([
  "EVIDENCED_FROM_PINNED_APPENDIX_A",
  "UNRESOLVED_NO_CODE_LEVEL_DATED_AUTHORITY",
  "UNRESOLVED_CONFLICTING_AUTHORITIES",
]);
export const specialRuleSchema = z.enum([
  "avoidance-of-pyramiding",
  "analogous-ratings",
  "combined-ratings-table",
  "bilateral-factor",
  "diagnostic-code-number-usage",
  "single-evaluation",
  "separate-evaluation",
  "convalescent-ratings",
  "amputation-rule",
  "zero-percent-evaluation",
  "functional-loss",
]);
export const exclusionCategorySchema = z.enum([
  "non_code_numbering_artifact",
  "removed_schedule_entry",
  "removed_index_row",
  "removed_by_appendix_a",
  "conflicting_authorities",
  "duplicate_index_title",
  "transitional_no_operative_row",
  "dangling_cross_reference",
]);

/**
 * The seven exclusion categories that appear as primary categories in the
 * committed artifacts' `exclusionCounts.byCategory` and
 * `regulatoryVerificationCompleteness.exclusionsByCategory`. The category
 * `removed_by_appendix_a` appears only as a `secondaryExclusionCategories` on
 * the dangling-cross-reference record for 7803; it is never a primary
 * exclusion category, so the manifest and reconciliation do not publish it in
 * their by-category totals.
 */
export const manifestExclusionCategorySchema = z.enum([
  "non_code_numbering_artifact",
  "removed_schedule_entry",
  "removed_index_row",
  "conflicting_authorities",
  "duplicate_index_title",
  "transitional_no_operative_row",
  "dangling_cross_reference",
]);

/**
 * The effective-date model (SCF-P1-REG-003).
 *
 * Each date is its own nullable field carrying the authority it was read from.
 * `effectiveDate` — the retired single derived field — is rejected outright by
 * `.strict()`: a section-scoped amendment date is not a code's effective date.
 */
export const amendmentDateEvidenceSchema = z
  .object({
    date: isoDate,
    label: text,
    scope: z.enum(["code", "section"]),
    authority: text.optional(),
    sourceLocator: text,
  })
  .strict();

export const effectiveDateRecordSchema = z
  .object({
    sourceEditionDate: isoDate,
    // Step 4A contains no independently verified Federal Register publication evidence.
    amendmentPublicationDate: z.literal(null),
    effectiveStartDate: isoDate.nullable(),
    effectiveEndDate: isoDate.nullable(),
    applicabilityDate: isoDate.nullable(),
    effectiveDateAuthority: text.nullable(),
    effectiveDateVerificationStatus: effectiveDateVerificationStatusSchema,
    effectiveDateReviewRequired: z.boolean(),
    amendmentDateEvidence: z.array(amendmentDateEvidenceSchema),
  })
  .strict()
  .superRefine((record, ctx) => {
    const evidenced = record.effectiveDateVerificationStatus === "EVIDENCED_FROM_PINNED_APPENDIX_A";
    const conflicting = record.effectiveDateVerificationStatus === "UNRESOLVED_CONFLICTING_AUTHORITIES";
    if ((record.effectiveStartDate !== null || record.effectiveEndDate !== null) && !evidenced) {
      ctx.addIssue({
        code: "custom",
        path: ["effectiveDateVerificationStatus"],
        message: "A populated effective date must be evidenced from a pinned dated authority, not inferred.",
      });
    }
    if (evidenced && record.effectiveDateAuthority === null) {
      ctx.addIssue({
        code: "custom",
        path: ["effectiveDateAuthority"],
        message: "An evidenced effective date must name the authority it was read from.",
      });
    }
    if (conflicting && (record.effectiveStartDate !== null || record.effectiveEndDate !== null)) {
      ctx.addIssue({ code: "custom", message: "A code with conflicting authorities may not carry a resolved effective date." });
    }
    if (record.effectiveEndDate !== null) {
      const datedRemoval = record.amendmentDateEvidence.some(
        (event) => event.label === "removed" && event.date === record.effectiveEndDate,
      );
      if (!datedRemoval) {
        ctx.addIssue({
          code: "custom",
          path: ["effectiveEndDate"],
          message: "effectiveEndDate requires a matching removed-labelled event in amendmentDateEvidence.",
        });
      }
    }
    if (record.applicabilityDate !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["applicabilityDate"],
        message: "Step 4A records no applicability decision: applicabilityDate must stay null until a reviewer decides it.",
      });
    }
  });

/** One row of `diagnostic-codes.json` → `codes[]`. */
export const diagnosticCodeRecordSchema = z
  .object({
    code: diagnosticCodeIdentitySchema,
    identityKind: z.literal("diagnostic_code"),
    codeFormat: diagnosticCodeFormatSchema,
    sectionCitation: text,
    bodySystem: text,
    title: text.nullable(),
    status: diagnosticCodeStatusSchema,
    conflictReasons: z.array(text),
    disposition: text,
    crossReferenceOnly: z.boolean(),
    appendixBStatus: appendixBStatusSchema,
    appendixCTitlePresent: z.boolean(),
    operativeSectionStatus: operativeSectionStatusSchema,
    extractionSource: extractionSourceSchema,
    carryingSections: z.array(sectionIdSchema),
    appendixASections: z.array(sectionIdSchema),
    appendixANotes: z.array(text),
    appendixARemovedNotes: z.array(text),
    sourceEditionDate: isoDate,
    // Step 4A contains no independently verified Federal Register publication evidence.
    amendmentPublicationDate: z.literal(null),
    effectiveStartDate: isoDate.nullable(),
    effectiveEndDate: isoDate.nullable(),
    applicabilityDate: z.literal(null),
    effectiveDateAuthority: text.nullable(),
    effectiveDateVerificationStatus: effectiveDateVerificationStatusSchema,
    effectiveDateReviewRequired: z.boolean(),
    amendmentDateEvidence: z.array(amendmentDateEvidenceSchema),
    removedMarkerPresent: z.boolean(),
    sourceLocator: text,
    sourceChecksum: hex64,
    analogousEligible: z.boolean(),
    hyphenatedComposites: z.array(text),
    rangeExpressions: z.array(text),
    inTigerDevCandidates: z.boolean(),
    reviewStatus: reviewStatusSchema,
    regulatoryApproval: z.literal("NOT_GRANTED"),
  })
  .strict()
  .superRefine((record, ctx) => {
    if (record.status === "conflicting") {
      if (record.effectiveDateVerificationStatus !== "UNRESOLVED_CONFLICTING_AUTHORITIES") {
        ctx.addIssue({
          code: "custom",
          path: ["effectiveDateVerificationStatus"],
          message: "A conflicting code must report UNRESOLVED_CONFLICTING_AUTHORITIES.",
        });
      }
      if (record.conflictReasons.length === 0) {
        ctx.addIssue({ code: "custom", path: ["conflictReasons"], message: "A conflicting code must state what conflicts." });
      }
      if (record.effectiveStartDate !== null || record.effectiveEndDate !== null) {
        ctx.addIssue({ code: "custom", message: "A conflicting code may not carry resolved effective dates." });
      }
    }
    if (record.status === "active" && (record.appendixBStatus === "indexed_as_removed" || record.removedMarkerPresent)) {
      ctx.addIssue({ code: "custom", path: ["status"], message: "A code the pinned edition records as removed cannot be active." });
    }
    if (record.status === "removed" && record.appendixBStatus === "indexed" && record.appendixARemovedNotes.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["status"],
        message: "A removed code still indexed in Appendix B must carry the Appendix A removal evidence that says so.",
      });
    }
    if (record.status === "transitional") {
      const operative = record.operativeSectionStatus;
      if (operative === "evaluated_by_rating_table" || operative === "evaluated_by_schedule_entry") {
        ctx.addIssue({
          code: "custom",
          path: ["status"],
          message: "A transitional code may not have an operative schedule row that evaluates it.",
        });
      }
    }
  });

/** One row of `reconciliation-anomalies.json` → `identityDispositions[]`. */
export const identityDispositionRecordSchema = z
  .object({
    candidateIdentity: diagnosticCodeIdentitySchema,
    identityKind: identityKindSchema,
    discoveryBucket: discoveryBucketSchema,
    status: z.union([diagnosticCodeStatusSchema, z.literal("non_code_artifact")]),
    hasCodeRecord: z.boolean(),
    disposition: text,
    reviewStatus: reviewStatusSchema,
    regulatoryApproval: z.literal("NOT_GRANTED"),
  })
  .strict()
  .superRefine((record, ctx) => {
    if ((record.identityKind === "non_code_artifact") !== (record.status === "non_code_artifact")) {
      ctx.addIssue({ code: "custom", message: "identityKind and status must agree about a non-code artifact." });
    }
    if (record.hasCodeRecord && record.identityKind !== "diagnostic_code") {
      ctx.addIssue({ code: "custom", path: ["hasCodeRecord"], message: "A non-code artifact cannot have a diagnostic-code record." });
    }
  });

/**
 * One explicit exclusion record (SCF-P1-REG-002).
 *
 * An exclusion is a decision the inventory proposes, not one it has made:
 * `reviewer` and `reviewDate` are null and `approvalDecision` is PENDING until a
 * qualified regulatory reviewer records a decision, and every record states the
 * conditions under which it must be reopened.
 */
export const exclusionRecordSchema = z
  .object({
    candidateIdentity: diagnosticCodeIdentitySchema,
    identityKind: identityKindSchema,
    status: z.union([diagnosticCodeStatusSchema, z.literal("non_code_artifact")]),
    exclusionCategory: exclusionCategorySchema,
    secondaryExclusionCategories: z.array(exclusionCategorySchema),
    sourceEdition: text,
    sourceLocator: text,
    sourceChecksum: hex64,
    rationale: text,
    reviewer: text.nullable(),
    reviewDate: isoDate.nullable(),
    approvalDecision: z.enum(["PENDING", "APPROVED", "REJECTED"]),
    requiredReReviewConditions: z.array(text),
  })
  .strict()
  .superRefine((record, ctx) => {
    if (record.approvalDecision === "APPROVED") {
      if (record.reviewer === null) {
        ctx.addIssue({ code: "custom", path: ["reviewer"], message: "An approved exclusion must name the qualified reviewer." });
      }
      if (record.reviewDate === null) {
        ctx.addIssue({ code: "custom", path: ["reviewDate"], message: "An approved exclusion must carry its review date." });
      }
    } else if (record.reviewer !== null || record.reviewDate !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["reviewer"],
        message: "Only an APPROVED exclusion may name a reviewer or a review date.",
      });
    }
    if (record.rationale.trim().length < 40) {
      ctx.addIssue({ code: "custom", path: ["rationale"], message: "An exclusion rationale must state why the identity is excluded." });
    }
    if (record.requiredReReviewConditions.length < 3) {
      ctx.addIssue({
        code: "custom",
        path: ["requiredReReviewConditions"],
        message: "An exclusion must state the conditions under which it is reopened.",
      });
    }
    if (record.secondaryExclusionCategories.includes(record.exclusionCategory)) {
      ctx.addIssue({
        code: "custom",
        path: ["secondaryExclusionCategories"],
        message: "secondaryExclusionCategories must not repeat the primary exclusionCategory.",
      });
    }
  });

/** The shared shape of the per-code anomaly buckets. */
export const codeAnomalyEntrySchema = z
  .object({
    code: diagnosticCodeIdentitySchema,
    title: text.nullable(),
    bodySystem: text,
    sectionCitation: text,
    status: diagnosticCodeStatusSchema,
    appendixBStatus: appendixBStatusSchema,
    operativeSectionStatus: operativeSectionStatusSchema,
    carryingSections: z.array(sectionIdSchema),
    appendixARemovedNotes: z.array(text),
    disposition: text,
    reviewStatus: reviewStatusSchema,
    regulatoryApproval: z.literal("NOT_GRANTED"),
  })
  .strict();

export const crossReferenceOnlyEntrySchema = z
  .object({
    code: diagnosticCodeIdentitySchema,
    identityKind: identityKindSchema,
    sections: z.array(sectionIdSchema),
    origins: z.array(text),
    occurrenceCount: nonNegativeInt,
    excerpt: text,
    appendixARemovedNotes: z.array(text),
    effectiveEndDate: isoDate.nullable(),
    disposition: text,
    reviewStatus: reviewStatusSchema,
    regulatoryApproval: z.literal("NOT_GRANTED"),
  })
  .strict();

export const appendixAContradictionEntrySchema = z
  .object({
    code: diagnosticCodeIdentitySchema,
    sectionCitation: text,
    appendixBTitle: text,
    appendixARemovedNotes: z.array(text),
    disposition: text,
    reviewStatus: reviewStatusSchema,
    regulatoryApproval: z.literal("NOT_GRANTED"),
  })
  .strict();

export const appendixBDuplicateTitleEntrySchema = z
  .object({
    code: diagnosticCodeIdentitySchema,
    titles: z.array(text),
    groups: z.array(text),
    disposition: text,
    reviewStatus: reviewStatusSchema,
    regulatoryApproval: z.literal("NOT_GRANTED"),
  })
  .strict()
  .superRefine((entry, ctx) => {
    if (entry.titles.length < 2) {
      ctx.addIssue({ code: "custom", path: ["titles"], message: "A duplicate-title entry must hold more than one title." });
    }
  });

export const removedIndexRowEntrySchema = z
  .object({
    code: diagnosticCodeIdentitySchema,
    appendixBTitle: text,
    disposition: text,
    reviewStatus: reviewStatusSchema,
    regulatoryApproval: z.literal("NOT_GRANTED"),
  })
  .strict();

/** Section-level code-number evidence: ranges and hyphenated composites. */
export const rangeExpressionEntrySchema = z
  .object({
    expression: z.string().regex(/^\d{4}-\d{4}$/),
    expandedMemberCount: nonNegativeInt,
    membersOutsideTheIndex: z.array(diagnosticCodeIdentitySchema),
    sections: z.array(sectionIdSchema),
  })
  .strict();

export const hyphenatedCompositeEntrySchema = z
  .object({
    composite: z.string().regex(/^\d{4}(?:-\d{4})+(?:-\d)?$/),
    sections: z.array(sectionIdSchema),
  })
  .strict();

export const removedSectionEntrySchema = z
  .object({
    sectionId: sectionIdSchema,
    disposition: text,
    reviewStatus: reviewStatusSchema,
    regulatoryApproval: z.literal("NOT_GRANTED"),
  })
  .strict();

export const checksumFindingSchema = z
  .object({
    sectionId: sectionIdSchema,
    finding: z.enum([
      "MISSING_FROM_TIGER_PIN",
      "PIN_MARKS_SECTION_REMOVED",
      "PIN_HAS_NO_CONTENT_CHECKSUM",
      "CHECKSUM_DIVERGED",
      "REMOVED_IN_PIN_BUT_PRESENT_IN_EDITION",
    ]),
    xmlSha256: hex64.optional(),
    tigerSha256: hex64.optional(),
  })
  .strict();

/**
 * The identity accounting block that closes the canonical identity set
 * (SCF-P1-REG-001): one set, exact set difference in both directions, nothing
 * unaccounted.
 */
export const identityAccountingSchema = z
  .object({
    canonicalIdentityTotal: nonNegativeInt,
    diagnosticCodeIdentities: nonNegativeInt,
    nonCodeArtifactIdentities: z.union([nonNegativeInt, z.array(diagnosticCodeIdentitySchema)]),
    dispositionedIdentityTotal: nonNegativeInt,
    diagnosticCodeRecordTotal: nonNegativeInt,
    duplicateCodeKeys: nonNegativeInt,
    missingCandidates: nonNegativeInt,
    unexplainedExtraIdentities: nonNegativeInt,
    diagnosticIdentitiesWithoutCodeRecord: z.array(diagnosticCodeIdentitySchema),
    bucketsPartitionTheIdentitySet: z.boolean(),
  })
  .strict()
  .superRefine((accounting, ctx) => {
    const nonCodeCount = typeof accounting.nonCodeArtifactIdentities === "number"
      ? accounting.nonCodeArtifactIdentities
      : accounting.nonCodeArtifactIdentities.length;
    if (accounting.diagnosticCodeIdentities + nonCodeCount !== accounting.canonicalIdentityTotal) {
      ctx.addIssue({ code: "custom", message: "The canonical total must equal diagnostic codes plus non-code artifacts." });
    }
    if (accounting.dispositionedIdentityTotal !== accounting.canonicalIdentityTotal) {
      ctx.addIssue({ code: "custom", message: "Every canonical identity must be dispositioned exactly once." });
    }
    if (accounting.missingCandidates > 0 || accounting.unexplainedExtraIdentities > 0) {
      ctx.addIssue({
        code: "custom",
        message: "A non-empty set difference between sources means the identity accounting is not closed.",
      });
    }
    if (
      accounting.diagnosticCodeIdentities
      !== accounting.diagnosticCodeRecordTotal + accounting.diagnosticIdentitiesWithoutCodeRecord.length
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Diagnostic-code identities must equal code records plus identities explicitly reported without one.",
      });
    }
  });

/**
 * The identity accounting block published by `diagnostic-codes.json`.
 *
 * It only publishes the fields it can derive locally: the canonical totals,
 * the code-record total, duplicate keys, and the single non-code artifact.
 * The full accounting (missing candidates, unexplained extras, etc.) is
 * published by the manifest and the reconciliation artifact.
 */
export const diagnosticCodesIdentityAccountingSchema = z
  .object({
    canonicalIdentityTotal: nonNegativeInt,
    diagnosticCodeRecordTotal: nonNegativeInt,
    duplicateCodeKeys: nonNegativeInt,
    nonCodeArtifactIdentities: z.array(diagnosticCodeIdentitySchema),
  })
  .strict()
  .superRefine((accounting, ctx) => {
    if (accounting.canonicalIdentityTotal !== accounting.diagnosticCodeRecordTotal + accounting.nonCodeArtifactIdentities.length) {
      ctx.addIssue({
        code: "custom",
        message: "The canonical total must equal diagnostic code records plus the non-code artifacts listed.",
      });
    }
  });

export const exclusionCountsSchema = z
  .object({
    total: nonNegativeInt,
    approved: nonNegativeInt,
    pending: nonNegativeInt,
    byCategory: z.record(manifestExclusionCategorySchema, nonNegativeInt),
  })
  .strict()
  .superRefine((counts, ctx) => {
    const byCategory = Object.values(counts.byCategory).reduce((sum, value) => sum + value, 0);
    if (byCategory !== counts.total) {
      ctx.addIssue({ code: "custom", path: ["byCategory"], message: "Category counts must sum to the exclusion total." });
    }
    if (counts.approved + counts.pending !== counts.total) {
      ctx.addIssue({ code: "custom", message: "Approved plus pending exclusions must equal the exclusion total." });
    }
  });

export const discoveryBucketsSchema = z
  .object({
    appendixBIndexTotal: nonNegativeInt,
    operativeEvaluatedTotal: nonNegativeInt,
    tigerDevLexicalTotal: nonNegativeInt,
    indexedAndOperative: nonNegativeInt,
    appendixBOnly: nonNegativeInt,
    operativeNotIndexed: nonNegativeInt,
    tigerOnly: nonNegativeInt,
    crossReferenceOnly: nonNegativeInt,
    missingCandidates: nonNegativeInt,
    unexplainedExtraIdentities: nonNegativeInt,
  })
  .strict()
  .superRefine((buckets, ctx) => {
    const partition = buckets.indexedAndOperative + buckets.appendixBOnly + buckets.operativeNotIndexed
      + buckets.tigerOnly + buckets.crossReferenceOnly;
    const universe = buckets.appendixBIndexTotal + buckets.operativeNotIndexed + buckets.tigerOnly + buckets.crossReferenceOnly;
    if (partition !== universe) {
      ctx.addIssue({
        code: "custom",
        message: "The discovery buckets must partition the canonical identity set exactly once.",
      });
    }
  });

/** The `summary` block the manifest and the reconciliation artifact publish. */
export const summaryCountsSchema = z
  .object({
    editionDate: isoDate,
    extractorVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    identities: z.object({ universe: nonNegativeInt, diagnosticCodes: nonNegativeInt, nonCodeArtifacts: nonNegativeInt }).strict(),
    codes: z
      .object({
        total: nonNegativeInt,
        appendixBIndex: nonNegativeInt,
        appendixCCorroboration: nonNegativeInt,
        appendixAamendmentRows: nonNegativeInt,
        operativeEvaluated: nonNegativeInt,
        tableOnlyExtraction: nonNegativeInt,
        citedInProseOrNotes: nonNegativeInt,
        tigerDevLexicalDistinct: nonNegativeInt,
        identityUniverse: nonNegativeInt,
        proseOnlySurfaced: nonNegativeInt,
        active: nonNegativeInt,
        removed: nonNegativeInt,
        transitional: nonNegativeInt,
        conflicting: nonNegativeInt,
      })
      .strict(),
    sources: z
      .object({
        table: nonNegativeInt,
        prose_or_note: nonNegativeInt,
        appendix_b_only: nonNegativeInt,
        tiger_only: nonNegativeInt,
      })
      .strict(),
    effectiveDates: z
      .object({
        evidencedFromPinnedAppendixA: nonNegativeInt,
        unresolvedNoCodeLevelDate: nonNegativeInt,
        unresolvedConflictingAuthorities: nonNegativeInt,
        total: nonNegativeInt,
      })
      .strict(),
    sections: z
      .object({
        total: nonNegativeInt,
        subparts: z.object({ A: nonNegativeInt, B: nonNegativeInt, other: nonNegativeInt }).strict(),
        active: nonNegativeInt,
        removed: nonNegativeInt,
        reserved: nonNegativeInt,
        reservedRanges: nonNegativeInt,
        appendices: nonNegativeInt,
        notes: nonNegativeInt,
        ruleOccurrences: nonNegativeInt,
        sectionsWithSpecialRules: nonNegativeInt,
      })
      .strict(),
    checksumVerification: z.object({ findings: nonNegativeInt, divergences: nonNegativeInt }).strict(),
  })
  .strict()
  .superRefine((summary, ctx) => {
    const { codes, sources, effectiveDates, sections } = summary;
    if (codes.active + codes.removed + codes.transitional + codes.conflicting !== codes.total) {
      ctx.addIssue({ code: "custom", path: ["codes"], message: "Code status counts must sum to the code total." });
    }
    if (sources.table + sources.prose_or_note + sources.appendix_b_only + sources.tiger_only !== codes.total) {
      ctx.addIssue({ code: "custom", path: ["sources"], message: "Extraction-source counts must sum to the code total." });
    }
    if (
      effectiveDates.evidencedFromPinnedAppendixA + effectiveDates.unresolvedNoCodeLevelDate
        + effectiveDates.unresolvedConflictingAuthorities !== effectiveDates.total
    ) {
      ctx.addIssue({ code: "custom", path: ["effectiveDates"], message: "Effective-date counts must sum to the code total." });
    }
    if (sections.active + sections.removed !== sections.total) {
      ctx.addIssue({ code: "custom", path: ["sections"], message: "Section status counts must sum to the section total." });
    }
    if (sections.subparts.A + sections.subparts.B + sections.subparts.other !== sections.total) {
      ctx.addIssue({ code: "custom", path: ["sections"], message: "Subpart counts must sum to the section total." });
    }
    if (summary.identities.diagnosticCodes + summary.identities.nonCodeArtifacts !== summary.identities.universe) {
      ctx.addIssue({ code: "custom", path: ["identities"], message: "The identity universe must equal codes plus non-code artifacts." });
    }
  });

export const sectionStatusSchema = z.enum(["active", "removed", "reserved"]);

const provisioningDetailSchema = z
  .object({
    kind: z.enum(["committed-compressed-fixture", "pinned-working-copy"]),
    path: text,
    compression: z.enum(["gzip", "none"]),
    gzBytes: nonNegativeInt,
    gzSha256: hex64,
    verification: text,
  })
  .strict();

/**
 * The `source` block of the manifest. The builder mirrors the provisioning record
 * inside `source`; the mirror is declared here rather than hidden, and the
 * invariants require the two copies to describe the same bytes — a manifest that
 * disagrees with itself is rejected.
 */
export const part4SourceBlockSchema = z
  .object({
    xmlSha256: hex64,
    xmlBytes: nonNegativeInt,
    provisioning: z
      .object({
        xmlSha256: hex64,
        xmlBytes: nonNegativeInt,
        provisioning: provisioningDetailSchema,
        networkFetchPolicy: text,
        retrievedAtUtc: isoTimestamp.nullable(),
        retrievalNote: text.nullable(),
      })
      .strict(),
    retrievedAtUtc: isoTimestamp.nullable(),
    retrievalNote: text.nullable(),
    workingCopy: text,
  })
  .strict()
  .superRefine((source, ctx) => {
    if (source.provisioning.xmlSha256 !== source.xmlSha256) {
      ctx.addIssue({ code: "custom", path: ["provisioning", "xmlSha256"], message: "The mirrored source digest must equal the published one." });
    }
    if (source.provisioning.xmlBytes !== source.xmlBytes) {
      ctx.addIssue({ code: "custom", path: ["provisioning", "xmlBytes"], message: "The mirrored source length must equal the published one." });
    }
    if (source.provisioning.provisioning.path.includes("tmp/")) {
      ctx.addIssue({
        code: "custom",
        path: ["provisioning", "provisioning", "path"],
        message: "A committed artifact may not depend on a gitignored working copy (SCF-P1-REG-006).",
      });
    }
    if (!/no network/i.test(source.provisioning.networkFetchPolicy)) {
      ctx.addIssue({
        code: "custom",
        path: ["provisioning", "networkFetchPolicy"],
        message: "The manifest must state the no-network policy for the pinned source.",
      });
    }
  });

export const part4EditionBlockSchema = z
  .object({
    title: z.literal(38),
    chapter: z.literal("I"),
    part: z.literal(4),
    date: isoDate,
    publisher: z.literal("ecfr"),
    legalEditionStatus: z.literal("authoritative-unofficial"),
    note: text,
    sourceUrls: z
      .object({
        humanReadable: z.string().url(),
        fullXml: z.string().url(),
        structure: z.string().url(),
        versions: z.string().url(),
        titles: z.string().url(),
        corrections: z.string().url(),
      })
      .strict()
      .superRefine((urls, ctx) => {
        if (!urls.fullXml.includes("2026-12-11") && !/\/full\/\d{4}-\d{2}-\d{2}\//.test(urls.fullXml)) {
          ctx.addIssue({ code: "custom", path: ["fullXml"], message: "The full-XML source URL must name the pinned edition date." });
        }
      }),
  })
  .strict();

export const part4TigerPinBlockSchema = z
  .object({
    editionDate: isoDate,
    serviceId: text,
    table: z.literal("scf_ecfr_title38_dev.latest_section_status"),
    access: text,
    probeWindow: z.object({ earliest: postgresTimestamp, latest: postgresTimestamp }).strict(),
    counts: z
      .object({
        sections: nonNegativeInt,
        active: nonNegativeInt,
        removed: nonNegativeInt,
        removedSectionIds: z.array(sectionIdSchema),
        sectionsWithDiagnosticCodes: nonNegativeInt,
        diagnosticCodeOccurrences: nonNegativeInt,
        distinctDiagnosticCodes: nonNegativeInt,
        sectionsWithContentChecksum: nonNegativeInt,
      })
      .strict(),
  })
  .strict()
  .superRefine((pin, ctx) => {
    if (pin.counts.active + pin.counts.removed !== pin.counts.sections) {
      ctx.addIssue({ code: "custom", path: ["counts"], message: "Pinned section status counts must sum to the section total." });
    }
    if (pin.counts.removed !== pin.counts.removedSectionIds.length) {
      ctx.addIssue({ code: "custom", path: ["counts", "removedSectionIds"], message: "Every removed pinned section must be named." });
    }
    if (!/SELECT-only/i.test(pin.access)) {
      ctx.addIssue({
        code: "custom",
        path: ["access"],
        message: "The pinned DEV inventory must be recorded as a SELECT-only snapshot.",
      });
    }
  });

const manifestAccountingSchema = z
  .object({
    canonicalIdentityTotal: nonNegativeInt,
    diagnosticCodeIdentities: nonNegativeInt,
    nonCodeArtifactIdentities: nonNegativeInt,
    dispositionedIdentityTotal: nonNegativeInt,
    diagnosticCodeRecordTotal: nonNegativeInt,
    duplicateCodeKeys: nonNegativeInt,
    missingCandidates: nonNegativeInt,
    unexplainedExtraIdentities: nonNegativeInt,
    diagnosticIdentitiesWithoutCodeRecord: z.array(diagnosticCodeIdentitySchema),
    bucketsPartitionTheIdentitySet: z.boolean(),
    unresolvedIdentities: z.array(diagnosticCodeIdentitySchema),
    crossArtifactTotals: z
      .object({
        manifestCodeRecords: nonNegativeInt,
        diagnosticCodesArtifactRecords: nonNegativeInt,
        reconciliationCanonicalIdentities: nonNegativeInt,
        reconciliationDispositions: nonNegativeInt,
      })
      .strict(),
  })
  .strict()
  .superRefine((accounting, ctx) => {
    if (!accounting.bucketsPartitionTheIdentitySet) {
      ctx.addIssue({ code: "custom", path: ["bucketsPartitionTheIdentitySet"], message: "The discovery buckets must partition the identity set." });
    }
    if (accounting.unresolvedIdentities.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["unresolvedIdentities"],
        message: "A committed manifest may not publish unresolved identities (SCF-P1-REG-001).",
      });
    }
    const { manifestCodeRecords, diagnosticCodesArtifactRecords, reconciliationCanonicalIdentities, reconciliationDispositions } = accounting.crossArtifactTotals;
    if (manifestCodeRecords !== diagnosticCodesArtifactRecords) {
      ctx.addIssue({
        code: "custom",
        path: ["crossArtifactTotals"],
        message: "The manifest and the diagnostic-codes artifact must agree on the code-record total.",
      });
    }
    if (reconciliationCanonicalIdentities !== reconciliationDispositions) {
      ctx.addIssue({
        code: "custom",
        path: ["crossArtifactTotals"],
        message: "The reconciliation's canonical identities must equal its dispositions (the non-code artifact is included in both).",
      });
    }
    if (accounting.diagnosticCodeRecordTotal !== manifestCodeRecords) {
      ctx.addIssue({
        code: "custom",
        path: ["diagnosticCodeRecordTotal"],
        message: "The manifest code-record total must match the code inventory it summarizes.",
      });
    }
  });

const manifestVerificationSchema = z
  .object({
    reviewStatus: reviewStatusSchema,
    regulatoryApproval: z.literal("NOT_GRANTED"),
    qualifiedReviewerRecorded: z.boolean(),
    effectiveDates: z
      .object({
        evidencedFromPinnedAppendixA: nonNegativeInt,
        unresolvedNoCodeLevelDate: nonNegativeInt,
        unresolvedConflictingAuthorities: nonNegativeInt,
        total: nonNegativeInt,
        note: text,
      })
      .strict(),
    approvedExclusions: nonNegativeInt,
    pendingExclusions: nonNegativeInt,
    exclusionsByCategory: z.record(manifestExclusionCategorySchema, nonNegativeInt),
    pendingRegulatoryDecisions: nonNegativeInt,
    pendingRegulatoryDecisionsBasis: text,
    removedSectionIdentities: nonNegativeInt,
  })
  .strict()
  .superRefine((verification, ctx) => {
    if (verification.approvedExclusions > 0 && !verification.qualifiedReviewerRecorded) {
      ctx.addIssue({
        code: "custom",
        path: ["approvedExclusions"],
        message: "No exclusion may be recorded as approved without a qualified reviewer (SCF-P1-REG-002).",
      });
    }
    if (verification.pendingRegulatoryDecisions < verification.pendingExclusions) {
      ctx.addIssue({
        code: "custom",
        path: ["pendingRegulatoryDecisions"],
        message: "Every pending exclusion is also a pending regulatory decision.",
      });
    }
    const byCategory = Object.values(verification.exclusionsByCategory).reduce((sum, value) => sum + value, 0);
    if (byCategory !== verification.pendingExclusions + verification.approvedExclusions) {
      ctx.addIssue({
        code: "custom",
        path: ["exclusionsByCategory"],
        message: "Category counts must reconcile with the pending and approved exclusion totals.",
      });
    }
  });

const extractionCoverageSchema = z
  .object({
    notesCaptured: nonNegativeInt,
    specialRuleOccurrencesCaptured: nonNegativeInt,
    sectionsWithSpecialRulesCaptured: nonNegativeInt,
    coverageClass: z.literal("PRELIMINARY_DISCOVERY_NOT_COMPLETE_EXTRACTION"),
    claim: text,
    method: z.array(text).min(3),
    knownLimitations: z.array(text).min(4),
    reviewStatus: reviewStatusSchema,
  })
  .strict();

/** `manifest.json`. */
export const part4ManifestSchema = z
  .object({
    schemaVersion: z.literal(PART4_ARTIFACT_SCHEMA_VERSION),
    artifact: z.literal("ecfr-part4-manifest"),
    edition: part4EditionBlockSchema,
    source: part4SourceBlockSchema,
    tigerDevPin: part4TigerPinBlockSchema,
    extractor: z.object({ version: z.string().regex(/^\d+\.\d+\.\d+$/), script: text }).strict(),
    counts: summaryCountsSchema,
    sectionChecksums: z
      .array(z.object({ sectionId: sectionIdSchema, status: sectionStatusSchema, contentSha256: hex64.nullable(), metadataSha256: hex64 }).strict()),
    appendixChecksums: z.array(z.object({ appendixId: text, contentSha256: hex64 }).strict()),
    inventoryAccountingCompleteness: manifestAccountingSchema,
    regulatoryVerificationCompleteness: manifestVerificationSchema,
    extractionCoverage: extractionCoverageSchema,
    regulatoryApproval: z.literal("NOT_GRANTED"),
    reviewStatus: reviewStatusSchema,
  })
  .strict()
  .superRefine((manifest, ctx) => {
    if (manifest.edition.date !== manifest.counts.editionDate) {
      ctx.addIssue({ code: "custom", path: ["counts", "editionDate"], message: "Counts must be reported for the pinned edition date." });
    }
    if (manifest.tigerDevPin.editionDate !== manifest.edition.date) {
      ctx.addIssue({ code: "custom", path: ["tigerDevPin", "editionDate"], message: "The DEV pin must be taken for the same edition as the XML." });
    }
    if (manifest.counts.checksumVerification.divergences > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["counts", "checksumVerification"],
        message: "A committed manifest may not publish a section whose content digest diverges from its pinned DEV row.",
      });
    }
    if (manifest.counts.codes.total !== manifest.inventoryAccountingCompleteness.diagnosticCodeRecordTotal) {
      ctx.addIssue({ code: "custom", path: ["counts", "codes"], message: "Published code totals must agree inside one manifest." });
    }
    if (manifest.counts.sections.total !== manifest.sectionChecksums.length) {
      ctx.addIssue({ code: "custom", path: ["sectionChecksums"], message: "Every section must publish its checksum row." });
    }
  });

/** A diagnostic-code token as it can appear in section text: a code, or a
 *  hyphenated composite built from codes (38 CFR 4.27). */
export const diagnosticCodeTokenSchema = z.string().regex(/^[5-9]\d{3}(?:-\d{3,4}){0,2}$/);

const effectiveDateModelSchema = z
  .object({
    fields: z.array(text).min(7),
    verificationStatuses: z.array(effectiveDateVerificationStatusSchema).min(3).max(3),
    authorities: z.object({ code: text, section: text }).strict(),
    counts: z
      .object({
        evidencedFromPinnedAppendixA: nonNegativeInt,
        unresolvedNoCodeLevelDate: nonNegativeInt,
        unresolvedConflictingAuthorities: nonNegativeInt,
        total: nonNegativeInt,
      })
      .strict(),
    applicabilityDatePolicy: text,
    note: text,
  })
  .strict()
  .superRefine((model, ctx) => {
    const required = ["effectiveStartDate", "effectiveEndDate", "applicabilityDate", "effectiveDateAuthority"];
    for (const field of required) {
      if (!model.fields.includes(field)) {
        ctx.addIssue({ code: "custom", path: ["fields"], message: `The effective-date model must declare ${field}.` });
      }
    }
    if (model.fields.includes("effectiveDate")) {
      ctx.addIssue({
        code: "custom",
        path: ["fields"],
        message: "The retired derived `effectiveDate` field may not return (SCF-P1-REG-003).",
      });
    }
    const total = model.counts.evidencedFromPinnedAppendixA + model.counts.unresolvedNoCodeLevelDate + model.counts.unresolvedConflictingAuthorities;
    if (total !== model.counts.total) {
      ctx.addIssue({ code: "custom", path: ["counts"], message: "Effective-date verification counts must sum to the code total." });
    }
  });

/** `diagnostic-codes.json` — the authoritative code inventory. */
export const part4DiagnosticCodesArtifactSchema = z
  .object({
    schemaVersion: z.literal(PART4_ARTIFACT_SCHEMA_VERSION),
    artifact: z.literal("ecfr-part4-diagnostic-codes"),
    editionDate: isoDate,
    sourceXmlSha256: hex64,
    appendixASha256: hex64,
    appendixBSha256: hex64,
    appendixCSha256: hex64,
    extractorVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    identityAccounting: diagnosticCodesIdentityAccountingSchema,
    effectiveDateModel: effectiveDateModelSchema,
    counts: z
      .object({
        total: nonNegativeInt,
        active: nonNegativeInt,
        removed: nonNegativeInt,
        transitional: nonNegativeInt,
        conflicting: nonNegativeInt,
      })
      .strict(),
    codes: z.array(diagnosticCodeRecordSchema).min(1),
  })
  .strict()
  .superRefine((artifact, ctx) => {
    if (artifact.codes.length !== artifact.counts.total) {
      ctx.addIssue({ code: "custom", path: ["codes"], message: "The published totals must equal the number of code records." });
    }
    const statuses = { active: 0, removed: 0, transitional: 0, conflicting: 0 };
    const identities = new Set<string>();
    for (const record of artifact.codes) {
      statuses[record.status] += 1;
      if (identities.has(record.code)) {
        ctx.addIssue({ code: "custom", path: ["codes"], message: `Duplicate code record for ${record.code}.` });
      }
      identities.add(record.code);
    }
    for (const status of Object.keys(statuses) as Array<keyof typeof statuses>) {
      if (statuses[status] !== artifact.counts[status]) {
        ctx.addIssue({ code: "custom", path: ["counts", status], message: `Published ${status} total does not match the records.` });
      }
    }
    if (artifact.identityAccounting.diagnosticCodeRecordTotal !== artifact.codes.length) {
      ctx.addIssue({ code: "custom", path: ["identityAccounting"], message: "Identity accounting must count the records it publishes." });
    }
    if (artifact.effectiveDateModel.counts.total !== artifact.codes.length) {
      ctx.addIssue({ code: "custom", path: ["effectiveDateModel"], message: "The effective-date model must cover every code record." });
    }
  });

/** `section-and-rule-inventory.json`. */
export const part4SectionInventoryArtifactSchema = z
  .object({
    schemaVersion: z.literal(PART4_ARTIFACT_SCHEMA_VERSION),
    artifact: z.literal("ecfr-part4-section-and-rule-inventory"),
    editionDate: isoDate,
    sourceXmlSha256: hex64,
    extractorVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    counts: z
      .object({
        sections: nonNegativeInt,
        subpartA: nonNegativeInt,
        subpartB: nonNegativeInt,
        active: nonNegativeInt,
        removed: nonNegativeInt,
        reserved: nonNegativeInt,
        appendices: nonNegativeInt,
        notes: nonNegativeInt,
        specialRuleOccurrences: nonNegativeInt,
      })
      .strict(),
    coverage: extractionCoverageSchema,
    sections: z
      .array(z
        .object({
          sectionId: sectionIdSchema,
          citation: text,
          heading: text,
          status: sectionStatusSchema,
          subpart: z.enum(["A", "B", "other"]),
          subjectGroup: text.nullable(),
          amendmentDate: isoDate,
          issueDate: isoDate,
          versionCount: nonNegativeInt,
          substantive: z.boolean(),
          correctionCount: nonNegativeInt,
          latestCorrectionDate: isoDate.nullable(),
          presentInEditionXml: z.boolean(),
          reservedLabel: z.boolean(),
          contentSha256: hex64.nullable(),
          metadataSha256: hex64,
          kbReferenceCount: nonNegativeInt,
          lexicalDiagnosticCodes: z.array(diagnosticCodeTokenSchema),
          rules: z.array(specialRuleSchema),
          notes: z
            .array(z.object({ origin: z.enum(["rating_table", "section_prose"]), text: text }).strict()),
          sourceLocator: text,
          reviewStatus: reviewStatusSchema,
          regulatoryApproval: z.literal("NOT_GRANTED"),
        })
        .strict()
        .superRefine((section, ctx) => {
          if (section.status === "removed" && section.contentSha256 !== null) {
            ctx.addIssue({
              code: "custom",
              path: ["contentSha256"],
              message: "A removed section publishes no content digest; its absence is the record.",
            });
          }
          if (new Set(section.rules).size !== section.rules.length) {
            ctx.addIssue({ code: "custom", path: ["rules"], message: "A section is counted once per named rule." });
          }
        }))
      .min(1),
    reservedRanges: z
      .array(z
        .object({
          rangeId: z.string().regex(/^4\.\d+[a-z]?-4\.\d+[a-z]?$/),
          heading: text,
          status: z.literal("reserved"),
          contentSha256: hex64,
        })
        .strict()),
    appendices: z
      .array(z
        .object({
          appendixId: text,
          citation: text,
          heading: text,
          status: sectionStatusSchema,
          sourceLocator: text,
          contentSha256: hex64,
          reviewStatus: reviewStatusSchema,
          regulatoryApproval: z.literal("NOT_GRANTED"),
        })
        .strict())
      .superRefine((appendices, ctx) => {
        const ids = new Set(appendices.map((entry) => entry.appendixId));
        if (ids.size !== appendices.length) {
          ctx.addIssue({ code: "custom", message: "Each appendix must appear once." });
        }
        for (const required of ["Appendix A to Part 4", "Appendix B to Part 4", "Appendix C to Part 4"]) {
          if (!ids.has(required)) {
            ctx.addIssue({ code: "custom", message: `The pinned edition must publish ${required}.` });
          }
        }
      }),
  })
  .strict()
  .superRefine((artifact, ctx) => {
    const { counts } = artifact;
    if (artifact.sections.length !== counts.sections) {
      ctx.addIssue({ code: "custom", path: ["sections"], message: "Published section totals must equal the rows." });
    }
    let active = 0;
    let removed = 0;
    let subpartA = 0;
    let subpartB = 0;
    let notes = 0;
    let ruleOccurrences = 0;
    for (const section of artifact.sections) {
      if (section.status === "active") active += 1;
      if (section.status === "removed") removed += 1;
      if (section.subpart === "A") subpartA += 1;
      if (section.subpart === "B") subpartB += 1;
      notes += section.notes.length;
      ruleOccurrences += section.rules.length;
    }
    if (active !== counts.active || removed !== counts.removed) {
      ctx.addIssue({ code: "custom", path: ["counts"], message: "Section status totals must match the published rows." });
    }
    if (subpartA !== counts.subpartA || subpartB !== counts.subpartB) {
      ctx.addIssue({ code: "custom", path: ["counts"], message: "Subpart totals must match the published rows." });
    }
    if (notes !== counts.notes || ruleOccurrences !== counts.specialRuleOccurrences) {
      ctx.addIssue({
        code: "custom",
        path: ["counts"],
        message: "Note and rule totals must match what the artifact actually publishes.",
      });
    }
    if (artifact.coverage.notesCaptured !== counts.notes) {
      ctx.addIssue({ code: "custom", path: ["coverage"], message: "Coverage must report the notes the artifact carries." });
    }
  });

/** `reconciliation-anomalies.json` — one disposition for every canonical identity. */
export const part4ReconciliationArtifactSchema = z
  .object({
    schemaVersion: z.literal(PART4_ARTIFACT_SCHEMA_VERSION),
    artifact: z.literal("ecfr-part4-reconciliation-anomalies"),
    editionDate: isoDate,
    extractorVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    identityAccounting: identityAccountingSchema,
    buckets: discoveryBucketsSchema,
    identityDispositions: z.array(identityDispositionRecordSchema).min(1),
    exclusionRecords: z.array(exclusionRecordSchema),
    exclusionCounts: exclusionCountsSchema,
    appendixBOnly: z.array(codeAnomalyEntrySchema),
    operativeNotIndexed: z.array(codeAnomalyEntrySchema),
    tigerOnly: z.array(codeAnomalyEntrySchema),
    crossReferenceOnly: z.array(crossReferenceOnlyEntrySchema),
    appendixBDuplicateTitles: z.array(appendixBDuplicateTitleEntrySchema),
    appendixAContradictions: z.array(appendixAContradictionEntrySchema),
    removedStillIndexedInAppendixB: z.array(removedIndexRowEntrySchema),
    rangeExpressions: z.array(rangeExpressionEntrySchema),
    hyphenatedComposites: z.array(hyphenatedCompositeEntrySchema),
    removedSections: z.array(removedSectionEntrySchema),
    checksumFindings: z.array(checksumFindingSchema),
    unresolvedIdentities: z.array(diagnosticCodeIdentitySchema),
    summary: summaryCountsSchema,
  })
  .strict()
  .superRefine((artifact, ctx) => {
    const dispositions = artifact.identityDispositions;
    if (dispositions.length !== artifact.identityAccounting.canonicalIdentityTotal) {
      ctx.addIssue({
        code: "custom",
        path: ["identityDispositions"],
        message: "Every canonical identity must carry exactly one disposition row.",
      });
    }
    const identities = new Set(dispositions.map((entry) => entry.candidateIdentity));
    if (identities.size !== dispositions.length) {
      ctx.addIssue({ code: "custom", path: ["identityDispositions"], message: "One identity may not be dispositioned twice." });
    }
    if (artifact.unresolvedIdentities.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["unresolvedIdentities"],
        message: "A committed reconciliation artifact may not publish unresolved identities (SCF-P1-REG-001).",
      });
    }
    const excluded = new Set(dispositions.filter((entry) => entry.status !== "active").map((entry) => entry.candidateIdentity));
    const recorded = new Set(artifact.exclusionRecords.map((entry) => entry.candidateIdentity));
    const missing = [...excluded].filter((identity) => !recorded.has(identity));
    const extra = [...recorded].filter((identity) => !excluded.has(identity));
    if (missing.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["exclusionRecords"],
        message: `Identities excluded without an explicit exclusion record: ${missing.join(", ")} (SCF-P1-REG-002).`,
      });
    }
    if (extra.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["exclusionRecords"],
        message: `Exclusion records for identities the disposition set does not exclude: ${extra.join(", ")}.`,
      });
    }
    if (artifact.exclusionRecords.length !== artifact.exclusionCounts.total) {
      ctx.addIssue({ code: "custom", path: ["exclusionCounts"], message: "Exclusion totals must match the published records." });
    }
    const approved = artifact.exclusionRecords.filter((entry) => entry.approvalDecision === "APPROVED").length;
    if (approved !== artifact.exclusionCounts.approved) {
      ctx.addIssue({ code: "custom", path: ["exclusionCounts", "approved"], message: "Approved exclusions must match the records." });
    }
    if (artifact.summary.codes.total !== artifact.identityAccounting.diagnosticCodeRecordTotal) {
      ctx.addIssue({ code: "custom", path: ["summary"], message: "The summary must report the same code total as the identity accounting." });
    }
    for (const bucket of [artifact.appendixBOnly, artifact.operativeNotIndexed, artifact.tigerOnly]) {
      for (const entry of bucket) {
        if (!identities.has(entry.code)) {
          ctx.addIssue({ code: "custom", message: `Bucket code ${entry.code} is absent from the disposition set.` });
        }
      }
    }
    if (artifact.crossReferenceOnly.length !== artifact.buckets.crossReferenceOnly) {
      ctx.addIssue({ code: "custom", path: ["crossReferenceOnly"], message: "Bucket counts must match the published rows." });
    }
  });

/** `source-provenance.json` — how the pinned edition was obtained and verified. */
export const part4SourceProvenanceSchema = z
  .object({
    schemaVersion: z.literal(PART4_SOURCE_PROVENANCE_SCHEMA_VERSION),
    artifact: z.literal("ecfr-part4-source-provenance"),
    editionDate: isoDate,
    publisher: z.literal("ecfr"),
    legalEditionStatus: z.literal("authoritative-unofficial"),
    publisherNote: text,
    requestedAtUtc: isoTimestamp,
    retrievedAtUtc: isoTimestamp,
    retrievalNote: text,
    sourceUrl: z.string().url(),
    equivalentUrls: z.array(z.string().url()).min(1),
    supportingEndpoints: z
      .object({
        structure: z
          .object({ url: z.string().url(), bytes: nonNegativeInt, sha256: hex64, usedFor: text })
          .strict(),
        versions: z
          .object({ url: z.string().url(), bytes: nonNegativeInt, sha256: hex64, usedFor: text })
          .strict(),
        titles: z.string().url(),
        corrections: z.string().url(),
      })
      .strict(),
    currencyAtRetrieval: z
      .object({
        title38UpToDateAsOfLive: isoDate,
        title38LatestAmendedOn: isoDate,
        pinnedEditionDate: isoDate,
        pinRationale: text,
      })
      .strict(),
    cachePath: text,
    cachePolicy: text,
    xmlBytes: nonNegativeInt,
    xmlSha256: hex64,
    localFixture: z
      .object({
        path: text,
        compression: z.literal("gzip"),
        gzBytes: nonNegativeInt,
        gzSha256: hex64,
        xmlBytes: nonNegativeInt,
        xmlSha256: hex64,
        verification: text,
        offlinePolicy: text,
      })
      .strict()
      .superRefine((fixture, ctx) => {
        if (fixture.xmlSha256 === fixture.gzSha256) {
          ctx.addIssue({ code: "custom", path: ["gzSha256"], message: "A compressed fixture cannot share the digest of its contents." });
        }
        if (!/clean checkout|offline|never reach the network/i.test(fixture.offlinePolicy)) {
          ctx.addIssue({
            code: "custom",
            path: ["offlinePolicy"],
            message: "The fixture must state the offline rebuild policy (SCF-P1-REG-006).",
          });
        }
        if (!fixture.path.startsWith("data/")) {
          ctx.addIssue({
            code: "custom",
            path: ["path"],
            message: "The controlled source must live under data/, not a gitignored working directory.",
          });
        }
      }),
    verification: z
      .object({
        expectedSectionCount: nonNegativeInt,
        expectedRemovedSectionIds: z.array(sectionIdSchema),
        expectedEditionDateSource: text,
        tigerDevPinFile: text,
      })
      .strict(),
  })
  .strict()
  .superRefine((provenance, ctx) => {
    if (provenance.localFixture.xmlSha256 !== provenance.xmlSha256) {
      ctx.addIssue({ code: "custom", path: ["localFixture", "xmlSha256"], message: "The fixture must contain exactly the bytes the provenance pins." });
    }
    if (provenance.localFixture.xmlBytes !== provenance.xmlBytes) {
      ctx.addIssue({ code: "custom", path: ["localFixture", "xmlBytes"], message: "The fixture length must equal the pinned length." });
    }
    if (!/fixture/i.test(provenance.cachePolicy)) {
      ctx.addIssue({
        code: "custom",
        path: ["cachePolicy"],
        message: "The cache policy must name the committed fixture as the offline source (SCF-P1-REG-006).",
      });
    }
    if (!provenance.sourceUrl.includes(provenance.editionDate)) {
      ctx.addIssue({ code: "custom", path: ["sourceUrl"], message: "The source URL must name the pinned edition date." });
    }
  });

export type Part4Manifest = z.infer<typeof part4ManifestSchema>;
export type Part4DiagnosticCodesArtifact = z.infer<typeof part4DiagnosticCodesArtifactSchema>;
export type Part4SectionInventoryArtifact = z.infer<typeof part4SectionInventoryArtifactSchema>;
export type Part4ReconciliationArtifact = z.infer<typeof part4ReconciliationArtifactSchema>;
export type Part4SourceProvenance = z.infer<typeof part4SourceProvenanceSchema>;
export type Part4DiagnosticCodeRecord = z.infer<typeof diagnosticCodeRecordSchema>;
export type Part4ExclusionRecord = z.infer<typeof exclusionRecordSchema>;
export type Part4EffectiveDateRecord = z.infer<typeof effectiveDateRecordSchema>;
export type Part4IdentityDispositionRecord = z.infer<typeof identityDispositionRecordSchema>;

export type Part4ArtifactValidationIssue = { artifact: string; path: string; message: string };
export type Part4ArtifactValidationResult = {
  ok: boolean;
  checkedArtifacts: string[];
  issues: Part4ArtifactValidationIssue[];
};

function issuesFor(artifact: string, result: z.ZodSafeParseResult<unknown>): Part4ArtifactValidationIssue[] {
  if (result.success) return [];
  return result.error.issues.map((issue: z.ZodIssue) => ({
    artifact,
    path: issue.path.length > 0 ? issue.path.join(".") : artifact,
    message: issue.message,
  }));
}

export type Part4ArtifactSetInput = {
  manifest: unknown;
  diagnosticCodes: unknown;
  sectionInventory: unknown;
  reconciliation: unknown;
  sourceProvenance: unknown;
};

/**
 * Validates every Step 4A artifact against its strict schema, then checks the
 * cross-artifact promises the inventory publishes: one edition, one source digest,
 * one extractor version, one identity total, one exclusion ledger.
 */
export function validatePart4ArtifactSet(input: Part4ArtifactSetInput): Part4ArtifactValidationResult {
  const pairs: Array<[string, unknown, z.ZodType]> = [
    ["manifest.json", input.manifest, part4ManifestSchema],
    ["diagnostic-codes.json", input.diagnosticCodes, part4DiagnosticCodesArtifactSchema],
    ["section-and-rule-inventory.json", input.sectionInventory, part4SectionInventoryArtifactSchema],
    ["reconciliation-anomalies.json", input.reconciliation, part4ReconciliationArtifactSchema],
    ["source-provenance.json", input.sourceProvenance, part4SourceProvenanceSchema],
  ];
  const issues: Part4ArtifactValidationIssue[] = [];
  const parsed = new Map<string, unknown>();
  for (const [artifact, value, schema] of pairs) {
    const result = schema.safeParse(value);
    issues.push(...issuesFor(artifact, result));
    if (result.success) parsed.set(artifact, result.data);
  }
  if (issues.length > 0) return { ok: false, checkedArtifacts: pairs.map(([name]) => name), issues };

  const manifest = parsed.get("manifest.json") as Part4Manifest;
  const codesArtifact = parsed.get("diagnostic-codes.json") as Part4DiagnosticCodesArtifact;
  const sectionArtifact = parsed.get("section-and-rule-inventory.json") as Part4SectionInventoryArtifact;
  const reconciliation = parsed.get("reconciliation-anomalies.json") as Part4ReconciliationArtifact;
  const provenance = parsed.get("source-provenance.json") as Part4SourceProvenance;
  const push = (artifact: string, path: string, message: string) => issues.push({ artifact, path, message });

  const editionDates = [manifest.edition.date, codesArtifact.editionDate, sectionArtifact.editionDate, reconciliation.editionDate, provenance.editionDate];
  if (new Set(editionDates).size !== 1) {
    push("manifest.json", "edition.date", `The artifacts disagree about the edition: ${editionDates.join(", ")}.`);
  }
  const extractorVersions = [manifest.extractor.version, codesArtifact.extractorVersion, sectionArtifact.extractorVersion, reconciliation.extractorVersion];
  if (new Set(extractorVersions).size !== 1) {
    push("manifest.json", "extractor.version", `The artifacts disagree about the extractor: ${extractorVersions.join(", ")}.`);
  }
  const sourceDigests = [manifest.source.xmlSha256, codesArtifact.sourceXmlSha256, sectionArtifact.sourceXmlSha256];
  if (sourceDigests.some((digest) => digest !== provenance.xmlSha256)) {
    push("source-provenance.json", "xmlSha256", `A published artifact does not name the pinned source digest: ${sourceDigests.join(", ")}.`);
  }
  if (manifest.counts.codes.total !== codesArtifact.codes.length) {
    push("manifest.json", "counts.codes.total", "The manifest total does not match the code inventory.");
  }
  if (manifest.counts.sections.total !== sectionArtifact.sections.length) {
    push("manifest.json", "counts.sections.total", "The manifest total does not match the section inventory.");
  }
  if (manifest.counts.sections.notes !== reconciliation.summary.sections.notes) {
    push("reconciliation-anomalies.json", "summary.sections.notes", "Note totals disagree between artifacts.");
  }
  if (reconciliation.summary.codes.total !== codesArtifact.counts.total) {
    push("reconciliation-anomalies.json", "summary.codes.total", "Code totals disagree between artifacts.");
  }
  if (manifest.regulatoryVerificationCompleteness.pendingExclusions !== reconciliation.exclusionRecords.length) {
    push("manifest.json", "regulatoryVerificationCompleteness.pendingExclusions", "The manifest must publish every exclusion record.");
  }

  for (const [category, count] of Object.entries(manifest.regulatoryVerificationCompleteness.exclusionsByCategory)) {
    const catKey = category as keyof typeof reconciliation.exclusionCounts.byCategory;
    if (reconciliation.exclusionCounts.byCategory[catKey] !== count) {
      push("manifest.json", `regulatoryVerificationCompleteness.exclusionsByCategory.${category}`, "Exclusion category counts disagree.");
    }
  }
  for (const key of ["evidencedFromPinnedAppendixA", "unresolvedNoCodeLevelDate", "unresolvedConflictingAuthorities", "total"] as const) {
    if (codesArtifact.effectiveDateModel.counts[key] !== manifest.regulatoryVerificationCompleteness.effectiveDates[key]) {
      push("diagnostic-codes.json", `effectiveDateModel.counts.${key}`, "Effective-date counts disagree between artifacts.");
    }
  }
  const codeIdentities = new Set(codesArtifact.codes.map((record) => record.code));
  for (const record of reconciliation.exclusionRecords) {
    const codeRecord = codesArtifact.codes.find((entry) => entry.code === record.candidateIdentity);
    if (codeRecord && codeRecord.status === "active") {
      push("reconciliation-anomalies.json", "exclusionRecords", `An active code carries an exclusion record: ${record.candidateIdentity}.`);
    }
    if (record.status === "non_code_artifact" && codeIdentities.has(record.candidateIdentity)) {
      push("reconciliation-anomalies.json", "exclusionRecords", `A non-code artifact also has a code record: ${record.candidateIdentity}.`);
    }
  }
  const removedSectionIds = reconciliation.removedSections.map((entry) => entry.sectionId).sort();
  const pinnedRemoved = [...manifest.tigerDevPin.counts.removedSectionIds].sort();
  if (JSON.stringify(removedSectionIds) !== JSON.stringify(pinnedRemoved)) {
    push("reconciliation-anomalies.json", "removedSections", "Removed sections must match the pinned DEV rows.");
  }
  return { ok: issues.length === 0, checkedArtifacts: pairs.map(([name]) => name), issues };
}

export function formatPart4ValidationIssues(result: Part4ArtifactValidationResult): string {
  return result.issues.map((issue) => `${issue.artifact} ${issue.path}: ${issue.message}`).join("\n");
}
