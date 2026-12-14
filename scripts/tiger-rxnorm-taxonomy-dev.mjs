#!/usr/bin/env node
/** DEV-only append-only loader and verifier for NLM RxNorm & RxClass taxonomy mappings. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { getLabConnection } from "./lib/tiger-lab-client.mjs";
import { isClassAligned } from "./lib/rxnorm-taxonomy-collect.mjs";

const SERVICE = "lntiisvfhb";
const HOST = "lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com";
const SCHEMA = "scf_rxnorm_taxonomy_dev";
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
    `CREATE TABLE IF NOT EXISTS ${SCHEMA}.rxnorm_taxonomy_probe_runs (
      checked_at TIMESTAMPTZ NOT NULL,
      drug_generic_name TEXT NOT NULL,
      run_id UUID NOT NULL,
      rxnorm_release_version TEXT,
      cohort_drug_class TEXT NOT NULL,
      cohort_pair_count INTEGER NOT NULL DEFAULT 0,
      secondary_condition_slugs TEXT[] NOT NULL DEFAULT '{}',
      resolved_rxcui TEXT,
      resolved_name TEXT,
      resolved_tty TEXT,
      resolution_method TEXT NOT NULL,
      ingredient_rxcui TEXT,
      ingredient_name TEXT,
      epc_classes TEXT[] NOT NULL DEFAULT '{}',
      atc_codes TEXT[] NOT NULL DEFAULT '{}',
      va_classes TEXT[] NOT NULL DEFAULT '{}',
      class_aligned BOOLEAN NOT NULL DEFAULT FALSE,
      kb_ingredient_mentions INTEGER NOT NULL DEFAULT 0,
      needs_review BOOLEAN NOT NULL DEFAULT FALSE,
      review_reasons TEXT[] NOT NULL DEFAULT '{}',
      metadata_sha256 TEXT NOT NULL CHECK (metadata_sha256 ~ '^[a-f0-9]{64}$'),
      PRIMARY KEY (drug_generic_name, checked_at)
    )`,
    `SELECT create_hypertable(
      '${SCHEMA}.rxnorm_taxonomy_probe_runs',
      by_range('checked_at', INTERVAL '30 days'),
      if_not_exists => TRUE
    )`,
    `CREATE INDEX IF NOT EXISTS idx_rxnorm_dev_flagged
      ON ${SCHEMA}.rxnorm_taxonomy_probe_runs (checked_at DESC, drug_generic_name)
      WHERE needs_review OR NOT class_aligned`,
    `CREATE INDEX IF NOT EXISTS idx_rxnorm_dev_ingredient
      ON ${SCHEMA}.rxnorm_taxonomy_probe_runs (ingredient_rxcui, ingredient_name, checked_at DESC)
      WHERE ingredient_rxcui IS NOT NULL`,
    `CREATE MATERIALIZED VIEW IF NOT EXISTS ${SCHEMA}.weekly_rxnorm_taxonomy_summary
      WITH (timescaledb.continuous, timescaledb.materialized_only = false) AS
      SELECT time_bucket('7 days', checked_at) AS week_bucket,
        COUNT(DISTINCT drug_generic_name) AS distinct_drugs_checked,
        COUNT(*) FILTER (WHERE resolved_rxcui IS NOT NULL) AS resolved_rxcui_hits,
        COUNT(*) FILTER (WHERE ingredient_rxcui IS NOT NULL) AS resolved_ingredient_hits,
        COUNT(*) FILTER (WHERE class_aligned) AS class_aligned_hits,
        COUNT(*) FILTER (WHERE kb_ingredient_mentions > 0) AS kb_mentioned_ingredient_hits,
        COUNT(*) FILTER (WHERE needs_review) AS needs_review_hits
      FROM ${SCHEMA}.rxnorm_taxonomy_probe_runs
      GROUP BY week_bucket
      WITH NO DATA`,
    `SELECT add_continuous_aggregate_policy(
      '${SCHEMA}.weekly_rxnorm_taxonomy_summary',
      start_offset => INTERVAL '30 days',
      end_offset => INTERVAL '1 hour',
      schedule_interval => INTERVAL '1 day',
      if_not_exists => TRUE
    )`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.latest_drug_taxonomy AS
      SELECT DISTINCT ON (rxnorm_taxonomy_probe_runs.drug_generic_name COLLATE "C")
        rxnorm_taxonomy_probe_runs.drug_generic_name,
        rxnorm_taxonomy_probe_runs.checked_at,
        rxnorm_taxonomy_probe_runs.run_id,
        rxnorm_taxonomy_probe_runs.rxnorm_release_version,
        rxnorm_taxonomy_probe_runs.cohort_drug_class,
        rxnorm_taxonomy_probe_runs.cohort_pair_count,
        rxnorm_taxonomy_probe_runs.secondary_condition_slugs,
        rxnorm_taxonomy_probe_runs.resolved_rxcui,
        rxnorm_taxonomy_probe_runs.resolved_name,
        rxnorm_taxonomy_probe_runs.resolved_tty,
        rxnorm_taxonomy_probe_runs.resolution_method,
        rxnorm_taxonomy_probe_runs.ingredient_rxcui,
        rxnorm_taxonomy_probe_runs.ingredient_name,
        rxnorm_taxonomy_probe_runs.epc_classes,
        rxnorm_taxonomy_probe_runs.atc_codes,
        rxnorm_taxonomy_probe_runs.va_classes,
        rxnorm_taxonomy_probe_runs.class_aligned,
        rxnorm_taxonomy_probe_runs.kb_ingredient_mentions,
        rxnorm_taxonomy_probe_runs.needs_review,
        rxnorm_taxonomy_probe_runs.review_reasons,
        rxnorm_taxonomy_probe_runs.metadata_sha256
      FROM ${SCHEMA}.rxnorm_taxonomy_probe_runs AS rxnorm_taxonomy_probe_runs
      ORDER BY rxnorm_taxonomy_probe_runs.drug_generic_name COLLATE "C",
        rxnorm_taxonomy_probe_runs.checked_at DESC`,
    `CREATE OR REPLACE VIEW ${SCHEMA}.drug_ingredient_class_map AS
      SELECT drug_generic_name,
        ingredient_rxcui,
        ingredient_name,
        cohort_drug_class,
        epc_classes,
        va_classes,
        atc_codes,
        secondary_condition_slugs,
        class_aligned,
        checked_at
      FROM ${SCHEMA}.latest_drug_taxonomy`,
    `ALTER TABLE ${SCHEMA}.rxnorm_taxonomy_probe_runs SET (
      timescaledb.compress,
      timescaledb.compress_segmentby = 'cohort_drug_class, drug_generic_name',
      timescaledb.compress_orderby = 'checked_at DESC'
    )`,
    `SELECT add_compression_policy(
      '${SCHEMA}.rxnorm_taxonomy_probe_runs', INTERVAL '60 days', if_not_exists => TRUE
    )`,
    `SELECT add_retention_policy(
      '${SCHEMA}.rxnorm_taxonomy_probe_runs', INTERVAL '730 days', if_not_exists => TRUE
    )`,
    `CREATE OR REPLACE PROCEDURE ${SCHEMA}.refresh_recent_summary()
      LANGUAGE plpgsql SECURITY DEFINER
      SET search_path = pg_catalog
      AS $function$
      BEGIN
        CALL public.refresh_continuous_aggregate(
          '${SCHEMA}.weekly_rxnorm_taxonomy_summary'::regclass,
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
    `GRANT SELECT, INSERT ON ${SCHEMA}.rxnorm_taxonomy_probe_runs TO ${WRITER}`,
    `GRANT SELECT ON ${SCHEMA}.weekly_rxnorm_taxonomy_summary,
      ${SCHEMA}.latest_drug_taxonomy, ${SCHEMA}.drug_ingredient_class_map TO ${WRITER}`,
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

    assert.equal(
      row.classAligned,
      isClassAligned(row.cohortDrugClass, {
        epcClasses: row.epcClasses,
        atcCodes: row.atcCodes,
        vaClasses: row.vaClasses,
      }),
    );
    assert.equal(row.needsReview, row.reviewReasons.length > 0);
  }
  return doc;
}

export function recordRows(doc) {
  return doc.records.map((row) => ({
    checked_at: doc.checkedAt,
    drug_generic_name: row.drugGenericName,
    run_id: doc.runId,
    rxnorm_release_version: doc.rxnormReleaseVersion,
    cohort_drug_class: row.cohortDrugClass,
    cohort_pair_count: row.cohortPairCount,
    secondary_condition_slugs: row.secondaryConditionSlugs,
    resolved_rxcui: row.resolvedRxcui,
    resolved_name: row.resolvedName,
    resolved_tty: row.resolvedTty,
    resolution_method: row.resolutionMethod,
    ingredient_rxcui: row.ingredientRxcui,
    ingredient_name: row.ingredientName,
    epc_classes: row.epcClasses,
    atc_codes: row.atcCodes,
    va_classes: row.vaClasses,
    class_aligned: row.classAligned,
    kb_ingredient_mentions: row.kbIngredientMentions,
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
      application_name: "scf_rxnorm_taxonomy_dev_setup",
    });
  }
  const raw = process.env.TIGER_AUTOMATION_DEV_URL;
  assert.ok(raw, "TIGER_AUTOMATION_DEV_URL must be provided by the protected DEV environment");
  const { parseDevConnection } = await import("./automation/tiger-evidence-dev.mjs");
  const config = parseDevConnection(raw);
  assert.equal(config.host, HOST, "RxNorm loader refuses a non-designated DEV host");
  assert.equal(String(config.port), "30169");
  assert.equal(config.database, "tsdb");
  assert.equal(config.user, WRITER, "Only the least-privilege DEV writer may apply or verify");
  config.application_name = "scf_rxnorm_taxonomy_dev";
  return new Client(config);
}

async function setupSchema(db) {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL lock_timeout = '4s'");
    await db.query("SELECT pg_advisory_xact_lock(202612, 40)");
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
    ["rxnorm_release_version", "text"],
    ["cohort_drug_class", "text"],
    ["cohort_pair_count", "integer"],
    ["secondary_condition_slugs", "text[]"],
    ["resolved_rxcui", "text"],
    ["resolved_name", "text"],
    ["resolved_tty", "text"],
    ["resolution_method", "text"],
    ["ingredient_rxcui", "text"],
    ["ingredient_name", "text"],
    ["epc_classes", "text[]"],
    ["atc_codes", "text[]"],
    ["va_classes", "text[]"],
    ["class_aligned", "boolean"],
    ["kb_ingredient_mentions", "integer"],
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
      `INSERT INTO ${SCHEMA}.rxnorm_taxonomy_probe_runs (${names.join(",")})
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
      `SELECT rxnorm_taxonomy_probe_runs.drug_generic_name AS "drugGenericName",
        rxnorm_taxonomy_probe_runs.checked_at::text AS "checkedAt",
        rxnorm_taxonomy_probe_runs.run_id AS "runId",
        rxnorm_taxonomy_probe_runs.rxnorm_release_version AS "rxnormReleaseVersion",
        rxnorm_taxonomy_probe_runs.cohort_drug_class AS "cohortDrugClass",
        rxnorm_taxonomy_probe_runs.cohort_pair_count AS "cohortPairCount",
        rxnorm_taxonomy_probe_runs.secondary_condition_slugs AS "secondaryConditionSlugs",
        rxnorm_taxonomy_probe_runs.resolved_rxcui AS "resolvedRxcui",
        rxnorm_taxonomy_probe_runs.resolved_name AS "resolvedName",
        rxnorm_taxonomy_probe_runs.resolved_tty AS "resolvedTty",
        rxnorm_taxonomy_probe_runs.resolution_method AS "resolutionMethod",
        rxnorm_taxonomy_probe_runs.ingredient_rxcui AS "ingredientRxcui",
        rxnorm_taxonomy_probe_runs.ingredient_name AS "ingredientName",
        rxnorm_taxonomy_probe_runs.epc_classes AS "epcClasses",
        rxnorm_taxonomy_probe_runs.atc_codes AS "atcCodes",
        rxnorm_taxonomy_probe_runs.va_classes AS "vaClasses",
        rxnorm_taxonomy_probe_runs.class_aligned AS "classAligned",
        rxnorm_taxonomy_probe_runs.kb_ingredient_mentions AS "kbIngredientMentions",
        rxnorm_taxonomy_probe_runs.needs_review AS "needsReview",
        rxnorm_taxonomy_probe_runs.review_reasons AS "reviewReasons",
        rxnorm_taxonomy_probe_runs.metadata_sha256 AS "metadataSha256"
       FROM ${SCHEMA}.rxnorm_taxonomy_probe_runs AS rxnorm_taxonomy_probe_runs
       WHERE rxnorm_taxonomy_probe_runs.run_id = $1::uuid
       ORDER BY rxnorm_taxonomy_probe_runs.drug_generic_name COLLATE "C"`,
      [doc.runId],
    );
    const expected = doc.records.map((row) => ({
      drugGenericName: row.drugGenericName,
      checkedAt: new Date(doc.checkedAt).toISOString(),
      runId: doc.runId,
      rxnormReleaseVersion: doc.rxnormReleaseVersion,
      cohortDrugClass: row.cohortDrugClass,
      cohortPairCount: row.cohortPairCount,
      secondaryConditionSlugs: row.secondaryConditionSlugs,
      resolvedRxcui: row.resolvedRxcui,
      resolvedName: row.resolvedName,
      resolvedTty: row.resolvedTty,
      resolutionMethod: row.resolutionMethod,
      ingredientRxcui: row.ingredientRxcui,
      ingredientName: row.ingredientName,
      epcClasses: row.epcClasses,
      atcCodes: row.atcCodes,
      vaClasses: row.vaClasses,
      classAligned: row.classAligned,
      kbIngredientMentions: row.kbIngredientMentions,
      needsReview: row.needsReview,
      reviewReasons: row.reviewReasons,
      metadataSha256: row.metadataSha256,
    })).sort((a, b) => a.drugGenericName < b.drugGenericName ? -1 : a.drugGenericName > b.drugGenericName ? 1 : 0);

    const normalizedRows = actual.rows.map((row) => ({
      ...row,
      checkedAt: new Date(row.checkedAt).toISOString(),
    }));
    assert.deepEqual(normalizedRows, expected, "Tiger DEV rows differ from the verified RxNorm taxonomy manifest");

    const summary = await db.query(
      `SELECT week_bucket, distinct_drugs_checked, resolved_rxcui_hits, resolved_ingredient_hits,
        class_aligned_hits, kb_mentioned_ingredient_hits, needs_review_hits
       FROM ${SCHEMA}.weekly_rxnorm_taxonomy_summary
       WHERE week_bucket = time_bucket('7 days', $1::timestamptz)`,
      [doc.checkedAt],
    );

    return {
      status: "EXACT_DEV_MANIFEST_PARITY",
      runId: doc.runId,
      checkedAt: doc.checkedAt,
      rxnormReleaseVersion: doc.rxnormReleaseVersion,
      drugRows: actual.rows.length,
      resolvedIngredients: doc.records.filter((row) => row.ingredientRxcui).length,
      classAligned: doc.records.filter((row) => row.classAligned).length,
      reviewRequired: doc.records.filter((row) => row.needsReview).length,
      summary: summary.rows,
    };
  } finally {
    await db.query("COMMIT");
  }
}

async function loadManifest() {
  const path = process.env.RXNORM_TAXONOMY_MANIFEST;
  assert.ok(path, "RXNORM_TAXONOMY_MANIFEST must name the collected JSON manifest");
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
    console.error(`RxNorm taxonomy DEV pipeline failed: ${error.message}`);
    process.exitCode = 1;
  });
}
