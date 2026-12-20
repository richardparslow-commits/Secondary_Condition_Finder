import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  REPO_ROOT,
  STEP9_B6_SCRIPTS,
  STEP9_EXPECTED,
  STEP9_OUTPUT_DIR_REL,
  STEP9_OUTPUT_FILES,
  STEP9_PINNED_INPUT_PATHS,
  buildStep9Phase1Reconciliation,
  checkStep9ArtifactsOnDisk,
  writeStep9Artifacts,
} from "../scripts/reconciliation/build-step9-phase1-reconciliation.mjs";

const BUILDER_SCRIPT = resolve(
  REPO_ROOT,
  "scripts/reconciliation/build-step9-phase1-reconciliation.mjs",
);
const COMMITTED_OUT_DIR = resolve(REPO_ROOT, STEP9_OUTPUT_DIR_REL);

test("Step 9 reconciliation builder is byte-deterministic across repeated in-memory builds", () => {
  const first = buildStep9Phase1Reconciliation();
  const second = buildStep9Phase1Reconciliation();
  assert.deepEqual([...first.files.keys()], [...STEP9_OUTPUT_FILES]);
  for (const name of STEP9_OUTPUT_FILES) {
    assert.equal(first.files.get(name), second.files.get(name), `drift on ${name}`);
  }
});

