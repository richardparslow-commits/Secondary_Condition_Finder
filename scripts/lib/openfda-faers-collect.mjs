#!/usr/bin/env node
/** Aggregate-only openFDA FAERS signal collector. Never requests report records. */
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const COHORT_PATH = path.join(ROOT, "scripts/lib/openfda-faers-cohort.json");
const KB_PATH = path.join(ROOT, "data/knowledge-base");
const ENDPOINT = "https://api.fda.gov/drug/event.json";
const USER_AGENT = "SecondaryConditionFinder-FAERS-aggregate-monitor/1.0 (research; contact: repository maintainers)";
const WAIT = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
export const sha256 = (value) => createHash("sha256").update(value).digest("hex");
export const hashObject = (value) => sha256(canonical(value));

export function normalizeLabel(value, label = "term") {
  assert.equal(typeof value, "string", `${label} must be a string`);
  const normalized = value.normalize("NFKC").trim().replace(/\s+/g, " ").toUpperCase();
  assert.ok(normalized.length > 0 && normalized.length <= 160, `${label} is empty or too long`);
  assert.ok(!/[\u0000-\u001f\u007f]/.test(normalized), `${label} contains control characters`);
  return normalized;
}

export function normalizeCohort(doc, knowledgeBaseSlugs = null) {
  assert.equal(doc?.schemaVersion, 1, "Unsupported FAERS cohort schema version");
  assert.ok(["PENDING_LIVE_OPENFDA_AGGREGATE_CHECK", "VERIFIED"].includes(doc.termVerification),
    "Cohort term-verification state is invalid");
  if (doc.termVerification === "VERIFIED") {
    assert.match(doc.termVerificationDate ?? "", /^\d{4}-\d{2}-\d{2}$/,
      "A verified cohort requires its live-check UTC date");
  }
  assert.ok(Array.isArray(doc.pairs) && doc.pairs.length > 0 && doc.pairs.length <= 250,
    "Cohort must contain 1–250 curated pairs");
  const keys = new Set();
  const pairs = doc.pairs.map((pair) => {
    const drugGenericName = normalizeLabel(pair.drugGenericName, "drugGenericName");
    const meddraPt = normalizeLabel(pair.meddraPt, "meddraPt");
    const secondaryConditionSlug = String(pair.secondaryConditionSlug ?? "").trim().toLowerCase();
    assert.match(secondaryConditionSlug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid KB condition slug");
    if (knowledgeBaseSlugs) assert.ok(knowledgeBaseSlugs.has(secondaryConditionSlug),
      `Unknown KB condition slug: ${secondaryConditionSlug}`);
    const drugClass = normalizeLabel(pair.drugClass, "drugClass");
    assert.equal(typeof pair.expectedSignal, "boolean", "expectedSignal must be explicit");
    const pairKey = `${drugGenericName}|${meddraPt}|${secondaryConditionSlug}`;
    assert.ok(!keys.has(pairKey), `Duplicate cohort pair: ${pairKey}`);
    keys.add(pairKey);
    return { pairKey, drugGenericName, drugClass, meddraPt, secondaryConditionSlug,
      expectedSignal: pair.expectedSignal };
  });
  pairs.sort((a, b) => a.pairKey < b.pairKey ? -1 : a.pairKey > b.pairKey ? 1 : 0);
  return pairs;
}

function quoteExact(value) {
  // openFDA's query parser accepts quoted exact strings; escape backslash and quote.
  return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}
export function searchDrug(drug) {
  return `patient.drug.openfda.generic_name.exact:${quoteExact(normalizeLabel(drug))}+AND+patient.drug.drugcharacterization:1`;
}
export function searchReaction(pt) {
  return `patient.reaction.reactionmeddrapt.exact:${quoteExact(normalizeLabel(pt))}`;
}
export function searchPair(drug, pt, { from = null, to = null } = {}) {
  let search = `${searchDrug(drug)}+AND+${searchReaction(pt)}`;
  if (from || to) {
    assert.match(from ?? "", /^\d{8}$/, "Date range start must be YYYYMMDD");
    assert.match(to ?? "", /^\d{8}$/, "Date range end must be YYYYMMDD");
    assert.ok(from <= to, "Date range start must not follow its end");
    search += `+AND+receivedate:[${from}+TO+${to}]`;
  }
  return search;
}
export function buildCountUrl(search = null) {
  const encoded = search ? encodeURIComponent(search).replace(/%2BAND%2B/gi, "+AND+").replace(/%2BTO%2B/gi, "+TO+") : null;
  return `${ENDPOINT}?${encoded ? `search=${encoded}&` : ""}count=serious&limit=2`;
}

export function parseCountBuckets(payload) {
  assert.ok(payload && Array.isArray(payload.results), "openFDA count response has no results array");
  const buckets = new Map();
  for (const row of payload.results) {
    const term = String(row.term);
    assert.ok(term === "1" || term === "2", "openFDA returned an unexpected serious bucket");
    assert.ok(Number.isSafeInteger(row.count) && row.count >= 0, "openFDA returned an invalid aggregate count");
    buckets.set(term, row.count);
  }
  return { total: (buckets.get("1") ?? 0) + (buckets.get("2") ?? 0), serious: buckets.get("1") ?? 0 };
}

function parseRetryAfter(value, now = Date.now()) {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 60_000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, Math.min(date - now, 60_000)) : null;
}

