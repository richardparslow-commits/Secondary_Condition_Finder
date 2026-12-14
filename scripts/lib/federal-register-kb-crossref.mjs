#!/usr/bin/env node
/**
 * Read-only cross-reference of collected Federal Register VA Title 38 filings
 * against the regulatory action registry (data/regulatory-actions) and the
 * published knowledge base (data/knowledge-base).
 *
 * Two joins are reported for every collected document:
 *   1. Registry coverage — `registryTracked` when the registry already names the
 *      document by Federal Register document number, by RIN, or by a normalized
 *      Title 38 CFR section citation. A flagged document that the registry does
 *      not name is a `registryGap`.
 *   2. Knowledge-base coverage — a published mapping edge (`draft: false`, never a
 *      quarantine or graph pointer record) is named when its suggestion cites the
 *      same normalized 38 CFR section or the same VA Diagnostic Code.
 *
 * Public-only by construction: document titles, action text, abstracts, and authored
 * KB narrative are read for matching and never emitted. The artifact carries only
 * document numbers, doc types, dates, RINs, normalized 38 CFR citations, Diagnostic
 * Codes, review reasons, and mapping edge identities. Nothing under data/ is written.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

import { extractCfrReferences, hashObject } from "./federal-register-collect.mjs";
import { extractDiagnosticCodes } from "./ecfr-title38-collect.mjs";

const ROOT = process.cwd();
const KB_DIR = join(ROOT, "data", "knowledge-base");
const REGISTRY_DIR = join(ROOT, "data", "regulatory-actions");

const MAX_TERM_LENGTH = 160;
const PUBLIC_TERM_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._()/&+-]*$/;
const DOCUMENT_NUMBER_PATTERN = /^[A-Za-z0-9-]+$/;
const DOC_TYPE_PATTERN = /^(?:RULE|PRORULE|NOTICE)$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const RIN_PATTERN = /^[0-9]{4}-[A-Z0-9]{4}$/;
const CFR_SECTION_PATTERN = /^[34]\.[0-9]+[a-z]?$/;
const DIAGNOSTIC_CODE_PATTERN = /^[1-9][0-9]{3,4}$/;
/**
 * Upper bound on the edges named per document. `kbEdgeCount` always reports the true
 * number and `affectedEdgesTruncated` says when the list was capped, so a bounded
 * artifact can never be mistaken for complete coverage.
 */
const MAX_REPORTED_EDGES = 25;

const compareText = (a, b) => String(a).localeCompare(String(b), "en");
const compareNumericToken = (a, b) => Number(a) - Number(b);

function arrayOfStrings(value) {
  return Array.isArray(value) ? value.map((entry) => String(entry ?? "")).filter(Boolean) : [];
}

function sortedUnique(values, comparator = compareText) {
  return [...new Set(values)].sort(comparator);
}

function publicTerm(value, label) {
  const raw = String(value ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "");
  assert.ok(raw.length > 0 && raw.length <= MAX_TERM_LENGTH, `${label} is empty or longer than ${MAX_TERM_LENGTH} characters`);
  assert.ok(PUBLIC_TERM_PATTERN.test(raw), `${label} is not a public bounded token`);
  return raw;
}

function publicToken(value, pattern, label) {
  const raw = publicTerm(value, label);
  assert.ok(pattern.test(raw), `${label} is not a bounded public identifier`);
  return raw;
}

export function normalizeDocumentNumber(value, label = "documentNumber") {
  return publicToken(value, DOCUMENT_NUMBER_PATTERN, label);
}

export function normalizeDocType(value, label = "docType") {
  return publicToken(String(value ?? "").trim().toUpperCase(), DOC_TYPE_PATTERN, label);
}

export function normalizePublicationDate(value, label = "publicationDate") {
  return publicToken(value, DATE_PATTERN, label);
}

export function normalizeRin(value, label = "rin") {
  const raw = String(value ?? "").trim().toUpperCase().replace(/\s+/g, "");
  return publicToken(raw, RIN_PATTERN, label);
}

/**
 * Normalizes a Title 38 section reference to the `<part>.<section>` shape the
 * collector already uses (`3.310`, `4.71a`), so the registry side and the Federal
 * Register side are keyed identically.
 */
