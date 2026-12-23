#!/usr/bin/env node
/** Collect public Federal Register VA Title 38 rulemaking & notice metadata. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const KB_DIR = join(ROOT, "data", "knowledge-base");
const ACTION_DIR = join(ROOT, "data", "regulatory-actions");
const API = "https://www.federalregister.gov/api/v1/documents.json";
const USER_AGENT = "SecondaryConditionFinder-FederalRegister/1.0 (public VA Title 38 rulemaking monitor)";
const ALLOWED_DOC_TYPES = ["RULE", "PRORULE", "NOTICE"];
const API_FIELDS = [
  "document_number",
  "citation",
  "title",
  "type",
  "publication_date",
  "effective_on",
  "comments_close_on",
  "dates",
  "docket_ids",
  "regulation_id_numbers",
  "cfr_references",
  "action",
  "abstract",
  "html_url",
  "pdf_url",
  "significant",
];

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

export function extractCfrReferences(text) {
  const refs = [];
  const pattern = /38\s*C\.?\s*F\.?\s*R\.?\s*(?:§+\s*|Part\s+)?((?:3|4)\.[0-9]+[a-z]?)/gi;
  for (const match of String(text ?? "").matchAll(pattern)) {
    const sectionId = match[1].toLowerCase();
    refs.push({ part: Number(sectionId[0]), sectionId });
  }
  return refs;
}

export function extractRins(text) {
  const found = new Set();
  for (const match of String(text ?? "").matchAll(/\b2900-[A-Z0-9]{4}\b/gi)) {
    found.add(match[0].toUpperCase());
  }
  return [...found].sort((a, b) => a.localeCompare(b, "en"));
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

export async function inventoryRegulatoryContext({ kbDir = KB_DIR, actionDir = ACTION_DIR } = {}) {
  const kbFiles = await walkJsonFiles(kbDir);
  const actionFiles = await walkJsonFiles(actionDir);
  const kbCounts = new Map();
  const digests = [];

  for (const file of kbFiles) {
    const raw = await readFile(file, "utf8");
    const doc = JSON.parse(raw);
    for (const { part, sectionId } of extractCfrReferences(JSON.stringify(doc))) {
      const key = `${part}|${sectionId}`;
      kbCounts.set(key, (kbCounts.get(key) ?? 0) + 1);
    }
  }

  const trackedRins = new Set();
  const trackedDocuments = new Set();
  const actionSummary = [];

  for (const file of actionFiles) {
    const raw = await readFile(file, "utf8");
    const doc = JSON.parse(raw);
    digests.push({ path: relative(ROOT, file).replaceAll("\\", "/"), sha256: sha256(raw) });
    const rin = typeof doc.rin === "string" ? doc.rin.trim().toUpperCase() : null;
    if (rin) trackedRins.add(rin);
    const docs = Array.isArray(doc.federalRegisterDocuments) ? doc.federalRegisterDocuments : [];
    const docNumbers = [];
    for (const entry of docs) {
      const num = typeof entry?.documentNumber === "string" ? entry.documentNumber.trim() : "";
      if (num) {
        trackedDocuments.add(num);
        docNumbers.push(num);
      }
    }
    actionSummary.push({
      rin,
      documentNumbers: docNumbers.sort((a, b) => a.localeCompare(b, "en")),
    });
  }

  const kbReferences = [...kbCounts]
    .map(([key, kbCount]) => {
      const [part, sectionId] = key.split("|");
      return { part: Number(part), sectionId, kbCount };
    })
    .sort((a, b) => a.part - b.part || a.sectionId.localeCompare(b.sectionId, "en"));

  const sortedRins = [...trackedRins].sort((a, b) => a.localeCompare(b, "en"));
  const sortedDocs = [...trackedDocuments].sort((a, b) => a.localeCompare(b, "en"));

  return {
    knowledgeBaseFileCount: kbFiles.length,
    regulatoryActionFileCount: actionFiles.length,
    trackedRinCount: sortedRins.length,
    trackedDocumentCount: sortedDocs.length,
    kbReferencedSectionCount: kbReferences.length,
    trackedRins: sortedRins,
    trackedDocumentNumbers: sortedDocs,
    kbReferences,
    inventorySha256: hashObject({ digests, kbReferences, actionSummary }),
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
        throw new Error(`Federal Register endpoint returned HTTP ${response.status}`);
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
  throw new Error("Federal Register request exhausted retries");
}

export function buildSearchUrl({ sinceDate, page = 1, perPage = 100 }) {
  assert.match(sinceDate, /^\d{4}-\d{2}-\d{2}$/, "sinceDate must be YYYY-MM-DD");
  const url = new URL(API);
  url.searchParams.append("conditions[agencies][]", "veterans-affairs-department");
  for (const docType of ALLOWED_DOC_TYPES) {
    url.searchParams.append("conditions[type][]", docType);
  }
  url.searchParams.set("conditions[publication_date][gte]", sinceDate);
  url.searchParams.set("order", "newest");
  url.searchParams.set("per_page", String(perPage));
  url.searchParams.set("page", String(page));
  for (const field of API_FIELDS) {
    url.searchParams.append("fields[]", field);
  }
  return url.toString();
}

export function normalizeDocType(value) {
  const normalized = String(value ?? "").trim().toUpperCase().replace(/\s+/g, "_");
  if (normalized === "RULE") return "RULE";
  if (normalized === "PROPOSED_RULE" || normalized === "PRORULE") return "PRORULE";
  if (normalized === "NOTICE") return "NOTICE";
  throw new Error(`Unsupported Federal Register document type: ${value}`);
}

export function dateWithinForwardWindow(targetDate, fromDate, forwardDays) {
  if (!targetDate) return false;
  const target = Date.parse(`${targetDate}T00:00:00Z`);
  const start = Date.parse(`${fromDate}T00:00:00Z`);
  return Number.isFinite(target) && Number.isFinite(start) &&
    target >= start && target <= start + forwardDays * 86_400_000;
}

export function subtractDaysIso(isoTimestamp, days) {
  const ms = Date.parse(isoTimestamp);
  assert.ok(Number.isFinite(ms), "Invalid timestamp");
  return new Date(ms - days * 86_400_000).toISOString().slice(0, 10);
}

export function normalizeDocument(raw, { checkedDate, inventory, scope = "title38" }) {
  const documentNumber = String(raw?.document_number ?? "").trim();
  assert.match(documentNumber, /^[A-Za-z0-9-]+$/, "Invalid Federal Register document_number");
  const publicationDate = String(raw?.publication_date ?? "").trim();
  assert.match(publicationDate, /^\d{4}-\d{2}-\d{2}$/, "Invalid Federal Register publication_date");
  const docType = normalizeDocType(raw?.type);
  const title = String(raw?.title ?? "").trim();
  assert.ok(title.length > 0, "Federal Register document missing title");

  const citation = raw?.citation ? String(raw.citation).trim() : null;
  const actionText = raw?.action ? String(raw.action).trim() : null;
  const abstractText = raw?.abstract ? String(raw.abstract).trim() : "";
  const datesText = raw?.dates ? String(raw.dates).trim() : "";
  const combinedText = [title, actionText ?? "", abstractText, datesText].join(" ");

  const effectiveOn = /^\d{4}-\d{2}-\d{2}$/.test(String(raw?.effective_on ?? "")) ? String(raw.effective_on) : null;
  const commentsCloseOn = /^\d{4}-\d{2}-\d{2}$/.test(String(raw?.comments_close_on ?? "")) ? String(raw.comments_close_on) : null;
  const significant = raw?.significant === true;

  const docketIds = [...new Set((Array.isArray(raw?.docket_ids) ? raw.docket_ids : [])
    .map((id) => String(id ?? "").trim())
    .filter(Boolean))].sort((a, b) => a.localeCompare(b, "en"));

  const rinSet = new Set(extractRins(`${combinedText} ${docketIds.join(" ")}`));
  for (const rin of Array.isArray(raw?.regulation_id_numbers) ? raw.regulation_id_numbers : []) {
    const clean = String(rin ?? "").trim().toUpperCase();
    if (clean) rinSet.add(clean);
  }
  const rins = [...rinSet].sort((a, b) => a.localeCompare(b, "en"));

  const rawCfrRefs = Array.isArray(raw?.cfr_references) ? raw.cfr_references : [];
  const partSet = new Set();
  let hasTitle38Cfr = /38\s*C\.?\s*F\.?\s*R/i.test(combinedText);
  for (const ref of rawCfrRefs) {
    if (Number(ref?.title) === 38) {
      hasTitle38Cfr = true;
      const part = Number(ref?.part);
      if (Number.isInteger(part) && part > 0) partSet.add(part);
    }
  }

  const sectionSet = new Set();
  for (const { part, sectionId } of extractCfrReferences(combinedText)) {
    hasTitle38Cfr = true;
    partSet.add(part);
    sectionSet.add(sectionId);
  }

  const cfrParts = [...partSet].sort((a, b) => a - b);
  const cfrSections = [...sectionSet].sort((a, b) => a.localeCompare(b, "en"));
  const trackedRins = rins.filter((rin) => inventory.trackedRins.includes(rin));
  const isTrackedDocument = inventory.trackedDocumentNumbers.includes(documentNumber);

  if (scope === "title38" && !hasTitle38Cfr && trackedRins.length === 0 && !isTrackedDocument) {
    return null;
  }

  const kbMap = new Map(inventory.kbReferences.map((ref) => [ref.sectionId, ref.kbCount]));
  const matchedKbSections = cfrSections.filter((sec) => kbMap.has(sec));
  const isKbReferenced = matchedKbSections.length > 0;
  const kbReferenceCount = matchedKbSections.reduce((sum, sec) => sum + (kbMap.get(sec) ?? 0), 0);

  const openCommentPeriod = Boolean(commentsCloseOn && commentsCloseOn >= checkedDate);
  const upcomingEffectiveDate = Boolean(
    effectiveOn && effectiveOn >= checkedDate && dateWithinForwardWindow(effectiveOn, checkedDate, 30),
  );

  const reasons = [];
  const isRulemaking = docType === "RULE" || docType === "PRORULE";
  const mentionsParts3Or4 = /\b38\s*C\.?\s*F\.?\s*R\.?\s+parts?\s*(?:3(?:\s*(?:and|&|,)\s*4)?|4)\b/i.test(combinedText);
  const touchesParts3Or4 = cfrParts.includes(3) || cfrParts.includes(4) || isKbReferenced || mentionsParts3Or4;
  const isCompensationRelevant = touchesParts3Or4 || trackedRins.length > 0 || isTrackedDocument;
  if (isRulemaking && touchesParts3Or4 && !isTrackedDocument && trackedRins.length === 0) {
    reasons.push("untracked-title38-rulemaking");
  }
  if (trackedRins.length > 0 && !isTrackedDocument) {
    reasons.push("tracked-rin-new-document");
  }
  if (isRulemaking && isKbReferenced) {
    reasons.push("kb-section-rulemaking");
  }
  if (openCommentPeriod && isCompensationRelevant) {
    reasons.push("open-comment-period");
  }
  if (upcomingEffectiveDate && isCompensationRelevant) {
    reasons.push("upcoming-effective-date");
  }

  const reviewReasons = reasons.sort((a, b) => a.localeCompare(b, "en"));
  const needsReview = reviewReasons.length > 0;

  const metadata = {
    documentNumber,
    publicationDate,
    docType,
    citation,
    title,
    actionText,
    effectiveOn,
    commentsCloseOn,
    significant,
    rins,
    docketIds,
    cfrParts,
    cfrSections,
    trackedRins,
    isTrackedDocument,
    isKbReferenced,
    kbReferenceCount,
    openCommentPeriod,
    upcomingEffectiveDate,
    needsReview,
    reviewReasons,
    htmlUrl: raw?.html_url ? String(raw.html_url).trim() : null,
    pdfUrl: raw?.pdf_url ? String(raw.pdf_url).trim() : null,
  };

  return { ...metadata, metadataSha256: hashObject(metadata) };
}

export function buildManifest({ checkedAt, sinceDate, lookbackDays = 90, scope = "title38", inventory, rawDocuments }) {
  const checkedDate = new Date(checkedAt).toISOString().slice(0, 10);
  const byNumber = new Map();
  for (const raw of rawDocuments ?? []) {
    const normalized = normalizeDocument(raw, { checkedDate, inventory, scope });
    if (normalized) byNumber.set(normalized.documentNumber, normalized);
  }
  const records = [...byNumber.values()].sort((a, b) =>
    b.publicationDate.localeCompare(a.publicationDate, "en") ||
    a.documentNumber.localeCompare(b.documentNumber, "en")
  );

  const base = {
    schemaVersion: 1,
    checkedAt: new Date(checkedAt).toISOString(),
    sinceDate,
    lookbackDays,
    scope,
    source: "Federal Register API v1 (Department of Veterans Affairs Title 38)",
    inventory: {
      knowledgeBaseFileCount: inventory.knowledgeBaseFileCount,
      regulatoryActionFileCount: inventory.regulatoryActionFileCount,
      trackedRinCount: inventory.trackedRinCount,
      trackedDocumentCount: inventory.trackedDocumentCount,
      kbReferencedSectionCount: inventory.kbReferencedSectionCount,
      trackedRins: inventory.trackedRins,
      trackedDocumentNumbers: inventory.trackedDocumentNumbers,
      kbReferences: inventory.kbReferences,
      inventorySha256: inventory.inventorySha256,
    },
    records,
  };
  return { ...base, runId: stableRunId(`${inventory.inventorySha256}|${sinceDate}|${base.checkedAt}`) };
}

export async function collect({
  checkedAt = new Date().toISOString(),
  lookbackDays = 90,
  sinceDate = null,
  scope = "title38",
  maxPages = 10,
  kbDir = KB_DIR,
  actionDir = ACTION_DIR,
  fetchImpl = fetch,
  wait = delay,
} = {}) {
  assert.ok(Number.isInteger(lookbackDays) && lookbackDays >= 1 && lookbackDays <= 365);
  assert.ok(["title38", "all-va"].includes(scope), "scope must be title38 or all-va");
  const normalizedCheckedAt = new Date(checkedAt).toISOString();
  const effectiveSinceDate = sinceDate ?? subtractDaysIso(normalizedCheckedAt, lookbackDays);
  assert.match(effectiveSinceDate, /^\d{4}-\d{2}-\d{2}$/);

  const inventory = await inventoryRegulatoryContext({ kbDir, actionDir });
  const rawDocuments = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages && page <= maxPages) {
    const url = buildSearchUrl({ sinceDate: effectiveSinceDate, page, perPage: 100 });
    const payload = await fetchJson(url, { fetchImpl, wait });
    const results = Array.isArray(payload?.results) ? payload.results : [];
    rawDocuments.push(...results);
    totalPages = Number.isInteger(payload?.total_pages) && payload.total_pages >= 1 ? payload.total_pages : 1;
    page += 1;
  }

  return buildManifest({
    checkedAt: normalizedCheckedAt,
    sinceDate: effectiveSinceDate,
    lookbackDays,
    scope,
    inventory,
    rawDocuments,
  });
}

function parseArgs(argv) {
  const out = {
    out: process.env.FEDERAL_REGISTER_MANIFEST ?? join(ROOT, "federal-register-manifest.json"),
    lookbackDays: 90,
    sinceDate: null,
    scope: "title38",
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--out") out.out = argv[++i];
    else if (argv[i] === "--lookback-days") out.lookbackDays = Number(argv[++i]);
    else if (argv[i] === "--since") out.sinceDate = argv[++i];
    else if (argv[i] === "--scope") out.scope = argv[++i];
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const manifest = await collect({
    lookbackDays: args.lookbackDays,
    sinceDate: args.sinceDate,
    scope: args.scope,
  });
  await writeFile(args.out, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  const flagged = manifest.records.filter((r) => r.needsReview);
  console.log(JSON.stringify({
    out: args.out,
    runId: manifest.runId,
    sinceDate: manifest.sinceDate,
    scope: manifest.scope,
    documents: manifest.records.length,
    rules: manifest.records.filter((r) => r.docType === "RULE").length,
    proposedRules: manifest.records.filter((r) => r.docType === "PRORULE").length,
    notices: manifest.records.filter((r) => r.docType === "NOTICE").length,
    trackedRinHits: manifest.records.filter((r) => r.trackedRins.length > 0).length,
    kbReferenced: manifest.records.filter((r) => r.isKbReferenced).length,
    openCommentPeriods: manifest.records.filter((r) => r.openCommentPeriod).length,
    needsReview: flagged.length,
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`Federal Register collection failed: ${error.message}`);
    process.exitCode = 1;
  });
}