export async function fetchAggregate(search, { fetchImpl = fetch, apiKey = "", wait = WAIT,
  timeoutMs = 45_000, attempts = 4, pace = async () => {}, now = Date.now } = {}) {
  const url = buildCountUrl(search);
  let lastStatus = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    await pace();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    try {
      const headers = { accept: "application/json", "user-agent": USER_AGENT };
      // Basic auth avoids placing an API key in URLs, logs, proxies, or error strings.
      if (apiKey) headers.authorization = `Basic ${Buffer.from(`${apiKey}:`).toString("base64")}`;
      response = await fetchImpl(url, { headers, signal: controller.signal });
    } catch (error) {
      clearTimeout(timer);
      if (attempt === attempts) throw new Error("openFDA aggregate request timed out or failed; request details withheld");
      await wait(500 * 2 ** (attempt - 1));
      continue;
    }
    clearTimeout(timer);
    if (response.status === 404) {
      let body = {};
      try { body = await response.json(); } catch { /* no response details are retained */ }
      if (body?.error?.code === "NOT_FOUND") return { total: 0, serious: 0, lastUpdated: null };
    }
    if (response.ok) {
      let body;
      try { body = await response.json(); } catch { throw new Error("openFDA returned invalid aggregate JSON"); }
      const counts = parseCountBuckets(body);
      const lastUpdated = body.meta?.last_updated ?? null;
      if (lastUpdated !== null) assert.match(lastUpdated, /^\d{4}-\d{2}-\d{2}$/);
      return { ...counts, lastUpdated };
    }
    lastStatus = response.status;
    if (![429, 500, 502, 503, 504].includes(response.status) || attempt === attempts) {
      throw new Error(`openFDA aggregate request failed with HTTP ${response.status}; no response body or credential was logged`);
    }
    const retryAfter = parseRetryAfter(response.headers?.get?.("retry-after"), now());
    await wait(retryAfter ?? (500 * 2 ** (attempt - 1)));
  }
  throw new Error(`openFDA aggregate request failed after retries (HTTP ${lastStatus ?? "unknown"})`);
}

export function round4(value) {
  if (!Number.isFinite(value)) return null;
  return Math.round((value + Number.EPSILON) * 10_000) / 10_000;
}

