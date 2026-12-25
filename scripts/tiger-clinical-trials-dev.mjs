#!/usr/bin/env node
/** DEV-only append-only loader and verifier for ClinicalTrials.gov VA/DoD/NIH studies. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { getLabConnection } from "./lib/tiger-lab-client.mjs";
import { dateWithinWindow } from "./lib/clinical-trials-collect.mjs";
import { crossReferenceClinicalTrialsWithKb } from "./lib/clinical-trials-kb-crossref.mjs";

const SERVICE = "lntiisvfhb";
const HOST = "lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com";
const SCHEMA = "scf_clinical_trials_dev";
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
    `CREATE TABLE IF NOT EXISTS ${SCHEMA}.clinical_trial_probe_runs (
      checked_at TIMESTAMPTZ NOT NULL,
      nct_id TEXT NOT NULL CHECK (nct_id ~ '^NCT[0-9]{8}$'),
      run_id UUID NOT NULL,
      brief_title TEXT NOT NULL,
      overall_status TEXT NOT NULL,
      study_type TEXT NOT NULL,
      phases TEXT[] NOT NULL DEFAULT '{}',
      lead_sponsor_name TEXT NOT NULL,
      lead_sponsor_class TEXT NOT NULL,
      sponsor_agency TEXT NOT NULL,
      topic_domains TEXT[] NOT NULL DEFAULT '{}',
      conditions TEXT[] NOT NULL DEFAULT '{}',
      matched_kb_conditions TEXT[] NOT NULL DEFAULT '{}',
      start_date DATE,
      primary_completion_date DATE,
      completion_date DATE,
      results_first_post_date DATE,
      last_update_post_date DATE,
      has_results BOOLEAN NOT NULL DEFAULT FALSE,
      is_active BOOLEAN NOT NULL DEFAULT FALSE,
      recently_resulted BOOLEAN NOT NULL DEFAULT FALSE,
      reference_pmids TEXT[] NOT NULL DEFAULT '{}',
      result_pmids TEXT[] NOT NULL DEFAULT '{}',
      untracked_result_pmids TEXT[] NOT NULL DEFAULT '{}',
      study_url TEXT NOT NULL,
      needs_review BOOLEAN NOT NULL DEFAULT FALSE,
      review_reasons TEXT[] NOT NULL DEFAULT '{}',
      metadata_sha256 TEXT NOT NULL CHECK (metadata_sha256 ~ '^[a-f0-9]{64}$'),
      PRIMARY KEY (nct_id, checked_at)
    )`,
    `SELECT create_hypertable(
      '${SCHEMA}.clinical_trial_probe_runs',
      by_range('checked_at', INTERVAL '30 days'),
      if_not_exists => TRUE
    )`,
    `CREATE INDEX IF NOT EXISTS idx_ctgov_dev_flagged
      ON ${SCHEMA}.clinical_trial_probe_runs (checked_at DESC, results_first_post_date DESC, nct_id)
      WHERE needs_review OR recently_resulted`,
    `CREATE INDEX IF NOT EXISTS idx_ctgov_dev_sponsor_status
      ON ${SCHEMA}.clinical_trial_probe_runs (sponsor_agency, overall_status, checked_at DESC)`,
    `CREATE MATERIALIZED VIEW IF NOT EXISTS ${SCHEMA}.weekly_clinical_trials_summary
      WITH (timescaledb.continuous, timescaledb.materialized_only = false) AS
      SELECT time_bucket('7 days', checked_at) AS week_bucket,
        COUNT(DISTINCT nct_id) AS distinct_studies_checked,
        COUNT(*) FILTER (WHERE sponsor_agency = 'VA') AS va_study_hits,
        COUNT(*) FILTER (WHERE sponsor_agency = 'DOD') AS dod_study_hits,
        COUNT(*) FILTER (WHERE sponsor_agency = 'NIH') AS nih_study_hits,
        COUNT(*) FILTER (WHERE is_active) AS active_study_hits,
        COUNT(*) FILTER (WHERE has_results) AS with_results_hits,
        COUNT(*) FILTER (WHERE recently_resulted) AS recently_resulted_hits,
        COUNT(*) FILTER (WHERE array_length(matched_kb_conditions, 1) > 0) AS kb_matched_hits,
        COUNT(*) FILTER (WHERE needs_review) AS needs_review_hits
      FROM ${SCHEMA}.clinical_trial_probe_runs
      GROUP BY week_bucket
      WITH NO DATA`,
    `SELECT add_continuous_aggregate_policy(
      '${SCHEMA}.weekly_clinical_trials_summary',
      start_offset => INTERVAL '30 days',
      end_offset => INTERVAL '1 hour',
      schedule_interval => INTERVAL '1 day',
      if_not_exists => TRUE
    )`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.latest_clinical_trial_status AS
      SELECT DISTINCT ON (clinical_trial_probe_runs.nct_id COLLATE "C")
        clinical_trial_probe_runs.nct_id,
        clinical_trial_probe_runs.checked_at,
        clinical_trial_probe_runs.run_id,
        clinical_trial_probe_runs.brief_title,
        clinical_trial_probe_runs.overall_status,
        clinical_trial_probe_runs.study_type,
        clinical_trial_probe_runs.phases,
        clinical_trial_probe_runs.lead_sponsor_name,
        clinical_trial_probe_runs.lead_sponsor_class,
        clinical_trial_probe_runs.sponsor_agency,
        clinical_trial_probe_runs.topic_domains,
        clinical_trial_probe_runs.conditions,
        clinical_trial_probe_runs.matched_kb_conditions,
        clinical_trial_probe_runs.start_date,
        clinical_trial_probe_runs.primary_completion_date,
        clinical_trial_probe_runs.completion_date,
        clinical_trial_probe_runs.results_first_post_date,
        clinical_trial_probe_runs.last_update_post_date,
        clinical_trial_probe_runs.has_results,
        clinical_trial_probe_runs.is_active,
        clinical_trial_probe_runs.recently_resulted,
        clinical_trial_probe_runs.reference_pmids,
        clinical_trial_probe_runs.result_pmids,
        clinical_trial_probe_runs.untracked_result_pmids,
        clinical_trial_probe_runs.study_url,
        clinical_trial_probe_runs.needs_review,
        clinical_trial_probe_runs.review_reasons,
        clinical_trial_probe_runs.metadata_sha256
      FROM ${SCHEMA}.clinical_trial_probe_runs AS clinical_trial_probe_runs
      ORDER BY clinical_trial_probe_runs.nct_id COLLATE "C",
        clinical_trial_probe_runs.checked_at DESC`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.recent_resulted_trials AS
      SELECT nct_id, brief_title, sponsor_agency, lead_sponsor_name, overall_status,
        topic_domains, matched_kb_conditions, results_first_post_date,
        result_pmids, untracked_result_pmids, review_reasons, study_url, checked_at
      FROM ${SCHEMA}.latest_clinical_trial_status
      WHERE has_results AND recently_resulted
      ORDER BY results_first_post_date DESC NULLS LAST, nct_id COLLATE "C"`,
    `ALTER TABLE ${SCHEMA}.clinical_trial_probe_runs SET (
      timescaledb.compress,
      timescaledb.compress_segmentby = 'sponsor_agency, nct_id',
      timescaledb.compress_orderby = 'checked_at DESC'
    )`,
    `SELECT add_compression_policy(
      '${SCHEMA}.clinical_trial_probe_runs', INTERVAL '60 days', if_not_exists => TRUE
    )`,
    `SELECT add_retention_policy(
      '${SCHEMA}.clinical_trial_probe_runs', INTERVAL '730 days', if_not_exists => TRUE
    )`,
    `CREATE OR REPLACE PROCEDURE ${SCHEMA}.refresh_recent_summary()
      LANGUAGE plpgsql SECURITY DEFINER
      SET search_path = pg_catalog
      AS $function$
      BEGIN
        CALL public.refresh_continuous_aggregate(
          '${SCHEMA}.weekly_clinical_trials_summary'::regclass,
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
    `GRANT SELECT, INSERT ON ${SCHEMA}.clinical_trial_probe_runs TO ${WRITER}`,
    `GRANT SELECT ON ${SCHEMA}.weekly_clinical_trials_summary,
      ${SCHEMA}.latest_clinical_trial_status, ${SCHEMA}.recent_resulted_trials TO ${WRITER}`,
  ];
}

export function validateManifest(doc) {
  assert.equal(doc.schemaVersion, 1);
  assert.ok(Number.isFinite(Date.parse(doc.checkedAt)));
  assert.match(doc.sinceDate ?? "", /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(Number.isInteger(doc.lookbackDays) && doc.lookbackDays >= 1 && doc.lookbackDays <= 730);
  assert.match(doc.runId, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.match(doc.inventory?.inventorySha256 ?? "", /^[a-f0-9]{64}$/);
  assert.ok(Array.isArray(doc.records));

  const checkedDate = new Date(doc.checkedAt).toISOString().slice(0, 10);
  const seen = new Set();
  for (const row of doc.records) {
    assert.match(row.nctId, /^NCT\d{8}$/);
    assert.ok(!seen.has(row.nctId), "manifest contains duplicate NCT IDs");
    seen.add(row.nctId);
    assert.match(row.metadataSha256, /^[a-f0-9]{64}$/);
    const metadata = Object.fromEntries(Object.entries(row).filter(([name]) => name !== "metadataSha256"));
    assert.equal(row.metadataSha256, hashObject(metadata), "record metadata hash mismatch");
    assert.equal(
      row.recentlyResulted,
      Boolean(row.hasResults && dateWithinWindow(row.resultsFirstPostDate, checkedDate, doc.lookbackDays)),
    );
    assert.equal(row.needsReview, row.reviewReasons.length > 0);
  }
  return doc;
}

/**
 * Read-only cross-reference of one collected ClinicalTrials.gov probe manifest
 * against the published knowledge base and the condition catalog.
 */
