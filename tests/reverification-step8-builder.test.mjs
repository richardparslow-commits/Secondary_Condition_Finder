import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  REPO_ROOT,
  STEP8_EXPECTED,
  STEP8_OUTPUT_DIR_REL,
  STEP8_OUTPUT_FILES,
  buildStep8PublishedReverification,
  checkStep8ArtifactsOnDisk,
  writeStep8Artifacts,
} from "../scripts/reverification/build-step8-published-reverification.mjs";

const BUILDER_SCRIPT = resolve(
  REPO_ROOT,
  "scripts/reverification/build-step8-published-reverification.mjs",
);
const COMMITTED_OUT_DIR = resolve(REPO_ROOT, STEP8_OUTPUT_DIR_REL);

test("Step 8 re-verification builder is byte-deterministic across repeated in-memory builds", () => {
  const first = buildStep8PublishedReverification();
  const second = buildStep8PublishedReverification();
  assert.deepEqual([...first.files.keys()], [...STEP8_OUTPUT_FILES]);
  for (const name of STEP8_OUTPUT_FILES) {
    assert.equal(first.files.get(name), second.files.get(name), `drift on ${name}`);
  }
});

test("committed data/reverification/step8-published-cohort matches --check byte-for-byte with zero writes", () => {
  const proc = spawnSync(process.execPath, [BUILDER_SCRIPT, "--check"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  assert.equal(proc.status, 0, proc.stderr || proc.stdout);
  const summary = JSON.parse(proc.stdout.trim());
  assert.equal(summary.status, "STEP8_REVERIFICATION_EXACT_BYTE_PARITY");
  assert.equal(summary.conditions, STEP8_EXPECTED.cohortCount);
  assert.equal(summary.edges, STEP8_EXPECTED.totalEdges);
  assert.equal(summary.references, STEP8_EXPECTED.totalReferences);
  assert.equal(summary.actionableDigestReferences, STEP8_EXPECTED.actionableDigestReferences);
  assert.equal(summary.waves, STEP8_EXPECTED.waveCount);
  assert.equal(summary.automatedMedicalApprovals, 0);
  assert.equal(summary.runtimeEligible, false);
});

test("Step 8 pins exact 250/358/380/376/0/17/19 counts, priority waves, and zero approvals", () => {
  const { cohortBatchesDoc, ledgerDoc, manifestDoc } = buildStep8PublishedReverification();

  assert.equal(manifestDoc.counts.totalPublishedConditions, STEP8_EXPECTED.cohortCount);
  assert.equal(manifestDoc.counts.priorityConditions, STEP8_EXPECTED.priorityCount);
  assert.equal(
    manifestDoc.counts.causalOrAggravationConditions,
    STEP8_EXPECTED.causalOrAggravationConditionCount,
  );
  assert.equal(
    manifestDoc.counts.actionableDigestConditions,
    STEP8_EXPECTED.actionableDigestConditionCount,
  );
  assert.equal(manifestDoc.counts.anchorTargets, STEP8_EXPECTED.anchorTargetCount);
  assert.equal(manifestDoc.counts.edges, STEP8_EXPECTED.totalEdges);
  assert.equal(manifestDoc.counts.associationOnlyEdges, STEP8_EXPECTED.associationOnlyEdges);
  assert.equal(manifestDoc.counts.directCausationEdges, STEP8_EXPECTED.directCausationEdges);
  assert.equal(manifestDoc.counts.aggravationEdges, STEP8_EXPECTED.aggravationEdges);
  assert.equal(manifestDoc.counts.references, STEP8_EXPECTED.totalReferences);
  assert.equal(manifestDoc.counts.verifiedReferences, STEP8_EXPECTED.verifiedReferences);
  assert.equal(manifestDoc.counts.unverifiedReferences, STEP8_EXPECTED.unverifiedReferences);
  assert.equal(manifestDoc.counts.digestedReferences, STEP8_EXPECTED.digestedReferences);
  assert.equal(
    manifestDoc.counts.digestExemptedReferences,
    STEP8_EXPECTED.digestExemptedReferences,
  );
  assert.equal(
    manifestDoc.counts.actionableDigestReferences,
    STEP8_EXPECTED.actionableDigestReferences,
  );
  assert.equal(manifestDoc.counts.openTodos, STEP8_EXPECTED.openTodos);
  assert.equal(manifestDoc.counts.governanceNotes, STEP8_EXPECTED.governanceNotes);
  assert.equal(manifestDoc.counts.exactLabelCandidates, STEP8_EXPECTED.exactLabelCandidates);
  assert.equal(manifestDoc.counts.noExactLabelCandidates, STEP8_EXPECTED.noExactLabelCandidates);
  assert.equal(manifestDoc.counts.snomedCandidates, STEP8_EXPECTED.snomedCandidateCount);
  assert.equal(manifestDoc.counts.waves, STEP8_EXPECTED.waveCount);
  assert.equal(manifestDoc.counts.wave1Conditions, STEP8_EXPECTED.wave1Count);
  assert.equal(manifestDoc.counts.wave2Conditions, STEP8_EXPECTED.wave2Count);

  assert.equal(manifestDoc.clinicalApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.terminologyApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.regulatoryApproval, "NOT_GRANTED");
  assert.equal(manifestDoc.automatedMedicalApprovals, 0);
  assert.equal(manifestDoc.runtimeEligible, false);

  for (const w of cohortBatchesDoc.waves) {
    assert.ok(
      w.conditionCount >= STEP8_EXPECTED.minBatchSize &&
        w.conditionCount <= STEP8_EXPECTED.maxBatchSize,
      `${w.waveId} size ${w.conditionCount} outside [${STEP8_EXPECTED.minBatchSize}, ${STEP8_EXPECTED.maxBatchSize}]`,
    );
  }

  assert.equal(ledgerDoc.completedReviews, 0);
  assert.equal(ledgerDoc.enrolledReviewers, 0);
  assert.equal(ledgerDoc.reaffirmedPublished, 0);
  assert.equal(ledgerDoc.downgradedToAssociation, 0);
  assert.equal(ledgerDoc.withdrawnToDraft, 0);
  assert.equal(ledgerDoc.reviewStatus, "QUALIFIED_CLINICAL_REVERIFICATION_REQUIRED");
  assert.deepEqual(ledgerDoc.entries, []);
});

test("builder honors exemption approval status and assessment freshness before marking references exempt", () => {
  const work = mkdtempSync(join(tmpdir(), "scf-step8-exemptions-"));
  try {
    const baseRegister = JSON.parse(
      readFileSync(join(REPO_ROOT, "data/citation-digest-exemptions.json"), "utf8"),
    );

    const checkMutated = (label, mutateFn) => {
      const reg = structuredClone(baseRegister);
      mutateFn(reg);
      const regPath = join(work, `${label}.json`);
      writeFileSync(regPath, JSON.stringify(reg, null, 2), "utf8");
      const built = buildStep8PublishedReverification({ exemptionsPath: regPath });
      assert.ok(
        built.packetsDoc.counts.digestExemptedReferences < STEP8_EXPECTED.digestExemptedReferences,
        `${label}: expected fewer exempted references`,
      );
      assert.equal(
        built.packetsDoc.counts.digestExemptedReferences +
          built.packetsDoc.counts.actionableDigestReferences +
          built.packetsDoc.counts.digestedReferences,
        STEP8_EXPECTED.totalReferences,
      );
      assert.equal(
        built.packetsDoc.packets.some((p) =>
          p.referenceSummary.exemptionRuleIds.includes("pubmed-article-html-bot-challenge"),
        ),
        false,
        `${label}: PubMed exemption should not be active`,
      );
    };

    checkMutated("rejected", (reg) => {
      reg.exemptions.find((e) => e.id === "pubmed-article-html-bot-challenge").review.status =
        "rejected";
    });
    checkMutated("pending", (reg) => {
      reg.exemptions.find((e) => e.id === "pubmed-article-html-bot-challenge").review.status =
        "pending-qualified-human";
    });
    checkMutated("stale", (reg) => {
      reg.exemptions.find((e) => e.id === "pubmed-article-html-bot-challenge").assessment.assessedOn =
        "2024-01-01";
    });
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("--check fails closed on tampered file, missing file, or undeclared extra file", () => {
  const work = mkdtempSync(join(tmpdir(), "scf-step8-tamper-"));
  try {
    const built = buildStep8PublishedReverification();
    writeStep8Artifacts(work, built);
    assert.deepEqual(checkStep8ArtifactsOnDisk(work, built), []);

    writeFileSync(join(work, "undeclared-extra.json"), "{}\n", "utf8");
    const extraErrs = checkStep8ArtifactsOnDisk(work, built);
    assert.ok(extraErrs.some((e) => e.includes("Undeclared")));
    rmSync(join(work, "undeclared-extra.json"));

    rmSync(join(work, "reverification-ledger.json"));
    const missingErrs = checkStep8ArtifactsOnDisk(work, built);
    assert.ok(missingErrs.some((e) => e.includes("Missing")));
    writeFileSync(
      join(work, "reverification-ledger.json"),
      built.files.get("reverification-ledger.json"),
      "utf8",
    );

    const original = readFileSync(join(work, "cohort-batches.json"), "utf8");
    writeFileSync(join(work, "cohort-batches.json"), `${original} `, "utf8");
    const tamperErrs = checkStep8ArtifactsOnDisk(work, built);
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
  const built = buildStep8PublishedReverification();
  assert.deepEqual(checkStep8ArtifactsOnDisk(COMMITTED_OUT_DIR, built), []);
  assert.ok(fileURLToPath(import.meta.url).endsWith("reverification-step8-builder.test.mjs"));
});
