#!/usr/bin/env node
/**
 * Phase 1 Step 4 / 4.2 — deterministic, fully offline clinical-terminology
 * crosswalk builder.
 *
 *   node scripts/terminology/build-terminology-crosswalk.mjs
 *   node scripts/terminology/build-terminology-crosswalk.mjs --check
 *   node scripts/terminology/build-terminology-crosswalk.mjs --out <dir>
 *
 * What this produces is a review queue, not a mapping. Step 4 asks for a crosswalk
 * between the SCF catalog identities and the three clinical terminologies (MONDO,
 * ICD-10-CM, SNOMED CT US Edition). Two of the three are currently held in this
 * repository as checksum-pinned official sources:
 *   - the MONDO v2026-10-06 offline audit subset under
 *     `scripts/automation/fixtures/mondo-v2026-10-06/`; and
 *   - the U.S. public-domain CDC NCHS FY 2027 ICD-10-CM order table under
 *     `scripts/automation/fixtures/icd10cm-fy2027/` (icd10cm-order-2027.txt.gz,
 *     effective 2026-10-01 through 2027-09-30).
 * So this builder emits MONDO *lexical candidates* and ICD-10-CM *lexical
 * candidates* — all explicitly unreviewed — and leaves the SNOMED CT US block
 * empty and PENDING. SNOMED CT US is licensed UMLS-affiliate content that this
 * repository may not redistribute, so the builder is structurally incapable of
 * emitting a SNOMED CT SCTID: it holds no pinned source for that terminology and
 * it contains no code table, no recalled code and no network call. A code that
 * cannot be traced to a pinned release is not a candidate; it is a guess, and
 * guessing a diagnostic code for a veteran's claim is the specific failure this
 * step exists to prevent. ICD-10-CM candidates are emitted ONLY by exact
 * normalized string equality against official FY 2027 `longDescription` values —
 * no fuzzy matching, no synonym expansion, no embedding similarity, no substring
 * matching, and no LLM-recalled codes.
 *
 * Fail-closed model, mirroring Phase 1 Step 4A
 * (`scripts/regulatory/build-part4-inventory.mjs`):
 *   - every input is pinned by SHA-256 and by row count, and a divergence throws
 *     before a single byte is written;
 *   - the pinned MONDO source digest, snapshot digest and CSV digests, and the
 *     pinned ICD-10-CM gzip/uncompressed digests and row counts, are checked
 *     against the fixture manifests independently, not taken on trust from them;
 *   - every reconciliation invariant is asserted, not reported;
 *   - nothing is approved. Each record and each manifest carries
 *     `terminologyApproval: "NOT_GRANTED"`, `clinicalApproval: "NOT_GRANTED"`,
 *     `automatedMedicalApprovals: 0`, `reviewStatus: "TERMINOLOGY_REVIEW_REQUIRED"`
 *     and `runtimeEligible: false`, with `reviewedBy` / `reviewedAt` null because
 *     no qualified terminology reviewer is enrolled (see
 *     `GOVERNED_TERMINOLOGY_REVIEWERS` in `src/lib/terminology/crosswalk-validator.ts`).
 *
 * Zero writes to `data/conditions/`, `data/knowledge-base/`, `data/regulatory/`,
 * `docs/master-condition-queue.*`, `package.json` or `package-lock.json`, and
 * zero writes to the pinned fixture inputs under
 * `scripts/automation/fixtures/{mondo-v2026-10-06,icd10cm-fy2027}/`. This script
 * only ever writes the four artifacts under `data/terminology/crosswalk/`
 * (or `--out`), and `--check` writes nothing at all: it regenerates in memory and
 * compares byte-for-byte against what is on disk, exiting non-zero on any
 * difference, including an unexpected file sitting in the output directory.
 *
 * Determinism: no clock, no randomness, no environment reads, no network, no
 * third-party imports. Every collection is emitted in byte-wise (C locale) order,
 * so a clean checkout rebuilds identical bytes and `--check` is a real gate
 * rather than a suggestion.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";

const ROOT = resolve(import.meta.dirname, "..", "..");
const DEFAULT_OUT_DIR = join(ROOT, "data", "terminology", "crosswalk");
const QUEUE_JSON_PATH = join(ROOT, "docs", "master-condition-queue.json");
const QUEUE_CSV_PATH = join(ROOT, "docs", "master-condition-queue.csv");
const MONDO_FIXTURE_DIR = join(ROOT, "scripts", "automation", "fixtures", "mondo-v2026-10-06");
const ICD10CM_FIXTURE_DIR = join(ROOT, "scripts", "automation", "fixtures", "icd10cm-fy2027");


export const FORMAT_VERSION = 1;
export const GENERATOR = "scripts/terminology/build-terminology-crosswalk.mjs";
export const PLAN_BLOCK = Object.freeze({
  document: "SCF-Lighthouse-Master-Plan.md",
  phase: 1,
  step: 4,
});

/** Artifacts this builder owns. Anything else in the output directory is a defect. */
export const ARTIFACT_NAMES = Object.freeze([
  "crosswalk-registry.json",
  "manifest.json",
  "reconciliation-report.json",
  "source-provenance.json",
]);

/**
 * Pinned inputs. These are the checksums this step is reconciled against. If an
 * input legitimately changes, the pin changes in the same reviewed diff — a stale
 * crosswalk must never be mistaken for a current one.
 */
export const PINNED_INPUTS = Object.freeze({
  masterConditionQueue: {
    jsonPath: "docs/master-condition-queue.json",
    csvPath: "docs/master-condition-queue.csv",
    jsonSha256: "2ef4816be1bbcfd02ec09180e51c7903d169637cdc94362ced456cda97fdae4f",
    csvSha256: "89e909fbde3e452ee01f54d9ac50feb4d1184c68fbb163ea0fa5b8739e0371d4",
    rowCount: 819,
  },
  mondo: {
    version: "v2026-10-06",
    license: "CC-BY-4.0",
    attribution: "MONDO Disease Ontology, CC BY 4.0, Monarch Initiative.",
    fixtureManifestPath: "scripts/automation/fixtures/mondo-v2026-10-06/manifest.json",
    fixtureManifestSha256: "5ac1437f9786be90ce93937708bc33f52ce75b0c2728d8f25c4d032c1d93a416",
    sourceUrl: "https://github.com/monarch-initiative/mondo/releases/download/v2026-10-06/mondo.obo",
    sourceSha256: "2631e8e165d41def1a46749adb1ce0a336c8aba7f6bc0978729592cee8fed60b",
    snapshot: "a165dc2fc61761f5e5413b6395dd4afb14c89d78783af213a9b8f1d0a3f2a8c7",
    appAudits: {
      path: "scripts/automation/fixtures/mondo-v2026-10-06/app_audits.csv",
      rows: 819,
      sha256: "c19ee92c68b985dec8e3dc91eaf29abecb78745a212d6c1080aaed51547731e6",
    },
    appCandidates: {
      path: "scripts/automation/fixtures/mondo-v2026-10-06/app_candidates.csv",
      rows: 565,
      sha256: "60abb80c7db9ddad6f1d220b433f47d9dbfe31c05e106fdfefa67d80baadc27e",
    },
  },
  icd10cm: {
    fixtureManifestPath: "scripts/automation/fixtures/icd10cm-fy2027/manifest.json",
    fixtureManifestSha256: "a2c94373c6e6fdef0aebdb930442a0820cf458ff8de1d9fd46b50ff65a235fff",
    gzipPath: "scripts/automation/fixtures/icd10cm-fy2027/icd10cm-order-2027.txt.gz",
    gzipSha256: "5ccfc462cd90465c4f295c7dab77ae9fbde03ec8f0d3a05d645b34aeb57c1421",
    uncompressedSha256: "38981fb2c1226e2b92393cef7d921d2293494dd184b5ad039dde08e4b364265f",
    totalRows: 98403,
    headerRows: 23524,
    billableRows: 74879,
    release: "FY2027-2026-10-01",
    fiscalYear: 2027,
    effectiveDate: "2026-10-01",
    effectiveThrough: "2027-09-30",
    sourceUrl: "https://ftp.cdc.gov/pub/health_statistics/nchs/publications/ICD10CM/2027/icd10cm-code-descriptions-2027.zip",
    sourceZipName: "icd10cm-code-descriptions-2027.zip",
    sourceZipBytes: 2192779,
    sourceZipSha256: "93e3ad6004badf470c55bfe679b748ae88fd9b2b421851e409eec382c7713b9a",
    orderMemberInZip: "icd10cm-code-descriptions-2027/icd10cm-order-2027.txt",
  },
});

