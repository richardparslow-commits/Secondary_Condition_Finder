/**
 * Phase 1 Step 4A — reusable five-layer diagnostic-code validator (SCF-P1-REG-004).
 *
 * The `[5-9]\d{3}` regex the eCFR extractor applies is necessary but not
 * sufficient (see `docs/phase1-step4a-regulatory-asset-inventory-draft.md`,
 * §"Q3: Diagnostic-code validation strengthened beyond regex"). This module adds
 * the five layers and returns a structured outcome per layer plus reason codes,
 * so a caller can audit exactly which layer stopped a candidate.
 *
 *   Layer 1  format and identity          — 4-digit standard codes, hyphenated
 *            composite and range expressions, analogous-rating references;
 *            malformed tokens and non-code sentinels are rejected.
 *   Layer 2  pinned inventory membership  — the candidate must resolve against
 *            `data/regulatory/ecfr-part4-inventory/diagnostic-codes.json`.
 *   Layer 3  effective-date applicability — an as-of date outside the evidenced
 *            `[effectiveStartDate, effectiveEndDate]` window is INVALID; missing
 *            or unverified effective dates are INSUFFICIENT_INFORMATION, and
 *            conflicting authorities are REVIEW_REQUIRED.
 *   Layer 4  status enforcement           — removed / superseded / transitional /
 *            conflicting.
 *   Layer 5  provenance and qualified reviewer approval — a candidate is NEVER
 *            promoted to VALID without a recorded qualified-reviewer approval.
 *
 * ZERO third-party dependencies, and no clock, network or environment reads, so
 * a clean checkout runs it under `node --test` before `npm ci` (SCF-P1-REG-006).
 */

/** The edition every pinned Step 4A record is keyed to. */
export const PINNED_PART4_EDITION_DATE = "2026-12-11";

export type ValidationOutcome =
  | "VALID"
  | "INVALID"
  | "REVIEW_REQUIRED"
  | "INSUFFICIENT_INFORMATION";

export const Q3_LAYER_CODES = {
  LAYER_1_FORMAT_IDENTITY: "LAYER_1_FORMAT_IDENTITY",
  LAYER_2_PINNED_INVENTORY_MEMBERSHIP: "LAYER_2_PINNED_INVENTORY_MEMBERSHIP",
  LAYER_3_EFFECTIVE_DATE_APPLICABILITY: "LAYER_3_EFFECTIVE_DATE_APPLICABILITY",
  LAYER_4_STATUS_ENFORCEMENT: "LAYER_4_STATUS_ENFORCEMENT",
  LAYER_5_PROVENANCE_AND_REVIEWER_APPROVAL: "LAYER_5_PROVENANCE_AND_REVIEWER_APPROVAL",
} as const;

export type LayerCode = (typeof Q3_LAYER_CODES)[keyof typeof Q3_LAYER_CODES];

/** Reason codes each layer may emit; callers persist these in audit trails. */
export const Q3_REASON_CODES = {
  // Layer 1 — format and identity.
  LAYER1_MALFORMED: "LAYER1_MALFORMED",
  LAYER1_NON_CODE_SENTINEL: "LAYER1_NON_CODE_SENTINEL",
  LAYER1_OUT_OF_RANGE: "LAYER1_OUT_OF_RANGE",
  // Layer 2 — pinned inventory membership.
  LAYER2_NOT_IN_INVENTORY: "LAYER2_NOT_IN_INVENTORY",
  LAYER2_COMPOSITE_MEMBER_MISSING: "LAYER2_COMPOSITE_MEMBER_MISSING",
  LAYER2_RANGE_MEMBER_MISSING: "LAYER2_RANGE_MEMBER_MISSING",
  LAYER2_HYPHENATED_UNLISTED: "LAYER2_HYPHENATED_UNLISTED",
  LAYER2_ANALOGOUS_NOT_VERIFIED: "LAYER2_ANALOGOUS_NOT_VERIFIED",
  // Layer 3 — effective-date applicability.
  LAYER3_OUTSIDE_EFFECTIVE_WINDOW: "LAYER3_OUTSIDE_EFFECTIVE_WINDOW",
  LAYER3_EFFECTIVE_DATES_UNVERIFIED: "LAYER3_EFFECTIVE_DATES_UNVERIFIED",
  LAYER3_CONFLICTING_AUTHORITIES: "LAYER3_CONFLICTING_AUTHORITIES",
  // Layer 4 — status enforcement.
  LAYER4_REMOVED: "LAYER4_REMOVED",
  LAYER4_SUPERSEDED: "LAYER4_SUPERSEDED",
  LAYER4_TRANSITIONAL: "LAYER4_TRANSITIONAL",
  LAYER4_CONFLICTING: "LAYER4_CONFLICTING",
  LAYER4_MIXED_STATUS: "LAYER4_MIXED_STATUS",
  // Layer 5 — provenance and qualified reviewer approval.
  LAYER5_NO_PROVENANCE: "LAYER5_NO_PROVENANCE",
  LAYER5_NO_QUALIFIED_REVIEWER_APPROVAL: "LAYER5_NO_QUALIFIED_REVIEWER_APPROVAL",
  LAYER5_APPROVAL_RECORD_INCOMPLETE: "LAYER5_APPROVAL_RECORD_INCOMPLETE",
} as const;