export function kbCrossReferenceForManifest(doc, options = {}) {
  assert.ok(Array.isArray(doc?.records) && doc.records.length > 0, "manifest records are required for the KB cross-reference");
  return {
    runId: doc.runId,
    checkedAt: doc.checkedAt,
    sinceDate: doc.sinceDate,
    ...crossReferenceClinicalTrialsWithKb(doc.records, options),
  };
}

/**
 * Markdown review-queue lines for the maintained human-review issue.
 *
 * Each flagged study keeps the established shape and gains the compact
 * cross-reference status: `| catalog: N | co-listed KB pairs: M | verified result links: P | symptom context: S`.
 */
export function reviewQueueLines(studies, kbCrossReference, { limit = 20 } = {}) {
  const rows = Array.isArray(studies) ? studies : [];
  if (rows.length === 0) return ["- none"];
  const byNct = new Map((kbCrossReference?.studies ?? []).map((entry) => [entry.nctId, entry]));
  return rows.slice(0, limit).map((row) => {
    const entry = byNct.get(row.nctId);
    const coverage = entry
      ? ` | catalog: ${entry.matchedConditionIds.length} | co-listed KB pairs: ${entry.kbEdgeCount} | verified result links: ${entry.verifiedTrialResultPmids.length} | symptom context: ${entry.reviewedSymptomContextEdges.length}`
      : "";
    const reasons = (row.reviewReasons ?? []).map((reason) => ({ "pre-pubmed-results": "no-registry-result-link", "untracked-result-pmids": "untracked-registry-links" })[reason] ?? reason);
    return `- ${row.nctId} (${row.sponsorAgency}, results ${row.resultsFirstPostDate ?? "n/a"}): ${reasons.join(", ")}${coverage}`;
  });
}

