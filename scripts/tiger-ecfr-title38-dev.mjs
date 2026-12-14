#!/usr/bin/env node
/** DEV-only append-only loader and verifier for eCFR Title 38 Parts 3 and 4. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { getLabConnection } from "./lib/tiger-lab-client.mjs";
import { dateWithinWindow } from "./lib/ecfr-title38-collect.mjs";

const SERVICE = "lntiisvfhb";
const HOST = "lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com";
const SCHEMA = "scf_ecfr_title38_dev";
const WRITER = "scf_evidence_ci_writer";

export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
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
    `CREATE TABLE IF NOT EXISTS ${SCHEMA}.section_probe_runs (
      checked_at TIMESTAMPTZ NOT NULL,
      part SMALLINT NOT NULL CHECK (part IN (3, 4)),
      section_id TEXT NOT NULL,
      run_id UUID NOT NULL,
      title_up_to_date_as_of DATE NOT NULL,
      title_latest_amended_on DATE,
      subpart TEXT,
      section_type TEXT NOT NULL,
      heading TEXT,
      amendment_date DATE,
      issue_date DATE,
      version_count INTEGER NOT NULL DEFAULT 1,
      substantive BOOLEAN NOT NULL DEFAULT FALSE,
      removed BOOLEAN NOT NULL DEFAULT FALSE,
      correction_count SMALLINT NOT NULL DEFAULT 0,
      latest_correction_date DATE,
      diagnostic_codes TEXT[] NOT NULL DEFAULT '{}',
      is_kb_referenced BOOLEAN NOT NULL DEFAULT FALSE,
      kb_reference_count INTEGER NOT NULL DEFAULT 0,
      content_sha256 TEXT CHECK (content_sha256 IS NULL OR content_sha256 ~ '^[a-f0-9]{64}$'),
      recently_amended BOOLEAN NOT NULL DEFAULT FALSE,
      needs_review BOOLEAN NOT NULL DEFAULT FALSE,
      metadata_sha256 TEXT NOT NULL CHECK (metadata_sha256 ~ '^[a-f0-9]{64}$'),
      PRIMARY KEY (part, section_id, checked_at)
    )`,
    `SELECT create_hypertable(
      '${SCHEMA}.section_probe_runs',
      by_range('checked_at', INTERVAL '30 days'),
      if_not_exists => TRUE
    )`,
    `CREATE INDEX IF NOT EXISTS idx_ecfr_t38_flagged
      ON ${SCHEMA}.section_probe_runs (checked_at DESC, part, section_id)
      WHERE needs_review OR removed OR recently_amended OR correction_count > 0`,
    `CREATE INDEX IF NOT EXISTS idx_ecfr_t38_kb_ref
      ON ${SCHEMA}.section_probe_runs (part, section_id, checked_at DESC)
      WHERE is_kb_referenced`,
    `CREATE MATERIALIZED VIEW IF NOT EXISTS ${SCHEMA}.weekly_ecfr_summary
      WITH (timescaledb.continuous, timescaledb.materialized_only = false) AS
      SELECT time_bucket('7 days', checked_at) AS week_bucket,
        part,
        COUNT(DISTINCT section_id) AS distinct_sections_checked,
        COUNT(*) FILTER (WHERE recently_amended) AS recently_amended_hits,
        COUNT(*) FILTER (WHERE recently_amended AND substantive) AS substantive_amendment_hits,
        COUNT(*) FILTER (WHERE removed) AS removed_section_hits,
        COUNT(*) FILTER (WHERE is_kb_referenced AND needs_review) AS kb_referenced_review_hits,
        COUNT(*) FILTER (WHERE correction_count > 0) AS corrected_section_hits
      FROM ${SCHEMA}.section_probe_runs
      GROUP BY week_bucket, part
      WITH NO DATA`,
    `SELECT add_continuous_aggregate_policy(
      '${SCHEMA}.weekly_ecfr_summary',
      start_offset => INTERVAL '30 days',
      end_offset => INTERVAL '1 hour',
      schedule_interval => INTERVAL '1 day',
      if_not_exists => TRUE
    )`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.latest_section_status AS
      SELECT DISTINCT ON (section_probe_runs.part, section_probe_runs.section_id COLLATE "C")
        section_probe_runs.part, section_probe_runs.section_id, section_probe_runs.checked_at,
        section_probe_runs.run_id, section_probe_runs.title_up_to_date_as_of,
        section_probe_runs.title_latest_amended_on, section_probe_runs.subpart,
        section_probe_runs.section_type, section_probe_runs.heading,
        section_probe_runs.amendment_date, section_probe_runs.issue_date,
        section_probe_runs.version_count, section_probe_runs.substantive,
        section_probe_runs.removed, section_probe_runs.correction_count,
        section_probe_runs.latest_correction_date, section_probe_runs.diagnostic_codes,
        section_probe_runs.is_kb_referenced, section_probe_runs.kb_reference_count,
        section_probe_runs.content_sha256, section_probe_runs.recently_amended,
        section_probe_runs.needs_review, section_probe_runs.metadata_sha256
      FROM ${SCHEMA}.section_probe_runs AS section_probe_runs
      ORDER BY section_probe_runs.part, section_probe_runs.section_id COLLATE "C",
        section_probe_runs.checked_at DESC`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.section_content_changes AS
      WITH ordered AS (
        SELECT section_probe_runs.part, section_probe_runs.section_id,
          section_probe_runs.checked_at, section_probe_runs.run_id,
          section_probe_runs.amendment_date, section_probe_runs.is_kb_referenced,
          section_probe_runs.content_sha256,
          LAG(section_probe_runs.content_sha256) OVER (
            PARTITION BY section_probe_runs.part, section_probe_runs.section_id
            ORDER BY section_probe_runs.checked_at
          ) AS prev_content_sha256,
          LAG(section_probe_runs.amendment_date) OVER (
            PARTITION BY section_probe_runs.part, section_probe_runs.section_id
            ORDER BY section_probe_runs.checked_at
          ) AS prev_amendment_date
        FROM ${SCHEMA}.section_probe_runs AS section_probe_runs
      )
      SELECT * FROM ordered
      WHERE prev_content_sha256 IS NOT NULL
        AND (content_sha256 IS DISTINCT FROM prev_content_sha256
          OR amendment_date IS DISTINCT FROM prev_amendment_date)`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.recent_part34_changes AS
      SELECT part, section_id, checked_at, run_id, amendment_date,
        is_kb_referenced, content_sha256, prev_content_sha256, prev_amendment_date
      FROM ${SCHEMA}.section_content_changes
      WHERE part IN (3, 4) AND checked_at >= now() - INTERVAL '30 days'`,
    `ALTER TABLE ${SCHEMA}.section_probe_runs SET (
      timescaledb.compress,
      timescaledb.compress_segmentby = 'part, section_id',
      timescaledb.compress_orderby = 'checked_at DESC'
    )`,
    `SELECT add_compression_policy(
      '${SCHEMA}.section_probe_runs', INTERVAL '60 days', if_not_exists => TRUE
    )`,
    `SELECT add_retention_policy(
      '${SCHEMA}.section_probe_runs', INTERVAL '730 days', if_not_exists => TRUE
    )`,
    `CREATE OR REPLACE PROCEDURE ${SCHEMA}.refresh_recent_summary()
      LANGUAGE plpgsql SECURITY DEFINER
      SET search_path = pg_catalog
      AS $function$
      BEGIN
        CALL public.refresh_continuous_aggregate(
          '${SCHEMA}.weekly_ecfr_summary'::regclass,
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
    `GRANT SELECT, INSERT ON ${SCHEMA}.section_probe_runs TO ${WRITER}`,
    `GRANT SELECT ON ${SCHEMA}.weekly_ecfr_summary,
      ${SCHEMA}.latest_section_status, ${SCHEMA}.section_content_changes,
      ${SCHEMA}.recent_part34_changes TO ${WRITER}`,
  ];
}

export function validateManifest(doc) {
  assert.equal(doc.schemaVersion, 1);
  assert.ok(Number.isFinite(Date.parse(doc.checkedAt)));
  assert.ok(Number.isInteger(doc.lookbackDays) && doc.lookbackDays >= 1 && doc.lookbackDays <= 365);
  assert.match(doc.runId, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.match(doc.inventory?.inventorySha256 ?? "", /^[a-f0-9]{64}$/);
  assert.equal(doc.inventory.inventorySha256, hashObject(doc.inventory.references));
  assert.ok(Array.isArray(doc.references) || Array.isArray(doc.inventory.references));
  assert.deepEqual(doc.references, doc.inventory.references, "top-level reference list differs from inventory");
  assert.ok(Array.isArray(doc.records) && doc.records.length > 0);
  const refs = doc.inventory.references;
  const refCounts = new Map(refs.map((ref) => [`${ref.part}|${ref.sectionId}`, ref.kbCount]));
  const seen = new Set();
  for (const row of doc.records) {
    assert.ok([3, 4].includes(row.part));
    assert.match(row.sectionId, new RegExp(`^${row.part}\\.(?:\\d+[a-z]?|[a-z])$`, "i"));
    const key = `${row.part}|${row.sectionId}`;
    assert.ok(!seen.has(key), "manifest contains duplicate sections");
    seen.add(key);
    assert.match(row.metadataSha256, /^[a-f0-9]{64}$/);
    const metadata = Object.fromEntries(Object.entries(row).filter(([name]) => name !== "metadataSha256"));
    assert.equal(row.metadataSha256, hashObject(metadata), "record metadata hash mismatch");
    assert.equal(row.isKbReferenced, refCounts.has(key));
    assert.equal(row.kbReferenceCount, refCounts.get(key) ?? 0);
    assert.ok(Array.isArray(row.diagnosticCodes));
    assert.ok(Number.isInteger(row.versionCount) && row.versionCount >= 0);
    assert.ok(Number.isInteger(row.correctionCount) && row.correctionCount >= 0);
    if (row.contentSha256 != null) assert.match(row.contentSha256, /^[a-f0-9]{64}$/);
    assert.equal(row.recentlyAmended, dateWithinWindow(row.amendmentDate, doc.title38.upToDateAsOf, doc.lookbackDays));
    const recentlyCorrected = row.correctionCount > 0 &&
      (!row.latestCorrectionDate || dateWithinWindow(row.latestCorrectionDate, doc.title38.upToDateAsOf, doc.lookbackDays));
    assert.equal(row.needsReview,
      (row.isKbReferenced && (row.recentlyAmended || row.removed || recentlyCorrected)) ||
      (!row.contentSha256 && !row.removed), "needsReview is inconsistent with manifest flags");
  }
  return doc;
}

export function recordRows(doc) {
  return doc.records.map((row) => ({
    checked_at: doc.checkedAt,
    part: row.part,
    section_id: row.sectionId,
    run_id: doc.runId,
    title_up_to_date_as_of: doc.title38.upToDateAsOf,
    title_latest_amended_on: doc.title38.latestAmendedOn,
    subpart: row.subpart,
    section_type: row.sectionType,
    heading: row.heading,
    amendment_date: row.amendmentDate,
    issue_date: row.issueDate,
    version_count: row.versionCount,
    substantive: row.substantive,
    removed: row.removed,
    correction_count: row.correctionCount,
    latest_correction_date: row.latestCorrectionDate,
    diagnostic_codes: row.diagnosticCodes,
    is_kb_referenced: row.isKbReferenced,
    kb_reference_count: row.kbReferenceCount,
    content_sha256: row.contentSha256,
    recently_amended: row.recentlyAmended,
    needs_review: row.needsReview,
    metadata_sha256: row.metadataSha256,
  }));
}

async function open(mode) {
  const { Client } = await import("pg");
  if (mode === "setup") {
    const conn = getLabConnection(SERVICE, "verify");
    assertDevAdmin(SERVICE, conn);
    return new Client({
      host: HOST, port: 30169, database: "tsdb", user: conn.PGUSER,
      password: conn.PGPASSWORD, ssl: { rejectUnauthorized: true },
      connectionTimeoutMillis: 8000, query_timeout: 30_000,
      application_name: "scf_ecfr_title38_dev_setup",
    });
  }
  const raw = process.env.TIGER_AUTOMATION_DEV_URL;
  assert.ok(raw, "TIGER_AUTOMATION_DEV_URL must be provided by the protected DEV environment");
  const { parseDevConnection } = await import("./automation/tiger-evidence-dev.mjs");
  const config = parseDevConnection(raw);
  assert.equal(config.host, HOST, "eCFR loader refuses a non-designated DEV host");
  assert.equal(String(config.port), "30169");
  assert.equal(config.database, "tsdb");
  assert.equal(config.user, WRITER, "Only the least-privilege DEV writer may apply or verify");
  config.application_name = "scf_ecfr_title38_dev";
  return new Client(config);
}

async function setupSchema(db) {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL lock_timeout = '4s'");
    await db.query("SELECT pg_advisory_xact_lock(202612, 38)");
    for (const sql of statements()) await db.query(sql);
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
}

export async function applyManifest(db, doc, { warn = console.warn } = {}) {
  const columns = [
    ["checked_at", "timestamptz"], ["part", "smallint"], ["section_id", "text"], ["run_id", "uuid"],
    ["title_up_to_date_as_of", "date"], ["title_latest_amended_on", "date"], ["subpart", "text"],
    ["section_type", "text"], ["heading", "text"], ["amendment_date", "date"], ["issue_date", "date"],
    ["version_count", "integer"], ["substantive", "boolean"], ["removed", "boolean"],
    ["correction_count", "smallint"], ["latest_correction_date", "date"], ["diagnostic_codes", "text[]"],
    ["is_kb_referenced", "boolean"], ["kb_reference_count", "integer"], ["content_sha256", "text"],
    ["recently_amended", "boolean"], ["needs_review", "boolean"], ["metadata_sha256", "text"],
  ];
  const names = columns.map(([name]) => name);
  const typeList = columns.map(([name, type]) => `${name} ${type}`).join(", ");
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL lock_timeout = '4s'");
    await db.query(
      `INSERT INTO ${SCHEMA}.section_probe_runs (${names.join(",")})
       SELECT ${names.map((name) => `x.${name}`).join(",")}
       FROM jsonb_to_recordset($1::jsonb) AS x(${typeList})
       ON CONFLICT (part, section_id, checked_at) DO NOTHING`,
      [JSON.stringify(recordRows(doc))],
    );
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
      `SELECT section_probe_runs.part AS part, section_probe_runs.section_id AS "sectionId",
        section_probe_runs.checked_at::text AS "checkedAt", section_probe_runs.run_id AS "runId",
        section_probe_runs.title_up_to_date_as_of::text AS "titleUpToDateAsOf",
        section_probe_runs.title_latest_amended_on::text AS "titleLatestAmendedOn",
        section_probe_runs.subpart AS subpart, section_probe_runs.section_type AS "sectionType",
        section_probe_runs.heading AS heading, section_probe_runs.amendment_date::text AS "amendmentDate",
        section_probe_runs.issue_date::text AS "issueDate", section_probe_runs.version_count AS "versionCount",
        section_probe_runs.substantive AS substantive, section_probe_runs.removed AS removed,
        section_probe_runs.correction_count AS "correctionCount",
        section_probe_runs.latest_correction_date::text AS "latestCorrectionDate",
        section_probe_runs.diagnostic_codes AS "diagnosticCodes",
        section_probe_runs.is_kb_referenced AS "isKbReferenced",
        section_probe_runs.kb_reference_count AS "kbReferenceCount",
        section_probe_runs.content_sha256 AS "contentSha256",
        section_probe_runs.recently_amended AS "recentlyAmended",
        section_probe_runs.needs_review AS "needsReview",
        section_probe_runs.metadata_sha256 AS "metadataSha256"
       FROM ${SCHEMA}.section_probe_runs AS section_probe_runs
       WHERE section_probe_runs.run_id = $1::uuid
       ORDER BY section_probe_runs.part, section_probe_runs.section_id COLLATE "C"`,
      [doc.runId],
    );
    const expected = doc.records.map((row) => ({
      part: row.part,
      sectionId: row.sectionId,
      checkedAt: doc.checkedAt,
      runId: doc.runId,
      titleUpToDateAsOf: doc.title38.upToDateAsOf,
      titleLatestAmendedOn: doc.title38.latestAmendedOn,
      subpart: row.subpart,
      sectionType: row.sectionType,
      heading: row.heading,
      amendmentDate: row.amendmentDate,
      issueDate: row.issueDate,
      versionCount: row.versionCount,
      substantive: row.substantive,
      removed: row.removed,
      correctionCount: row.correctionCount,
      latestCorrectionDate: row.latestCorrectionDate,
      diagnosticCodes: row.diagnosticCodes,
      isKbReferenced: row.isKbReferenced,
      kbReferenceCount: row.kbReferenceCount,
      contentSha256: row.contentSha256,
      recentlyAmended: row.recentlyAmended,
      needsReview: row.needsReview,
      metadataSha256: row.metadataSha256,
    })).sort((a, b) => a.part - b.part || (a.sectionId < b.sectionId ? -1 : a.sectionId > b.sectionId ? 1 : 0));
    const normalizedRows = actual.rows.map((row) => ({
      ...row,
      checkedAt: new Date(row.checkedAt).toISOString(),
    }));
    expected.forEach((row) => { row.checkedAt = new Date(row.checkedAt).toISOString(); });
    assert.deepEqual(normalizedRows, expected, "Tiger DEV rows differ from the verified manifest");
    const summary = await db.query(
      `SELECT week_bucket, part, distinct_sections_checked, recently_amended_hits,
        substantive_amendment_hits, removed_section_hits, kb_referenced_review_hits,
        corrected_section_hits
       FROM ${SCHEMA}.weekly_ecfr_summary
       WHERE week_bucket = time_bucket('7 days', $1::timestamptz)
       ORDER BY part`, [doc.checkedAt]);
    const changes = await db.query(
      `SELECT part, section_id AS "sectionId", checked_at AS "checkedAt"
       FROM ${SCHEMA}.recent_part34_changes
       WHERE run_id = $1::uuid
       ORDER BY part, section_id COLLATE "C"`, [doc.runId]);
    return {
      status: "EXACT_DEV_MANIFEST_PARITY",
      runId: doc.runId,
      checkedAt: doc.checkedAt,
      sectionRows: actual.rows.length,
      reviewRequired: doc.records.filter((row) => row.needsReview).length,
      recentlyAmended: doc.records.filter((row) => row.recentlyAmended).length,
      removed: doc.records.filter((row) => row.removed).length,
      corrections: doc.records.reduce((total, row) => total + row.correctionCount, 0),
      summary: summary.rows,
      recentChanges: changes.rows,
    };
  } finally {
    await db.query("COMMIT");
  }
}

async function loadManifest() {
  const path = process.env.ECFR_TITLE38_MANIFEST;
  assert.ok(path, "ECFR_TITLE38_MANIFEST must name the collected JSON manifest");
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
    console.log(JSON.stringify(await verifyManifest(db, doc), null, 2));
  } finally {
    await db.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`eCFR DEV pipeline failed: ${error.message}`);
    process.exitCode = 1;
  });
}
