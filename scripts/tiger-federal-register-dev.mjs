#!/usr/bin/env node
/** DEV-only append-only loader and verifier for Federal Register VA Title 38 filings. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { getLabConnection } from "./lib/tiger-lab-client.mjs";
import { dateWithinForwardWindow } from "./lib/federal-register-collect.mjs";
import { crossReferenceFederalRegisterWithRegistryAndKb } from "./lib/federal-register-kb-crossref.mjs";

const SERVICE = "lntiisvfhb";
const HOST = "lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com";
const SCHEMA = "scf_federal_register_dev";
const WRITER = "scf_evidence_ci_writer";

export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const hashObject = (value) => sha256(canonical(value));

export function assertDevAdmin(service, conn) {
  assert.equal(service, SERVICE);
  assert.equal(conn.PGHOST, HOST);
  assert.equal(String(conn.PGPORT), "30169");
  assert.equal(conn.PGDATABASE, "tsdb");
  assert.equal(conn.PGUSER, "tsdbadmin");
  assert.equal(conn.TIGER_LAB_ENDPOINT, "direct");
  assert.ok(conn.PGPASSWORD);
}

export function statements() {
  return [
    `CREATE SCHEMA IF NOT EXISTS ${SCHEMA}`,
    `CREATE TABLE IF NOT EXISTS ${SCHEMA}.federal_register_probe_runs (
      checked_at TIMESTAMPTZ NOT NULL,
      document_number TEXT NOT NULL,
      run_id UUID NOT NULL,
      publication_date DATE NOT NULL,
      doc_type TEXT NOT NULL CHECK (doc_type IN ('RULE', 'PRORULE', 'NOTICE')),
      citation TEXT,
      title TEXT NOT NULL,
      action_text TEXT,
      effective_on DATE,
      comments_close_on DATE,
      significant BOOLEAN NOT NULL DEFAULT FALSE,
      rins TEXT[] NOT NULL DEFAULT '{}',
      docket_ids TEXT[] NOT NULL DEFAULT '{}',
      cfr_parts SMALLINT[] NOT NULL DEFAULT '{}',
      cfr_sections TEXT[] NOT NULL DEFAULT '{}',
      tracked_rins TEXT[] NOT NULL DEFAULT '{}',
      is_tracked_document BOOLEAN NOT NULL DEFAULT FALSE,
      is_kb_referenced BOOLEAN NOT NULL DEFAULT FALSE,
      kb_reference_count INTEGER NOT NULL DEFAULT 0,
      open_comment_period BOOLEAN NOT NULL DEFAULT FALSE,
      upcoming_effective_date BOOLEAN NOT NULL DEFAULT FALSE,
      needs_review BOOLEAN NOT NULL DEFAULT FALSE,
      review_reasons TEXT[] NOT NULL DEFAULT '{}',
      html_url TEXT,
      pdf_url TEXT,
      metadata_sha256 TEXT NOT NULL CHECK (metadata_sha256 ~ '^[a-f0-9]{64}$'),
      PRIMARY KEY (document_number, checked_at)
    )`,
    `SELECT create_hypertable(
      '${SCHEMA}.federal_register_probe_runs',
      by_range('checked_at', INTERVAL '30 days'),
      if_not_exists => TRUE
    )`,
    `CREATE INDEX IF NOT EXISTS idx_fr_dev_flagged
      ON ${SCHEMA}.federal_register_probe_runs (checked_at DESC, publication_date DESC, document_number)
      WHERE needs_review OR open_comment_period OR upcoming_effective_date`,
    `CREATE INDEX IF NOT EXISTS idx_fr_dev_kb_ref
      ON ${SCHEMA}.federal_register_probe_runs (document_number, checked_at DESC)
      WHERE is_kb_referenced OR array_length(tracked_rins, 1) > 0`,
    `CREATE MATERIALIZED VIEW IF NOT EXISTS ${SCHEMA}.weekly_federal_register_summary
      WITH (timescaledb.continuous, timescaledb.materialized_only = false) AS
      SELECT time_bucket('7 days', checked_at) AS week_bucket,
        COUNT(DISTINCT document_number) AS distinct_documents_checked,
        COUNT(*) FILTER (WHERE doc_type = 'RULE') AS final_rule_hits,
        COUNT(*) FILTER (WHERE doc_type = 'PRORULE') AS proposed_rule_hits,
        COUNT(*) FILTER (WHERE doc_type = 'NOTICE') AS notice_hits,
        COUNT(*) FILTER (WHERE array_length(tracked_rins, 1) > 0) AS tracked_rin_hits,
        COUNT(*) FILTER (WHERE is_kb_referenced) AS kb_referenced_hits,
        COUNT(*) FILTER (WHERE open_comment_period) AS open_comment_hits,
        COUNT(*) FILTER (WHERE needs_review) AS needs_review_hits
      FROM ${SCHEMA}.federal_register_probe_runs
      GROUP BY week_bucket
      WITH NO DATA`,
    `SELECT add_continuous_aggregate_policy(
      '${SCHEMA}.weekly_federal_register_summary',
      start_offset => INTERVAL '30 days',
      end_offset => INTERVAL '1 hour',
      schedule_interval => INTERVAL '1 day',
      if_not_exists => TRUE
    )`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.latest_document_status AS
      SELECT DISTINCT ON (federal_register_probe_runs.document_number COLLATE "C")
        federal_register_probe_runs.document_number,
        federal_register_probe_runs.checked_at,
        federal_register_probe_runs.run_id,
        federal_register_probe_runs.publication_date,
        federal_register_probe_runs.doc_type,
        federal_register_probe_runs.citation,
        federal_register_probe_runs.title,
        federal_register_probe_runs.action_text,
        federal_register_probe_runs.effective_on,
        federal_register_probe_runs.comments_close_on,
        federal_register_probe_runs.significant,
        federal_register_probe_runs.rins,
        federal_register_probe_runs.docket_ids,
        federal_register_probe_runs.cfr_parts,
        federal_register_probe_runs.cfr_sections,
        federal_register_probe_runs.tracked_rins,
        federal_register_probe_runs.is_tracked_document,
        federal_register_probe_runs.is_kb_referenced,
        federal_register_probe_runs.kb_reference_count,
        federal_register_probe_runs.open_comment_period,
        federal_register_probe_runs.upcoming_effective_date,
        federal_register_probe_runs.needs_review,
        federal_register_probe_runs.review_reasons,
        federal_register_probe_runs.html_url,
        federal_register_probe_runs.pdf_url,
        federal_register_probe_runs.metadata_sha256
      FROM ${SCHEMA}.federal_register_probe_runs AS federal_register_probe_runs
      ORDER BY federal_register_probe_runs.document_number COLLATE "C",
        federal_register_probe_runs.checked_at DESC`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.recent_review_queue AS
      SELECT document_number, checked_at, run_id, publication_date, doc_type,
        citation, title, effective_on, comments_close_on, tracked_rins,
        cfr_parts, cfr_sections, is_kb_referenced, review_reasons, html_url
      FROM ${SCHEMA}.federal_register_probe_runs
      WHERE needs_review AND checked_at >= now() - INTERVAL '30 days'
      ORDER BY publication_date DESC, document_number COLLATE "C"`,
    `ALTER TABLE ${SCHEMA}.federal_register_probe_runs SET (
      timescaledb.compress,
      timescaledb.compress_segmentby = 'doc_type, document_number',
      timescaledb.compress_orderby = 'checked_at DESC'
    )`,
    `SELECT add_compression_policy(
      '${SCHEMA}.federal_register_probe_runs', INTERVAL '60 days', if_not_exists => TRUE
    )`,
    `SELECT add_retention_policy(
      '${SCHEMA}.federal_register_probe_runs', INTERVAL '730 days', if_not_exists => TRUE
    )`,
    `CREATE OR REPLACE PROCEDURE ${SCHEMA}.refresh_recent_summary()
      LANGUAGE plpgsql SECURITY DEFINER
      SET search_path = pg_catalog
      AS $function$
      BEGIN
        CALL public.refresh_continuous_aggregate(
          '${SCHEMA}.weekly_federal_register_summary'::regclass,
          date_trunc('week', now() - INTERVAL '30 days'),
          date_trunc('week', now())
        );
      END
      $function$`,
    `REVOKE ALL ON PROCEDURE ${SCHEMA}.refresh_recent_summary() FROM PUBLIC`,
    `GRANT EXECUTE ON PROCEDURE ${SCHEMA}.refresh_recent_summary() TO ${WRITER}`,
    `REVOKE ALL ON SCHEMA ${SCHEMA} FROM PUBLIC`,
    `REVOKE ALL ON ALL TABLES IN SCHEMA ${SCHEMA} FROM PUBLIC`,
    `GRANT USAGE ON SCHEMA ${SCHEMA} TO ${WRITER}`,
    `GRANT SELECT, INSERT ON ${SCHEMA}.federal_register_probe_runs TO ${WRITER}`,
    `GRANT SELECT ON ${SCHEMA}.weekly_federal_register_summary,
      ${SCHEMA}.latest_document_status, ${SCHEMA}.recent_review_queue TO ${WRITER}`,
  ];
}

export function validateManifest(doc) {
  assert.equal(doc.schemaVersion, 1);
  assert.ok(Number.isFinite(Date.parse(doc.checkedAt)));
  assert.match(doc.sinceDate ?? "", /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(Number.isInteger(doc.lookbackDays) && doc.lookbackDays >= 1 && doc.lookbackDays <= 365);
  assert.match(doc.runId, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.match(doc.inventory?.inventorySha256 ?? "", /^[a-f0-9]{64}$/);
  assert.ok(Array.isArray(doc.records));

  const checkedDate = new Date(doc.checkedAt).toISOString().slice(0, 10);
  const trackedRinSet = new Set(doc.inventory.trackedRins ?? []);
  const trackedDocSet = new Set(doc.inventory.trackedDocumentNumbers ?? []);
  const kbMap = new Map((doc.inventory.kbReferences ?? []).map((ref) => [ref.sectionId, ref.kbCount]));
  const seen = new Set();

  for (const row of doc.records) {
    assert.match(row.documentNumber, /^[A-Za-z0-9-]+$/);
    assert.ok(!seen.has(row.documentNumber), "manifest contains duplicate document numbers");
    seen.add(row.documentNumber);
    assert.ok(["RULE", "PRORULE", "NOTICE"].includes(row.docType));
    assert.match(row.publicationDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(row.metadataSha256, /^[a-f0-9]{64}$/);

    const metadata = Object.fromEntries(Object.entries(row).filter(([name]) => name !== "metadataSha256"));
    assert.equal(row.metadataSha256, hashObject(metadata), "record metadata hash mismatch");

    assert.deepEqual(row.trackedRins, row.rins.filter((rin) => trackedRinSet.has(rin)));
    assert.equal(row.isTrackedDocument, trackedDocSet.has(row.documentNumber));

    const matchedKb = row.cfrSections.filter((sec) => kbMap.has(sec));
    assert.equal(row.isKbReferenced, matchedKb.length > 0);
    assert.equal(row.kbReferenceCount, matchedKb.reduce((sum, sec) => sum + (kbMap.get(sec) ?? 0), 0));
    assert.equal(row.openCommentPeriod, Boolean(row.commentsCloseOn && row.commentsCloseOn >= checkedDate));
    assert.equal(
      row.upcomingEffectiveDate,
      Boolean(row.effectiveOn && row.effectiveOn >= checkedDate && dateWithinForwardWindow(row.effectiveOn, checkedDate, 30)),
    );
    assert.equal(row.needsReview, row.reviewReasons.length > 0);
  }
  return doc;
}

/**
 * Read-only cross-reference of the collected manifest against the regulatory action
 * registry (data/regulatory-actions) and the published knowledge base
 * (data/knowledge-base). It reads the manifest it was given and touches no database,
 * so it is safe to attach to the verify probe output.
 */