/** Pinned reconciliation figures. Asserted on every run, never merely reported. */
export const EXPECTED = Object.freeze({
  totalIdentities: 819,
  quarantinedPointers: 3,
  activeCatalogIdentities: 816,
  mondoUnique: 444,
  mondoAmbiguous: 51,
  mondoNoExact: 324,
  mondoCandidateLinks: 565,
  mondoDistinctConceptIds: 561,
  icd10cmUnique: 207,
  icd10cmAmbiguous: 83,
  icd10cmNoExact: 529,
  icd10cmCandidateLinks: 379,
  icd10cmDistinctCodes: 379,
  icd10cmHeaderCandidateLinks: 156,
  icd10cmBillableCandidateLinks: 223,
  snomedCtUsCandidateLinks: 0,
  grantedApprovals: 0,
  runtimeEligibleRecords: 0,
  pinnedTerminologyAuthorities: 2,
  pendingTerminologyAuthorities: 1,
});

export const MONDO_AUDIT_STATUSES = Object.freeze([
  "AMBIGUOUS_LEXICAL_CANDIDATES",
  "NO_EXACT_ONTOLOGY_MATCH",
  "UNIQUE_LEXICAL_CANDIDATE_REVIEW",
]);
export const ICD10CM_AUDIT_STATUSES = Object.freeze([
  "AMBIGUOUS_LEXICAL_CANDIDATES",
  "NO_EXACT_ICD10CM_MATCH",
  "UNIQUE_LEXICAL_CANDIDATE_REVIEW",
]);
export const MONDO_MATCH_RULES = Object.freeze([
  "ALIAS_EXACT_SYNONYM",
  "ALIAS_LABEL",
  "EXACT_SYNONYM",
  "LABEL",
]);
/** The four conservative lexical-match rules, highest priority first. */
export const ICD10CM_MATCH_RULES = Object.freeze([
  "EXACT_PREFERRED_NAME",
  "EXACT_PREFERRED_NAME_UNSPECIFIED",
  "EXACT_ALIAS",
  "EXACT_ALIAS_UNSPECIFIED",
]);
export const MONDO_CURIE_PATTERN = /^MONDO:\d{7}$/;
/**
 * ICD-10-CM canonical (dotted) code format for the official FY 2027 table:
 *   - first character A-Z (includes the 5 U-chapter rows: U07, U07.0, U07.1,
 *     U09, U09.9 — provisional codes introduced for COVID-19 and sequelae);
 *   - second character `[0-9A]` (includes the 28 FY 2027 `QA0*` rows whose
 *     second character is the letter A);
 *   - third character `[0-9AB]` (the `O9A` obstetric sub-chapter and existing
 *     codes use A/B in the third position);
 *   - optional `.[0-9A-TV-Z]{1,4}` subcategory, capped at four characters and
 *     never a letter outside the observed set.
 * The regex is a validation gate, never a generator: nothing in this repository
 * may mint a clinical code. Verified to accept all 98,403 official FY 2027 rows
 * (dotted) and to reject "INVALID", "123", "E11.99999", "QA.1" and "E11.U".
 */
