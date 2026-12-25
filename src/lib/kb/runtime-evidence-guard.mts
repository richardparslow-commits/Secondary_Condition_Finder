import type { ConditionMapping, KbEdge, KbNodeMapping } from "./schema";

/**
 * Internal source-to-render safety dispositions (2026-12-24).
 * These 21 published relationships retain their authored research records
 * and citation provenance. The first four need association-only wording.
 * The other 17 are scope-limited research at the generic diagnosis-pair
 * level: their source-specific mechanisms and limitations are described,
 * without establishing an individual causal, aggravation or treatment nexus.
 * Do not remove this restriction based on model agreement or a passing CI.
 */
export type PopulationEvidenceKind =
  | "CONDITIONAL_MECHANISM"
  | "TREATMENT_SPECIFIC"
  | "OBSERVATIONAL_ASSOCIATION"
  | "DIRECTIONAL_HYPOTHESIS"
  | "LIMITED_OR_MIXED"
  | "SOURCE_RECONCILIATION_REQUIRED";

const populationEvidenceLabels: Record<PopulationEvidenceKind, string> = {
  CONDITIONAL_MECHANISM: "Recognized conditional medical mechanism",
  TREATMENT_SPECIFIC: "Treatment-specific research",
  OBSERVATIONAL_ASSOCIATION: "Population-level association",
  DIRECTIONAL_HYPOTHESIS: "Population-level directional hypothesis",
  LIMITED_OR_MIXED: "Limited or mixed population evidence",
  SOURCE_RECONCILIATION_REQUIRED: "Conditional mechanism; source reconciliation required",
};

export interface PopulationResearchEvidence {
  kind: PopulationEvidenceKind;
  label: string;
  sourcePmid: string;
  summary: string;
  /** This axis is independent of the general medical mechanism. */
  individualNexus: "NOT_ESTABLISHED";
  individualNexusExplanation: string;
  /** Additional abstract-level literature leads; never authored or approved citations. */
  additionalResearch?: { summary: string; pmids: readonly string[] };
}

