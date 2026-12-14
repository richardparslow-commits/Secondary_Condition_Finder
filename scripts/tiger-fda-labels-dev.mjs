#!/usr/bin/env node
/** DEV-only append-only loader and verifier for DailyMed & openFDA Drug Label digests. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { getLabConnection } from "./lib/tiger-lab-client.mjs";
import { crossReferenceFdaLabelsWithKb } from "./lib/fda-labels-kb-crossref.mjs";

const SERVICE = "lntiisvfhb";
const HOST = "lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com";
const SCHEMA = "scf_fda_labels_dev";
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
    `CREATE TABLE IF NOT EXISTS ${SCHEMA}.fda_label_probe_runs (
      checked_at TIMESTAMPTZ NOT NULL,
      drug_generic_name TEXT NOT NULL,
      run_id UUID NOT NULL,
      base_ingredient_name TEXT NOT NULL,
      cohort_drug_class TEXT NOT NULL,
      dailymed_set_id TEXT,
      dailymed_title TEXT,
      dailymed_published_date DATE,
      dailymed_spl_version INTEGER,
      dailymed_spl_count INTEGER NOT NULL DEFAULT 0,
      dailymed_history_versions INTEGER NOT NULL DEFAULT 0,
      openfda_set_id TEXT,
      openfda_effective_time DATE,
      openfda_spl_version INTEGER,
      openfda_last_updated DATE,
      openfda_label_count INTEGER NOT NULL DEFAULT 0,
      label_currency_lag_days INTEGER NOT NULL DEFAULT 0,
      has_boxed_warning BOOLEAN NOT NULL DEFAULT FALSE,
      boxed_warning_cohort_match BOOLEAN NOT NULL DEFAULT FALSE,
      boxed_warning_sha256 TEXT CHECK (boxed_warning_sha256 IS NULL OR boxed_warning_sha256 ~ '^[a-f0-9]{64}$'),
      warnings_sha256 TEXT CHECK (warnings_sha256 IS NULL OR warnings_sha256 ~ '^[a-f0-9]{64}$'),
      adverse_reactions_sha256 TEXT CHECK (adverse_reactions_sha256 IS NULL OR adverse_reactions_sha256 ~ '^[a-f0-9]{64}$'),
      drug_interactions_sha256 TEXT CHECK (drug_interactions_sha256 IS NULL OR drug_interactions_sha256 ~ '^[a-f0-9]{64}$'),
      labeled_cohort_pairs TEXT[] NOT NULL DEFAULT '{}',
      unlabeled_cohort_pairs TEXT[] NOT NULL DEFAULT '{}',
      needs_review BOOLEAN NOT NULL DEFAULT FALSE,
      review_reasons TEXT[] NOT NULL DEFAULT '{}',
      metadata_sha256 TEXT NOT NULL CHECK (metadata_sha256 ~ '^[a-f0-9]{64}$'),
      PRIMARY KEY (drug_generic_name, checked_at)
    )`,
    `SELECT create_hypertable(
      '${SCHEMA}.fda_label_probe_runs',
      by_range('checked_at', INTERVAL '30 days'),
      if_not_exists => TRUE
    )`,
    `CREATE INDEX IF NOT EXISTS idx_fda_labels_dev_flagged
      ON ${SCHEMA}.fda_label_probe_runs (checked_at DESC, drug_generic_name)
      WHERE needs_review OR has_boxed_warning OR label_currency_lag_days > 30`,
    `CREATE INDEX IF NOT EXISTS idx_fda_labels_dev_ingredient
      ON ${SCHEMA}.fda_label_probe_runs (base_ingredient_name, checked_at DESC)`,
    `CREATE MATERIALIZED VIEW IF NOT EXISTS ${SCHEMA}.weekly_fda_label_summary
      WITH (timescaledb.continuous, timescaledb.materialized_only = false) AS
      SELECT time_bucket('7 days', checked_at) AS week_bucket,
        COUNT(DISTINCT drug_generic_name) AS distinct_drugs_checked,
        COUNT(*) FILTER (WHERE dailymed_set_id IS NOT NULL) AS dailymed_matched_hits,
        COUNT(*) FILTER (WHERE openfda_set_id IS NOT NULL) AS openfda_matched_hits,
        COUNT(*) FILTER (WHERE has_boxed_warning) AS boxed_warning_hits,
        COUNT(*) FILTER (WHERE boxed_warning_cohort_match) AS boxed_warning_cohort_hits,
        COUNT(*) FILTER (WHERE label_currency_lag_days > 30) AS label_lag_hits,
        COUNT(*) FILTER (WHERE needs_review) AS needs_review_hits
      FROM ${SCHEMA}.fda_label_probe_runs
      GROUP BY week_bucket
      WITH NO DATA`,
    `SELECT add_continuous_aggregate_policy(
      '${SCHEMA}.weekly_fda_label_summary',
      start_offset => INTERVAL '30 days',
      end_offset => INTERVAL '1 hour',
      schedule_interval => INTERVAL '1 day',
      if_not_exists => TRUE
    )`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.latest_fda_label_status AS
      SELECT DISTINCT ON (fda_label_probe_runs.drug_generic_name COLLATE "C")
        fda_label_probe_runs.drug_generic_name,
        fda_label_probe_runs.checked_at,
        fda_label_probe_runs.run_id,
        fda_label_probe_runs.base_ingredient_name,
        fda_label_probe_runs.cohort_drug_class,
        fda_label_probe_runs.dailymed_set_id,
        fda_label_probe_runs.dailymed_title,
        fda_label_probe_runs.dailymed_published_date,
        fda_label_probe_runs.dailymed_spl_version,
        fda_label_probe_runs.dailymed_spl_count,
        fda_label_probe_runs.dailymed_history_versions,
        fda_label_probe_runs.openfda_set_id,
        fda_label_probe_runs.openfda_effective_time,
        fda_label_probe_runs.openfda_spl_version,
        fda_label_probe_runs.openfda_last_updated,
        fda_label_probe_runs.openfda_label_count,
        fda_label_probe_runs.label_currency_lag_days,
        fda_label_probe_runs.has_boxed_warning,
        fda_label_probe_runs.boxed_warning_cohort_match,
        fda_label_probe_runs.boxed_warning_sha256,
        fda_label_probe_runs.warnings_sha256,
        fda_label_probe_runs.adverse_reactions_sha256,
        fda_label_probe_runs.drug_interactions_sha256,
        fda_label_probe_runs.labeled_cohort_pairs,
        fda_label_probe_runs.unlabeled_cohort_pairs,
        fda_label_probe_runs.needs_review,
        fda_label_probe_runs.review_reasons,
        fda_label_probe_runs.metadata_sha256
      FROM ${SCHEMA}.fda_label_probe_runs AS fda_label_probe_runs
      ORDER BY fda_label_probe_runs.drug_generic_name COLLATE "C",
        fda_label_probe_runs.checked_at DESC`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.cohort_label_coverage AS
      SELECT drug_generic_name,
        base_ingredient_name,
        cohort_drug_class,
        has_boxed_warning,
        boxed_warning_cohort_match,
        labeled_cohort_pairs,
        unlabeled_cohort_pairs,
        dailymed_published_date,
        openfda_effective_time,
        label_currency_lag_days,
        checked_at
      FROM ${SCHEMA}.latest_fda_label_status`,
    `ALTER TABLE ${SCHEMA}.fda_label_probe_runs SET (
      timescaledb.compress,
      timescaledb.compress_segmentby = 'cohort_drug_class, drug_generic_name',
      timescaledb.compress_orderby = 'checked_at DESC'
    )`,
    `SELECT add_compression_policy(
      '${SCHEMA}.fda_label_probe_runs', INTERVAL '60 days', if_not_exists => TRUE
    )`,
    `SELECT add_retention_policy(
      '${SCHEMA}.fda_label_probe_runs', INTERVAL '730 days', if_not_exists => TRUE
    )`,
    `CREATE OR REPLACE PROCEDURE ${SCHEMA}.refresh_recent_summary()
      LANGUAGE plpgsql SECURITY DEFINER
      SET search_path = pg_catalog
      AS $function$
      BEGIN
        CALL public.refresh_continuous_aggregate(
          '${SCHEMA}.weekly_fda_label_summary'::regclass,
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
    `GRANT SELECT, INSERT ON ${SCHEMA}.fda_label_probe_runs TO ${WRITER}`,
    `GRANT SELECT ON ${SCHEMA}.weekly_fda_label_summary,
      ${SCHEMA}.latest_fda_label_status, ${SCHEMA}.cohort_label_coverage TO ${WRITER}`,
  ];
}

export function validateManifest(doc) {
  assert.equal(doc.schemaVersion, 1);
  assert.ok(Number.isFinite(Date.parse(doc.checkedAt)));
  assert.match(doc.runId, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.match(doc.inventory?.inventorySha256 ?? "", /^[a-f0-9]{64}$/);
  assert.ok(Array.isArray(doc.records) && doc.records.length > 0);

  const seen = new Set();
  for (const row of doc.records) {
    assert.ok(row.drugGenericName && !seen.has(row.drugGenericName), "duplicate or empty drugGenericName");
    seen.add(row.drugGenericName);
    assert.match(row.metadataSha256, /^[a-f0-9]{64}$/);

    const metadata = Object.fromEntries(Object.entries(row).filter(([name]) => name !== "metadataSha256"));
    assert.equal(row.metadataSha256, hashObject(metadata), "record metadata hash mismatch");
    assert.equal(row.needsReview, row.reviewReasons.length > 0);
  }
  return doc;
}

export function recordRows(doc) {
  return doc.records.map((row) => ({
    checked_at: doc.checkedAt,
    drug_generic_name: row.drugGenericName,
    run_id: doc.runId,
    base_ingredient_name: row.baseIngredientName,
    cohort_drug_class: row.cohortDrugClass,
    dailymed_set_id: row.dailymedSetId,
    dailymed_title: row.dailymedTitle,
    dailymed_published_date: row.dailymedPublishedDate,
    dailymed_spl_version: row.dailymedSplVersion,
    dailymed_spl_count: row.dailymedSplCount,
    dailymed_history_versions: row.dailymedHistoryVersions,
    openfda_set_id: row.openfdaSetId,
    openfda_effective_time: row.openfdaEffectiveTime,
    openfda_spl_version: row.openfdaSplVersion,
    openfda_last_updated: row.openfdaLastUpdated,
    openfda_label_count: row.openfdaLabelCount,
    label_currency_lag_days: row.labelCurrencyLagDays,
    has_boxed_warning: row.hasBoxedWarning,
    boxed_warning_cohort_match: row.boxedWarningCohortMatch,
    boxed_warning_sha256: row.boxedWarningSha256,
    warnings_sha256: row.warningsSha256,
    adverse_reactions_sha256: row.adverseReactionsSha256,
    drug_interactions_sha256: row.drugInteractionsSha256,
    labeled_cohort_pairs: row.labeledCohortPairs,
    unlabeled_cohort_pairs: row.unlabeledCohortPairs,
    needs_review: row.needsReview,
    review_reasons: row.reviewReasons,
    metadata_sha256: row.metadataSha256,
  }));
}

/**
 * Read-only cross-reference of one collected probe manifest against the published
 * knowledge base and the Priority 2 medication-intake surface.
 *
 * `scripts/lib/fda-labels-kb-crossref.mjs` never writes anything and never reads a
 * per-person value: this only joins public cohort drug names, drug classes, and the
 * published authored mapping corpus, so the summary can be attached to the DEV probe
 * JSON artifact and to the zero-PHI human-review issue. It changes no mapping,
 * citation, ranking, or database state — a gap is a qualified-human authoring signal.
 */
