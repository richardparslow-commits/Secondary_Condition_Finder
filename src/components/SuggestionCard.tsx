import { PopulationResearchEvidence } from "@/components/PopulationResearchEvidence";
import type { Recommendation } from "@/lib/engine/types";
import {
  CONSENSUS_BADGE_CLASS,
  CONSENSUS_EXPLANATION,
  CONSENSUS_LABEL,
  consensusTone,
} from "@/lib/recommendation-prevalence";
import { isTrustedHttpsUrl } from "@/lib/va/public-reference-schemas.mjs";
import type { SourceReference } from "@/lib/kb/schema";
import { getPopulationResearchEvidence, isScopeLimitedResearch, restrictionResearchLabel, scopeLimitedResearchExplanation } from "@/lib/kb/runtime-evidence-guard.mts";

export function SuggestionCard({
  recommendation,
  position,
}: {
  recommendation: Recommendation;
  position: number;
}) {
  const unverified = recommendation.sourceReferences.some(
    (reference) => !reference.verified,
  );

  const explanation = recommendation.etiologicalConsensus === "NOT_ESTABLISHED" && recommendation.contributingPrimaries.some(primary => isScopeLimitedResearch(primary.id, recommendation.conditionId)) ? scopeLimitedResearchExplanation : CONSENSUS_EXPLANATION[recommendation.etiologicalConsensus];

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-900">
          {position}. {recommendation.condition}
        </h3>
        <span
          className={`rounded-full border px-2.5 py-1 text-xs font-medium ${CONSENSUS_BADGE_CLASS[consensusTone(recommendation.etiologicalConsensus)]}`}
          title={explanation}
        >
          {recommendation.contributingPrimaries.every(primary => getPopulationResearchEvidence(primary.id, recommendation.conditionId)) && recommendation.contributingPrimaries.length > 0 ? "Individual nexus: Not established" : CONSENSUS_LABEL[recommendation.etiologicalConsensus]}
        </span>
      </header>
      <p className="mt-2 text-xs text-muted">
        {explanation}
      </p>

      <section className="mt-4">
        <h4 className="text-xs font-semibold text-muted">
          How this could relate to your service-connected condition(s)
        </h4>
        <ul className="mt-2 space-y-2">
          {recommendation.contributingPrimaries.map((primary) => (
            <li key={primary.id} className="text-sm leading-relaxed text-slate-700">
              <span className="font-medium text-slate-900">{primary.name}:</span>{" "}
              {restrictionResearchLabel(primary.id, recommendation.conditionId) && (
                <span className="font-semibold text-slate-700">{restrictionResearchLabel(primary.id, recommendation.conditionId)} </span>
              )}
              {getPopulationResearchEvidence(primary.id, recommendation.conditionId) ? <PopulationResearchEvidence evidence={getPopulationResearchEvidence(primary.id, recommendation.conditionId)} /> : primary.rationale}
            </li>
          ))}
        </ul>
      </section>

      {recommendation.matchedIntakeContext.length > 0 && (
        <section className="mt-4">
          <h4 className="text-xs font-semibold text-muted">
            Context you provided
          </h4>
          <p className="mt-1 text-sm text-slate-700">
            {recommendation.matchedIntakeContext.join(", ")}
          </p>
        </section>
      )}

      <section className="mt-4 rounded-md bg-slate-50 p-4">
        <h4 className="text-xs font-semibold text-muted">
          What a claim on this theory typically still needs
        </h4>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
          {recommendation.evidenceGaps.map((gap) => (
            <li key={gap}>{gap}</li>
          ))}
        </ul>
      </section>

      <section className="mt-4">
        <h4 className="text-xs font-semibold text-muted">
          Starting points for verification
        </h4>
        <ul className="mt-2 space-y-1.5">
          {recommendation.sourceReferences.map((reference: SourceReference) => (
            <li key={reference.citation} className="text-sm text-slate-700">
              <span className="font-mono text-xs text-slate-900">
                {reference.citation}
              </span>
              {!reference.verified && (
                <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">
                  unverified
                </span>
              )}
              {reference.sourceUrl && isTrustedHttpsUrl(reference.sourceUrl) && (
                <a
                  href={reference.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-2 text-xs text-blue-700 underline hover:text-blue-900"
                >
                  Source
                </a>
              )}
              <span className="mt-0.5 block text-xs text-muted">
                {reference.note}
              </span>
            </li>
          ))}
        </ul>
        {unverified && (
          <p className="mt-3 text-xs text-amber-800">
            Citations marked unverified have not been confirmed by a qualified
            reviewer. Check them against current VA guidance before relying on
            them.
          </p>
        )}
      </section>
    </article>
  );
}
