import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  buildSearchUrl,
  collect,
  extractCfrReferences,
  extractRins,
  inventoryRegulatoryContext,
  normalizeDocument,
} from "../scripts/lib/federal-register-collect.mjs";
import {
  applyManifest,
  assertDevAdmin,
  recordRows,
  statements,
  validateManifest,
  verifyManifest,
} from "../scripts/tiger-federal-register-dev.mjs";

test("inventories live regulatory-actions RINs, document numbers, and KB CFR sections", async () => {
  const inv = await inventoryRegulatoryContext();
  assert.ok(inv.regulatoryActionFileCount >= 4);
  assert.ok(inv.trackedRins.includes("2900-AR75"));
  assert.ok(inv.trackedDocumentNumbers.includes("2026-01188"));
  assert.ok(inv.kbReferencedSectionCount > 0);
  assert.match(inv.inventorySha256, /^[a-f0-9]{64}$/);
});

test("extracts Title 38 Parts 3 and 4 sections and 2900-XXXX RINs", () => {
  assert.deepEqual(
    extractCfrReferences("Amending 38 CFR 3.317, 38 CFR § 3.320, and 38 C.F.R. 4.104"),
    [
      { part: 3, sectionId: "3.317" },
      { part: 3, sectionId: "3.320" },
      { part: 4, sectionId: "4.104" },
    ],
  );
  assert.deepEqual(extractRins("Docket VA-2026-VBA-0001 (RIN 2900-AR75 and 2900-as40)"), ["2900-AR75", "2900-AS40"]);
});

test("builds VA Federal Register search URLs and paginates with retry on 429/5xx", async () => {
  const url = new URL(buildSearchUrl({ sinceDate: "2026-09-01", page: 2, perPage: 100 }));
  assert.equal(url.origin + url.pathname, "https://www.federalregister.gov/api/v1/documents.json");
  assert.deepEqual(url.searchParams.getAll("conditions[agencies][]"), ["veterans-affairs-department"]);
  assert.deepEqual(url.searchParams.getAll("conditions[type][]"), ["RULE", "PRORULE", "NOTICE"]);
  assert.equal(url.searchParams.get("conditions[publication_date][gte]"), "2026-09-01");
  assert.equal(url.searchParams.get("page"), "2");

  const inv = await inventoryRegulatoryContext();
  let calls = 0;
  const fetchImpl = async (reqUrl) => {
    calls += 1;
    if (calls === 1) {
      return new Response("rate limited", { status: 429, headers: { "retry-after": "0" } });
    }
    const parsed = new URL(reqUrl);
    const page = Number(parsed.searchParams.get("page"));
    return new Response(
      JSON.stringify({
        count: 2,
        total_pages: 2,
        results: page === 1
          ? [{
              document_number: "2026-99001",
              citation: "91 FR 50001",
              title: "Toxic Exposure Adjudication Rule",
              type: "Rule",
              publication_date: "2026-12-01",
              effective_on: "2026-12-20",
              comments_close_on: null,
              regulation_id_numbers: ["2900-AR75"],
              cfr_references: [{ title: 38, part: inv.kbReferences[0].part }],
              abstract: `Updates 38 CFR ${inv.kbReferences[0].sectionId} for secondary claims.`,
              html_url: "https://www.federalregister.gov/d/2026-99001",
            }]
          : [{
              document_number: "2026-99002",
              citation: "91 FR 50050",
              title: "VA Medical Center Parking Notice",
              type: "Notice",
              publication_date: "2026-12-02",
              cfr_references: [],
              abstract: "Routine facility notice unrelated to Title 38.",
            }],
      }),
      { status: 200 },
    );
  };

  const manifest = await collect({
    checkedAt: "2026-12-08T07:13:00.000Z",
    sinceDate: "2026-09-09",
    inventory: inv,
    fetchImpl,
    wait: async () => {},
  });

  assert.equal(calls, 3);
  assert.equal(manifest.records.length, 1);
  assert.equal(manifest.records[0].documentNumber, "2026-99001");
  assert.equal(manifest.records[0].needsReview, true);
  assert.deepEqual(manifest.records[0].reviewReasons, [
    "kb-section-rulemaking",
    "tracked-rin-new-document",
    "upcoming-effective-date",
  ]);
});

