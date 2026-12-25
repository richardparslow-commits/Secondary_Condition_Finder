import snapshot from "./medication-label-review-snapshot.json";

/**
 * Browser-local recognition of a small public review queue, NOT a drug-class
 * expansion, adverse-event inference, evidence match, or recommendation.
 * Exact-name only: unknown formulations, dosage strings, negated phrases,
 * or compound entries are never interpreted as exposure.
 */
export function medicationLabelReviewNotices(terms: readonly string[]) {
  const exact = new Set(terms.map((term) => term.trim().toLowerCase().replace(/\s+/g, " ")));
  return snapshot.records.filter((entry) =>
    entry.exactGenericIntakeTerms.some((term) => exact.has(term)),
  );
}