const restrictedPairs = new Map<string, { pmid: string; kind: PopulationEvidenceKind; rationale: string; scopeLimited?: true }>([
  ["chronic-sinusitis->sleep-apnea", { pmid: "41969980", kind: "DIRECTIONAL_HYPOTHESIS", rationale: "Research only: the cited study reports an association between chronic rhinosinusitis and obstructive sleep apnea, and a population-level Mendelian-randomization directional signal. This is not evidence of a treatment-induced effect or an individual causal nexus. The cited findings do not establish central or mixed sleep apnea. Confirm the specific diagnoses, chronology, and competing causes." }],
  ["sleep-apnea->anxiety-disorder", { pmid: "30453780", kind: "OBSERVATIONAL_ASSOCIATION", rationale: "Research only: the cited systematic review describes anxiety symptoms in adults with obstructive sleep apnea and a potentially bidirectional association. Anxiety symptoms do not establish a generalized anxiety disorder diagnosis, and the review does not establish that apnea caused or aggravated an individual anxiety disorder. Confirm diagnoses, chronology, and alternative explanations." }],
  ["sleep-apnea->depressive-disorder", { pmid: "38888794", kind: "OBSERVATIONAL_ASSOCIATION", rationale: "Research only: the cited cross-sectional dose-response meta-analysis reports higher depression risk with more severe obstructive sleep apnea. Heterogeneity and the cross-sectional design limit direction and individual aggravation inference. Depressive symptoms and a diagnosed depressive disorder are not interchangeable. Any individual theory requires diagnostic, baseline, chronology, and competing-cause evidence." }],
  ["cauda-equina-syndrome->erectile-dysfunction", { pmid: "40380123", kind: "LIMITED_OR_MIXED", rationale: "Research only: postoperative cohorts, largely involving lumbar-disc-related cauda equina syndrome, report persistent sexual dysfunction including erectile dysfunction. The cited review does not isolate surgery as the cause or justify an established treatment-effect label. Confirm the compatible syndrome etiology, neurologic involvement, sexual-function chronology, and other contributors." }],
  ["anal-fistula->fecal-incontinence", { pmid: "33387100", kind: "TREATMENT_SPECIFIC", scopeLimited: true, rationale: "Research only: The cited review reports continence impairment following sphincter-cutting procedures for simple anal fistula, with generally low study quality. The procedure and compatible postoperative change must be documented; fistula alone does not establish the complication. Review baseline continence, operative details, chronology and competing causes." }],
  ["chronic-liver-disease->cirrhosis-of-the-liver", { pmid: "32108989", kind: "CONDITIONAL_MECHANISM", scopeLimited: true, rationale: "Research only: The cited consensus describes hepatic fibrosis as a mechanism of progression from chronic liver injury to cirrhosis. This is a recognized disease-progression mechanism, not proof that a particular liver diagnosis caused a particular case of cirrhosis. Confirm specific etiology, objective fibrosis and progression, chronology, and competing liver causes." }],
  ["chronic-pyelonephritis->chronic-kidney-disease", { pmid: "11110586", kind: "LIMITED_OR_MIXED", scopeLimited: true, rationale: "Research only: The cited retrospective cohort of adults with chronic pyelonephritis generally found good prognosis when presenting with preserved renal function. Renal damage, bilateral involvement, proteinuria and hypertension affect prognosis. The study does not establish inevitable progression to CKD. Confirm objective chronic damage, renal-function chronology and competing causes; newer corroboration is needed." }],
  ["cushings-syndrome->hypertension", { pmid: "35950979", kind: "CONDITIONAL_MECHANISM", scopeLimited: true, rationale: "Research only: The cited endocrine-hypertension consensus recognizes hypertension as a common manifestation of Cushing syndrome and glucocorticoid excess as a mechanism. This population-level mechanism is not an individual probability determination. Confirm the specific endocrine phenotype, period of hormone excess or exposure, blood-pressure chronology and other causes." }],
  ["depressive-disorder->erectile-dysfunction", { pmid: "34247952", kind: "TREATMENT_SPECIFIC", scopeLimited: true, rationale: "Research only: The cited systematic review describes sexual adverse effects of specific psychotropic medications that vary by agent or class. It does not establish that depressive disorder itself causes erectile dysfunction. Confirm actual medication exposure, indication, timing, baseline function and other psychiatric, vascular, neurologic or endocrine contributors." }],
  ["hyperparathyroidism->kidney-stones", { pmid: "36245251", kind: "CONDITIONAL_MECHANISM", scopeLimited: true, rationale: "Research only: The cited guideline addresses primary hyperparathyroidism and identifies nephrolithiasis as relevant renal involvement. This is a subtype-specific mechanism; do not extrapolate to secondary or tertiary hyperparathyroidism. Confirm primary biochemical phenotype, objective stone findings, chronology and alternative stone etiologies." }],
  ["hypertension->chronic-kidney-disease", { pmid: "40811497", kind: "SOURCE_RECONCILIATION_REQUIRED", scopeLimited: true, rationale: "Research only: The cited 2025 hypertension guideline identifies high blood pressure as a risk factor for CKD and discusses BP management in CKD. Kidney disease can also contribute to high blood pressure (reverse direction). Review longitudinal BP, renal findings and chronology, and diabetes, glomerular, obstructive and other competing etiologies. Use the corrected guideline and do not infer individual direction from coexistence." }],
  ["hypertension->congestive-heart-failure", { pmid: "40811497", kind: "SOURCE_RECONCILIATION_REQUIRED", scopeLimited: true, rationale: "Research only: The cited 2025 hypertension guideline describes heart-failure risk associated with antecedent high blood pressure and prevention through BP management. Risk and prevention evidence do not determine individual heart-failure etiology. Confirm longitudinal BP burden, objective cardiac phenotype, chronology and competing causes; use the corrected guideline." }],
  ["hypertensive-heart-disease->congestive-heart-failure", { pmid: "36082670", kind: "CONDITIONAL_MECHANISM", scopeLimited: true, rationale: "Research only: The cited clinical review describes cardiac remodeling in hypertensive heart disease and progression to clinical heart failure. That recognized progression mechanism merits evaluation when compatible hypertensive cardiac disease precedes failure; it does not establish individual causation. Confirm objective cardiac findings, subtype, time course and alternative etiologies." }],
  ["hypogonadism->osteoporosis", { pmid: "29499097", kind: "CONDITIONAL_MECHANISM", scopeLimited: true, rationale: "Research only: The cited andrology guideline describes testosterone-deficiency-associated bone loss and bone assessment in men with confirmed clinical hypogonadism. It does not establish fracture prevention through testosterone replacement or generalize to other populations. Confirm biochemical and clinical phenotype, bone-density findings, chronology and other osteoporosis contributors." }],
  ["implantable-cardiac-pacemaker->heart-valve-disorders", { pmid: "34389210", kind: "TREATMENT_SPECIFIC", scopeLimited: true, rationale: "Research only: The cited meta-analysis describes worsening tricuspid regurgitation after cardiac implantable electronic device placement, including lead interference, with heterogeneity. This is specific to compatible valve and lead anatomy, not all valve disorders or all pacemaker types. Confirm lead route, valve findings before and after implantation, chronology and competing causes." }],
  ["ovarian-cancer->peripheral-neuropathy", { pmid: "24582486", kind: "TREATMENT_SPECIFIC", scopeLimited: true, rationale: "Research only: The cited trial compared paclitaxel-containing chemotherapy schedules and reported different neuropathy outcomes. Both groups received the relevant treatment; this does not establish that ovarian cancer itself causes neuropathy. Confirm the actual neurotoxic regimen, exposure, baseline neurologic status, chronology and other neuropathy causes." }],
  ["pituitary-neoplasm->visual-impairment", { pmid: "32419072", kind: "SOURCE_RECONCILIATION_REQUIRED", scopeLimited: true, rationale: "Research only: The cited review and cohort concern nonfunctioning pituitary macroadenomas with optic-chiasm compression and visual outcomes after decompression. This is an anatomy-specific compressive mechanism, not an attribute of every pituitary lesion. Confirm objective optic-pathway involvement, visual findings, chronology and other causes; use the corrected referral figure, not the original erroneous figure." }],
  ["ptsd->erectile-dysfunction", { pmid: "19473282", kind: "TREATMENT_SPECIFIC", scopeLimited: true, rationale: "Research only: The cited cross-sectional study reports an association between SSRI exposure and impaired sexual function in men with sexual dysfunction. It is not a PTSD-specific aggravation study. Confirm relevant medication indication and actual exposure, erectile-function baseline and change, chronology, and other contributors; no direction or individual aggravation is inferred." }],
  ["pulmonary-hypertension->congestive-heart-failure", { pmid: "36017548", kind: "SOURCE_RECONCILIATION_REQUIRED", scopeLimited: true, rationale: "Research only: The cited ESC/ERS guideline describes right-sided heart failure in advanced pulmonary arterial hypertension and distinguishes pulmonary hypertension due to left-heart disease. This recognized mechanism is phenotype- and direction-specific, not a generic CHF conclusion. Confirm hemodynamic subtype, objective right-ventricular failure and chronology, including the reverse left-heart-disease pathway; use the corrected guideline." }],
  ["testicular-cancer->hypogonadism", { pmid: "27009402", kind: "TREATMENT_SPECIFIC", scopeLimited: true, rationale: "Research only: The cited meta-analysis reports testosterone-deficiency risk differing by treatment, including chemotherapy and radiotherapy compared with orchiectomy alone. This is treatment-specific late-effect research, not automatic attribution to testicular cancer itself. Confirm actual treatment and extent, baseline gonadal function, serial endocrine results, chronology and competing causes." }],
  ["urethral-stricture->hydronephrosis", { pmid: "8571802", kind: "CONDITIONAL_MECHANISM", scopeLimited: true, rationale: "Research only: The cited historical series reports upper-tract dilation among renal and ureteral complications of urethral stenosis. This is an obstruction-specific mechanism, not an inevitable outcome of every stricture. Confirm objective obstruction, imaging and severity, compatible chronology, response to treatment where documented, and other causes; seek newer corroboration." }],
]);

