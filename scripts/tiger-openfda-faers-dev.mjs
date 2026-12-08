#!/usr/bin/env node
/** Isolated, append-only FAERS aggregate probes for the designated Tiger DEV service. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { Client } from "pg";
import { getLabConnection, executeLabSql } from "./lib/tiger-lab-client.mjs";
import { parseDevConnection } from "./automation/tiger-evidence-dev.mjs";
import { canonical, normalizeCohort } from "./lib/openfda-faers-collect.mjs";

const SERVICE = "lntiisvfhb";
const HOST = "lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com";
const SCHEMA = "scf_openfda_faers_dev";
const WRITER = "scf_evidence_ci_writer";
const MANIFEST = process.env.SCF_OPENFDA_FAERS_MANIFEST ?? "/tmp/openfda-faers-manifest.json";
const COLUMNS = ["checked_at", "pair_key", "run_id", "faers_last_updated", "drug_generic_name",
  "drug_class", "meddra_pt", "secondary_condition_slug", "primary_suspect_only",
  "global_total_reports", "drug_total_reports", "drug_serious_reports", "reaction_total_reports",
  "pair_report_count", "pair_serious_reports", "recent_90d_reports", "serious_share", "prr", "ror",
  "ror_ci95_lower", "ror_ci95_upper", "chi_square", "signal_detected", "expected_signal",
  "is_kb_referenced", "kb_reference_count", "needs_review", "review_reason", "metadata_sha256"];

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
    `CREATE TABLE IF NOT EXISTS ${SCHEMA}.faers_signal_probe_runs (
      checked_at TIMESTAMPTZ NOT NULL,
      pair_key TEXT NOT NULL,
      run_id UUID NOT NULL,
      faers_last_updated DATE NOT NULL,
      drug_generic_name TEXT NOT NULL,
      drug_class TEXT NOT NULL,
      meddra_pt TEXT NOT NULL,
      secondary_condition_slug TEXT NOT NULL,
      primary_suspect_only BOOLEAN NOT NULL DEFAULT TRUE,
      global_total_reports BIGINT NOT NULL CHECK (global_total_reports > 0),
      drug_total_reports BIGINT NOT NULL CHECK (drug_total_reports >= 0),
      drug_serious_reports BIGINT NOT NULL CHECK (drug_serious_reports >= 0),
      reaction_total_reports BIGINT NOT NULL CHECK (reaction_total_reports >= 0),
      pair_report_count BIGINT NOT NULL CHECK (pair_report_count >= 0),
      pair_serious_reports BIGINT NOT NULL CHECK (pair_serious_reports >= 0),
      recent_90d_reports BIGINT NOT NULL DEFAULT 0 CHECK (recent_90d_reports >= 0),
      serious_share DOUBLE PRECISION,
      prr DOUBLE PRECISION,
      ror DOUBLE PRECISION,
      ror_ci95_lower DOUBLE PRECISION,
      ror_ci95_upper DOUBLE PRECISION,
      chi_square DOUBLE PRECISION,
      signal_detected BOOLEAN NOT NULL DEFAULT FALSE,
      expected_signal BOOLEAN NOT NULL DEFAULT FALSE,
      is_kb_referenced BOOLEAN NOT NULL DEFAULT FALSE,
      kb_reference_count INTEGER NOT NULL DEFAULT 0 CHECK (kb_reference_count >= 0),
      needs_review BOOLEAN NOT NULL DEFAULT FALSE,
      review_reason TEXT,
      metadata_sha256 TEXT NOT NULL CHECK (metadata_sha256 ~ '^[a-f0-9]{64}$'),
      PRIMARY KEY (pair_key, checked_at)
    )`,
    `SELECT create_hypertable('${SCHEMA}.faers_signal_probe_runs',
      by_range('checked_at', INTERVAL '30 days'), if_not_exists => TRUE)`,
    `CREATE INDEX IF NOT EXISTS idx_faers_probe_flagged
      ON ${SCHEMA}.faers_signal_probe_runs (checked_at DESC, pair_key)
      WHERE needs_review OR signal_detected`,
    `CREATE INDEX IF NOT EXISTS idx_faers_probe_kb_ref
      ON ${SCHEMA}.faers_signal_probe_runs (secondary_condition_slug, drug_generic_name, checked_at DESC)
      WHERE is_kb_referenced`,
    `CREATE MATERIALIZED VIEW IF NOT EXISTS ${SCHEMA}.weekly_faers_summary
      WITH (timescaledb.continuous, timescaledb.materialized_only = false) AS
      SELECT time_bucket('7 days', checked_at) AS week_bucket,
        COUNT(DISTINCT pair_key) AS distinct_pairs_checked,
        COUNT(*) FILTER (WHERE signal_detected) AS active_signal_hits,
        COUNT(*) FILTER (WHERE is_kb_referenced AND signal_detected) AS kb_referenced_signal_hits,
        COUNT(*) FILTER (WHERE needs_review) AS needs_review_hits,
        COUNT(*) FILTER (WHERE drug_total_reports = 0 OR reaction_total_reports = 0) AS unresolved_term_hits,
        MAX(faers_last_updated) AS latest_faers_release
      FROM ${SCHEMA}.faers_signal_probe_runs
      GROUP BY week_bucket
      WITH NO DATA`,
    `SELECT add_continuous_aggregate_policy('${SCHEMA}.weekly_faers_summary',
      start_offset => INTERVAL '30 days', end_offset => INTERVAL '1 hour',
      schedule_interval => INTERVAL '1 day', if_not_exists => TRUE)`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.latest_signal_status AS
      SELECT DISTINCT ON (faers_signal_probe_runs.pair_key COLLATE "C")
        ${COLUMNS.map((column) => `faers_signal_probe_runs.${column}`).join(",\n        ")}
      FROM ${SCHEMA}.faers_signal_probe_runs
      ORDER BY faers_signal_probe_runs.pair_key COLLATE "C", faers_signal_probe_runs.checked_at DESC`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.signal_deltas AS
      WITH ordered AS (
        SELECT pair_key, checked_at, run_id, faers_last_updated, drug_generic_name, meddra_pt,
          secondary_condition_slug, pair_report_count, prr, ror_ci95_lower, signal_detected,
          LAG(faers_last_updated) OVER (PARTITION BY pair_key ORDER BY checked_at) AS prev_faers_last_updated,
          LAG(pair_report_count) OVER (PARTITION BY pair_key ORDER BY checked_at) AS prev_pair_report_count,
          LAG(prr) OVER (PARTITION BY pair_key ORDER BY checked_at) AS prev_prr,
          LAG(signal_detected) OVER (PARTITION BY pair_key ORDER BY checked_at) AS prev_signal_detected
        FROM ${SCHEMA}.faers_signal_probe_runs
      )
      SELECT *, pair_report_count - prev_pair_report_count AS report_count_delta,
        prr - prev_prr AS prr_delta
      FROM ordered
      WHERE prev_faers_last_updated IS NOT NULL
        AND (signal_detected IS DISTINCT FROM prev_signal_detected
          OR faers_last_updated IS DISTINCT FROM prev_faers_last_updated)`,
    `ALTER TABLE ${SCHEMA}.faers_signal_probe_runs SET (
      timescaledb.compress,
      timescaledb.compress_segmentby = 'pair_key',
      timescaledb.compress_orderby = 'checked_at DESC'
    )`,
    `SELECT add_compression_policy('${SCHEMA}.faers_signal_probe_runs', INTERVAL '60 days', if_not_exists => TRUE)`,
    `SELECT add_retention_policy('${SCHEMA}.faers_signal_probe_runs', INTERVAL '730 days', if_not_exists => TRUE)`,
    `CREATE OR REPLACE PROCEDURE ${SCHEMA}.refresh_recent_summary()
      LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $function$
      BEGIN
        CALL public.refresh_continuous_aggregate(
          '${SCHEMA}.weekly_faers_summary'::regclass,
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
    `GRANT SELECT, INSERT ON ${SCHEMA}.faers_signal_probe_runs TO ${WRITER}`,
    `GRANT SELECT ON ${SCHEMA}.weekly_faers_summary, ${SCHEMA}.latest_signal_status,
      ${SCHEMA}.signal_deltas TO ${WRITER}`,
  ];
}

export function validateManifest(doc) {
  assert.equal(doc?.schemaVersion, 1);
  assert.match(doc.runId, /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.ok(Number.isFinite(Date.parse(doc.checkedAt)));
  assert.match(doc.faers?.lastUpdated ?? "", /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(Number.isSafeInteger(doc.faers?.globalTotalReports) && doc.faers.globalTotalReports > 0);
  assert.match(doc.inventory?.inventorySha256 ?? "", /^[a-f0-9]{64}$/);
  assert.ok(Array.isArray(doc.records) && doc.records.length > 0 && doc.records.length <= 250);
  const keys = new Set();
  for (const record of doc.records) {
    assert.ok(record && typeof record === "object");
    assert.match(record.pairKey, /^[A-Z0-9][A-Za-z0-9 |_-]{1,350}$/);
    assert.equal(record.pairKey, `${record.drugGenericName}|${record.meddraPt}|${record.secondaryConditionSlug}`);
    assert.equal(typeof record.primarySuspectOnly, "boolean");
    assert.equal(record.primarySuspectOnly, true);
    for (const key of ["globalTotalReports", "drugTotalReports", "drugSeriousReports", "reactionTotalReports",
      "pairReportCount", "pairSeriousReports", "recent90dReports", "kbReferenceCount"]) {
      assert.ok(Number.isSafeInteger(record[key]) && record[key] >= 0, `${key} must be a non-negative integer`);
    }
    assert.ok(record.globalTotalReports > 0);
    assert.ok(record.pairSeriousReports <= record.pairReportCount);
    assert.equal(typeof record.needsReview, "boolean");
    assert.equal(typeof record.signalDetected, "boolean");
    assert.equal(typeof record.isKbReferenced, "boolean");
    assert.equal(typeof record.expectedSignal, "boolean");
    assert.equal(record.isKbReferenced, record.kbReferenceCount > 0);
    if (record.needsReview) assert.ok(typeof record.reviewReason === "string" && record.reviewReason.length > 0);
    const { metadataSha256, ...content } = record;
    assert.match(metadataSha256 ?? "", /^[a-f0-9]{64}$/);
    assert.equal(metadataSha256, hashObject(content), "record metadata hash mismatch");
    assert.ok(!keys.has(record.pairKey), "Duplicate manifest pair");
    keys.add(record.pairKey);
  }
  assert.equal(doc.records.length, keys.size);
  const withoutManifest = Object.fromEntries(Object.entries(doc).filter(([key]) => key !== "manifestSha256"));
  assert.equal(doc.manifestSha256, hashObject(withoutManifest), "Manifest hash mismatch");
  return doc;
}

export function recordRows(doc) {
  validateManifest(doc);
  return doc.records.map((record) => ({
    checked_at: doc.checkedAt,
    pair_key: record.pairKey,
    run_id: doc.runId,
    faers_last_updated: doc.faers.lastUpdated,
    drug_generic_name: record.drugGenericName,
    drug_class: record.drugClass,
    meddra_pt: record.meddraPt,
    secondary_condition_slug: record.secondaryConditionSlug,
    primary_suspect_only: record.primarySuspectOnly,
    global_total_reports: record.globalTotalReports,
    drug_total_reports: record.drugTotalReports,
    drug_serious_reports: record.drugSeriousReports,
    reaction_total_reports: record.reactionTotalReports,
    pair_report_count: record.pairReportCount,
    pair_serious_reports: record.pairSeriousReports,
    recent_90d_reports: record.recent90dReports,
    serious_share: record.seriousShare,
    prr: record.prr,
    ror: record.ror,
    ror_ci95_lower: record.rorCi95Lower,
    ror_ci95_upper: record.rorCi95Upper,
    chi_square: record.chiSquare,
    signal_detected: record.signalDetected,
    expected_signal: record.expectedSignal,
    is_kb_referenced: record.isKbReferenced,
    kb_reference_count: record.kbReferenceCount,
    needs_review: record.needsReview,
    review_reason: record.reviewReason,
    metadata_sha256: record.metadataSha256,
  }));
}

export async function applyManifest(db, doc, { warn = (message) => console.warn(message) } = {}) {
  const rows = recordRows(doc);
  await db.query("BEGIN");
  let active = true;
  try {
    await db.query("SELECT pg_advisory_xact_lock($1, $2)", [202612, 54]);
    const values = [];
    const tuples = rows.map((row, index) => {
      const start = index * COLUMNS.length;
      for (const column of COLUMNS) values.push(row[column]);
      return `(${COLUMNS.map((_, i) => `$${start + i + 1}`).join(",")})`;
    });
    await db.query(`INSERT INTO ${SCHEMA}.faers_signal_probe_runs (${COLUMNS.join(",")}) VALUES ${tuples.join(",")}
      ON CONFLICT (pair_key, checked_at) DO NOTHING`, values);
    await db.query("COMMIT");
    active = false;
  } catch (error) {
    if (active) await db.query("ROLLBACK").catch(() => undefined);
    throw new Error(`FAERS aggregate insert transaction failed (${error.code ?? "unknown"}); inspect before retry`);
  }
  try {
    await db.query(`CALL ${SCHEMA}.refresh_recent_summary()`);
  } catch (error) {
    if (error.code === "25001") warn("CAGG refresh skipped with SQLSTATE 25001 after commit; real-time aggregate remains available.");
    else throw new Error(`FAERS aggregate refresh failed (${error.code ?? "unknown"}) after insert commit`);
  }
  return { rows: rows.length, runId: doc.runId, insertCommitted: true };
}

function normalizeDbRow(row) {
  const result = { ...row };
  for (const key of ["global_total_reports", "drug_total_reports", "drug_serious_reports", "reaction_total_reports",
    "pair_report_count", "pair_serious_reports", "recent_90d_reports", "kb_reference_count"]) result[key] = Number(result[key]);
  for (const key of ["serious_share", "prr", "ror", "ror_ci95_lower", "ror_ci95_upper", "chi_square"]) {
    result[key] = result[key] === null ? null : Number(result[key]);
  }
  if (result.checked_at instanceof Date) result.checked_at = result.checked_at.toISOString();
  else result.checked_at = new Date(result.checked_at).toISOString();
  result.faers_last_updated = result.faers_last_updated instanceof Date
    ? result.faers_last_updated.toISOString().slice(0, 10)
    : String(result.faers_last_updated).slice(0, 10);
  return result;
}

export async function verifyManifest(db, doc) {
  const expected = recordRows(doc);
  const selected = COLUMNS.map((column) => column === "checked_at" ? "checked_at" :
    column === "faers_last_updated" ? "faers_last_updated" : column).join(",");
  const result = await db.query(`SELECT ${selected} FROM ${SCHEMA}.faers_signal_probe_runs
    WHERE run_id = $1::uuid
    ORDER BY faers_signal_probe_runs.pair_key COLLATE "C"`, [doc.runId]);
  assert.equal(result.rows.length, expected.length, "Stored FAERS row count differs from manifest");
  const actual = result.rows.map(normalizeDbRow);
  const normalizedExpected = expected.map((row) => {
    const out = { ...row };
    for (const key of ["global_total_reports", "drug_total_reports", "drug_serious_reports", "reaction_total_reports",
      "pair_report_count", "pair_serious_reports", "recent_90d_reports", "kb_reference_count"]) out[key] = Number(out[key]);
    return out;
  });
  assert.equal(canonical(actual), canonical(normalizedExpected), "Stored FAERS rows differ from manifest projection");
  return { status: "EXACT_DEV_PARITY", runId: doc.runId, records: expected.length,
    signals: expected.filter((x) => x.signal_detected).length,
    needsReview: expected.filter((x) => x.needs_review).length,
    lastUpdated: doc.faers.lastUpdated };
}

async function loadManifest() {
  const doc = JSON.parse(await fs.readFile(MANIFEST, "utf8"));
  return validateManifest(doc);
}
async function openWriter() {
  const raw = process.env.TIGER_AUTOMATION_NEW_DEV_URL ?? process.env.TIGER_AUTOMATION_DEV_URL;
  return new Client(parseDevConnection(raw));
}
async function setup() {
  const conn = getLabConnection(SERVICE, "verify");
  assertDevAdmin(SERVICE, conn);
  const ddl = ["BEGIN", "SELECT pg_advisory_xact_lock(202612, 54)", ...statements(), "COMMIT"].join(";\n");
  executeLabSql(conn, ddl);
  return { status: "SCHEMA_CREATED", schema: SCHEMA, service: SERVICE, project: "a7rfekzmk7" };
}
async function operate(mode) {
  const doc = await loadManifest();
  const db = await openWriter();
  await db.connect();
  try {
    if (mode === "apply") {
      const inserted = await applyManifest(db, doc);
      return { ...await verifyManifest(db, doc), ...inserted, environment: "DEV" };
    }
    await db.query("BEGIN READ ONLY");
    try {
      const result = await verifyManifest(db, doc);
      await db.query("ROLLBACK");
      return { ...result, environment: "DEV" };
    } catch (error) {
      await db.query("ROLLBACK").catch(() => undefined);
      throw error;
    }
  } finally {
    await db.end().catch(() => undefined);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, ...flags] = process.argv.slice(2);
  const valid = mode === "setup" ? flags.length === 1 && flags[0] === "--dev-write"
    : mode === "apply" ? flags.length === 1 && flags[0] === "--dev-write"
      : mode === "verify" ? flags.length === 0 : false;
  if (!valid) {
    console.error("Usage: setup --dev-write | apply --dev-write | verify");
    process.exitCode = 1;
  } else {
    try {
      const result = mode === "setup" ? await setup() : await operate(mode);
      console.log(JSON.stringify(result));
    } catch (error) {
      console.error(`FAERS DEV ${mode} failed: ${error.message}`);
      process.exitCode = 1;
    }
  }
}
