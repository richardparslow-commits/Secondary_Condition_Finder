#!/usr/bin/env node
/**
 * Read-only cross-reference of DailyMed & openFDA Drug Label flags against the
 * published knowledge base and the Priority 2 medication-intake surface.
 *
 * Responsibility: take the collected public label probe records (SPL currency,
 * Boxed Warning / Warnings / Adverse Reactions digests, and cohort coverage)
 * and join every flagged drug/cohort hit — above all a `boxed-warning-cohort-hit`
 * — to:
 *
 *   a. published `data/knowledge-base` mappings whose authored clinical text
 *      names the drug, its de-salted base ingredient, its cohort drug class, or
 *      a public class synonym. Those mappings are returned as `affectedEdges`
 *      (`file`, `primaryId`, `secondaryId`, `etiologicalConsensus`, `verified`)
 *      so a reviewer can see which published edges already carry the pathway the
 *      FDA label flags. Authored text searched for an edge: `rationale`,
 *      `evidenceGaps`, `pathwayIntelligence` (pathways, causal chain, development
 *      questions, issues to resolve), `causalMechanism` vector and category,
 *      `evidentiaryProfile` conservative rationale plus alternative etiologies and
 *      tags, and each `sourceReferences[].note`.
 *   b. the Priority 2 medication-intake surface — the same authored text
 *      `src/lib/engine/signals.ts#matchIntakeContext` compares a reported
 *      medication/treatment term against (`suggestion.rationale` plus the
 *      suggestion `evidenceGaps` on the suggested secondary condition). A hit is
 *      `intakeRecognized` when a veteran typing this drug, its de-salted
 *      ingredient, its drug class, or a class synonym would receive the literal
 *      Step 4 to Step 5 intake highlight on the cohort's own secondary conditions.
 *
 * A `boxed-warning-cohort-hit` with no matching published edge, or with no
 * intake-recognizable medication term, is flagged `coverageGap: true`: the FDA
 * label states a boxed risk for a cohort pathway that the published knowledge base
 * does not yet author in a way a veteran could report.
 *
 * Guarantees:
 * - Strictly read-only. Nothing under `data/` is written, and the module refuses
 *   to write its artifact anywhere inside `data/`.
 * - Strictly public. Only public drug names, de-salted ingredient names, cohort
 *   drug classes, cohort condition slugs, KB file paths and ids, controlled
 *   consensus tokens, booleans, and counts are emitted. Authored narrative text and
 *   any user-entered intake term never cross this boundary, so the output carries no
 *   PHI/PII by construction.
 * - Deterministic. Every emitted list is deduplicated and sorted, so the same
 *   manifest always yields byte-identical output and a stable `crossrefSha256`.
 * - Analysis-only. A gap is an authoring-coverage signal for qualified-human
 *   review. It never changes a mapping, a citation state, a mapping rank, or a
 *   recommendation score, and it never asserts an individual medical nexus.
 *
 * Scope note: the cross-reference reads the authored runtime corpus
 * `data/knowledge-base/*.json` — the corpus `src/lib/kb/load.ts` loads and the
 * corpus the Priority 2 intake highlight runs against. Draft mappings, quarantine
 * pointer records, the `data/knowledge-base/graph/` migration corpus, and
 * `data/knowledge-base-quarantine/` are excluded: none of them is a published
 * mapping a veteran could be shown.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

import { hashObject } from "./fda-labels-collect.mjs";
import { stripSaltSuffix } from "./rxnorm-taxonomy-collect.mjs";

const ROOT = process.cwd();
const KB_DIR = join(ROOT, "data", "knowledge-base");

/** Mirrors the Priority 2 intake bound `MAX_CONTEXT_ITEM_LENGTH` in src/lib/secondary-workflow/state.ts. */
const MAX_TERM_LENGTH = 160;
/** Public-only allowlist: no control characters, no free-form narrative. */
const PUBLIC_TERM_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._()/&+-]*$/;

/**
 * Public drug-class synonyms for every cohort `drugClass` in
 * `scripts/lib/openfda-faers-cohort.json`, aligned with `CLASS_ALIGNMENT_RULES` in
 * `scripts/lib/rxnorm-taxonomy-collect.mjs` so both probes read one taxonomy.
 */