export type ReasonCode = (typeof Q3_REASON_CODES)[keyof typeof Q3_REASON_CODES];

/** A candidate as a caller presents it. */
export interface DiagnosticCodeCandidate {
  /** Raw token as presented: "5000", "5013-5024", "5001-5250", "DC 7800". */
  code: string;
  /** Date the mapping would be applied on; defaults to the pinned edition date. */
  asOfDate?: string | null;
  /** A recorded qualified-reviewer decision, when one exists. */
  reviewerApproval?: {
    reviewer: string;
    reviewDate: string;
    decision: "APPROVED" | "REJECTED" | "PENDING";
  } | null;
}

/** The subset of a pinned `diagnostic-codes.json` record the validator reads. */
export interface PinnedCodeRecord {
  code: string;
  status: "active" | "removed" | "transitional" | "conflicting";
  conflictReasons: string[];
  effectiveStartDate: string | null;
  effectiveEndDate: string | null;
  effectiveDateVerificationStatus:
    | "EVIDENCED_FROM_PINNED_APPENDIX_A"
    | "UNRESOLVED_NO_CODE_LEVEL_DATED_AUTHORITY"
    | "UNRESOLVED_CONFLICTING_AUTHORITIES";
  sourceLocator: string;
  sourceChecksum: string;
  reviewStatus: string;
  regulatoryApproval: "NOT_GRANTED" | "APPROVED";
  hyphenatedComposites: string[];
  rangeExpressions: string[];
  analogousEligible: boolean;
}

/**
 * One hyphenated expression as the pinned edition actually lists it.
 * A token such as "5051-5053" is listed both as a combined (composite) rating and
 * as a range, and a span such as "6061-6091" skips numbers the edition does not
 * list; both facts come from the inventory, never from the token's shape.
 */
export interface HyphenatedExpressionEntry {
  token: string;
  /** Codes the edition lists under this expression. */
  listedCodes: string[];
  /** Numbers inside the span that the edition does not list (removed or unassigned). */
  spanGaps: string[];
  listedAsComposite: boolean;
  listedAsRange: boolean;
}

/** Lookup view over the pinned inventory. */
export interface PinnedPart4Inventory {
  editionDate: string;
  byCode: Map<string, PinnedCodeRecord>;
  /** Hyphenated token -> how the pinned edition lists it (composite, range, or both). */
  hyphenated: Map<string, HyphenatedExpressionEntry>;
}

export interface LayerResult {
  layer: LayerCode;
  outcome: ValidationOutcome;
  reasonCodes: ReasonCode[];
  detail: string;
}

export interface ValidationResult {
  candidate: string;
  overall: ValidationOutcome;
  layers: LayerResult[];
  /** True only when every layer is VALID and Layer 5 recorded a qualified approval. */
  approved: boolean;
}

/** Tokens Part 4 never rates, checked before any pattern. */
const NON_CODE_SENTINELS = new Set(["", "N/A", "NA", "NONE", "NULL", "TBD", "UNKNOWN", "UNSPECIFIED"]);

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const STANDARD_CODE = /^[5-9]\d{3}$/;
/** A hyphenated expression: two or three 4-digit segments, e.g. "5013-5024" or "5240-5243-6131". */
const HYPHENATED_EXPRESSION = /^([5-9]\d{3})(?:-([5-9]\d{3})){1,2}$/;
/** An analogous-rating reference under § 4.20: "DC 7800", "7800 analog", "analogous to 7800". */
const ANALOGOUS_REFERENCE = /^(?:DC\s+)?([5-9]\d{3})(?:\s*(?:analog(?:ous)?|analogous\s+rating))?$/i;

