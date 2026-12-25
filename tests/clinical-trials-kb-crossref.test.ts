import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  crossReferenceClinicalTrialsWithKb,
  loadPublishedKbMappings,
} from "../scripts/lib/clinical-trials-kb-crossref.mjs";
import { kbCrossReferenceForManifest, reviewQueueLines } from "../scripts/tiger-clinical-trials-dev.mjs";

const KB_DIR = path.join(process.cwd(), "data", "knowledge-base");

interface StudyEntry {
  nctId: string;
  sponsorAgency: string;
  topicDomains: string[];
  conditions: string[];
  matchedKbConditions: string[];
  resultPmids: string[];
  untrackedResultPmids: string[];
  reviewReasons: string[];
  flagged: boolean;
  matchedConditionIds: string[];
  kbEdgeCount: number;
  affectedEdges: { file: string; primaryId: string; secondaryId: string; etiologicalConsensus: string; verified: boolean }[];
  upgradeableEdgeCount: number;
  upgradeCandidate: boolean;
  verifiedTrialResultPmids: string[];
  registryPublicationReviews: { pmid: string; kind: string }[];
  reviewedSymptomContextEdges: { primaryId: string; secondaryId: string }[];
}

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function collectStrings(value: unknown, found: string[] = []): string[] {
  if (typeof value === "string") found.push(value);
  else if (Array.isArray(value)) value.forEach((entry) => collectStrings(entry, found));
  else if (value && typeof value === "object") Object.entries(value).forEach(([, entry]) => collectStrings(entry, found));
  return found;
}

function studyRecord(overrides: Record<string, unknown>) {
  return {
    nctId: "NCT00000000",
    sponsorAgency: "VA",
    topicDomains: ["ptsd-comorbidities"],
    conditions: [],
    matchedKbConditions: [],
    resultPmids: [],
    untrackedResultPmids: [],
    reviewReasons: [],
    needsReview: false,
    ...overrides,
  };
}

const NEUROPATHY_MAPPING = {
  file: "data/knowledge-base/peripheral-neuropathy.json",
  id: "peripheral-neuropathy",
  draft: false,
  suggestions: [
    {
      conditionId: "tinnitus",
      rank: 1,
      rationale: "Require documented peripheral neuropathy exposure before separately established tinnitus with compatible chronology.",
      evidenceGaps: ["Independent diagnoses", "Documented neuropathy type, severity, and timing"],
      pathwayIntelligence: {
        pathways: ["disease-progression"],
        causalChain: "Peripheral neuropathy -> central sensitization -> tinnitus",
        issuesToResolve: ["Identify the exact neuropathy subtype and timing"],
      },
      causalMechanism: {
        mechanismCategory: "NEUROLOGICAL_DEGENERATION",
        primaryVector: "Peripheral nerve damage -> auditory pathway dysfunction",
        hypothesizedOnly: true,
      },
      evidentiaryProfile: {
        etiologicalConsensus: "NOT_ESTABLISHED",
        conservativeRationale: "This relationship is supported as an association only.",
        evidenceGaps: "Documented neuropathy and compatible chronology",
        alternativeEtiologiesToRuleOut: ["Noise-induced hearing loss", "Ototoxic medication"],
        alternativeEtiologyTags: ["noise-exposure", "ototoxicity"],
        requiresSpecificDbqEvidence: true,
      },
      sourceReferences: [
        { citation: "PMID 38888881", note: "Neuropathy-tinnitus cohort", verified: true },
        { citation: "PMID 38888882", note: "Peripheral nerve review", verified: true },
      ],
    },
  ],
};

const VA_CATALOG = [
  { id: "peripheral-neuropathy", name: "Peripheral Neuropathy", aliases: ["peripheral neuropathy", "polyneuropathy"] },
  { id: "tinnitus", name: "Tinnitus", aliases: ["tinnitus", "ringing in ears"] },
  { id: "ptsd", name: "PTSD", aliases: ["post-traumatic stress disorder", "PTSD"] },
  { id: "sleep-apnea", name: "Sleep Apnea", aliases: ["obstructive sleep apnea", "sleep apnea"] },
  { id: "hypertension", name: "Hypertension", aliases: ["high blood pressure", "hypertension"] },
];

