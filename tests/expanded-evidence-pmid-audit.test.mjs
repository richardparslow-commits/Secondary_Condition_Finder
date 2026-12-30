import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  DECLARED_OUTPUT_FILES,
  INPUT_PATHS,
  OUTPUT_DIR,
  ROOT,
  assertSafeOutputDir,
  buildPmidAudit,
  checkArtifacts,
  renderArtifacts,
  sha256,
  writeArtifacts,
} from "../scripts/automation/expanded-evidence-pmid-audit.mjs";

test("PMID aggregation is deterministic and covers every P2 edge", () => {
  const first = buildPmidAudit();
  const second = buildPmidAudit();
  assert.deepEqual(first, second);

  const triage = JSON.parse(readFileSync(INPUT_PATHS.expandedEvidenceTriage, "utf8"));
  const p2Edges = triage.records.filter(
    (record) => record.priorityTier === "P2_DRAFT_REMAINDER_CITATION_DEBT",
  );
  const expectedPairs = p2Edges
    .map((record) => `${record.sourceId}->${record.targetId}`)
    .sort((a, b) => a.localeCompare(b));
  const auditedPairs = [...new Set(first.records.flatMap((record) => record.dependentEdgePairs))]
    .sort((a, b) => a.localeCompare(b));

  assert.equal(p2Edges.length, 480);
  assert.equal(first.summary.p2EdgeCount, 480);
  assert.equal(first.summary.p2EdgesWithPmids, 480);
  assert.deepEqual(auditedPairs, expectedPairs);
  assert.equal(new Set(auditedPairs).size, 480);
  assert.equal(first.summary.distinctEdgePairCount, 480);
  assert.equal(first.records.length, 1062);
  assert.equal(
    first.summary.totalPmidEdgeDependencies,
    p2Edges.reduce((total, edge) => total + new Set(edge.pmids).size, 0),
  );

  for (let index = 1; index < first.records.length; index += 1) {
    const previous = first.records[index - 1];
    const current = first.records[index];
    assert.ok(previous.dependentP2EdgeCount >= current.dependentP2EdgeCount);
    if (previous.dependentP2EdgeCount === current.dependentP2EdgeCount) {
      assert.ok(BigInt(previous.pmid) < BigInt(current.pmid));
    }
  }
  assert.deepEqual(first.summary.manifestBatches, [
    "BATCH-01",
    "BATCH-02",
    "BATCH-03",
    "BATCH-04",
    "BATCH-05",
    "BATCH-06",
    "BATCH-07",
    "BATCH-08",
    "BATCH-09",
  ]);
});

test("master-source joins and citation-decay fallbacks preserve fail-closed data", () => {
  const doc = buildPmidAudit();
  assert.equal(doc.summary.masterSourceMatchedPmidCount, doc.records.length);
  assert.equal(doc.summary.masterSourceMissingPmidCount, 0);

  for (const record of doc.records) {
    assert.equal(record.masterSourceMatchStatus, "MATCHED");
    assert.equal(record.masterSources.length, 1);
    assert.deepEqual(Object.keys(record.masterSources[0]), [
      "sourceId",
      "status",
      "doi",
      "canonicalCitation",
    ]);
    assert.ok(
      record.citationDecay518Disposition === "NOT_IN_DECAY_518" ||
        Array.isArray(record.citationDecay518Disposition),
    );
    assert.ok(
      record.citationDecay518ProbeOutcomes === "NOT_IN_DECAY_518" ||
        Array.isArray(record.citationDecay518ProbeOutcomes),
    );
  }
  assert.ok(
    doc.records.some((record) => record.citationDecay518ProbeOutcomes !== "NOT_IN_DECAY_518"),
  );
  assert.ok(
    doc.records.some((record) => record.citationDecay518Disposition === "NOT_IN_DECAY_518"),
  );
});

test("governance locks are fail-closed and artifacts have exact byte parity", () => {
  const doc = checkArtifacts();
  assert.equal(doc.clinicalApproval, "NOT_GRANTED");
  assert.equal(doc.terminologyApproval, "NOT_GRANTED");
  assert.equal(doc.regulatoryApproval, "NOT_GRANTED");
  assert.equal(doc.automatedMedicalApprovals, 0);
  assert.equal(doc.runtimeEligible, false);
  assert.equal(doc.dataTreeUntouched, true);

  const firstRender = renderArtifacts(doc);
  const secondRender = renderArtifacts(buildPmidAudit());
  assert.deepEqual(firstRender, secondRender);
  assert.deepEqual(Object.keys(firstRender).sort(), [...DECLARED_OUTPUT_FILES].sort());

  const digestManifest = JSON.parse(
    firstRender["expanded-evidence-pmid-audit-output-digests.json"],
  );
  for (const [name, expectedDigest] of Object.entries(digestManifest.outputSha256)) {
    assert.equal(sha256(firstRender[name]), expectedDigest);
    assert.equal(
      readFileSync(path.join(OUTPUT_DIR, name), "utf8"),
      firstRender[name],
    );
  }
  assert.equal(Object.keys(doc.inputHashes).length, Object.keys(INPUT_PATHS).length);
});

test("refuses output paths inside the frozen data tree", () => {
  const forbiddenOutput = path.join(ROOT, "data/evidence/pmid-audit-must-not-be-created");
  assert.throws(() => assertSafeOutputDir(path.join(ROOT, "data")));
  assert.throws(() => assertSafeOutputDir(forbiddenOutput));
  assert.throws(() => writeArtifacts(forbiddenOutput));
  assert.equal(existsSync(forbiddenOutput), false);
});