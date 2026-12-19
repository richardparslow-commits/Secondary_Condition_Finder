import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  REPO_ROOT,
  STEP7_EXPECTED,
  STEP7_OUTPUT_DIR_REL,
  STEP7_OUTPUT_FILES,
  STEP7_QUARANTINE_WAVE_ID,
  buildStep7NoSuggestionCohort,
  checkStep7ArtifactsOnDisk,
  writeStep7Artifacts,
} from "../scripts/research/build-step7-no-suggestion-cohort.mjs";

const BUILDER_SCRIPT = resolve(REPO_ROOT, "scripts/research/build-step7-no-suggestion-cohort.mjs");
const COMMITTED_OUT_DIR = resolve(REPO_ROOT, STEP7_OUTPUT_DIR_REL);

test("Step 7 research builder is byte-deterministic across repeated in-memory builds", () => {
  const first = buildStep7NoSuggestionCohort();
  const second = buildStep7NoSuggestionCohort();
  assert.deepEqual([...first.files.keys()], [...STEP7_OUTPUT_FILES]);
  for (const name of STEP7_OUTPUT_FILES) {
    assert.equal(first.files.get(name), second.files.get(name), `drift on ${name}`);
  }
});

test("committed data/research/step7-no-suggestion-cohort matches --check byte-for-byte with zero writes", () => {
  const proc = spawnSync(process.execPath, [BUILDER_SCRIPT, "--check"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  assert.equal(proc.status, 0, proc.stderr || proc.stdout);
  const summary = JSON.parse(proc.stdout.trim());
  assert.equal(summary.status, "STEP7_RESEARCH_EXACT_BYTE_PARITY");
  assert.equal(summary.conditions, STEP7_EXPECTED.cohortCount);
  assert.equal(summary.researchable, STEP7_EXPECTED.researchableCount);
  assert.equal(summary.quarantinedPointers, STEP7_EXPECTED.quarantinedPointerCount);
  assert.equal(summary.waves, STEP7_EXPECTED.waveCount);
  assert.equal(summary.automatedMedicalApprovals, 0);
  assert.equal(summary.runtimeEligible, false);
});

test("Step 7 pins exact 245/242/3/30/7/481/198/28/214/3 counts, Q-trap, quarantine isolation, and zero approvals", () => {
  const { cohortBatchesDoc, packetsDoc, ledgerDoc, manifestDoc } = buildStep7NoSuggestionCohort();

  assert.equal(manifestDoc.counts.totalNoSuggestionConditions, STEP7_EXPECTED.cohortCount);
  assert.equal(manifestDoc.counts.researchableConditions, STEP7_EXPECTED.researchableCount);
  assert.equal(manifestDoc.counts.quarantinedPointers, STEP7_EXPECTED.quarantinedPointerCount);
  assert.equal(manifestDoc.counts.anchorTargets, STEP7_EXPECTED.anchorTargetCount);
  assert.equal(manifestDoc.counts.congenitalQTraps, STEP7_EXPECTED.congenitalQTrapCount);
  assert.equal(manifestDoc.counts.authoredSuggestions, STEP7_EXPECTED.totalSuggestions);
  assert.equal(manifestDoc.counts.openTodos, STEP7_EXPECTED.openTodos);
  assert.equal(manifestDoc.counts.governanceNotes, STEP7_EXPECTED.governanceNotes);
  assert.equal(manifestDoc.counts.exactLabelCandidates, STEP7_EXPECTED.exactLabelCandidates);
  assert.equal(manifestDoc.counts.noExactLabelCandidates, STEP7_EXPECTED.noExactLabelCandidates);
  assert.equal(
    manifestDoc.counts.quarantinedRegulatoryStatus,
    STEP7_EXPECTED.quarantinedRegulatoryStatusCount,
  );
  assert.equal(manifestDoc.counts.snomedCandidates, STEP7_EXPECTED.snomedCandidateCount);
  assert.equal(manifestDoc.counts.waves, STEP7_EXPECTED.waveCount);
  assert.equal(manifestDoc.counts.wave1Conditions, STEP7_EXPECTED.wave1Count);

  assert.equal(manifestDoc.clinicalApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.terminologyApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.regulatoryApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.automatedMedicalApprovals, 0);
  assert.equal(manifestDoc.runtimeEligible, false);

  for (const w of cohortBatchesDoc.waves) {
    assert.ok(
      w.conditionCount >= STEP7_EXPECTED.minBatchSize &&
        w.conditionCount <= STEP7_EXPECTED.maxBatchSize,
      `${w.waveId} size ${w.conditionCount} outside [${STEP7_EXPECTED.minBatchSize}, ${STEP7_EXPECTED.maxBatchSize}]`,
    );
  }

  const qTrap = packetsDoc.packets.find((p) => p.scfId === "acquired-syndactyly");
  assert.ok(qTrap);
  assert.equal(qTrap.waveId, "WAVE-01");
  assert.ok(qTrap.riskFlags.includes("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL"));

  const quarantined = packetsDoc.packets.filter((p) => p.isQuarantinedPointer);
  assert.equal(quarantined.length, 3);
  for (const q of quarantined) {
    assert.equal(q.waveId, STEP7_QUARANTINE_WAVE_ID);
    assert.equal(q.authoringAllowed, false);
    assert.deepEqual(q.allowedActions, ["HOLD_QUARANTINED_POINTER"]);
  }

  assert.equal(ledgerDoc.completedReviews, 0);
  assert.equal(ledgerDoc.enrolledReviewers, 0);
  assert.equal(ledgerDoc.authoredAndPromoted, 0);
  assert.equal(ledgerDoc.reviewStatus, "QUALIFIED_CLINICAL_RESEARCH_REQUIRED");
  assert.deepEqual(ledgerDoc.entries, []);
});

test("--check fails closed on tampered file, missing file, or undeclared extra file", () => {
  const work = mkdtempSync(join(tmpdir(), "scf-step7-tamper-"));
  try {
    const built = buildStep7NoSuggestionCohort();
    writeStep7Artifacts(work, built);
    assert.deepEqual(checkStep7ArtifactsOnDisk(work, built), []);

    writeFileSync(join(work, "undeclared-extra.json"), "{}\n", "utf8");
    const extraErrs = checkStep7ArtifactsOnDisk(work, built);
    assert.ok(extraErrs.some((e) => e.includes("Undeclared")));
    rmSync(join(work, "undeclared-extra.json"));

    rmSync(join(work, "research-ledger.json"));
    const missingErrs = checkStep7ArtifactsOnDisk(work, built);
    assert.ok(missingErrs.some((e) => e.includes("Missing")));
    writeFileSync(
      join(work, "research-ledger.json"),
      built.files.get("research-ledger.json"),
      "utf8",
    );

    const original = readFileSync(join(work, "cohort-batches.json"), "utf8");
    writeFileSync(join(work, "cohort-batches.json"), `${original} `, "utf8");
    const tamperErrs = checkStep7ArtifactsOnDisk(work, built);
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
  const built = buildStep7NoSuggestionCohort();
  assert.deepEqual(checkStep7ArtifactsOnDisk(COMMITTED_OUT_DIR, built), []);
  assert.ok(fileURLToPath(import.meta.url).endsWith("research-step7-builder.test.mjs"));
});