export function normalizeCfrSection(value, label = "cfrSection") {
  const raw = String(value ?? "").trim().toLowerCase()
    .replace(/^38\s*c\.?\s*f\.?\s*r\.?\s*(?:§+\s*|part\s+)?/, "")
    .replace(/^§+\s*/, "");
  return publicToken(raw, CFR_SECTION_PATTERN, `${label} (expected a Title 38 part 3 or 4 section)`);
}

/** Internal join key, e.g. `3|3.310`. Never emitted. */
function cfrKey(sectionId) {
  const section = normalizeCfrSection(sectionId);
  return `${section[0]}|${section}`;
}

/** Public citation token, e.g. `38 CFR 3.310` — matches PUBLIC_TERM_PATTERN. */
function cfrCitationToken(sectionId) {
  return `38 CFR ${normalizeCfrSection(sectionId)}`;
}

function diagnosticTokens(values) {
  return sortedUnique(
    arrayOfStrings(values).map((code) => publicToken(code, DIAGNOSTIC_CODE_PATTERN, "diagnosticCode")),
    compareNumericToken,
  );
}

function relativePosix(path) {
  return relative(ROOT, path).split(sep).join("/");
}

/**
 * Every Title 38 section a collected record names: the collector's own
 * `cfrSections`, plus any section still present in the public title/action text
 * (read only — the text itself is never emitted).
 */
export function documentCfrSections(document) {
  const sections = new Set();
  for (const value of arrayOfStrings(document?.cfrSections)) {
    sections.add(normalizeCfrSection(value, "cfrSections entry"));
  }
  const publicText = [document?.title, document?.actionText].filter(Boolean).join(" ");
  for (const { sectionId } of extractCfrReferences(publicText)) {
    sections.add(normalizeCfrSection(sectionId, "extracted CFR reference"));
  }
  return [...sections].sort(compareText);
}

export function documentRins(document) {
  return sortedUnique(arrayOfStrings(document?.rins).map((rin) => normalizeRin(rin, "rins entry")));
}

export function documentDiagnosticCodes(document) {
  const publicText = [document?.title, document?.actionText].filter(Boolean).join(" ");
  return diagnosticTokens(extractDiagnosticCodes(publicText));
}

/**
 * Projects one KB suggestion into the join keys. `JSON.stringify(suggestion)` is the
 * read-only haystack: authored rationale, evidence gaps, pathway intelligence, causal
 * mechanism, and citation notes are scanned for 38 CFR sections and Diagnostic Codes,
 * and none of that narrative is returned.
 */
function projectSuggestion(suggestion) {
  const secondaryId = publicTerm(String(suggestion?.conditionId ?? "").trim(), "suggestion conditionId");
  const profile = suggestion?.evidentiaryProfile ?? {};
  const sourceReferences = Array.isArray(suggestion?.sourceReferences) ? suggestion.sourceReferences : [];
  const haystack = JSON.stringify(suggestion ?? {});

  const sections = new Set();
  for (const { sectionId } of extractCfrReferences(haystack)) {
    sections.add(normalizeCfrSection(sectionId, "KB suggestion CFR citation"));
  }

  return {
    secondaryId,
    etiologicalConsensus: typeof profile.etiologicalConsensus === "string" && profile.etiologicalConsensus
      ? publicTerm(profile.etiologicalConsensus, "etiologicalConsensus")
      : "UNSPECIFIED",
    verified: sourceReferences.length > 0 && sourceReferences.every((reference) => reference?.verified === true),
    cfrSections: [...sections].sort(compareText),
    diagnosticCodes: diagnosticTokens(extractDiagnosticCodes(haystack)),
  };
}

