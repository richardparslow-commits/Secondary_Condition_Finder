import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  ALLOWED_OFFICIAL_HOSTS,
  FIXTURE_PATH,
  LEGAL_STATUS,
  ROOT,
  assertSafeOutputDir,
  buildDossier,
  checkArtifacts,
  loadFixture,
} from "../scripts/automation/va-legal-authorities-queue.mjs";

test("VA legal authority queue is deterministic, fail-closed, and strictly official-host grounded", () => {
  const first = buildDossier();
  const second = buildDossier();
  assert.deepEqual(first, second);

  const { dossier, coverage } = first;
  assert.equal(dossier.approval, "NOT_GRANTED");
  assert.equal(dossier.runtimeEligible, false);
  assert.equal(dossier.dataTreeUntouched, true);
  assert.equal(dossier.sealedStep7Untouched, true);
  assert.equal(dossier.legalHumanApprovals, 0);
  assert.equal(dossier.productionChanges, 0);
  assert.equal(dossier.bvaFactPatternRecordsImported, 0);

  assert.equal(coverage.records, 11);
  assert.deepEqual(coverage.records_by_kind, {
    statute: 4,
    regulation: 2,
    manual: 2,
    court_case: 3,
  });
  assert.equal(coverage.official_primary_source_records, 10);
  assert.equal(coverage.indirect_official_case_citations, 1);
  assert.equal(coverage.reconciliation_issues, 5);
  assert.equal(coverage.legal_human_approvals, 0);
  assert.equal(coverage.production_changes, 0);

  for (const rec of dossier.records) {
    const parsed = new URL(rec.sourceUrl);
    assert.equal(parsed.protocol, "https:");
    assert.ok(ALLOWED_OFFICIAL_HOSTS.has(parsed.hostname));
    assert.equal(rec.authorityStatus, LEGAL_STATUS);
    assert.ok(rec.reviewFlags.includes(LEGAL_STATUS));
    assert.match(rec.sourceDate, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test("Allen v. Brown, 38 CFR 20.1303, and 38 CFR 3.310(b)/M21-1/Spicer reconciliation constraints hold", () => {
  const { dossier, coverage } = buildDossier();
  const byId = new Map(dossier.records.map((r) => [r.id, r]));

  const allen = byId.get("cavc-allen-1995");
  assert.ok(allen);
  assert.equal(allen.docket, "93-245");
  assert.equal(allen.decisionDate, "1995-03-17");
  assert.equal(allen.sourceRole, "OFFICIAL_COURT_SECONDARY_CITATION");
  assert.ok(allen.reviewFlags.includes("ORIGINAL_OPINION_URL_NOT_YET_VERIFIED"));
  assert.ok(allen.reviewFlags.includes("ORIGINAL_SLIP_OPINION_PDF_NOT_HOSTED_ON_CAVC"));
  assert.equal(allen.officialSupplementalRefs.length, 2);

  const rule1303 = byId.get("cfr-201303");
  assert.ok(rule1303);
  assert.equal(rule1303.sourceDate, "2026-12-22");
  assert.equal(rule1303.effectiveDate, "1992-02-03");
  assert.ok(rule1303.reviewFlags.includes("BVA_NONPRECEDENTIAL_GUARDRAIL"));

  const cfr3310 = byId.get("cfr-3310");
  assert.ok(cfr3310);
  assert.equal(cfr3310.sourceDate, "2026-12-22");
  assert.ok(coverage.flags.CFR_M21_SPICER_AGGRAVATION_RECONCILIATION >= 5);

  const issueIds = new Set(dossier.reconciliationIssues.map((i) => i.issueId));
  assert.ok(issueIds.has("reconcile-spicer-but-for-and-treatment-interference"));
  assert.ok(issueIds.has("reconcile-3310b-natural-progress-vs-may2026-m21"));
  assert.ok(issueIds.has("reconcile-allen-baseline-vs-ward-nonpermanent-worsening"));
  assert.ok(issueIds.has("reconcile-bva-201303-nonprecedential-guardrail"));
  for (const issue of dossier.reconciliationIssues) {
    assert.equal(issue.reviewStatus, LEGAL_STATUS);
  }
});

test("committed docs/research-dev/va-legal-authorities artifacts match byte-for-byte", () => {
  const { coverage } = checkArtifacts();
  assert.equal(coverage.records, 11);
});

test("refuses writes inside frozen data/ tree and rejects tampered approval or unofficial hosts", () => {
  assert.throws(() => assertSafeOutputDir(path.join(ROOT, "data")));
  assert.throws(() =>
    assertSafeOutputDir(path.join(ROOT, "data/research/va-legal-authorities")),
  );

  const tmpDir = mkdtempSync(path.join(os.tmpdir(), "scf-va-legal-test-"));
  try {
    const raw = JSON.parse(readFileSync(FIXTURE_PATH, "utf8"));

    const granted = structuredClone(raw);
    granted.approval = "GRANTED";
    const grantedPath = path.join(tmpDir, "granted.json");
    writeFileSync(grantedPath, JSON.stringify(granted), "utf8");
    assert.throws(() => loadFixture(grantedPath));

    const unofficial = structuredClone(raw);
    unofficial.records[0].sourceUrl = "https://example.com/38-usc-1110";
    const unofficialPath = path.join(tmpDir, "unofficial.json");
    writeFileSync(unofficialPath, JSON.stringify(unofficial), "utf8");
    assert.throws(() => loadFixture(unofficialPath));

    const disguisedAllen = structuredClone(raw);
    const allen = disguisedAllen.records.find((r) => r.id === "cavc-allen-1995");
    allen.sourceRole = "PRIMARY_OFFICIAL";
    const disguisedPath = path.join(tmpDir, "allen.json");
    writeFileSync(disguisedPath, JSON.stringify(disguisedAllen), "utf8");
    assert.throws(() => loadFixture(disguisedPath));
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});
