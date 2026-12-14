#!/usr/bin/env node
/**
 * Collect bibliographic status only. This script never stores abstracts or
 * makes a clinical/source-to-claim verification decision.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const KB_DIR = join(process.cwd(), "data", "knowledge-base");
const PUBMED_BATCH = 200;
const EPMC_BATCH = 50;
const USER_AGENT = "SecondaryConditionFinderCitationTriage/1.0 (public metadata verification)";
const NCBI_BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi";
const EPMC_BASE = "https://www.ebi.ac.uk/europepmc/webservices/rest/search";
function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") return "{" +
    Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
  return JSON.stringify(value);
}
const sha256 = (value) => createHash("sha256").update(typeof value === "string" ? value : canonical(value)).digest("hex");
export const hashMetadata = (value) => sha256(canonical(value));
function stableRunId(value) {
  const bytes = createHash("sha256").update(value).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}

function normalizedUrl(raw) {
  try {
    const url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function extractPmid(raw) {
  if (!raw) return null;
  const text = String(raw);
  const match = text.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d{4,9})|(?:[?&](?:term|pmid)=)(\d{4,9})/i);
  return match?.[1] ?? match?.[2] ?? null;
}

function extractDoi(raw, citation = "") {
  const text = `${raw ?? ""} ${citation ?? ""}`;
  const match = text.match(/(?:doi\.org\/|\bdoi\s*:\s*|\b)(10\.\d{4,9}\/[a-z0-9._;()/:+-]+)/i);
  return match?.[1]?.replace(/[.,;]+$/, "").toLowerCase() ?? null;
}

async function inventoryKnowledgeBase(directory = KB_DIR) {
  const files = (await readdir(directory)).filter((name) => name.endsWith(".json")).sort();
  const references = new Map();
  for (const file of files) {
    const data = JSON.parse(await readFile(join(directory, file), "utf8"));
    for (const suggestion of data.suggestions ?? []) {
      for (const reference of suggestion.sourceReferences ?? []) {
        const url = normalizedUrl(reference.sourceUrl);
        if (!url) continue;
        if (!references.has(url)) {
          references.set(url, {
            url,
            pmid: extractPmid(url),
            doi: extractDoi(url, reference.citation),
            citationFiles: [],
          });
        } else {
          const row = references.get(url);
          row.pmid ??= extractPmid(url);
          row.doi ??= extractDoi(url, reference.citation);
        }
        references.get(url).citationFiles.push(file);
      }
    }
  }
  const rows = [...references.values()]
    .map((row) => ({ ...row, citationFiles: [...new Set(row.citationFiles)].sort() }))
    .sort((a, b) => a.url.localeCompare(b.url));
  const pmids = [...new Set(rows.map((row) => row.pmid).filter(Boolean))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const dois = [...new Set(rows.map((row) => row.doi).filter(Boolean))].sort();
  return {
    knowledgeBaseFileCount: files.length,
    uniqueUrlCount: rows.length,
    pmidCount: pmids.length,
    doiCount: dois.length,
    inventorySha256: sha256(canonical(rows)),
    references: rows,
    pmids,
    dois,
  };
}

async function fetchJson(url, options = {}) {
  const maxAttempts = 4;
  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: options.method ?? "GET",
        body: options.body,
        headers: { "user-agent": USER_AGENT, accept: "application/json", ...options.headers },
        signal: AbortSignal.timeout(45_000),
      });
      if (response.ok) return response.json();
      const retryable = response.status === 429 || response.status >= 500;
      lastError = new Error(`Public metadata endpoint (${new URL(url).pathname}) returned HTTP ${response.status}`);
      if (!retryable || attempt === maxAttempts) throw lastError;
      const retryAfterSec = Number(response.headers.get("retry-after"));
      const backoffMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? Math.min(retryAfterSec * 1000, 15_000)
        : 1000 * (2 ** (attempt - 1));
      await delay(backoffMs);
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts) throw error;
      await delay(1000 * (2 ** (attempt - 1)));
    }
  }
  throw lastError;
}

async function fetchPubmed(pmids) {
  const output = new Map();
  const apiKey = process.env.NCBI_API_KEY;
  let nextRequestAt = 0;
  for (let offset = 0; offset < pmids.length; offset += PUBMED_BATCH) {
    const batch = pmids.slice(offset, offset + PUBMED_BATCH);
    const waitMs = Math.max(0, nextRequestAt - Date.now());
    if (waitMs) await delay(waitMs);
    const params = new URLSearchParams({ db: "pubmed", id: batch.join(","), retmode: "json" });
    if (apiKey) params.set("api_key", apiKey);
    const payload = await fetchJson(`${NCBI_BASE}?${params}`);
    const result = payload?.result;
    assert.ok(result && Array.isArray(result.uids), "PubMed returned an unexpected esummary response");
    for (const uid of result.uids) {
      const item = result[uid];
      if (item && typeof item === "object") output.set(String(uid), item);
    }
    nextRequestAt = Date.now() + (apiKey ? 120 : 400);
  }
  return output;
}

async function fetchEuropePmc(pmids, dois) {
  const byPmid = new Map();
  const byDoi = new Map();
  const batches = [
    ...Array.from({ length: Math.ceil(pmids.length / EPMC_BATCH) }, (_, i) => ({
      kind: "pmid", ids: pmids.slice(i * EPMC_BATCH, (i + 1) * EPMC_BATCH),
    })),
    ...Array.from({ length: Math.ceil(dois.length / EPMC_BATCH) }, (_, i) => ({
      kind: "doi", ids: dois.slice(i * EPMC_BATCH, (i + 1) * EPMC_BATCH),
    })),
  ];
  for (const batch of batches) {
    const terms = batch.kind === "pmid"
      ? batch.ids.map((pmid) => `EXT_ID:${pmid}`)
      : batch.ids.map((doi) => `DOI:"${doi.replace(/"/g, "")}"`);
    const query = `SRC:MED AND (${terms.join(" OR ")})`;
    const params = new URLSearchParams({ query, format: "json", resultType: "core", pageSize: String(EPMC_BATCH) });
    const epmcPostUrl = EPMC_BASE.endsWith("/search") ? `${EPMC_BASE}POST` : EPMC_BASE;
    const payload = await fetchJson(epmcPostUrl, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    for (const item of payload?.resultList?.result ?? []) {
      const pmid = String(item.pmid ?? (item.source === "MED" ? item.id : ""));
      const doi = String(item.doi ?? "").toLowerCase();
      if (pmid) byPmid.set(pmid, item);
      if (doi) byDoi.set(doi, item);
    }
    await delay(250);
  }
  return { byPmid, byDoi };
}

function publicationTypes(summary) {
  const values = summary?.pubtype ?? summary?.pubtypes ?? [];
  return [...new Set((Array.isArray(values) ? values : [values]).map(String))].sort();
}

function retractionFlag(types) {
  return types.some((value) => value === "Retracted Publication" || value === "Retraction Notice");
}

function epmcRetractionFlag(record) {
  if (!record || typeof record !== "object") return null;
  const explicit = String(record.isRetracted ?? "").toUpperCase();
  if (explicit === "Y") return true;
  if (explicit === "N") return false;
  const rawPubTypes = record.pubTypeList?.pubType;
  const pubTypes = Array.isArray(rawPubTypes)
    ? rawPubTypes.map(String)
    : rawPubTypes ? [String(rawPubTypes)] : [];
  if (retractionFlag(pubTypes)) return true;
  const rawComments = record.commentCorrectionList?.commentCorrection;
  const comments = Array.isArray(rawComments)
    ? rawComments
    : rawComments ? [rawComments] : [];
  if (comments.some((c) => /^retraction\s+(?:in|of)$/i.test(String(c?.type ?? "").trim()))) {
    return true;
  }
  if (pubTypes.length > 0) return false;
  return null;
}

export async function collect({ directory = KB_DIR, checkedAt = new Date().toISOString() } = {}) {
  const inventory = await inventoryKnowledgeBase(directory);
  const epmc = await fetchEuropePmc(inventory.pmids, inventory.dois);
  const doiResolvedPmids = [...new Set([...epmc.byDoi.values()]
    .map((item) => String(item.pmid ?? (item.source === "MED" ? item.id : "")))
    .filter((pmid) => /^\d{4,9}$/.test(pmid)))];
  const queriedPmids = [...new Set([...inventory.pmids, ...doiResolvedPmids])]
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const pubmed = await fetchPubmed(queriedPmids);
  for (const item of epmc.byDoi.values()) {
    const pmid = String(item.pmid ?? (item.source === "MED" ? item.id : ""));
    if (pmid && !epmc.byPmid.has(pmid)) epmc.byPmid.set(pmid, item);
  }
  const records = queriedPmids.map((pmid) => {
    const p = pubmed.get(pmid);
    const e = epmc.byPmid.get(pmid);
    const pubTypes = publicationTypes(p);
    const pubmedRetracted = retractionFlag(pubTypes);
    const epmcRetracted = epmcRetractionFlag(e);
    const disagreement = epmcRetracted !== null && pubmedRetracted !== epmcRetracted;
    const epmcOpenAccess = String(e?.isOpenAccess ?? "").toUpperCase() === "Y";
    const epmcHasTextMinedTerms = String(e?.hasTextMinedTerms ?? "").toUpperCase() === "Y";
    const epmcInEpmc = e ? String(e.inEPMC ?? "").toUpperCase() === "Y" : false;
    const fullTextUrl = (e?.fullTextUrlList?.fullTextUrl ?? [])
      .map((entry) => entry.url)
      .find((url) => typeof url === "string" && /^https:\/\//i.test(url)) ?? null;
    const metadata = {
      pmid,
      pubmedFound: Boolean(p),
      pubTypes,
      pubmedRetracted,
      epmcFound: Boolean(e),
      epmcRetracted,
      epmcOpenAccess,
      epmcHasTextMinedTerms,
      epmcInEpmc,
      fullTextUrl,
      title: p?.title ? String(p.title) : null,
      journal: p?.fulljournalname ? String(p.fulljournalname) : null,
      pubYear: Number.isInteger(Number(p?.pubdate?.slice?.(0, 4))) ? Number(p.pubdate.slice(0, 4)) : null,
      disagreement,
      needsReview: !p || !e || epmcRetracted === null || disagreement,
    };
    return { ...metadata, metadataSha256: hashMetadata(metadata) };
  });
  const run = {
    schemaVersion: 1,
    checkedAt,
    runId: stableRunId(`${inventory.inventorySha256}|${checkedAt}`),
    source: "NCBI PubMed esummary + Europe PMC REST",
    inventory: {
      knowledgeBaseFileCount: inventory.knowledgeBaseFileCount,
      uniqueUrlCount: inventory.uniqueUrlCount,
      pmidCount: queriedPmids.length,
      directPmidCount: inventory.pmidCount,
      doiResolvedPmidCount: doiResolvedPmids.length,
      unresolvedDoiCount: Math.max(0, inventory.doiCount - epmc.byDoi.size),
      doiCount: inventory.doiCount,
      inventorySha256: inventory.inventorySha256,
      doiLookupStatus: "Europe PMC DOI lookup completed; resolved PMIDs included in PubMed ESummary cohort",
    },
    references: inventory.references,
    records,
  };
  return run;
}

async function main() {
  const outputIndex = process.argv.indexOf("--out");
  if (outputIndex < 0 || !process.argv[outputIndex + 1]) {
    throw new Error("Usage: node scripts/lib/citation-triage-collect.mjs --out <manifest.json>");
  }
  const manifest = await collect();
  await writeFile(process.argv[outputIndex + 1], JSON.stringify(manifest, null, 2) + "\n", { mode: 0o600 });
  console.log(JSON.stringify({
    status: "COLLECTED",
    runId: manifest.runId,
    checkedAt: manifest.checkedAt,
    ...manifest.inventory,
    pubmedFound: manifest.records.filter((row) => row.pubmedFound).length,
    pubmedMissing: manifest.records.filter((row) => !row.pubmedFound).length,
    needsReview: manifest.records.filter((row) => row.needsReview).length,
    retracted: manifest.records.filter((row) => row.pubmedRetracted || row.epmcRetracted === true).length,
    openAccessFullText: manifest.records.filter((row) => row.epmcOpenAccess && row.fullTextUrl).length,
    manifest: process.argv[outputIndex + 1],
  }, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(JSON.stringify({ status: "FAIL", error: error.message }, null, 2));
    process.exitCode = 1;
  });
}

export { inventoryKnowledgeBase, extractPmid, extractDoi, publicationTypes, retractionFlag, epmcRetractionFlag, canonical };