export type CodeFormatKind =
  | "standard_4digit"
  | "hyphenated_expression"
  | "analogous_reference"
  | "sentinel"
  | "unknown";

/**
 * Layer 1 classification: syntax only. It never decides whether a hyphenated
 * token is a composite or a range — that is Layer 2's job, because the pinned
 * edition lists some tokens as both.
 */
export function classifyCodeFormat(raw: string): {
  kind: CodeFormatKind;
  normalized: string;
  segments: string[];
} {
  const trimmed = String(raw ?? "").trim();
  const upper = trimmed.toUpperCase();

  if (NON_CODE_SENTINELS.has(upper)) return { kind: "sentinel", normalized: upper, segments: [] };
  // 9999 is the closing number of the 5000-9999 numbering block, not a rated disability.
  if (upper === "9999") return { kind: "sentinel", normalized: upper, segments: [] };

  if (STANDARD_CODE.test(trimmed)) return { kind: "standard_4digit", normalized: trimmed, segments: [trimmed] };

  if (HYPHENATED_EXPRESSION.test(trimmed)) {
    return { kind: "hyphenated_expression", normalized: trimmed, segments: trimmed.split("-") };
  }

  const analogous = trimmed.match(ANALOGOUS_REFERENCE);
  if (analogous) return { kind: "analogous_reference", normalized: analogous[1], segments: [analogous[1]] };

  // A bare out-of-range number is reported as out-of-range, not as a mystery token.
  if (/^\d{1,6}$/.test(trimmed)) return { kind: "unknown", normalized: trimmed, segments: [trimmed] };

  return { kind: "unknown", normalized: trimmed, segments: [] };
}

/** All numbers a hyphenated span covers, including numbers the edition does not list. */
export function spanNumbers(segments: string[]): string[] {
  if (segments.length < 2) return [];
  const start = Number(segments[0]);
  const end = Number(segments[segments.length - 1]);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return [];
  const numbers: string[] = [];
  for (let value = start; value <= end; value += 1) numbers.push(String(value));
  return numbers;
}

/**
 * Build the pinned inventory lookup from `diagnostic-codes.json` records.
 * Hyphenated expressions are keyed by how the edition lists them, and the span
 * gaps a range leaves are recorded instead of being silently expanded.
 */
export function buildPinnedInventory(
  codes: PinnedCodeRecord[],
  editionDate = PINNED_PART4_EDITION_DATE,
): PinnedPart4Inventory {
  const byCode = new Map<string, PinnedCodeRecord>();
  const hyphenated = new Map<string, HyphenatedExpressionEntry>();

  for (const record of codes) {
    if (byCode.has(record.code)) {
      throw new Error(`FAIL CLOSED (Q3 validator): duplicate code record "${record.code}" in the pinned inventory.`);
    }
    byCode.set(record.code, record);
  }

  const register = (token: string, owner: string, asComposite: boolean): void => {
    const existing = hyphenated.get(token) ?? {
      token,
      listedCodes: [],
      spanGaps: [],
      listedAsComposite: false,
      listedAsRange: false,
    };
    if (!existing.listedCodes.includes(owner)) existing.listedCodes.push(owner);
    if (asComposite) existing.listedAsComposite = true;
    else existing.listedAsRange = true;
    hyphenated.set(token, existing);
  };

  for (const record of codes) {
    for (const token of record.hyphenatedComposites ?? []) register(token, record.code, true);
    for (const token of record.rangeExpressions ?? []) register(token, record.code, false);
  }

  for (const entry of hyphenated.values()) {
    const segments = entry.token.split("-");
    const span = spanNumbers(segments);
    // For a composite the segments are the constituent codes; only a true span has gaps.
    const gapSource = entry.listedAsRange ? span : segments;
    entry.spanGaps = gapSource.filter((value) => !byCode.has(value)).sort();
    entry.listedCodes.sort();
  }

  return { editionDate, byCode, hyphenated };
}

