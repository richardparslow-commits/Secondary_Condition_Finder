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
const CATALOG_DIR = join(ROOT, "data", "conditions");
const PUBLICATION_REVIEW_PATH = new URL("./clinical-trials-publication-review.json", import.meta.url);
const REVIEW_KINDS = new Set(["TRIAL_RESULTS_PRIMARY", "TRIAL_RESULTS_SECONDARY", "PROTOCOL", "PROTOCOL_PREPRINT", "QUALITATIVE_CONTEXT", "CROSS_SECTIONAL_CONTEXT"]);

const MAX_TERM_LENGTH = 160;
const PUBLIC_TERM_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._()/&+-]*$/;

const compareText = (a, b) => String(a).localeCompare(String(b), "en");

function arrayOfStrings(value) {
  return Array.isArray(value) ? value.map((entry) => String(entry ?? "")).filter(Boolean) : [];
}

export function normalizeKbTerm(value) {
  return String(value ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean).join(" ");
}

function canonicalConditionLabel(value) {
  return normalizeKbTerm(value).replace(/[^a-z0-9]+/g, " ").trim();
}

/** Only the registered exact condition label/alias is a catalog match. Search
 * domains, brief titles, rationale text and collector slug hints are not identities. */
export function loadConditionCatalog(catalogDir = CATALOG_DIR) {
  return readdirSync(catalogDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .sort((a, b) => compareText(a.name, b.name))
    .flatMap((entry) => JSON.parse(readFileSync(join(catalogDir, entry.name), "utf8")).conditions ?? []);
}

function loadPublicationReview() {
  const doc = JSON.parse(readFileSync(PUBLICATION_REVIEW_PATH, "utf8"));
  assert.equal(doc.schemaVersion, 1);
  assert.ok(Array.isArray(doc.studies));
  const records = new Map();
  for (const study of doc.studies) {
    assert.match(study.nctId, /^NCT\d{8}$/);
    assert.ok(!records.has(study.nctId), "Duplicate reviewed NCT ID");
    assert.match(study.recordSha256, /^[a-f0-9]{64}$/);
    for (const key of ["resultsFirstPostDate", "lastUpdatePostDate"]) assert.match(study[key], /^\d{4}-\d{2}-\d{2}$/);
    const pmids = new Set();
    for (const publication of study.publications) {
      assert.ok(REVIEW_KINDS.has(publication.kind), "Unknown publication-review classification");
      publicPmid(publication.pmid, "reviewed PMID");
      assert.ok(!pmids.has(publication.pmid), "Duplicate reviewed PMID");
      pmids.add(publication.pmid);
    }
    assert.ok(Array.isArray(study.conditions) && Array.isArray(study.registryLinkedPmids));
    sortedPublicNumbers(study.registryLinkedPmids, "reviewed registry PMID");
    assert.ok(Array.isArray(study.symptomContextEdges));
    for (const edge of study.symptomContextEdges) {
      publicTerm(edge.primaryId, "reviewed symptom primary ID");
      publicTerm(edge.secondaryId, "reviewed symptom secondary ID");
      assert.notEqual(edge.primaryId, edge.secondaryId);
    }
    records.set(study.nctId, study);
  }
  return records;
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
  const profile = suggestion?.evidentiaryProfile ?? {};
  const sourceReferences = Array.isArray(suggestion?.sourceReferences) ? suggestion.sourceReferences : [];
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

  const catalogConditions = Array.isArray(options.catalogConditions) ? options.catalogConditions : loadConditionCatalog(options.catalogDir);
  const conditionIdSet = new Set();
  const conditionNameToIds = new Map();
  const addAlias = (label, id) => {
    const key = canonicalConditionLabel(label);
    if (!key) return;
    const ids = conditionNameToIds.get(key) ?? new Set();
    ids.add(id);
    conditionNameToIds.set(key, ids);
  };
  for (const cond of catalogConditions) {
    const id = String(cond?.id ?? "").trim();
    if (!id) continue;
    conditionIdSet.add(id);
    for (const label of [id, cond.name, ...arrayOfStrings(cond.aliases)]) addAlias(label, id);
  }
  // Explicit registry spelling variants, not token splits or fuzzy matching.
  if (conditionIdSet.has("ptsd")) {
    for (const alias of ["Posttraumatic Stress Disorder", "Post-Traumatic Stress Disorders", "Stress Disorders, Post-Traumatic", "Stress Disorders, Posttraumatic"]) addAlias(alias, "ptsd");
  }
  const reviewedStudies = loadPublicationReview();
  const flaggedDistinctEdges = new Set();
  let flaggedStudyEdgeOccurrences = 0;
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
    for (const label of conditions) {
      const ids = conditionNameToIds.get(canonicalConditionLabel(label));
      if (ids?.size === 1) matchedConditionIdsSet.add([...ids][0]);
    }
    const matchedConditionIds = [...matchedConditionIdsSet].sort(compareText);
    const reviewed = reviewedStudies.get(nctId);
    // Review context is version-specific. A changed or missing update date must
    // not inherit a prior study appraisal. PubMed classifications require a
    // still-linked exact PMID and a matching source-version date.
    const reviewCurrent = reviewed?.resultsFirstPostDate === study?.resultsFirstPostDate &&
      reviewed?.lastUpdatePostDate === study?.lastUpdatePostDate && Boolean(reviewed) &&
      JSON.stringify([...new Set(conditions)].sort(compareText)) === JSON.stringify([...new Set(reviewed.conditions)].sort(compareText)) &&
      JSON.stringify(resultPmids) === JSON.stringify(sortedPublicNumbers(reviewed.registryLinkedPmids, "reviewed registry PMID"));
    const reviewedPublications = new Map(reviewCurrent ? reviewed.publications.map((p) => [p.pmid, p.kind]) : []);
    const registryPublicationReviews = resultPmids.map((pmid) => ({ pmid, kind: reviewedPublications.get(pmid) ?? "UNVERIFIED_REGISTRY_LINK" }));
    const verifiedTrialResultPmids = registryPublicationReviews.filter((p) => p.kind === "TRIAL_RESULTS_PRIMARY" || p.kind === "TRIAL_RESULTS_SECONDARY").map((p) => p.pmid);
    const flagged = study?.needsReview === true || reviewReasons.length > 0;
    const edges = new Map();
    for (const mapping of corpus) {
      for (const suggestion of mapping.suggestions) {
        // Co-listing both exact conditions is context only, never exposure/outcome direction.
        if (!matchedConditionIdsSet.has(mapping.primaryId) || !matchedConditionIdsSet.has(suggestion.secondaryId)) continue;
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
    affectedEdges.forEach((edge) => {
      const key = `${edge.file}|${edge.primaryId}|${edge.secondaryId}`;
      distinctEdges.add(key);
      if (flagged) flaggedDistinctEdges.add(key);
    });
    if (flagged) flaggedStudyEdgeOccurrences += affectedEdges.length;
    const reviewedSymptomContextEdges = (reviewCurrent ? reviewed.symptomContextEdges : []).filter((edge) =>
      matchedConditionIdsSet.has(edge.primaryId) && corpus.some((mapping) => mapping.primaryId === edge.primaryId && mapping.suggestions.some((suggestion) => suggestion.secondaryId === edge.secondaryId)));
    // Registry metadata and posted treatment results don't establish causation,
    // aggravation, a separate diagnosis or an evidence upgrade. Preserve the
    // compatibility counters but fail closed until independent directional review.
    const upgradeableEdgeCount = 0;
    const upgradeCandidate = false;
    const studyUntrackedPmids = untrackedResultPmids.filter((pmid) => !allCitedPmids.has(pmid));

    return {
      nctId,
      sponsorAgency,
      topicDomains,
      conditions,
      matchedKbConditions,
      resultPmids,
      untrackedResultPmids: studyUntrackedPmids,
      registryPublicationReviews,
      verifiedTrialResultPmids,
      reviewedSymptomContextEdges,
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
    disposition: "read-only co-listed condition and reviewed symptom context; no mapping or nexus change",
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
      flaggedDistinctAffectedEdges: flaggedDistinctEdges.size,
      flaggedStudyEdgeOccurrences,
      flaggedVerifiedTrialResultRecords: studyEntries.filter((entry) => entry.flagged && entry.verifiedTrialResultPmids.length > 0).length,
      flaggedSymptomContextPairs: studyEntries.filter((entry) => entry.flagged).reduce((sum, entry) => sum + entry.reviewedSymptomContextEdges.length, 0),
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

  // The cross-reference loads the committed catalog by default; tests can inject fixtures.
  const probe = {
    schemaVersion: 1,
    runId: manifest.runId ?? null,
    checkedAt: manifest.checkedAt ?? null,
    sinceDate: manifest.sinceDate ?? null,
    ...crossReferenceClinicalTrialsWithKb(manifest.records, {}),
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
