import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import {
  assessReview,
  buildCountUrl,
  buildManifest,
  computeSignal,
  fetchAggregate,
  normalizeCohort,
  parseCountBuckets,
  searchDrug,
  searchPair,
  verifyCohortTerms,
} from "../scripts/lib/openfda-faers-collect.mjs";
import {
  applyManifest,
  assertDevAdmin,
  recordRows,
  statements,
  validateManifest,
  verifyManifest,
} from "../scripts/tiger-openfda-faers-dev.mjs";

const cohort = {
  schemaVersion: 1,
  termVerification: "VERIFIED",
  termVerificationDate: "2026-12-07",
  pairs: [{ drugGenericName: "IBUPROFEN", drugClass: "NSAID", meddraPt: "PEPTIC ULCER",
    secondaryConditionSlug: "peptic-ulcer-disease", expectedSignal: false }],
};
const inventory = { slugs: new Set(["peptic-ulcer-disease"]), citationText: [
  "CITATION: IBUPROFEN AND PEPTIC ULCER",
], knowledgeBaseFileCount: 1, inventorySha256: "a".repeat(64) };

function countResponse(url) {
  const search = new URL(url).searchParams.get("search") ?? "";
  let serious = 60;
  let notSerious = 140;
  if (!search) { serious = 20_000; notSerious = 80_000; }
  else if (search.includes("receivedate")) { serious = 5; notSerious = 15; }
  else if (search.includes("generic_name") && search.includes("reactionmeddrapt")) { serious = 12; notSerious = 18; }
  else if (search.includes("reactionmeddrapt")) { serious = 60; notSerious = 140; }
  else if (search.includes("generic_name")) { serious = 50; notSerious = 50; }
  return { meta: { last_updated: "2026-10-28" }, results: [
    { term: "1", count: serious }, { term: "2", count: notSerious },
  ] };
}
function fetchStub(calls = []) {
  return async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => countResponse(String(url)) };
  };
}

test("normalizes cohort pairs and builds aggregate-only exact openFDA searches", () => {
  const pairs = normalizeCohort(cohort, inventory.slugs);
  assert.equal(pairs[0].pairKey, "IBUPROFEN|PEPTIC ULCER|peptic-ulcer-disease");
  assert.match(searchDrug('O"X'), /generic_name\.exact:"O\\"X"\+AND\+patient\.drug\.drugcharacterization:1/);
  assert.match(searchPair("IBUPROFEN", "PEPTIC ULCER", { from: "20260730", to: "20261028" }),
    /\+AND\+receivedate:\[20260730\+TO\+20261028\]$/);
  const url = buildCountUrl(searchDrug("IBUPROFEN"));
  assert.match(url, /\+AND\+/);
  assert.match(url, /count=serious&limit=2$/);
  assert.doesNotMatch(url, /api_key=/i);
  assert.throws(() => normalizeCohort({ ...cohort, pairs: [cohort.pairs[0], cohort.pairs[0]] }), /Duplicate cohort pair/);
  assert.throws(() => normalizeCohort(cohort, new Set()), /Unknown KB condition slug/);
});

test("interprets count=serious buckets and handles zero buckets", () => {
  assert.deepEqual(parseCountBuckets({ results: [{ term: "1", count: 7 }, { term: "2", count: 9 }] }),
    { total: 16, serious: 7 });
  assert.deepEqual(parseCountBuckets({ results: [{ term: "2", count: 9 }] }), { total: 9, serious: 0 });
  assert.deepEqual(parseCountBuckets({ results: [] }), { total: 0, serious: 0 });
  assert.throws(() => parseCountBuckets({ results: [{ term: "1", count: "NaN" }] }), /invalid aggregate count/);
});

test("treats 404 NOT_FOUND as zero and never logs a key or response body", async () => {
  const missing = await fetchAggregate(searchDrug("NO SUCH DRUG"), { fetchImpl: async () => ({
    ok: false, status: 404, json: async () => ({ error: { code: "NOT_FOUND", message: "sensitive body" } }),
  }) });
  assert.deepEqual(missing, { total: 0, serious: 0, lastUpdated: null });
  let captured;
  await fetchAggregate(null, { apiKey: "test-secret", fetchImpl: async (url, options) => {
    captured = { url, options };
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ results: [{ term: "1", count: 1 }] }) };
  } });
  assert.doesNotMatch(captured.url, /test-secret/);
  assert.ok(captured.options.headers.authorization);
  let attempts = 0;
  await assert.rejects(fetchAggregate(null, { fetchImpl: async () => {
    attempts++;
    return { ok: false, status: 403, json: async () => ({ error: { message: "private payload" } }) };
  } }), /HTTP 403; no response body or credential was logged/);
  assert.equal(attempts, 1);
});