/** The canonical codes a candidate refers to, resolved through the pinned edition. */
export function expandCandidate(candidate: DiagnosticCodeCandidate, inventory: PinnedPart4Inventory): string[] {
  const classification = classifyCodeFormat(candidate.code);
  if (classification.kind === "standard_4digit" || classification.kind === "analogous_reference") {
    return [classification.normalized];
  }
  if (classification.kind === "hyphenated_expression") {
    const entry = inventory.hyphenated.get(classification.normalized);
    if (entry && entry.listedCodes.length > 0) return [...entry.listedCodes];
    // Unlisted expressions still resolve to their segments so Layer 2 can name what is missing.
    return classification.segments;
  }
  return [];
}

/**
 * Layer 1 — format and identity.
 * Accepts a standard 4-digit code, a hyphenated composite/range expression and an
 * analogous-rating reference. Rejects empty tokens, sentinels (`N/A`, `UNKNOWN`,
 * `NONE`, `TBD`, `9999`), 3- or 5-digit numbers, and numbers outside 5000-9999.
 */
export function validateLayer1(candidate: DiagnosticCodeCandidate): LayerResult {
  const layer = Q3_LAYER_CODES.LAYER_1_FORMAT_IDENTITY;
  const classification = classifyCodeFormat(candidate.code);

  if (classification.kind === "sentinel") {
    if (classification.normalized === "9999") {
      return {
        layer,
        outcome: "INVALID",
        reasonCodes: [Q3_REASON_CODES.LAYER1_NON_CODE_SENTINEL],
        detail: "9999 is the closing number of the 5000-9999 numbering block, not a rated disability.",
      };
    }
    if (classification.normalized === "") {
      return { layer, outcome: "INVALID", reasonCodes: [Q3_REASON_CODES.LAYER1_MALFORMED], detail: "The candidate code is empty." };
    }
    return {
      layer,
      outcome: "INVALID",
      reasonCodes: [Q3_REASON_CODES.LAYER1_NON_CODE_SENTINEL],
      detail: `"${classification.normalized}" is a non-code sentinel, not a diagnostic code.`,
    };
  }

  if (classification.kind === "standard_4digit" || classification.kind === "hyphenated_expression" || classification.kind === "analogous_reference") {
    return { layer, outcome: "VALID", reasonCodes: [], detail: `Format accepted: ${classification.kind} (${classification.normalized}).` };
  }

  if (classification.segments.length > 0) {
    return {
      layer,
      outcome: "INVALID",
      reasonCodes: [Q3_REASON_CODES.LAYER1_OUT_OF_RANGE],
      detail: `"${classification.normalized}" is numeric but not a 4-digit code in 5000-9999.`,
    };
  }

  return { layer, outcome: "INVALID", reasonCodes: [Q3_REASON_CODES.LAYER1_MALFORMED], detail: `Malformed code token: "${candidate.code}".` };
}

/**
 * Layer 2 — pinned inventory membership.
 * A standard code must exist in `diagnostic-codes.json`. A hyphenated expression
 * must be an expression the edition itself lists; whether it is a combined
 * (composite) rating or a range comes from the edition, not from the token.
 * An analogous reference must resolve to an existing code the edition marks
 * analogous-eligible.
 */