export function kbCrossReferenceForManifest(doc, options = {}) {
  assert.ok(Array.isArray(doc?.records) && doc.records.length > 0, "manifest records are required for the KB cross-reference");
  return {
    runId: doc.runId,
    checkedAt: doc.checkedAt,
    ...crossReferenceFdaLabelsWithKb(doc.records, options),
  };
}

/**
 * Markdown review-queue lines for the maintained human-review issue.
 *
 * Each flagged drug keeps the established `- NAME (CLASS): review reasons` shape and
 * gains the compact cross-reference status, `| KB edges: N | intake: covered|gap`, so
 * a reviewer can see at a glance whether the published knowledge base already carries
 * an edge for the flagged drug and whether the Priority 2 medication-intake step could
 * recognize it. Public cohort names and counts only — no authored text and no PHI.
 */
export function reviewQueueLines(records, kbCrossReference, { limit = 20 } = {}) {
  const rows = Array.isArray(records) ? records : [];
  if (rows.length === 0) return ["- none"];
  const byDrug = new Map((kbCrossReference?.drugs ?? []).map((entry) => [entry.drugGenericName, entry]));
  return rows.slice(0, limit).map((row) => {
    const entry = byDrug.get(row.drugGenericName);
    const coverage = entry
      ? ` | KB edges: ${entry.kbEdgeCount} | intake: ${entry.intakeRecognized ? "covered" : "gap"}`
      : "";
    return `- ${row.drugGenericName} (${row.cohortDrugClass}): ${(row.reviewReasons ?? []).join(", ")}${coverage}`;
  });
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
      application_name: "scf_fda_labels_dev_setup",
    });
  }
  const raw = process.env.TIGER_AUTOMATION_DEV_URL;
  assert.ok(raw, "TIGER_AUTOMATION_DEV_URL must be provided by the protected DEV environment");
  const { parseDevConnection } = await import("./automation/tiger-evidence-dev.mjs");
  const config = parseDevConnection(raw);
  assert.equal(config.host, HOST, "FDA labels loader refuses a non-designated DEV host");
  assert.equal(String(config.port), "30169");
  assert.equal(config.database, "tsdb");
  assert.equal(config.user, WRITER, "Only the least-privilege DEV writer may apply or verify");
  config.application_name = "scf_fda_labels_dev";
  return new Client(config);
}