export function recordRows(doc) {
  return doc.records.map((row) => ({
    checked_at: doc.checkedAt,
    nct_id: row.nctId,
    run_id: doc.runId,
    brief_title: row.briefTitle,
    overall_status: row.overallStatus,
    study_type: row.studyType,
    phases: row.phases,
    lead_sponsor_name: row.leadSponsorName,
    lead_sponsor_class: row.leadSponsorClass,
    sponsor_agency: row.sponsorAgency,
    topic_domains: row.topicDomains,
    conditions: row.conditions,
    matched_kb_conditions: row.matchedKbConditions,
    start_date: row.startDate,
    primary_completion_date: row.primaryCompletionDate,
    completion_date: row.completionDate,
    results_first_post_date: row.resultsFirstPostDate,
    last_update_post_date: row.lastUpdatePostDate,
    has_results: row.hasResults,
    is_active: row.isActive,
    recently_resulted: row.recentlyResulted,
    reference_pmids: row.referencePmids,
    result_pmids: row.resultPmids,
    untracked_result_pmids: row.untrackedResultPmids,
    study_url: row.studyUrl,
    needs_review: row.needsReview,
    review_reasons: row.reviewReasons,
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
      application_name: "scf_clinical_trials_dev_setup",
    });
  }
  const raw = process.env.TIGER_AUTOMATION_DEV_URL;
  assert.ok(raw, "TIGER_AUTOMATION_DEV_URL must be provided by the protected DEV environment");
  const { parseDevConnection } = await import("./automation/tiger-evidence-dev.mjs");
  const config = parseDevConnection(raw);
  assert.equal(config.host, HOST, "ClinicalTrials loader refuses a non-designated DEV host");
  assert.equal(String(config.port), "30169");
  assert.equal(config.database, "tsdb");
  assert.equal(config.user, WRITER, "Only the least-privilege DEV writer may apply or verify");
  config.application_name = "scf_clinical_trials_dev";
  return new Client(config);
}

