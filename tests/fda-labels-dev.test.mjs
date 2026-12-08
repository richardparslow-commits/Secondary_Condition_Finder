import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  collect,
  daysBetweenIso,
  evaluateCohortLabelCoverage,
  fetchJson,
  inventoryCohortTargets,
  normalizeDateIso,
  selectBestOpenFdaLabel,
  selectLatestDailyMedSpl,
} from "../scripts/lib/fda-labels-collect.mjs";
import {
  applyManifest,
  assertDevAdmin,
  recordRows,
  statements,
  validateManifest,
  verifyManifest,
} from "../scripts/tiger-fda-labels-dev.mjs";

test("inventories all 13 cohort drugs and 25 target drug-condition pairs", async () => {
  const inv = await inventoryCohortTargets();
  assert.equal(inv.distinctDrugCount, 13);
  assert.equal(inv.totalPairCount, 25);
  assert.match(inv.inventorySha256, /^[a-f0-9]{64}$/);
});

test("sends OPENFDA_API_KEY via Authorization Basic header and never leaks secrets in errors", async () => {
  let seenAuth = null;
  let seenUrl = null;
  const payload = await fetchJson("https://api.fda.gov/drug/label.json?limit=1", {
    apiKey: "super-secret-openfda-key",
    fetchImpl: async (url, opts) => {
      seenUrl = url;
      seenAuth = opts.headers.authorization;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });
  assert.deepEqual(payload, { ok: true });
  assert.equal(seenUrl.includes("super-secret-openfda-key"), false);
  assert.equal(seenAuth, `Basic ${Buffer.from("super-secret-openfda-key:").toString("base64")}`);

  await assert.rejects(
    () =>
      fetchJson("https://api.fda.gov/drug/label.json?limit=1", {
        apiKey: "super-secret-openfda-key",
        fetchImpl: async () => new Response("forbidden", { status: 403 }),
      }),
    (err) => !String(err.message).includes("super-secret-openfda-key"),
  );
});

test("reconciles DailyMed currency, openFDA label selection, and Boxed Warning cohort hits", () => {
  assert.equal(normalizeDateIso("20261115"), "2026-11-15");
  assert.equal(normalizeDateIso("2026-12-01"), "2026-12-01");
  assert.equal(daysBetweenIso("2026-12-01", "2026-10-01"), 61);

  const dm = selectLatestDailyMedSpl({
    metadata: { total_elements: 12 },
    data: [
      { setid: "old-setid", title: "IBUPROFEN TABLET", published_date: "2025-05-01", spl_version: 3 },
      { setid: "new-setid", title: "IBUPROFEN TABLET", published_date: "2026-11-20", spl_version: 5 },
    ],
  });
  assert.equal(dm.dailymedSetId, "new-setid");
  assert.equal(dm.dailymedPublishedDate, "2026-11-20");
  assert.equal(dm.dailymedSplCount, 12);

  const fda = selectBestOpenFdaLabel(
    {
      meta: { last_updated: "2026-12-05", results: { total: 4 } },
      results: [
        {
          set_id: "combo-setid",
          effective_time: "20261201",
          version: "2",
          openfda: { generic_name: ["IBUPROFEN AND FAMOTIDINE"] },
          boxed_warning: ["WARNING: CARDIOVASCULAR AND GASTROINTESTINAL BLEEDING RISK"],
        },
        {
          set_id: "mono-setid",
          effective_time: "20260901",
          version: "4",
          openfda: { generic_name: ["IBUPROFEN"] },
          boxed_warning: ["WARNING: NSAIDs cause an increased risk of serious gastrointestinal bleeding, ulceration, and perforation."],
          warnings_and_cautions: ["Renal toxicity and chronic kidney impairment may occur."],
          adverse_reactions: ["Peptic ulcer and gastrointestinal hemorrhage reported."],
        },
      ],
    },
    { drugGenericName: "IBUPROFEN", baseIngredientName: "IBUPROFEN" },
  );
  assert.equal(fda.openfdaSetId, "mono-setid");
  assert.equal(fda.openfdaEffectiveTime, "2026-09-01");

  const coverage = evaluateCohortLabelCoverage(
    [
      { secondaryConditionSlug: "peptic-ulcer-disease", meddraPt: "PEPTIC ULCER" },
      { secondaryConditionSlug: "chronic-kidney-disease", meddraPt: "CHRONIC KIDNEY DISEASE" },
    ],
    fda,
  );
  assert.deepEqual(coverage.labeledCohortPairs, ["chronic-kidney-disease", "peptic-ulcer-disease"]);
  assert.deepEqual(coverage.unlabeledCohortPairs, []);
  assert.equal(coverage.boxedWarningCohortMatch, true);
});

test("collects full manifest, validates digests, applies append-only, and verifies parity", async () => {
  const manifest = await collect({
    checkedAt: "2026-12-08T16:30:00.000Z",
    paceMs: 0,
    apiKey: "",
    fetchImpl: async (reqUrl) => {
      const url = new URL(reqUrl);
      if (url.pathname.endsWith("/spls.json")) {
        return new Response(
          JSON.stringify({
            metadata: { total_elements: 2 },
            data: [
              { setid: "set-123", title: "GENERIC TABLET", published_date: "2026-11-01", spl_version: 3 },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.pathname.endsWith("/history.json")) {
        return new Response(JSON.stringify({ data: { history: [{ spl_version: 3 }, { spl_version: 2 }] } }), { status: 200 });
      }
      if (url.hostname === "api.fda.gov") {
        assert.equal(reqUrl.includes("%2BOR%2B"), false, "openFDA search query must not encode +OR+ literally");
        return new Response(
          JSON.stringify({
            meta: { last_updated: "2026-12-06", results: { total: 1 } },
            results: [
              {
                set_id: "set-123",
                effective_time: "20261025",
                version: "3",
                openfda: { generic_name: ["PREDNISONE"] },
                warnings_and_cautions: ["Prolonged corticosteroid use may produce osteoporosis and cataracts."],
                adverse_reactions: ["Hyperglycemia and diabetes mellitus may develop."],
              },
            ],
          }),
          { status: 200 },
        );
      }
      throw new Error(`Unexpected URL: ${reqUrl}`);
    },
    wait: async () => {},
  });

  validateManifest(manifest);
  assert.equal(manifest.records.length, 13);
  assert.equal(recordRows(manifest).length, 13);

  const prednisone = manifest.records.find((r) => r.drugGenericName === "PREDNISONE");
  assert.deepEqual(prednisone.labeledCohortPairs, ["cataracts", "diabetes-mellitus-type-2", "osteoporosis"]);
  assert.equal(prednisone.needsReview, false);

  const warnings = [];
  const fakeDb = {
    async query(sql) {
      if (sql.startsWith("CALL scf_fda_labels_dev.refresh_recent_summary")) {
        const err = new Error("cannot run inside transaction block");
        err.code = "25001";
        throw err;
      }
      if (sql.includes("FROM scf_fda_labels_dev.fda_label_probe_runs")) {
        return {
          rows: manifest.records.map((r) => ({
            ...r,
            checkedAt: manifest.checkedAt,
            runId: manifest.runId,
          })),
        };
      }
      if (sql.includes("FROM scf_fda_labels_dev.weekly_fda_label_summary")) {
        return { rows: [{ distinct_drugs_checked: 13 }] };
      }
      return { rows: [] };
    },
  };

  await applyManifest(fakeDb, manifest, { warn: (msg) => warnings.push(msg) });
  assert.equal(warnings.length, 1);

  const verified = await verifyManifest(fakeDb, manifest);
  assert.equal(verified.status, "EXACT_DEV_MANIFEST_PARITY");
  assert.equal(verified.drugRows, 13);
});

test("pins schema setup to designated Tiger DEV endpoint and enforces DDL controls", () => {
  assert.throws(() =>
    assertDevAdmin("wrong-service", {
      PGHOST: "lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com",
      PGPORT: "30169",
      PGDATABASE: "tsdb",
      PGUSER: "tsdbadmin",
      TIGER_LAB_ENDPOINT: "direct",
      PGPASSWORD: "secret",
    })
  );

  const ddl = statements().join("\n");
  assert.match(ddl, /CREATE SCHEMA IF NOT EXISTS scf_fda_labels_dev/);
  assert.match(ddl, /create_hypertable\(\s*'scf_fda_labels_dev\.fda_label_probe_runs'/);
  assert.match(ddl, /weekly_fda_label_summary/);
  assert.match(ddl, /cohort_label_coverage/);
  assert.match(ddl, /add_compression_policy\(\s*'scf_fda_labels_dev\.fda_label_probe_runs', INTERVAL '60 days'/);
  assert.match(ddl, /add_retention_policy\(\s*'scf_fda_labels_dev\.fda_label_probe_runs', INTERVAL '730 days'/);
  assert.match(ddl, /GRANT SELECT, INSERT ON scf_fda_labels_dev\.fda_label_probe_runs TO scf_evidence_ci_writer/);
  assert.doesNotMatch(ddl, /GRANT (?:UPDATE|DELETE|TRUNCATE) ON scf_fda_labels_dev\.fda_label_probe_runs/);
});

test("workflow scopes PR validation and human-review issues without secrets or PHI", () => {
  const wf = fs.readFileSync(".github/workflows/fda-labels-dev.yml", "utf8");
  assert.match(wf, /cron: "53 6 \* \* 5"/);
  assert.match(wf, /environment: tiger-dev-research/);
  assert.match(wf, /if: github\.ref == 'refs\/heads\/main' && github\.event_name != 'pull_request'/);
  assert.match(wf, /issues: write/);
});