export function kbCrossReferenceForManifest(doc, options = {}) {
  assert.ok(Array.isArray(doc?.records) && doc.records.length > 0, "manifest records are required for the KB cross-reference");
  return {
    runId: doc.runId,
    checkedAt: doc.checkedAt,
    sinceDate: doc.sinceDate,
    ...crossReferenceFederalRegisterWithRegistryAndKb(doc.records, options),
  };
}

/**
 * Markdown review-queue lines for the maintained human-review issue.
 *
 * Each flagged document keeps the established shape and gains the compact
 * cross-reference status: `| registry: tracked|gap | CFR: N | KB edges: M`.
 * Every queue line describes a flagged document, so an untracked document is
 * exactly a registry gap; `untracked` only appears if a caller passes an
 * unflagged record.
 */
export function reviewQueueLines(records, kbCrossReference, { limit = 20 } = {}) {
  const rows = Array.isArray(records) ? records : [];
  if (rows.length === 0) return ["- none"];
  const byDocument = new Map((kbCrossReference?.documents ?? []).map((entry) => [entry.documentNumber, entry]));
  return rows.slice(0, limit).map((row) => {
    const entry = byDocument.get(row.documentNumber);
    const coverage = entry
      ? ` | registry: ${entry.registryTracked ? "tracked" : entry.registryGap ? "gap" : "untracked"} | CFR: ${entry.matchedCfrCitations.length} | KB edges: ${entry.kbEdgeCount}`
      : "";
    return `- ${row.documentNumber} (${row.docType}, ${row.publicationDate}): ${(row.reviewReasons ?? []).join(", ")}${coverage}`;
  });
}