async function setupSchema(db) {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL lock_timeout = '4s'");
    await db.query("SELECT pg_advisory_xact_lock(202612, 42)");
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
    ["nct_id", "text"],
    ["run_id", "uuid"],
    ["brief_title", "text"],
    ["overall_status", "text"],
    ["study_type", "text"],
    ["phases", "text[]"],
    ["lead_sponsor_name", "text"],
    ["lead_sponsor_class", "text"],
    ["sponsor_agency", "text"],
    ["topic_domains", "text[]"],
    ["conditions", "text[]"],
    ["matched_kb_conditions", "text[]"],
    ["start_date", "date"],
    ["primary_completion_date", "date"],
    ["completion_date", "date"],
    ["results_first_post_date", "date"],
    ["last_update_post_date", "date"],
    ["has_results", "boolean"],
    ["is_active", "boolean"],
    ["recently_resulted", "boolean"],
    ["reference_pmids", "text[]"],
    ["result_pmids", "text[]"],
    ["untracked_result_pmids", "text[]"],
    ["study_url", "text"],
    ["needs_review", "boolean"],
    ["review_reasons", "text[]"],
    ["metadata_sha256", "text"],
  ];
  const names = columns.map(([name]) => name);
  const typeList = columns.map(([name, type]) => `${name} ${type}`).join(", ");
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL lock_timeout = '4s'");
    if (doc.records.length > 0) {
      await db.query(
        `INSERT INTO ${SCHEMA}.clinical_trial_probe_runs (${names.join(",")})
         SELECT ${names.map((name) => `x.${name}`).join(",")}
         FROM jsonb_to_recordset($1::jsonb) AS x(${typeList})
         ON CONFLICT (nct_id, checked_at) DO NOTHING`,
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
      `SELECT clinical_trial_probe_runs.nct_id AS "nctId",
        clinical_trial_probe_runs.checked_at::text AS "checkedAt",
        clinical_trial_probe_runs.run_id AS "runId",
        clinical_trial_probe_runs.brief_title AS "briefTitle",
        clinical_trial_probe_runs.overall_status AS "overallStatus",
        clinical_trial_probe_runs.study_type AS "studyType",
        clinical_trial_probe_runs.phases AS phases,
        clinical_trial_probe_runs.lead_sponsor_name AS "leadSponsorName",
        clinical_trial_probe_runs.lead_sponsor_class AS "leadSponsorClass",
        clinical_trial_probe_runs.sponsor_agency AS "sponsorAgency",
        clinical_trial_probe_runs.topic_domains AS "topicDomains",
        clinical_trial_probe_runs.conditions AS conditions,
        clinical_trial_probe_runs.matched_kb_conditions AS "matchedKbConditions",
        clinical_trial_probe_runs.start_date::text AS "startDate",
        clinical_trial_probe_runs.primary_completion_date::text AS "primaryCompletionDate",
        clinical_trial_probe_runs.completion_date::text AS "completionDate",
        clinical_trial_probe_runs.results_first_post_date::text AS "resultsFirstPostDate",
        clinical_trial_probe_runs.last_update_post_date::text AS "lastUpdatePostDate",
        clinical_trial_probe_runs.has_results AS "hasResults",
        clinical_trial_probe_runs.is_active AS "isActive",
        clinical_trial_probe_runs.recently_resulted AS "recentlyResulted",
        clinical_trial_probe_runs.reference_pmids AS "referencePmids",
        clinical_trial_probe_runs.result_pmids AS "resultPmids",
        clinical_trial_probe_runs.untracked_result_pmids AS "untrackedResultPmids",
        clinical_trial_probe_runs.study_url AS "studyUrl",
        clinical_trial_probe_runs.needs_review AS "needsReview",
        clinical_trial_probe_runs.review_reasons AS "reviewReasons",
        clinical_trial_probe_runs.metadata_sha256 AS "metadataSha256"
       FROM ${SCHEMA}.clinical_trial_probe_runs AS clinical_trial_probe_runs
       WHERE clinical_trial_probe_runs.run_id = $1::uuid
       ORDER BY clinical_trial_probe_runs.last_update_post_date DESC NULLS LAST,
         clinical_trial_probe_runs.nct_id COLLATE "C"`,
      [doc.runId],
    );

    const expected = doc.records.map((row) => ({
      nctId: row.nctId,
      checkedAt: new Date(doc.checkedAt).toISOString(),
      runId: doc.runId,
      briefTitle: row.briefTitle,
      overallStatus: row.overallStatus,
      studyType: row.studyType,
      phases: row.phases,
      leadSponsorName: row.leadSponsorName,
      leadSponsorClass: row.leadSponsorClass,
      sponsorAgency: row.sponsorAgency,
      topicDomains: row.topicDomains,
      conditions: row.conditions,
      matchedKbConditions: row.matchedKbConditions,
      startDate: row.startDate,
      primaryCompletionDate: row.primaryCompletionDate,
      completionDate: row.completionDate,
      resultsFirstPostDate: row.resultsFirstPostDate,
      lastUpdatePostDate: row.lastUpdatePostDate,
      hasResults: row.hasResults,
      isActive: row.isActive,
      recentlyResulted: row.recentlyResulted,
      referencePmids: row.referencePmids,
      resultPmids: row.resultPmids,
      untrackedResultPmids: row.untrackedResultPmids,
      studyUrl: row.studyUrl,
      needsReview: row.needsReview,
      reviewReasons: row.reviewReasons,
      metadataSha256: row.metadataSha256,
    })).sort((a, b) =>
      String(b.lastUpdatePostDate ?? "").localeCompare(String(a.lastUpdatePostDate ?? ""), "en") ||
      (a.nctId < b.nctId ? -1 : a.nctId > b.nctId ? 1 : 0)
    );

    const normalizedRows = actual.rows.map((row) => ({
      ...row,
      checkedAt: new Date(row.checkedAt).toISOString(),
    }));
    assert.deepEqual(normalizedRows, expected, "Tiger DEV rows differ from the verified ClinicalTrials.gov manifest");

    const summary = await db.query(
      `SELECT week_bucket, distinct_studies_checked, va_study_hits, dod_study_hits, nih_study_hits,
        active_study_hits, with_results_hits, recently_resulted_hits, kb_matched_hits, needs_review_hits
       FROM ${SCHEMA}.weekly_clinical_trials_summary
       WHERE week_bucket = time_bucket('7 days', $1::timestamptz)`,
      [doc.checkedAt],
    );

    return {
      status: "EXACT_DEV_MANIFEST_PARITY",
      runId: doc.runId,
      checkedAt: doc.checkedAt,
      sinceDate: doc.sinceDate,
      studyRows: actual.rows.length,
      vaSponsored: doc.records.filter((row) => row.sponsorAgency === "VA").length,
      dodSponsored: doc.records.filter((row) => row.sponsorAgency === "DOD").length,
      nihSponsored: doc.records.filter((row) => row.sponsorAgency === "NIH").length,
      recentlyResulted: doc.records.filter((row) => row.recentlyResulted).length,
      reviewRequired: doc.records.filter((row) => row.needsReview).length,
      summary: summary.rows,
    };
  } finally {
    await db.query("COMMIT");
  }
}

async function loadManifest() {
  const path = process.env.CLINICAL_TRIALS_MANIFEST;
  assert.ok(path, "CLINICAL_TRIALS_MANIFEST must name the collected JSON manifest");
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
    console.log(JSON.stringify({ ...probe, kbCrossReference: kbCrossReferenceForManifest(doc) }, null, 2));
  } finally {
    await db.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`ClinicalTrials DEV pipeline failed: ${error.message}`);
    process.exitCode = 1;
  });
}