test("classifies tracked documents without false untracked flags and detects open comments", () => {
  const inventory = {
    trackedRins: ["2900-AR32"],
    trackedDocumentNumbers: ["2026-01188"],
    kbReferences: [{ part: 3, sectionId: "3.152", kbCount: 2 }],
  };
  const trackedFinal = normalizeDocument(
    {
      document_number: "2026-01188",
      citation: "91 FR 2709",
      title: "Clarification of VA's Processing of Survivors Benefits Claims",
      type: "Rule",
      publication_date: "2026-01-22",
      effective_on: "2026-02-23",
      regulation_id_numbers: ["2900-AR32"],
      cfr_references: [{ title: 38, part: 3 }],
      abstract: "Amends 38 CFR 3.152.",
    },
    { checkedDate: "2026-12-08", inventory },
  );
  assert.equal(trackedFinal.isTrackedDocument, true);
  assert.equal(trackedFinal.needsReview, true);
  assert.deepEqual(trackedFinal.reviewReasons, ["kb-section-rulemaking"]);

  const openNprm = normalizeDocument(
    {
      document_number: "2026-88123",
      citation: "91 FR 60123",
      title: "Proposed Rating Schedule Update",
      type: "Proposed Rule",
      publication_date: "2026-12-01",
      comments_close_on: "2027-01-15",
      cfr_references: [{ title: 38, part: 4 }],
      abstract: "Revises 38 CFR Part 4 criteria.",
    },
    { checkedDate: "2026-12-08", inventory },
  );
  assert.equal(openNprm.openCommentPeriod, true);
  assert.deepEqual(openNprm.reviewReasons, ["open-comment-period", "untracked-title38-rulemaking"]);

  const outOfScopeGrant = normalizeDocument(
    {
      document_number: "2026-23886",
      citation: "91 FR 75814",
      title: "Streamlining Grants for Adaptive Sports Programs",
      type: "Proposed Rule",
      publication_date: "2026-11-24",
      comments_close_on: "2027-01-25",
      effective_on: "2026-12-20",
      regulation_id_numbers: ["2900-AS64"],
      cfr_references: [{ title: 38, part: 77 }],
      abstract: "Updates grant application rules under 38 CFR Part 77.",
    },
    { checkedDate: "2026-12-08", inventory },
  );
  assert.equal(outOfScopeGrant.openCommentPeriod, true);
  assert.equal(outOfScopeGrant.upcomingEffectiveDate, true);
  assert.equal(outOfScopeGrant.needsReview, false);
  assert.deepEqual(outOfScopeGrant.reviewReasons, []);

  const outOfScopeLoanNotice = normalizeDocument(
    {
      document_number: "2026-21800",
      citation: "91 FR 60000",
      title: "Agency Information Collection Activity: Maintenance of Records Under 38 CFR 36.4333",
      type: "Notice",
      publication_date: "2026-10-26",
      comments_close_on: "2026-12-28",
      cfr_references: [],
      abstract: "Paperwork Reduction Act notice for 38 CFR 36.4333.",
    },
    { checkedDate: "2026-12-08", inventory },
  );
  assert.equal(outOfScopeLoanNotice.openCommentPeriod, true);
  assert.equal(outOfScopeLoanNotice.needsReview, false);
  assert.deepEqual(outOfScopeLoanNotice.reviewReasons, []);

  const prosePart4Notice = normalizeDocument(
    {
      document_number: "2026-88999",
      citation: "91 FR 60999",
      title: "Request for Information on 38 CFR Part 4 Rating Criteria",
      type: "Notice",
      publication_date: "2026-12-01",
      comments_close_on: "2027-01-15",
      cfr_references: [],
      abstract: "Public comment request affecting 38 CFR Part 4.",
    },
    { checkedDate: "2026-12-08", inventory },
  );
  assert.equal(prosePart4Notice.needsReview, true);
  assert.deepEqual(prosePart4Notice.reviewReasons, ["open-comment-period"]);
});