export const CLASS_SYNONYMS = {
  NSAID: ["NSAID", "nonsteroidal anti-inflammatory"],
  CORTICOSTEROID: ["corticosteroid", "glucocorticoid"],
  SSRI: ["SSRI", "selective serotonin reuptake inhibitor"],
  SNRI: ["SNRI", "serotonin and norepinephrine reuptake inhibitor"],
  PPI: ["proton pump inhibitor", "PPI"],
  STATIN: ["statin", "HMG-CoA reductase inhibitor"],
  FLUOROQUINOLONE: ["fluoroquinolone", "quinolone"],
  ANTIHYPERTENSIVE: ["antihypertensive", "ACE inhibitor", "beta blocker", "beta-adrenergic blocker"],
};

const compareText = (a, b) => String(a).localeCompare(String(b), "en");

function arrayOfStrings(value) {
  return Array.isArray(value) ? value.map((entry) => String(entry ?? "")).filter(Boolean) : [];
}

/** Mirrors `normalizeConditionName` in src/lib/catalog/lookup.ts. */
export function normalizeKbTerm(value) {
  return String(value ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean).join(" ");
}

/**
 * Normalization used for authored-text matching: catalog normalization plus
 * hyphen/underscore folding, so "nonsteroidal anti-inflammatory" also matches the
 * authored "nonsteroidal antiinflammatory" spelling and a cohort slug matches its
 * spaced prose form.
 */
function normalizeMatchText(value) {
  return normalizeKbTerm(value).replace(/[_/]+/g, " ").replace(/-+/g, " ").replace(/\s+/g, " ");
}

function escapeForRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesTerm(term, normalizedHaystack) {
  const needle = normalizeMatchText(term);
  if (needle.length < 3) return false;
  // Word boundaries are deliberate: Priority 2 itself uses literal containment, but
  // a short class abbreviation such as "ppi" must not read as covered because it
  // appears inside an unrelated word.
  return new RegExp(`\\b${escapeForRegExp(needle)}\\b`).test(normalizedHaystack);
}

/** Asserts every emitted string is a bounded public token, never authored narrative. */
function publicTerm(value, label) {
  const raw = String(value ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "");
  assert.ok(raw.length > 0 && raw.length <= MAX_TERM_LENGTH, `${label} is empty or longer than ${MAX_TERM_LENGTH} characters`);
  assert.ok(PUBLIC_TERM_PATTERN.test(raw), `${label} is not a public bounded token`);
  assert.ok(/[a-z]/i.test(raw), `${label} must contain letters`);
  return raw;
}

function sortedPublicStrings(values, label) {
  const unique = new Set(values.map((entry) => publicTerm(entry, label)));
  return [...unique].sort(compareText);
}

/**
 * Class synonym terms for one cohort drug class, always including the class name
 * itself in prose form (`FLUOROQUINOLONE` → `fluoroquinolone`).
 */
export function classSynonymTerms(cohortDrugClass) {
  const key = String(cohortDrugClass ?? "").trim().toUpperCase();
  return sortedPublicStrings([key.replace(/_/g, " "), ...(CLASS_SYNONYMS[key] ?? [])], "class synonym");
}

/**
 * Medication terms a veteran could plausibly report for one cohort drug in Step 4:
 * the cohort drug name, its de-salted base ingredient, the cohort drug class, and
 * the class synonyms. Nothing here is derived from anything a person entered.
 */
export function medicationIntakeCandidateTerms(record) {
  const drugGenericName = publicTerm(record?.drugGenericName, "drugGenericName");
  const cohortDrugClass = publicTerm(record?.cohortDrugClass, "cohortDrugClass");
  const declaredBase = record?.baseIngredientName ? publicTerm(record.baseIngredientName, "baseIngredientName") : "";
  const baseIngredientName = publicTerm(declaredBase || stripSaltSuffix(drugGenericName), "baseIngredientName");
  const candidates = [drugGenericName, baseIngredientName, cohortDrugClass, ...classSynonymTerms(cohortDrugClass)];
  return {
    drugGenericName,
    cohortDrugClass,
    baseIngredientName,
    candidateTerms: sortedPublicStrings(candidates, "medication intake candidate term"),
  };
}

