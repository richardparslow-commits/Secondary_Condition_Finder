import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  crossReferenceFederalRegisterWithRegistryAndKb,
  documentCfrSections,
  documentDiagnosticCodes,
  loadPublishedKbMappings,
  loadRegulatoryActionRegistry,
  normalizeCfrSection,
  normalizeRin,
} from "../scripts/lib/federal-register-kb-crossref.mjs";
import { kbCrossReferenceForManifest, reviewQueueLines } from "../scripts/tiger-federal-register-dev.mjs";

const KB_DIR = path.join(process.cwd(), "data", "knowledge-base");
const CROSSREF_SCRIPT = path.join(process.cwd(), "scripts", "lib", "federal-register-kb-crossref.mjs");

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

function documentRecord(overrides: Record<string, unknown>) {
  return {
    documentNumber: "2026-01188",
    docType: "RULE",
    publicationDate: "2026-01-22",
    title: "Clarification of VA's Processing of Survivors Benefits Claims",
    actionText: "Final rule.",
    cfrParts: [3],
    cfrSections: ["3.152", "3.702"],
    rins: ["2900-AR32"],
    trackedRins: ["2900-AR32"],
    isTrackedDocument: true,
    isKbReferenced: false,
    kbReferenceCount: 0,
    openCommentPeriod: false,
    upcomingEffectiveDate: true,
    needsReview: true,
    reviewReasons: ["kb-section-rulemaking", "upcoming-effective-date"],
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
  documentNumber: string;
  docType: string;
  publicationDate: string;
  cfrCitations: string[];
  diagnosticCodes: string[];
  rins: string[];
  trackedRins: string[];
  openCommentPeriod: boolean;
  upcomingEffectiveDate: boolean;
  reviewReasons: string[];
  flagged: boolean;
  registryTracked: boolean;
  matchedRegistryIds: string[];
  matchedCfrCitations: string[];
  matchedDiagnosticCodes: string[];
  kbEdgeCount: number;
  affectedEdges: CrossRefEdge[];
  affectedEdgesTruncated: boolean;
  registryGap: boolean;
};

type CrossRef = {
  schemaVersion: number;
  runId?: string | null;
  checkedAt?: string | null;
  sinceDate?: string | null;
  publicOnly: boolean;
  disposition: string;
  kb: {
    source: string;
    mappingFileCount: number;
    publishedSuggestionCount: number;
    citedCfrCitationCount: number;
    citedDiagnosticCodeCount: number;
  };
  registry: {
    source: string;
    actionFileCount: number;
    trackedRinCount: number;
    trackedDocumentNumberCount: number;
    trackedCfrCitationCount: number;
    trackedDiagnosticCodeCount: number;
    partLevelReferenceCount: number;
  };
  summary: {
    documentRecords: number;
    flaggedRecords: number;
    openCommentPeriodRecords: number;
    upcomingEffectiveDateRecords: number;
    registryTrackedRecords: number;
    registryGapRecords: number;
    kbEdgeMatchedRecords: number;
    distinctAffectedEdges: number;
    truncatedEdgeLists: number;
  };
  maxReportedEdgesPerDocument: number;
  documents: CrossRefEntry[];
  crossrefSha256: string;
};

type PublishedKbMapping = {
  file: string;
  primaryId: string;
  published: boolean;
  suggestions: {
    secondaryId: string;
    etiologicalConsensus: string;
    verified: boolean;
    cfrSections: string[];
    diagnosticCodes: string[];
  }[];
};

const asCrossRef = (value: unknown): CrossRef => value as unknown as CrossRef;
const asPublishedMappings = (value: unknown): PublishedKbMapping[] => value as unknown as PublishedKbMapping[];

/** Fails loudly if the cross-reference drops a requested document. */
function findEntry(result: CrossRef, documentNumber: string): CrossRefEntry {
  const entry = result.documents.find((candidate) => candidate.documentNumber === documentNumber);
  if (!entry) throw new Error(`cross-reference omitted ${documentNumber}`);
  return entry;
}

/** Injected registry stand-ins shaped exactly like data/regulatory-actions/<RIN>.json. */
const REGISTRY_ACTIONS = [
  {
    rin: "2900-AR32",
    title: "Clarification of VA's Processing of Survivors Benefits Claims",
    cfrReferences: [
      { title: 38, part: 3, section: "3.152" },
      { title: 38, part: 3, section: "3.702" },
    ],
    federalRegisterDocuments: [
      { documentNumber: "2024-04895", cfrReferences: [{ title: 38, part: 3, section: "3.152" }] },
      { documentNumber: "2026-01188", cfrReferences: [{ title: 38, part: 3, section: "3.702" }] },
    ],
    impact: { affectedCfrReferences: [{ title: 38, part: 3, section: "3.152" }], affectedDiagnosticCodes: [] },
  },
  {
    rin: "2900-AS40",
    title: "Aid and Attendance and Diagnostic Code Amendments",
    cfrReferences: [{ title: 38, part: 4, section: "4.104" }],
    federalRegisterDocuments: [{ documentNumber: "2026-01875" }],
    impact: { affectedCfrReferences: [{ title: 38, part: 4, section: "4.104" }], affectedDiagnosticCodes: ["7009", "7018"] },
  },
];

/** Published mapping whose authored text cites 38 CFR 3.152 in both suggestions. */
const CFR_MAPPING = {
  file: "data/knowledge-base/ptsd.json",
  id: "ptsd",
  draft: false,
  suggestions: [
    {
      conditionId: "sleep-apnea",
      rank: 1,
      rationale: "Require documented 38 CFR 3.152 exposure for the primary condition before separately established sleep apnea with compatible chronology.",
      evidenceGaps: ["Independent diagnoses", "Documented CFR section, effective date, and timing"],
      pathwayIntelligence: {
        pathways: ["disease-progression"],
        causalChain: "Primary condition -> documented 3.152 exposure -> sleep apnea",
        issuesToResolve: ["Identify the exact CFR section, including 3.152, effective date, and timing"],
      },
      causalMechanism: {
        mechanismCategory: "PHARMACOLOGICAL_IATROGENIC",
        primaryVector: "38 CFR 3.152 exposure -> sleep apnea",
        hypothesizedOnly: true,
      },
      evidentiaryProfile: {
        etiologicalConsensus: "NOT_ESTABLISHED",
        conservativeRationale: "This relationship is supported as an association only.",
        evidenceGaps: "Documented CFR section exposure and compatible chronology",
        alternativeEtiologiesToRuleOut: ["Other causes"],
      },
      sourceReferences: [
        { citation: "38 CFR 3.152", note: "Primary-condition exposure cohort", verified: true },
        { citation: "PMID 11111112", note: "Exposure review", verified: true },
      ],
    },
    {
      conditionId: "depressive-disorder",
      rank: 2,
      rationale: "Documented 38 CFR 3.152 exposure is associated with a depressive disorder diagnosed afterward.",
      evidenceGaps: ["Documented 38 CFR 3.152 exposure and onset chronology"],
      evidentiaryProfile: {
        etiologicalConsensus: "ASSOCIATION_ONLY",
        conservativeRationale: "Association only; no individual nexus is asserted.",
        evidenceGaps: "Documented exposure",
        alternativeEtiologiesToRuleOut: ["Prior depressive disorder"],
      },
      sourceReferences: [{ citation: "38 CFR 3.152", note: "Depressive chronology cohort", verified: false }],
    },
  ],
};

/** Published mapping keyed by a Part 4 citation and an explicit Diagnostic Code. */
const DIAGNOSTIC_CODE_MAPPING = {
  file: "data/knowledge-base/tinnitus.json",
  id: "tinnitus",
  draft: false,
  suggestions: [
    {
      conditionId: "hearing-loss",
      rank: 1,
      rationale: "Ratings evaluated under 38 CFR 4.87 and Diagnostic Code 6260 precede separately established hearing loss with compatible audiometry.",
      evidenceGaps: ["Serial audiometry", "Documented Diagnostic Code 6260 ratings"],
      evidentiaryProfile: {
        etiologicalConsensus: "PROBABLE",
        conservativeRationale: "Association only; no individual nexus is asserted.",
        evidenceGaps: "Serial audiometry",
        alternativeEtiologiesToRuleOut: ["Noise exposure"],
      },
      sourceReferences: [{ citation: "38 CFR 4.87", note: "Audiometric rating cohort", verified: true }],
    },
  ],
};

describe("Federal Register Title 38 registry & KB cross-reference", () => {
  it("joins a registry-tracked final rule and reports an untracked proposed rule as a registry gap", () => {
    const trackedRule = documentRecord({});
    const gapProposedRule = documentRecord({
      documentNumber: "2026-07777",
      docType: "PRORULE",
      publicationDate: "2026-02-01",
      title: "Amendments to secondary condition adjudication under 38 CFR 3.310",
      actionText: "Proposed rule.",
      cfrSections: ["3.310"],
      rins: [],
      trackedRins: [],
      isTrackedDocument: false,
      openCommentPeriod: true,
      upcomingEffectiveDate: false,
      reviewReasons: ["open-comment-period", "untracked-title38-rulemaking"],
    });

    const result = crossReferenceFederalRegisterWithRegistryAndKb([trackedRule, gapProposedRule], {
      kbMappings: [CFR_MAPPING],
      registryActions: REGISTRY_ACTIONS,
    });

    expect(result.kb.source).toBe("injected KB mappings");
    expect(result.registry.source).toBe("injected regulatory actions");
    expect(result.registry).toMatchObject({
      actionFileCount: 2,
      trackedRinCount: 2,
      trackedDocumentNumberCount: 3,
      trackedCfrCitationCount: 3,
      trackedDiagnosticCodeCount: 2,
      partLevelReferenceCount: 0,
    });
    expect(result.kb).toMatchObject({ mappingFileCount: 1, publishedSuggestionCount: 2, citedCfrCitationCount: 1 });

    const tracked = findEntry(result, "2026-01188");
    expect(tracked.registryTracked).toBe(true);
    expect(tracked.matchedRegistryIds).toEqual(["2900-AR32"]);
    expect(tracked.cfrCitations).toEqual(["38 CFR 3.152", "38 CFR 3.702"]);
    expect(tracked.matchedCfrCitations).toEqual(["38 CFR 3.152"]);
    expect(tracked.kbEdgeCount).toBe(2);
    expect(tracked.affectedEdges).toEqual([
      {
        file: "data/knowledge-base/ptsd.json",
        primaryId: "ptsd",
        secondaryId: "depressive-disorder",
        etiologicalConsensus: "ASSOCIATION_ONLY",
        verified: false,
      },
      {
        file: "data/knowledge-base/ptsd.json",
        primaryId: "ptsd",
        secondaryId: "sleep-apnea",
        etiologicalConsensus: "NOT_ESTABLISHED",
        verified: true,
      },
    ]);
    expect(tracked.registryGap).toBe(false);

    const gap = findEntry(result, "2026-07777");
    expect(gap.registryTracked).toBe(false);
    expect(gap.matchedRegistryIds).toEqual([]);
    expect(gap.matchedCfrCitations).toEqual([]);
    expect(gap.kbEdgeCount).toBe(0);
    expect(gap.registryGap).toBe(true);

    expect(result.summary).toMatchObject({
      documentRecords: 2,
      flaggedRecords: 2,
      openCommentPeriodRecords: 1,
      upcomingEffectiveDateRecords: 1,
      registryTrackedRecords: 1,
      registryGapRecords: 1,
      kbEdgeMatchedRecords: 1,
      distinctAffectedEdges: 2,
      truncatedEdgeLists: 0,
    });
  });

  it("matches the registry by a normalized 38 CFR citation when neither document number nor RIN is known", () => {
    const proposedRule = documentRecord({
      documentNumber: "2026-05555",
      docType: "PRORULE",
      title: "Rating schedule amendments under 38 CFR 4.104",
      cfrParts: [4],
      cfrSections: [],
      rins: [],
      trackedRins: [],
      isTrackedDocument: false,
      openCommentPeriod: true,
      upcomingEffectiveDate: false,
      reviewReasons: ["open-comment-period", "untracked-title38-rulemaking"],
    });

    const result = crossReferenceFederalRegisterWithRegistryAndKb([proposedRule], {
      kbMappings: [DIAGNOSTIC_CODE_MAPPING],
      registryActions: REGISTRY_ACTIONS,
    });
    const entry = findEntry(result, "2026-05555");

    // The section survives only in the public title text, and the registry names it.
    expect(entry.cfrCitations).toEqual(["38 CFR 4.104"]);
    expect(entry.registryTracked).toBe(true);
    expect(entry.matchedRegistryIds).toEqual(["2900-AS40"]);
    expect(entry.registryGap).toBe(false);
    expect(entry.kbEdgeCount).toBe(0);
    expect(result.summary.registryGapRecords).toBe(0);
  });

  it("joins published KB edges by Diagnostic Code as well as by 38 CFR citation", () => {
    expect(normalizeRin("2900-ar32 ")).toBe("2900-AR32");
    expect(normalizeCfrSection(" 38 CFR § 4.71a ")).toBe("4.71a");
    expect(documentCfrSections({ title: "Amending 38 CFR 4.104 and 38 C.F.R. 3.310", cfrSections: [] }))
      .toEqual(["3.310", "4.104"]);
    expect(documentDiagnosticCodes({ title: "Ratings under Diagnostic Codes 6260 and 7009; DC 6113" }))
      .toEqual(["6113", "6260", "7009"]);

    const citationDoc = documentRecord({
      documentNumber: "2026-06001",
      docType: "PRORULE",
      title: "Audiometric evaluation under 38 CFR 4.87 (Diagnostic Code 6260)",
      cfrParts: [4],
      cfrSections: ["4.87"],
      rins: [],
      trackedRins: [],
      isTrackedDocument: false,
      openCommentPeriod: true,
      upcomingEffectiveDate: false,
      reviewReasons: ["open-comment-period", "untracked-title38-rulemaking"],
    });
    const codeOnlyDoc = documentRecord({
      documentNumber: "2026-06002",
      docType: "NOTICE",
      title: "Correction to Diagnostic Code 6260 rating criteria",
      actionText: "Notice.",
      cfrParts: [],
      cfrSections: [],
      rins: [],
      trackedRins: [],
      isTrackedDocument: false,
      openCommentPeriod: false,
      upcomingEffectiveDate: false,
      needsReview: false,
      reviewReasons: [],
    });

    const result = crossReferenceFederalRegisterWithRegistryAndKb([citationDoc, codeOnlyDoc], {
      kbMappings: [DIAGNOSTIC_CODE_MAPPING],
      registryActions: [],
    });

    const byCitation = findEntry(result, "2026-06001");
    expect(byCitation.matchedCfrCitations).toEqual(["38 CFR 4.87"]);
    expect(byCitation.matchedDiagnosticCodes).toEqual(["6260"]);
    expect(byCitation.kbEdgeCount).toBe(1);
    expect(byCitation.affectedEdges[0]).toMatchObject({ primaryId: "tinnitus", secondaryId: "hearing-loss", verified: true });
    // Flagged, with nothing in the registry naming it: a registry gap.
    expect(byCitation.registryGap).toBe(true);

    const byCode = findEntry(result, "2026-06002");
    expect(byCode.cfrCitations).toEqual([]);
    expect(byCode.diagnosticCodes).toEqual(["6260"]);
    expect(byCode.matchedCfrCitations).toEqual([]);
    expect(byCode.matchedDiagnosticCodes).toEqual(["6260"]);
    expect(byCode.kbEdgeCount).toBe(1);
    // Not flagged, so a missing registry record is not reported as a gap.
    expect(byCode.flagged).toBe(false);
    expect(byCode.registryGap).toBe(false);
    expect(result.summary.registryGapRecords).toBe(1);
  });

  it("never counts draft, quarantine, or graph pointer mappings as affected edges", () => {
    const draftMapping = { ...CFR_MAPPING, file: "data/knowledge-base/draft-ptsd.json", id: "draft-ptsd", draft: true };
    const quarantineMapping = {
      file: "data/knowledge-base/tmj-dysfunction.json",
      id: "tmj-dysfunction",
      draft: false,
      quarantine: { reason: "identity-retired", record: "data/knowledge-base-quarantine/tmj-dysfunction.json" },
      suggestions: CFR_MAPPING.suggestions,
    };
    const graphMapping = {
      file: "data/knowledge-base/graph-pointer.json",
      id: "graph-pointer",
      draft: false,
      graph: { node: "relationship-graph-export" },
      suggestions: CFR_MAPPING.suggestions,
    };
    const record = documentRecord({});

    const withoutPublished = crossReferenceFederalRegisterWithRegistryAndKb([record], {
      kbMappings: [draftMapping, quarantineMapping, graphMapping],
      registryActions: REGISTRY_ACTIONS,
    });
    expect(withoutPublished.kb.mappingFileCount).toBe(0);
    expect(withoutPublished.kb.publishedSuggestionCount).toBe(0);
    expect(withoutPublished.documents[0].kbEdgeCount).toBe(0);

    const withPublished = crossReferenceFederalRegisterWithRegistryAndKb([record], {
      kbMappings: [draftMapping, quarantineMapping, graphMapping, CFR_MAPPING],
      registryActions: REGISTRY_ACTIONS,
    });
    expect(withPublished.kb.mappingFileCount).toBe(1);
    expect(withPublished.documents[0].kbEdgeCount).toBe(2);
  });

  it("sorts every list and returns byte-identical output regardless of input order", () => {
    const mappings = [CFR_MAPPING, DIAGNOSTIC_CODE_MAPPING];
    const records = [
      documentRecord({}),
      documentRecord({
        documentNumber: "2026-04444",
        docType: "PRORULE",
        publicationDate: "2026-01-30",
        title: "Secondary condition framework under 38 CFR 3.152 and 38 CFR 4.87",
        cfrSections: ["4.87", "3.152"],
        rins: ["2900-AS40"],
        trackedRins: ["2900-AS40"],
        openCommentPeriod: true,
        upcomingEffectiveDate: false,
        reviewReasons: ["kb-section-rulemaking", "open-comment-period"],
      }),
      documentRecord({
        documentNumber: "2026-07777",
        docType: "PRORULE",
        publicationDate: "2026-02-01",
        title: "Amendments to secondary condition adjudication under 38 CFR 3.310",
        cfrSections: ["3.310"],
        rins: [],
        trackedRins: [],
        isTrackedDocument: false,
        openCommentPeriod: true,
        upcomingEffectiveDate: false,
        reviewReasons: ["open-comment-period", "untracked-title38-rulemaking"],
      }),
    ];

    const first = asCrossRef(crossReferenceFederalRegisterWithRegistryAndKb(records, {
      kbMappings: mappings,
      registryActions: REGISTRY_ACTIONS,
    }));
    const second = asCrossRef(crossReferenceFederalRegisterWithRegistryAndKb([...records].reverse(), {
      kbMappings: [...mappings].reverse(),
      registryActions: [...REGISTRY_ACTIONS].reverse(),
    }));

    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    expect(second.crossrefSha256).toBe(first.crossrefSha256);
    expect(first.documents.map((entry) => entry.documentNumber))
      .toEqual(["2026-01188", "2026-04444", "2026-07777"]);

    const both = findEntry(first, "2026-04444");
    expect(both.cfrCitations).toEqual(["38 CFR 3.152", "38 CFR 4.87"]);
    expect(both.matchedRegistryIds).toEqual(["2900-AR32", "2900-AS40"]);
    expect(both.kbEdgeCount).toBe(3);
    expect(both.affectedEdges.map((edge) => `${edge.file}|${edge.secondaryId}`)).toEqual([
      "data/knowledge-base/ptsd.json|depressive-disorder",
      "data/knowledge-base/ptsd.json|sleep-apnea",
      "data/knowledge-base/tinnitus.json|hearing-loss",
    ]);
    expect(first.summary).toMatchObject({
      documentRecords: 3,
      flaggedRecords: 3,
      registryTrackedRecords: 2,
      registryGapRecords: 1,
      kbEdgeMatchedRecords: 2,
      distinctAffectedEdges: 3,
    });
  });

  it("emits only public bounded tokens and never an authored narrative string", () => {
    const result = asCrossRef(crossReferenceFederalRegisterWithRegistryAndKb([documentRecord({})], {
      kbMappings: [CFR_MAPPING, DIAGNOSTIC_CODE_MAPPING],
      registryActions: REGISTRY_ACTIONS,
    }));
    expect(result.publicOnly).toBe(true);

    const emitted = result.documents.flatMap((entry) => [
      entry.documentNumber,
      entry.docType,
      entry.publicationDate,
      ...entry.cfrCitations,
      ...entry.diagnosticCodes,
      ...entry.rins,
      ...entry.trackedRins,
      ...entry.reviewReasons,
      ...entry.matchedRegistryIds,
      ...entry.matchedCfrCitations,
      ...entry.matchedDiagnosticCodes,
      ...entry.affectedEdges.flatMap((edge) => [edge.file, edge.primaryId, edge.secondaryId, edge.etiologicalConsensus]),
    ]);
    expect(emitted.length).toBeGreaterThan(0);
    for (const value of emitted) {
      expect(value.length).toBeGreaterThan(0);
      expect(value.length).toBeLessThanOrEqual(160);
      expect(value).toMatch(/^[A-Za-z0-9][A-Za-z0-9 ._()/&+-]*$/);
    }

    expect(JSON.stringify(result)).not.toContain("Require documented");
    expect(JSON.stringify(result)).not.toContain("Audiometric rating cohort");
    expect(JSON.stringify(result)).not.toContain("Clarification of VA");
    for (const value of collectStrings(result)) {
      expect(value.length).toBeLessThanOrEqual(160);
      expect(value).not.toContain("\n");
    }
  });

  it("validates input instead of guessing", () => {
    expect(() => crossReferenceFederalRegisterWithRegistryAndKb("not-an-array")).toThrow(/must be an array/);
    expect(() => crossReferenceFederalRegisterWithRegistryAndKb([{ docType: "RULE" }])).toThrow(/documentNumber/);
    expect(() => crossReferenceFederalRegisterWithRegistryAndKb([{ documentNumber: "2026-01188", docType: "UNKNOWN" }])).toThrow(/docType/);
    expect(() => crossReferenceFederalRegisterWithRegistryAndKb([{ documentNumber: "2026-01188", docType: "RULE", publicationDate: "Jan 2026" }])).toThrow(/publicationDate/);
    expect(() => crossReferenceFederalRegisterWithRegistryAndKb([documentRecord({ cfrSections: ["99.1"] })])).toThrow(/cfrSections entry/);
    expect(() => crossReferenceFederalRegisterWithRegistryAndKb([documentRecord({ rins: ["not-a-rin"] })])).toThrow(/rins entry/);
    expect(() => crossReferenceFederalRegisterWithRegistryAndKb([documentRecord({})], { registryActions: [{ rin: "nope" }] }))
      .toThrow(/registry action rin/);
    expect(() => kbCrossReferenceForManifest({ runId: "run", checkedAt: "2026-12-11T00:00:00.000Z", records: [] }))
      .toThrow(/manifest records are required/);
  });

  it("reads only published mappings and joins the real repository corpora read-only", () => {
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

    const registry = loadRegulatoryActionRegistry();
    expect(registry.actions.length).toBeGreaterThanOrEqual(4);
    expect(registry.actions.map((action: { rin: string }) => action.rin)).toContain("2900-AR32");
    expect([...registry.byDocumentNumber.keys()]).toContain("2026-01188");

    const registryDocument = documentRecord({});
    const untrackedSecondaryRule = documentRecord({
      documentNumber: "2026-77777",
      docType: "PRORULE",
      publicationDate: "2026-03-02",
      title: "Secondary condition service connection under 38 CFR 3.310",
      actionText: "Proposed rule.",
      cfrSections: ["3.310"],
      rins: [],
      trackedRins: [],
      isTrackedDocument: false,
      isKbReferenced: true,
      kbReferenceCount: 227,
      openCommentPeriod: true,
      upcomingEffectiveDate: false,
      reviewReasons: ["kb-section-rulemaking", "open-comment-period", "untracked-title38-rulemaking"],
    });

    const result = asCrossRef(crossReferenceFederalRegisterWithRegistryAndKb([registryDocument, untrackedSecondaryRule]));
    expect(result.kb.source).toBe("data/knowledge-base (published mappings only)");
    expect(result.registry.source).toBe("data/regulatory-actions");
    expect(result.summary.documentRecords).toBe(2);
    expect(asCrossRef(crossReferenceFederalRegisterWithRegistryAndKb([untrackedSecondaryRule, registryDocument])).crossrefSha256)
      .toBe(result.crossrefSha256);

    const tracked = findEntry(result, "2026-01188");
    expect(tracked.registryTracked).toBe(true);
    expect(tracked.matchedRegistryIds).toEqual(["2900-AR32"]);
    expect(tracked.registryGap).toBe(false);

    const secondary = findEntry(result, "2026-77777");
    expect(secondary.registryGap).toBe(true);
    expect(secondary.matchedCfrCitations).toEqual(["38 CFR 3.310"]);
    // The published corpus names 38 CFR 3.310 far more often than the artifact reports.
    expect(secondary.kbEdgeCount).toBeGreaterThan(result.maxReportedEdgesPerDocument);
    expect(secondary.affectedEdges.length).toBe(result.maxReportedEdgesPerDocument);
    expect(secondary.affectedEdgesTruncated).toBe(true);
    expect(result.summary.truncatedEdgeLists).toBe(1);
    expect(result.summary.distinctAffectedEdges).toBe(secondary.kbEdgeCount);
    for (const edge of secondary.affectedEdges) {
      expect(edge.file).toMatch(/^data\/knowledge-base\/[^/]+\.json$/);
    }
  });


  it("wires the cross-reference into the Tiger DEV probe artifact and the zero-PHI review queue", () => {
    const tiger = readRepoFile("scripts/tiger-federal-register-dev.mjs");
    expect(tiger).toContain('from "./lib/federal-register-kb-crossref.mjs"');
    expect(tiger).toContain("export function kbCrossReferenceForManifest");
    expect(tiger).toContain("export function reviewQueueLines");
    expect(tiger).toContain("kbCrossReference: kbCrossReferenceForManifest(doc)");
    expect(tiger).toContain("| registry: ");
    expect(tiger).toContain("| CFR: ${entry.matchedCfrCitations.length} | KB edges: ${entry.kbEdgeCount}");
    // The cross-reference stays out of every write path: --dev-write appears only in the
    // setup and apply guards (each guard compares the flag and names it in its message).
    expect(tiger.match(/--dev-write/g) ?? []).toHaveLength(4);
    expect(tiger).not.toMatch(/crossRef\w*[^)]*--dev-write/);

    const workflow = readRepoFile(".github/workflows/federal-register-dev.yml");
    expect(workflow).toContain('"scripts/lib/federal-register-kb-crossref.mjs"');
    expect(workflow).toContain('"tests/federal-register-kb-crossref.test.ts"');
    expect(workflow).toContain("npx vitest run tests/federal-register-kb-crossref.test.ts");
    expect(workflow).toContain("run: node scripts/lib/federal-register-kb-crossref.mjs");
    expect(workflow).toContain("reviewQueueLines(flagged, kbCrossRef)");
    expect(workflow).toContain("| registry gaps |");
    expect(workflow).toContain("| published KB edges named |");
    expect(workflow).toContain('cron: "13 7 * * 3"');
    expect(workflow).toContain("environment: tiger-dev-research");
    expect(workflow).toContain("issues: write");
    expect(workflow).not.toMatch(/crossref[^}]*--dev-write/);

    const trackedRule = documentRecord({});
    const gapRule = documentRecord({
      documentNumber: "2026-07777",
      docType: "PRORULE",
      publicationDate: "2026-02-01",
      title: "Amendments to secondary condition adjudication under 38 CFR 3.310",
      actionText: "Proposed rule.",
      cfrSections: ["3.310"],
      rins: [],
      trackedRins: [],
      isTrackedDocument: false,
      openCommentPeriod: true,
      upcomingEffectiveDate: false,
      reviewReasons: ["open-comment-period", "untracked-title38-rulemaking"],
    });
    const manifest = {
      runId: "0f0e2d1c-1111-5222-8333-444444444444",
      checkedAt: "2026-12-11T00:00:00.000Z",
      sinceDate: "2026-09-11",
      records: [trackedRule, gapRule],
    };
    const crossRef = asCrossRef(kbCrossReferenceForManifest(manifest, {
      kbMappings: [CFR_MAPPING],
      registryActions: REGISTRY_ACTIONS,
    }));

    expect(crossRef.runId).toBe(manifest.runId);
    expect(crossRef.checkedAt).toBe(manifest.checkedAt);
    expect(crossRef.sinceDate).toBe(manifest.sinceDate);
    expect(crossRef.summary.registryGapRecords).toBe(1);
    expect(reviewQueueLines([trackedRule, gapRule], crossRef)).toEqual([
      "- 2026-01188 (RULE, 2026-01-22): kb-section-rulemaking, upcoming-effective-date | registry: tracked | CFR: 1 | KB edges: 2",
      "- 2026-07777 (PRORULE, 2026-02-01): open-comment-period, untracked-title38-rulemaking | registry: gap | CFR: 0 | KB edges: 0",
    ]);
    expect(reviewQueueLines([], crossRef)).toEqual(["- none"]);
  });

  it("runs as a plain-Node CLI and refuses to write its artifact under data/", async () => {
    const { execFile } = await import("node:child_process");
    const { mkdtemp, readFile, rm, writeFile } = await import("node:fs/promises");
    const { promisify } = await import("node:util");
    const execFileAsync = promisify(execFile);
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "scf-federal-register-crossref-"));

    type CliResult = { ok: boolean; stdout: string; stderr: string; exitCode: number | null };
    const runCli = async (args: string[]): Promise<CliResult> => {
      try {
        const result = await execFileAsync(process.execPath, [CROSSREF_SCRIPT, ...args], { timeout: 90_000 });
        return { ok: true, stdout: result.stdout, stderr: result.stderr, exitCode: 0 };
      } catch (error) {
        // An execFile rejection carries the child's own stdout/stderr, and Node reports
        // a non-zero exit as `code`, so the status and the message are what to assert.
        const failure = error as { stdout?: string; stderr?: string; code?: number | string; exitCode?: number | null };
        const exitCode = typeof failure.code === "number" ? failure.code : (failure.exitCode ?? null);
        return { ok: false, stdout: failure.stdout ?? "", stderr: failure.stderr ?? "", exitCode };
      }
    };

    try {
      const manifestPath = path.join(tempDir, "manifest.json");
      const outPath = path.join(tempDir, "crossref.json");
      const manifest = {
        schemaVersion: 1,
        runId: "0f0e2d1c-1111-5222-8333-444444444444",
        checkedAt: "2026-12-11T00:00:00.000Z",
        sinceDate: "2026-09-11",
        records: [
          {
            documentNumber: "2026-01188", docType: "RULE", publicationDate: "2026-01-22",
            title: "Clarification of VA's Processing of Survivors Benefits Claims",
            actionText: "Final rule.", cfrParts: [3], cfrSections: ["3.152", "3.702"],
            rins: ["2900-AR32"], trackedRins: ["2900-AR32"], openCommentPeriod: false,
            upcomingEffectiveDate: false, needsReview: true, reviewReasons: ["kb-section-rulemaking"],
          },
          {
            documentNumber: "2026-77777", docType: "PRORULE", publicationDate: "2026-03-02",
            title: "Secondary condition service connection under 38 CFR 3.310",
            actionText: "Proposed rule.", cfrParts: [3], cfrSections: ["3.310"],
            rins: [], trackedRins: [], openCommentPeriod: true,
            upcomingEffectiveDate: false, needsReview: true,
            reviewReasons: ["kb-section-rulemaking", "open-comment-period", "untracked-title38-rulemaking"],
          },
        ],
      };
      await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

      const success = await runCli(["--manifest", manifestPath, "--out", outPath]);
      expect(success.ok).toBe(true);
      expect(success.stderr).toBe("");

      const output = asCrossRef(JSON.parse(success.stdout.trim()));
      expect(output.kb.mappingFileCount).toBeGreaterThanOrEqual(100);
      expect(output.registry.actionFileCount).toBeGreaterThanOrEqual(4);
      expect(output.summary.documentRecords).toBe(2);
      expect(output.summary.registryTrackedRecords).toBe(1);
      expect(output.summary.registryGapRecords).toBe(1);
      expect(output.crossrefSha256).toMatch(/^[a-f0-9]{64}$/);

      const written = asCrossRef(JSON.parse(await readFile(outPath, "utf8")));
      expect(written.crossrefSha256).toBe(output.crossrefSha256);
      expect(written.runId).toBe(manifest.runId);
      expect(written.documents.map((entry) => entry.documentNumber)).toEqual(["2026-01188", "2026-77777"]);
      expect(written.documents[0].matchedRegistryIds).toEqual(["2900-AR32"]);
      expect(written.documents[1].registryGap).toBe(true);

      // The environment-variable form must reach the same hash.
      const viaEnv = await execFileAsync(process.execPath, [CROSSREF_SCRIPT], {
        timeout: 90_000,
        env: { ...process.env, FEDERAL_REGISTER_MANIFEST: manifestPath, FEDERAL_REGISTER_KB_CROSSREF: path.join(tempDir, "crossref-env.json") },
      });
      expect(asCrossRef(JSON.parse(viaEnv.stdout.trim())).crossrefSha256).toBe(output.crossrefSha256);

      // A requested path under data/ is refused before anything is written.
      const forbiddenPath = path.join(process.cwd(), "data", "knowledge-base", "federal-register-crossref-probe.json");
      const failure = await runCli(["--manifest", manifestPath, "--out", forbiddenPath]);
      expect(failure.ok).toBe(false);
      expect(failure.exitCode).toBe(1);
      expect(failure.stderr).toContain("never written inside data/");
      expect(failure.stdout).toBe("");
      expect(fs.existsSync(forbiddenPath)).toBe(false);
      expect(fs.existsSync(path.join(process.cwd(), "data", "regulatory-actions", "federal-register-crossref-probe.json"))).toBe(false);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});