export const ICD10CM_CODE_PATTERN = /^[A-Z][0-9A][0-9AB](?:\.[0-9A-TV-Z]{1,4})?$/;
export const SNOMED_SCTID_PATTERN = /^[1-9][0-9]{5,17}$/;
export const PHI_PATTERNS = Object.freeze([
  { name: "FHIR_PATIENT_REFERENCE", pattern: /Patient\// },
  { name: "SSN_SHAPED_VALUE", pattern: /\b\d{3}-\d{2}-\d{4}\b/ },
  { name: "EMAIL_ADDRESS", pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/ },
]);

const QUARANTINED_HOLD_REASON = "QUARANTINED_POINTER_IDENTITY";

/* ─── Deterministic primitives ───────────────────────────────────────────── */

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
/** The one serialization rule. `--check` and the TS validator both assert it. */
const canonicalText = (value) => `${JSON.stringify(value, null, 2)}\n`;
/** Byte-wise (C locale) ordering, never locale-aware. */
const compareByte = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sortedUnique = (values) => [...new Set(values)].sort(compareByte);

/**
 * RFC 4180 record decoder written independently of the fixture producer, so a
 * quoting or column-count surprise in a pinned CSV fails here rather than being
 * silently absorbed. Trailing empty lines are dropped; a ragged row is an error.
 */
function decodeCsv(text, expectedHeader, label) {
  const lines = text.split(/\r\n|\n|\r/);
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  if (lines.length < 2) throw new Error(`FAIL CLOSED: ${label} has no data rows.`);
  if (lines[0] !== expectedHeader) {
    throw new Error(`FAIL CLOSED: ${label} header is not "${expectedHeader}".`);
  }
  const columnCount = expectedHeader.split(",").length;
  const rows = [];
  for (let index = 1; index < lines.length; index += 1) {
    const line = lines[index];
    const cells = [];
    let cell = "";
    let quoted = false;
    for (let position = 0; position < line.length; position += 1) {
      const char = line[position];
      if (quoted) {
        if (char === '"') {
          if (line[position + 1] === '"') { cell += '"'; position += 1; } else { quoted = false; }
        } else { cell += char; }
      } else if (char === '"') { quoted = true; }
      else if (char === ",") { cells.push(cell); cell = ""; }
      else { cell += char; }
    }
    if (quoted) throw new Error(`FAIL CLOSED: ${label} line ${index + 1} has an unterminated quote.`);
    cells.push(cell);
    if (cells.length !== columnCount) {
      throw new Error(`FAIL CLOSED: ${label} line ${index + 1} has ${cells.length} columns, expected ${columnCount}.`);
    }
    rows.push(cells);
  }
  return rows;
}

/** Reads the committed inputs. Split out so a test can inject tampered bytes. */
export function defaultInputs() {
  return {
    masterConditionQueueJson: readFileSync(QUEUE_JSON_PATH, "utf8"),
    masterConditionQueueCsv: readFileSync(QUEUE_CSV_PATH, "utf8"),
    mondoFixtureManifestJson: readFileSync(join(MONDO_FIXTURE_DIR, "manifest.json"), "utf8"),
    appAuditsCsv: readFileSync(join(MONDO_FIXTURE_DIR, "app_audits.csv"), "utf8"),
    appCandidatesCsv: readFileSync(join(MONDO_FIXTURE_DIR, "app_candidates.csv"), "utf8"),
    icd10cmFixtureManifestJson: readFileSync(join(ICD10CM_FIXTURE_DIR, "manifest.json"), "utf8"),
    icd10cmOrderGzip: readFileSync(join(ICD10CM_FIXTURE_DIR, "icd10cm-order-2027.txt.gz")),
  };
}

/**
 * Independently re-derives every pinned digest. The fixture manifest's own claims
 * are checked against the bytes they describe, and the queue's own `csvSha256`
 * claim is re-derived from the committed CSV — a self-asserted digest is a claim,
 * not evidence.
 */
function verifyPinnedInputs(inputs) {
  const pins = PINNED_INPUTS;
  const digest = (label, text, expected) => {
    const actual = sha256(text);
    if (actual !== expected) {
      throw new Error(`FAIL CLOSED: ${label} SHA-256 is ${actual}, not the pinned ${expected}.`);
    }
    return actual;
  };

  digest(pins.masterConditionQueue.jsonPath, inputs.masterConditionQueueJson, pins.masterConditionQueue.jsonSha256);
  digest(pins.masterConditionQueue.csvPath, inputs.masterConditionQueueCsv, pins.masterConditionQueue.csvSha256);
  digest(pins.mondo.fixtureManifestPath, inputs.mondoFixtureManifestJson, pins.mondo.fixtureManifestSha256);
  const auditsDigest = digest(pins.mondo.appAudits.path, inputs.appAuditsCsv, pins.mondo.appAudits.sha256);
  const candidatesDigest = digest(pins.mondo.appCandidates.path, inputs.appCandidatesCsv, pins.mondo.appCandidates.sha256);

  const fixtureManifest = JSON.parse(inputs.mondoFixtureManifestJson);
  if (fixtureManifest.version !== pins.mondo.version) {
    throw new Error(`FAIL CLOSED: fixture manifest reports version ${fixtureManifest.version}, not ${pins.mondo.version}.`);
  }
  if (fixtureManifest.source_sha256 !== pins.mondo.sourceSha256) {
    throw new Error(`FAIL CLOSED: fixture manifest source_sha256 is ${fixtureManifest.source_sha256}, not the pinned MONDO release digest.`);
  }
  if (fixtureManifest.snapshot !== pins.mondo.snapshot) {
    throw new Error(`FAIL CLOSED: fixture manifest snapshot is ${fixtureManifest.snapshot}, not the pinned MONDO snapshot digest.`);
  }
  if (fixtureManifest.clinicalApproval !== "NOT_GRANTED") {
    throw new Error(`FAIL CLOSED: the MONDO fixture manifest claims clinicalApproval ${fixtureManifest.clinicalApproval}.`);
  }
  for (const [table, pinned] of [["app_audits", pins.mondo.appAudits], ["app_candidates", pins.mondo.appCandidates]]) {
    const claim = fixtureManifest.tables?.[table];
    if (!claim) throw new Error(`FAIL CLOSED: fixture manifest has no "${table}" table block.`);
    if (claim.rows !== pinned.rows) {
      throw new Error(`FAIL CLOSED: fixture manifest claims ${claim.rows} ${table} rows, expected ${pinned.rows}.`);
    }
    if (claim.sha256 !== pinned.sha256) {
      throw new Error(`FAIL CLOSED: fixture manifest ${table} sha256 is ${claim.sha256}, not the pinned digest.`);
    }
  }

  digest(pins.icd10cm.fixtureManifestPath, inputs.icd10cmFixtureManifestJson, pins.icd10cm.fixtureManifestSha256);
  digest(pins.icd10cm.gzipPath, inputs.icd10cmOrderGzip, pins.icd10cm.gzipSha256);
  const icd10cmManifest = JSON.parse(inputs.icd10cmFixtureManifestJson);
  if (icd10cmManifest.terminology !== "ICD10CM") {
    throw new Error(`FAIL CLOSED: the ICD-10-CM fixture manifest is for "${icd10cmManifest.terminology}", not ICD10CM.`);
  }
  if (icd10cmManifest.release !== pins.icd10cm.release) {
    throw new Error(`FAIL CLOSED: the ICD-10-CM fixture manifest reports release ${icd10cmManifest.release}, not ${pins.icd10cm.release}.`);
  }
  if (icd10cmManifest.effectiveDate !== pins.icd10cm.effectiveDate || icd10cmManifest.effectiveThrough !== pins.icd10cm.effectiveThrough) {
    throw new Error(`FAIL CLOSED: the ICD-10-CM fixture manifest effective window ${icd10cmManifest.effectiveDate}..${icd10cmManifest.effectiveThrough} does not match the pinned window.`);
  }
  if (icd10cmManifest.gzipSha256 !== pins.icd10cm.gzipSha256 || icd10cmManifest.uncompressedSha256 !== pins.icd10cm.uncompressedSha256) {
    throw new Error("FAIL CLOSED: the ICD-10-CM fixture manifest digests do not match the pinned gzip/uncompressed digests.");
  }
  if (icd10cmManifest.sourceZipSha256 !== pins.icd10cm.sourceZipSha256) {
    throw new Error("FAIL CLOSED: the ICD-10-CM fixture manifest sourceZipSha256 does not match the pinned upstream zip digest.");
  }
  if (icd10cmManifest.license !== "US_PUBLIC_DOMAIN" || icd10cmManifest.redistributionPolicy !== "PERMITTED_PUBLIC_DOMAIN") {
    throw new Error("FAIL CLOSED: the ICD-10-CM fixture manifest does not record U.S. public-domain licensing.");
  }
  const icdCounts = icd10cmManifest.counts ?? {};
  if (icdCounts.totalRows !== pins.icd10cm.totalRows
    || icdCounts.headerRows !== pins.icd10cm.headerRows
    || icdCounts.billableRows !== pins.icd10cm.billableRows) {
    throw new Error(`FAIL CLOSED: the ICD-10-CM fixture manifest counts (${icdCounts.totalRows}/${icdCounts.headerRows}/${icdCounts.billableRows}) do not match the pinned rows.`);
  }
  if (icd10cmManifest.terminologyApproval !== "NOT_GRANTED" || icd10cmManifest.clinicalApproval !== "NOT_GRANTED") {
    throw new Error("FAIL CLOSED: the ICD-10-CM fixture manifest claims an approval it does not hold.");
  }
  const icd10cmText = gunzipSync(inputs.icd10cmOrderGzip).toString("utf8");
  if (sha256(icd10cmText) !== pins.icd10cm.uncompressedSha256) {
    throw new Error(`FAIL CLOSED: decompressed ICD-10-CM SHA-256 ${sha256(icd10cmText)} does not match the pinned ${pins.icd10cm.uncompressedSha256}.`);
  }

  const queue = JSON.parse(inputs.masterConditionQueueJson);
  if (queue.artifact !== "master-condition-queue") {
    throw new Error(`FAIL CLOSED: input artifact is "${queue.artifact}", not "master-condition-queue".`);
  }
  if (queue.rowCount !== pins.masterConditionQueue.rowCount) {
    throw new Error(`FAIL CLOSED: queue rowCount is ${queue.rowCount}, expected ${pins.masterConditionQueue.rowCount}.`);
  }
  if (!Array.isArray(queue.rows) || queue.rows.length !== pins.masterConditionQueue.rowCount) {
    throw new Error(`FAIL CLOSED: queue carries ${queue.rows?.length ?? "no"} rows, expected ${pins.masterConditionQueue.rowCount}.`);
  }
  if (queue.clinicalApproval !== "NOT_GRANTED" || queue.automatedMedicalApprovals !== 0) {
    throw new Error("FAIL CLOSED: the Step 3 queue does not report clinicalApproval NOT_GRANTED with zero automated medical approvals.");
  }
  if (queue.digests?.csvSha256 !== sha256(inputs.masterConditionQueueCsv)) {
    throw new Error("FAIL CLOSED: the queue's own csvSha256 claim does not match the committed master-condition-queue.csv.");
  }
  if (queue.digests?.inputDigests?.appAudits !== pins.mondo.appAudits.sha256
    || queue.digests?.inputDigests?.appCandidates !== pins.mondo.appCandidates.sha256) {
    throw new Error("FAIL CLOSED: the queue and this builder do not agree on which MONDO fixture digests they are keyed to.");
  }

  return {
    queue,
    fixtureManifest,
    auditsDigest,
    candidatesDigest,
    auditRows: decodeCsv(inputs.appAuditsCsv, "condition_id,audit_status,candidate_count", "app_audits.csv"),
    candidateRows: decodeCsv(inputs.appCandidatesCsv, "condition_id,concept_id,rule,matched_term", "app_candidates.csv"),
    icd10cmManifest,
    icd10cmText,
  };
}

/* ─── Parsed-input cross-checks ──────────────────────────────────────────── */

/**
 * Parses the two pinned CSVs and reconciles them to each other before any record
 * is emitted: every candidate must belong to an audited identity, every audited
 * identity's candidate_count must equal the links actually present, and the audit
 * status must agree with that count. A CURIE that is not seven digits, a rule the
 * audit subset never used, or a duplicated link all stop the build.
 */
function parseAuditAndCandidates(verified) {
  const audits = new Map();
  for (const [conditionId, status, countText] of verified.auditRows) {
    if (conditionId.length === 0) throw new Error("FAIL CLOSED: app_audits.csv carries an empty condition_id.");
    if (!MONDO_AUDIT_STATUSES.includes(status)) {
      throw new Error(`FAIL CLOSED: app_audits.csv status "${status}" for ${conditionId} is not a known MONDO audit status.`);
    }
    if (!/^\d+$/.test(countText)) {
      throw new Error(`FAIL CLOSED: app_audits.csv candidate_count "${countText}" for ${conditionId} is not a non-negative integer.`);
    }
    if (audits.has(conditionId)) throw new Error(`FAIL CLOSED: app_audits.csv audits ${conditionId} more than once.`);
    audits.set(conditionId, { status, count: Number(countText) });
  }

  const candidates = new Map();
  const seenLinks = new Set();
  for (const [conditionId, conceptId, rule, matchedTerm] of verified.candidateRows) {
    if (!MONDO_CURIE_PATTERN.test(conceptId)) {
      throw new Error(`FAIL CLOSED: "${conceptId}" is not a MONDO CURIE (MONDO: plus seven digits).`);
    }
    if (!MONDO_MATCH_RULES.includes(rule)) {
      throw new Error(`FAIL CLOSED: match rule "${rule}" on ${conditionId} -> ${conceptId} is not one the pinned audit subset records.`);
    }
    if (matchedTerm.trim().length === 0) {
      throw new Error(`FAIL CLOSED: candidate ${conditionId} -> ${conceptId} has an empty matched term.`);
    }
    if (ICD10CM_CODE_PATTERN.test(conceptId) || SNOMED_SCTID_PATTERN.test(conceptId)) {
      throw new Error(`FAIL CLOSED: "${conceptId}" is shaped like an ICD-10-CM or SNOMED CT code, not a MONDO CURIE.`);
    }
    if (!audits.has(conditionId)) {
      throw new Error(`FAIL CLOSED: app_candidates.csv links ${conditionId}, which app_audits.csv does not audit.`);
    }
    const linkKey = `${conditionId}::${conceptId}`;
    if (seenLinks.has(linkKey)) throw new Error(`FAIL CLOSED: duplicate MONDO candidate link ${conditionId} -> ${conceptId}.`);
    seenLinks.add(linkKey);
    if (!candidates.has(conditionId)) candidates.set(conditionId, []);
    candidates.get(conditionId).push({ conceptId, rule, matchedTerm });
  }

  for (const [conditionId, { status, count }] of [...audits].sort((a, b) => compareByte(a[0], b[0]))) {
    const links = candidates.get(conditionId) ?? [];
    if (links.length !== count) {
      throw new Error(`FAIL CLOSED: ${conditionId} is audited as ${status} with ${count} candidate(s), but the pinned candidates CSV carries ${links.length}.`);
    }
    if (status === "NO_EXACT_ONTOLOGY_MATCH" && count !== 0) {
      throw new Error(`FAIL CLOSED: ${conditionId} reports NO_EXACT_ONTOLOGY_MATCH with ${count} candidate(s).`);
    }
    if (status === "UNIQUE_LEXICAL_CANDIDATE_REVIEW" && count !== 1) {
      throw new Error(`FAIL CLOSED: ${conditionId} reports UNIQUE_LEXICAL_CANDIDATE_REVIEW with ${count} candidate(s).`);
    }
    if (status === "AMBIGUOUS_LEXICAL_CANDIDATES" && count < 2) {
      throw new Error(`FAIL CLOSED: ${conditionId} reports AMBIGUOUS_LEXICAL_CANDIDATES with ${count} candidate(s).`);
    }
  }
  return { audits, candidates };
}

/* ─── ICD-10-CM FY 2027 offline table and conservative lexical matching ─── */

/**
 * Deterministic lexical normalizer used on both sides of every match. This is the
 * ONLY transformation applied: NFKD Unicode decomposition, strip combining
 * diacritics, lowercase, normalize typographic apostrophes and dashes, collapse
 * every run of non-alphanumeric characters to a single ASCII space, trim. No
 * stemming, no stopword dropping, no medical synonym tables, no substring
 * matching and no embeddings. Two strings match only when their normalized forms
 * are byte-identical.
 */
export function normalizeLexical(text) {
  return String(text)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc\u201a]/g, "'")
    .replace(/[\u2013\u2014\u2212\u2015]/g, "-")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Parses the pinned FY 2027 order table into deterministic records and indexes.
 * Every row is validated against the fixed-width layout and the code format, and
 * a malformed line or a duplicate code stops the build before anything is emitted.
 */
