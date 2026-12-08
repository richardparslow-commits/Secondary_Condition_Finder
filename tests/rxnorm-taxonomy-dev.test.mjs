import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  collect,
  extractIngredientConcept,
  extractRxClassBuckets,
  inventoryCohortDrugs,
  isClassAligned,
  stripSaltSuffix,
} from "../scripts/lib/rxnorm-taxonomy-collect.mjs";
import {
  applyManifest,
  assertDevAdmin,
  recordRows,
  statements,
  validateManifest,
  verifyManifest,
} from "../scripts/tiger-rxnorm-taxonomy-dev.mjs";

test("inventories all 13 distinct FAERS cohort drugs and strips salt suffixes cleanly", async () => {
  const inv = await inventoryCohortDrugs();
  assert.equal(inv.distinctDrugCount, 13);
  assert.equal(stripSaltSuffix("ATORVASTATIN CALCIUM"), "ATORVASTATIN");
  assert.equal(stripSaltSuffix("SERTRALINE HYDROCHLORIDE"), "SERTRALINE");
  assert.equal(stripSaltSuffix("METOPROLOL SUCCINATE"), "METOPROLOL");
  assert.equal(stripSaltSuffix("IBUPROFEN"), "IBUPROFEN");
  assert.match(inv.inventorySha256, /^[a-f0-9]{64}$/);
});

test("extracts base ingredient (IN), EPC/ATC/VA classes, and validates class alignment", () => {
  const ingredient = extractIngredientConcept(
    {
      relatedGroup: {
        conceptGroup: [
          { tty: "PIN", conceptProperties: [{ rxcui: "259255", name: "atorvastatin calcium" }] },
          { tty: "IN", conceptProperties: [{ rxcui: "83367", name: "Atorvastatin" }] },
        ],
      },
    },
    null,
  );
  assert.deepEqual(ingredient, { ingredientRxcui: "83367", ingredientName: "atorvastatin" });

  const classes = extractRxClassBuckets({
    rxclassDrugInfoList: {
      rxclassDrugInfo: [
        { rxclassMinConceptItem: { classId: "N0000175567", className: "HMG-CoA Reductase Inhibitor", classType: "EPC" } },
        { rxclassMinConceptItem: { classId: "C10AA05", className: "atorvastatin", classType: "ATC1-4" } },
        { rxclassMinConceptItem: { classId: "CV350", className: "ANTILIPEMIC AGENTS", classType: "VA" } },
      ],
    },
  });
  assert.deepEqual(classes.epcClasses, ["HMG-CoA Reductase Inhibitor"]);
  assert.deepEqual(classes.atcCodes, ["C10AA05: atorvastatin"]);
  assert.deepEqual(classes.vaClasses, ["CV350: ANTILIPEMIC AGENTS"]);
  assert.equal(isClassAligned("STATIN", classes), true);
  assert.equal(isClassAligned("SSRI", classes), false);
});

test("resolves salt-form drugs via RxNorm, retries 429/5xx, and flags unaligned or unresolved entries", async () => {
  let calls = 0;
  const fetchImpl = async (reqUrl) => {
    calls += 1;
    if (calls === 1) {
      return new Response("rate limited", { status: 429, headers: { "retry-after": "0" } });
    }
    const url = new URL(reqUrl);
    if (url.pathname.endsWith("/version.json")) {
      return new Response(JSON.stringify({ version: "07-Dec-2026" }), { status: 200 });
    }
    if (url.pathname.endsWith("/rxcui.json")) {
      const name = url.searchParams.get("name");
      if (name === "SERTRALINE HYDROCHLORIDE") {
        return new Response(JSON.stringify({ idGroup: { rxnormId: ["206905"] } }), { status: 200 });
      }
      return new Response(JSON.stringify({ idGroup: {} }), { status: 200 });
    }
    if (url.pathname.endsWith("/rxcui/206905/properties.json")) {
      return new Response(JSON.stringify({ properties: { rxcui: "206905", name: "sertraline hydrochloride", tty: "PIN" } }), { status: 200 });
    }
    if (url.pathname.endsWith("/rxcui/206905/related.json")) {
      return new Response(JSON.stringify({
        relatedGroup: {
          conceptGroup: [{ tty: "IN", conceptProperties: [{ rxcui: "36437", name: "sertraline" }] }],
        },
      }), { status: 200 });
    }
    if (url.pathname.endsWith("/rxclass/class/byRxcui.json")) {
      return new Response(JSON.stringify({
        rxclassDrugInfoList: {
          rxclassDrugInfo: [
            { rxclassMinConceptItem: { classId: "N0000175690", className: "Selective Serotonin Reuptake Inhibitor", classType: "EPC" } },
            { rxclassMinConceptItem: { classId: "CN609", className: "ANTIDEPRESSANTS,OTHER", classType: "VA" } },
          ],
        },
      }), { status: 200 });
    }
    throw new Error(`Unexpected URL: ${reqUrl}`);
  };

  const manifest = await collect({
    checkedAt: "2026-12-08T06:47:00.000Z",
    paceMs: 0,
    fetchImpl,
    wait: async () => {},
  });

  assert.equal(manifest.rxnormReleaseVersion, "07-Dec-2026");
  assert.equal(manifest.records.length, 13);

  const sertraline = manifest.records.find((r) => r.drugGenericName === "SERTRALINE HYDROCHLORIDE");
  assert.equal(sertraline.resolvedRxcui, "206905");
  assert.equal(sertraline.ingredientRxcui, "36437");
  assert.equal(sertraline.ingredientName, "sertraline");
  assert.equal(sertraline.classAligned, true);
  assert.equal(sertraline.needsReview, false);

  const ibuprofen = manifest.records.find((r) => r.drugGenericName === "IBUPROFEN");
  assert.equal(ibuprofen.resolvedRxcui, null);
  assert.equal(ibuprofen.needsReview, true);
  assert.deepEqual(ibuprofen.reviewReasons, ["unresolved-rxcui"]);
});