test("retries 5xx and throttles without leaking request details", async () => {
  let attempts = 0;
  const result = await fetchAggregate(null, { attempts: 4, wait: async () => {}, fetchImpl: async () => {
    attempts++;
    if (attempts < 3) return { ok: false, status: 503, headers: { get: () => null } };
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ results: [{ term: "1", count: 2 }] }) };
  } });
  assert.equal(attempts, 3);
  assert.equal(result.total, 2);
});

test("computes PRR, ROR, confidence limits, Yates chi-square and zero-cell behavior", () => {
  const input = { globalTotalReports: 10_000, drugTotalReports: 100, drugSeriousReports: 40,
    reactionTotalReports: 200, pairReportCount: 30, pairSeriousReports: 12 };
  const actual = computeSignal(input);
  const a = 30, b = 70, c = 170, d = 9_730, n = 10_000;
  const expectedPrr = (a / (a + b)) / (c / (c + d));
  const expectedRor = (a * d) / (b * c);
  const se = Math.sqrt(1 / a + 1 / b + 1 / c + 1 / d);
  const expectedChi = n * Math.max(0, Math.abs(a * d - b * c) - n / 2) ** 2 /
    ((a + b) * (c + d) * (a + c) * (b + d));
  assert.equal(actual.prr, Math.round(expectedPrr * 10_000) / 10_000);
  assert.equal(actual.ror, Math.round(expectedRor * 10_000) / 10_000);
  assert.equal(actual.rorCi95Lower, Math.round(Math.exp(Math.log(expectedRor) - 1.96 * se) * 10_000) / 10_000);
  assert.equal(actual.rorCi95Upper, Math.round(Math.exp(Math.log(expectedRor) + 1.96 * se) * 10_000) / 10_000);
  assert.equal(actual.chiSquare, Math.round(expectedChi * 10_000) / 10_000);
  assert.equal(actual.signalDetected, true);
  const zero = computeSignal({ ...input, pairReportCount: 0, pairSeriousReports: 0 });
  assert.equal(zero.prr, null);
  assert.equal(zero.ror, null);
  assert.equal(zero.chiSquare, null);
  assert.equal(zero.signalDetected, false);
  assert.equal(computeSignal({ ...input, globalTotalReports: 100 }).reviewReason, "inconsistent-2x2-margins");
});

test("applies bounded human-review rules without asserting causality", () => {
  assert.deepEqual(assessReview({ drugTotalReports: 0, reactionTotalReports: 2 }),
    { needsReview: true, reviewReason: "unresolved-openfda-term" });
  assert.deepEqual(assessReview({ drugTotalReports: 2, reactionTotalReports: 3, isKbReferenced: true,
    expectedSignal: true, signalDetected: false }), { needsReview: true, reviewReason: "expected-signal-lost" });
  assert.deepEqual(assessReview({ drugTotalReports: 2, reactionTotalReports: 3, isKbReferenced: false,
    expectedSignal: true, signalDetected: false }), { needsReview: false, reviewReason: null });
  assert.deepEqual(assessReview({ drugTotalReports: 2, reactionTotalReports: 3, signalDetected: true,
    recent90dReports: 25, pairReportCount: 100 }), { needsReview: true, reviewReason: "recent-90d-surge" });
});

test("requires live cohort term verification before building a data manifest", async () => {
  const calls = [];
  await assert.rejects(buildManifest({ cohort: { ...cohort, termVerification: "PENDING_LIVE_OPENFDA_AGGREGATE_CHECK" },
    inventory, fetchImpl: fetchStub(calls) }), /not live-verified/);
  assert.equal(calls.length, 0);
  const result = await verifyCohortTerms({ cohort, fetchImpl: fetchStub(calls), wait: async () => {}, paceMs: 0 });
  assert.equal(result.status, "VERIFIED");
  assert.equal(result.termCount, 2);
  assert.ok(calls.every(({ url }) => url.includes("count=serious")));
});

test("manifest validation, projection, and append-only apply preserve exact hashes", async () => {
  const doc = await buildManifest({ cohort, inventory, fetchImpl: fetchStub(),
    wait: async () => {}, paceMs: 0, now: "2026-12-07T22:00:00.000Z" });
  validateManifest(doc);
  const rows = recordRows(doc);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].drug_generic_name, "IBUPROFEN");
  assert.equal(rows[0].is_kb_referenced, true);
  const calls = [];
  const result = await applyManifest({ query: async (sql) => { calls.push(sql); return { rows: [] }; } }, doc, { warn: () => {} });
  assert.equal(result.insertCommitted, true);
  assert.ok(calls.findIndex((sql) => sql === "COMMIT") < calls.findIndex((sql) => sql.startsWith("CALL scf_openfda_faers_dev.refresh_recent_summary")));
  let warning = "";
  await applyManifest({ query: async (sql) => {
    if (sql.startsWith("CALL scf_openfda_faers_dev.refresh_recent_summary")) throw Object.assign(new Error("refresh deferred"), { code: "25001" });
    return { rows: [] };
  } }, doc, { warn: (message) => { warning = message; } });
  assert.match(warning, /25001/);
  const tampered = structuredClone(doc);
  tampered.records[0].pairReportCount++;
  assert.throws(() => validateManifest(tampered), /record metadata hash mismatch/);
});