function parseIcd10cmTable(verified) {
  const pins = PINNED_INPUTS.icd10cm;
  const lines = verified.icd10cmText.split(/\r\n|\n|\r/);
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  if (lines.length !== pins.totalRows) {
    throw new Error(`FAIL CLOSED: ICD-10-CM order file carries ${lines.length} lines, not the pinned ${pins.totalRows}.`);
  }

  const entries = [];
  const byCode = new Map();
  let headerRows = 0;
  let billableRows = 0;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.length < 78) {
      throw new Error(`FAIL CLOSED: ICD-10-CM line ${index + 1} is ${line.length} chars, shorter than the fixed-width layout.`);
    }
    const orderNumber = line.slice(0, 5);
    const rawCode = line.slice(6, 13).trim();
    const flag = line[14];
    const longDescription = line.slice(77).trim();
    if (!/^\d{5}$/.test(orderNumber)) {
      throw new Error(`FAIL CLOSED: ICD-10-CM line ${index + 1} has malformed order number "${orderNumber}".`);
    }
    if (rawCode.length === 0) throw new Error(`FAIL CLOSED: ICD-10-CM line ${index + 1} has an empty code field.`);
    if (flag !== "0" && flag !== "1") throw new Error(`FAIL CLOSED: ICD-10-CM line ${index + 1} has flag "${flag}".`);
    if (longDescription.length === 0) {
      throw new Error(`FAIL CLOSED: ICD-10-CM line ${index + 1} has an empty long description.`);
    }
    const code = rawCode.length <= 3 ? rawCode : `${rawCode.slice(0, 3)}.${rawCode.slice(3)}`;
    if (!ICD10CM_CODE_PATTERN.test(code)) {
      throw new Error(`FAIL CLOSED: ICD-10-CM code "${code}" does not match the pinned FY 2027 code format.`);
    }
    if (byCode.has(code)) throw new Error(`FAIL CLOSED: ICD-10-CM code "${code}" appears more than once in the order file.`);
    const entry = {
      orderNumber,
      rawOrderCode: rawCode,
      code,
      isHeader: flag === "0",
      billable: flag === "1",
      longDescription,
      normalizedDescription: normalizeLexical(longDescription),
    };
    byCode.set(code, entry);
    entries.push(entry);
    if (entry.isHeader) headerRows += 1;
    else billableRows += 1;
  }
  if (headerRows !== pins.headerRows || billableRows !== pins.billableRows) {
    throw new Error(`FAIL CLOSED: ICD-10-CM order file has ${headerRows} header / ${billableRows} billable rows, not the pinned ${pins.headerRows} / ${pins.billableRows}.`);
  }

  const exactIndex = new Map();
  const unspecifiedBaseIndex = new Map();
  for (const entry of entries) {
    if (!exactIndex.has(entry.normalizedDescription)) exactIndex.set(entry.normalizedDescription, []);
    exactIndex.get(entry.normalizedDescription).push(entry);
    const base = normalizeLexical(entry.longDescription.replace(/,\s*unspecified$/i, ""));
    if (base !== entry.normalizedDescription) {
      if (!unspecifiedBaseIndex.has(base)) unspecifiedBaseIndex.set(base, []);
      unspecifiedBaseIndex.get(base).push(entry);
    }
  }
  return { entries, byCode, exactIndex, unspecifiedBaseIndex };
}

