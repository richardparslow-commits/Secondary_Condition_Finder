import test from "node:test";
import assert from "node:assert/strict";
import {
  epmcRetractionFlag, extractDoi, extractPmid, hashMetadata, publicationTypes, retractionFlag,
} from "../scripts/lib/citation-triage-collect.mjs";
import {
  assertDevAdmin, recordRows, statements, validateManifest,
} from "../scripts/tiger-citation-triage-dev.mjs";

test("extracts PubMed ids and DOIs from citation URLs and citation strings", () => {
  assert.equal(extractPmid("https://pubmed.ncbi.nlm.nih.gov/12345678/"), "12345678");
  assert.equal(extractDoi("https://doi.org/10.1000/ABC.1"), "10.1000/abc.1");
  assert.equal(extractDoi("", "Smith et al. doi:10.1234/example.7."), "10.1234/example.7");
});

test("recognizes current PubMed retraction publication types", () => {
  assert.deepEqual(publicationTypes({ pubtype: ["Retraction Notice", "Retracted Publication"] }), [
    "Retracted Publication", "Retraction Notice",
  ]);
  assert.equal(retractionFlag(["Retracted Publication"]), true);
  assert.equal(retractionFlag(["Retraction Notice"]), true);
  assert.equal(retractionFlag(["Retraction of Publication"]), false);
});

test("setup is pinned to the designated DEV-only service and endpoint", () => {
  const approved = {
    PGHOST: "lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com",
    PGPORT: "30169",
    PGDATABASE: "tsdb",
    PGUSER: "tsdbadmin",
    PGPASSWORD: "fixture-only",
    TIGER_LAB_ENDPOINT: "direct",
  };
  assert.doesNotThrow(() => assertDevAdmin("lntiisvfhb", approved));
  assert.throws(() => assertDevAdmin("gy4oqxw7um", approved));
  assert.throws(() => assertDevAdmin("lntiisvfhb", { ...approved, PGHOST: "production.invalid" }));
});

test("hypertable schema preserves time-key, retention, refresh and append-only boundaries", () => {
  const sql = statements().join("\n");
  assert.match(sql, /checked_at TIMESTAMPTZ NOT NULL/);
  assert.match(sql, /epmc_found BOOLEAN NOT NULL/);
  assert.match(sql, /PRIMARY KEY \(pmid, checked_at\)/);
  assert.match(sql, /by_range\('checked_at', INTERVAL '30 days'\)/);
  assert.match(sql, /start_offset => INTERVAL '30 days'/);
  assert.match(sql, /INTERVAL '730 days'/);
  assert.match(sql, /refresh_recent_summary\(\)/);
  assert.match(sql, /SECURITY DEFINER/);
  assert.doesNotMatch(sql, /GRANT\s+(?:UPDATE|DELETE)/i);
});

test("manifest validation and row projection preserve PubMed and Europe PMC flags", () => {
  const row = {
    pmid: "12345678", pubmedFound: true, pubTypes: ["Journal Article"],
    pubmedRetracted: false, epmcFound: true, epmcRetracted: false,
    epmcOpenAccess: true, epmcHasTextMinedTerms: true, epmcInEpmc: true,
    fullTextUrl: "https://europepmc.org/articles/PMC123456", title: "Example title",
    journal: "Example Journal", pubYear: 2024, disagreement: false,
    needsReview: false,
  };
  row.metadataSha256 = hashMetadata(row);
  const manifest = {
    schemaVersion: 1, checkedAt: "2026-12-07T00:00:00.000Z",
    runId: "123e4567-e89b-42d3-a456-426614174000",
    inventory: { uniqueUrlCount: 1, inventorySha256: "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945" }, references: [], records: [row],
  };
  assert.equal(validateManifest(manifest), manifest);
  const projected = recordRows(manifest)[0];
  assert.equal(projected.pmid, "12345678");
  assert.equal(projected.epmc_found, true);
  assert.equal(projected.epmc_has_fulltext, true);
  assert.equal(projected.needs_review, false);
  assert.equal(projected.http_status, 200);
  const tampered = structuredClone(manifest);
  tampered.records[0].title = "altered after collection";
  assert.throws(() => validateManifest(tampered), /record metadata hash mismatch/);
});

test("detects Europe PMC retractions from core pubTypeList and commentCorrectionList", () => {
  assert.equal(epmcRetractionFlag(undefined), null);
  assert.equal(epmcRetractionFlag({ isRetracted: "Y" }), true);
  assert.equal(epmcRetractionFlag({ isRetracted: "N" }), false);
  assert.equal(epmcRetractionFlag({ pubTypeList: { pubType: ["Journal Article"] } }), false);
  assert.equal(epmcRetractionFlag({ pubTypeList: { pubType: ["Retracted Publication", "Journal Article"] } }), true);
  assert.equal(
    epmcRetractionFlag({
      pubTypeList: { pubType: ["Journal Article"] },
      commentCorrectionList: { commentCorrection: [{ type: "Retraction in" }] },
    }),
    true,
  );
});