export function computeSignal({ globalTotalReports: n, drugTotalReports, drugSeriousReports,
  reactionTotalReports, pairReportCount: a, pairSeriousReports }) {
  for (const [name, value] of Object.entries({ n, drugTotalReports, drugSeriousReports,
    reactionTotalReports, a, pairSeriousReports })) {
    assert.ok(Number.isSafeInteger(value) && value >= 0, `${name} must be a non-negative integer`);
  }
  assert.ok(n > 0, "Global baseline must be positive");
  assert.ok(a <= drugTotalReports && a <= reactionTotalReports && a <= n, "Pair count exceeds an aggregate margin");
  assert.ok(pairSeriousReports <= a && pairSeriousReports <= drugSeriousReports, "Serious pair count exceeds a margin");
  const b = drugTotalReports - a;
  const c = reactionTotalReports - a;
  const d = n - a - b - c;
  if (d < 0) return { seriousShare: a ? round4(pairSeriousReports / a) : null,
    prr: null, ror: null, rorCi95Lower: null, rorCi95Upper: null, chiSquare: null, signalDetected: false,
    needsReview: true, reviewReason: "inconsistent-2x2-margins" };
  const seriousShare = a > 0 ? round4(pairSeriousReports / a) : null;
  if ([a, b, c, d].some((cell) => cell === 0)) return { seriousShare, prr: null, ror: null,
    rorCi95Lower: null, rorCi95Upper: null, chiSquare: null, signalDetected: false };
  const prr = (a / (a + b)) / (c / (c + d));
  const ror = (a * d) / (b * c);
  const se = Math.sqrt(1 / a + 1 / b + 1 / c + 1 / d);
  const lower = Math.exp(Math.log(ror) - 1.96 * se);
  const upper = Math.exp(Math.log(ror) + 1.96 * se);
  const cross = Math.abs(a * d - b * c);
  const chiSquare = (n * Math.max(0, cross - n / 2) ** 2) /
    ((a + b) * (c + d) * (a + c) * (b + d));
  return { seriousShare, prr: round4(prr), ror: round4(ror), rorCi95Lower: round4(lower),
    rorCi95Upper: round4(upper), chiSquare: round4(chiSquare),
    signalDetected: a >= 3 && prr >= 2 && chiSquare >= 4 && lower > 1 };
}

export function assessReview(record) {
  if (record.reviewReason === "inconsistent-2x2-margins") return { needsReview: true, reviewReason: record.reviewReason };
  if (record.drugTotalReports === 0 || record.reactionTotalReports === 0) return { needsReview: true, reviewReason: "unresolved-openfda-term" };
  if (record.isKbReferenced && record.expectedSignal && !record.signalDetected) return { needsReview: true, reviewReason: "expected-signal-lost" };
  if (record.signalDetected && record.recent90dReports >= 25 && record.pairReportCount > 0 &&
      record.recent90dReports / record.pairReportCount >= 0.25) return { needsReview: true, reviewReason: "recent-90d-surge" };
  return { needsReview: false, reviewReason: null };
}

async function listJsonFiles(directory) {
  const found = [];
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...await listJsonFiles(full));
    else if (entry.isFile() && entry.name.endsWith(".json")) found.push(full);
  }
  return found.sort((a, b) => a.localeCompare(b, "en"));
}

function citationBlocks(value, output = []) {
  if (Array.isArray(value)) { for (const item of value) citationBlocks(item, output); return output; }
  if (!value || typeof value !== "object") return output;
  for (const [key, child] of Object.entries(value)) {
    if (["sourceReferences", "citations", "references"].includes(key) && Array.isArray(child)) {
      for (const reference of child) if (reference && typeof reference === "object") output.push(JSON.stringify(reference).toUpperCase());
    } else citationBlocks(child, output);
  }
  return output;
}