test("committed data/reconciliation/step9-phase1-summary matches --check byte-for-byte with zero writes", () => {
  const proc = spawnSync(process.execPath, [BUILDER_SCRIPT, "--check"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  assert.equal(proc.status, 0, proc.stderr || proc.stdout);
  const summary = JSON.parse(proc.stdout.trim());
  assert.equal(summary.status, "STEP9_RECONCILIATION_EXACT_BYTE_PARITY");
  assert.equal(summary.identities, STEP9_EXPECTED.historicalBaselineIdentities);
  assert.equal(summary.pathways, STEP9_EXPECTED.totalPathways);
  assert.equal(summary.references, STEP9_EXPECTED.totalReferences);
  assert.equal(summary.waves, STEP9_EXPECTED.totalActiveWaves);
  assert.equal(summary.b6ScriptsVerified, STEP9_EXPECTED.b6ScriptCount);
  assert.equal(summary.automatedMedicalApprovals, 0);
  assert.equal(summary.runtimeEligible, false);
  assert.equal(summary.releaseReady, false);
});

test("Step 9 pins exact 819/875/1704/69/128/110/8 counts, dynamic scope contract, and zero approvals", () => {
  const { cohortPartitionAuditDoc, tigerDevAndRunIdDoc, releaseScopeAndGatesDoc, manifestDoc } =
    buildStep9Phase1Reconciliation();

  assert.equal(
    Object.keys(manifestDoc.inputs).length,
    STEP9_PINNED_INPUT_PATHS.length,
    "expected all 13 upstream manifests pinned",
  );
  assert.equal(manifestDoc.counts.exactDisjointPartitionUnion, 819);
  assert.equal(manifestDoc.counts.step6DraftConditions, 324);
  assert.equal(manifestDoc.counts.step7NoSuggestionConditions, 245);
  assert.equal(manifestDoc.counts.step7ResearchableConditions, 242);
  assert.equal(manifestDoc.counts.step7QuarantinedPointers, 3);
  assert.equal(manifestDoc.counts.step8PublishedConditions, 250);
  assert.equal(manifestDoc.counts.distinct324OverlapCount, 128);
  assert.equal(manifestDoc.counts.totalActiveWaves, 68);
  assert.equal(manifestDoc.counts.totalPathways, 875);
  assert.equal(manifestDoc.counts.totalReferences, 1704);
  assert.equal(manifestDoc.counts.verifiedReferences, 398);
  assert.equal(manifestDoc.counts.unverifiedReferences, 1306);
  assert.equal(manifestDoc.counts.digestExemptedReferences, 1700);
  assert.equal(manifestDoc.counts.digestedReferences, 4);
  assert.equal(manifestDoc.counts.actionableDigestReferences, 0);
  assert.equal(manifestDoc.counts.step4bExactLabelCandidates, 109);
  assert.equal(manifestDoc.counts.step4bNoExactLabelCandidates, 707);
  assert.equal(manifestDoc.counts.step4bQuarantinedPointers, 3);
  assert.equal(manifestDoc.counts.snomedCandidates, 0);
  assert.equal(manifestDoc.counts.tigerPublishedPathwayDelta, 110);
  assert.equal(manifestDoc.counts.b6HardcodedScriptsVerified, STEP9_B6_SCRIPTS.length);
  assert.equal(manifestDoc.counts.approvedAdmissions, 0);
  assert.equal(manifestDoc.counts.ownerRemovals, 0);
  assert.equal(manifestDoc.counts.derivedReleaseScopeIdentities, 819);
  assert.equal(manifestDoc.counts.releaseScopeManifestCount, 0);
  assert.equal(manifestDoc.counts.completedHumanReviews, 0);
  assert.equal(manifestDoc.counts.enrolledReviewers, 0);

  assert.equal(cohortPartitionAuditDoc.identityPartition.exactDisjointPartition, true);
  assert.equal(cohortPartitionAuditDoc.pathwayParity.exactPairSetParity, true);
  assert.equal(tigerDevAndRunIdDoc.tigerDevEditions.futureReleaseEdition.edition, null);
  assert.equal(
    tigerDevAndRunIdDoc.tigerDevEditions.futureReleaseEdition.status,
    "NOT_YET_GENERATED",
  );
  assert.equal(
    releaseScopeAndGatesDoc.dynamicReleaseScopeContract.historicalBaselineNeverUsedAsReleaseDenominator,
    true,
  );
  assert.equal(manifestDoc.clinicalApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.terminologyApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.regulatoryApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.automatedMedicalApprovals, 0);
  assert.equal(manifestDoc.runtimeEligible, false);
  assert.equal(manifestDoc.releaseReady, false);
});

test("--check fails closed on tampered file, missing file, or undeclared extra file", () => {
  const work = mkdtempSync(join(tmpdir(), "scf-step9-tamper-"));
  try {
    const built = buildStep9Phase1Reconciliation();
    writeStep9Artifacts(work, built);
    assert.deepEqual(checkStep9ArtifactsOnDisk(work, built), []);

    writeFileSync(join(work, "undeclared-extra.json"), "{}\n", "utf8");
    const extraErrs = checkStep9ArtifactsOnDisk(work, built);
    assert.ok(extraErrs.some((e) => e.includes("Undeclared")));
    rmSync(join(work, "undeclared-extra.json"));

    rmSync(join(work, "release-scope-and-gates-ledger.json"));
    const missingErrs = checkStep9ArtifactsOnDisk(work, built);
    assert.ok(missingErrs.some((e) => e.includes("Missing")));
    writeFileSync(
      join(work, "release-scope-and-gates-ledger.json"),
      built.files.get("release-scope-and-gates-ledger.json"),
      "utf8",
    );

    const original = readFileSync(join(work, "cohort-partition-audit.json"), "utf8");
    writeFileSync(join(work, "cohort-partition-audit.json"), `${original} `, "utf8");
    const tamperErrs = checkStep9ArtifactsOnDisk(work, built);
    assert.ok(tamperErrs.some((e) => e.includes("Digest mismatch")));

    const proc = spawnSync(process.execPath, [BUILDER_SCRIPT, "--check", "--out", work], {
      cwd: REPO_ROOT,
      encoding: "utf8",
    });
    assert.notEqual(proc.status, 0);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("committed directory matches declared artifact set with no stale files", () => {
  const built = buildStep9Phase1Reconciliation();
  assert.deepEqual(checkStep9ArtifactsOnDisk(COMMITTED_OUT_DIR, built), []);
  assert.ok(fileURLToPath(import.meta.url).endsWith("reconciliation-step9-builder.test.mjs"));
});