/**
 * Four conservative exact rules against the pinned index, deduplicated by
 * canonical dotted code keeping the highest-priority rule (1 -> 4), sorted
 * byte-wise by code. Aliases whose normalized form is shorter than four
 * characters are skipped. Every emitted candidate is one of the official entries
 * the index holds, so a guessed code cannot exist here.
 */
function matchIcd10cmCandidates(queueRow, index, isQuarantinedPointer) {
  const byCode = new Map();
  const push = (rule, matchedTerm, hits) => {
    for (const entry of hits) {
      if (!byCode.has(entry.code)) byCode.set(entry.code, { entry, rule, matchedTerm });
    }
  };
  const preferred = normalizeLexical(queueRow.preferred_name);
  push("EXACT_PREFERRED_NAME", queueRow.preferred_name, index.exactIndex.get(preferred) ?? []);
  push("EXACT_PREFERRED_NAME_UNSPECIFIED", queueRow.preferred_name, index.unspecifiedBaseIndex.get(preferred) ?? []);
  for (const alias of queueRow.aliases ?? []) {
    const normalized = normalizeLexical(alias);
    if (normalized.length < 4) continue;
    push("EXACT_ALIAS", alias, index.exactIndex.get(normalized) ?? []);
    push("EXACT_ALIAS_UNSPECIFIED", alias, index.unspecifiedBaseIndex.get(normalized) ?? []);
  }
  const candidates = [...byCode.values()].sort((a, b) => compareByte(a.entry.code, b.entry.code));
  const mappingPrecision = isQuarantinedPointer
    ? "QUARANTINED_POINTER"
    : candidates.length === 1
      ? "LEXICAL_CANDIDATE_UNREVIEWED"
      : "AMBIGUOUS_CANDIDATE_UNREVIEWED";
  return candidates.map((candidate) => ({
    code: candidate.entry.code,
    rawOrderCode: candidate.entry.rawOrderCode,
    orderNumber: candidate.entry.orderNumber,
    longDescription: candidate.entry.longDescription,
    isHeader: candidate.entry.isHeader,
    billable: candidate.entry.billable,
    rule: candidate.rule,
    matchedTerm: candidate.matchedTerm,
    mappingPrecision,
  }));
}



const compareCandidate = (a, b) =>
  compareByte(a.conceptId, b.conceptId)
  || compareByte(a.rule, b.rule)
  || compareByte(a.matchedTerm, b.matchedTerm);

/**
 * One record per catalog identity, in `scf_id` byte order. MONDO candidates come
 * only from the digest-pinned audit subset; the ICD-10-CM and SNOMED CT US blocks
 * are structurally empty and marked PENDING, because this builder holds no pinned
 * source for either and emits no code it cannot trace to one.
 */
function buildRecords(verified, parsed) {
  const { queue } = verified;
  const icd10cmTable = parsed.icd10cm;
  const rows = queue.rows;
  const ids = rows.map((row) => row.scf_id);
  if (new Set(ids).size !== ids.length) throw new Error("FAIL CLOSED: the queue carries a duplicate scf_id.");
  if (JSON.stringify(ids) !== JSON.stringify([...ids].sort(compareByte))) {
    throw new Error("FAIL CLOSED: the queue rows are not sorted by scf_id in byte order.");
  }
  const identitySet = new Set(ids);
  const auditIds = [...parsed.audits.keys()].sort(compareByte);
  if (JSON.stringify(auditIds) !== JSON.stringify(ids)) {
    throw new Error("FAIL CLOSED: the queue identities and the pinned MONDO audit identities are not the same set.");
  }

  const records = [];
  for (const row of rows) {
    const audit = parsed.audits.get(row.scf_id);
    if (row.ontology_audit_status !== audit.status) {
      throw new Error(`FAIL CLOSED: ${row.scf_id} reports ${row.ontology_audit_status} in the queue but ${audit.status} in the pinned MONDO audit.`);
    }
    if (row.ontology_candidate_count !== audit.count) {
      throw new Error(`FAIL CLOSED: ${row.scf_id} reports ${row.ontology_candidate_count} candidate(s) in the queue but ${audit.count} in the pinned MONDO audit.`);
    }
    const links = (parsed.candidates.get(row.scf_id) ?? []).slice().sort(compareCandidate);
    const queueCandidateIds = sortedUnique(row.ontology_candidate_ids ?? []);
    if (JSON.stringify(queueCandidateIds) !== JSON.stringify(sortedUnique(links.map((link) => link.conceptId)))) {
      throw new Error(`FAIL CLOSED: ${row.scf_id} names MONDO candidate ids in the queue that the pinned candidates CSV does not carry.`);
    }

    const isQuarantinedPointer = row.hold_reason === QUARANTINED_HOLD_REASON;
    const pointerTarget = typeof row.quarantine_pointer_for === "string" ? row.quarantine_pointer_for.trim() : "";
    if (isQuarantinedPointer) {
      if (pointerTarget.length === 0) throw new Error(`FAIL CLOSED: quarantined pointer ${row.scf_id} names no canonical identity.`);
      if (pointerTarget === row.scf_id) throw new Error(`FAIL CLOSED: quarantined pointer ${row.scf_id} points at itself.`);
      if (!identitySet.has(pointerTarget)) {
        throw new Error(`FAIL CLOSED: quarantined pointer ${row.scf_id} points at ${pointerTarget}, which is not a catalog identity.`);
      }
    } else if (pointerTarget.length > 0) {
      throw new Error(`FAIL CLOSED: ${row.scf_id} names quarantine_pointer_for without carrying the ${QUARANTINED_HOLD_REASON} hold reason.`);
    }

    /*
     * QUARANTINED_POINTER is reserved for a candidate link that belongs to a
     * quarantined pointer identity. On the pinned Step 3 queue none of the three
     * pointers carries a MONDO candidate, so this build emits no such link — the
     * reconciliation report asserts that, rather than leaving it implicit.
     */
    const mappingPrecision = isQuarantinedPointer && links.length > 0
      ? "QUARANTINED_POINTER"
      : audit.status === "AMBIGUOUS_LEXICAL_CANDIDATES"
        ? "AMBIGUOUS_CANDIDATE_UNREVIEWED"
        : "LEXICAL_CANDIDATE_UNREVIEWED";

    const icd10cmCandidates = matchIcd10cmCandidates(row, icd10cmTable, isQuarantinedPointer);
    const icd10cmAuditStatus = icd10cmCandidates.length === 0
      ? "NO_EXACT_ICD10CM_MATCH"
      : icd10cmCandidates.length === 1
        ? "UNIQUE_LEXICAL_CANDIDATE_REVIEW"
        : "AMBIGUOUS_LEXICAL_CANDIDATES";

    records.push({
      scf_id: row.scf_id,
      preferred_name: row.preferred_name,
      body_system: row.body_system,
      catalog_file: row.catalog_file,
      isQuarantinedPointer,
      quarantinePointerFor: isQuarantinedPointer ? pointerTarget : null,
      systems: {
        mondo: {
          auditStatus: audit.status,
          candidateCount: links.length,
          candidates: links.map((link) => ({
            conceptId: link.conceptId,
            rule: link.rule,
            matchedTerm: link.matchedTerm,
            mappingPrecision,
          })),
          sourceStatus: "PINNED_OFFLINE_AUDIT_SUBSET",
          reviewStatus: "TERMINOLOGY_REVIEW_REQUIRED",
          terminologyApproval: "NOT_GRANTED",
        },
        icd10cm: {
          auditStatus: icd10cmAuditStatus,
          candidateCount: icd10cmCandidates.length,
          candidates: icd10cmCandidates,
          sourceStatus: "PINNED_OFFLINE_OFFICIAL_TABLE",
          reviewStatus: "TERMINOLOGY_REVIEW_REQUIRED",
          terminologyApproval: "NOT_GRANTED",
        },
        snomedCtUs: {
          sourceStatus: "PENDING_LICENSED_SOURCE_INGESTION",
          candidateCount: 0,
          candidates: [],
          reviewStatus: "TERMINOLOGY_REVIEW_REQUIRED",
          terminologyApproval: "NOT_GRANTED",
        },
      },
      terminologyApproval: "NOT_GRANTED",
      clinicalApproval: "NOT_GRANTED",
      runtimeEligible: false,
      reviewerDecision: null,
      reviewedBy: null,
      reviewedAt: null,
      reopenOnSourceChange: true,
    });
  }
  return records;
}