test("manifest validation, apply, and verify preserve exact hashes and handle SQLSTATE 25001", async () => {
  const inv = await inventoryRegulatoryContext();
  const manifest = await collect({
    checkedAt: "2026-12-08T07:13:00.000Z",
    sinceDate: "2026-11-01",
    inventory: inv,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          count: 1,
          total_pages: 1,
          results: [
            {
              document_number: "2026-77001",
              citation: "91 FR 55001",
              title: "VA Benefits Notice",
              type: "Notice",
              publication_date: "2026-12-05",
              cfr_references: [{ title: 38, part: 3 }],
              abstract: "Informational notice on 38 CFR Part 3.",
            },
          ],
        }),
        { status: 200 },
      ),
    wait: async () => {},
  });

  validateManifest(manifest);
  const rows = recordRows(manifest);
  assert.equal(rows.length, 1);

  const queries = [];
  const warnings = [];
  const fakeDb = {
    async query(sql) {
      queries.push(sql);
      if (sql.startsWith("CALL scf_federal_register_dev.refresh_recent_summary")) {
        const err = new Error("cannot run inside transaction block");
        err.code = "25001";
        throw err;
      }
      if (sql.includes("FROM scf_federal_register_dev.federal_register_probe_runs")) {
        return {
          rows: manifest.records.map((r) => ({
            ...r,
            checkedAt: manifest.checkedAt,
            runId: manifest.runId,
          })),
        };
      }
      if (sql.includes("FROM scf_federal_register_dev.weekly_federal_register_summary")) {
        return { rows: [{ distinct_documents_checked: 1 }] };
      }
      return { rows: [] };
    },
  };

  await applyManifest(fakeDb, manifest, { warn: (msg) => warnings.push(msg) });
  assert.equal(warnings.length, 1);
  assert.ok(queries.some((q) => q.includes("INSERT INTO scf_federal_register_dev.federal_register_probe_runs")));

  const verified = await verifyManifest(fakeDb, manifest);
  assert.equal(verified.status, "EXACT_DEV_MANIFEST_PARITY");
  assert.equal(verified.documentRows, 1);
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
  assert.match(ddl, /CREATE SCHEMA IF NOT EXISTS scf_federal_register_dev/);
  assert.match(ddl, /create_hypertable\(\s*'scf_federal_register_dev\.federal_register_probe_runs'/);
  assert.match(ddl, /weekly_federal_register_summary/);
  assert.match(ddl, /add_compression_policy\(\s*'scf_federal_register_dev\.federal_register_probe_runs', INTERVAL '60 days'/);
  assert.match(ddl, /add_retention_policy\(\s*'scf_federal_register_dev\.federal_register_probe_runs', INTERVAL '730 days'/);
  assert.match(ddl, /GRANT SELECT, INSERT ON scf_federal_register_dev\.federal_register_probe_runs TO scf_evidence_ci_writer/);
  assert.doesNotMatch(ddl, /GRANT (?:UPDATE|DELETE|TRUNCATE) ON scf_federal_register_dev\.federal_register_probe_runs/);
});

test("workflow scopes PR validation and human-review issues without secrets or PHI", () => {
  const wf = fs.readFileSync(".github/workflows/federal-register-dev.yml", "utf8");
  assert.match(wf, /cron: "13 7 \* \* 3"/);
  assert.match(wf, /environment: tiger-dev-research/);
  assert.match(wf, /if: github\.ref == 'refs\/heads\/main' && github\.event_name != 'pull_request'/);
  assert.match(wf, /issues: write/);
});
