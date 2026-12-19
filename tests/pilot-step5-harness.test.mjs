import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  PILOT_EXPECTED,
  PILOT_OUTPUT_DIR_REL,
  PILOT_OUTPUT_FILES,
  REPO_ROOT,
  buildStep5PilotHarness,
  checkPilotArtifactsOnDisk,
  defaultInputs,
  writePilotArtifacts,
} from "../scripts/pilot/build-step5-pilot-harness.mjs";

const BUILDER_SCRIPT = resolve(REPO_ROOT, "scripts/pilot/build-step5-pilot-harness.mjs");
const COMMITTED_OUT_DIR = resolve(REPO_ROOT, PILOT_OUTPUT_DIR_REL);

test("Step 5 pilot builder is byte-deterministic across repeated in-memory builds", () => {
  const first = buildStep5PilotHarness();
  const second = buildStep5PilotHarness();
  assert.deepEqual([...first.files.keys()], [...PILOT_OUTPUT_FILES]);
  for (const name of PILOT_OUTPUT_FILES) {
    assert.equal(first.files.get(name), second.files.get(name), `drift on ${name}`);
  }
});

test("committed data/pilot/step5-13-scenarios matches --check byte-for-byte with zero writes", () => {
  const proc = spawnSync(process.execPath, [BUILDER_SCRIPT, "--check"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  assert.equal(proc.status, 0, proc.stderr || proc.stdout);
  const summary = JSON.parse(proc.stdout.trim());
  assert.equal(summary.status, "STEP5_PILOT_EXACT_BYTE_PARITY");
  assert.equal(summary.scenarios, PILOT_EXPECTED.scenarioCount);
  assert.equal(summary.automatedMedicalApprovals, 0);
  assert.equal(summary.runtimeEligible, false);
});

test("Step 5 pilot pins exact 13-scenario partition, Q-trap, P0 hold, conflicting DC 6260, and zero approvals", () => {
  const built = buildStep5PilotHarness();
  const { manifestDoc, reportDoc, throughputDoc } = built;

  assert.equal(manifestDoc.counts.scenarioCount, 13);
  assert.equal(manifestDoc.counts.masterQueueIdentityCount, 819);
  assert.equal(manifestDoc.counts.quarantinedScenarioCount, 1);
  assert.equal(manifestDoc.counts.congenitalQTrapCount, 1);
  assert.equal(manifestDoc.counts.conflictingPart4DcCount, 1);
  assert.equal(manifestDoc.counts.snomedCandidateCount, 0);
  assert.equal(manifestDoc.counts.automatedMedicalApprovals, 0);
  assert.equal(manifestDoc.counts.runtimeEligibleCount, 0);
  assert.equal(manifestDoc.clinicalApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.terminologyApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.regulatoryApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.runtimeEligible, false);

  const qTrap = reportDoc.scenarios.find((s) => s.scenarioId === "S05-ambiguous-terminology-p2-congenital-q-trap");
  assert.ok(qTrap);
  assert.equal(qTrap.focusScfId, "acquired-syndactyly");
  assert.ok(qTrap.terminologyCheck.riskFlags.includes("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL"));

  const p0 = reportDoc.scenarios.find((s) => s.scenarioId === "S07-quarantined-pointer-p0-hold");
  assert.ok(p0);
  assert.deepEqual(p0.terminologyCheck.allowedActions, ["HOLD_QUARANTINED_POINTER"]);

  const draft = reportDoc.scenarios.find((s) => s.scenarioId === "S02-draft-recovery-isolation");
  assert.ok(draft);
  assert.equal(draft.kbCheck.primaryDraft, true);
  assert.equal(draft.kbCheck.runtimeEligibleInPublishedEngine, false);
  const dc6260 = draft.part4Check.diagnosticCodes.find((d) => d.code === "6260");
  assert.equal(dc6260?.status, "conflicting");

  assert.equal(throughputDoc.completedReviews, 0);
  assert.equal(throughputDoc.enrolledReviewers, 0);
  assert.deepEqual(throughputDoc.entries, []);
});

test("--check fails closed on tampered file, missing file, or undeclared extra file", () => {
  const work = mkdtempSync(join(tmpdir(), "scf-step5-tamper-"));
  try {
    const built = buildStep5PilotHarness();
    writePilotArtifacts(work, built);
    assert.deepEqual(checkPilotArtifactsOnDisk(work, built), []);

    writeFileSync(join(work, "undeclared-extra.json"), "{}\n", "utf8");
    const extraErrs = checkPilotArtifactsOnDisk(work, built);
    assert.ok(extraErrs.some((e) => e.includes("Undeclared file")));
    rmSync(join(work, "undeclared-extra.json"));

    const original = readFileSync(join(work, "scenarios.json"), "utf8");
    writeFileSync(join(work, "scenarios.json"), `${original} `, "utf8");
    const tamperErrs = checkPilotArtifactsOnDisk(work, built);
    assert.ok(tamperErrs.some((e) => e.includes("Byte mismatch")));

    const proc = spawnSync(process.execPath, [BUILDER_SCRIPT, "--check", "--out", work], {
      cwd: REPO_ROOT,
      encoding: "utf8",
    });
    assert.notEqual(proc.status, 0);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("builder fails closed when a pinned input manifest digest drifts", () => {
  const work = mkdtempSync(join(tmpdir(), "scf-step5-input-drift-"));
  try {
    const fakeQueue = join(work, "master-condition-queue.json");
    cpSync(join(REPO_ROOT, "docs/master-condition-queue.json"), fakeQueue);
    writeFileSync(fakeQueue, `${readFileSync(fakeQueue, "utf8")}\n`, "utf8");
    const inputs = { ...defaultInputs(REPO_ROOT), masterConditionQueuePath: fakeQueue };
    assert.throws(() => buildStep5PilotHarness(inputs), /masterConditionQueue digest/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("committed directory matches declared artifact set with no stale files", () => {
  const built = buildStep5PilotHarness();
  assert.deepEqual(checkPilotArtifactsOnDisk(COMMITTED_OUT_DIR, built), []);
  assert.ok(fileURLToPath(import.meta.url).endsWith("pilot-step5-harness.test.mjs"));
});