const causationStatus = "Neither individual causation nor individual aggravation is established by the cited evidence. This restricted relationship is a research lead only, not an individual nexus or probability determination.";

/**
 * Separate educational population evidence axis. This is not a change to the
 * authored KB, clinical approval, mapping rank, claim classification or
 * individual-nexus probability. A correction hold never upgrades a citation.
 */
export function getPopulationResearchEvidence(sourceId: string, targetId: string): PopulationResearchEvidence | null {
  const key = `${sourceId}->${targetId}`;
  const restriction = restrictedPairs.get(key);
  if (!restriction) return null;
  return {
    kind: restriction.kind,
    label: populationEvidenceLabels[restriction.kind],
    sourcePmid: restriction.pmid,
    summary: restriction.rationale,
    individualNexus: "NOT_ESTABLISHED",
    individualNexusExplanation: causationStatus,
    ...(key === "ptsd->erectile-dysfunction" ? {
      additionalResearch: {
        summary: "Additional abstract-level research: a large male Iraq/Afghanistan veteran cohort found more sexual dysfunction diagnoses or prescriptions among veterans with PTSD; this composite was not ED-specific. A small combat-veteran study reported more ED but had substantial medication imbalance. A systematic review found mixed ED-specific results and largely cross-sectional designs. These findings support investigating a population association separately from medication effects, not an individual causal or aggravation conclusion. Full-text/qualified review remains pending.",
        pmids: ["23679562", "12429320", "34257051"],
      },
    } : {}),
  };
}