export function recordRows(doc) {
  return doc.records.map((row) => ({
    checked_at: doc.checkedAt,
    document_number: row.documentNumber,
    run_id: doc.runId,
    publication_date: row.publicationDate,
    doc_type: row.docType,
    citation: row.citation,
    title: row.title,
    action_text: row.actionText,
    effective_on: row.effectiveOn,
    comments_close_on: row.commentsCloseOn,
    significant: row.significant,
    rins: row.rins,
    docket_ids: row.docketIds,
    cfr_parts: row.cfrParts,
    cfr_sections: row.cfrSections,
    tracked_rins: row.trackedRins,
    is_tracked_document: row.isTrackedDocument,
    is_kb_referenced: row.isKbReferenced,
    kb_reference_count: row.kbReferenceCount,
    open_comment_period: row.openCommentPeriod,
    upcoming_effective_date: row.upcomingEffectiveDate,
    needs_review: row.needsReview,
    review_reasons: row.reviewReasons,
    html_url: row.htmlUrl,
    pdf_url: row.pdfUrl,
    metadata_sha256: row.metadataSha256,
  }));
}

async function open(mode) {
  const { Client } = await import("pg");
  if (mode === "setup") {
    const conn = getLabConnection(SERVICE, "verify");
    assertDevAdmin(SERVICE, conn);
    return new Client({
      host: HOST,
      port: 30169,
      database: "tsdb",
      user: conn.PGUSER,
      password: conn.PGPASSWORD,
      ssl: { rejectUnauthorized: true },
      connectionTimeoutMillis: 8000,
      query_timeout: 30_000,
      application_name: "scf_federal_register_dev_setup",
    });
  }
  const raw = process.env.TIGER_AUTOMATION_DEV_URL;
  assert.ok(raw, "TIGER_AUTOMATION_DEV_URL must be provided by the protected DEV environment");
  const { parseDevConnection } = await import("./automation/tiger-evidence-dev.mjs");
  const config = parseDevConnection(raw);
  assert.equal(config.host, HOST, "Federal Register loader refuses a non-designated DEV host");
  assert.equal(String(config.port), "30169");
  assert.equal(config.database, "tsdb");
  assert.equal(config.user, WRITER, "Only the least-privilege DEV writer may apply or verify");
  config.application_name = "scf_federal_register_dev";
  return new Client(config);
}