test("pins schema setup to the designated Tiger DEV endpoint and writer role", () => {
  const valid = { PGHOST: "lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com", PGPORT: "30169",
    PGDATABASE: "tsdb", PGUSER: "tsdbadmin", PGPASSWORD: "test-only", TIGER_LAB_ENDPOINT: "direct" };
  assert.doesNotThrow(() => assertDevAdmin("lntiisvfhb", valid));
  assert.throws(() => assertDevAdmin("yc5kzxwazj", valid));
  assert.throws(() => assertDevAdmin("lntiisvfhb", { ...valid, PGHOST: "yc5kzxwazj.tsdb.cloud.timescale.com" }));
  assert.throws(() => assertDevAdmin("lntiisvfhb", { ...valid, PGPORT: "5432" }));
});

test("hypertable DDL and verifier keep retention, compression, refresh and append-only controls", () => {
  const sql = statements().join("\n");
  assert.match(sql, /checked_at\s+TIMESTAMPTZ\s+NOT NULL/i);
  assert.match(sql, /PRIMARY KEY \(pair_key, checked_at\)/i);
  assert.match(sql, /by_range\('checked_at', INTERVAL '30 days'\)/i);
  assert.match(sql, /COUNT\(DISTINCT pair_key\)/i);
  assert.match(sql, /INTERVAL '730 days'/i);
  assert.match(sql, /INTERVAL '60 days'/i);
  assert.match(sql, /SECURITY DEFINER/i);
  assert.match(sql, /signal_deltas/i);
  assert.match(sql, /GRANT SELECT, INSERT ON scf_openfda_faers_dev\.faers_signal_probe_runs/i);
  assert.doesNotMatch(sql, /GRANT\s+(?:ALL|UPDATE|DELETE)[^;]*faers_signal_probe_runs/i);
  assert.match(verifyManifest.toString(), /ORDER BY faers_signal_probe_runs\.pair_key COLLATE "C"/i);
});

test("workflow scopes PR validation and human-review issues without report-level data", async () => {
  const yaml = await readFile(new URL("../.github/workflows/openfda-faers-dev.yml", import.meta.url), "utf8");
  assert.match(yaml, /cron:\s*"41 7 \* \* 4"/);
  assert.match(yaml, /track-faers:[\s\S]*?permissions:[\s\S]*?issues:\s*write/);
  assert.match(yaml, /collect-and-verify:[\s\S]*?if: github\.ref == 'refs\/heads\/main' && github\.event_name != 'pull_request'/);
  assert.match(yaml, /Aggregate public counts only/);
  assert.match(yaml, /npm run openfda-faers:collect:dev/);
});

test("preserves inconsistent-2x2-margins review flag through buildManifest", async () => {
  const mkResp = (serious, nonSerious) => ({
    ok: true,
    status: 200,
    json: async () => ({
      meta: { last_updated: "2026-10-28" },
      results: [
        { term: 1, count: serious },
        { term: 2, count: nonSerious },
      ],
    }),
  });
  const fetchImpl = async (url) => {
    if (!url.includes("search=")) return mkResp(60, 40);
    if (url.includes("receivedate")) return mkResp(1, 1);
    if (url.includes("IBUPROFEN") && url.includes("PEPTIC")) return mkResp(5, 5);
    if (url.includes("IBUPROFEN")) return mkResp(40, 30);
    if (url.includes("PEPTIC")) return mkResp(30, 30);
    throw new Error(`Unexpected openFDA URL in regression test: ${url}`);
  };
  const manifest = await buildManifest({
    cohort: {
      schemaVersion: 1,
      purpose: "Regression fixture for negative d cell in 2x2 contingency table.",
      termVerification: "VERIFIED",
      termVerificationDate: "2026-12-07",
      pairs: [
        {
          drugGenericName: "IBUPROFEN",
          drugClass: "NSAID",
          meddraPt: "PEPTIC ULCER",
          secondaryConditionSlug: "peptic-ulcer-disease",
          expectedSignal: false,
        },
      ],
    },
    inventory: {
      slugs: new Set(["peptic-ulcer-disease"]),
      knowledgeBaseFileCount: 1,
      inventorySha256: "a".repeat(64),
      citationText: [],
    },
    fetchImpl,
    wait: async () => {},
  });
  validateManifest(manifest);
  assert.equal(manifest.records.length, 1);
  const [record] = manifest.records;
  assert.equal(record.signalDetected, false);
  assert.equal(record.prr, null);
  assert.equal(record.needsReview, true);
  assert.equal(record.reviewReason, "inconsistent-2x2-margins");
});
