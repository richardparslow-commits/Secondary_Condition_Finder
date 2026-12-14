import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  classSynonymTerms,
  crossReferenceFdaLabelsWithKb,
  loadPublishedKbMappings,
  medicationIntakeCandidateTerms,
} from "../scripts/lib/fda-labels-kb-crossref.mjs";
import { kbCrossReferenceForManifest, reviewQueueLines } from "../scripts/tiger-fda-labels-dev.mjs";

const KB_DIR = path.join(process.cwd(), "data", "knowledge-base");

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

/** Every string the cross-reference could ever emit, for the public-only assertion. */
function collectStrings(value: unknown, found: string[] = []): string[] {
  if (typeof value === "string") found.push(value);
  else if (Array.isArray(value)) value.forEach((entry) => collectStrings(entry, found));
  else if (value && typeof value === "object") Object.entries(value).forEach(([, entry]) => collectStrings(entry, found));
  return found;
}

function labelRecord(overrides: Record<string, unknown>) {
  return {
    hasBoxedWarning: false,
    boxedWarningCohortMatch: false,
    needsReview: false,
    reviewReasons: [],
    labeledCohortPairs: [],
    unlabeledCohortPairs: [],
    ...overrides,
  };
}

type CrossRefEdge = {
  file: string;
  primaryId: string;
  secondaryId: string;
  etiologicalConsensus: string;
  verified: boolean;
};

type CrossRefEntry = {
  drugGenericName: string;
  baseIngredientName: string;
  cohortDrugClass: string;
  hasBoxedWarning: boolean;
  boxedWarningCohortMatch: boolean;
  flagged: boolean;
  cohortSecondaryConditionSlugs: string[];
  kbEdgeCount: number;
  affectedEdges: CrossRefEdge[];
  intakeScope: string;
  intakeRecognized: boolean;
  matchedIntakeTerms: string[];
  coverageGap: boolean;
};

type CrossRef = {
  schemaVersion: number;
  runId?: string | null;
  checkedAt?: string | null;
  publicOnly: boolean;
  disposition: string;
  kb: { source: string; mappingFileCount: number; publishedSuggestionCount: number };
  summary: {
    labelRecords: number;
    flaggedRecords: number;
    boxedWarningCohortHits: number;
    kbEdgeMatchedRecords: number;
    intakeRecognizedRecords: number;
    coverageGapRecords: number;
    distinctAffectedEdges: number;
  };
  drugs: CrossRefEntry[];
  crossrefSha256: string;
};

type PublishedKbMapping = {
  file: string;
  primaryId: string;
  published: boolean;
  suggestions: { secondaryId: string; etiologicalConsensus: string; verified: boolean }[];
};

const asCrossRef = (value: unknown): CrossRef => value as CrossRef;
const asPublishedMappings = (value: unknown): PublishedKbMapping[] => value as PublishedKbMapping[];

/** A cross-reference that drops a requested drug is a defect, so fail loudly in the test. */
function findEntry(result: CrossRef, drugGenericName: string): CrossRefEntry {
  const entry = result.drugs.find((candidate) => candidate.drugGenericName === drugGenericName);
  if (!entry) throw new Error(`cross-reference omitted ${drugGenericName}`);
  return entry;
}

/** Published mapping whose authored rationale and evidence gaps both name the class. */
const NSAID_MAPPING = {
  file: "data/knowledge-base/peptic-ulcer-disease.json",
  id: "peptic-ulcer-disease",
  draft: false,
  suggestions: [
    {
      conditionId: "chronic-kidney-disease",
      rank: 1,
      rationale:
        "Require documented nonsteroidal anti-inflammatory (meloxicam) exposure for the primary condition before separately established chronic kidney disease with compatible chronology.",
      evidenceGaps: ["Independent diagnoses", "Documented NSAID dose, duration, and timing"],
      pathwayIntelligence: {
        pathways: ["treatment-complication"],
        causalChain: "Primary condition -> documented meloxicam exposure -> chronic kidney disease",
        issuesToResolve: ["Identify the exact NSAID, including meloxicam, dose, and duration"],
      },
      causalMechanism: {
        mechanismCategory: "PHARMACOLOGICAL_IATROGENIC",
        primaryVector: "NSAID exposure -> renal impairment",
        hypothesizedOnly: true,
      },
      evidentiaryProfile: {
        etiologicalConsensus: "CONTESTED_REQUIRES_SPECIFIC_EVIDENCE",
        conservativeRationale: "This relationship is supported as an association only.",
        evidenceGaps: "Documented NSAID exposure and compatible chronology",
        alternativeEtiologiesToRuleOut: ["Other renal causes"],
        alternativeEtiologyTags: ["analgesic-nephropathy"],
        requiresSpecificDbqEvidence: true,
      },
      sourceReferences: [
        { citation: "PMID 11111111", note: "NSAID nephrotoxicity cohort", verified: true },
        { citation: "PMID 11111112", note: "Analgesic exposure review", verified: true },
      ],
    },
  ],
};