async function setupSchema(db) {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL lock_timeout = '4s'");
    await db.query("SELECT pg_advisory_xact_lock(202612, 39)");
    for (const sql of statements()) await db.query(sql);
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
}

export async function applyManifest(db, doc, { warn = console.warn } = {}) {
  const columns = [
    ["checked_at", "timestamptz"],
    ["document_number", "text"],
    ["run_id", "uuid"],
    ["publication_date", "date"],
    ["doc_type", "text"],
    ["citation", "text"],
    ["title", "text"],
    ["action_text", "text"],
    ["effective_on", "date"],
    ["comments_close_on", "date"],
    ["significant", "boolean"],
    ["rins", "text[]"],
    ["docket_ids", "text[]"],
    ["cfr_parts", "smallint[]"],
    ["cfr_sections", "text[]"],
    ["tracked_rins", "text[]"],
    ["is_tracked_document", "boolean"],
    ["is_kb_referenced", "boolean"],
    ["kb_reference_count", "integer"],
    ["open_comment_period", "boolean"],
    ["upcoming_effective_date", "boolean"],
    ["needs_review", "boolean"],
    ["review_reasons", "text[]"],
    ["html_url", "text"],
    ["pdf_url", "text"],
    ["metadata_sha256", "text"],
  ];
  const names = columns.map(([name]) => name);
  const typeList = columns.map(([name, type]) => `${name} ${type}`).join(", ");
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL lock_timeout = '4s'");
    if (doc.records.length > 0) {
      await db.query(
        `INSERT INTO ${SCHEMA}.federal_register_probe_runs (${names.join(",")})
         SELECT ${names.map((name) => `x.${name}`).join(",")}
         FROM jsonb_to_recordset($1::jsonb) AS x(${typeList})
         ON CONFLICT (document_number, checked_at) DO NOTHING`,
        [JSON.stringify(recordRows(doc))],
      );
    }
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
  try {
    await db.query(`CALL ${SCHEMA}.refresh_recent_summary()`);
  } catch (error) {
    if (error.code === "25001") {
      warn("Continuous aggregate refresh returned SQLSTATE 25001 after commit; continuing because real-time aggregate reads include the committed rows.");
    } else {
      throw error;
    }
  }
}