/* ─── Artifacts ──────────────────────────────────────────────────────────── */

/**
 * Which terminology sources this step actually holds. One of the three is pinned;
 * the other two are stated as missing, with the licensing rule that decides how
 * they may ever be admitted. SNOMED CT US Edition is licensed UMLS-affiliate
 * content, so its RESTRICTED_NO_GIT_REDISTRIBUTION policy is recorded here as a
 * constraint on the ingestion route, not as a to-do.
 */
function buildSourceProvenance(verified, records) {
  const pins = PINNED_INPUTS.mondo;
  const icd10cmPins = PINNED_INPUTS.icd10cm;
  const icd10cmCandidateCount = records.reduce(
    (total, record) => total + record.systems.icd10cm.candidates.length,
    0,
  );
  return {
    formatVersion: FORMAT_VERSION,
    artifact: "terminology-crosswalk-source-provenance",
    plan: { ...PLAN_BLOCK },
    authorities: [
      {
        terminology: "ICD10CM",
        title: "ICD-10-CM (Clinical Modification of the WHO ICD-10)",
        authority: "CMS / CDC NCHS",
        license: "US_PUBLIC_DOMAIN",
        redistributionPolicy: "PERMITTED_PUBLIC_DOMAIN",
        sourceStatus: "PINNED_OFFLINE_OFFICIAL_TABLE",
        pinnedRelease: icd10cmPins.release,
        release: icd10cmPins.release,
        fiscalYear: icd10cmPins.fiscalYear,
        effectiveDate: icd10cmPins.effectiveDate,
        effectiveThrough: icd10cmPins.effectiveThrough,
        sourceUrl: icd10cmPins.sourceUrl,
        sourceZipName: icd10cmPins.sourceZipName,
        sourceZipBytes: icd10cmPins.sourceZipBytes,
        sourceSha256: icd10cmPins.sourceZipSha256,
        gzipSha256: icd10cmPins.gzipSha256,
        uncompressedSha256: icd10cmPins.uncompressedSha256,
        counts: {
          totalRows: icd10cmPins.totalRows,
          headerRows: icd10cmPins.headerRows,
          billableRows: icd10cmPins.billableRows,
        },
        committedFiles: [
          { path: icd10cmPins.fixtureManifestPath, sha256: icd10cmPins.fixtureManifestSha256, role: "pinned fixture manifest", rows: null },
          { path: icd10cmPins.gzipPath, sha256: icd10cmPins.gzipSha256, role: "official CDC NCHS FY 2027 ICD-10-CM order table (gzip of icd10cm-order-2027.txt)", rows: icd10cmPins.totalRows },
        ],
        candidateCount: icd10cmCandidateCount,
        note: "The official CDC NCHS FY 2027 ICD-10-CM order table (icd10cm-code-descriptions-2027.zip, effective 2026-10-01 through 2027-09-30) is committed as a gzip fixture and verified by SHA-256 on every build. ICD-10-CM candidates are emitted only by exact normalized string equality against official longDescription values; each candidate is unreviewed pending terminology review, never an approved code.",
      },
      {
        terminology: "MONDO",
        title: "MONDO Disease Ontology",
        authority: "Monarch Initiative",
        license: "CC-BY-4.0",
        redistributionPolicy: "PERMITTED_WITH_ATTRIBUTION",
        attribution: pins.attribution,
        sourceStatus: "PINNED_OFFLINE_AUDIT_SUBSET",
        pinnedRelease: pins.version,
        version: pins.version,
        sourceUrl: pins.sourceUrl,
        sourceSha256: pins.sourceSha256,
        snapshot: pins.snapshot,
        committedFiles: [
          { path: pins.fixtureManifestPath, sha256: pins.fixtureManifestSha256, role: "fixture manifest", rows: null },
          { path: pins.appAudits.path, sha256: pins.appAudits.sha256, role: "lexical audit status per catalog identity", rows: pins.appAudits.rows },
          { path: pins.appCandidates.path, sha256: pins.appCandidates.sha256, role: "lexical candidate links from catalog identity to MONDO concept", rows: pins.appCandidates.rows },
        ],
        candidateCount: verified.candidateRows.length,
        note: "Only the audit subset is held in Git: two CSVs plus the fixture manifest that pins them to the v2026-10-06 mondo.obo release digest. The full MONDO release is not committed, and a MONDO candidate is a lexical candidate pending terminology review, never an approved mapping.",
      },
      {
        terminology: "SNOMED_CT_US",
        title: "SNOMED CT US Edition",
        authority: "NLM / SNOMED International",
        license: "UMLS_SNOMED_AFFILIATE",
        redistributionPolicy: "RESTRICTED_NO_GIT_REDISTRIBUTION",
        sourceStatus: "PENDING_LICENSED_SOURCE_INGESTION",
        pinnedRelease: null,
        sourceSha256: null,
        committedFiles: [],
        candidateCount: 0,
        note: "SNOMED CT US Edition is UMLS affiliate content under a licence that does not permit redistributing the release files. No licensed SNOMED CT release file is committed to this repository and none may be committed under this policy; a future Step 4 SNOMED block must reference an authorised UMLS source through a governed ingestion route, pinned by release identifier and digest, before a single SCTID appears in a crosswalk record.",
      },
    ],
    terminologyApproval: "NOT_GRANTED",
    clinicalApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    reviewStatus: "TERMINOLOGY_REVIEW_REQUIRED",
    runtimeEligible: false,
  };
}

/**
 * The invariant ledger. Every figure this step claims about its own output is
 * recomputed from the records and asserted here; a mismatch throws, so a
 * reconciliation report that disagrees with its own registry is never written.
 */
