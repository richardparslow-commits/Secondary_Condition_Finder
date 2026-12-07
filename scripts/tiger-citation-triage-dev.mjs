#!/usr/bin/env node
/**
 * Isolated PubMed citation status archive for the designated Tiger DEV service.
 * "apply" accepts only the protected least-privilege DEV writer URL.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { Client } from "pg";
import { getLabConnection } from "./lib/tiger-lab-client.mjs";
import { parseDevConnection } from "./automation/tiger-evidence-dev.mjs";

const SERVICE = "lntiisvfhb";
const HOST = "lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com";
const SCHEMA = "scf_citation_triage_dev";
const WRITER = "scf_evidence_ci_writer";

export function assertDevAdmin(service, conn) {
  assert.equal(service, SERVICE);
  assert.equal(conn.PGHOST, HOST);
  assert.equal(conn.PGPORT, "30169");
  assert.equal(conn.PGDATABASE, "tsdb");
  assert.equal(conn.PGUSER, "tsdbadmin");
  assert.equal(conn.TIGER_LAB_ENDPOINT, "direct");
  assert.ok(conn.PGPASSWORD);
}

export function statements() {
  return [
    `CREATE SCHEMA IF NOT EXISTS ${SCHEMA}`,
    `CREATE TABLE IF NOT EXISTS ${SCHEMA}.pubmed_probe_runs (
      checked_at TIMESTAMPTZ NOT NULL,
      pmid BIGINT NOT NULL,
      run_id UUID NOT NULL,
      http_status SMALLINT NOT NULL,
      pubmed_found BOOLEAN NOT NULL,
      pub_types TEXT[] NOT NULL DEFAULT '{}',
      pubmed_retracted BOOLEAN NOT NULL DEFAULT FALSE,
      epmc_retracted BOOLEAN,
      epmc_open_access BOOLEAN NOT NULL DEFAULT FALSE,
      epmc_has_text_mined_terms BOOLEAN,
      epmc_in_epmc BOOLEAN NOT NULL DEFAULT FALSE,
      epmc_has_fulltext BOOLEAN NOT NULL DEFAULT FALSE,
      epmc_fulltext_url TEXT,
      disagreement BOOLEAN NOT NULL DEFAULT FALSE,
      needs_review BOOLEAN NOT NULL DEFAULT FALSE,
      title TEXT,
      journal TEXT,
      pub_year SMALLINT,
      metadata_sha256 TEXT NOT NULL CHECK(metadata_sha256 ~ '^[a-f0-9]{64}$'),
      PRIMARY KEY (pmid, checked_at)
    )`,
    `SELECT create_hypertable(
      '${SCHEMA}.pubmed_probe_runs',
      by_range('checked_at', INTERVAL '30 days'),
      if_not_exists => TRUE
    )`,
    `CREATE INDEX IF NOT EXISTS idx_pubmed_probe_flagged
      ON ${SCHEMA}.pubmed_probe_runs (checked_at DESC, pmid)
      WHERE pubmed_retracted OR COALESCE(epmc_retracted, FALSE)
        OR disagreement OR needs_review OR NOT pubmed_found`,
    `CREATE MATERIALIZED VIEW IF NOT EXISTS ${SCHEMA}.weekly_triage_summary
      WITH (timescaledb.continuous, timescaledb.materialized_only = false) AS
      SELECT time_bucket('7 days', checked_at) AS week_bucket,
        COUNT(DISTINCT pmid) AS distinct_pmids_checked,
        COUNT(*) FILTER (WHERE pubmed_retracted OR COALESCE(epmc_retracted, FALSE)) AS retracted_hits,
        COUNT(*) FILTER (WHERE disagreement) AS source_disagreements,
        COUNT(*) FILTER (WHERE NOT pubmed_found) AS missing_pmids,
        COUNT(*) FILTER (WHERE epmc_open_access AND epmc_has_fulltext) AS open_access_fulltext_hits
      FROM ${SCHEMA}.pubmed_probe_runs
      GROUP BY week_bucket
      WITH NO DATA`,
    `SELECT add_continuous_aggregate_policy(
      '${SCHEMA}.weekly_triage_summary',
      start_offset => INTERVAL '30 days',
      end_offset => INTERVAL '1 hour',
      schedule_interval => INTERVAL '1 day',
      if_not_exists => TRUE
    )`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.latest_citation_status AS
      SELECT DISTINCT ON (pmid) pmid, checked_at, run_id, pubmed_found,
        pubmed_retracted, epmc_retracted, disagreement, needs_review,
        epmc_open_access, epmc_has_text_mined_terms, epmc_in_epmc,
        epmc_has_fulltext, epmc_fulltext_url, pub_types, title, journal, pub_year
      FROM ${SCHEMA}.pubmed_probe_runs
      ORDER BY pmid, checked_at DESC`,
    `ALTER TABLE ${SCHEMA}.pubmed_probe_runs SET (
      timescaledb.compress,
      timescaledb.compress_segmentby = 'pmid',
      timescaledb.compress_orderby = 'checked_at DESC'
    )`,
    `SELECT add_compression_policy(
      '${SCHEMA}.pubmed_probe_runs', INTERVAL '60 days', if_not_exists => TRUE
    )`,
    `SELECT add_retention_policy(
      '${SCHEMA}.pubmed_probe_runs', INTERVAL '730 days', if_not_exists => TRUE
    )`,
    `CREATE OR REPLACE PROCEDURE ${SCHEMA}.refresh_recent_summary()
      LANGUAGE plpgsql SECURITY DEFINER
      SET search_path = pg_catalog
      AS $function$
      BEGIN
        CALL public.refresh_continuous_aggregate(
          '${SCHEMA}.weekly_triage_summary'::regclass,
          date_trunc('week', now() - INTERVAL '30 days'),
          date_trunc('week', now())
        );
      END
      $function#!/usr/bin/env node
/**
 * Isolated PubMed citation status archive for the designated Tiger DEV service.
 * "apply" accepts only the protected least-privilege DEV writer URL.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { Client } from "pg";
import { getLabConnection } from "./lib/tiger-lab-client.mjs";
import { parseDevConnection } from "./automation/tiger-evidence-dev.mjs";

const SERVICE = "lntiisvfhb";
const HOST = "lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com";
const SCHEMA = "scf_citation_triage_dev";
const WRITER = "scf_evidence_ci_writer";

export function assertDevAdmin(service, conn) {
  assert.equal(service, SERVICE);
  assert.equal(conn.PGHOST, HOST);
  assert.equal(conn.PGPORT, "30169");
  assert.equal(conn.PGDATABASE, "tsdb");
  assert.equal(conn.PGUSER, "tsdbadmin");
  assert.equal(conn.TIGER_LAB_ENDPOINT, "direct");
  assert.ok(conn.PGPASSWORD);
}

export function statements() {
  return [
    `CREATE SCHEMA IF NOT EXISTS ${SCHEMA}`,
    `CREATE TABLE IF NOT EXISTS ${SCHEMA}.pubmed_probe_runs (
      checked_at TIMESTAMPTZ NOT NULL,
      pmid BIGINT NOT NULL,
      run_id UUID NOT NULL,
      http_status SMALLINT NOT NULL,
      pubmed_found BOOLEAN NOT NULL,
      pub_types TEXT[] NOT NULL DEFAULT '{}',
      pubmed_retracted BOOLEAN NOT NULL DEFAULT FALSE,
      epmc_retracted BOOLEAN,
      epmc_open_access BOOLEAN NOT NULL DEFAULT FALSE,
      epmc_has_text_mined_terms BOOLEAN,
      epmc_in_epmc BOOLEAN NOT NULL DEFAULT FALSE,
      epmc_has_fulltext BOOLEAN NOT NULL DEFAULT FALSE,
      epmc_fulltext_url TEXT,
      disagreement BOOLEAN NOT NULL DEFAULT FALSE,
      needs_review BOOLEAN NOT NULL DEFAULT FALSE,
      title TEXT,
      journal TEXT,
      pub_year SMALLINT,
      metadata_sha256 TEXT NOT NULL CHECK(metadata_sha256 ~ '^[a-f0-9]{64}$'),
      PRIMARY KEY (pmid, checked_at)
    )`,
    `SELECT create_hypertable(
      '${SCHEMA}.pubmed_probe_runs',
      by_range('checked_at', INTERVAL '30 days'),
      if_not_exists => TRUE
    )`,
    `CREATE INDEX IF NOT EXISTS idx_pubmed_probe_flagged
      ON ${SCHEMA}.pubmed_probe_runs (checked_at DESC, pmid)
      WHERE pubmed_retracted OR COALESCE(epmc_retracted, FALSE)
        OR disagreement OR needs_review OR NOT pubmed_found`,
    `CREATE MATERIALIZED VIEW IF NOT EXISTS ${SCHEMA}.weekly_triage_summary
      WITH (timescaledb.continuous, timescaledb.materialized_only = false) AS
      SELECT time_bucket('7 days', checked_at) AS week_bucket,
        COUNT(DISTINCT pmid) AS distinct_pmids_checked,
        COUNT(*) FILTER (WHERE pubmed_retracted OR COALESCE(epmc_retracted, FALSE)) AS retracted_hits,
        COUNT(*) FILTER (WHERE disagreement) AS source_disagreements,
        COUNT(*) FILTER (WHERE NOT pubmed_found) AS missing_pmids,
        COUNT(*) FILTER (WHERE epmc_open_access AND epmc_has_fulltext) AS open_access_fulltext_hits
      FROM ${SCHEMA}.pubmed_probe_runs
      GROUP BY week_bucket
      WITH NO DATA`,
    `SELECT add_continuous_aggregate_policy(
      '${SCHEMA}.weekly_triage_summary',
      start_offset => INTERVAL '30 days',
      end_offset => INTERVAL '1 hour',
      schedule_interval => INTERVAL '1 day',
      if_not_exists => TRUE
    )`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.latest_citation_status AS
      SELECT DISTINCT ON (pmid) pmid, checked_at, run_id, pubmed_found,
        pubmed_retracted, epmc_retracted, disagreement, needs_review,
        epmc_open_access, epmc_has_text_mined_terms, epmc_in_epmc,
        epmc_has_fulltext, epmc_fulltext_url, pub_types, title, journal, pub_year
      FROM ${SCHEMA}.pubmed_probe_runs
      ORDER BY pmid, checked_at DESC`,
    `ALTER TABLE ${SCHEMA}.pubmed_probe_runs SET (
      timescaledb.compress,
      timescaledb.compress_segmentby = 'pmid',
      timescaledb.compress_orderby = 'checked_at DESC'
    )`,
    `SELECT add_compression_policy(
      '${SCHEMA}.pubmed_probe_runs', INTERVAL '60 days', if_not_exists => TRUE
    )`,
    `SELECT add_retention_policy(
      '${SCHEMA}.pubmed_probe_runs', INTERVAL '730 days', if_not_exists => TRUE
    )`,
,
    `REVOKE ALL ON PROCEDURE ${SCHEMA}.refresh_recent_summary() FROM PUBLIC`,
    `GRANT EXECUTE ON PROCEDURE ${SCHEMA}.refresh_recent_summary() TO ${WRITER}`,
    `REVOKE ALL ON SCHEMA ${SCHEMA} FROM PUBLIC`,
    `REVOKE ALL ON ALL TABLES IN SCHEMA ${SCHEMA} FROM PUBLIC`,
    `GRANT USAGE ON SCHEMA ${SCHEMA} TO ${WRITER}`,
    `GRANT SELECT, INSERT ON ${SCHEMA}.pubmed_probe_runs TO ${WRITER}`,
    `GRANT SELECT ON ${SCHEMA}.weekly_triage_summary, ${SCHEMA}.latest_citation_status TO ${WRITER}`,
  ];
}

function validateManifest(manifest) {
  assert.equal(manifest.schemaVersion, 1);
  assert.match(manifest.runId, /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.ok(Number.isFinite(Date.parse(manifest.checkedAt)));
  assert.ok(Array.isArray(manifest.records) && manifest.records.length > 0);
  const seen = new Set();
  for (const row of manifest.records) {
    assert.match(String(row.pmid), /^\d{4,9}$/);
    assert.ok(!seen.has(String(row.pmid)), "manifest contains duplicate PMIDs");
    seen.add(String(row.pmid));
    assert.match(row.metadataSha256, /^[a-f0-9]{64}$/);
    assert.ok(Array.isArray(row.pubTypes));
    assert.ok(Number.isInteger(row.pubYear) || row.pubYear === null);
    assert.equal(row.needsReview, !row.pubmedFound || !row.epmcFound || row.epmcRetracted === null || row.disagreement);
  }
  return manifest;
}

function recordRows(manifest) {
  return manifest.records.map((row) => ({
    checked_at: manifest.checkedAt,
    pmid: row.pmid,
    run_id: manifest.runId,
    http_status: 200,
    pubmed_found: row.pubmedFound,
    pub_types: row.pubTypes,
    pubmed_retracted: row.pubmedRetracted,
    epmc_retracted: row.epmcRetracted,
    epmc_open_access: row.epmcOpenAccess,
    epmc_has_text_mined_terms: row.epmcHasTextMinedTerms,
    epmc_in_epmc: row.epmcInEpmc,
    epmc_has_fulltext: row.epmcOpenAccess && Boolean(row.fullTextUrl),
    epmc_fulltext_url: row.fullTextUrl,
    disagreement: row.disagreement,
    needs_review: row.needsReview,
    title: row.title,
    journal: row.journal,
    pub_year: row.pubYear,
    metadata_sha256: row.metadataSha256,
  }));
}

async function open(mode) {
  if (mode === "setup") {
    const connection = getLabConnection(SERVICE, "verify");
    assertDevAdmin(SERVICE, connection);
    return new Client({
      host: HOST, port: 30169, database: "tsdb", user: connection.PGUSER,
      password: connection.PGPASSWORD, ssl: { rejectUnauthorized: true },
      connectionTimeoutMillis: 8000, query_timeout: 30000,
      application_name: "scf_citation_triage_dev_setup",
    });
  }
  const raw = process.env.TIGER_AUTOMATION_DEV_URL;
  assert.ok(raw, "TIGER_AUTOMATION_DEV_URL must be supplied by the protected DEV environment");
  const config = parseDevConnection(raw);
  assert.equal(config.host, HOST, "Citation triage refuses a non-designated Tiger host");
  assert.equal(String(config.port), "30169");
  assert.equal(config.database, "tsdb");
  assert.equal(config.user, WRITER, "Only the existing least-privilege DEV writer may apply or verify");
  config.application_name = "scf_citation_triage_dev";
  return new Client(config);
}

async function setupSchema(db) {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL lock_timeout = '4s'");
    await db.query("SELECT pg_advisory_xact_lock(202612, 7)");
    for (const sql of statements()) await db.query(sql);
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
}

async function applyManifest(db, manifest) {
  const columns = [
    ["checked_at", "timestamptz"], ["pmid", "bigint"], ["run_id", "uuid"],
    ["http_status", "smallint"], ["pubmed_found", "boolean"], ["pub_types", "text[]"],
    ["pubmed_retracted", "boolean"], ["epmc_retracted", "boolean"],
    ["epmc_open_access", "boolean"], ["epmc_has_text_mined_terms", "boolean"],
    ["epmc_in_epmc", "boolean"], ["epmc_has_fulltext", "boolean"],
    ["epmc_fulltext_url", "text"], ["disagreement", "boolean"],
    ["needs_review", "boolean"], ["title", "text"], ["journal", "text"],
    ["pub_year", "smallint"], ["metadata_sha256", "text"],
  ];
  const names = columns.map(([name]) => name);
  const recordset = columns.map(([name, type]) => `${name} ${type}`).join(", ");
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL lock_timeout = '4s'");
    await db.query(
      `INSERT INTO ${SCHEMA}.pubmed_probe_runs (${names.join(",")})
       SELECT ${names.map((name) => `x.${name}`).join(",")}
       FROM jsonb_to_recordset($1::jsonb) AS x(${recordset})
       ON CONFLICT (pmid, checked_at) DO NOTHING`,
      [JSON.stringify(recordRows(manifest))],
    );
    await db.query(`CALL ${SCHEMA}.refresh_recent_summary()`);
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
}

async function verifyManifest(db, manifest) {
  await db.query("BEGIN READ ONLY");
  try {
    const actual = await db.query(
      `SELECT pmid::text AS pmid, metadata_sha256 AS "metadataSha256"
       FROM ${SCHEMA}.pubmed_probe_runs
       WHERE run_id = $1::uuid ORDER BY pmid`,
      [manifest.runId],
    );
    const expected = recordRows(manifest).map((row) => ({
      pmid: String(row.pmid), metadataSha256: row.metadata_sha256,
    })).sort((a, b) => a.pmid.localeCompare(b.pmid, "en", { numeric: true }));
    assert.deepEqual(actual.rows, expected, "Tiger DEV rows do not match the manifest");
    const summary = await db.query(
      `SELECT week_bucket, distinct_pmids_checked, retracted_hits,
        source_disagreements, missing_pmids, open_access_fulltext_hits
       FROM ${SCHEMA}.weekly_triage_summary
       WHERE week_bucket <= date_trunc('week', $1::timestamptz)
       ORDER BY week_bucket DESC LIMIT 1`,
      [manifest.checkedAt],
    );
    return { insertedOrVerifiedRows: actual.rowCount, weeklyAggregateRows: summary.rowCount };
  } finally {
    await db.query("ROLLBACK");
  }
}

function triageSummary(manifest) {
  return {
    status: "VERIFIED",
    environment: "DEV",
    service: SERVICE,
    runId: manifest.runId,
    checkedAt: manifest.checkedAt,
    uniqueUrls: manifest.inventory.uniqueUrlCount,
    pmidsChecked: manifest.records.length,
    newlyRetractedOrRetracted: manifest.records
      .filter((row) => row.pubmedRetracted || row.epmcRetracted === true)
      .map(({ pmid, title, pubTypes, epmcRetracted }) => ({ pmid, title, pubTypes, epmcRetracted })),
    missingPmids: manifest.records
      .filter((row) => !row.pubmedFound)
      .map(({ pmid }) => pmid),
    needsReview: manifest.records
      .filter((row) => row.needsReview)
      .map(({ pmid, disagreement, epmcFound }) => ({ pmid, disagreement, epmcFound })),
    openAccessFullText: manifest.records
      .filter((row) => row.epmcOpenAccess && row.fullTextUrl)
      .map(({ pmid, title, fullTextUrl }) => ({ pmid, title, fullTextUrl })),
  };
}

async function main() {
  const mode = process.argv[2];
  assert.ok(["setup", "apply", "verify"].includes(mode), "Usage: tiger-citation-triage-dev.mjs setup --dev-write | apply --dev-write | verify");
  if (mode !== "verify") assert.ok(process.argv.includes("--dev-write"), "Mutating modes require --dev-write");
  const manifestPath = process.env.SCF_CITATION_TRIAGE_MANIFEST;
  if (mode !== "setup") assert.ok(manifestPath, "SCF_CITATION_TRIAGE_MANIFEST must point to a collected manifest");
  const manifest = mode === "setup" ? null : validateManifest(JSON.parse(fs.readFileSync(manifestPath, "utf8")));
  const db = await open(mode);
  await db.connect();
  try {
    if (mode === "setup") {
      await setupSchema(db);
      console.log(JSON.stringify({ status: "SCHEMA_READY", environment: "DEV", service: SERVICE, schema: SCHEMA }, null, 2));
    } else {
      if (mode === "apply") await applyManifest(db, manifest);
      const parity = await verifyManifest(db, manifest);
      console.log(JSON.stringify({ ...triageSummary(manifest), ...parity }, null, 2));
    }
  } finally {
    await db.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(JSON.stringify({ status: "FAIL", error: error.message }, null, 2));
    process.exitCode = 1;
  });
}

export { validateManifest, recordRows, triageSummary };