async function setupSchema(db) {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL lock_timeout = '4s'");
    await db.query("SELECT pg_advisory_xact_lock(202612, 41)");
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
    ["drug_generic_name", "text"],
    ["run_id", "uuid"],
    ["base_ingredient_name", "text"],
    ["cohort_drug_class", "text"],
    ["dailymed_set_id", "text"],
    ["dailymed_title", "text"],
    ["dailymed_published_date", "date"],
    ["dailymed_spl_version", "integer"],
    ["dailymed_spl_count", "integer"],
    ["dailymed_history_versions", "integer"],
    ["openfda_set_id", "text"],
    ["openfda_effective_time", "date"],
    ["openfda_spl_version", "integer"],
    ["openfda_last_updated", "date"],
    ["openfda_label_count", "integer"],
    ["label_currency_lag_days", "integer"],
    ["has_boxed_warning", "boolean"],
    ["boxed_warning_cohort_match", "boolean"],
    ["boxed_warning_sha256", "text"],
    ["warnings_sha256", "text"],
    ["adverse_reactions_sha256", "text"],
    ["drug_interactions_sha256", "text"],
    ["labeled_cohort_pairs", "text[]"],
    ["unlabeled_cohort_pairs", "text[]"],
    ["needs_review", "boolean"],
    ["review_reasons", "text[]"],
    ["metadata_sha256", "text"],
  ];
  const names = columns.map(([name]) => name);
  const typeList = columns.map(([name, type]) => `${name} ${type}`).join(", ");
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL lock_timeout = '4s'");
    await db.query(
      `INSERT INTO ${SCHEMA}.fda_label_probe_runs (${names.join(",")})
       SELECT ${names.map((name) => `x.${name}`).join(",")}
       FROM jsonb_to_recordset($1::jsonb) AS x(${typeList})
       ON CONFLICT (drug_generic_name, checked_at) DO NOTHING`,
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
      `SELECT fda_label_probe_runs.drug_generic_name AS "drugGenericName",
        fda_label_probe_runs.checked_at::text AS "checkedAt",
        fda_label_probe_runs.run_id AS "runId",
        fda_label_probe_runs.base_ingredient_name AS "baseIngredientName",
        fda_label_probe_runs.cohort_drug_class AS "cohortDrugClass",
        fda_label_probe_runs.dailymed_set_id AS "dailymedSetId",
        fda_label_probe_runs.dailymed_title AS "dailymedTitle",
        fda_label_probe_runs.dailymed_published_date::text AS "dailymedPublishedDate",
        fda_label_probe_runs.dailymed_spl_version AS "dailymedSplVersion",
        fda_label_probe_runs.dailymed_spl_count AS "dailymedSplCount",
        fda_label_probe_runs.dailymed_history_versions AS "dailymedHistoryVersions",
        fda_label_probe_runs.openfda_set_id AS "openfdaSetId",
        fda_label_probe_runs.openfda_effective_time::text AS "openfdaEffectiveTime",
        fda_label_probe_runs.openfda_spl_version AS "openfdaSplVersion",
        fda_label_probe_runs.openfda_last_updated::text AS "openfdaLastUpdated",
        fda_label_probe_runs.openfda_label_count AS "openfdaLabelCount",
        fda_label_probe_runs.label_currency_lag_days AS "labelCurrencyLagDays",
        fda_label_probe_runs.has_boxed_warning AS "hasBoxedWarning",
        fda_label_probe_runs.boxed_warning_cohort_match AS "boxedWarningCohortMatch",
        fda_label_probe_runs.boxed_warning_sha256 AS "boxedWarningSha256",
        fda_label_probe_runs.warnings_sha256 AS "warningsSha256",
        fda_label_probe_runs.adverse_reactions_sha256 AS "adverseReactionsSha256",
        fda_label_probe_runs.drug_interactions_sha256 AS "drugInteractionsSha256",
        fda_label_probe_runs.labeled_cohort_pairs AS "labeledCohortPairs",
        fda_label_probe_runs.unlabeled_cohort_pairs AS "unlabeledCohortPairs",
        fda_label_probe_runs.needs_review AS "needsReview",
        fda_label_probe_runs.review_reasons AS "reviewReasons",
        fda_label_probe_runs.metadata_sha256 AS "metadataSha256"
       FROM ${SCHEMA}.fda_label_probe_runs AS fda_label_probe_runs
       WHERE fda_label_probe_runs.run_id = $1::uuid
       ORDER BY fda_label_probe_runs.drug_generic_name COLLATE "C"`,
      [doc.runId],
    );
    const expected = doc.records.map((row) => ({
      drugGenericName: row.drugGenericName,
      checkedAt: new Date(doc.checkedAt).toISOString(),
      runId: doc.runId,
      baseIngredientName: row.baseIngredientName,
      cohortDrugClass: row.cohortDrugClass,
      dailymedSetId: row.dailymedSetId,
      dailymedTitle: row.dailymedTitle,
      dailymedPublishedDate: row.dailymedPublishedDate,
      dailymedSplVersion: row.dailymedSplVersion,
      dailymedSplCount: row.dailymedSplCount,
      dailymedHistoryVersions: row.dailymedHistoryVersions,
      openfdaSetId: row.openfdaSetId,
      openfdaEffectiveTime: row.openfdaEffectiveTime,
      openfdaSplVersion: row.openfdaSplVersion,
      openfdaLastUpdated: row.openfdaLastUpdated,
      openfdaLabelCount: row.openfdaLabelCount,
      labelCurrencyLagDays: row.labelCurrencyLagDays,
      hasBoxedWarning: row.hasBoxedWarning,
      boxedWarningCohortMatch: row.boxedWarningCohortMatch,
      boxedWarningSha256: row.boxedWarningSha256,
      warningsSha256: row.warningsSha256,
      adverseReactionsSha256: row.adverseReactionsSha256,
      drugInteractionsSha256: row.drugInteractionsSha256,
      labeledCohortPairs: row.labeledCohortPairs,
      unlabeledCohortPairs: row.unlabeledCohortPairs,
      needsReview: row.needsReview,
      reviewReasons: row.reviewReasons,
      metadataSha256: row.metadataSha256,
    })).sort((a, b) => a.drugGenericName < b.drugGenericName ? -1 : a.drugGenericName > b.drugGenericName ? 1 : 0);

    const normalizedRows = actual.rows.map((row) => ({
      ...row,
      checkedAt: new Date(row.checkedAt).toISOString(),
    }));
    assert.deepEqual(normalizedRows, expected, "Tiger DEV rows differ from the verified FDA labels manifest");

    const summary = await db.query(
      `SELECT week_bucket, distinct_drugs_checked, dailymed_matched_hits, openfda_matched_hits,
        boxed_warning_hits, boxed_warning_cohort_hits, label_lag_hits, needs_review_hits
       FROM ${SCHEMA}.weekly_fda_label_summary
       WHERE week_bucket = time_bucket('7 days', $1::timestamptz)`,
      [doc.checkedAt],
    );

    return {
      status: "EXACT_DEV_MANIFEST_PARITY",
      runId: doc.runId,
      checkedAt: doc.checkedAt,
      drugRows: actual.rows.length,
      dailymedMatched: doc.records.filter((row) => row.dailymedSetId).length,
      openfdaMatched: doc.records.filter((row) => row.openfdaSetId).length,
      boxedWarnings: doc.records.filter((row) => row.hasBoxedWarning).length,
      boxedCohortHits: doc.records.filter((row) => row.boxedWarningCohortMatch).length,
      reviewRequired: doc.records.filter((row) => row.needsReview).length,
      summary: summary.rows,
    };
  } finally {
    await db.query("COMMIT");
  }
}

async function loadManifest() {
  const path = process.env.FDA_LABELS_MANIFEST;
  assert.ok(path, "FDA_LABELS_MANIFEST must name the collected JSON manifest");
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
    // Attach the read-only KB & Priority 2 intake cross-reference to the DEV probe
    // JSON artifact so the same run that proves manifest parity also reports whether
    // each flagged drug is already carried by the published knowledge base.
    console.log(JSON.stringify({ ...probe, kbCrossReference: kbCrossReferenceForManifest(doc) }, null, 2));
  } finally {
    await db.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`FDA labels DEV pipeline failed: ${error.message}`);
    process.exitCode = 1;
  });
}