/**
 * Projects one authored suggestion into the two text surfaces this probe needs.
 * `edgeText` is the broad authored clinical surface (authored medication/treatment
 * fields, pathway intelligence, rationale, mechanism, evidence gaps, alternative
 * etiologies, and source-reference notes). `intakeText` is deliberately narrower:
 * exactly what Priority 2 matches a reported medication term against.
 */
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

  return {
    secondaryId,
    etiologicalConsensus: consensus,
    // An edge counts as citation-verified only when every reference it carries has
    // passed qualified-human verification (`verified: true` in src/lib/kb/schema.ts).
    verified: sourceReferences.length > 0 && sourceReferences.every((reference) => reference?.verified === true),
    edgeText: normalizeMatchText([
      secondaryId.replace(/-/g, " "),
      rationale,
      ...evidenceGaps,
      pathwayText,
      treatmentText,
      ...notes,
    ].join(" ")),
    intakeText: normalizeMatchText([
      secondaryId.replace(/-/g, " "),
      rationale,
      ...evidenceGaps,
    ].join(" ")),
  };
}

/** Projects one KB document, keeping only published mappings with suggestions. */
function projectMapping(document, file) {
  const fallbackId = relative(ROOT, file).split(sep).join("/").replace(/\.json$/, "");
  const primaryId = publicTerm(String(document?.id ?? "").trim() || fallbackId, "mapping id");
  const isPublished = document?.draft === false && document?.quarantine === undefined;
  const suggestions = (Array.isArray(document?.suggestions) ? document.suggestions : [])
    .filter((suggestion) => String(suggestion?.conditionId ?? "").trim())
    .map(projectSuggestion);
  return { file, primaryId, published: isPublished, suggestions };
}

/**
 * Reads `data/knowledge-base` read-only and returns published mapping documents in
 * filename order. Inject `kbMappings` instead to run the cross-reference against
 * fixtures without reading the corpus.
 */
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

function cohortSecondarySlugs(record) {
  const labeled = arrayOfStrings(record?.labeledCohortPairs);
  const unlabeled = arrayOfStrings(record?.unlabeledCohortPairs);
  return [...new Set([...labeled, ...unlabeled].map((slug) => normalizeKbTerm(slug)))]
    .filter(Boolean)
    .map((slug) => publicTerm(slug, "cohort secondary condition slug"))
    .sort(compareText);
}

/**
 * Joins collected DailyMed/openFDA label records to published KB edges and the
 * Priority 2 intake surface.
 *
 * Pure and read-only: nothing is mutated, the corpus is never written, and every
 * list is deduplicated and sorted. `options.kbMappings` injects KB mapping documents
 * (raw authored shape, optionally as `{ file, document }`) so the join can run
 * against fixtures; without it the published corpus is read from `options.kbDir`.
 * `options.intakeTerms` adds public medication terms to the recognized-term
 * vocabulary; it is never populated from anything a person entered.
 */