export function validateLayer2(candidate: DiagnosticCodeCandidate, inventory: PinnedPart4Inventory): LayerResult {
  const layer = Q3_LAYER_CODES.LAYER_2_PINNED_INVENTORY_MEMBERSHIP;
  const classification = classifyCodeFormat(candidate.code);
  const members = expandCandidate(candidate, inventory);
  const missing = members.filter((member) => !inventory.byCode.has(member));

  if (classification.kind === "hyphenated_expression") {
    const entry = inventory.hyphenated.get(classification.normalized);
    if (!entry) {
      return {
        layer,
        outcome: "INVALID",
        reasonCodes: [Q3_REASON_CODES.LAYER2_HYPHENATED_UNLISTED],
        detail: `"${classification.normalized}" is not a composite or range expression the pinned edition lists.`,
      };
    }
    if (missing.length > 0) {
      const reason = entry.listedAsRange && !entry.listedAsComposite
        ? Q3_REASON_CODES.LAYER2_RANGE_MEMBER_MISSING
        : Q3_REASON_CODES.LAYER2_COMPOSITE_MEMBER_MISSING;
      return {
        layer,
        outcome: "INVALID",
        reasonCodes: [reason],
        detail: `"${classification.normalized}" lists member code(s) absent from the pinned inventory: ${missing.slice(0, 5).join(", ")}.`,
      };
    }
    const shape = entry.listedAsComposite && entry.listedAsRange ? "composite and range" : entry.listedAsComposite ? "composite" : "range";
    const gaps = entry.spanGaps.length > 0 ? ` Numbers inside the span that the edition does not list: ${entry.spanGaps.slice(0, 6).join(", ")}.` : "";
    return {
      layer,
      outcome: "VALID",
      reasonCodes: [],
      detail: `"${classification.normalized}" is listed as a ${shape} covering ${entry.listedCodes.length} code(s).${gaps}`,
    };
  }

  if (missing.length > 0) {
    return {
      layer,
      outcome: "INVALID",
      reasonCodes: [Q3_REASON_CODES.LAYER2_NOT_IN_INVENTORY],
      detail: `Code ${missing[0]} is not in the pinned Part 4 inventory.`,
    };
  }

  if (classification.kind === "analogous_reference") {
    const record = inventory.byCode.get(classification.normalized);
    if (!record) {
      return { layer, outcome: "INVALID", reasonCodes: [Q3_REASON_CODES.LAYER2_NOT_IN_INVENTORY], detail: `Analogous base code ${classification.normalized} is not in the pinned inventory.` };
    }
    if (!record.analogousEligible) {
      return {
        layer,
        outcome: "REVIEW_REQUIRED",
        reasonCodes: [Q3_REASON_CODES.LAYER2_ANALOGOUS_NOT_VERIFIED],
        detail: `Code ${classification.normalized} is not marked analogous-eligible in the pinned edition, so a § 4.20 analogous mapping needs reviewer confirmation.`,
      };
    }
  }

  return { layer, outcome: "VALID", reasonCodes: [], detail: `All ${members.length} member code(s) present in the pinned inventory.` };
}

/**
 * Layer 3 — effective-date applicability.
 * The as-of date defaults to the pinned edition date, so the result never depends
 * on a clock. An as-of date outside an evidenced `[effectiveStartDate,
 * effectiveEndDate]` window is INVALID. Codes whose dates are not evidenced are
 * INSUFFICIENT_INFORMATION; conflicting authorities are REVIEW_REQUIRED.
 */
export function validateLayer3(candidate: DiagnosticCodeCandidate, inventory: PinnedPart4Inventory): LayerResult {
  const layer = Q3_LAYER_CODES.LAYER_3_EFFECTIVE_DATE_APPLICABILITY;
  const members = expandCandidate(candidate, inventory);
  const records = members.map((member) => inventory.byCode.get(member)).filter((record): record is PinnedCodeRecord => Boolean(record));
  const asOf = candidate.asOfDate ?? inventory.editionDate;

  if (!ISO_DATE.test(String(asOf))) {
    return {
      layer,
      outcome: "INSUFFICIENT_INFORMATION",
      reasonCodes: [Q3_REASON_CODES.LAYER3_EFFECTIVE_DATES_UNVERIFIED],
      detail: `The as-of date "${asOf}" is not an ISO calendar date, so applicability cannot be evaluated.`,
    };
  }

  let evidenced = 0;
  let unresolved = 0;
  let conflicting = 0;
  const outside: string[] = [];

  for (const record of records) {
    if (record.effectiveDateVerificationStatus === "UNRESOLVED_CONFLICTING_AUTHORITIES") {
      conflicting += 1;
      continue;
    }
    if (record.effectiveDateVerificationStatus === "UNRESOLVED_NO_CODE_LEVEL_DATED_AUTHORITY") {
      unresolved += 1;
      continue;
    }
    evidenced += 1;
    const start = record.effectiveStartDate ?? "0000-01-01";
    const end = record.effectiveEndDate ?? "9999-12-31";
    if (asOf < start || asOf > end) outside.push(`${record.code} [${record.effectiveStartDate ?? "open"}, ${record.effectiveEndDate ?? "open"}]`);
  }

  if (outside.length > 0) {
    return {
      layer,
      outcome: "INVALID",
      reasonCodes: [Q3_REASON_CODES.LAYER3_OUTSIDE_EFFECTIVE_WINDOW],
      detail: `As-of date ${asOf} falls outside the evidenced effective window for ${outside.slice(0, 5).join("; ")}.`,
    };
  }
  if (conflicting > 0) {
    return {
      layer,
      outcome: "REVIEW_REQUIRED",
      reasonCodes: [Q3_REASON_CODES.LAYER3_CONFLICTING_AUTHORITIES],
      detail: `${conflicting} member code(s) carry conflicting authorities (Appendix A against a live schedule row); a qualified reviewer must decide applicability.`,
    };
  }
  if (unresolved > 0 && evidenced === 0) {
    return {
      layer,
      outcome: "INSUFFICIENT_INFORMATION",
      reasonCodes: [Q3_REASON_CODES.LAYER3_EFFECTIVE_DATES_UNVERIFIED],
      detail: `No member code has a code-level dated authority in the pinned edition (${unresolved} unresolved), so effective-date applicability is unverified.`,
    };
  }
  if (unresolved > 0) {
    return {
      layer,
      outcome: "INSUFFICIENT_INFORMATION",
      reasonCodes: [Q3_REASON_CODES.LAYER3_EFFECTIVE_DATES_UNVERIFIED],
      detail: `${unresolved} member code(s) have no code-level dated authority while ${evidenced} do; the mapping is partially unverified.`,
    };
  }
  return { layer, outcome: "VALID", reasonCodes: [], detail: `As-of date ${asOf} is inside the evidenced effective window for all ${records.length} member code(s).` };
}

