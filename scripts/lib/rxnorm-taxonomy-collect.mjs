#!/usr/bin/env node
/** Collect public NLM RxNorm & RxClass taxonomy mappings for the FAERS surveillance cohort. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const COHORT_PATH = join(ROOT, "scripts", "lib", "openfda-faers-cohort.json");
const KB_DIR = join(ROOT, "data", "knowledge-base");
const RXNAV_API = "https://rxnav.nlm.nih.gov/REST";
const USER_AGENT = "SecondaryConditionFinder-RxNormTaxonomy/1.0 (public NLM RxNorm/RxClass normalizer)";

const SALT_SUFFIXES = [
  "HYDROCHLORIDE",
  "CALCIUM",
  "SUCCINATE",
  "TARTRATE",
  "SODIUM",
  "POTASSIUM",
  "MALEATE",
  "BESYLATE",
  "MESYLATE",
  "FUMARATE",
  "CITRATE",
  "PHOSPHATE",
  "SULFATE",
  "ACETATE",
];

const CLASS_ALIGNMENT_RULES = {
  NSAID: /\bnonsteroidal anti-?inflammatory\b|\bnsaid\b|^M01A|^MS102\b/i,
  CORTICOSTEROID: /\bcorticosteroid\b|\bglucocorticoid\b|^H02AB|^HS05/i,
  SSRI: /\bselective serotonin reuptake\b|\bssri\b|^N06AB|^CN609\b/i,
  SNRI: /\bserotonin and norepinephrine reuptake\b|\bsnri\b|^N06AX|^CN609\b/i,
  PPI: /\bproton pump inhibitor\b|^A02BC|^GA900\b/i,
  STATIN: /\bhmg-?coa reductase\b|\bstatin\b|\bantilipemic\b|^C10AA|^CV350\b/i,
  FLUOROQUINOLONE: /\bfluoroquinolone\b|\bquinolone\b|^J01MA|^AM900\b/i,
  ANTIHYPERTENSIVE: /\bangiotensin converting enzyme\b|\bace inhibitor\b|\bbeta-?adrenergic blocker\b|\bbeta blocker\b|\bantihypertensive\b|^C09A|^C07A|^CV800\b|^CV100\b/i,
};

export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export const sha256 = (value) => createHash("sha256").update(String(value)).digest("hex");
export const hashObject = (value) => sha256(canonical(value));

function stableRunId(seed) {
  const bytes = createHash("sha256").update(seed).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function stripSaltSuffix(drugName) {
  const tokens = String(drugName ?? "").trim().toUpperCase().split(/\s+/).filter(Boolean);
  while (tokens.length > 1 && SALT_SUFFIXES.includes(tokens.at(-1))) {
    tokens.pop();
  }
  return tokens.join(" ");
}

async function walkJsonFiles(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  const files = [];
  for (const entry of entries) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walkJsonFiles(fullPath));
    else if (entry.isFile() && entry.name.endsWith(".json")) files.push(fullPath);
  }
  return files.sort((a, b) => relative(ROOT, a).localeCompare(relative(ROOT, b), "en"));
}

export async function inventoryCohortDrugs({ cohortPath = COHORT_PATH, kbDir = KB_DIR } = {}) {
  const cohortRaw = await readFile(cohortPath, "utf8");
  const cohort = JSON.parse(cohortRaw);
  assert.ok(Array.isArray(cohort.pairs) && cohort.pairs.length > 0, "Cohort file must contain pairs");

  const byDrug = new Map();
  for (const pair of cohort.pairs) {
    const drugGenericName = String(pair?.drugGenericName ?? "").trim().toUpperCase();
    const cohortDrugClass = String(pair?.drugClass ?? "").trim().toUpperCase();
    const slug = String(pair?.secondaryConditionSlug ?? "").trim().toLowerCase();
    assert.ok(drugGenericName, "Cohort pair missing drugGenericName");
    assert.ok(cohortDrugClass, "Cohort pair missing drugClass");
    if (!byDrug.has(drugGenericName)) {
      byDrug.set(drugGenericName, {
        drugGenericName,
        baseNameCandidate: stripSaltSuffix(drugGenericName),
        cohortDrugClass,
        cohortPairCount: 0,
        slugs: new Set(),
      });
    }
    const entry = byDrug.get(drugGenericName);
    assert.equal(entry.cohortDrugClass, cohortDrugClass, `Conflicting cohort drugClass for ${drugGenericName}`);
    entry.cohortPairCount += 1;
    if (slug) entry.slugs.add(slug);
  }

  const drugs = [...byDrug.values()]
    .map((entry) => ({
      drugGenericName: entry.drugGenericName,
      baseNameCandidate: entry.baseNameCandidate,
      cohortDrugClass: entry.cohortDrugClass,
      cohortPairCount: entry.cohortPairCount,
      secondaryConditionSlugs: [...entry.slugs].sort((a, b) => a.localeCompare(b, "en")),
    }))
    .sort((a, b) => a.drugGenericName.localeCompare(b.drugGenericName, "en"));

  const kbFiles = await walkJsonFiles(kbDir);
  const kbDocsUpper = [];
  for (const file of kbFiles) {
    kbDocsUpper.push((await readFile(file, "utf8")).toUpperCase());
  }

  return {
    cohortSha256: sha256(cohortRaw),
    knowledgeBaseFileCount: kbFiles.length,
    distinctDrugCount: drugs.length,
    drugs,
    kbDocsUpper,
    inventorySha256: hashObject({ cohortSha256: sha256(cohortRaw), drugs, knowledgeBaseFileCount: kbFiles.length }),
  };
}

function isRetryableStatus(status) {
  return status === 429 || status >= 500;
}

function retryAfterMs(value) {
  if (!value) return 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed - Date.now()) : 0;
}

export async function fetchJson(url, { fetchImpl = fetch, wait = delay } = {}) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    let response;
    try {
      response = await fetchImpl(url, {
        headers: {
          "user-agent": USER_AGENT,
          accept: "application/json",
        },
        signal: AbortSignal.timeout(30_000),
      });
      if (response.ok) return await response.json();
      if (!isRetryableStatus(response.status) || attempt === 4) {
        throw new Error(`RxNav endpoint returned HTTP ${response.status}`);
      }
      const retryMs = Math.max(retryAfterMs(response.headers.get("retry-after")), 500 * (2 ** (attempt - 1)));
      await wait(Math.min(retryMs, 30_000));
    } catch (error) {
      const retryable = error?.name === "TimeoutError" || error?.name === "AbortError" ||
        error?.code === "ECONNRESET" || error?.code === "ETIMEDOUT" ||
        /fetch failed|socket|timed out/i.test(String(error?.message));
      if (!retryable || attempt === 4) throw error;
      await wait(500 * (2 ** (attempt - 1)));
    }
  }
  throw new Error("RxNav request exhausted retries");
}

export function extractRxCuis(payload) {
  const ids = payload?.idGroup?.rxnormId;
  if (!Array.isArray(ids) || ids.length === 0) return [];
  return [...new Set(ids.map((id) => String(id ?? "").trim()).filter((id) => /^\d+$/.test(id)))];
}

export function extractFirstRxCui(payload) {
  return extractRxCuis(payload)[0] ?? null;
}

export function extractIngredientConcept(relatedPayload, fallbackConcept) {
  const groups = Array.isArray(relatedPayload?.relatedGroup?.conceptGroup)
    ? relatedPayload.relatedGroup.conceptGroup
    : [];
  const candidates = [];
  for (const group of groups) {
    if (String(group?.tty ?? "").toUpperCase() !== "IN") continue;
    for (const prop of Array.isArray(group?.conceptProperties) ? group.conceptProperties : []) {
      const rxcui = String(prop?.rxcui ?? "").trim();
      const name = String(prop?.name ?? "").trim();
      if (/^\d+$/.test(rxcui) && name) {
        candidates.push({ ingredientRxcui: rxcui, ingredientName: name.toLowerCase() });
      }
    }
  }
  candidates.sort((a, b) => Number(a.ingredientRxcui) - Number(b.ingredientRxcui));
  if (candidates.length > 0) return candidates[0];
  if (fallbackConcept?.tty === "IN" && fallbackConcept?.rxcui && fallbackConcept?.name) {
    return {
      ingredientRxcui: fallbackConcept.rxcui,
      ingredientName: fallbackConcept.name.toLowerCase(),
    };
  }
  return { ingredientRxcui: null, ingredientName: null };
}

export function extractRxClassBuckets(rxclassPayload) {
  const items = Array.isArray(rxclassPayload?.rxclassDrugInfoList?.rxclassDrugInfo)
    ? rxclassPayload.rxclassDrugInfoList.rxclassDrugInfo
    : [];
  const epc = new Set();
  const atc = new Set();
  const va = new Set();

  for (const item of items) {
    const concept = item?.rxclassMinConceptItem;
    const classType = String(concept?.classType ?? "").trim().toUpperCase();
    const classId = String(concept?.classId ?? "").trim();
    const className = String(concept?.className ?? "").trim();
    if (!classId && !className) continue;
    if (classType === "EPC" && className) epc.add(className);
    else if (classType.startsWith("ATC")) atc.add(classId ? `${classId}: ${className}` : className);
    else if (classType === "VA") va.add(classId ? `${classId}: ${className}` : className);
  }

  return {
    epcClasses: [...epc].sort((a, b) => a.localeCompare(b, "en")),
    atcCodes: [...atc].sort((a, b) => a.localeCompare(b, "en")),
    vaClasses: [...va].sort((a, b) => a.localeCompare(b, "en")),
  };
}

export function isClassAligned(cohortDrugClass, { epcClasses, atcCodes, vaClasses }) {
  const rule = CLASS_ALIGNMENT_RULES[String(cohortDrugClass ?? "").toUpperCase()];
  if (!rule) return false;
  const tokens = [
    ...epcClasses,
    ...atcCodes.flatMap((entry) => entry.split(":")),
    ...vaClasses.flatMap((entry) => entry.split(":")),
  ].map((s) => s.trim()).filter(Boolean);
  return tokens.some((token) => rule.test(token));
}

export function countKbIngredientMentions(ingredientName, baseNameCandidate, kbDocsUpper) {
  const needle = String(ingredientName || baseNameCandidate || "").trim().toUpperCase();
  if (!needle || !Array.isArray(kbDocsUpper)) return 0;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const wordRe = new RegExp(`\\b${escaped}\\b`);
  let count = 0;
  for (const docText of kbDocsUpper) {
    if (wordRe.test(docText)) count += 1;
  }
  return count;
}

export async function resolveDrugTaxonomy(drugEntry, { kbDocsUpper = [], fetchImpl = fetch, pace = async () => {}, wait = delay } = {}) {
  const lookups = [
    { name: drugEntry.drugGenericName, search: 0, method: "exact-name" },
    { name: drugEntry.drugGenericName, search: 1, method: "normalized-name" },
  ];
  if (drugEntry.baseNameCandidate !== drugEntry.drugGenericName) {
    lookups.push(
      { name: drugEntry.baseNameCandidate, search: 0, method: "base-ingredient-exact" },
      { name: drugEntry.baseNameCandidate, search: 1, method: "base-ingredient-normalized" },
    );
  }

  let candidateIds = [];
  let resolutionMethod = "unresolved";
  for (const step of lookups) {
    await pace();
    const url = `${RXNAV_API}/rxcui.json?name=${encodeURIComponent(step.name)}&search=${step.search}`;
    const payload = await fetchJson(url, { fetchImpl, wait });
    const ids = extractRxCuis(payload);
    if (ids.length > 0) {
      candidateIds = ids;
      resolutionMethod = step.method;
      break;
    }
  }

  let resolvedRxcui = null;
  let resolvedName = null;
  let resolvedTty = null;
  let ingredientRxcui = null;
  let ingredientName = null;
  let epcClasses = [];
  let atcCodes = [];
  let vaClasses = [];

  if (candidateIds.length > 0) {
    const preferredNames = new Set([
      drugEntry.drugGenericName.toLowerCase(),
      drugEntry.baseNameCandidate.toLowerCase(),
    ]);
    let chosen = null;
    for (const id of candidateIds) {
      await pace();
      const propsPayload = await fetchJson(`${RXNAV_API}/rxcui/${id}/properties.json`, { fetchImpl, wait });
      const props = propsPayload?.properties ?? {};
      const name = props.name ? String(props.name).trim().toLowerCase() : null;
      const tty = props.tty ? String(props.tty).trim().toUpperCase() : null;
      if (!chosen) chosen = { rxcui: id, name, tty };
      if (name && preferredNames.has(name)) {
        chosen = { rxcui: id, name, tty };
        break;
      }
    }
    resolvedRxcui = chosen.rxcui;
    resolvedName = chosen.name;
    resolvedTty = chosen.tty;

    await pace();
    const relatedPayload = await fetchJson(`${RXNAV_API}/rxcui/${resolvedRxcui}/related.json?tty=IN`, { fetchImpl, wait });
    const ingredient = extractIngredientConcept(relatedPayload, {
      rxcui: resolvedRxcui,
      name: resolvedName,
      tty: resolvedTty,
    });
    ingredientRxcui = ingredient.ingredientRxcui;
    ingredientName = ingredient.ingredientName;

    const classLookupRxcui = ingredientRxcui ?? resolvedRxcui;
    await pace();
    const rxclassPayload = await fetchJson(`${RXNAV_API}/rxclass/class/byRxcui.json?rxcui=${classLookupRxcui}`, { fetchImpl, wait });
    const buckets = extractRxClassBuckets(rxclassPayload);
    epcClasses = buckets.epcClasses;
    atcCodes = buckets.atcCodes;
    vaClasses = buckets.vaClasses;
  }

  const classAligned = isClassAligned(drugEntry.cohortDrugClass, { epcClasses, atcCodes, vaClasses });
  const kbIngredientMentions = countKbIngredientMentions(ingredientName, drugEntry.baseNameCandidate, kbDocsUpper);

  const reasons = [];
  if (!resolvedRxcui) reasons.push("unresolved-rxcui");
  if (resolvedRxcui && !ingredientRxcui) reasons.push("missing-base-ingredient");
  if (ingredientName && !ingredientName.includes(drugEntry.baseNameCandidate.toLowerCase())) {
    reasons.push("ingredient-name-mismatch");
  }
  if (resolvedRxcui && epcClasses.length === 0 && atcCodes.length === 0 && vaClasses.length === 0) {
    reasons.push("missing-rxclass-mapping");
  }
  if (resolvedRxcui && !classAligned) reasons.push("cohort-class-mismatch");

  const reviewReasons = reasons.sort((a, b) => a.localeCompare(b, "en"));
  const needsReview = reviewReasons.length > 0;

  const metadata = {
    drugGenericName: drugEntry.drugGenericName,
    cohortDrugClass: drugEntry.cohortDrugClass,
    cohortPairCount: drugEntry.cohortPairCount,
    secondaryConditionSlugs: drugEntry.secondaryConditionSlugs,
    resolvedRxcui,
    resolvedName,
    resolvedTty,
    resolutionMethod,
    ingredientRxcui,
    ingredientName,
    epcClasses,
    atcCodes,
    vaClasses,
    classAligned,
    kbIngredientMentions,
    needsReview,
    reviewReasons,
  };

  return { ...metadata, metadataSha256: hashObject(metadata) };
}

export async function collect({
  checkedAt = new Date().toISOString(),
  paceMs = 120,
  cohortPath = COHORT_PATH,
  kbDir = KB_DIR,
  fetchImpl = fetch,
  wait = delay,
} = {}) {
  const normalizedCheckedAt = new Date(checkedAt).toISOString();
  const inventory = await inventoryCohortDrugs({ cohortPath, kbDir });

  let lastCall = 0;
  const pace = async () => {
    if (paceMs <= 0) return;
    const elapsed = Date.now() - lastCall;
    if (lastCall > 0 && elapsed < paceMs) await wait(paceMs - elapsed);
    lastCall = Date.now();
  };

  await pace();
  const versionPayload = await fetchJson(`${RXNAV_API}/version.json`, { fetchImpl, wait });
  const rxnormReleaseVersion = versionPayload?.version ? String(versionPayload.version).trim() : null;

  const records = [];
  for (const drugEntry of inventory.drugs) {
    records.push(await resolveDrugTaxonomy(drugEntry, {
      kbDocsUpper: inventory.kbDocsUpper,
      fetchImpl,
      pace,
      wait,
    }));
  }
  records.sort((a, b) => a.drugGenericName.localeCompare(b.drugGenericName, "en"));

  const base = {
    schemaVersion: 1,
    checkedAt: normalizedCheckedAt,
    rxnormReleaseVersion,
    source: "NLM RxNorm & RxClass REST APIs (cohort salt-to-ingredient & pharmacologic class normalizer)",
    inventory: {
      cohortSha256: inventory.cohortSha256,
      knowledgeBaseFileCount: inventory.knowledgeBaseFileCount,
      distinctDrugCount: inventory.distinctDrugCount,
      inventorySha256: inventory.inventorySha256,
    },
    records,
  };

  return { ...base, runId: stableRunId(`${inventory.inventorySha256}|${normalizedCheckedAt}`) };
}

function parseArgs(argv) {
  const out = {
    out: process.env.RXNORM_TAXONOMY_MANIFEST ?? join(ROOT, "rxnorm-taxonomy-manifest.json"),
    paceMs: 120,
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--out") out.out = argv[++i];
    else if (argv[i] === "--pace-ms") out.paceMs = Number(argv[++i]);
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const manifest = await collect({ paceMs: args.paceMs });
  await writeFile(args.out, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  const flagged = manifest.records.filter((r) => r.needsReview);
  console.log(JSON.stringify({
    out: args.out,
    runId: manifest.runId,
    rxnormReleaseVersion: manifest.rxnormReleaseVersion,
    drugs: manifest.records.length,
    resolvedRxcuis: manifest.records.filter((r) => r.resolvedRxcui).length,
    resolvedIngredients: manifest.records.filter((r) => r.ingredientRxcui).length,
    classAligned: manifest.records.filter((r) => r.classAligned).length,
    kbMentionedIngredients: manifest.records.filter((r) => r.kbIngredientMentions > 0).length,
    needsReview: flagged.length,
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`RxNorm taxonomy collection failed: ${error.message}`);
    process.exitCode = 1;
  });
}