export async function verifyManifest(db, doc) {
  await db.query("BEGIN READ ONLY");
  try {
    const actual = await db.query(
      `SELECT federal_register_probe_runs.document_number AS "documentNumber",
        federal_register_probe_runs.checked_at::text AS "checkedAt",
        federal_register_probe_runs.run_id AS "runId",
        federal_register_probe_runs.publication_date::text AS "publicationDate",
        federal_register_probe_runs.doc_type AS "docType",
        federal_register_probe_runs.citation AS citation,
        federal_register_probe_runs.title AS title,
        federal_register_probe_runs.action_text AS "actionText",
        federal_register_probe_runs.effective_on::text AS "effectiveOn",
        federal_register_probe_runs.comments_close_on::text AS "commentsCloseOn",
        federal_register_probe_runs.significant AS significant,
        federal_register_probe_runs.rins AS rins,
        federal_register_probe_runs.docket_ids AS "docketIds",
        federal_register_probe_runs.cfr_parts AS "cfrParts",
        federal_register_probe_runs.cfr_sections AS "cfrSections",
        federal_register_probe_runs.tracked_rins AS "trackedRins",
        federal_register_probe_runs.is_tracked_document AS "isTrackedDocument",
        federal_register_probe_runs.is_kb_referenced AS "isKbReferenced",
        federal_register_probe_runs.kb_reference_count AS "kbReferenceCount",
        federal_register_probe_runs.open_comment_period AS "openCommentPeriod",
        federal_register_probe_runs.upcoming_effective_date AS "upcomingEffectiveDate",
        federal_register_probe_runs.needs_review AS "needsReview",
        federal_register_probe_runs.review_reasons AS "reviewReasons",
        federal_register_probe_runs.html_url AS "htmlUrl",
        federal_register_probe_runs.pdf_url AS "pdfUrl",
        federal_register_probe_runs.metadata_sha256 AS "metadataSha256"
       FROM ${SCHEMA}.federal_register_probe_runs AS federal_register_probe_runs
       WHERE federal_register_probe_runs.run_id = $1::uuid
       ORDER BY federal_register_probe_runs.publication_date DESC,
         federal_register_probe_runs.document_number COLLATE "C"`,
      [doc.runId],
    );
    const expected = doc.records.map((row) => ({
      documentNumber: row.documentNumber,
      checkedAt: new Date(doc.checkedAt).toISOString(),
      runId: doc.runId,
      publicationDate: row.publicationDate,
      docType: row.docType,
      citation: row.citation,
      title: row.title,
      actionText: row.actionText,
      effectiveOn: row.effectiveOn,
      commentsCloseOn: row.commentsCloseOn,
      significant: row.significant,
      rins: row.rins,
      docketIds: row.docketIds,
      cfrParts: row.cfrParts,
      cfrSections: row.cfrSections,
      trackedRins: row.trackedRins,
      isTrackedDocument: row.isTrackedDocument,
      isKbReferenced: row.isKbReferenced,
      kbReferenceCount: row.kbReferenceCount,
      openCommentPeriod: row.openCommentPeriod,
      upcomingEffectiveDate: row.upcomingEffectiveDate,
      needsReview: row.needsReview,
      reviewReasons: row.reviewReasons,
      htmlUrl: row.htmlUrl,
      pdfUrl: row.pdfUrl,
      metadataSha256: row.metadataSha256,
    })).sort((a, b) =>
      b.publicationDate.localeCompare(a.publicationDate, "en") ||
      (a.documentNumber < b.documentNumber ? -1 : a.documentNumber > b.documentNumber ? 1 : 0)
    );
    const normalizedRows = actual.rows.map((row) => ({
      ...row,
      cfrParts: Array.isArray(row.cfrParts) ? row.cfrParts.map(Number) : [],
      checkedAt: new Date(row.checkedAt).toISOString(),
    }));
    assert.deepEqual(normalizedRows, expected, "Tiger DEV rows differ from the verified Federal Register manifest");
    const summary = await db.query(
      `SELECT week_bucket, distinct_documents_checked, final_rule_hits, proposed_rule_hits,
        notice_hits, tracked_rin_hits, kb_referenced_hits, open_comment_hits, needs_review_hits
       FROM ${SCHEMA}.weekly_federal_register_summary
       WHERE week_bucket = time_bucket('7 days', $1::timestamptz)`,
      [doc.checkedAt],
    );
    return {
      status: "EXACT_DEV_MANIFEST_PARITY",
      runId: doc.runId,
      checkedAt: doc.checkedAt,
      sinceDate: doc.sinceDate,
      documentRows: actual.rows.length,
      reviewRequired: doc.records.filter((row) => row.needsReview).length,
      trackedRinHits: doc.records.filter((row) => row.trackedRins.length > 0).length,
      kbReferencedHits: doc.records.filter((row) => row.isKbReferenced).length,
      openCommentPeriods: doc.records.filter((row) => row.openCommentPeriod).length,
      summary: summary.rows,
    };
  } finally {
    await db.query("COMMIT");
  }
}