export function formatPopulationResearchEvidence(evidence: PopulationResearchEvidence): string {
  return [
    `Population-level medical evidence: ${evidence.label}. ${evidence.summary} Source: https://pubmed.ncbi.nlm.nih.gov/${evidence.sourcePmid}/`,
    ...(evidence.additionalResearch ? [`${evidence.additionalResearch.summary} Unapproved supplementary research leads: ${evidence.additionalResearch.pmids.map(pmid => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`).join("; ")}`] : []),
    `Individual nexus: Not established. ${evidence.individualNexusExplanation}`,
  ].join("\n");
}

export function isAssociationRestricted(sourceId: string, targetId: string): boolean {
  return restrictedPairs.has(`${sourceId}->${targetId}`);
}

/** A scope-limited lead may describe a recognized conditional mechanism.
 * The association-only legal output lane withholds individual nexus, not the
 * underlying population-level evidence. */
export function isScopeLimitedResearch(sourceId: string, targetId: string): boolean {
  return restrictedPairs.get(`${sourceId}->${targetId}`)?.scopeLimited === true;
}

export function restrictionResearchLabel(sourceId: string, targetId: string): string | null {
  if (!isAssociationRestricted(sourceId, targetId)) return null;
  return isScopeLimitedResearch(sourceId, targetId)
    ? "Scope-limited research — individual causation and aggravation not established."
    : "Association-only research — individual causation and aggravation not established.";
}

export const scopeLimitedResearchExplanation = "The cited evidence describes a population-level or conditional relationship. A recognized mechanism can be relevant to research without establishing an individual causal or aggravation nexus. Confirm the source-specific requirements in the individual record.";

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