/**
 * Layer 4 — status enforcement.
 * removed and superseded and conflicting block the mapping; transitional codes
 * (no operative schedule row) need reviewer adjudication.
 */
export function validateLayer4(candidate: DiagnosticCodeCandidate, inventory: PinnedPart4Inventory): LayerResult {
  const layer = Q3_LAYER_CODES.LAYER_4_STATUS_ENFORCEMENT;
  const members = expandCandidate(candidate, inventory);
  const records = members.map((member) => inventory.byCode.get(member)).filter((record): record is PinnedCodeRecord => Boolean(record));
  const statuses = new Set(records.map((record) => record.status));

  const superseded = records.filter((record) => record.conflictReasons.some((reason) => reason.includes("superseded")));
  if (statuses.has("conflicting")) {
    return { layer, outcome: "INVALID", reasonCodes: [Q3_REASON_CODES.LAYER4_CONFLICTING], detail: "One or more member codes carry conflicting authorities; the mapping is blocked until a reviewer resolves them." };
  }
  if (superseded.length > 0) {
    return { layer, outcome: "INVALID", reasonCodes: [Q3_REASON_CODES.LAYER4_SUPERSEDED], detail: `Code(s) ${superseded.map((record) => record.code).join(", ")} are superseded by a later authority in the pinned edition.` };
  }
  if (statuses.has("removed")) {
    const removed = records.filter((record) => record.status === "removed").map((record) => record.code);
    return { layer, outcome: "INVALID", reasonCodes: [Q3_REASON_CODES.LAYER4_REMOVED], detail: `Code(s) ${removed.join(", ")} are removed in the pinned edition.` };
  }
  if (statuses.has("transitional")) {
    const transitional = records.filter((record) => record.status === "transitional").map((record) => record.code);
    return { layer, outcome: "REVIEW_REQUIRED", reasonCodes: [Q3_REASON_CODES.LAYER4_TRANSITIONAL], detail: `Code(s) ${transitional.join(", ")} are transitional (indexed or cross-referenced with no operative schedule row); reviewer adjudication required.` };
  }
  if (statuses.size === 1 && statuses.has("active")) {
    return { layer, outcome: "VALID", reasonCodes: [], detail: "All member codes are active in the pinned edition." };
  }
  return { layer, outcome: "REVIEW_REQUIRED", reasonCodes: [Q3_REASON_CODES.LAYER4_MIXED_STATUS], detail: `Mixed or indeterminate member statuses (${[...statuses].join(", ") || "none"}); reviewer adjudication required.` };
}

/**
 * Layer 5 — provenance and required qualified reviewer approval.
 * Every member code must carry a source locator and a 64-hex source checksum.
 * A candidate is promoted to VALID only when a qualified reviewer recorded a
 * dated APPROVED decision, or when the pinned inventory itself carries approval
 * that is no longer awaiting review. An unapproved candidate is never VALID.
 */