function projectMapping(document, file) {
  const fallbackId = String(file).replace(/.*\//, "").replace(/\.json$/, "");
  const primaryId = publicTerm(String(document?.id ?? "").trim() || fallbackId, "mapping id");
  const published = document?.draft === false && document?.quarantine === undefined && document?.graph === undefined;
  const suggestions = (Array.isArray(document?.suggestions) ? document.suggestions : [])
    .filter((suggestion) => String(suggestion?.conditionId ?? "").trim())
    .map(projectSuggestion);
  return { file, primaryId, published, suggestions };
}

export function loadPublishedKbMappings({ kbDir = KB_DIR, readdirImpl = readdirSync, readFileImpl = readFileSync } = {}) {
  const files = readdirImpl(kbDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && String(entry.name).endsWith(".json") && !String(entry.name).startsWith("_"))
    .map((entry) => String(entry.name))
    .sort(compareText);

  const mappings = [];
  for (const name of files) {
    const path = join(kbDir, name);
    const mapping = projectMapping(JSON.parse(readFileImpl(path, "utf8")), relativePosix(path));
    if (mapping.published && mapping.suggestions.length > 0) mappings.push(mapping);
  }
  return mappings;
}

/**
 * Projects one `data/regulatory-actions/<RIN>.json` record into registry keys.
 * Part-level references (no section) are counted but never matched, because a bare
 * part cannot name a specific rulemaking section or a KB edge.
 */
export function projectRegistryAction(action, file) {
  const rin = normalizeRin(action?.rin ?? "", `registry action rin (${file})`);
  const sections = new Set();
  const documentNumbers = [];
  let partLevelReferenceCount = 0;

  const pushReferences = (references) => {
    for (const reference of Array.isArray(references) ? references : []) {
      const section = String(reference?.section ?? "").trim();
      if (!section) {
        const part = Number(reference?.part);
        if (Number.isInteger(part) && part > 0) partLevelReferenceCount += 1;
        continue;
      }
      sections.add(normalizeCfrSection(section, `registry CFR reference (${file})`));
    }
  };

  pushReferences(action?.cfrReferences);
  pushReferences(action?.impact?.affectedCfrReferences);
  for (const entry of Array.isArray(action?.federalRegisterDocuments) ? action.federalRegisterDocuments : []) {
    const number = String(entry?.documentNumber ?? "").trim();
    if (number) documentNumbers.push(normalizeDocumentNumber(number, `registry document number (${file})`));
    pushReferences(entry?.cfrReferences);
  }

  return {
    rin,
    file,
    documentNumbers: sortedUnique(documentNumbers),
    cfrSections: [...sections].sort(compareText),
    diagnosticCodes: diagnosticTokens(arrayOfStrings(action?.impact?.affectedDiagnosticCodes)),
    partLevelReferenceCount,
  };
}

function registryIndex(actions) {
  const byDocumentNumber = new Map();
  const byRin = new Map();
  const byCfrKey = new Map();
  const codes = new Set();
  const citationKeys = new Set();
  let partLevelReferenceCount = 0;

  const addTo = (map, key, value) => {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(value);
  };

  for (const action of actions) {
    byRin.set(action.rin, action);
    for (const number of action.documentNumbers) addTo(byDocumentNumber, number, action.rin);
    for (const section of action.cfrSections) {
      const key = cfrKey(section);
      citationKeys.add(key);
      addTo(byCfrKey, key, action.rin);
    }
    for (const code of action.diagnosticCodes) codes.add(code);
    partLevelReferenceCount += action.partLevelReferenceCount;
  }

  return {
    actions,
    byDocumentNumber,
    byRin,
    byCfrKey,
    diagnosticCodes: [...codes].sort(compareNumericToken),
    citationKeys: [...citationKeys].sort(compareText),
    partLevelReferenceCount,
  };
}

export function loadRegulatoryActionRegistry({
  registryDir = REGISTRY_DIR,
  readdirImpl = readdirSync,
  readFileImpl = readFileSync,
} = {}) {
  const names = readdirImpl(registryDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && String(entry.name).endsWith(".json") && !String(entry.name).startsWith("_"))
    .map((entry) => String(entry.name))
    .sort(compareText);

  return registryIndex(names.map((name) => {
    const path = join(registryDir, name);
    return projectRegistryAction(JSON.parse(readFileImpl(path, "utf8")), relativePosix(path));
  }));
}

/**
 * Joins collected Federal Register VA Title 38 records against the regulatory action
 * registry and the published knowledge base. Read-only: nothing here writes, ranks,
 * retires, or reinterprets a mapping, a citation, or an individual nexus.
 */
export function crossReferenceFederalRegisterWithRegistryAndKb(documents, options = {}) {
  assert.ok(Array.isArray(documents), "documents must be an array of collected Federal Register records");

  const injectedKb = Array.isArray(options.kbMappings) ? options.kbMappings : null;
  const kbCorpus = injectedKb
    ? injectedKb
        .map((entry, index) => projectMapping(entry?.document ?? entry, entry?.file ?? `injected-mapping-${index + 1}.json`))
        .filter((mapping) => mapping.published && mapping.suggestions.length > 0)
        .sort((a, b) => compareText(a.file, b.file))
    : loadPublishedKbMappings(options);

  const injectedRegistry = Array.isArray(options.registryActions) ? options.registryActions : null;
  const registry = injectedRegistry
    ? registryIndex(injectedRegistry.map((action, index) => projectRegistryAction(action, `injected-registry-${index + 1}`)))
    : loadRegulatoryActionRegistry(options);

  const kbCitationCounts = new Map();
  const kbDiagnosticCodes = new Set();
  let publishedSuggestionCount = 0;
  for (const mapping of kbCorpus) {
    for (const suggestion of mapping.suggestions) {
      publishedSuggestionCount += 1;
      for (const section of suggestion.cfrSections) {
        const key = cfrKey(section);
        kbCitationCounts.set(key, (kbCitationCounts.get(key) ?? 0) + 1);
      }
      for (const code of suggestion.diagnosticCodes) kbDiagnosticCodes.add(code);
    }
  }

  const distinctAffectedEdges = new Set();
  const docEntries = documents.map((document) => {
    const documentNumber = normalizeDocumentNumber(document?.documentNumber);
    const docType = normalizeDocType(document?.docType);
    const publicationDate = normalizePublicationDate(document?.publicationDate);
    const cfrSections = documentCfrSections(document);
    const diagnosticCodes = documentDiagnosticCodes(document);
    const rins = documentRins(document);
    const trackedRins = sortedUnique(
      arrayOfStrings(document?.trackedRins).map((rin) => normalizeRin(rin, "trackedRins entry")),
    );
    const reviewReasons = sortedUnique(arrayOfStrings(document?.reviewReasons));
    const openCommentPeriod = document?.openCommentPeriod === true;
    const upcomingEffectiveDate = document?.upcomingEffectiveDate === true;
    const flagged = document?.needsReview === true || reviewReasons.length > 0;

    const matchedRegistry = new Set();
    for (const rin of registry.byDocumentNumber.get(documentNumber) ?? []) matchedRegistry.add(rin);
    for (const rin of rins) if (registry.byRin.has(rin)) matchedRegistry.add(rin);
    for (const section of cfrSections) {
      for (const rin of registry.byCfrKey.get(cfrKey(section)) ?? []) matchedRegistry.add(rin);
    }
    const registryTracked = matchedRegistry.size > 0;

    const docSectionKeys = new Set(cfrSections.map(cfrKey));
    const docCodeSet = new Set(diagnosticCodes);
    const matchedCitations = new Set();
    const matchedCodes = new Set();
    const edges = new Map();
    for (const mapping of kbCorpus) {
      for (const suggestion of mapping.suggestions) {
        const sharedSections = suggestion.cfrSections.filter((section) => docSectionKeys.has(cfrKey(section)));
        const sharedCodes = suggestion.diagnosticCodes.filter((code) => docCodeSet.has(code));
        if (sharedSections.length === 0 && sharedCodes.length === 0) continue;
        for (const section of sharedSections) matchedCitations.add(cfrCitationToken(section));
        for (const code of sharedCodes) matchedCodes.add(code);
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
    for (const edge of affectedEdges) {
      distinctAffectedEdges.add(`${edge.file}|${edge.primaryId}|${edge.secondaryId}`);
    }
    const reportedEdges = affectedEdges.slice(0, MAX_REPORTED_EDGES);

    return {
      documentNumber,
      docType,
      publicationDate,
      cfrCitations: sortedUnique(cfrSections.map(cfrCitationToken)),
      diagnosticCodes,
      rins,
      trackedRins,
      openCommentPeriod,
      upcomingEffectiveDate,
      reviewReasons,
      flagged,
      registryTracked,
      matchedRegistryIds: [...matchedRegistry].sort(compareText),
      matchedCfrCitations: [...matchedCitations].sort(compareText),
      matchedDiagnosticCodes: [...matchedCodes].sort(compareNumericToken),
      kbEdgeCount: affectedEdges.length,
      affectedEdges: reportedEdges,
      affectedEdgesTruncated: affectedEdges.length > reportedEdges.length,
      registryGap: flagged && !registryTracked,
    };
  }).sort((a, b) => compareText(a.documentNumber, b.documentNumber));

  const base = {
    schemaVersion: 1,
    publicOnly: true,
    disposition: "read-only coverage analysis; no mapping, citation, ranking, or individual-nexus change",
    kb: {
      source: injectedKb ? "injected KB mappings" : "data/knowledge-base (published mappings only)",
      mappingFileCount: kbCorpus.length,
      publishedSuggestionCount: publishedSuggestionCount,
      citedCfrCitationCount: kbCitationCounts.size,
      citedDiagnosticCodeCount: kbDiagnosticCodes.size,
    },
    registry: {
      source: injectedRegistry ? "injected regulatory actions" : "data/regulatory-actions",
      actionFileCount: registry.actions.length,
      trackedRinCount: registry.actions.length,
      trackedDocumentNumberCount: registry.byDocumentNumber.size,
      trackedCfrCitationCount: registry.citationKeys.length,
      trackedDiagnosticCodeCount: registry.diagnosticCodes.length,
      partLevelReferenceCount: registry.partLevelReferenceCount,
    },
    summary: {
      documentRecords: docEntries.length,
      flaggedRecords: docEntries.filter((entry) => entry.flagged).length,
      openCommentPeriodRecords: docEntries.filter((entry) => entry.openCommentPeriod).length,
      upcomingEffectiveDateRecords: docEntries.filter((entry) => entry.upcomingEffectiveDate).length,
      registryTrackedRecords: docEntries.filter((entry) => entry.registryTracked).length,
      registryGapRecords: docEntries.filter((entry) => entry.registryGap).length,
      kbEdgeMatchedRecords: docEntries.filter((entry) => entry.kbEdgeCount > 0).length,
      distinctAffectedEdges: distinctAffectedEdges.size,
      truncatedEdgeLists: docEntries.filter((entry) => entry.affectedEdgesTruncated).length,
    },
    maxReportedEdgesPerDocument: MAX_REPORTED_EDGES,
    documents: docEntries,
  };

  return { ...base, crossrefSha256: hashObject(base) };
}

function parseArgs(argv) {
  const out = {
    manifest: process.env.FEDERAL_REGISTER_MANIFEST ?? "",
    out: process.env.FEDERAL_REGISTER_KB_CROSSREF ?? "",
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
  assert.ok(args.manifest, "FEDERAL_REGISTER_MANIFEST or --manifest must name the collected Federal Register manifest");

  const { readFile, writeFile } = await import("node:fs/promises");
  const manifest = JSON.parse(await readFile(resolve(args.manifest), "utf8"));
  assert.ok(Array.isArray(manifest.records) && manifest.records.length > 0, "manifest must contain records");

  const probe = {
    schemaVersion: 1,
    runId: manifest.runId ?? null,
    checkedAt: manifest.checkedAt ?? null,
    sinceDate: manifest.sinceDate ?? null,
    ...crossReferenceFederalRegisterWithRegistryAndKb(manifest.records),
  };

  if (args.out) {
    const target = resolve(args.out);
    const dataRoot = resolve(join(ROOT, "data"));
    assert.ok(target !== dataRoot && !target.startsWith(`${dataRoot}${sep}`),
      "the cross-reference artifact is never written inside data/");
    await writeFile(target, `${JSON.stringify(probe, null, 2)}\n`, { mode: 0o600 });
  }

  console.log(JSON.stringify({
    out: args.out || null,
    kb: probe.kb,
    registry: probe.registry,
    summary: probe.summary,
    crossrefSha256: probe.crossrefSha256,
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`Federal Register KB cross-reference failed: ${error.message}`);
    process.exitCode = 1;
  });
}