export async function inventoryKnowledgeBase(kbRoot = KB_PATH) {
  const files = await listJsonFiles(kbRoot);
  const slugs = new Set();
  const citationText = [];
  const digests = [];
  for (const file of files) {
    const raw = await fs.readFile(file, "utf8");
    const doc = JSON.parse(raw);
    const id = typeof doc.id === "string" ? doc.id.toLowerCase() : path.basename(file, ".json").toLowerCase();
    slugs.add(id);
    citationText.push(...citationBlocks(doc));
    digests.push({ path: path.relative(path.dirname(kbRoot), file).replaceAll(path.sep, "/"), sha256: sha256(raw) });
  }
  return { slugs, citationText, inventorySha256: hashObject(digests), knowledgeBaseFileCount: files.length };
}

export async function buildManifest({ cohort, inventory, fetchImpl = fetch, apiKey = process.env.OPENFDA_API_KEY ?? "",
  wait = WAIT, now = new Date(), paceMs = 300 } = {}) {
  assert.equal(cohort.termVerification, "VERIFIED",
    "Cohort exact terms are not live-verified; run npm run openfda-faers:cohort:verify:dev and review the result first");
  const pairs = normalizeCohort(cohort, inventory.slugs);
  const timestamp = new Date(now).toISOString();
  let lastRequest = 0;
  const pace = async () => {
    const delay = paceMs - (Date.now() - lastRequest);
    if (lastRequest && delay > 0) await wait(delay);
    lastRequest = Date.now();
  };
  const cache = new Map();
  const get = async (search) => {
    if (!cache.has(search)) cache.set(search, await fetchAggregate(search, { fetchImpl, apiKey, wait, pace }));
    return cache.get(search);
  };
  const baseline = await get(null);
  assert.ok(baseline.total > 0 && baseline.lastUpdated, "openFDA global aggregate baseline is missing");
  const uniqueDrugs = [...new Set(pairs.map((x) => x.drugGenericName))].sort();
  const uniquePts = [...new Set(pairs.map((x) => x.meddraPt))].sort();
  const drugCounts = new Map();
  for (const drug of uniqueDrugs) drugCounts.set(drug, await get(searchDrug(drug)));
  const reactionCounts = new Map();
  for (const pt of uniquePts) reactionCounts.set(pt, await get(searchReaction(pt)));
  const lastUpdated = baseline.lastUpdated;
  const lastDate = new Date(`${lastUpdated}T00:00:00.000Z`);
  lastDate.setUTCDate(lastDate.getUTCDate() - 90);
  const from = lastDate.toISOString().slice(0, 10).replaceAll("-", "");
  const to = lastUpdated.replaceAll("-", "");
  const records = [];
  for (const pair of pairs) {
    const lifetime = await get(searchPair(pair.drugGenericName, pair.meddraPt));
    const recent = await get(searchPair(pair.drugGenericName, pair.meddraPt, { from, to }));
    const drug = drugCounts.get(pair.drugGenericName);
    const reaction = reactionCounts.get(pair.meddraPt);
    const kbReferenceCount = inventory.citationText.filter((text) =>
      text.includes(pair.drugGenericName) && text.includes(pair.meddraPt)).length;
    const metrics = computeSignal({ globalTotalReports: baseline.total,
      drugTotalReports: drug.total, drugSeriousReports: drug.serious,
      reactionTotalReports: reaction.total, pairReportCount: lifetime.total,
      pairSeriousReports: lifetime.serious });
    const record = { pairKey: pair.pairKey, drugGenericName: pair.drugGenericName,
      drugClass: pair.drugClass, meddraPt: pair.meddraPt,
      secondaryConditionSlug: pair.secondaryConditionSlug, primarySuspectOnly: true,
      globalTotalReports: baseline.total, drugTotalReports: drug.total,
      drugSeriousReports: drug.serious, reactionTotalReports: reaction.total,
      pairReportCount: lifetime.total, pairSeriousReports: lifetime.serious,
      recent90dReports: recent.total, needsReview: false, reviewReason: null, ...metrics,
      expectedSignal: pair.expectedSignal,
      isKbReferenced: kbReferenceCount > 0, kbReferenceCount };
    Object.assign(record, assessReview(record));
    record.metadataSha256 = hashObject(record);
    records.push(record);
  }
  records.sort((a, b) => a.pairKey < b.pairKey ? -1 : a.pairKey > b.pairKey ? 1 : 0);
  const doc = { schemaVersion: 1, runId: randomUUID(), checkedAt: timestamp,
    faers: { lastUpdated, globalTotalReports: baseline.total },
    inventory: { knowledgeBaseFileCount: inventory.knowledgeBaseFileCount,
      inventorySha256: inventory.inventorySha256, cohortPairCount: pairs.length,
      textualKbCitationPairCount: records.filter((x) => x.isKbReferenced).length },
    records };
  doc.manifestSha256 = hashObject(doc);
  return doc;
}

