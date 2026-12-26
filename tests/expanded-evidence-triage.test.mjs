import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import {
  ROOT,
  assertSafeOutputDir,
  buildTriage,
  checkArtifacts,
} from "../scripts/automation/expanded-evidence-triage.mjs";

test("expanded-evidence offline triage is deterministic, pinned, and fail-closed", () => {
  const first = buildTriage();
  const second = buildTriage();
  assert.deepEqual(first, second);

  assert.equal(first.clinicalApproval, "NOT_GRANTED");
  assert.equal(first.terminologyApproval, "NOT_GRANTED");
  assert.equal(first.regulatoryApproval, "NOT_GRANTED");
  assert.equal(first.automatedMedicalApprovals, 0);
  assert.equal(first.publicationChanges, 0);
  assert.equal(first.runtimeEligible, false);
  assert.equal(first.dataTreeUntouched, true);

  assert.deepEqual(first.summary.immutableCampaignCounts, {
    totalPathways: 875,
    initialDirectionalCount: 48,
    remainderCount: 827,
    batchSize: 100,
    batchCount: 9,
    finalBatchSize: 27,
  });

  const live = first.summary.liveMeasuredCounts;
  assert.equal(live.publishedRemainder + live.draftRemainder, 827);
  assert.equal(live.citationDebtRemainder + live.cleanDraftRemainder, live.draftRemainder);
  assert.ok(live.publishedRemainder >= first.summary.historicalBaselineInformational.baselinePublishedRemainder);
  assert.equal(first.records.length, 827);

  const batchTotal = first.summary.batches.reduce((acc, b) => acc + b.totalEdges, 0);
  assert.equal(batchTotal, 827);
  assert.equal(first.summary.batches[8].totalEdges, 27);

  for (const r of first.records) {
    assert.equal(r.clinicalReviewStatus, "CLINICAL_REVIEW_REQUIRED");
    assert.equal(r.clinicalApproval, "NOT_GRANTED");
    assert.equal(r.automatedMedicalApprovals, 0);
    assert.equal(r.runtimeEligible, false);
  }
});

test("committed docs/research-dev/expanded-evidence-triage artifacts match byte-for-byte", () => {
  const doc = checkArtifacts();
  assert.equal(doc.records.length, 827);
});

test("refuses writes inside frozen data/ tree", () => {
  assert.throws(() => assertSafeOutputDir(path.join(ROOT, "data")));
  assert.throws(() =>
    assertSafeOutputDir(path.join(ROOT, "data/evidence/expanded-evidence-triage")),
  );
});
