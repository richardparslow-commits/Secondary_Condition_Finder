#!/usr/bin/env node
/**
 * Read-only cross-reference of ClinicalTrials.gov VA/DoD/NIH study flags against
 * the published knowledge base and the condition catalog.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

import { hashObject } from "./fda-labels-collect.mjs";

const ROOT = process.cwd();
const KB_DIR = join(ROOT, "data", "knowledge-base");

const MAX_TERM_LENGTH = 160;
const PUBLIC_TERM_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._()/&+-]*$/;

const compareText = (a, b) => String(a).localeCompare(String(b), "en");

function arrayOfStrings(value) {
  return Array.isArray(value) ? value.map((entry) => String(entry ?? "")).filter(Boolean) : [];
}

export function normalizeKbTerm(value) {
  return String(value ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean).join(" ");
}

function normalizeMatchText(value) {
  return normalizeKbTerm(value).replace(/[_/]+/g, " ").replace(/-+/g, " ").replace(/\s+/g, " ");
}

function escapeForRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesTerm(term, normalizedHaystack) {
  const needle = normalizeMatchText(term);
  if (needle.length < 3) return false;
  return new RegExp(`\\b${escapeForRegExp(needle)}\\b`).test(normalizedHaystack);
}

function publicTerm(value, label) {
  const raw = String(value ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "");
  assert.ok(raw.length > 0 && raw.length <= MAX_TERM_LENGTH, `${label} is empty or longer than ${MAX_TERM_LENGTH} characters`);
  assert.ok(PUBLIC_TERM_PATTERN.test(raw), `${label} is not a public bounded token`);
  assert.ok(/[a-z]/i.test(raw), `${label} must contain letters`);
  return raw;
}

/** Asserts a PMID is a valid public token (5-9 digits). */
function publicPmid(value, label) {
  const raw = String(value ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "");
  assert.ok(raw.length > 0 && raw.length <= MAX_TERM_LENGTH, `${label} is empty or longer than ${MAX_TERM_LENGTH} characters`);
  assert.ok(/^\d{5,9}$/.test(raw), `${label} is not a valid PMID`);
  return raw;
}

function sortedPublicStrings(values, label) {
  const unique = new Set(values.map((entry) => publicTerm(entry, label)));
  return [...unique].sort(compareText);
}

function sortedPublicNumbers(values, label) {
  const unique = new Set(values.map((entry) => publicPmid(entry, label)));
  return [...unique].sort((a, b) => Number(a) - Number(b));
}

function projectSuggestion(suggestion) {
  const secondaryId = publicTerm(String(suggestion?.conditionId ?? "").trim(), "suggestion conditionId");
  const rationale = String(suggestion?.rationale ?? "");
  const evidenceGaps = arrayOfStrings(suggestion?.evidenceGaps);
  const intelligence = suggestion?.pathwayIntelligence ?? null;
  const mechanism = suggestion?.causalMechanism ?? null;
  const profile = suggestion?.evidentiaryProfile ?? {};
  const sourceReferences = Array.isArray(suggestion?.sourceReferences) ? suggestion.sourceReferences : [];
  const notes = sourceReferences.map((reference) => String(reference?.note ?? ""));
  const pathwayText = [
    arrayOfStrings(intelligence?.pathways).join(" "),
    intelligence?.causalChain,
    ...arrayOfStrings(intelligence?.developmentQuestions),
    ...arrayOfStrings(intelligence?.issuesToResolve),
  ].filter(Boolean).join("\n");
  const treatmentText = [
    mechanism?.primaryVector,
    mechanism?.mechanismCategory,
    profile.conservativeRationale,
    ...arrayOfStrings(profile.alternativeEtiologiesToRuleOut),
    ...arrayOfStrings(profile.alternativeEtiologyTags),
  ].filter(Boolean).join("\n");
  const consensus = typeof profile.etiologicalConsensus === "string" && profile.etiologicalConsensus
    ? publicTerm(profile.etiologicalConsensus, "etiologicalConsensus")
    : "UNSPECIFIED";

  const allPmids = new Set();
  for (const ref of sourceReferences) {
    const citation = String(ref?.citation ?? "");
    // Match PMIDs in various formats: "PMID 12345678", "PMID: 12345678", "12345678", etc.
    const pmidMatches = citation.match(/\d{5,9}/g);
    if (pmidMatches) {
      for (const pmid of pmidMatches) {
        if (/^\d{5,9}$/.test(pmid)) allPmids.add(pmid);
      }
    }
  }

  return {
    secondaryId,
    etiologicalConsensus: consensus,
    verified: sourceReferences.length > 0 && sourceReferences.every((reference) => reference?.verified === true),
    edgeText: normalizeMatchText([
      secondaryId.replace(/-/g, " "),
      rationale,
      ...evidenceGaps,
      pathwayText,
      treatmentText,
      ...notes,
    ].join(" ")),
    citedPmids: [...allPmids].sort((a, b) => Number(a) - Number(b)),
  };
}