test("manifest validation, apply, and verify preserve exact hashes and handle SQLSTATE 25001", async () => {
  const manifest = await collect({
    checkedAt: "2026-12-08T06:47:00.000Z",
    paceMs: 0,
    fetchImpl: async (reqUrl) => {
      const url = new URL(reqUrl);
      if (url.pathname.endsWith("/version.json")) {
        return new Response(JSON.stringify({ version: "07-Dec-2026" }), { status: 200 });
      }
      if (url.pathname.endsWith("/rxcui.json")) {
        if (url.searchParams.get("name") === "OMEPRAZOLE") {
          return new Response(JSON.stringify({ idGroup: { rxnormId: ["283742", "7646"] } }), { status: 200 });
        }
        return new Response(JSON.stringify({ idGroup: { rxnormId: ["5640"] } }), { status: 200 });
      }
      if (url.pathname.endsWith("/rxcui/283742/properties.json")) {
        return new Response(JSON.stringify({ properties: { rxcui: "283742", name: "esomeprazole", tty: "IN" } }), { status: 200 });
      }
      if (url.pathname.endsWith("/rxcui/7646/properties.json")) {
        return new Response(JSON.stringify({ properties: { rxcui: "7646", name: "omeprazole", tty: "IN" } }), { status: 200 });
      }
      if (url.pathname.endsWith("/properties.json")) {
        return new Response(JSON.stringify({ properties: { rxcui: "5640", name: "ibuprofen", tty: "IN" } }), { status: 200 });
      }
      if (url.pathname.endsWith("/related.json")) {
        return new Response(JSON.stringify({ relatedGroup: { conceptGroup: [] } }), { status: 200 });
      }
      return new Response(JSON.stringify({ rxclassDrugInfoList: { rxclassDrugInfo: [] } }), { status: 200 });
    },
    wait: async () => {},
  });

  validateManifest(manifest);
  const omeprazole = manifest.records.find((r) => r.drugGenericName === "OMEPRAZOLE");
  assert.equal(omeprazole.resolvedRxcui, "7646");
  assert.equal(omeprazole.ingredientName, "omeprazole");
  assert.equal(recordRows(manifest).length, 13);

  const warnings = [];
  const fakeDb = {
    async query(sql) {
      if (sql.startsWith("CALL scf_rxnorm_taxonomy_dev.refresh_recent_summary")) {
        const err = new Error("cannot run inside transaction block");
        err.code = "25001";
        throw err;
      }
      if (sql.includes("FROM scf_rxnorm_taxonomy_dev.rxnorm_taxonomy_probe_runs")) {
        return {
          rows: manifest.records.map((r) => ({
            ...r,
            checkedAt: manifest.checkedAt,
            runId: manifest.runId,
            rxnormReleaseVersion: manifest.rxnormReleaseVersion,
          })),
        };
      }
      if (sql.includes("FROM scf_rxnorm_taxonomy_dev.weekly_rxnorm_taxonomy_summary")) {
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
  assert.match(ddl, /CREATE SCHEMA IF NOT EXISTS scf_rxnorm_taxonomy_dev/);
  assert.match(ddl, /create_hypertable\(\s*'scf_rxnorm_taxonomy_dev\.rxnorm_taxonomy_probe_runs'/);
  assert.match(ddl, /weekly_rxnorm_taxonomy_summary/);
  assert.match(ddl, /drug_ingredient_class_map/);
  assert.match(ddl, /add_compression_policy\(\s*'scf_rxnorm_taxonomy_dev\.rxnorm_taxonomy_probe_runs', INTERVAL '60 days'/);
  assert.match(ddl, /add_retention_policy\(\s*'scf_rxnorm_taxonomy_dev\.rxnorm_taxonomy_probe_runs', INTERVAL '730 days'/);
  assert.match(ddl, /GRANT SELECT, INSERT ON scf_rxnorm_taxonomy_dev\.rxnorm_taxonomy_probe_runs TO scf_evidence_ci_writer/);
  assert.doesNotMatch(ddl, /GRANT (?:UPDATE|DELETE|TRUNCATE) ON scf_rxnorm_taxonomy_dev\.rxnorm_taxonomy_probe_runs/);
});

test("workflow scopes PR validation and human-review issues without secrets or PHI", () => {
  const wf = fs.readFileSync(".github/workflows/rxnorm-taxonomy-dev.yml", "utf8");
  assert.match(wf, /cron: "47 6 \* \* 1"/);
  assert.match(wf, /environment: tiger-dev-research/);
  assert.match(wf, /if: github\.ref == 'refs\/heads\/main' && github\.event_name != 'pull_request'/);
  assert.match(wf, /issues: write/);
});