interface CrossRef {
  schemaVersion: number;
  publicOnly: boolean;
  disposition: string;
  kb: { source: string; mappingFileCount: number; publishedSuggestionCount: number; trackedPmidsInCorpus: number };
  catalog: { conditionCount: number };
  summary: {
    studyRecords: number;
    flaggedRecords: number;
    kbEdgeMatchedRecords: number;
    upgradeCandidateRecords: number;
    untrackedResultPmidRecords: number;
    distinctAffectedEdges: number;
    flaggedDistinctAffectedEdges: number;
    flaggedStudyEdgeOccurrences: number;
    flaggedVerifiedTrialResultRecords: number;
    flaggedSymptomContextPairs: number;
  };
  studies: StudyEntry[];
  crossrefSha256: string;
}

function asCrossRef(value: unknown): CrossRef { return value as CrossRef; }

describe("ClinicalTrials.gov KB cross-reference", () => {
  it("joins co-listed exact conditions as context but never upgrades a KB edge", () => {
    const record = studyRecord({
      nctId: "NCT05550001",
      sponsorAgency: "VA",
      topicDomains: ["ptsd-comorbidities", "tinnitus-hearing-mental-health"],
      conditions: ["Peripheral Neuropathy", "Tinnitus"],
      matchedKbConditions: ["peripheral-neuropathy"],
      resultPmids: ["39999991", "39999992"],
      untrackedResultPmids: ["39999991", "39999992"],
      reviewReasons: ["recent-results-posted", "untracked-result-pmids"],
      needsReview: true,
    });

    const result = crossReferenceClinicalTrialsWithKb([record], {
      kbMappings: [NEUROPATHY_MAPPING],
      catalogConditions: VA_CATALOG,
    });
    const entry = result.studies[0];

    expect(result.kb.source).toBe("injected KB mappings");
    expect(entry.kbEdgeCount).toBe(1);
    expect(entry.affectedEdges).toEqual([
      {
        file: "data/knowledge-base/peripheral-neuropathy.json",
        primaryId: "peripheral-neuropathy",
        secondaryId: "tinnitus",
        etiologicalConsensus: "NOT_ESTABLISHED",
        verified: true,
      },
    ]);
    expect(entry.upgradeableEdgeCount).toBe(0);
    expect(entry.untrackedResultPmids).toEqual(["39999991", "39999992"]);
    expect(entry.verifiedTrialResultPmids).toEqual([]);
    expect(entry.registryPublicationReviews).toEqual([{ pmid: "39999991", kind: "UNVERIFIED_REGISTRY_LINK" }, { pmid: "39999992", kind: "UNVERIFIED_REGISTRY_LINK" }]);
    expect(entry.matchedConditionIds).toContain("peripheral-neuropathy");
    expect(entry.matchedConditionIds).toContain("tinnitus");
    expect(entry.upgradeCandidate).toBe(false);
    expect(result.summary).toMatchObject({
      studyRecords: 1,
      flaggedRecords: 1,
      kbEdgeMatchedRecords: 1,
      upgradeCandidateRecords: 0,
      untrackedResultPmidRecords: 1,
      distinctAffectedEdges: 1,
    });
  });

  it("reports untracked PMIDs only when not already cited in the published corpus", () => {
    const mappingWithPmid = {
      ...NEUROPATHY_MAPPING,
      suggestions: [
        {
          ...NEUROPATHY_MAPPING.suggestions[0],
          sourceReferences: [
            { citation: "PMID 39999991", note: "Already cited", verified: true },
            { citation: "PMID 99999999", note: "Other", verified: true },
          ],
        },
      ],
    };

    const record = studyRecord({
      nctId: "NCT05550002",
      resultPmids: ["39999991", "39999992"],
      untrackedResultPmids: ["39999991", "39999992"],
      reviewReasons: ["untracked-result-pmids"],
      needsReview: true,
    });

    const result = crossReferenceClinicalTrialsWithKb([record], {
      kbMappings: [mappingWithPmid],
      catalogConditions: VA_CATALOG,
    });
    const entry = result.studies[0];
    expect(entry.untrackedResultPmids).toEqual(["39999992"]);
  });

  it("never counts draft or quarantine mappings as affected edges", () => {
    const draftMapping = { ...NEUROPATHY_MAPPING, file: "data/knowledge-base/draft-neuro.json", id: "draft-neuro", draft: true };
    const quarantineMapping = {
      file: "data/knowledge-base/retired-neuro.json",
      id: "retired-neuro",
      draft: false,
      quarantine: { reason: "identity-retired", record: "data/knowledge-base-quarantine/retired-neuro.json" },
      suggestions: [],
    };
    const record = studyRecord({
      nctId: "NCT05550003",
      conditions: ["Peripheral Neuropathy", "Tinnitus"],
      matchedKbConditions: ["peripheral-neuropathy"],
      reviewReasons: ["recent-results-posted"],
      needsReview: true,
    });

    const withoutPublished = crossReferenceClinicalTrialsWithKb([record], {
      kbMappings: [draftMapping, quarantineMapping],
      catalogConditions: VA_CATALOG,
    });
    expect(withoutPublished.kb.mappingFileCount).toBe(0);
    expect(withoutPublished.studies[0].kbEdgeCount).toBe(0);
    expect(withoutPublished.studies[0].upgradeCandidate).toBe(false);

    const withPublished = crossReferenceClinicalTrialsWithKb([record], {
      kbMappings: [draftMapping, quarantineMapping, NEUROPATHY_MAPPING],
      catalogConditions: VA_CATALOG,
    });
    expect(withPublished.kb.mappingFileCount).toBe(1);
    expect(withPublished.studies[0].kbEdgeCount).toBe(1);
    expect(withPublished.studies[0].upgradeCandidate).toBe(false);
  });


  it("sorts every list and returns byte-identical output regardless of input order", () => {
    const mappings = [
      NEUROPATHY_MAPPING,
      {
        file: "data/knowledge-base/tinnitus.json",
        id: "tinnitus",
        draft: false,
        suggestions: [
          {
            conditionId: "sleep-apnea",
            rank: 1,
            rationale: "Tinnitus is associated with incident sleep apnea in veterans.",
            evidenceGaps: ["Sleep study documentation"],
            evidentiaryProfile: {
              etiologicalConsensus: "ASSOCIATION_ONLY",
              conservativeRationale: "Association only.",
              evidenceGaps: "Sleep study documentation",
              alternativeEtiologiesToRuleOut: ["Obesity"],
            },
            sourceReferences: [{ citation: "PMID 44444441", note: "Tinnitus sleep cohort", verified: false }],
          },
        ],
      },
    ];

    const records = [
      studyRecord({
        nctId: "NCT05550001",
        sponsorAgency: "VA",
        topicDomains: ["ptsd-comorbidities", "tinnitus-hearing-mental-health"],
        conditions: ["Peripheral Neuropathy", "Tinnitus"],
        matchedKbConditions: ["peripheral-neuropathy"],
        resultPmids: ["39999991"],
        untrackedResultPmids: ["39999991"],
        reviewReasons: ["recent-results-posted", "untracked-result-pmids"],
        needsReview: true,
      }),
      studyRecord({
        nctId: "NCT05550002",
        conditions: ["Tinnitus"],
        matchedKbConditions: ["tinnitus"],
        reviewReasons: ["pre-pubmed-results"],
        needsReview: true,
      }),
      studyRecord({
        nctId: "NCT05550003",
        conditions: ["PTSD"],
        matchedKbConditions: ["ptsd"],
      }),
    ];

    const first = asCrossRef(crossReferenceClinicalTrialsWithKb(records, { kbMappings: mappings, catalogConditions: VA_CATALOG }));
    const second = asCrossRef(crossReferenceClinicalTrialsWithKb([...records].reverse(), { kbMappings: [...mappings].reverse(), catalogConditions: VA_CATALOG }));
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));

    expect(first.studies.map((entry: StudyEntry) => entry.nctId)).toEqual(["NCT05550001", "NCT05550002", "NCT05550003"]);

    const study1 = first.studies.find((entry: StudyEntry) => entry.nctId === "NCT05550001");
    expect(study1?.kbEdgeCount).toBe(1);
    expect(study1?.affectedEdges.map((e: { secondaryId: string }) => e.secondaryId).sort()).toEqual(["tinnitus"]);
    expect(study1?.upgradeableEdgeCount).toBe(0);
    expect(study1?.untrackedResultPmids).toEqual(["39999991"]);
    expect(study1?.upgradeCandidate).toBe(false);

    const study3 = first.studies.find((entry: StudyEntry) => entry.nctId === "NCT05550003");
    expect(study3?.flagged).toBe(false);
    expect(study3?.kbEdgeCount).toBe(0);
    expect(study3?.upgradeCandidate).toBe(false);

    expect(first.summary).toMatchObject({
      studyRecords: 3,
      flaggedRecords: 2,
      kbEdgeMatchedRecords: 1,
      upgradeCandidateRecords: 0,
      untrackedResultPmidRecords: 1,
    });
  });

  it("emits only public bounded tokens and never authored narrative", () => {
    const record = studyRecord({
      nctId: "NCT05550001",
      conditions: ["Peripheral Neuropathy", "Tinnitus"],
      matchedKbConditions: ["peripheral-neuropathy"],
      resultPmids: ["39999991"],
      untrackedResultPmids: ["39999991"],
      reviewReasons: ["recent-results-posted", "untracked-result-pmids"],
      needsReview: true,
    });
    const result = crossReferenceClinicalTrialsWithKb([record], {
      kbMappings: [NEUROPATHY_MAPPING],
      catalogConditions: VA_CATALOG,
    });
    expect(result.publicOnly).toBe(true);

    const emitted = result.studies.flatMap((entry) => [
      entry.nctId,
      entry.sponsorAgency,
      ...entry.topicDomains,
      ...entry.conditions,
      ...entry.matchedKbConditions,
      ...entry.resultPmids,
      ...entry.untrackedResultPmids,
      ...entry.reviewReasons,
      ...entry.matchedConditionIds,
      ...entry.affectedEdges.flatMap((edge) => [edge.file, edge.primaryId, edge.secondaryId, edge.etiologicalConsensus]),
    ]);
    for (const value of emitted) {
      expect(value.length).toBeGreaterThan(0);
      expect(value.length).toBeLessThanOrEqual(160);
      expect(value).toMatch(/^[A-Za-z0-9][A-Za-z0-9 ._()/&+-]*$/);
    }

    expect(JSON.stringify(result)).not.toContain("Require documented peripheral neuropathy");
    expect(JSON.stringify(result)).not.toContain("Neuropathy-tinnitus cohort");
    for (const value of collectStrings(result)) {
      expect(value.length).toBeLessThanOrEqual(160);
      expect(value).not.toContain("\n");
    }
  });

  it("validates input and rejects malformed study records", () => {
    expect(() => crossReferenceClinicalTrialsWithKb("not-an-array")).toThrow(/must be an array/);
    expect(() => crossReferenceClinicalTrialsWithKb([{ sponsorAgency: "VA" }])).toThrow(/nctId/);
    expect(() => crossReferenceClinicalTrialsWithKb([{ nctId: "NCT05550001", sponsorAgency: "" }])).toThrow(/sponsorAgency/);
    expect(() => kbCrossReferenceForManifest({ runId: "run", checkedAt: "2026-12-10T00:00:00.000Z", records: [] })).toThrow(/manifest records are required/);
  });

  it("reads only published mappings from data/knowledge-base and joins the real corpus", async () => {
    type PublishedKbMapping = {
      file: string;
      primaryId: string;
      published: boolean;
      suggestions: { secondaryId: string; etiologicalConsensus: string; verified: boolean; citedPmids: string[] }[];
    };

    const asPublishedMappings = (value: unknown): PublishedKbMapping[] => value as PublishedKbMapping[];
    const mappings = asPublishedMappings(loadPublishedKbMappings());
    const onDisk = fs.readdirSync(KB_DIR).filter((name) => name.endsWith(".json")).length;
    expect(mappings.length).toBeGreaterThanOrEqual(100);
    expect(mappings.length).toBeLessThan(onDisk);
    for (const mapping of mappings) {
      expect(mapping.file).toMatch(/^data\/knowledge-base\/[^/]+\.json$/);
      expect(mapping.published).toBe(true);
      expect(mapping.suggestions.length).toBeGreaterThan(0);
    }

    const cohort = JSON.parse(readRepoFile("scripts/lib/openfda-faers-cohort.json")) as { pairs: { drugGenericName: string; drugClass: string; secondaryConditionSlug: string }[] };
    const slugsByDrug = new Map<string, string[]>();
    for (const pair of cohort.pairs) {
      slugsByDrug.set(pair.drugGenericName, [...(slugsByDrug.get(pair.drugGenericName) ?? []), pair.secondaryConditionSlug]);
    }
    const records = [...slugsByDrug.entries()].map(([nctId, slugs]) => studyRecord({
      nctId: nctId.replace(/ /g, "-").substring(0, 8).toUpperCase(),
      conditions: slugs.map((s) => s.replace(/-/g, " ")),
      matchedKbConditions: slugs,
      reviewReasons: ["recent-results-posted"],
      needsReview: true,
    })).slice(0, 5);

    const result = crossReferenceClinicalTrialsWithKb(records);
    expect(result.kb.source).toBe("data/knowledge-base (published mappings only)");
    expect(result.summary.studyRecords).toBe(records.length);
    expect(crossReferenceClinicalTrialsWithKb([...records].reverse()).crossrefSha256).toBe(result.crossrefSha256);
    for (const entry of result.studies) {
      expect(entry.matchedKbConditions.length).toBeGreaterThan(0);
    }
  });

  it("wires the cross-reference into the Tiger DEV probe artifact and the zero-PHI review queue", () => {
    const tiger = readRepoFile("scripts/tiger-clinical-trials-dev.mjs");
    expect(tiger).toContain('from "./lib/clinical-trials-kb-crossref.mjs"');
    expect(tiger).toContain("export function kbCrossReferenceForManifest");
    expect(tiger).toContain("export function reviewQueueLines");
    expect(tiger).toContain("kbCrossReference: kbCrossReferenceForManifest(doc)");
        expect(tiger).toContain("catalog: ");
    expect(tiger.match(/--dev-write/g) ?? []).toHaveLength(4);
    expect(tiger).not.toMatch(/crossRef\w*[^)]*--dev-write/);

    const workflow = readRepoFile(".github/workflows/clinical-trials-dev.yml");
    expect(workflow).toContain('"scripts/lib/clinical-trials-kb-crossref.mjs"');
    expect(workflow).toContain('"tests/clinical-trials-kb-crossref.test.ts"');
    expect(workflow).toContain("node scripts/lib/clinical-trials-kb-crossref.mjs");
    expect(workflow).toContain("reviewQueueLines(flagged, kbCrossRef)");
    expect(workflow).toContain("## Newly resulted review queue");
    expect(workflow).toContain('cron: "29 7 * * 6"');
    expect(workflow).toContain("environment: tiger-dev-research");
    expect(workflow).toContain("issues: write");
    expect(workflow).not.toMatch(/--dev-write\s+clinical-trials-kb-crossref/);

    const vaStudy = studyRecord({
      nctId: "NCT05550001",
      sponsorAgency: "VA",
      conditions: ["Peripheral Neuropathy", "Tinnitus"],
      matchedKbConditions: ["peripheral-neuropathy"],
      resultPmids: ["39999991"],
      untrackedResultPmids: ["39999991"],
      reviewReasons: ["recent-results-posted", "untracked-result-pmids"],
      needsReview: true,
      resultsFirstPostDate: "2026-11-15",
    });
    const dodStudy = studyRecord({
      nctId: "NCT06660002",
      sponsorAgency: "DOD",
      conditions: ["PTSD"],
      matchedKbConditions: ["ptsd"],
      reviewReasons: ["pre-pubmed-results", "recent-results-posted"],
      needsReview: true,
      resultsFirstPostDate: "2026-11-20",
    });
    const doc = {
      runId: "0f0e2d1c-1111-5222-8333-444444444444",
      checkedAt: "2026-12-10T00:00:00.000Z",
      sinceDate: "2026-06-10",
      records: [vaStudy, dodStudy],
    };
    const crossRef = kbCrossReferenceForManifest(doc, { kbMappings: [NEUROPATHY_MAPPING], catalogConditions: VA_CATALOG });

    expect(crossRef.runId).toBe(doc.runId);
    expect(crossRef.summary.upgradeCandidateRecords).toBe(0);
    expect(reviewQueueLines([vaStudy, dodStudy], crossRef)).toEqual([
      "- NCT05550001 (VA, results 2026-11-15): recent-results-posted, untracked-registry-links | catalog: 2 | co-listed KB pairs: 1 | verified result links: 0 | symptom context: 0",
      "- NCT06660002 (DOD, results 2026-11-20): no-registry-result-link, recent-results-posted | catalog: 1 | co-listed KB pairs: 0 | verified result links: 0 | symptom context: 0",
    ]);
    expect(reviewQueueLines([], crossRef)).toEqual(["- none"]);
  });

  it("does not match broad topic words, rationale, title hints, one endpoint, or ambiguous aliases", () => {
    const ambiguousCatalog = [...VA_CATALOG, { id: "other-tinnitus", name: "Other Tinnitus", aliases: ["ringing in ears"] }];
    const rows = [
      studyRecord({ conditions: ["Peripheral Neuropathy"], matchedKbConditions: ["tinnitus"], topicDomains: ["tinnitus-hearing-mental-health"] }),
      studyRecord({ conditions: ["Peripheral Neuropathy", "ringing in ears"], matchedKbConditions: ["tinnitus"] }),
      studyRecord({ conditions: ["Peripheral Neuropathy", "noise-induced hearing loss"], topicDomains: ["tinnitus-hearing-mental-health"] }),
      studyRecord({ conditions: ["Peripheral Neuropathy", "Tinnitus symptoms"], briefTitle: "Tinnitus and peripheral neuropathy" }),
    ].map((row, i) => ({ ...row, nctId: `NCT0555000${i}`, needsReview: true }));
    const result = crossReferenceClinicalTrialsWithKb(rows, { kbMappings: [NEUROPATHY_MAPPING], catalogConditions: ambiguousCatalog });
    expect(result.studies.every((row: StudyEntry) => row.kbEdgeCount === 0 && row.upgradeCandidate === false)).toBe(true);
    expect(result.summary.flaggedDistinctAffectedEdges).toBe(0);
  });

  it("counts flagged study-pairs separately from all studies and never infers direction from co-listing", () => {
    const both = ["Peripheral Neuropathy", "Tinnitus"];
    const rows = [studyRecord({ nctId: "NCT05550001", conditions: both, needsReview: true }), studyRecord({ nctId: "NCT05550002", conditions: both })];
    const result = crossReferenceClinicalTrialsWithKb(rows, { kbMappings: [NEUROPATHY_MAPPING], catalogConditions: VA_CATALOG });
    expect(result.summary).toMatchObject({ distinctAffectedEdges: 1, flaggedDistinctAffectedEdges: 1, flaggedStudyEdgeOccurrences: 1, upgradeCandidateRecords: 0 });
    expect(result.studies.map((r: StudyEntry) => r.upgradeableEdgeCount)).toEqual([0, 0]);
    // List order is not causal direction. Reverse conditions are still only co-listed context.
    expect(crossReferenceClinicalTrialsWithKb([studyRecord({ conditions: both.reverse() })], { kbMappings: [NEUROPATHY_MAPPING], catalogConditions: VA_CATALOG }).studies[0].upgradeableEdgeCount).toBe(0);
  });

  it("distinguishes source-reviewed results, protocols, missing and stale registry links across the 15-trial snapshot", () => {
    const snapshot = JSON.parse(readRepoFile("scripts/lib/clinical-trials-publication-review.json")) as { studies: { nctId: string; resultsFirstPostDate: string; lastUpdatePostDate: string; conditions: string[]; registryLinkedPmids: string[]; symptomContextEdges: unknown[] }[] };
    const rows = snapshot.studies.map((s) => studyRecord({ ...s, resultPmids: s.registryLinkedPmids, untrackedResultPmids: s.registryLinkedPmids, needsReview: true }));
    const current = asCrossRef(crossReferenceClinicalTrialsWithKb(rows));
    expect(current.catalog.conditionCount).toBe(819);
    expect(current.summary).toMatchObject({ studyRecords: 15, flaggedRecords: 15, flaggedVerifiedTrialResultRecords: 1, flaggedSymptomContextPairs: 5, flaggedDistinctAffectedEdges: 1, upgradeCandidateRecords: 0 });
    const byId = new Map(current.studies.map((r) => [r.nctId, r]));
    expect(byId.get("NCT03127826")?.verifiedTrialResultPmids).toEqual(["37410465", "39842027"]);
    expect(byId.get("NCT05979844")?.registryPublicationReviews).toEqual([{ pmid: "38994348", kind: "PROTOCOL" }]);
    expect(byId.get("NCT05023317")?.registryPublicationReviews).toEqual([{ pmid: "38100057", kind: "QUALITATIVE_CONTEXT" }]);
    expect(byId.get("NCT04118283")?.registryPublicationReviews).toEqual([{ pmid: "41535739", kind: "CROSS_SECTIONAL_CONTEXT" }]);
    expect(byId.get("NCT05979844")?.reviewedSymptomContextEdges).toEqual([]);
    expect(byId.get("NCT04407767")?.reviewedSymptomContextEdges).toEqual([{ primaryId: "ptsd", secondaryId: "depressive-disorder" }]);
    const stale = crossReferenceClinicalTrialsWithKb(rows.map((r) => ({ ...r, lastUpdatePostDate: "2026-12-26" })));
    expect(stale.summary.flaggedVerifiedTrialResultRecords).toBe(0);
    expect(stale.summary.flaggedSymptomContextPairs).toBe(0);
    const changed = crossReferenceClinicalTrialsWithKb(rows.map((r) => ({ ...r, conditions: ["PTSD"] })));
    expect(changed.summary.flaggedVerifiedTrialResultRecords).toBe(0);
    expect(changed.studies.find((r: StudyEntry) => r.nctId === "NCT05979844")?.registryPublicationReviews[0].kind).toBe("UNVERIFIED_REGISTRY_LINK");
  });

  it("executes as a plain-Node CLI and produces valid JSON output", async () => {
    const { execFile } = await import("node:child_process");
    const { mkdtemp, readFile, rm, writeFile } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { promisify } = await import("node:util");

    const execFileAsync = promisify(execFile);
    const tempDir = await mkdtemp(join(tmpdir(), "tmp-crossref-test-"));

    try {
      const manifestPath = join(tempDir, "manifest.json");
      const outPath = join(tempDir, "crossref.json");

      const fixtureManifest = {
        schemaVersion: 1,
        runId: "cli-test-run",
        checkedAt: "2026-12-10T00:00:00.000Z",
        sinceDate: "2026-06-10",
        records: [
          {
            nctId: "NCT05550001",
            sponsorAgency: "VA",
            topicDomains: ["ptsd-comorbidities"],
            conditions: ["PTSD"],
            matchedKbConditions: ["ptsd"],
            resultPmids: ["39999991"],
            untrackedResultPmids: ["39999991"],
            reviewReasons: ["recent-results-posted", "untracked-result-pmids"],
            needsReview: true,
          },
        ],
      };

      await writeFile(manifestPath, JSON.stringify(fixtureManifest), "utf8");

      const scriptPath = join(process.cwd(), "scripts/lib/clinical-trials-kb-crossref.mjs");
      const { stdout, stderr } = await execFileAsync(
        process.execPath,
        [scriptPath, "--manifest", manifestPath, "--out", outPath],
        { timeout: 30000 },
      );

      expect(stderr).toBe("");
      const output = JSON.parse(stdout.trim());
      expect(output.kb).toBeDefined();
      expect(output.kb.mappingFileCount).toBeGreaterThan(0);
      expect(output.summary.studyRecords).toBe(1);
      expect(output.crossrefSha256).toMatch(/^[a-f0-9]{64}$/);

      // Also verify the written output file
      const written = JSON.parse(await readFile(outPath, "utf8"));
      expect(written.kb).toBeDefined();
      expect(written.summary).toBeDefined();
      expect(written.crossrefSha256).toBe(output.crossrefSha256);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