function projectMapping(document, file) {
  const fallbackId = relative(ROOT, file).split(sep).join("/").replace(/\.json$/, "");
  const primaryId = publicTerm(String(document?.id ?? "").trim() || fallbackId, "mapping id");
  const isPublished = document?.draft === false && document?.quarantine === undefined;
  const suggestions = (Array.isArray(document?.suggestions) ? document.suggestions : [])
    .filter((suggestion) => String(suggestion?.conditionId ?? "").trim())
    .map(projectSuggestion);
  return { file, primaryId, published: isPublished, suggestions };
}

export function loadPublishedKbMappings({ kbDir = KB_DIR, readdirImpl = readdirSync, readFileImpl = readFileSync } = {}) {
  const files = readdirImpl(kbDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && String(entry.name).endsWith(".json"))
    .map((entry) => String(entry.name))
    .sort(compareText);

  const mappings = [];
  for (const name of files) {
    const path = join(kbDir, name);
    const mapping = projectMapping(JSON.parse(readFileImpl(path, "utf8")), relative(ROOT, path).split(sep).join("/"));
    if (mapping.published && mapping.suggestions.length > 0) mappings.push(mapping);
  }
  return mappings;
}

/**
 * Joins collected ClinicalTrials.gov study records to published KB edges and
 * the condition catalog.
 */
export function crossReferenceClinicalTrialsWithKb(studies, options = {}) {
  assert.ok(Array.isArray(studies), "studies must be an array of collected ClinicalTrials.gov study records");

  const injected = Array.isArray(options.kbMappings) ? options.kbMappings : null;
  const mappings = (injected ?? []).map((entry, index) =>
    projectMapping(entry?.document ?? entry, entry?.file ?? `injected-mapping-${index + 1}.json`),
  ).filter((mapping) => mapping.published && mapping.suggestions.length > 0);
  const corpus = injected ? mappings : loadPublishedKbMappings(options);

  const allCitedPmids = new Set();
  let suggestionCount = 0;
  for (const mapping of corpus) {
    for (const suggestion of mapping.suggestions) {
      suggestionCount += 1;
      for (const pmid of suggestion.citedPmids) allCitedPmids.add(pmid);
    }
  }

  const catalogConditions = Array.isArray(options.catalogConditions) ? options.catalogConditions : [];
  const conditionIdSet = new Set();
  const conditionNameToIds = new Map();
  for (const cond of catalogConditions) {
    const id = String(cond?.id ?? "").trim();
    const name = String(cond?.name ?? "").trim();
    if (id) {
      conditionIdSet.add(id);
      const key = normalizeKbTerm(name);
      if (!conditionNameToIds.has(key)) conditionNameToIds.set(key, []);
      conditionNameToIds.get(key).push(id);
      if (Array.isArray(cond.aliases)) {
        for (const alias of cond.aliases) {
          const aliasKey = normalizeKbTerm(alias);
          if (!conditionNameToIds.has(aliasKey)) conditionNameToIds.set(aliasKey, []);
          conditionNameToIds.get(aliasKey).push(id);
        }
      }
    }
  }

  const distinctEdges = new Set();
  const studyEntries = studies.map((study) => {
    const nctId = publicTerm(study?.nctId, "nctId");
    const sponsorAgency = publicTerm(study?.sponsorAgency, "sponsorAgency");
    const topicDomains = sortedPublicStrings(study?.topicDomains, "topicDomain");
    const conditions = arrayOfStrings(study?.conditions);
    const matchedKbConditions = sortedPublicStrings(study?.matchedKbConditions, "matchedKbCondition");
    const resultPmids = sortedPublicNumbers(study?.resultPmids, "resultPmid");
    const untrackedResultPmids = sortedPublicNumbers(study?.untrackedResultPmids, "untrackedResultPmid");
    const reviewReasons = arrayOfStrings(study?.reviewReasons);

    const matchedConditionIdsSet = new Set();
    const allConditionHaystack = [...conditions, ...matchedKbConditions, ...topicDomains].join(" | ");
    for (const [normName, ids] of conditionNameToIds.entries()) {
      if (matchesTerm(normName, normalizeMatchText(allConditionHaystack))) {
        for (const id of ids) matchedConditionIdsSet.add(id);
      }
    }
    for (const mapping of corpus) {
      for (const suggestion of mapping.suggestions) {
        if (matchesTerm(suggestion.secondaryId, normalizeMatchText(allConditionHaystack))) {
          matchedConditionIdsSet.add(suggestion.secondaryId);
        }
      }
    }
    const matchedConditionIds = [...matchedConditionIdsSet].sort(compareText);

    // Extract individual search terms from the study (like fda-labels does with candidateTerms)
    // Split compound terms (hyphenated, underscored) into individual searchable terms
    function splitSearchTerms(terms) {
      const result = [];
      for (const term of terms) {
        result.push(term);
        // Split on hyphens and underscores for individual word matching
        const parts = term.split(/[-_]/).filter((p) => p.length >= 3);
        result.push(...parts);
      }
      return result;
    }

    const studySearchTerms = [
      ...splitSearchTerms(conditions),
      ...splitSearchTerms(matchedKbConditions),
      ...splitSearchTerms(topicDomains),
      ...resultPmids,
      ...untrackedResultPmids,
    ];

    const edges = new Map();
    for (const mapping of corpus) {
      for (const suggestion of mapping.suggestions) {
        // Check if any study search term matches the edge's broad clinical text
        if (!studySearchTerms.some((term) => matchesTerm(term, suggestion.edgeText))) continue;
        const key = `${mapping.file}|${mapping.primaryId}|${suggestion.secondaryId}`;
        if (edges.has(key)) continue;
        edges.set(key, {
          file: mapping.file,
          primaryId: mapping.primaryId,
          secondaryId: suggestion.secondaryId,
          etiologicalConsensus: suggestion.etiologicalConsensus,
          verified: suggestion.verified,
        });
      }
    }
    const affectedEdges = [...edges.values()].sort((a, b) =>
      compareText(a.file, b.file) || compareText(a.primaryId, b.primaryId) || compareText(a.secondaryId, b.secondaryId));
    affectedEdges.forEach((edge) => distinctEdges.add(`${edge.file}|${edge.primaryId}|${edge.secondaryId}`));

    const upgradeableEdgeCount = affectedEdges.filter((edge) =>
      edge.etiologicalConsensus === "NOT_ESTABLISHED" ||
      edge.etiologicalConsensus === "ASSOCIATION_ONLY" ||
      edge.verified === false
    ).length;

    const studyUntrackedPmids = untrackedResultPmids.filter((pmid) => !allCitedPmids.has(pmid));

    const flagged = study?.needsReview === true || reviewReasons.length > 0;
    const upgradeCandidate = flagged && upgradeableEdgeCount > 0;

    return {
      nctId,
      sponsorAgency,
      topicDomains,
      conditions,
      matchedKbConditions,
      resultPmids,
      untrackedResultPmids: studyUntrackedPmids,
      reviewReasons,
      flagged,
      matchedConditionIds,
      kbEdgeCount: affectedEdges.length,
      affectedEdges,
      upgradeableEdgeCount,
      upgradeCandidate,
    };
  }).sort((a, b) => compareText(a.nctId, b.nctId));

  const base = {
    schemaVersion: 1,
    publicOnly: true,
    disposition: "read-only coverage analysis; no mapping, citation, ranking, or individual-nexus change",
    kb: {
      source: injected ? "injected KB mappings" : "data/knowledge-base (published mappings only)",
      mappingFileCount: corpus.length,
      publishedSuggestionCount: suggestionCount,
      trackedPmidsInCorpus: allCitedPmids.size,
    },
    catalog: {
      conditionCount: conditionIdSet.size,
    },
    summary: {
      studyRecords: studyEntries.length,
      flaggedRecords: studyEntries.filter((entry) => entry.flagged).length,
      kbEdgeMatchedRecords: studyEntries.filter((entry) => entry.kbEdgeCount > 0).length,
      upgradeCandidateRecords: studyEntries.filter((entry) => entry.upgradeCandidate).length,
      untrackedResultPmidRecords: studyEntries.filter((entry) => entry.untrackedResultPmids.length > 0).length,
      distinctAffectedEdges: distinctEdges.size,
    },
    studies: studyEntries,
  };

  return { ...base, crossrefSha256: hashObject(base) };
}