export function crossReferenceFdaLabelsWithKb(labelResults, options = {}) {
  assert.ok(Array.isArray(labelResults), "labelResults must be an array of collected DailyMed/openFDA label records");

  const injected = Array.isArray(options.kbMappings) ? options.kbMappings : null;
  const mappings = (injected ?? []).map((entry, index) =>
    projectMapping(entry?.document ?? entry, entry?.file ?? `injected-mapping-${index + 1}.json`),
  ).filter((mapping) => mapping.published && mapping.suggestions.length > 0);
  const corpus = injected ? mappings : loadPublishedKbMappings(options);

  const intakeHaystackBySecondary = new Map();
  const intakeHaystackParts = [];
  let suggestionCount = 0;
  for (const mapping of corpus) {
    for (const suggestion of mapping.suggestions) {
      suggestionCount += 1;
      intakeHaystackBySecondary.set(
        suggestion.secondaryId,
        `${intakeHaystackBySecondary.get(suggestion.secondaryId) ?? ""} ${suggestion.intakeText}`,
      );
      intakeHaystackParts.push(suggestion.intakeText);
    }
  }
  const allIntakeHaystack = intakeHaystackParts.join(" ");
  const extraIntakeTerms = arrayOfStrings(options.intakeTerms)
    .map((term) => publicTerm(term, "intake term"))
    .filter((term) => normalizeMatchText(term).length >= 3);

  const distinctEdges = new Set();
  const drugs = labelResults.map((record) => {
    const identity = medicationIntakeCandidateTerms(record);
    const cohortSlugs = cohortSecondarySlugs(record);
    const intakeScope = cohortSlugs.length > 0 ? "cohort-secondary-conditions" : "all-published-mappings";
    const intakeHaystack = cohortSlugs.length > 0
      ? cohortSlugs.map((slug) => intakeHaystackBySecondary.get(slug) ?? "").join(" ")
      : allIntakeHaystack;

    const edges = new Map();
    for (const mapping of corpus) {
      for (const suggestion of mapping.suggestions) {
        if (!identity.candidateTerms.some((term) => matchesTerm(term, suggestion.edgeText))) continue;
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

    const matchedIntakeTerms = sortedPublicStrings(
      [...identity.candidateTerms, ...extraIntakeTerms].filter((term) => matchesTerm(term, intakeHaystack)),
      "matched intake term",
    );

    const boxedWarningCohortMatch = record?.boxedWarningCohortMatch === true;
    const reviewReasons = arrayOfStrings(record?.reviewReasons);
    const needsReview = record?.needsReview === true || reviewReasons.length > 0;

    return {
      drugGenericName: identity.drugGenericName,
      baseIngredientName: identity.baseIngredientName,
      cohortDrugClass: identity.cohortDrugClass,
      hasBoxedWarning: record?.hasBoxedWarning === true,
      boxedWarningCohortMatch,
      flagged: boxedWarningCohortMatch || needsReview,
      cohortSecondaryConditionSlugs: cohortSlugs,
      kbEdgeCount: affectedEdges.length,
      affectedEdges,
      intakeScope,
      intakeRecognized: matchedIntakeTerms.length > 0,
      matchedIntakeTerms,
      // A boxed warning that names a cohort pathway is only worth flagging when the
      // published corpus neither carries an edge for the drug nor authors a term a
      // veteran could report on that pathway.
      coverageGap: boxedWarningCohortMatch && (affectedEdges.length === 0 || matchedIntakeTerms.length === 0),
    };
  }).sort((a, b) => compareText(a.drugGenericName, b.drugGenericName));

  const base = {
    schemaVersion: 1,
    publicOnly: true,
    disposition: "read-only coverage analysis; no mapping, citation, ranking, or individual-nexus change",
    kb: {
      source: injected ? "injected KB mappings" : "data/knowledge-base (published mappings only)",
      mappingFileCount: corpus.length,
      publishedSuggestionCount: suggestionCount,
    },
    summary: {
      labelRecords: drugs.length,
      flaggedRecords: drugs.filter((entry) => entry.flagged).length,
      boxedWarningCohortHits: drugs.filter((entry) => entry.boxedWarningCohortMatch).length,
      kbEdgeMatchedRecords: drugs.filter((entry) => entry.kbEdgeCount > 0).length,
      intakeRecognizedRecords: drugs.filter((entry) => entry.intakeRecognized).length,
      coverageGapRecords: drugs.filter((entry) => entry.coverageGap).length,
      distinctAffectedEdges: distinctEdges.size,
    },
    drugs,
  };

  return { ...base, crossrefSha256: hashObject(base) };
}

function parseArgs(argv) {
  const out = {
    manifest: process.env.FDA_LABELS_MANIFEST ?? "",
    out: process.env.FDA_LABELS_KB_CROSSREF ?? "",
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
  assert.ok(args.manifest, "FDA_LABELS_MANIFEST or --manifest must name the collected DailyMed/openFDA label manifest");

  const { readFile, writeFile } = await import("node:fs/promises");
  const manifest = JSON.parse(await readFile(resolve(args.manifest), "utf8"));
  assert.ok(Array.isArray(manifest.records) && manifest.records.length > 0, "label manifest must contain records");

  const probe = {
    schemaVersion: 1,
    runId: manifest.runId ?? null,
    checkedAt: manifest.checkedAt ?? null,
    ...crossReferenceFdaLabelsWithKb(manifest.records),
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
    summary: probe.summary,
    crossrefSha256: probe.crossrefSha256,
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`FDA labels KB cross-reference failed: ${error.message}`);
    process.exitCode = 1;
  });
}