export async function verifyCohortTerms({ cohort, knowledgeBaseSlugs = null, fetchImpl = fetch,
  apiKey = process.env.OPENFDA_API_KEY ?? "", wait = WAIT, paceMs = 300 } = {}) {
  const pairs = normalizeCohort(cohort, knowledgeBaseSlugs);
  let lastRequest = 0;
  const pace = async () => {
    const delay = paceMs - (Date.now() - lastRequest);
    if (lastRequest && delay > 0) await wait(delay);
    lastRequest = Date.now();
  };
  const terms = [
    ...[...new Set(pairs.map((x) => x.drugGenericName))].map((term) => ({ kind: "drug", term, search: searchDrug(term) })),
    ...[...new Set(pairs.map((x) => x.meddraPt))].map((term) => ({ kind: "meddra_pt", term, search: searchReaction(term) })),
  ].sort((a, b) => a.kind === b.kind ? (a.term < b.term ? -1 : a.term > b.term ? 1 : 0) : a.kind < b.kind ? -1 : 1);
  const checkedAt = new Date().toISOString();
  const results = [];
  let lastUpdated = null;
  for (const item of terms) {
    const counts = await fetchAggregate(item.search, { fetchImpl, apiKey, wait, pace });
    lastUpdated ??= counts.lastUpdated;
    results.push({ kind: item.kind, term: item.term, aggregateCount: counts.total, matched: counts.total > 0 });
  }
  return { checkedAt, status: results.every((x) => x.matched) ? "VERIFIED" : "UNRESOLVED",
    lastUpdated, termCount: results.length, results };
}

export async function collect({ out = process.env.SCF_OPENFDA_FAERS_MANIFEST ?? "/tmp/openfda-faers-manifest.json",
  cohortPath = COHORT_PATH, kbRoot = KB_PATH, ...options } = {}) {
  const cohort = JSON.parse(await fs.readFile(cohortPath, "utf8"));
  const inventory = await inventoryKnowledgeBase(kbRoot);
  const manifest = await buildManifest({ cohort, inventory, ...options });
  await fs.mkdir(path.dirname(path.resolve(out)), { recursive: true });
  await fs.writeFile(out, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  return { out, records: manifest.records.length, flagged: manifest.records.filter((x) => x.needsReview).length,
    lastUpdated: manifest.faers.lastUpdated, manifestSha256: manifest.manifestSha256 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const run = process.argv.includes("--verify-cohort")
    ? (async () => {
      const cohort = JSON.parse(await fs.readFile(COHORT_PATH, "utf8"));
      const inventory = await inventoryKnowledgeBase();
      const result = await verifyCohortTerms({ cohort, knowledgeBaseSlugs: inventory.slugs });
      console.log(JSON.stringify(result));
      if (result.status !== "VERIFIED") process.exitCode = 2;
      return result;
    })()
    : (() => {
      const index = process.argv.indexOf("--out");
      const out = index >= 0 ? process.argv[index + 1] : undefined;
      return collect({ out });
    })();
  Promise.resolve(run).catch((error) => {
    console.error(`FAERS aggregate collection failed: ${error.message}`);
    process.exitCode = 1;
  });
}