async function loadManifest() {
  const path = process.env.FEDERAL_REGISTER_MANIFEST;
  assert.ok(path, "FEDERAL_REGISTER_MANIFEST must name the collected JSON manifest");
  return validateManifest(JSON.parse(await fs.readFile(path, "utf8")));
}

async function main(argv) {
  const [mode, flag, ...rest] = argv;
  assert.ok(["setup", "apply", "verify"].includes(mode), "Expected setup, apply, or verify");
  if (mode === "setup") assert.equal(flag, "--dev-write", "setup requires --dev-write");
  if (mode === "apply") assert.equal(flag, "--dev-write", "apply requires --dev-write");
  assert.equal(rest.length, 0, "Unexpected positional arguments");
  const db = await open(mode);
  try {
    await db.connect();
    if (mode === "setup") {
      await setupSchema(db);
      console.log(JSON.stringify({ status: "SCHEMA_READY", service: SERVICE, schema: SCHEMA }));
      return;
    }
    const doc = await loadManifest();
    if (mode === "apply") {
      await applyManifest(db, doc);
      console.log(JSON.stringify({ status: "APPLIED_APPEND_ONLY", runId: doc.runId, rows: doc.records.length }));
      return;
    }
    const probe = await verifyManifest(db, doc);
    // The cross-reference is pure read-only analysis over the verified manifest and
    // the repository corpora; it never opens a database connection.
    console.log(JSON.stringify({ ...probe, kbCrossReference: kbCrossReferenceForManifest(doc) }, null, 2));
  } finally {
    await db.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`Federal Register DEV pipeline failed: ${error.message}`);
    process.exitCode = 1;
  });
}