function parseArgs(argv) {
  const out = {
    manifest: process.env.CLINICAL_TRIALS_MANIFEST ?? "",
    out: process.env.CLINICAL_TRIALS_KB_CROSSREF ?? "",
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--manifest") out.manifest = argv[++i];
    else if (argv[i] === "--out") out.out = argv[++i];
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  assert.ok(args.manifest, "CLINICAL_TRIALS_MANIFEST or --manifest must name the collected ClinicalTrials.gov manifest");

  const { readFile, writeFile } = await import("node:fs/promises");
  const manifest = JSON.parse(await readFile(resolve(args.manifest), "utf8"));
  assert.ok(Array.isArray(manifest.records) && manifest.records.length > 0, "manifest must contain records");

  const { loadConditionCatalogAsync } = await import("@/lib/catalog/load");
  const catalog = await loadConditionCatalogAsync();

  const probe = {
    schemaVersion: 1,
    runId: manifest.runId ?? null,
    checkedAt: manifest.checkedAt ?? null,
    sinceDate: manifest.sinceDate ?? null,
    ...crossReferenceClinicalTrialsWithKb(manifest.records, { catalogConditions: catalog }),
  };

  if (args.out) {
    const target = resolve(args.out);
    const dataRoot = join(ROOT, "data");
    assert.ok(target !== dataRoot && !target.startsWith(`${dataRoot}${sep}`),
      "the cross-reference artifact is never written inside data/");
    await writeFile(target, `${JSON.stringify(probe, null, 2)}\n`, { mode: 0o600 });
  }

  console.log(JSON.stringify({
    out: args.out || null,
    kb: probe.kb,
    catalog: probe.catalog,
    summary: probe.summary,
    crossrefSha256: probe.crossrefSha256,
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`ClinicalTrials KB cross-reference failed: ${error.message}`);
    process.exitCode = 1;
  });
}
