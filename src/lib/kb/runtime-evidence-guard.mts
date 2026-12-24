import type { ConditionMapping, KbEdge, KbNodeMapping } from "./schema";

/**
 * Internal source-to-render safety dispositions (2026-12-24).
 * These four published relationships retain their authored research records
 * and citation provenance. The product may show them only as association
 * research, not as established causation, aggravation or treatment effects.
 * Do not remove this restriction based on model agreement or a passing CI.
 */
const restrictedPairs = new Map<string, { pmid: string; rationale: string }>([
  ["chronic-sinusitis->sleep-apnea", { pmid: "41969980", rationale: "Research only: the cited study reports an association between chronic rhinosinusitis and obstructive sleep apnea, and a population-level Mendelian-randomization directional signal. This is not evidence of a treatment-induced effect or an individual causal nexus. The cited findings do not establish central or mixed sleep apnea. Confirm the specific diagnoses, chronology, and competing causes." }],
  ["sleep-apnea->anxiety-disorder", { pmid: "30453780", rationale: "Research only: the cited systematic review describes anxiety symptoms in adults with obstructive sleep apnea and a potentially bidirectional association. Anxiety symptoms do not establish a generalized anxiety disorder diagnosis, and the review does not establish that apnea caused or aggravated an individual anxiety disorder. Confirm diagnoses, chronology, and alternative explanations." }],
  ["sleep-apnea->depressive-disorder", { pmid: "38888794", rationale: "Research only: the cited cross-sectional dose-response meta-analysis reports higher depression risk with more severe obstructive sleep apnea. Heterogeneity and the cross-sectional design limit direction and individual aggravation inference. Depressive symptoms and a diagnosed depressive disorder are not interchangeable. Any individual theory requires diagnostic, baseline, chronology, and competing-cause evidence." }],
  ["cauda-equina-syndrome->erectile-dysfunction", { pmid: "40380123", rationale: "Research only: postoperative cohorts, largely involving lumbar-disc-related cauda equina syndrome, report persistent sexual dysfunction including erectile dysfunction. The cited review does not isolate surgery as the cause or justify an established treatment-effect label. Confirm the compatible syndrome etiology, neurologic involvement, sexual-function chronology, and other contributors." }],
]);

const causationStatus = "Neither individual causation nor individual aggravation is established by the cited evidence. This restricted relationship is a research lead only, not an individual nexus or probability determination.";

export function isAssociationRestricted(sourceId: string, targetId: string): boolean {
  return restrictedPairs.has(`${sourceId}->${targetId}`);
}

function restrictedRationale(sourceId: string, targetId: string): string | undefined {
  return restrictedPairs.get(`${sourceId}->${targetId}`)?.rationale;
}

/** Common schema-valid conservative fields; no authored approval metadata is changed. */
function associationFields(
  rationale: string,
  profile: ConditionMapping["suggestions"][number]["evidentiaryProfile"],
) {
  return {
    rationale,
    causalMechanism: {
      mechanismCategory: "NOT_ESTABLISHED" as const,
      primaryVector: rationale,
      hypothesizedOnly: true,
    },
    evidentiaryProfile: {
      ...profile,
      etiologicalConsensus: "NOT_ESTABLISHED" as const,
      vaNexusProbabilityAlignment: "NOT_ASSERTED" as const,
      conservativeRationale: `${causationStatus} ${rationale}`,
    },
  };
}

/** Idempotent projection; original files, ranks, evidence gaps and citations are unchanged. */
export function projectRuntimeMapping(mapping: ConditionMapping): ConditionMapping {
  if (!mapping.suggestions.some((suggestion) => isAssociationRestricted(mapping.id, suggestion.conditionId))) {
    return mapping;
  }
  return {
    ...mapping,
    suggestions: mapping.suggestions.map((suggestion) => {
      const restriction = restrictedPairs.get(`${mapping.id}->${suggestion.conditionId}`);
      if (!restriction) return suggestion;
      // The restriction is tied to the single publicly audited citation.
      // A new or substituted reference must be re-screened before it ships.
      if (suggestion.sourceReferences.length !== 1 ||
          suggestion.sourceReferences[0].sourceUrl !== `https://pubmed.ncbi.nlm.nih.gov/${restriction.pmid}/`) {
        throw new Error("A restricted pathway's source set changed; fresh evidence screening is required.");
      }
      const rationale = restriction.rationale;
      // Reconstruct the scope-limited suggestion rather than spreading an
      // old causal chain, medication/treatment label or claim-theory field.
      return {
        conditionId: suggestion.conditionId,
        rank: suggestion.rank,
        ...associationFields(rationale, suggestion.evidentiaryProfile),
        nexusClaim: {
          nexusClassification: "ASSOCIATION_ONLY",
          associationBasis: rationale,
          causationStatus,
        },
        evidenceGaps: suggestion.evidenceGaps,
        sourceReferences: suggestion.sourceReferences,
      };
    }),
  };
}

/** Graph defense: a later graph migration cannot re-introduce causal edges. */
export function projectRuntimeGraphEdge(edge: KbEdge): KbEdge {
  const rationale = restrictedRationale(edge.sourceConditionId, edge.targetConditionId);
  if (!rationale) return edge;
  return {
    ...edge,
    ...associationFields(rationale, edge.evidentiaryProfile),
    nexusClaim: {
      nexusClassification: "ASSOCIATION_ONLY",
      hypothesizedOnly: true,
      status: "NOT_ESTABLISHED",
    },
  };
}

export function projectRuntimeGraphNode(node: KbNodeMapping): KbNodeMapping {
  if (!node.outgoingEdges.some((edge) => isAssociationRestricted(edge.sourceConditionId, edge.targetConditionId))) {
    return node;
  }
  return { ...node, outgoingEdges: node.outgoingEdges.map(projectRuntimeGraphEdge) };
}