function buildReconciliationReport(records, verified, icd10cmTable) {
  const checks = [];
  const check = (id, claim, expected, actual) => {
    const pass = JSON.stringify(expected) === JSON.stringify(actual);
    checks.push({ id, claim, expected, actual, pass });
    if (!pass) {
      throw new Error(`FAIL CLOSED: reconciliation ${id} (${claim}) expected ${JSON.stringify(expected)} but computed ${JSON.stringify(actual)}.`);
    }
  };

  const ids = records.map((record) => record.scf_id);
  const idSet = new Set(ids);
  const queueIds = new Set(verified.queue.rows.map((row) => row.scf_id));
  const quarantine = records.filter((record) => record.isQuarantinedPointer);
  const statusCounts = {
    AMBIGUOUS_LEXICAL_CANDIDATES: 0,
    NO_EXACT_ONTOLOGY_MATCH: 0,
    UNIQUE_LEXICAL_CANDIDATE_REVIEW: 0,
  };
  const icd10cmAuditStatus = {
    AMBIGUOUS_LEXICAL_CANDIDATES: 0,
    NO_EXACT_ICD10CM_MATCH: 0,
    UNIQUE_LEXICAL_CANDIDATE_REVIEW: 0,
  };
  let mondoLinks = 0;
  let snomedLinks = 0;
  let grantedApprovals = 0;
  let recordedReviewerDecisions = 0;
  let runtimeEligible = 0;
  let quarantinedPointersWithCandidates = 0;
  let icd10cmLinks = 0;
  let icd10cmHeaderLinks = 0;
  let icd10cmBillableLinks = 0;
  let icd10cmFlagViolations = 0;
  let icd10cmUnresolved = 0;
  const mondoConceptIds = new Set();
  const icd10cmCodes = new Set();
  for (const record of records) {
    statusCounts[record.systems.mondo.auditStatus] += 1;
    mondoLinks += record.systems.mondo.candidates.length;
    for (const candidate of record.systems.mondo.candidates) mondoConceptIds.add(candidate.conceptId);
    icd10cmAuditStatus[record.systems.icd10cm.auditStatus] += 1;
    icd10cmLinks += record.systems.icd10cm.candidates.length;
    for (const candidate of record.systems.icd10cm.candidates) {
      icd10cmCodes.add(candidate.code);
      if (candidate.isHeader) icd10cmHeaderLinks += 1;
      if (candidate.billable) icd10cmBillableLinks += 1;
      if (candidate.isHeader === candidate.billable) icd10cmFlagViolations += 1;
      if (!icd10cmTable.byCode.has(candidate.code)) icd10cmUnresolved += 1;
    }
    snomedLinks += record.systems.snomedCtUs.candidates.length;
    if (record.terminologyApproval !== "NOT_GRANTED" || record.clinicalApproval !== "NOT_GRANTED") grantedApprovals += 1;
    if (record.reviewerDecision !== null) recordedReviewerDecisions += 1;
    if (record.runtimeEligible !== false) runtimeEligible += 1;
    if (record.isQuarantinedPointer && record.systems.mondo.candidates.length > 0) quarantinedPointersWithCandidates += 1;
  }

  check("A1", "one crosswalk record per catalog identity", EXPECTED.totalIdentities, records.length);
  check("A2", "scf_id values are unique", EXPECTED.totalIdentities, new Set(ids).size);
  check("A3", "records are sorted by scf_id in byte order", true,
    JSON.stringify(ids) === JSON.stringify([...ids].sort(compareByte)));
  check("A4", "record identities equal the Step 3 queue identities exactly",
    { missing: [], extra: [] },
    {
      missing: sortedUnique([...queueIds].filter((id) => !idSet.has(id))),
      extra: sortedUnique(ids.filter((id) => !queueIds.has(id))),
    });
  check("A5", "quarantined pointer identities are carried, not dropped", EXPECTED.quarantinedPointers, quarantine.length);
  check("A6", "active catalog identities are the total minus the quarantined pointers",
    EXPECTED.activeCatalogIdentities, records.length - quarantine.length);
  check("A7", "every quarantined pointer names a different existing identity", 0,
    quarantine.filter((record) => !record.quarantinePointerFor
      || record.quarantinePointerFor === record.scf_id
      || !idSet.has(record.quarantinePointerFor)).length);
  check("A8", "no quarantined pointer carries a MONDO candidate link", 0, quarantinedPointersWithCandidates);
  check("A9", "MONDO audit cohorts are 444 unique / 51 ambiguous / 324 no-exact",
    { AMBIGUOUS_LEXICAL_CANDIDATES: EXPECTED.mondoAmbiguous, NO_EXACT_ONTOLOGY_MATCH: EXPECTED.mondoNoExact, UNIQUE_LEXICAL_CANDIDATE_REVIEW: EXPECTED.mondoUnique },
    statusCounts);
  check("A10", "the three MONDO cohorts partition the whole registry", EXPECTED.totalIdentities,
    statusCounts.AMBIGUOUS_LEXICAL_CANDIDATES + statusCounts.NO_EXACT_ONTOLOGY_MATCH + statusCounts.UNIQUE_LEXICAL_CANDIDATE_REVIEW);
  check("A11", "MONDO candidate links equal the pinned app_candidates.csv figure", EXPECTED.mondoCandidateLinks, mondoLinks);
  check("A12", "MONDO candidate links equal the row count of the digest-pinned candidates CSV",
    verified.candidateRows.length, mondoLinks);
  check("A13", "MONDO candidate links equal the queue's own candidate_count sum",
    verified.queue.rows.reduce((total, row) => total + row.ontology_candidate_count, 0), mondoLinks);
  check("A14", "distinct MONDO concepts behind the candidate links", EXPECTED.mondoDistinctConceptIds, mondoConceptIds.size);
  check("A15", "every MONDO candidate id matches the MONDO CURIE format", 0,
    [...mondoConceptIds].filter((id) => !MONDO_CURIE_PATTERN.test(id)).length);
  check("A16", "ICD-10-CM cohorts partition the whole registry", EXPECTED.totalIdentities,
    icd10cmAuditStatus.AMBIGUOUS_LEXICAL_CANDIDATES + icd10cmAuditStatus.NO_EXACT_ICD10CM_MATCH + icd10cmAuditStatus.UNIQUE_LEXICAL_CANDIDATE_REVIEW);
  check("A17", "ICD-10-CM cohort counts are 207 unique / 83 ambiguous / 529 no-exact",
    { AMBIGUOUS_LEXICAL_CANDIDATES: EXPECTED.icd10cmAmbiguous, NO_EXACT_ICD10CM_MATCH: EXPECTED.icd10cmNoExact, UNIQUE_LEXICAL_CANDIDATE_REVIEW: EXPECTED.icd10cmUnique },
    icd10cmAuditStatus);
  check("A18", "ICD-10-CM candidate links match the pinned FY 2027 lexical matching figure",
    EXPECTED.icd10cmCandidateLinks, icd10cmLinks);
  check("A19", "ICD-10-CM candidate links equal the sum of per-record candidate counts",
    records.reduce((total, record) => total + record.systems.icd10cm.candidates.length, 0), icd10cmLinks);
  check("A20", "distinct ICD-10-CM codes behind the candidate links",
    EXPECTED.icd10cmDistinctCodes, icd10cmCodes.size);
  check("A21", "ICD-10-CM header candidate links", EXPECTED.icd10cmHeaderCandidateLinks, icd10cmHeaderLinks);
  check("A22", "ICD-10-CM billable candidate links", EXPECTED.icd10cmBillableCandidateLinks, icd10cmBillableLinks);
  check("A23", "every emitted ICD-10-CM code exists in the pinned FY 2027 order table", 0, icd10cmUnresolved);
  check("A24", "every ICD-10-CM candidate keeps isHeader and billable mutually exclusive", 0, icd10cmFlagViolations);
  check("A25", "zero SNOMED CT US candidates while the licensed ingestion is pending",
    EXPECTED.snomedCtUsCandidateLinks, snomedLinks);
  check("A26", "zero granted terminology or clinical approvals", EXPECTED.grantedApprovals, grantedApprovals);
  check("A27", "zero reviewer decisions recorded without a governed reviewer", 0, recordedReviewerDecisions);
  check("A28", "zero runtime-eligible records", EXPECTED.runtimeEligibleRecords, runtimeEligible);
  check("A29", "no PHI or FHIR Patient reference anywhere in the registry", 0,
    PHI_PATTERNS.reduce((total, rule) => total + (rule.pattern.test(canonicalText(records)) ? 1 : 0), 0));

  return {
    formatVersion: FORMAT_VERSION,
    artifact: "terminology-crosswalk-reconciliation-report",
    plan: { ...PLAN_BLOCK },
    counts: {
      totalIdentities: records.length,
      quarantinedPointers: quarantine.length,
      activeCatalogIdentities: records.length - quarantine.length,
      mondoAuditStatus: statusCounts,
      mondoCandidateLinks: mondoLinks,
      mondoDistinctConceptIds: mondoConceptIds.size,
      icd10cmAuditStatus,
      icd10cmCandidateLinks: icd10cmLinks,
      icd10cmDistinctCodes: icd10cmCodes.size,
      icd10cmHeaderCandidateLinks: icd10cmHeaderLinks,
      icd10cmBillableCandidateLinks: icd10cmBillableLinks,
      snomedCtUsCandidateLinks: snomedLinks,
      grantedTerminologyOrClinicalApprovals: grantedApprovals,
      recordedReviewerDecisions,
      runtimeEligibleRecords: runtimeEligible,
    },
    checks,
    terminologyApproval: "NOT_GRANTED",
    clinicalApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    reviewStatus: "TERMINOLOGY_REVIEW_REQUIRED",
    runtimeEligible: false,
  };
}

/**
 * The manifest publishes the digests of the other three artifacts plus the digests
 * of the inputs they are keyed to. It carries no timestamp: a build that embeds a
 * clock reading cannot be byte-reproduced, and `--check` would then be theatre.
 */