describe("DailyMed/openFDA label to KB & Priority 2 intake cross-reference", () => {
  it("joins a covered NSAID cohort hit to published KB edges and recognized intake terms", () => {
    const record = labelRecord({
      drugGenericName: "MELOXICAM",
      baseIngredientName: "MELOXICAM",
      cohortDrugClass: "NSAID",
      hasBoxedWarning: true,
      boxedWarningCohortMatch: true,
      needsReview: true,
      reviewReasons: ["boxed-warning-cohort-hit"],
      labeledCohortPairs: ["chronic-kidney-disease"],
      unlabeledCohortPairs: ["peptic-ulcer-disease"],
    });

    const result = crossReferenceFdaLabelsWithKb([record], { kbMappings: [NSAID_MAPPING] });
    const entry = result.drugs[0];

    expect(result.kb.source).toBe("injected KB mappings");
    expect(entry.kbEdgeCount).toBe(1);
    expect(entry.affectedEdges).toEqual([
      {
        file: "data/knowledge-base/peptic-ulcer-disease.json",
        primaryId: "peptic-ulcer-disease",
        secondaryId: "chronic-kidney-disease",
        etiologicalConsensus: "CONTESTED_REQUIRES_SPECIFIC_EVIDENCE",
        verified: true,
      },
    ]);
    expect(entry.boxedWarningCohortMatch).toBe(true);
    expect(entry.flagged).toBe(true);
    expect(entry.intakeScope).toBe("cohort-secondary-conditions");
    expect(entry.matchedIntakeTerms).toContain("NSAID");
    expect(entry.matchedIntakeTerms).toContain("nonsteroidal anti-inflammatory");
    expect(entry.matchedIntakeTerms).toContain("MELOXICAM");
    expect(entry.coverageGap).toBe(false);
    expect(result.summary).toMatchObject({
      labelRecords: 1,
      flaggedRecords: 1,
      boxedWarningCohortHits: 1,
      kbEdgeMatchedRecords: 1,
      intakeRecognizedRecords: 1,
      coverageGapRecords: 0,
      distinctAffectedEdges: 1,
    });
  });

  it("flags a boxed-warning cohort hit with no published edge and no intake term as a coverage gap", () => {
    const quinoloneFreeMappings = [
      {
        file: "data/knowledge-base/ptsd.json",
        id: "ptsd",
        draft: false,
        suggestions: [
          {
            conditionId: "erectile-dysfunction",
            rank: 1,
            rationale: "Require documented SSRI exposure before separately diagnosed erectile dysfunction.",
            evidenceGaps: ["Documented SSRI agent, dose, and timing"],
            evidentiaryProfile: {
              etiologicalConsensus: "IATROGENIC_TREATMENT_EFFECT",
              conservativeRationale: "This relationship is supported as a treatment effect only.",
              evidenceGaps: "Documented SSRI exposure",
              alternativeEtiologiesToRuleOut: ["Other causes"],
            },
            sourceReferences: [{ citation: "PMID 22222221", note: "SSRI sexual dysfunction cohort", verified: true }],
          },
        ],
      },
    ];

    const record = labelRecord({
      drugGenericName: "CIPROFLOXACIN HYDROCHLORIDE",
      cohortDrugClass: "FLUOROQUINOLONE",
      hasBoxedWarning: true,
      boxedWarningCohortMatch: true,
      needsReview: true,
      reviewReasons: ["boxed-warning-cohort-hit"],
      unlabeledCohortPairs: ["peripheral-neuropathy"],
    });

    const identity = medicationIntakeCandidateTerms(record);
    expect(identity.baseIngredientName).toBe("CIPROFLOXACIN");
    expect(identity.candidateTerms).toEqual(
      ["CIPROFLOXACIN", "CIPROFLOXACIN HYDROCHLORIDE", "FLUOROQUINOLONE", "fluoroquinolone", "quinolone"]
        .sort((a, b) => a.localeCompare(b, "en")),
    );

    const result = crossReferenceFdaLabelsWithKb([record], { kbMappings: quinoloneFreeMappings });
    const entry = result.drugs[0];
    expect(entry.kbEdgeCount).toBe(0);
    expect(entry.affectedEdges).toEqual([]);
    expect(entry.intakeRecognized).toBe(false);
    expect(entry.matchedIntakeTerms).toEqual([]);
    expect(entry.coverageGap).toBe(true);
    expect(result.summary.coverageGapRecords).toBe(1);
  });

  it("treats a boxed cohort hit named only in pathway intelligence as a gap because no intake term is recognizable", () => {
    const pathwayOnlyMapping = {
      file: "data/knowledge-base/osteoarthritis.json",
      id: "osteoarthritis",
      draft: false,
      suggestions: [
        {
          conditionId: "peripheral-neuropathy",
          rank: 1,
          rationale: "Require documented qualifying treatment exposure before the separately diagnosed secondary condition.",
          evidenceGaps: ["Documentation of the qualifying treatment used for the primary condition"],
          pathwayIntelligence: {
            pathways: ["treatment-complication"],
            issuesToResolve: ["Identify the levofloxacin named in the record"],
          },
          evidentiaryProfile: {
            etiologicalConsensus: "NOT_ESTABLISHED",
            conservativeRationale: "Association only; no individual nexus is asserted.",
            evidenceGaps: "Treatment documentation",
            alternativeEtiologiesToRuleOut: ["Age-related degeneration"],
          },
          sourceReferences: [{ citation: "PMID 33333331", note: "Treatment complication proposition", verified: false }],
        },
      ],
    };

    const record = labelRecord({
      drugGenericName: "LEVOFLOXACIN",
      cohortDrugClass: "FLUOROQUINOLONE",
      hasBoxedWarning: true,
      boxedWarningCohortMatch: true,
      needsReview: true,
      reviewReasons: ["boxed-warning-cohort-hit"],
      unlabeledCohortPairs: ["peripheral-neuropathy"],
    });

    const result = crossReferenceFdaLabelsWithKb([record], { kbMappings: [pathwayOnlyMapping] });
    const entry = result.drugs[0];

    // The edge is real (the authored pathway names the drug) but Priority 2 matches
    // only rationale and evidence gaps, so no reported term would be highlighted.
    expect(entry.kbEdgeCount).toBe(1);
    expect(entry.affectedEdges[0]).toMatchObject({ secondaryId: "peripheral-neuropathy", verified: false });
    expect(entry.matchedIntakeTerms).toEqual([]);
    expect(entry.coverageGap).toBe(true);
  });

  it("never counts draft or quarantine mappings as affected edges", () => {
    const draftMapping = { ...NSAID_MAPPING, file: "data/knowledge-base/draft-bowel.json", id: "draft-bowel", draft: true };
    const quarantineMapping = {
      file: "data/knowledge-base/retired-joint.json",
      id: "retired-joint",
      draft: false,
      quarantine: { reason: "identity-retired", record: "data/knowledge-base-quarantine/retired-joint.json" },
      suggestions: [],
    };
    const record = labelRecord({
      drugGenericName: "NAPROXEN",
      cohortDrugClass: "NSAID",
      boxedWarningCohortMatch: true,
      needsReview: true,
      reviewReasons: ["boxed-warning-cohort-hit"],
      labeledCohortPairs: ["chronic-kidney-disease"],
    });

    const withoutPublished = crossReferenceFdaLabelsWithKb([record], { kbMappings: [draftMapping, quarantineMapping] });
    expect(withoutPublished.kb.mappingFileCount).toBe(0);
    expect(withoutPublished.drugs[0].kbEdgeCount).toBe(0);
    expect(withoutPublished.drugs[0].coverageGap).toBe(true);

    const withPublished = crossReferenceFdaLabelsWithKb([record], { kbMappings: [draftMapping, quarantineMapping, NSAID_MAPPING] });
    expect(withPublished.kb.mappingFileCount).toBe(1);
    expect(withPublished.drugs[0].kbEdgeCount).toBe(1);
    expect(withPublished.drugs[0].coverageGap).toBe(false);
  });

  it("sorts every list and returns byte-identical output regardless of input order", () => {
    const mappings = [
      NSAID_MAPPING,
      {
        file: "data/knowledge-base/statin-mapping.json",
        id: "statin-mapping",
        draft: false,
        suggestions: [
          {
            conditionId: "peripheral-neuropathy",
            rank: 2,
            rationale: "Require documented statin exposure before separately diagnosed peripheral neuropathy.",
            evidenceGaps: ["Documented statin agent, dose, and duration"],
            evidentiaryProfile: {
              etiologicalConsensus: "IATROGENIC_TREATMENT_EFFECT",
              conservativeRationale: "Association only for other causes.",
              evidenceGaps: "Documented statin exposure",
              alternativeEtiologiesToRuleOut: ["Diabetes mellitus"],
            },
            sourceReferences: [{ citation: "PMID 44444441", note: "Statin neuropathy cohort", verified: true }],
          },
          {
            conditionId: "diabetes-mellitus-type-2",
            rank: 1,
            rationale: "HMG-CoA reductase inhibitor therapy is associated with a modest increase in diabetes mellitus incidence.",
            evidenceGaps: ["Serial fasting glucose and HbA1c results"],
            evidentiaryProfile: {
              etiologicalConsensus: "PROBABLE",
              conservativeRationale: "Association only; no individual nexus is asserted.",
              evidenceGaps: "Serial glucose documentation",
              alternativeEtiologiesToRuleOut: ["Prediabetes"],
            },
            sourceReferences: [{ citation: "PMID 44444442", note: "Statin glycaemic cohort", verified: false }],
          },
        ],
      },
    ];

    const records = [
      labelRecord({
        drugGenericName: "MELOXICAM",
        cohortDrugClass: "NSAID",
        boxedWarningCohortMatch: true,
        needsReview: true,
        reviewReasons: ["boxed-warning-cohort-hit"],
        labeledCohortPairs: ["chronic-kidney-disease"],
      }),
      labelRecord({
        drugGenericName: "ATORVASTATIN CALCIUM",
        cohortDrugClass: "STATIN",
        needsReview: true,
        reviewReasons: ["openfda-label-lag"],
        unlabeledCohortPairs: ["peripheral-neuropathy", "diabetes-mellitus-type-2"],
      }),
      labelRecord({
        drugGenericName: "OMEPRAZOLE",
        cohortDrugClass: "PPI",
        labeledCohortPairs: ["peptic-ulcer-disease"],
      }),
    ];

    const first = asCrossRef(crossReferenceFdaLabelsWithKb(records, { kbMappings: mappings }));
    const second = asCrossRef(crossReferenceFdaLabelsWithKb([...records].reverse(), { kbMappings: [...mappings].reverse() }));
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));

    expect(first.drugs.map((entry: { drugGenericName: string }) => entry.drugGenericName))
      .toEqual(["ATORVASTATIN CALCIUM", "MELOXICAM", "OMEPRAZOLE"]);

    const statin = findEntry(first, "ATORVASTATIN CALCIUM");
    expect(statin.kbEdgeCount).toBe(2);
    expect(statin.affectedEdges.map((edge) => `${edge.file}|${edge.secondaryId}`)).toEqual([
      "data/knowledge-base/statin-mapping.json|diabetes-mellitus-type-2",
      "data/knowledge-base/statin-mapping.json|peripheral-neuropathy",
    ]);
    expect(statin.matchedIntakeTerms)
      .toEqual([...statin.matchedIntakeTerms].sort((a, b) => a.localeCompare(b, "en")));
    expect(statin.coverageGap).toBe(false);

    const omeprazole = findEntry(first, "OMEPRAZOLE");
    expect(omeprazole.flagged).toBe(false);
    expect(omeprazole.boxedWarningCohortMatch).toBe(false);
    expect(omeprazole.kbEdgeCount).toBe(0);
    expect(omeprazole.matchedIntakeTerms).toEqual([]);
    expect(omeprazole.coverageGap).toBe(false);

    expect(first.summary).toMatchObject({
      labelRecords: 3,
      flaggedRecords: 2,
      boxedWarningCohortHits: 1,
      coverageGapRecords: 0,
    });
  });

  it("emits only public bounded tokens and never an authored narrative string", () => {
    const record = labelRecord({
      drugGenericName: "MELOXICAM",
      cohortDrugClass: "NSAID",
      boxedWarningCohortMatch: true,
      needsReview: true,
      reviewReasons: ["boxed-warning-cohort-hit"],
      labeledCohortPairs: ["chronic-kidney-disease"],
    });
    const result = asCrossRef(crossReferenceFdaLabelsWithKb([record], { kbMappings: [NSAID_MAPPING] }));
    expect(result.publicOnly).toBe(true);

    const emitted = result.drugs.flatMap((entry) => [
      entry.drugGenericName,
      entry.baseIngredientName,
      entry.cohortDrugClass,
      entry.intakeScope,
      ...entry.cohortSecondaryConditionSlugs,
      ...entry.matchedIntakeTerms,
      ...entry.affectedEdges.flatMap((edge) => [edge.file, edge.primaryId, edge.secondaryId, edge.etiologicalConsensus]),
    ]);
    expect(emitted.length).toBeGreaterThan(0);
    for (const value of emitted) {
      expect(value.length).toBeGreaterThan(0);
      expect(value.length).toBeLessThanOrEqual(160);
      expect(value).toMatch(/^[A-Za-z0-9][A-Za-z0-9 ._()/&+-]*$/);
    }

    expect(JSON.stringify(result)).not.toContain("Require documented nonsteroidal");
    expect(JSON.stringify(result)).not.toContain("nephrotoxicity cohort");
    for (const value of collectStrings(result)) {
      expect(value.length).toBeLessThanOrEqual(160);
      expect(value).not.toContain("\n");
    }
  });

  it("expands cohort drug classes and rejects malformed label records instead of guessing", () => {
    expect(classSynonymTerms("NSAID"))
      .toEqual(["NSAID", "nonsteroidal anti-inflammatory"].sort((a, b) => a.localeCompare(b, "en")));
    expect(classSynonymTerms("FLUOROQUINOLONE"))
      .toEqual(["FLUOROQUINOLONE", "fluoroquinolone", "quinolone"].sort((a, b) => a.localeCompare(b, "en")));
    expect(classSynonymTerms("SOMETHING_NEW")).toEqual(["SOMETHING NEW"]);

    expect(() => crossReferenceFdaLabelsWithKb("not-an-array")).toThrow(/must be an array/);
    expect(() => crossReferenceFdaLabelsWithKb([{ cohortDrugClass: "NSAID" }])).toThrow(/drugGenericName/);
    expect(() => crossReferenceFdaLabelsWithKb([{ drugGenericName: "MELOXICAM", cohortDrugClass: "" }])).toThrow(/cohortDrugClass/);
    expect(() => kbCrossReferenceForManifest({ runId: "run", checkedAt: "2026-12-10T00:00:00.000Z", records: [] }))
      .toThrow(/manifest records are required/);
  });

  it("reads only published mappings from data/knowledge-base and joins the real cohort", () => {
    type CohortPair = { drugGenericName: string; drugClass: string; secondaryConditionSlug: string };

    const mappings = asPublishedMappings(loadPublishedKbMappings());
    const onDisk = fs.readdirSync(KB_DIR).filter((name) => name.endsWith(".json")).length;
    expect(mappings.length).toBeGreaterThanOrEqual(100);
    // Draft mappings and quarantined pointer records must stay out of the join.
    expect(mappings.length).toBeLessThan(onDisk);
    for (const mapping of mappings) {
      expect(mapping.file).toMatch(/^data\/knowledge-base\/[^/]+\.json$/);
      expect(mapping.published).toBe(true);
      expect(mapping.suggestions.length).toBeGreaterThan(0);
    }

    const cohort = JSON.parse(readRepoFile("scripts/lib/openfda-faers-cohort.json")) as { pairs: CohortPair[] };
    const slugsByDrug = new Map<string, string[]>();
    const classByDrug = new Map<string, string>();
    for (const pair of cohort.pairs) {
      slugsByDrug.set(pair.drugGenericName, [...(slugsByDrug.get(pair.drugGenericName) ?? []), pair.secondaryConditionSlug]);
      classByDrug.set(pair.drugGenericName, pair.drugClass);
    }
    const records = [...slugsByDrug.entries()].map(([drugGenericName, slugs]) => labelRecord({
      drugGenericName,
      cohortDrugClass: classByDrug.get(drugGenericName),
      boxedWarningCohortMatch: true,
      needsReview: true,
      reviewReasons: ["boxed-warning-cohort-hit"],
      unlabeledCohortPairs: slugs,
    }));

    const corpusRaw = fs.readdirSync(KB_DIR)
      .filter((name) => name.endsWith(".json"))
      .map((name) => fs.readFileSync(path.join(KB_DIR, name), "utf8"))
      .join("\n");

    const result = asCrossRef(crossReferenceFdaLabelsWithKb(records));
    expect(result.kb.source).toBe("data/knowledge-base (published mappings only)");
    expect(result.summary.labelRecords).toBe(records.length);
    expect(asCrossRef(crossReferenceFdaLabelsWithKb([...records].reverse())).crossrefSha256).toBe(result.crossrefSha256);
    for (const entry of result.drugs) {
      expect(entry.cohortSecondaryConditionSlugs.length).toBeGreaterThan(0);
      expect(entry.intakeScope).toBe("cohort-secondary-conditions");
    }

    const cipro = findEntry(result, "CIPROFLOXACIN HYDROCHLORIDE");
    if (!/\bquinolone\b/i.test(corpusRaw)) {
      // The published corpus names no fluoroquinolone at all: a boxed cohort hit for a
      // fluoroquinolone must be reported as a coverage gap, not silently counted as covered.
      expect(cipro.kbEdgeCount).toBe(0);
      expect(cipro.matchedIntakeTerms).toEqual([]);
      expect(cipro.coverageGap).toBe(true);
    } else {
      expect(cipro.kbEdgeCount).toBeGreaterThan(0);
    }
    if (/\bcorticosteroid\b/i.test(corpusRaw)) {
      expect(findEntry(result, "PREDNISONE").kbEdgeCount).toBeGreaterThan(0);
    }
  });

  it("wires the cross-reference into the Tiger DEV probe artifact and the zero-PHI review queue", () => {
    const tiger = readRepoFile("scripts/tiger-fda-labels-dev.mjs");
    expect(tiger).toContain('from "./lib/fda-labels-kb-crossref.mjs"');
    expect(tiger).toContain("export function kbCrossReferenceForManifest");
    expect(tiger).toContain("export function reviewQueueLines");
    expect(tiger).toContain("kbCrossReference: kbCrossReferenceForManifest(doc)");
    expect(tiger).toContain("| KB edges: ${entry.kbEdgeCount} | intake: ");
    // The cross-reference stays out of every write path: --dev-write appears only in the
    // setup and apply guards (each guard compares the flag and names it in its message).
    expect(tiger.match(/--dev-write/g) ?? []).toHaveLength(4);
    expect(tiger).not.toMatch(/crossRef\w*[^)]*--dev-write/);

    const workflow = readRepoFile(".github/workflows/fda-labels-dev.yml");
    expect(workflow).toContain('"scripts/lib/fda-labels-kb-crossref.mjs"');
    expect(workflow).toContain('"tests/fda-labels-kb-crossref.test.ts"');
    expect(workflow).toContain("node scripts/lib/fda-labels-kb-crossref.mjs");
    expect(workflow).toContain("reviewQueueLines(flagged, kbCrossRef)");
    expect(workflow).toContain("## Review queue");
    expect(workflow).toContain('cron: "53 6 * * 5"');
    expect(workflow).toContain("environment: tiger-dev-research");
    expect(workflow).toContain("issues: write");
    expect(workflow).not.toMatch(/--dev-write\s+fda-labels-kb-crossref/);

    const meloxicam = labelRecord({
      drugGenericName: "MELOXICAM",
      cohortDrugClass: "NSAID",
      boxedWarningCohortMatch: true,
      needsReview: true,
      reviewReasons: ["boxed-warning-cohort-hit"],
      labeledCohortPairs: ["chronic-kidney-disease"],
    });
    const cipro = labelRecord({
      drugGenericName: "CIPROFLOXACIN HYDROCHLORIDE",
      cohortDrugClass: "FLUOROQUINOLONE",
      boxedWarningCohortMatch: true,
      needsReview: true,
      reviewReasons: ["boxed-warning-cohort-hit", "openfda-label-lag"],
      unlabeledCohortPairs: ["peripheral-neuropathy"],
    });
    const doc = {
      runId: "0f0e2d1c-1111-5222-8333-444444444444",
      checkedAt: "2026-12-10T00:00:00.000Z",
      records: [meloxicam, cipro],
    };
    const crossRef = asCrossRef(kbCrossReferenceForManifest(doc, { kbMappings: [NSAID_MAPPING] }));

    expect(crossRef.runId).toBe(doc.runId);
    expect(crossRef.summary.coverageGapRecords).toBe(1);
    expect(reviewQueueLines([meloxicam, cipro], crossRef)).toEqual([
      "- MELOXICAM (NSAID): boxed-warning-cohort-hit | KB edges: 1 | intake: covered",
      "- CIPROFLOXACIN HYDROCHLORIDE (FLUOROQUINOLONE): boxed-warning-cohort-hit, openfda-label-lag | KB edges: 0 | intake: gap",
    ]);
    expect(reviewQueueLines([], crossRef)).toEqual(["- none"]);
  });
});
