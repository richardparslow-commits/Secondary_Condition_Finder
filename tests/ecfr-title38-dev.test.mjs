import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  buildManifest,
  collapseVersions,
  dateWithinWindow,
  extractCfrReferences,
  extractDiagnosticCodes,
  normalizeXmlSection,
  parseXmlSections,
} from "../scripts/lib/ecfr-title38-collect.mjs";
import {
  assertDevAdmin,
  applyManifest,
  canonical,
  recordRows,
  statements,
  validateManifest,
  verifyManifest,
} from "../scripts/tiger-ecfr-title38-dev.mjs";

const checkedAt = "2026-12-07T22:00:00.000Z";

test("extracts and normalizes only Title 38 Parts 3 and 4 section references", () => {
  const refs = extractCfrReferences("38 C.F.R. § 3.310(a); 38 CFR 4.71a; 38 CFR Part 17, § 17.32; 49 CFR 4.2");
  assert.deepEqual(refs, [
    { part: 3, sectionId: "3.310" },
    { part: 4, sectionId: "4.71a" },
  ]);
});

test("collapses eCFR content versions to the newest revision per section", () => {
  const latest = collapseVersions([
    { identifier: "3.310", amendment_date: "2020-01-01", issue_date: "2020-01-01", heading: "old", substantive: false },
    { identifier: "3.310", amendment_date: "2024-04-16", issue_date: "2024-04-16", heading: "new", substantive: true },
    { identifier: "3.311", amendment_date: "2022-04-01", issue_date: "2022-04-01", removed: true },
  ], 3);
  assert.equal(latest.get("3.310").heading, "new");
  assert.equal(latest.get("3.310").versionCount, 2);
  assert.equal(latest.get("3.310").substantive, true);
  assert.equal(latest.get("3.311").removed, true);
  assert.equal(latest.has("4.130"), false);
});

test("applies the amendment lookback window against the source currency date", () => {
  assert.equal(dateWithinWindow("2026-11-20", "2026-12-03", 30), true);
  assert.equal(dateWithinWindow("2026-11-02", "2026-12-03", 30), false);
  assert.equal(dateWithinWindow("2026-12-04", "2026-12-03", 30), false);
  assert.equal(dateWithinWindow(null, "2026-12-03", 30), false);
});

test("hashes DIV8 and DIV9 content independent of formatting and extracts Part 4 codes", () => {
  const one = '<DIV8 N="4.71a" TYPE="SECTION"><HEAD>Diagnostic Code 5237</HEAD><P>Text</P></DIV8>';
  const two = '<DIV8   TYPE="SECTION" N="4.71a">\n <HEAD>Diagnostic   Code 5237</HEAD>\n<P>Text</P>\n</DIV8>';
  assert.equal(normalizeXmlSection("<P>alpha</P>  <P>beta</P>"), normalizeXmlSection("<P>alpha</P>\n<P>beta</P>"));
  const left = parseXmlSections(one, 4);
  const right = parseXmlSections(two, 4);
  assert.equal(left.get("4.71a").contentSha256, right.get("4.71a").contentSha256);
  assert.deepEqual(left.get("4.71a").diagnosticCodes, ["5237"]);
  assert.deepEqual(extractDiagnosticCodes("Diagnostic Codes 5000, 5237 and 9999; code 4999"), ["5000", "5237", "9999"]);
  assert.equal(parseXmlSections('<DIV9 N="4.A" TYPE="APPENDIX"><P>Appendix</P></DIV9>', 4).get("4.a").sectionType, "appendix");
});

test("setup is pinned to the designated DEV service and refuses other hosts", () => {
  const valid = {
    PGHOST: "lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com",
    PGPORT: "30169", PGDATABASE: "tsdb", PGUSER: "tsdbadmin",
    PGPASSWORD: "test-only", TIGER_LAB_ENDPOINT: "direct",
  };
  assert.doesNotThrow(() => assertDevAdmin("lntiisvfhb", valid));
  assert.throws(() => assertDevAdmin("gy4oqxw7um", valid));
  assert.throws(() => assertDevAdmin("yc5kzxwazj", valid));
  assert.throws(() => assertDevAdmin("lntiisvfhb", { ...valid, PGHOST: "yc5kzxwazj.tsdb.cloud.timescale.com" }));
  assert.throws(() => assertDevAdmin("lntiisvfhb", { ...valid, PGPORT: "6543" }));
});

test("hypertable DDL keeps time-key, retention, post-commit refresh, and append-only boundaries", () => {
  const sql = statements().join("\n");
  assert.match(sql, /checked_at\s+TIMESTAMPTZ\s+NOT NULL/i);
  assert.match(sql, /PRIMARY KEY \(part, section_id, checked_at\)/i);
  assert.match(sql, /by_range\('checked_at', INTERVAL '30 days'\)/i);
  assert.match(sql, /INTERVAL '730 days'/i);
  assert.match(sql, /SECURITY DEFINER/i);
  assert.match(sql, /recent_part34_changes/i);
  assert.match(sql, /DISTINCT ON \(section_probe_runs\.part, section_probe_runs\.section_id COLLATE "C"\)/i);
  assert.match(sql, /GRANT SELECT, INSERT ON scf_ecfr_title38_dev\.section_probe_runs/i);
  assert.doesNotMatch(sql, /GRANT\s+(?:ALL|UPDATE|DELETE)[^;]*section_probe_runs/i);
  assert.match(sql, /ORDER BY section_probe_runs\.part, section_probe_runs\.section_id COLLATE "C"/i);
  assert.match(verifyManifest.toString(), /ORDER BY section_probe_runs\.part, section_probe_runs\.section_id COLLATE "C"/i);
  assert.match(sql, /INTERVAL '30 days'[\s\S]*?INTERVAL '1 hour'/i);
});

