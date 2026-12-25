#!/usr/bin/env node
/** Collect public ClinicalTrials.gov API v2 VA/DoD/NIH studies on veteran secondary conditions. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { basename, join, relative, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const KB_DIR = join(ROOT, "data", "knowledge-base");
const EVIDENCE_DIR = join(ROOT, "data", "evidence");
const CTGOV_API = "https://clinicaltrials.gov/api/v2/studies";
const USER_AGENT = "SecondaryConditionFinder-ClinicalTrials/1.0 (public VA/DoD/NIH veteran comorbidity trial monitor)";

export const TOPIC_PROFILES = [
  {
    domain: "ptsd-comorbidities",
    term: '("veteran" OR "veterans" OR "military") AND ("PTSD" OR "post-traumatic stress") AND ("sleep apnea" OR "hypertension" OR "migraine" OR "GERD" OR "cardiovascular" OR "erectile dysfunction" OR "depression")',
  },
  {
    domain: "toxic-exposure-burn-pits",
    term: '("veteran" OR "veterans" OR "military" OR "burn pit" OR "Agent Orange") AND ("burn pit" OR "toxic exposure" OR "airborne hazards" OR "asthma" OR "rhinitis" OR "sinusitis" OR "constrictive bronchiolitis" OR "chronic bronchitis")',
  },
  {
    domain: "gulf-war-illness",
    term: '"Gulf War Illness" OR "Gulf War Syndrome" OR ("Gulf War" AND ("veteran" OR "veterans"))',
  },
  {
    domain: "tbi-neurologic",
    term: '("veteran" OR "veterans" OR "military") AND ("traumatic brain injury" OR "TBI") AND ("migraine" OR "headache" OR "neuropathy" OR "sleep" OR "cognitive" OR "tinnitus" OR "vertigo")',
  },
  {
    domain: "tinnitus-hearing-mental-health",
    term: '("veteran" OR "veterans" OR "military") AND ("tinnitus" OR "hearing loss") AND ("anxiety" OR "depression" OR "insomnia" OR "sleep" OR "migraine")',
  },
  {
    domain: "chronic-pain-metabolic-musculoskeletal",
    term: '("veteran" OR "veterans" OR "military") AND ("chronic pain" OR "radiculopathy" OR "osteoarthritis" OR "low back pain") AND ("depression" OR "insomnia" OR "diabetes" OR "obesity" OR "kidney" OR "hypertension")',
  },
];

const API_FIELDS = [
  "protocolSection.identificationModule",
  "protocolSection.statusModule",
  "protocolSection.sponsorCollaboratorsModule",
  "protocolSection.conditionsModule",
  "protocolSection.designModule",
  "protocolSection.referencesModule",
  "hasResults",
];

const ACTIVE_STATUSES = new Set([
  "NOT_YET_RECRUITING",
  "RECRUITING",
  "ENROLLING_BY_INVITATION",
  "ACTIVE_NOT_RECRUITING",
]);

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

function collectJsonPmids(value, out) {
  if (Array.isArray(value)) {
    for (const item of value) collectJsonPmids(item, out);
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    if (/^pmid$/i.test(key) && (typeof child === "string" || typeof child === "number")) {
      const clean = String(child).trim();
      if (/^\d{5,9}$/.test(clean)) out.add(clean);
    } else if (child && typeof child === "object") {
      collectJsonPmids(child, out);
    }
  }
}

export async function inventoryEvidenceContext({ kbDir = KB_DIR, evidenceDir = EVIDENCE_DIR } = {}) {
  const kbFiles = await walkJsonFiles(kbDir);
  const evidenceFiles = await walkJsonFiles(evidenceDir);
  const slugToLabel = new Map();
  const trackedPmids = new Set();

  for (const file of kbFiles) {
    const raw = await readFile(file, "utf8");
    const doc = JSON.parse(raw);
    collectJsonPmids(doc, trackedPmids);
    const stem = basename(file, ".json").trim().toLowerCase();
    const candidateSlugs = new Set();
    if (/^[a-z0-9-]+$/.test(stem) && stem.length >= 3) candidateSlugs.add(stem);
    if (typeof doc?.slug === "string" && doc.slug.trim()) candidateSlugs.add(doc.slug.trim().toLowerCase());
    if (typeof doc?.conditionSlug === "string" && doc.conditionSlug.trim()) candidateSlugs.add(doc.conditionSlug.trim().toLowerCase());
    if (Array.isArray(doc?.secondaryConditions)) {
      for (const sec of doc.secondaryConditions) {
        if (typeof sec?.slug === "string" && sec.slug.trim()) candidateSlugs.add(sec.slug.trim().toLowerCase());
        if (typeof sec?.id === "string" && sec.id.trim()) candidateSlugs.add(sec.id.trim().toLowerCase());
      }
    }
    for (const slug of candidateSlugs) {
      if (!slugToLabel.has(slug)) {
        slugToLabel.set(slug, slug.replace(/-/g, " "));
      }
    }
  }

  for (const file of evidenceFiles) {
    const raw = await readFile(file, "utf8");
    const doc = JSON.parse(raw);
    collectJsonPmids(doc, trackedPmids);
  }

  const kbConditionSlugs = [...slugToLabel.keys()].sort((a, b) => a.localeCompare(b, "en"));
  const sortedPmids = [...trackedPmids].sort((a, b) => Number(a) - Number(b));

  return {
    knowledgeBaseFileCount: kbFiles.length,
    evidenceFileCount: evidenceFiles.length,
    kbConditionSlugCount: kbConditionSlugs.length,
    trackedPmidCount: sortedPmids.length,
    kbConditionSlugs,
    trackedPmids: sortedPmids,
    inventorySha256: hashObject({ kbConditionSlugs, trackedPmids: sortedPmids }),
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
        signal: AbortSignal.timeout(45_000),
      });
      if (response.ok) return await response.json();
      if (!isRetryableStatus(response.status) || attempt === 4) {
        throw new Error(`ClinicalTrials.gov endpoint returned HTTP ${response.status}`);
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
  throw new Error("ClinicalTrials.gov request exhausted retries");
}

export function normalizePartialDate(value) {
  const raw = String(value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  if (/^\d{4}-\d{2}$/.test(raw)) return `${raw}-01`;
  if (/^\d{4}$/.test(raw)) return `${raw}-01-01`;
  return null;
}

export function subtractDaysIso(isoTimestamp, days) {
  const ms = Date.parse(isoTimestamp);
  assert.ok(Number.isFinite(ms), "Invalid timestamp");
  return new Date(ms - days * 86_400_000).toISOString().slice(0, 10);
}

export function dateWithinWindow(date, asOfDate, lookbackDays) {
  if (!date || !asOfDate) return false;
  const d = Date.parse(`${date}T00:00:00Z`);
  const end = Date.parse(`${asOfDate}T00:00:00Z`);
  return Number.isFinite(d) && Number.isFinite(end) && d <= end && d >= end - lookbackDays * 86_400_000;
}

export function classifySponsorAgency(leadSponsorName, leadSponsorClass, collaborators = []) {
  const lead = String(leadSponsorName ?? "");
  const leadClass = String(leadSponsorClass ?? "").toUpperCase();
  const collabNames = (Array.isArray(collaborators) ? collaborators : []).map((c) => String(c?.name ?? "")).join(" ");
  // `VHA` is the Veterans Health Administration (VA's care-delivery arm).
  // `USUHS` is the Uniformed Services University of the Health Sciences (DoD).
  // `Veterans Health Administration` is the full name of VHA; match it and the
  // shorter "Veterans Health" variant so full-named sponsors map to VA.
  // `brooke|brooks` explicitly enumerated because `brooks?` = "brooke" + optional 's'
  // = "brooke"|"brookes" (NOT "brooke"|"brooks").
  const vaRe = /\b(?:veterans?\s+affairs|veterans?\s+health\s+administration|veterans?\s+health|vha|va\s+office\s+of\s+research|va\s+medical\s+center|va\s+health\s+care|department\s+of\s+veterans)\b/i;
  const dodRe = /\b(?:department\s+of\s+defense|u\.?s\.?\s+army|u\.?s\.?\s+navy|u\.?s\.?\s+air\s+force|walter\s+reed|defense\s+health\s+agency|uniformed\s+services|usuhs|naval\s+health|cdmrp|(?:brooke|brooks)\s+army|madigan\s+army)\b/i;
  const nihRe = /\b(?:national\s+institute|national\s+cancer\s+institute|national\s+heart|national\s+center\s+for|nih\s+clinical\s+center|ninds|nimh|niaid|niddk|niehs)\b/i;

  if (vaRe.test(lead)) return "VA";
  if (dodRe.test(lead)) return "DOD";
  if (leadClass === "NIH" || nihRe.test(lead)) return "NIH";
  if (vaRe.test(collabNames)) return "VA";
  if (dodRe.test(collabNames)) return "DOD";
  if (nihRe.test(collabNames)) return "NIH";
  return leadClass === "FED" ? "OTHER_FED" : (leadClass || "OTHER");
}

export function buildSearchUrl({ term, sinceDate, pageSize = 100, pageToken = null }) {
  assert.ok(term && term.trim().length > 0, "query.term must be non-empty");
  assert.match(sinceDate, /^\d{4}-\d{2}-\d{2}$/, "sinceDate must be YYYY-MM-DD");
  const url = new URL(CTGOV_API);
  url.searchParams.set("query.term", term);
  url.searchParams.set(
    "filter.advanced",
    `AREA[LeadSponsorClass](FED OR NIH) AND AREA[LastUpdatePostDate]RANGE[${sinceDate},MAX]`,
  );
  url.searchParams.set("sort", "LastUpdatePostDate:desc");
  url.searchParams.set("pageSize", String(pageSize));
  url.searchParams.set("countTotal", "true");
  url.searchParams.set("fields", API_FIELDS.join(","));
  if (pageToken) url.searchParams.set("pageToken", pageToken);
  return url.toString();
}

export function matchKbConditions(conditions, briefTitle, kbConditionSlugs) {
  const haystack = `${(conditions ?? []).join(" | ")} | ${briefTitle ?? ""}`.toLowerCase();
  const matched = [];
  for (const slug of kbConditionSlugs ?? []) {
    const phrase = slug.replace(/-/g, " ").trim();
    if (phrase.length < 4) continue;
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${escaped}\\b`, "i").test(haystack)) {
      matched.push(slug);
    }
  }
  return [...new Set(matched)].sort((a, b) => a.localeCompare(b, "en"));
}

export function normalizeStudy(study, { topicDomains, checkedDate, lookbackDays, inventory }) {
  const protocol = study?.protocolSection ?? {};
  const idMod = protocol.identificationModule ?? {};
  const statusMod = protocol.statusModule ?? {};
  const sponsorMod = protocol.sponsorCollaboratorsModule ?? {};
  const condMod = protocol.conditionsModule ?? {};
  const designMod = protocol.designModule ?? {};
  const refMod = protocol.referencesModule ?? {};

  const nctId = String(idMod.nctId ?? "").trim().toUpperCase();
  assert.match(nctId, /^NCT\d{8}$/, `Invalid NCTId: ${nctId}`);
  const briefTitle = String(idMod.briefTitle ?? idMod.officialTitle ?? "").trim();
  assert.ok(briefTitle.length > 0, `Study ${nctId} missing briefTitle`);

  const overallStatus = String(statusMod.overallStatus ?? "UNKNOWN").trim().toUpperCase();
  const studyType = String(designMod.studyType ?? "UNKNOWN").trim().toUpperCase();
  const phases = [...new Set((Array.isArray(designMod.phases) ? designMod.phases : [])
    .map((p) => String(p ?? "").trim().toUpperCase())
    .filter(Boolean))].sort((a, b) => a.localeCompare(b, "en"));

  const leadSponsorName = String(sponsorMod.leadSponsor?.name ?? "Unknown").trim();
  const leadSponsorClass = String(sponsorMod.leadSponsor?.class ?? "UNKNOWN").trim().toUpperCase();
  const sponsorAgency = classifySponsorAgency(leadSponsorName, leadSponsorClass, sponsorMod.collaborators);

  const conditions = [...new Set((Array.isArray(condMod.conditions) ? condMod.conditions : [])
    .map((c) => String(c ?? "").trim())
    .filter(Boolean))].sort((a, b) => a.localeCompare(b, "en"));

  const startDate = normalizePartialDate(statusMod.startDateStruct?.date);
  const primaryCompletionDate = normalizePartialDate(statusMod.primaryCompletionDateStruct?.date);
  const completionDate = normalizePartialDate(statusMod.completionDateStruct?.date);
  const resultsFirstPostDate = normalizePartialDate(statusMod.resultsFirstPostDateStruct?.date);
  const lastUpdatePostDate = normalizePartialDate(statusMod.lastUpdatePostDateStruct?.date);

  const hasResults = study?.hasResults === true || Boolean(resultsFirstPostDate);
  const isActive = ACTIVE_STATUSES.has(overallStatus);
  const recentlyResulted = hasResults && dateWithinWindow(resultsFirstPostDate, checkedDate, lookbackDays);

  const refs = Array.isArray(refMod.references) ? refMod.references : [];
  const allPmidSet = new Set();
  // Legacy resultPmids means registry RESULT/DERIVED links, not verified results publications.
  const resultPmidSet = new Set();
  for (const ref of refs) {
    const pmid = String(ref?.pmid ?? "").trim();
    if (!/^\d{5,9}$/.test(pmid)) continue;
    allPmidSet.add(pmid);
    const refType = String(ref?.type ?? "").trim().toUpperCase();
    if (refType === "RESULT" || refType === "DERIVED") {
      resultPmidSet.add(pmid);
    }
  }
  const referencePmids = [...allPmidSet].sort((a, b) => Number(a) - Number(b));
  const resultPmids = [...resultPmidSet].sort((a, b) => Number(a) - Number(b));

  const trackedPmidSet = new Set(inventory.trackedPmids ?? []);
  const untrackedResultPmids = resultPmids.filter((pmid) => !trackedPmidSet.has(pmid));
  const matchedKbConditions = matchKbConditions(conditions, briefTitle, inventory.kbConditionSlugs);

  const reasons = [];
  if (recentlyResulted) reasons.push("recent-results-posted");
  if (recentlyResulted && resultPmids.length === 0) reasons.push("pre-pubmed-results");
  if (hasResults && untrackedResultPmids.length > 0 && recentlyResulted) {
    reasons.push("untracked-result-pmids");
  }
  const reviewReasons = reasons.sort((a, b) => a.localeCompare(b, "en"));
  const needsReview = reviewReasons.length > 0;

  const sortedTopics = [...new Set(topicDomains ?? [])].sort((a, b) => a.localeCompare(b, "en"));

  const metadata = {
    nctId,
    briefTitle,
    overallStatus,
    studyType,
    phases,
    leadSponsorName,
    leadSponsorClass,
    sponsorAgency,
    topicDomains: sortedTopics,
    conditions,
    matchedKbConditions,
    startDate,
    primaryCompletionDate,
    completionDate,
    resultsFirstPostDate,
    lastUpdatePostDate,
    hasResults,
    isActive,
    recentlyResulted,
    referencePmids,
    resultPmids,
    untrackedResultPmids,
    studyUrl: `https://clinicaltrials.gov/study/${nctId}`,
    needsReview,
    reviewReasons,
  };

  return { ...metadata, metadataSha256: hashObject(metadata) };
}

export function buildManifest({ checkedAt, sinceDate, lookbackDays = 180, inventory, studiesByNct }) {
  const normalizedCheckedAt = new Date(checkedAt).toISOString();
  const checkedDate = normalizedCheckedAt.slice(0, 10);

  const records = [...studiesByNct.values()]
    .map(({ study, topicDomains }) => normalizeStudy(study, { topicDomains, checkedDate, lookbackDays, inventory }))
    .sort((a, b) =>
      String(b.lastUpdatePostDate ?? "").localeCompare(String(a.lastUpdatePostDate ?? ""), "en") ||
      a.nctId.localeCompare(b.nctId, "en")
    );

  const base = {
    schemaVersion: 1,
    checkedAt: normalizedCheckedAt,
    sinceDate,
    lookbackDays,
    source: "ClinicalTrials.gov API v2 (VA/DoD/NIH veteran secondary-condition trials & posted results)",
    inventory: {
      knowledgeBaseFileCount: inventory.knowledgeBaseFileCount,
      evidenceFileCount: inventory.evidenceFileCount,
      kbConditionSlugCount: inventory.kbConditionSlugCount,
      trackedPmidCount: inventory.trackedPmidCount,
      inventorySha256: inventory.inventorySha256,
    },
    topicProfiles: TOPIC_PROFILES.map((p) => p.domain),
    records,
  };

  return { ...base, runId: stableRunId(`${inventory.inventorySha256}|${sinceDate}|${normalizedCheckedAt}`) };
}

export async function collect({
  checkedAt = new Date().toISOString(),
  lookbackDays = 180,
  sinceDate = null,
  maxPagesPerTopic = 2,
  paceMs = 150,
  profiles = TOPIC_PROFILES,
  kbDir = KB_DIR,
  evidenceDir = EVIDENCE_DIR,
  fetchImpl = fetch,
  wait = delay,
} = {}) {
  assert.ok(Number.isInteger(lookbackDays) && lookbackDays >= 1 && lookbackDays <= 730);
  const normalizedCheckedAt = new Date(checkedAt).toISOString();
  const effectiveSinceDate = sinceDate ?? subtractDaysIso(normalizedCheckedAt, lookbackDays);
  assert.match(effectiveSinceDate, /^\d{4}-\d{2}-\d{2}$/);

  const inventory = await inventoryEvidenceContext({ kbDir, evidenceDir });
  let lastCall = 0;
  const pace = async () => {
    if (paceMs <= 0) return;
    const elapsed = Date.now() - lastCall;
    if (lastCall > 0 && elapsed < paceMs) await wait(paceMs - elapsed);
    lastCall = Date.now();
  };

  const studiesByNct = new Map();
  for (const profile of profiles) {
    let pageToken = null;
    for (let page = 1; page <= maxPagesPerTopic; page++) {
      await pace();
      const url = buildSearchUrl({ term: profile.term, sinceDate: effectiveSinceDate, pageSize: 100, pageToken });
      const payload = await fetchJson(url, { fetchImpl, wait });
      const studies = Array.isArray(payload?.studies) ? payload.studies : [];
      for (const study of studies) {
        const nctId = String(study?.protocolSection?.identificationModule?.nctId ?? "").trim().toUpperCase();
        if (!/^NCT\d{8}$/.test(nctId)) continue;
        if (!studiesByNct.has(nctId)) {
          studiesByNct.set(nctId, { study, topicDomains: new Set([profile.domain]) });
        } else {
          studiesByNct.get(nctId).topicDomains.add(profile.domain);
        }
      }
      pageToken = payload?.nextPageToken ?? null;
      if (!pageToken) break;
    }
  }

  return buildManifest({
    checkedAt: normalizedCheckedAt,
    sinceDate: effectiveSinceDate,
    lookbackDays,
    inventory,
    studiesByNct,
  });
}

function parseArgs(argv) {
  const out = {
    out: process.env.CLINICAL_TRIALS_MANIFEST ?? join(ROOT, "clinical-trials-manifest.json"),
    lookbackDays: 180,
    sinceDate: null,
    maxPagesPerTopic: 2,
    paceMs: 150,
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--out") out.out = argv[++i];
    else if (argv[i] === "--lookback-days") out.lookbackDays = Number(argv[++i]);
    else if (argv[i] === "--since") out.sinceDate = argv[++i];
    else if (argv[i] === "--max-pages") out.maxPagesPerTopic = Number(argv[++i]);
    else if (argv[i] === "--pace-ms") out.paceMs = Number(argv[++i]);
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const manifest = await collect({
    lookbackDays: args.lookbackDays,
    sinceDate: args.sinceDate,
    maxPagesPerTopic: args.maxPagesPerTopic,
    paceMs: args.paceMs,
  });
  await writeFile(args.out, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  const flagged = manifest.records.filter((r) => r.needsReview);
  console.log(JSON.stringify({
    out: args.out,
    runId: manifest.runId,
    sinceDate: manifest.sinceDate,
    studies: manifest.records.length,
    vaSponsored: manifest.records.filter((r) => r.sponsorAgency === "VA").length,
    dodSponsored: manifest.records.filter((r) => r.sponsorAgency === "DOD").length,
    nihSponsored: manifest.records.filter((r) => r.sponsorAgency === "NIH").length,
    activeStudies: manifest.records.filter((r) => r.isActive).length,
    withResults: manifest.records.filter((r) => r.hasResults).length,
    recentlyResulted: manifest.records.filter((r) => r.recentlyResulted).length,
    prePubmedResults: manifest.records.filter((r) => r.reviewReasons.includes("pre-pubmed-results")).length,
    kbConditionMatched: manifest.records.filter((r) => r.matchedKbConditions.length > 0).length,
    needsReview: flagged.length,
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`ClinicalTrials.gov collection failed: ${error.message}`);
    process.exitCode = 1;
  });
}