function buildManifest({ sourceProvenance, records, reconciliation }) {
  const artifactText = {
    "crosswalk-registry.json": canonicalText({ records }),
    "reconciliation-report.json": canonicalText(reconciliation),
    "source-provenance.json": canonicalText(sourceProvenance),
  };
  const artifacts = {};
  const outputDigests = {};
  for (const name of ARTIFACT_NAMES) {
    if (name === "manifest.json") continue;
    const text = artifactText[name];
    const sha256Hex = sha256(text);
    outputDigests[name] = sha256Hex;
    artifacts[name] = {
      sha256: sha256Hex,
      bytes: Buffer.byteLength(text, "utf8"),
      entries: name === "crosswalk-registry.json" ? records.length
        : name === "reconciliation-report.json" ? reconciliation.checks.length
          : sourceProvenance.authorities.length,
    };
  }
  return {
    formatVersion: FORMAT_VERSION,
    artifact: "terminology-crosswalk-manifest",
    plan: { ...PLAN_BLOCK },
    generator: GENERATOR,
    reproducibility: {
      networkAccess: "NONE",
      clockRead: false,
      environmentRead: false,
      thirdPartyImports: 0,
      serialization: "JSON.stringify(value, null, 2) plus one trailing newline",
      ordering: "byte-wise (C locale) by each artifact's natural key",
      note: "A clean checkout regenerates every byte listed here from the committed inputs, with no network call and no installed dependency.",
    },
    inputs: {
      masterConditionQueue: {
        path: PINNED_INPUTS.masterConditionQueue.jsonPath,
        sha256: PINNED_INPUTS.masterConditionQueue.jsonSha256,
        rowCount: PINNED_INPUTS.masterConditionQueue.rowCount,
      },
      mondoFixtureManifest: {
        path: PINNED_INPUTS.mondo.fixtureManifestPath,
        sha256: PINNED_INPUTS.mondo.fixtureManifestSha256,
      },
      mondoAppAudits: {
        path: PINNED_INPUTS.mondo.appAudits.path,
        sha256: PINNED_INPUTS.mondo.appAudits.sha256,
        rows: PINNED_INPUTS.mondo.appAudits.rows,
      },
      mondoAppCandidates: {
        path: PINNED_INPUTS.mondo.appCandidates.path,
        sha256: PINNED_INPUTS.mondo.appCandidates.sha256,
        rows: PINNED_INPUTS.mondo.appCandidates.rows,
      },
      icd10cmFixtureManifest: {
        path: PINNED_INPUTS.icd10cm.fixtureManifestPath,
        sha256: PINNED_INPUTS.icd10cm.fixtureManifestSha256,
      },
      icd10cmOrderGzip: {
        path: PINNED_INPUTS.icd10cm.gzipPath,
        sha256: PINNED_INPUTS.icd10cm.gzipSha256,
        rows: PINNED_INPUTS.icd10cm.totalRows,
      },
    },
    inputDigests: {
      masterConditionQueue: PINNED_INPUTS.masterConditionQueue.jsonSha256,
      masterConditionQueueCsv: PINNED_INPUTS.masterConditionQueue.csvSha256,
      mondoFixtureManifest: PINNED_INPUTS.mondo.fixtureManifestSha256,
      mondoAppAudits: PINNED_INPUTS.mondo.appAudits.sha256,
      mondoAppCandidates: PINNED_INPUTS.mondo.appCandidates.sha256,
      mondoSource: PINNED_INPUTS.mondo.sourceSha256,
      mondoSnapshot: PINNED_INPUTS.mondo.snapshot,
      icd10cmFixtureManifest: PINNED_INPUTS.icd10cm.fixtureManifestSha256,
      icd10cmGzip: PINNED_INPUTS.icd10cm.gzipSha256,
      icd10cmUncompressed: PINNED_INPUTS.icd10cm.uncompressedSha256,
    },
    artifacts,
    outputDigests,
    counts: {
      ...reconciliation.counts,
      terminologyAuthorities: sourceProvenance.authorities.length,
      pinnedTerminologyAuthorities: sourceProvenance.authorities.filter((entry) => entry.sourceStatus.startsWith("PINNED_")).length,
      pendingTerminologyAuthorities: sourceProvenance.authorities.filter((entry) => entry.sourceStatus.startsWith("PENDING_")).length,
      reconciliationChecks: reconciliation.checks.length,
    },
    terminologyApproval: "NOT_GRANTED",
    clinicalApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    reviewStatus: "TERMINOLOGY_REVIEW_REQUIRED",
    runtimeEligible: false,
  };
}

/* ─── Build + write / byte-check ─────────────────────────────────────────── */

/**
 * Builds everything in memory and returns the canonical text for each artifact.
 * Nothing is written here: writing is `main()`'s decision, so `--check` and the
 * test suite can build without touching the repository.
 */
export function buildCrosswalk(inputs = defaultInputs()) {
  const verified = verifyPinnedInputs(inputs);
  const parsed = parseAuditAndCandidates(verified);
  const icd10cmTable = parseIcd10cmTable(verified);
  parsed.icd10cm = icd10cmTable;
  const records = buildRecords(verified, parsed);
  const sourceProvenance = buildSourceProvenance(verified, records);
  const reconciliation = buildReconciliationReport(records, verified, icd10cmTable);
  const manifest = buildManifest({ sourceProvenance, records, reconciliation });

  const artifacts = {
    "crosswalk-registry.json": { records },
    "manifest.json": manifest,
    "reconciliation-report.json": reconciliation,
    "source-provenance.json": sourceProvenance,
  };
  const texts = new Map();
  for (const name of ARTIFACT_NAMES) texts.set(name, canonicalText(artifacts[name]));

  /* PHI guard on the emitted bytes themselves, not only on parsed fields. */
  for (const [name, text] of texts) {
    for (const rule of PHI_PATTERNS) {
      if (rule.pattern.test(text)) {
        throw new Error(`FAIL CLOSED: ${name} matches the PHI pattern ${rule.name}; no patient identifier may enter a terminology artifact.`);
      }
    }
  }

  return {
    records,
    sourceProvenance,
    reconciliation,
    manifest,
    texts,
    counts: manifest.counts,
    inputDigests: manifest.inputDigests,
    outputDigests: manifest.outputDigests,
  };
}

function parseArgs(argv) {
  const out = { outDir: DEFAULT_OUT_DIR, check: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--check") out.check = true;
    else if (arg === "--out") out.outDir = resolve(argv[++index] ?? "");
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return out;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const built = buildCrosswalk();

  if (args.check) {
    const problems = [];
    for (const name of ARTIFACT_NAMES) {
      const path = join(args.outDir, name);
      if (!existsSync(path)) {
        problems.push(`${name}: missing from ${args.outDir}`);
        continue;
      }
      const onDisk = readFileSync(path, "utf8");
      if (onDisk !== built.texts.get(name)) {
        problems.push(`${name}: on-disk SHA-256 ${sha256(onDisk)} does not match the regenerated ${sha256(built.texts.get(name))}`);
      }
    }
    if (existsSync(args.outDir)) {
      const unexpected = readdirSync(args.outDir).filter((name) => !ARTIFACT_NAMES.includes(name)).sort(compareByte);
      if (unexpected.length > 0) problems.push(`unexpected file(s) in ${args.outDir}: ${unexpected.join(", ")}`);
    }
    if (problems.length > 0) {
      console.error(`FAIL CLOSED: Step 4 terminology crosswalk byte-check failed:\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
      process.exitCode = 1;
      return;
    }
    console.log(`Step 4 terminology crosswalk byte-check passed: ${ARTIFACT_NAMES.length} artifacts reproduced byte-for-byte, nothing written.`);
    console.log(JSON.stringify({ counts: built.counts, outputDigests: built.outputDigests }, null, 2));
    return;
  }

  mkdirSync(args.outDir, { recursive: true });
  for (const name of ARTIFACT_NAMES) writeFileSync(join(args.outDir, name), built.texts.get(name));
  console.log(JSON.stringify({ written: ARTIFACT_NAMES, counts: built.counts, outputDigests: built.outputDigests }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main();
  } catch (error) {
    console.error(`Step 4 terminology crosswalk build failed: ${String(error?.message ?? error).slice(0, 400)}`);
    process.exitCode = 1;
  }
}