test("manifest validation, post-commit refresh, row projection, and tamper detection", async () => {
  const references = [{ part: 3, sectionId: "3.310", kbCount: 2 }];
  const inventory = { knowledgeBaseFileCount: 1, regulatoryActionFileCount: 0,
    referencedPart3SectionCount: 1, referencedPart4SectionCount: 0,
    inventorySha256: "", references };
  // Inventory hashes use the same stable JSON representation as the collector.
  inventory.inventorySha256 = createHash("sha256").update(canonical(references)).digest("hex");
  const versionsByPart = new Map([[3, new Map([["3.310", {
    part: 3, sectionId: "3.310", subpart: "Subpart A", sectionType: "section",
    heading: "Service connection", amendmentDate: "2024-04-16", issueDate: "2024-04-16",
    versionCount: 2, substantive: true, removed: false,
  }]])], [4, new Map()]]);
  const xmlByPart = new Map([[3, new Map([["3.310", { sectionId: "3.310", sectionType: "section", contentSha256: "a".repeat(64), diagnosticCodes: [] }]])], [4, new Map()]]);
  const doc = buildManifest({ checkedAt, title38: { upToDateAsOf: "2026-12-03", latestAmendedOn: null, latestIssueDate: "2026-12-03" }, inventory,
    versionsByPart, xmlByPart, corrections: [], lookbackDays: 30 });
  validateManifest(doc);
  assert.deepEqual(doc.references, references);
  assert.equal(recordRows(doc)[0].kb_reference_count, 2);
  const calls = [];
  await applyManifest({ query: async (sql) => { calls.push(sql); return { rows: [] }; } }, doc, { warn: () => {} });
  assert.ok(calls.findIndex((sql) => sql === "COMMIT") < calls.findIndex((sql) => sql.startsWith("CALL scf_ecfr_title38_dev.refresh_recent_summary")));
  let fallbackWarning = "";
  await applyManifest({ query: async (sql) => {
    if (sql.startsWith("CALL scf_ecfr_title38_dev.refresh_recent_summary")) throw Object.assign(new Error("refresh blocked in transaction"), { code: "25001" });
    return { rows: [] };
  } }, doc, { warn: (message) => { fallbackWarning = message; } });
  assert.match(fallbackWarning, /25001/);
  const changed = structuredClone(doc);
  changed.records[0].heading = "tampered";
  assert.throws(() => validateManifest(changed), /record metadata hash mismatch/);
});

test("workflow gives the human handoff issue scope write access and keeps probes on main", async () => {
  const yaml = await readFile(new URL("../.github/workflows/ecfr-title38-dev.yml", import.meta.url), "utf8");
  assert.match(yaml, /track-ecfr:[\s\S]*?permissions:[\s\S]*?issues:\s*write/);
  assert.match(yaml, /collect-and-verify:[\s\S]*?if: github\.ref == 'refs\/heads\/main' && github\.event_name != 'pull_request'/);
  assert.match(yaml, /cron: "17 6 \* \* 2,5"/);
  assert.match(yaml, /No section text or personal information is included/);
});

test("uses versioner name for heading instead of CFR title number and scopes correction review to lookback window", () => {
  const latest = collapseVersions([
    { identifier: "4.71a", title: "38", name: "Schedule of ratings-musculoskeletal system.", amendment_date: "2025-01-14", issue_date: "2025-04-01" },
  ], 4);
  assert.equal(latest.get("4.71a").heading, "Schedule of ratings-musculoskeletal system.");

  const references = [{ part: 4, sectionId: "4.71a", kbCount: 1 }];
  const inventory = {
    knowledgeBaseFileCount: 1, regulatoryActionFileCount: 0,
    referencedPart3SectionCount: 0, referencedPart4SectionCount: 1,
    inventorySha256: createHash("sha256").update(canonical(references)).digest("hex"),
    references,
  };
  const xmlByPart = new Map([[3, new Map()], [4, new Map([["4.71a", { sectionId: "4.71a", sectionType: "section", contentSha256: "b".repeat(64), diagnosticCodes: ["5002"] }]])]]);
  const historical = buildManifest({
    checkedAt,
    title38: { upToDateAsOf: "2026-12-03", latestAmendedOn: "2026-08-27", latestIssueDate: "2026-08-27" },
    inventory,
    versionsByPart: new Map([[3, new Map()], [4, latest]]),
    xmlByPart,
    corrections: { ecfr_corrections: [{ cfr_references: [{ cfr_reference: "38 CFR 4.71a" }], error_corrected: "2021-02-09" }] },
    lookbackDays: 30,
  });
  validateManifest(historical);
  assert.equal(historical.records[0].latestCorrectionDate, "2021-02-09");
  assert.equal(historical.records[0].needsReview, false);

  const recent = buildManifest({
    checkedAt,
    title38: { upToDateAsOf: "2026-12-03", latestAmendedOn: "2026-08-27", latestIssueDate: "2026-08-27" },
    inventory,
    versionsByPart: new Map([[3, new Map()], [4, latest]]),
    xmlByPart,
    corrections: { ecfr_corrections: [{ cfr_references: [{ cfr_reference: "38 CFR 4.71a" }], error_corrected: "2026-11-25" }] },
    lookbackDays: 30,
  });
  validateManifest(recent);
  assert.equal(recent.records[0].latestCorrectionDate, "2026-11-25");
  assert.equal(recent.records[0].needsReview, true);
});