export function validateLayer5(candidate: DiagnosticCodeCandidate, inventory: PinnedPart4Inventory): LayerResult {
  const layer = Q3_LAYER_CODES.LAYER_5_PROVENANCE_AND_REVIEWER_APPROVAL;
  const members = expandCandidate(candidate, inventory);
  const records = members.map((member) => inventory.byCode.get(member)).filter((record): record is PinnedCodeRecord => Boolean(record));

  if (records.length === 0) {
    return { layer, outcome: "INVALID", reasonCodes: [Q3_REASON_CODES.LAYER5_NO_PROVENANCE], detail: "The candidate resolves to no pinned code record, so it has no provenance." };
  }

  const unprovenanced = records.filter((record) => !record.sourceLocator || !/^[0-9a-f]{64}$/.test(record.sourceChecksum ?? ""));
  if (unprovenanced.length > 0) {
    return {
      layer,
      outcome: "INVALID",
      reasonCodes: [Q3_REASON_CODES.LAYER5_NO_PROVENANCE],
      detail: `${unprovenanced.length} member code(s) lack a sourceLocator or a 64-hex sourceChecksum: ${unprovenanced.map((record) => record.code).slice(0, 5).join(", ")}.`,
    };
  }

  const approval = candidate.reviewerApproval;
  if (approval && approval.decision === "APPROVED") {
    if (!approval.reviewer || String(approval.reviewer).trim().length === 0 || !ISO_DATE.test(String(approval.reviewDate))) {
      return {
        layer,
        outcome: "REVIEW_REQUIRED",
        reasonCodes: [Q3_REASON_CODES.LAYER5_APPROVAL_RECORD_INCOMPLETE],
        detail: "An APPROVED decision was supplied without a named reviewer and an ISO review date; an unattributable approval is not approval.",
      };
    }
    return {
      layer,
      outcome: "VALID",
      reasonCodes: [],
      detail: `Approved by qualified reviewer "${approval.reviewer}" on ${approval.reviewDate}; provenance pinned to ${records[0].sourceLocator}.`,
    };
  }

  const preApproved = records.filter((record) => record.regulatoryApproval === "APPROVED" && record.reviewStatus !== "REGULATORY_REVIEW_REQUIRED");
  if (preApproved.length === records.length) {
    return { layer, outcome: "VALID", reasonCodes: [], detail: `Every member code already carries a recorded regulatory approval in the pinned inventory (${preApproved.length}).` };
  }

  return {
    layer,
    outcome: "REVIEW_REQUIRED",
    reasonCodes: [Q3_REASON_CODES.LAYER5_NO_QUALIFIED_REVIEWER_APPROVAL],
    detail: `No qualified reviewer approval is recorded; ${records.length - preApproved.length} of ${records.length} member code(s) are still REGULATORY_REVIEW_REQUIRED / NOT_GRANTED.`,
  };
}

/** Outcome precedence: INVALID beats INSUFFICIENT_INFORMATION beats REVIEW_REQUIRED beats VALID. */
export function aggregateOutcome(layers: LayerResult[]): ValidationOutcome {
  const outcomes = layers.map((layer) => layer.outcome);
  if (outcomes.includes("INVALID")) return "INVALID";
  if (outcomes.includes("INSUFFICIENT_INFORMATION")) return "INSUFFICIENT_INFORMATION";
  if (outcomes.includes("REVIEW_REQUIRED")) return "REVIEW_REQUIRED";
  return "VALID";
}

/**
 * Run all five layers for one candidate.
 * An INVALID at any layer stops the run; informative outcomes never promote a
 * candidate to VALID, and VALID additionally requires Layer 5 approval.
 */
export function validateDiagnosticCode(
  candidate: DiagnosticCodeCandidate,
  inventory: PinnedPart4Inventory,
): ValidationResult {
  const layers: LayerResult[] = [validateLayer1(candidate)];
  if (layers[0].outcome === "INVALID") return { candidate: candidate.code, overall: "INVALID", layers, approved: false };
  layers.push(validateLayer2(candidate, inventory));
  if (layers[1].outcome === "INVALID") return { candidate: candidate.code, overall: "INVALID", layers, approved: false };
  layers.push(validateLayer3(candidate, inventory));
  if (layers[2].outcome === "INVALID") return { candidate: candidate.code, overall: "INVALID", layers, approved: false };
  layers.push(validateLayer4(candidate, inventory));
  if (layers[3].outcome === "INVALID") return { candidate: candidate.code, overall: "INVALID", layers, approved: false };
  layers.push(validateLayer5(candidate, inventory));

  const overall = aggregateOutcome(layers);
  const approved = overall === "VALID" && layers[4].outcome === "VALID";
  return { candidate: candidate.code, overall, layers, approved };
}




