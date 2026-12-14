#!/usr/bin/env node
/** Collect public eCFR metadata and canonical section hashes for Parts 3 and 4. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const KB_DIR = join(ROOT, "data", "knowledge-base");
const ACTION_DIR = join(ROOT, "data", "regulatory-actions");
const API = "https://www.ecfr.gov/api";
const USER_AGENT = "SecondaryConditionFinder-eCFR-Title38/1.0 (public regulation change monitor)";
const PARTS = [3, 4];

export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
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

export function extractCfrReferences(text) {
  const refs = [];
  const pattern = /38\s*C\.?\s*F\.?\s*R\.?\s*(?:§+\s*|Part\s+)?((?:3|4)\.[0-9]+[a-z]?)/gi;
  for (const match of String(text ?? "").matchAll(pattern)) {
    const sectionId = match[1].toLowerCase();
    refs.push({ part: Number(sectionId[0]), sectionId });
  }
  return refs;
}

async function walkJsonFiles(directory) {
  let entries;
  try { entries = await readdir(directory, { withFileTypes: true }); }
  catch (error) { if (error.code === "ENOENT") return []; throw error; }
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walkJsonFiles(path));
    else if (entry.isFile() && entry.name.endsWith(".json")) files.push(path);
  }
  return files.sort((a, b) => relative(ROOT, a).localeCompare(relative(ROOT, b), "en"));
}

export async function inventoryReferences({ kbDir = KB_DIR, actionDir = ACTION_DIR } = {}) {
  const kbFiles = await walkJsonFiles(kbDir);
  const actionFiles = await walkJsonFiles(actionDir);
  const counts = new Map();
  for (const [file, isKb] of [...kbFiles.map((f) => [f, true]), ...actionFiles.map((f) => [f, false])]) {
    const data = JSON.parse(await readFile(file, "utf8"));
    const matches = extractCfrReferences(JSON.stringify(data));
    if (!isKb) continue;
    for (const { part, sectionId } of matches) {
      const key = `${part}|${sectionId}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const references = [...counts].map(([key, kbCount]) => {
    const [part, sectionId] = key.split("|");
    return { part: Number(part), sectionId, kbCount };
  }).sort((a, b) => a.part - b.part || (a.sectionId < b.sectionId ? -1 : a.sectionId > b.sectionId ? 1 : 0));
  return {
    knowledgeBaseFileCount: kbFiles.length,
    regulatoryActionFileCount: actionFiles.length,
    referencedPart3SectionCount: references.filter((r) => r.part === 3).length,
    referencedPart4SectionCount: references.filter((r) => r.part === 4).length,
    inventorySha256: hashObject(references),
    references,
  };
}

function isRetryableStatus(status) { return status === 429 || status >= 500; }
function retryAfterMs(value) {
  if (!value) return 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : 0;
}

export async function fetchText(url, { fetchImpl = fetch, xml = false, wait = delay } = {}) {
  const timeoutMs = xml ? 90_000 : 45_000;
  for (let attempt = 1; attempt <= 4; attempt++) {
    let response;
    try {
      response = await fetchImpl(url, {
        headers: {
          "user-agent": USER_AGENT,
          accept: xml ? "application/xml, text/xml;q=0.9" : "application/json",
          ...(xml ? { "accept-encoding": "gzip, deflate" } : {}),
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.ok) return await response.text();
      if (!isRetryableStatus(response.status) || attempt === 4) {
        throw new Error(`eCFR endpoint returned HTTP ${response.status}`);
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
  throw new Error("eCFR request exhausted retries");
}

export async function fetchJson(url, options = {}) {
  return JSON.parse(await fetchText(url, options));
}

function asBoolean(value) { return value === true || String(value).toLowerCase() === "true"; }
function dateRank(record) {
  return [record.amendment_date, record.issue_date, record.date].map((v) => String(v ?? "")).join("|");
}

export function collapseVersions(contentVersions, part) {
  const groups = new Map();
  for (const item of contentVersions ?? []) {
    const sectionId = String(item.identifier ?? item.section_id ?? "").trim().toLowerCase();
    if (!new RegExp(`^${part}\\.(?:\\d+[a-z]?|[a-z])$`, "i").test(sectionId)) continue;
    if (!groups.has(sectionId)) groups.set(sectionId, []);
    groups.get(sectionId).push(item);
  }
  const latest = new Map();
  for (const [sectionId, versions] of groups) {
    versions.sort((a, b) => dateRank(a).localeCompare(dateRank(b), "en"));
    const item = versions.at(-1);
    latest.set(sectionId, {
      part,
      sectionId,
      subpart: item.subpart ?? item.subpart_name ?? null,
      sectionType: item.type ?? item.section_type ?? "section",
      heading: item.heading ?? item.name ?? item.label ?? null,
      amendmentDate: item.amendment_date ?? null,
      issueDate: item.issue_date ?? null,
      versionCount: versions.length,
      substantive: asBoolean(item.substantive),
      removed: asBoolean(item.removed) || String(item.status ?? "").toLowerCase() === "removed",
    });
  }
  return latest;
}

function decodeXml(value) {
  return String(value).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

export function normalizeXmlSection(value) {
  return String(value ?? "").replace(/<!--[\s\S]*?-->/g, "")
    .replace(/>\s+</g, "><").replace(/\s+/g, " ").trim();
}

export function extractDiagnosticCodes(value) {
  const text = decodeXml(String(value).replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ");
  const codes = new Set();
  const pattern = /\b(?:diagnostic\s+codes?|DC)\s*(?:Nos?\.?\s*)?(?:[:#]\s*)?((?:[5-9]\d{3})(?:\s*(?:,|and|or|\/|–|-)\s*[5-9]\d{3})*)/gi;
  for (const match of text.matchAll(pattern)) {
    for (const code of match[1].matchAll(/[5-9]\d{3}/g)) codes.add(code[0]);
  }
  return [...codes].sort((a, b) => Number(a) - Number(b));
}

export function parseXmlSections(xml, part) {
  const sections = new Map();
  const token = /<\/?(DIV8|DIV9)\b([^>]*)>/gi;
  const stack = [];
  for (const match of String(xml).matchAll(token)) {
    const closing = match[0].startsWith("</");
    const tag = match[1].toUpperCase();
    if (!closing) {
      const n = /\bN\s*=\s*(["'])(.*?)\1/i.exec(match[2])?.[2];
      const type = /\bTYPE\s*=\s*(["'])(.*?)\1/i.exec(match[2])?.[2];
      stack.push({ tag, n: n ? decodeXml(n).trim().toLowerCase() : null, type: type ?? null, contentStart: match.index + match[0].length });
      continue;
    }
    let openIndex = stack.length - 1;
    while (openIndex >= 0 && stack[openIndex].tag !== tag) openIndex--;
    if (openIndex < 0) continue;
    const open = stack[openIndex];
    stack.length = openIndex;
    if (!open.n || !new RegExp(`^${part}\\.(?:\\d+[a-z]?|[a-z])$`, "i").test(open.n)) continue;
    const body = String(xml).slice(open.contentStart, match.index);
    const normalized = normalizeXmlSection(body);
    const key = open.n;
    sections.set(key, {
      sectionId: key,
      sectionType: open.type?.toLowerCase() ?? (tag === "DIV9" ? "appendix" : "section"),
      contentSha256: sha256(normalized),
      diagnosticCodes: part === 4 ? extractDiagnosticCodes(body) : [],
    });
  }
  return sections;
}

export function dateWithinWindow(date, asOf, lookbackDays) {
  if (!date) return false;
  const d = Date.parse(`${date}T00:00:00Z`);
  const end = Date.parse(`${asOf}T00:00:00Z`);
  return Number.isFinite(d) && Number.isFinite(end) && d <= end && d >= end - lookbackDays * 86_400_000;
}

function correctionReferences(payload) {
  const findRecords = (value, depth = 0) => {
    if (Array.isArray(value)) return value.filter((item) => item && typeof item === "object");
    if (!value || typeof value !== "object" || depth > 5) return [];
    for (const [key, child] of Object.entries(value)) {
      if (/correction|result|item/i.test(key) && Array.isArray(child)) return child.filter((item) => item && typeof item === "object");
    }
    for (const child of Object.values(value)) {
      const records = findRecords(child, depth + 1);
      if (records.length) return records;
    }
    return [value];
  };
  const counts = new Map();
  for (const record of findRecords(payload)) {
    const refs = new Map();
    const visit = (value, inherited = {}) => {
      if (Array.isArray(value)) { for (const child of value) visit(child, inherited); return; }
      if (!value || typeof value !== "object") return;
      const ctx = {
        title: value.title_number ?? value.cfr_title ?? value.title ?? inherited.title,
        part: value.part_number ?? value.cfr_part ?? value.part ?? inherited.part,
      };
      const sec = value.section_number ?? value.section ?? value.cfr_section;
      if ((ctx.title == null || Number(ctx.title) === 38) && [3, 4].includes(Number(ctx.part)) && sec != null) {
        const raw = String(sec).trim().toLowerCase();
        const id = raw.startsWith(`${ctx.part}.`) ? raw : `${ctx.part}.${raw.replace(/^§+\s*/, "")}`;
        if (new RegExp(`^${ctx.part}\\.\\d+[a-z]?$`).test(id)) refs.set(id, true);
      }
      for (const child of Object.values(value)) if (child && typeof child === "object") visit(child, ctx);
    };
    visit(record);
    for (const { sectionId } of extractCfrReferences(JSON.stringify(record))) refs.set(sectionId, true);
    const directDate = [record.error_corrected, record.correction_date, record.effective_date, record.publication_date, record.error_occurred, record.last_modified, record.date].find((v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")));
    const date = directDate ?? JSON.stringify(record).match(/"(?:error_corrected|correction_date|effective_date|publication_date|error_occurred|last_modified|date)"\s*:\s*"(\d{4}-\d{2}-\d{2})"/i)?.[1] ?? null;
    for (const id of refs.keys()) {
      if (!counts.has(id)) counts.set(id, []);
      counts.get(id).push(date);
    }
  }
  return new Map([...counts].map(([id, dates]) => [id, {
    correctionCount: dates.length,
    latestCorrectionDate: dates.filter(Boolean).sort().at(-1) ?? null,
  }]));
}

function title38Record(payload) {
  const rows = payload?.titles ?? payload?.data?.titles ?? [];
  const title = rows.find((row) => Number(row.number ?? row.title_number) === 38);
  assert.ok(title, "eCFR titles response did not contain Title 38");
  assert.match(String(title.up_to_date_as_of ?? ""), /^\d{4}-\d{2}-\d{2}$/);
  return {
    upToDateAsOf: title.up_to_date_as_of,
    latestAmendedOn: title.latest_amended_on ?? null,
    latestIssueDate: title.latest_issue_date ?? null,
  };
}

export function buildManifest({ checkedAt, title38, inventory, versionsByPart, xmlByPart, corrections, lookbackDays = 30 }) {
  const correctionMap = correctionReferences(corrections);
  const ids = new Set(inventory.references.map((r) => r.sectionId));
  for (const part of PARTS) {
    for (const id of versionsByPart.get(part)?.keys() ?? []) ids.add(id);
    for (const id of xmlByPart.get(part)?.keys() ?? []) ids.add(id);
  }
  const records = [...ids].map((sectionId) => {
    const part = Number(sectionId.split(".")[0]);
    const version = versionsByPart.get(part)?.get(sectionId);
    const content = xmlByPart.get(part)?.get(sectionId);
    const correction = correctionMap.get(sectionId) ?? { correctionCount: 0, latestCorrectionDate: null };
    const ref = inventory.references.find((r) => r.sectionId === sectionId);
    const amendmentDate = version?.amendmentDate ?? null;
    const removed = Boolean(version?.removed);
    const recentlyAmended = dateWithinWindow(amendmentDate, title38.upToDateAsOf, lookbackDays);
    const isKbReferenced = Boolean(ref);
    const recentlyCorrected = correction.correctionCount > 0 && (!correction.latestCorrectionDate || dateWithinWindow(correction.latestCorrectionDate, title38.upToDateAsOf, lookbackDays));
    const needsReview = (isKbReferenced && (recentlyAmended || removed || recentlyCorrected)) || (!content?.contentSha256 && !removed);
    const metadata = {
      part, sectionId,
      subpart: version?.subpart ?? null,
      sectionType: version?.sectionType ?? content?.sectionType ?? "section",
      heading: version?.heading ?? null,
      amendmentDate,
      issueDate: version?.issueDate ?? null,
      versionCount: version?.versionCount ?? 0,
      substantive: Boolean(version?.substantive),
      removed,
      correctionCount: correction.correctionCount,
      latestCorrectionDate: correction.latestCorrectionDate,
      diagnosticCodes: content?.diagnosticCodes ?? [],
      isKbReferenced,
      kbReferenceCount: ref?.kbCount ?? 0,
      contentSha256: content?.contentSha256 ?? null,
      recentlyAmended,
      needsReview,
    };
    return { ...metadata, metadataSha256: hashObject(metadata) };
  }).sort((a, b) => a.part - b.part || a.sectionId.localeCompare(b.sectionId, "en"));
  const base = {
    schemaVersion: 1,
    checkedAt,
    lookbackDays,
    source: "eCFR Versioner v1 + Admin Corrections v1 (Title 38 Parts 3 & 4)",
    title38,
    inventory,
    references: inventory.references,
    records,
  };
  return { ...base, runId: stableRunId(`${inventory.inventorySha256}|${checkedAt}`) };
}

export async function collect({ checkedAt = new Date().toISOString(), lookbackDays = 30, kbDir = KB_DIR, actionDir = ACTION_DIR, fetchImpl = fetch, wait = delay } = {}) {
  assert.ok(Number.isInteger(lookbackDays) && lookbackDays >= 1 && lookbackDays <= 365);
  const inventory = await inventoryReferences({ kbDir, actionDir });
  const titles = await fetchJson(`${API}/versioner/v1/titles.json`, { fetchImpl, wait });
  const title38 = title38Record(titles);
  const requests = await Promise.all([
    ...PARTS.map((part) => fetchJson(`${API}/versioner/v1/versions/title-38.json?part=${part}`, { fetchImpl, wait })),
    ...PARTS.map((part) => fetchText(`${API}/versioner/v1/full/${title38.upToDateAsOf}/title-38.xml?part=${part}`, { fetchImpl, xml: true, wait })),
    fetchJson(`${API}/admin/v1/corrections/title/38.json`, { fetchImpl, wait }),
  ]);
  const versionsByPart = new Map(PARTS.map((part, index) => {
    const payload = requests[index];
    return [part, collapseVersions(payload?.content_versions ?? payload?.data?.content_versions ?? [], part)];
  }));
  const xmlByPart = new Map(PARTS.map((part, index) => [part, parseXmlSections(requests[2 + index], part)]));
  return buildManifest({ checkedAt, title38, inventory, versionsByPart, xmlByPart, corrections: requests[4], lookbackDays });
}

function parseArgs(argv) {
  const out = { out: process.env.ECFR_TITLE38_MANIFEST ?? join(ROOT, "ecfr-title38-manifest.json"), lookbackDays: 30 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--out") out.out = argv[++i];
    else if (argv[i] === "--lookback-days") out.lookbackDays = Number(argv[++i]);
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const manifest = await collect({ lookbackDays: args.lookbackDays });
  await writeFile(args.out, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  const flagged = manifest.records.filter((r) => r.needsReview);
  console.log(JSON.stringify({
    out: args.out, runId: manifest.runId, sections: manifest.records.length,
    part3: manifest.records.filter((r) => r.part === 3).length,
    part4: manifest.records.filter((r) => r.part === 4).length,
    kbReferenced: manifest.references.length,
    recentlyAmended: manifest.records.filter((r) => r.recentlyAmended).length,
    removed: manifest.records.filter((r) => r.removed).length,
    corrections: manifest.records.reduce((sum, r) => sum + r.correctionCount, 0),
    needsReview: flagged.length,
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => { console.error(`eCFR collection failed: ${error.message}`); process.exitCode = 1; });
}
