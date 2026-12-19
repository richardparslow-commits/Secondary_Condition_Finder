import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  REPO_ROOT,
  STEP6_EXPECTED,
  STEP6_OUTPUT_DIR_REL,
  STEP6_OUTPUT_FILES,
  buildStep6DraftRecovery,
  checkStep6ArtifactsOnDisk,
  writeStep6Artifacts,
} from "../scripts/recovery/build-step6-draft-recovery.mjs";

const BUILDER_SCRIPT = resolve(REPO_ROOT, "scripts/recovery/build-step6-draft-recovery.mjs");
const COMMITTED_OUT_DIR = resolve(REPO_ROOT, STEP6_OUTPUT_DIR_REL);

test("Step 6 recovery builder is byte-deterministic across repeated in-memory builds", () => {
  const first = buildStep6DraftRecovery();
  const second = buildStep6DraftRecovery();
  assert.deepEqual([...first.files.keys()], [...STEP6_OUTPUT_FILES]);
  for (const name of STEP6_OUTPUT_FILES) {
    assert.equal(first.files.get(name), second.files.get(name), `drift on ${name}`);
  }
});

test("committed data/recovery/step6-draft-cohort matches --check byte-for-byte with zero writes", () => {
  const proc = spawnSync(process.execPath, [BUILDER_SCRIPT, "--check"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  assert.equal(proc.status, 0, proc.stderr || proc.stdout);
  const summary = JSON.parse(proc.stdout.trim());
  assert.equal(summary.status, "STEP6_RECOVERY_EXACT_BYTE_PARITY");
  assert.equal(summary.conditions, STEP6_EXPECTED.draftCount);
  assert.equal(summary.waves, STEP6_EXPECTED.waveCount);
  assert.equal(summary.automatedMedicalApprovals, 0);
  assert.equal(summary.runtimeEligible, false);
});

test("Step 6 recovery pins exact 324/517/1324/18/1306/927/21/19 counts and zero approvals", () => {
  const { cohortBatchesDoc, packetsDoc, ledgerDoc, manifestDoc } = buildStep6DraftRecovery();

  assert.equal(manifestDoc.counts.draftConditions, STEP6_EXPECTED.draftCount);
  assert.equal(manifestDoc.counts.suggestionEdges, STEP6_EXPECTED.edgeCount);
  assert.equal(manifestDoc.counts.totalReferences, STEP6_EXPECTED.totalRefs);
  assert.equal(manifestDoc.counts.verifiedReferences, STEP6_EXPECTED.verifiedRefs);
  assert.equal(manifestDoc.counts.unverifiedReferences, STEP6_EXPECTED.unverifiedRefs);
  assert.equal(manifestDoc.counts.digestExemptedReferences, STEP6_EXPECTED.exemptedRefs);
  assert.equal(manifestDoc.counts.openTodos, STEP6_EXPECTED.openTodos);
  assert.equal(manifestDoc.counts.waves, STEP6_EXPECTED.waveCount);
  assert.equal(manifestDoc.counts.wave1Conditions, STEP6_EXPECTED.wave1Count);

  assert.equal(manifestDoc.clinicalApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.terminologyApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.regulatoryApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.automatedMedicalApprovals, 0);
  assert.equal(manifestDoc.runtimeEligible, false);

  for (const w of cohortBatchesDoc.waves) {
    assert.ok(
      w.conditionCount >= STEP6_EXPECTED.minBatchSize &&
        w.conditionCount <= STEP6_EXPECTED.maxBatchSize,
      `${w.waveId} size ${w.conditionCount} outside [${STEP6_EXPECTED.minBatchSize}, ${STEP6_EXPECTED.maxBatchSize}]`,
    );
  }

  const exactReg = packetsDoc.packets.filter(
    (p) => p.regulatoryCandidateStatus === "EXACT_LABEL_CANDIDATES",
  ).length;
  const noExactReg = packetsDoc.packets.filter(
    (p) => p.regulatoryCandidateStatus === "NO_EXACT_LABEL_CANDIDATE",
  ).length;
  assert.equal(exactReg, 22);
  assert.equal(noExactReg, 302);
  assert.ok(packetsDoc.packets.every((p) => p.draftFlag === true && p.runtimeEligible === false));

  assert.equal(ledgerDoc.completedReviews, 0);
  assert.equal(ledgerDoc.enrolledReviewers, 0);
  assert.equal(ledgerDoc.promotedToPublished, 0);
  assert.equal(ledgerDoc.heldOrRetired, 0);
  assert.equal(ledgerDoc.reviewStatus, "QUALIFIED_CLINICAL_REVIEW_REQUIRED");
  assert.deepEqual(ledgerDoc.entries, []);
});

test("--check fails closed on tampered file, missing file, or undeclared extra file", () => {
  const work = mkdtempSync(join(tmpdir(), "scf-step6-tamper-"));
  try {
    const built = buildStep6DraftRecovery();
    writeStep6Artifacts(work, built);
    assert.deepEqual(checkStep6ArtifactsOnDisk(work, built), []);

    writeFileSync(join(work, "undeclared-extra.json"), "{}\n", "utf8");
    const extraErrs = checkStep6ArtifactsOnDisk(work, built);
    assert.ok(extraErrs.some((e) => e.includes("Undeclared")));
    rmSync(join(work, "undeclared-extra.json"));

    rmSync(join(work, "recovery-ledger.json"));
    const missingErrs = checkStep6ArtifactsOnDisk(work, built);
    assert.ok(missingErrs.some((e) => e.includes("Missing")));
    writeFileSync(join(work, "recovery-ledger.json"), built.files.get("recovery-ledger.json"), "utf8");

    const original = readFileSync(join(work, "cohort-batches.json"), "utf8");
    writeFileSync(join(work, "cohort-batches.json"), `${original} `, "utf8");
    const tamperErrs = checkStep6ArtifactsOnDisk(work, built);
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
  const built = buildStep6DraftRecovery();
  assert.deepEqual(checkStep6ArtifactsOnDisk(COMMITTED_OUT_DIR, built), []);
  assert.ok(fileURLToPath(import.meta.url).endsWith("recovery-step6-builder.test.mjs"));
});
