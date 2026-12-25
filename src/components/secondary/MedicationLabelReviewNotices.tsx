"use client";

import { medicationLabelReviewNotices } from "@/lib/secondary-workflow/medication-label-review";

/** A local review notice independent of recommendations and diagnoses. */
export function MedicationLabelReviewNotices({ medications }: { medications: readonly string[] }) {
  const notices = medicationLabelReviewNotices(medications);
  if (notices.length === 0) return null;

  return (
    <section className="ui-card mb-5" aria-label="Medication label review notices">
      <h2 className="text-lg font-bold">Medication label review notices</h2>
      <p className="mt-2 text-sm">
        These exact reported names match a limited public drug-label review queue.
        The review is pending; the application has not established an authored
        pathway or individual medical relationship from this notice. Your medication
        product, formulation, exposure, indication and timing have not been verified.
      </p>
      <ul className="mt-3 list-disc space-y-3 pl-5 text-sm">
        {notices.map((notice) => (
          <li key={notice.drugGenericName}>
            <strong>{notice.baseIngredientName}</strong>: {notice.warningTopic}{" "}
            <a href={notice.source.dailyMedUrl} target="_blank" rel="noreferrer"
               className="font-semibold underline">Representative DailyMed label (opens in a new tab)</a>.
            <p className="mt-1">Label version {notice.source.splVersion}; source checked December 25, 2026.
              Verify the exact prescribed product with a qualified clinician.</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm">
        This is a public label reference only, not proof of a side effect, diagnosis,
        causation, aggravation, eligibility or a treatment recommendation. Do not
        change medications based on this notice. Recommendation scores are unchanged.
      </p>
    </section>
  );
}
