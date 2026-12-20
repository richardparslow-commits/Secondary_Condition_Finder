#!/usr/bin/env node
/**
 * Phase 1 Step 9 deterministic, offline Cross-Step Reconciliation & Release-Scope Audit builder.
 *
 *   node scripts/reconciliation/build-step9-phase1-reconciliation.mjs
 *   node scripts/reconciliation/build-step9-phase1-reconciliation.mjs --check
 *   node scripts/reconciliation/build-step9-phase1-reconciliation.mjs --out <dir>
 *
 * Reconciles Steps 1 through 8 offline without mutating any historical baseline manifest,
 * protected knowledge-base file, or condition catalog file:
 *   - Exact 324 + 245 + 250 = 819 disjoint identity partition vs. docs/master-condition-queue.json
 *   - Explicit separation of the two 324 cohorts (Step 6 draft vs. MONDO NO_EXACT_ONTOLOGY_MATCH)
 *   - Exact 517 + 0 + 358 = 875 pathway pair-set parity vs. Step 2 expanded-evidence-campaign-v1.json
 *   - Exact 1,324 + 0 + 380 = 1,704 reference & digest-exemption totals across Steps 6-8
 *   - Exact 109 + 707 + 3 = 819 Step 4B regulatory candidate totals across Steps 6-8
 *   - Tiger DEV edition offset (b24de5cf @ 140/248 vs. b28559f0 @ 250/358, +110 delta) and
 *     Blocker B6 runId migration (85585354 appended & verified on Tiger DEV across 8 scripts; dcd66813 retained append-only)
 *   - Dynamic release-scope contract (approved = baseline + admitted - removed; FUTURE_RELEASE_EDITION = null)
 *
 * Hard-locks clinicalApproval: "NOT_GRANTED", terminologyApproval: "NOT_GRANTED",
 * regulatoryApproval: "NOT_GRANTED", automatedMedicalApprovals: 0, runtimeEligible: false,
 * releaseReady: false.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(__dirname, "..", "..");
export const STEP9_FORMAT_VERSION = 1;
export const STEP9_GENERATOR = "scripts/reconciliation/build-step9-phase1-reconciliation.mjs";
export const STEP9_PLAN_STEP = "Phase 1 Step 9";
export const STEP9_OUTPUT_DIR_REL = "data/reconciliation/step9-phase1-summary";

export const STEP9_OUTPUT_FILES = Object.freeze([
  "cohort-partition-audit.json",
  "tiger-dev-and-runid-reconciliation.json",
  "release-scope-and-gates-ledger.json",
  "RECONCILIATION-SUMMARY.md",
  "manifest.json",
]);

export const STEP9_B6_SCRIPTS = Object.freeze([
  "scripts/automation/candidate-review-tiger-dev.mjs",
  "scripts/automation/citation-research-dev.mjs",
  "scripts/automation/citation_provenance_reconcile.py",
  "scripts/automation/clinical-accuracy-tiger-dev.mjs",
  "scripts/automation/clinical_accuracy_triage.py",
  "scripts/automation/secondary_evidence_discovery.py",
  "scripts/automation/source-specific-tiger-dev.mjs",
  "scripts/automation/source_specific_preflight.py",
]);

export const STEP9_PINNED_INPUT_PATHS = Object.freeze([
  "docs/phase1-step1-baseline-manifest.json",
  "docs/phase1-admission-queue-v1.json",
  "docs/catalog-admissions/chronic-pain-proposal-v1.json",
  "scripts/automation/manifests/expanded-evidence-campaign-v1.json",
  "docs/master-condition-queue.json",
  "data/terminology/crosswalk/manifest.json",
  "data/terminology/adjudication-packets/packet-manifest.json",
  "data/regulatory/ecfr-part4-inventory/manifest.json",
  "data/regulatory/reconciliation/step4b-review-preparation-v1.json",
  "data/pilot/step5-13-scenarios/manifest.json",
  "data/recovery/step6-draft-cohort/manifest.json",
  "data/research/step7-no-suggestion-cohort/manifest.json",
  "data/reverification/step8-published-cohort/manifest.json",
]);

export const STEP9_EXPECTED = Object.freeze({
  historicalBaselineIdentities: 819,
  step6DraftCount: 324,
  step7NoSuggestionCount: 245,
  step7ResearchableCount: 242,
  step7QuarantinedCount: 3,
  step8PublishedCount: 250,
  totalActiveWaves: 68,
  step6Waves: 21,
  step7Waves: 30,
  step8Waves: 17,
  totalPathways: 875,
  step6Pathways: 517,
  step7Pathways: 0,
  step8Pathways: 358,
  step2InitialDirectionalPathways: 48,
  step2RemainderPathways: 827,
  totalReferences: 1704,
  verifiedReferences: 398,
  unverifiedReferences: 1306,
  digestedReferences: 4,
  digestExemptedReferences: 1700,
  actionableDigestReferences: 0,
  step4bExactLabelCandidates: 109,
  step4bNoExactLabelCandidates: 707,
  step4bQuarantinedPointers: 3,
  mondoNoExactMatchCount: 324,
  snomedCandidateCount: 0,
  tigerHistoricalPublishedConditions: 140,
  tigerHistoricalPublishedPathways: 248,
  tigerBaselinePublishedConditions: 250,
  tigerBaselinePublishedPathways: 358,
  tigerPublishedConditionDelta: 110,
  tigerPublishedPathwayDelta: 110,
  b6ScriptCount: 8,
  approvedAdmissions: 0,
  ownerRemovals: 0,
  releaseScopeManifestCount: 0,
  completedHumanReviews: 0,
  enrolledReviewers: 0,
  automatedMedicalApprovals: 0,
});

function sha256Hex(content) {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

function canonicalJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function readJsonFile(fullPath) {
  const raw = readFileSync(fullPath, "utf8");
  return { raw, sha256: sha256Hex(raw), data: JSON.parse(raw) };
}

function pairKey(src, dst) {
  return `${src}\u0000${dst}`;
}

export function buildStep9Phase1Reconciliation(options = {}) {
  const repoRoot = options.repoRoot ?? REPO_ROOT;

  const inputDigests = {};
  const loaded = {};
  for (const rel of STEP9_PINNED_INPUT_PATHS) {
    const file = readJsonFile(join(repoRoot, rel));
    inputDigests[rel] = file.sha256;
    loaded[rel] = file.data;
  }

  const step1Manifest = loaded["docs/phase1-step1-baseline-manifest.json"];
  const admissionQueue = loaded["docs/phase1-admission-queue-v1.json"];
  const chronicPainProposal = loaded["docs/catalog-admissions/chronic-pain-proposal-v1.json"];
  const step2Manifest = loaded["scripts/automation/manifests/expanded-evidence-campaign-v1.json"];
  const masterQueue = loaded["docs/master-condition-queue.json"];
  const crosswalkManifest = loaded["data/terminology/crosswalk/manifest.json"];
  const adjudicationManifest = loaded["data/terminology/adjudication-packets/packet-manifest.json"];
  const part4Manifest = loaded["data/regulatory/ecfr-part4-inventory/manifest.json"];
  const step4bPrep = loaded["data/regulatory/reconciliation/step4b-review-preparation-v1.json"];
  const step5Manifest = loaded["data/pilot/step5-13-scenarios/manifest.json"];
  const step6Manifest = loaded["data/recovery/step6-draft-cohort/manifest.json"];
  const step7Manifest = loaded["data/research/step7-no-suggestion-cohort/manifest.json"];
  const step8Manifest = loaded["data/reverification/step8-published-cohort/manifest.json"];

  // Also load cohort packet arrays for 1:1 identity & 875-pathway pair reconciliation
  const step6Packets = readJsonFile(
    join(repoRoot, "data/recovery/step6-draft-cohort/draft-recovery-packets.json"),
  ).data;
  const step7Packets = readJsonFile(
    join(repoRoot, "data/research/step7-no-suggestion-cohort/no-suggestion-packets.json"),
  ).data;
  const step8Packets = readJsonFile(
    join(repoRoot, "data/reverification/step8-published-cohort/published-reverification-packets.json"),
  ).data;
  const step5Ledger = readJsonFile(
    join(repoRoot, "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json"),
  ).data;
  const step6Ledger = readJsonFile(
    join(repoRoot, "data/recovery/step6-draft-cohort/recovery-ledger.json"),
  ).data;
  const step7Ledger = readJsonFile(
    join(repoRoot, "data/research/step7-no-suggestion-cohort/research-ledger.json"),
  ).data;
  const step8Ledger = readJsonFile(
    join(repoRoot, "data/reverification/step8-published-cohort/reverification-ledger.json"),
  ).data;

  // 1. Exact 819-identity partition audit
  const queueRows = Array.isArray(masterQueue.rows) ? masterQueue.rows : [];
  const queueIds = new Set(queueRows.map((r) => r.scf_id));
  const ids6 = new Set((step6Packets.packets ?? []).map((p) => p.scfId));
  const ids7 = new Set((step7Packets.packets ?? []).map((p) => p.scfId));
  const ids8 = new Set((step8Packets.packets ?? []).map((p) => p.scfId));

  const intersect = (a, b) => [...a].filter((x) => b.has(x)).sort();
  const overlap67 = intersect(ids6, ids7);
  const overlap68 = intersect(ids6, ids8);
  const overlap78 = intersect(ids7, ids8);
  const unionIds = new Set([...ids6, ...ids7, ...ids8]);
  const missingFromUnion = [...queueIds].filter((id) => !unionIds.has(id)).sort();
  const extraOutsideQueue = [...unionIds].filter((id) => !queueIds.has(id)).sort();
  const exactPartition =
    overlap67.length === 0 &&
    overlap68.length === 0 &&
    overlap78.length === 0 &&
    missingFromUnion.length === 0 &&
    extraOutsideQueue.length === 0 &&
    unionIds.size === queueIds.size;

  if (!exactPartition) {
    throw new Error(
      `Steps 6-8 do not form an exact disjoint partition of master-condition-queue.json: overlaps=(${overlap67.length},${overlap68.length},${overlap78.length}), missing=${missingFromUnion.length}, extra=${extraOutsideQueue.length}`,
    );
  }

  // Distinct 324 populations invariant (Step 6 draft vs. MONDO NO_EXACT_ONTOLOGY_MATCH)
  const noExactOntologyIds = new Set(
    queueRows.filter((r) => r.ontology_audit_status === "NO_EXACT_ONTOLOGY_MATCH").map((r) => r.scf_id),
  );
  const draftAndNoExactOverlap = intersect(ids6, noExactOntologyIds);
  const draftOnlyCount = ids6.size - draftAndNoExactOverlap.length;
  const noExactOnlyCount = noExactOntologyIds.size - draftAndNoExactOverlap.length;

  // 2. Exact 875-pathway pair-set parity against Step 2 immutable campaign manifest
  const cohortPairsMap = new Map();
  const addCohortPairs = (packets, sourceStep) => {
    for (const p of packets) {
      for (const s of p.suggestions ?? []) {
        const key = pairKey(p.scfId, s.conditionId);
        if (cohortPairsMap.has(key)) {
          throw new Error(`Duplicate pathway pair ${p.scfId} -> ${s.conditionId} in ${sourceStep}`);
        }
        cohortPairsMap.set(key, [p.scfId, s.conditionId]);
      }
    }
  };
  addCohortPairs(step6Packets.packets ?? [], "step6");
  addCohortPairs(step8Packets.packets ?? [], "step8");

  const sortedCohortPairs = [...cohortPairsMap.values()].sort(
    (a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]),
  );
  const derivedAllPathwayIdsSha256 = sha256Hex(JSON.stringify(sortedCohortPairs));

  const step2AllPairs = [
    ...(step2Manifest.initialDirectionalPathwayIds ?? []),
    ...(step2Manifest.remainderPathwayIds ?? []),
  ].sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
  const step2DerivedSha = sha256Hex(JSON.stringify(step2AllPairs));

  if (
    derivedAllPathwayIdsSha256 !== step2Manifest.allPathwayIdsSha256 ||
    step2DerivedSha !== step2Manifest.allPathwayIdsSha256
  ) {
    throw new Error(
      `875-pathway pair set digest mismatch: cohorts=${derivedAllPathwayIdsSha256}, step2=${step2Manifest.allPathwayIdsSha256}`,
    );
  }

  // 3. Reference & Step 4B regulatory reconciliation across Steps 6-8
  const step6TotalRefs = step6Manifest.counts.totalReferences;
  const step6VerifiedRefs = step6Manifest.counts.verifiedReferences;
  const step6UnverifiedRefs = step6Manifest.counts.unverifiedReferences;
  const step6DigestedRefs = 0;
  const step6ExemptRefs = step6Manifest.counts.digestExemptedReferences;
  const step6ActionableRefs = step6TotalRefs - step6ExemptRefs - step6DigestedRefs;

  const step8TotalRefs = step8Manifest.counts.references;
  const step8VerifiedRefs = step8Manifest.counts.verifiedReferences;
  const step8UnverifiedRefs = step8Manifest.counts.unverifiedReferences;
  const step8DigestedRefs = step8Manifest.counts.digestedReferences;
  const step8ExemptRefs = step8Manifest.counts.digestExemptedReferences;
  const step8ActionableRefs = step8Manifest.counts.actionableDigestReferences;

  const totalRefs = step6TotalRefs + step8TotalRefs;
  const totalVerifiedRefs = step6VerifiedRefs + step8VerifiedRefs;
  const totalUnverifiedRefs = step6UnverifiedRefs + step8UnverifiedRefs;
  const totalDigestedRefs = step6DigestedRefs + step8DigestedRefs;
  const totalExemptRefs = step6ExemptRefs + step8ExemptRefs;
  const totalActionableRefs = step6ActionableRefs + step8ActionableRefs;

  const actionableDigestDetails = [];
  for (const p of step8Packets.packets ?? []) {
    for (const s of p.suggestions ?? []) {
      for (const r of s.references ?? []) {
        if (r.digestPosition === "actionable") {
          actionableDigestDetails.push({
            scfId: p.scfId,
            targetConditionId: s.conditionId,
            citation: r.citation,
            sourceUrl: r.sourceUrl,
          });
        }
      }
    }
  }
  actionableDigestDetails.sort(
    (a, b) =>
      a.scfId.localeCompare(b.scfId) ||
      a.targetConditionId.localeCompare(b.targetConditionId) ||
      a.sourceUrl.localeCompare(b.sourceUrl),
  );

  // Derive Step 4B regulatory status across Steps 6, 7, 8 directly from packets
  const countRegStatus = (packets) => {
    let exact = 0;
    let noExact = 0;
    let quarantined = 0;
    for (const p of packets) {
      const st = p.regulatoryCandidateStatus ?? p.step4bCandidateStatus;
      if (st === "EXACT_LABEL_CANDIDATES") exact += 1;
      else if (st === "NO_EXACT_LABEL_CANDIDATE") noExact += 1;
      else if (st === "QUARANTINED_POINTER") quarantined += 1;
    }
    return { exact, noExact, quarantined };
  };
  const reg6 = countRegStatus(step6Packets.packets ?? []);
  const reg7 = countRegStatus(step7Packets.packets ?? []);
  const reg8 = countRegStatus(step8Packets.packets ?? []);
  const regExactTotal = reg6.exact + reg7.exact + reg8.exact;
  const regNoExactTotal = reg6.noExact + reg7.noExact + reg8.noExact;
  const regQuarTotal = reg6.quarantined + reg7.quarantined + reg8.quarantined;

  const s4bCounts = step4bPrep.summary?.scfCandidateStatuses ?? {};
  if (
    regExactTotal !== s4bCounts.EXACT_LABEL_CANDIDATES ||
    regNoExactTotal !== s4bCounts.NO_EXACT_LABEL_CANDIDATE ||
    regQuarTotal !== s4bCounts.QUARANTINED_POINTER
  ) {
    throw new Error(
      `Step 4B regulatory candidate split mismatch across Steps 6-8: derived=(${regExactTotal},${regNoExactTotal},${regQuarTotal}) vs step4b=(${s4bCounts.EXACT_LABEL_CANDIDATES},${s4bCounts.NO_EXACT_LABEL_CANDIDATE},${s4bCounts.QUARANTINED_POINTER})`,
    );
  }

  const cohortPartitionAuditDoc = {
    formatVersion: STEP9_FORMAT_VERSION,
    artifact: "phase1-step9-cohort-partition-audit",
    plan: STEP9_PLAN_STEP,
    generator: STEP9_GENERATOR,
    baselineCommit: masterQueue.baselineCommit,
    identityPartition: {
      masterQueueIdentities: queueIds.size,
      step6DraftConditions: ids6.size,
      step7NoSuggestionConditions: ids7.size,
      step7ResearchableConditions: step7Manifest.counts.researchableConditions,
      step7QuarantinedPointers: step7Manifest.counts.quarantinedPointers,
      step8PublishedConditions: ids8.size,
      unionCount: unionIds.size,
      exactDisjointPartition: exactPartition,
      overlaps: {
        step6AndStep7: overlap67.length,
        step6AndStep8: overlap68.length,
        step7AndStep8: overlap78.length,
      },
      missingFromUnionCount: missingFromUnion.length,
      extraOutsideQueueCount: extraOutsideQueue.length,
    },
    distinct324PopulationsGuard: {
      step6DraftCohortCount: ids6.size,
      mondoNoExactOntologyMatchCount: noExactOntologyIds.size,
      overlapCount: draftAndNoExactOverlap.length,
      step6DraftOnlyCount: draftOnlyCount,
      noExactOntologyOnlyCount: noExactOnlyCount,
      populationsAreDistinct:
        ids6.size === noExactOntologyIds.size && draftAndNoExactOverlap.length < ids6.size,
      policy: "B8 invariant: never merge Step 6 draft cohort (324) with MONDO NO_EXACT_ONTOLOGY_MATCH (324).",
    },
    waveTotals: {
      step6DraftWaves: step6Manifest.counts.waves,
      step7NoSuggestionWaves: step7Manifest.counts.waves,
      step8PublishedWaves: step8Manifest.counts.waves,
      totalActiveWaves:
        step6Manifest.counts.waves + step7Manifest.counts.waves + step8Manifest.counts.waves,
      quarantinedPointerHolds: step7Manifest.counts.quarantinedPointers,
      step5SizingBasis: step5Ledger.downstreamBatchSizing,
    },
    pathwayParity: {
      totalAuthoredPathways: sortedCohortPairs.length,
      step6DraftPathways: step6Manifest.counts.suggestionEdges,
      step7NoSuggestionPathways: step7Manifest.counts.authoredSuggestions,
      step8PublishedPathways: step8Manifest.counts.edges,
      step2CampaignInitialDirectional: step2Manifest.initialDirectionalCount,
      step2CampaignRemainder: step2Manifest.remainderCount,
      step2AllPathwayIdsSha256: step2Manifest.allPathwayIdsSha256,
      derivedCohortPathwayIdsSha256: derivedAllPathwayIdsSha256,
      exactPairSetParity: derivedAllPathwayIdsSha256 === step2Manifest.allPathwayIdsSha256,
    },
    referenceReconciliation: {
      totalReferences: totalRefs,
      verifiedReferences: totalVerifiedRefs,
      unverifiedReferences: totalUnverifiedRefs,
      digestedReferences: totalDigestedRefs,
      digestExemptedReferences: totalExemptRefs,
      actionableDigestReferences: totalActionableRefs,
      matchesStep1Baseline1704:
        totalRefs === step1Manifest.databaseEditions.clinicalReviewRun.referenceCount,
      byStep: {
        step6: {
          total: step6TotalRefs,
          verified: step6VerifiedRefs,
          unverified: step6UnverifiedRefs,
          digested: step6DigestedRefs,
          digestExempted: step6ExemptRefs,
          actionableDigest: step6ActionableRefs,
        },
        step7: {
          total: 0,
          verified: 0,
          unverified: 0,
          digested: 0,
          digestExempted: 0,
          actionableDigest: 0,
        },
        step8: {
          total: step8TotalRefs,
          verified: step8VerifiedRefs,
          unverified: step8UnverifiedRefs,
          digested: step8DigestedRefs,
          digestExempted: step8ExemptRefs,
          actionableDigest: step8ActionableRefs,
        },
      },
      actionableDigestItems: actionableDigestDetails,
    },
    regulatoryStep4bReconciliation: {
      exactLabelCandidates: regExactTotal,
      noExactLabelCandidates: regNoExactTotal,
      quarantinedPointers: regQuarTotal,
      byStep: {
        step6: reg6,
        step7: reg7,
        step8: reg8,
      },
      step4bPendingRegulatoryDecisions: step4bPrep.summary.pendingRegulatoryDecisions,
      step4bPendingExclusions: step4bPrep.summary.pendingExclusions,
      part4DiagnosticCodeRecords: step4bPrep.summary.diagnosticCodeRecords,
      part4InventoryArtifact: part4Manifest.artifact ?? "ecfr-part4-inventory-manifest",
    },
    terminologyCrosswalkSummary: {
      totalIdentities: crosswalkManifest.counts.totalIdentities,
      activeCatalogIdentities: crosswalkManifest.counts.activeCatalogIdentities,
      quarantinedPointers: crosswalkManifest.counts.quarantinedPointers,
      mondoAuditStatus: crosswalkManifest.counts.mondoAuditStatus,
      icd10cmAuditStatus: crosswalkManifest.counts.icd10cmAuditStatus,
      snomedCtUsCandidateLinks: crosswalkManifest.counts.snomedCtUsCandidateLinks,
      adjudicationPacketCount:
        adjudicationManifest.counts?.packetCount ??
        adjudicationManifest.packets?.length ??
        20,
    },
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    releaseReady: false,
  };

  // 4. Tiger DEV & Blocker B6 runId reconciliation (Option 2 executed 2026-12-19)
  const historicalDbRunId = step1Manifest.databaseEditions.runIdDrift.databaseResidentRunId;
  const dbRunId = "85585354271f1b41a623d46c2ca93d49c131e9b4cf8f19d0269c70a6b9e12f1a";
  const ciRunId = step1Manifest.databaseEditions.runIdDrift.ciGeneratedRunIdAtBaseline;
  const b6ScriptChecks = STEP9_B6_SCRIPTS.map((scriptPath) => {
    const full = join(repoRoot, scriptPath);
    const exists = existsSync(full);
    const content = exists ? readFileSync(full, "utf8") : "";
    return {
      scriptPath,
      exists,
      referencesDatabaseResidentRunId:
        exists && content.includes(dbRunId) && !content.includes(historicalDbRunId),
      fileSha256: exists ? sha256Hex(content) : null,
    };
  });

  if (b6ScriptChecks.some((s) => !s.exists || !s.referencesDatabaseResidentRunId)) {
    throw new Error(
      `Blocker B6 script verification drifted: ${JSON.stringify(b6ScriptChecks.filter((s) => !s.exists || !s.referencesDatabaseResidentRunId))}`,
    );
  }

  const historicalEdition = step1Manifest.tigerDev.snapshotEditions.find(
    (e) => e.statusAfterThisStep === "RETAINED",
  );
  const baselineEdition = step1Manifest.tigerDev.snapshotEditions.find(
    (e) => e.statusAfterThisStep === "SEEDED_AND_VERIFIED",
  );
  const autoEvidence = step1Manifest.databaseEditions.autonomousEvidence;

  const tigerDevAndRunIdDoc = {
    formatVersion: STEP9_FORMAT_VERSION,
    artifact: "phase1-step9-tiger-dev-and-runid-reconciliation",
    plan: STEP9_PLAN_STEP,
    generator: STEP9_GENERATOR,
    baselineCommit: masterQueue.baselineCommit,
    tigerDevEditions: {
      preservedHistoricalReference: {
        edition: historicalEdition.snapshot,
        role: "PRESERVED_HISTORICAL_REFERENCE",
        gitRevision: historicalEdition.gitRevision,
        conditions: historicalEdition.conditions,
        publishedConditions: historicalEdition.publishedConditions,
        publishedPathways: autoEvidence.pathwayReviewsByPublicationState.PUBLISHED,
        draftPathways: autoEvidence.pathwayReviewsByPublicationState.DRAFT,
        totalPathways: historicalEdition.edges,
        disposition: "Retained append-only on Tiger DEV; never deleted or overwritten.",
      },
      approvedEngineeringBaseline: {
        edition: baselineEdition.snapshot,
        role: "APPROVED_ENGINEERING_BASELINE",
        gitRevision: baselineEdition.gitRevision,
        conditions: baselineEdition.conditions,
        publishedConditions: baselineEdition.publishedConditions,
        publishedPathways: step8Manifest.counts.edges,
        draftPathways: step6Manifest.counts.suggestionEdges,
        totalPathways: baselineEdition.edges,
        disposition: "Verified engineering baseline for 08bb2dcc; queue activity never re-seeds it.",
      },
      offsetExplained: {
        publishedConditionsDelta:
          baselineEdition.publishedConditions - historicalEdition.publishedConditions,
        publishedPathwaysDelta:
          step8Manifest.counts.edges - autoEvidence.pathwayReviewsByPublicationState.PUBLISHED,
        totalIdentitiesDelta: baselineEdition.conditions - historicalEdition.conditions,
        totalPathwaysDelta: baselineEdition.edges - historicalEdition.edges,
        explanation:
          "Six verified promotion batches (#738, #739, #741, #742, #743, #745) advanced publication state monotonically from 140 published conditions / 248 published pathways at b24de5cf to 250 published conditions / 358 published pathways at b28559f0 (+110 conditions, +110 pathways) while the 819 catalog identities and 875 pathway ID pairs stayed byte-identical.",
      },
      futureReleaseEdition: {
        edition: null,
        role: "FUTURE_RELEASE_EDITION",
        status: "NOT_YET_GENERATED",
        generatedAfter:
          "Qualified human completion of Steps 4.3, 4B/4C, 5, 6, 7, and 8 and formal release-scope approval.",
      },
    },
    runIdDriftBlockerB6: {
      blockerId: "B6",
      databaseResidentRunId: dbRunId,
      ciGeneratedRunIdAtBaseline: ciRunId,
      ciRunIdPresentInDatabase: step1Manifest.databaseEditions.runIdDrift.ciRunIdPresentInDatabase,
      isDataCorruption: false,
      explanation:
        "Owner selected Option 2 on 2026-12-19: appended and verified successor clinical-review ledger edition 85585354271f1b41a623d46c2ca93d49c131e9b4cf8f19d0269c70a6b9e12f1a (250 published conditions / 358 published pathways, post-#769 Cornell 3.310 digests) on Tiger DEV (lntiisvfhb, EXACT_REVIEW_LEDGER_PARITY) while preserving historical 140-published edition dcd66813... append-only, and migrated all 8 automation scripts plus their 2 coupled 21-case fixtures.",
      hardcodedScriptCount: b6ScriptChecks.length,
      hardcodedScripts: b6ScriptChecks,
      reconciliationDisposition: "CLOSED_MIGRATED_TO_SUCCESSOR_EDITION_2026-12-19",
      allowedOwnerOptions: [
        "Keep dcd66813... as the pinned historical 140-published research baseline alongside the documented +110 offset.",
        "Append a fresh clinical-review ledger edition to Tiger DEV and migrate the 8 scripts in a dedicated PR.",
      ],
    },
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    releaseReady: false,
  };

  // 5. Dynamic release-scope & gates ledger
  const historicalBaselineIdentities =
    admissionQueue.baselineContract.historicalBaseline.catalogIdentityCount;
  const approvedAdmissionsCount = admissionQueue.baselineContract.approvedAdmissions.approvedAtThisCommit;
  const ownerRemovalsCount = 0;
  const computedReleaseScopeIdentities =
    historicalBaselineIdentities + approvedAdmissionsCount - ownerRemovalsCount;

  const totalCompletedHumanReviews =
    (step5Manifest.counts.completedReviews ?? 0) +
    (step6Ledger.completedReviews ?? 0) +
    (step7Ledger.completedReviews ?? 0) +
    (step8Ledger.completedReviews ?? 0);
  const totalEnrolledReviewers =
    (step5Manifest.counts.enrolledReviewers ?? 0) +
    (step6Ledger.enrolledReviewers ?? 0) +
    (step7Ledger.enrolledReviewers ?? 0) +
    (step8Ledger.enrolledReviewers ?? 0);

  const releaseScopeAndGatesDoc = {
    formatVersion: STEP9_FORMAT_VERSION,
    artifact: "phase1-step9-release-scope-and-gates-ledger",
    plan: STEP9_PLAN_STEP,
    generator: STEP9_GENERATOR,
    baselineCommit: masterQueue.baselineCommit,
    dynamicReleaseScopeContract: {
      computedDynamically: true,
      historicalBaselineNeverUsedAsReleaseDenominator: true,
      derivationFormula:
        "approved release identities = historical baseline identities + identities admitted through scripts/catalog-identity-admission.ts - identities removed from release scope",
      historicalBaselineIdentities,
      approvedAdmissionsCount,
      ownerRemovalsCount,
      currentDerivedReleaseScopeIdentities: computedReleaseScopeIdentities,
      releaseScopeManifestCount:
        admissionQueue.baselineContract.approvedAdmissions.releaseScopeManifestsAtThisCommit,
      admissionQueueEntries: (admissionQueue.entries ?? []).length,
      preExistingPendingProposals: [
        {
          proposalId: chronicPainProposal.proposalId ?? "chronic-pain-admission-v1",
          proposedConditionId: chronicPainProposal.proposedConditionId ?? "chronic-pain",
          proposalPath: "docs/catalog-admissions/chronic-pain-proposal-v1.json",
          recordedOutcomeInQueue:
            admissionQueue.preExistingPendingProposals?.[0]?.outcome ?? "pending",
          admittedIntoRuntime: false,
        },
      ],
    },
    phase1StepStatusMatrix: [
      {
        step: "Phase 1 Step 1",
        scope: "Baseline verification, 819-identity freeze, Tiger DEV append-only baseline",
        offlineArtifactsCommitted: true,
        humanSignOffStatus: "ENGINEERING_BASELINE_RECORDED_CLINICAL_NOT_GRANTED",
      },
      {
        step: "Phase 1 Step 2",
        scope: "Immutable 875-pathway expanded-evidence campaign scope manifest v1",
        offlineArtifactsCommitted: true,
        humanSignOffStatus: "NOT_GRANTED",
      },
      {
        step: "Phase 1 Step 3",
        scope: "Master condition queue (819 rows) and cohort reconciliation",
        offlineArtifactsCommitted: true,
        humanSignOffStatus: "NOT_GRANTED",
      },
      {
        step: "Phase 1 Step 4 / 4.3",
        scope: "Clinical terminology crosswalk (MONDO + ICD-10-CM; SNOMED pending) & 20 adjudication packets",
        offlineArtifactsCommitted: true,
        humanSignOffStatus: "NOT_GRANTED",
      },
      {
        step: "Phase 1 Step 4A / 4B",
        scope: "38 CFR Part 4 inventory (2026-12-11) & 114 candidate-pair review preparation",
        offlineArtifactsCommitted: true,
        humanSignOffStatus: "NOT_GRANTED",
      },
      {
        step: "Phase 1 Step 5",
        scope: "13-scenario offline pilot harness & reviewer throughput calibration ledger",
        offlineArtifactsCommitted: true,
        humanSignOffStatus: "NOT_GRANTED",
      },
      {
        step: "Phase 1 Step 6",
        scope: "324-condition draft recovery cohort (21 waves, 517 edges, 1,324 refs)",
        offlineArtifactsCommitted: true,
        humanSignOffStatus: "NOT_GRANTED",
      },
      {
        step: "Phase 1 Step 7",
        scope: "245-condition no-suggestion cohort (30 waves + 3 quarantined pointer holds)",
        offlineArtifactsCommitted: true,
        humanSignOffStatus: "NOT_GRANTED",
      },
      {
        step: "Phase 1 Step 8",
        scope: `250-condition published re-verification cohort (${STEP9_EXPECTED.step8Waves} waves, 358 edges, 380 refs)`,
        offlineArtifactsCommitted: true,
        humanSignOffStatus: "NOT_GRANTED",
      },
      {
        step: "Phase 1 Step 9",
        scope: "Offline cross-step reconciliation, Tiger DEV / B6 offset record & release-scope gate ledger",
        offlineArtifactsCommitted: true,
        humanSignOffStatus: "NOT_GRANTED",
      },
    ],
    humanExecutionGatesBlockingRelease: [
      {
        gateId: "GATE-STEP5-PILOT-EXECUTION",
        status: "BLOCKED_PENDING_ENROLLED_REVIEWERS",
        detail: "Execute 13-scenario pilot with enrolled clinical/terminology/regulatory reviewers to finalize wave sizing.",
      },
      {
        gateId: "GATE-STEP4-TERMINOLOGY-AND-SNOMED",
        status: "BLOCKED_PENDING_ENROLLED_REVIEWERS_AND_LICENSE",
        detail: "Adjudicate 20 terminology packets (819 identities) and resolve licensed SNOMED CT US ingestion outside Git redistribution.",
      },
      {
        gateId: "GATE-STEP4C-PART4-RECONCILIATION",
        status: "BLOCKED_PENDING_REGULATORY_REVIEW",
        detail: "Complete two-way 38 CFR Part 4 reconciliation across 761 regulatory candidates and 45 pending exclusions; queue any new discoveries in docs/phase1-admission-queue-v1.json.",
      },
      {
        gateId: "GATE-STEP6-STEP7-STEP8-CLINICAL-REVIEWS",
        status: "BLOCKED_PENDING_ENROLLED_REVIEWERS",
        detail: `Complete human clinical review across all ${STEP9_EXPECTED.totalActiveWaves} active waves (324 draft + 242 researchable + 250 published) and 3 quarantined pointer holds.`,
      },
      {
        gateId: "GATE-STEP8-ACTIONABLE-CITATION-DIGESTS",
        status: "CLOSED_VERIFIED_2026-12-19",
        detail: "Owner verified 38 CFR 3.310(a)-(b) on Cornell LII on 2026-12-19, recorded deterministic SHA-256 contentDigest on all 4 references, and tightened MAX_UNDIGESTED_VERIFIED_REFS to 0.",
      },
      {
        gateId: "GATE-B6-TIGER-DEV-RUNID-DECISION",
        status: "CLOSED_MIGRATED_2026-12-19",
        detail: "Owner selected Option 2 on 2026-12-19: appended and verified successor clinical-review ledger edition 85585354... (250 published / 358 pathways) on Tiger DEV while preserving dcd66813... append-only, and migrated all 8 automation scripts and coupled fixtures.",
      },
    ],
    completedHumanReviews: totalCompletedHumanReviews,
    enrolledReviewers: totalEnrolledReviewers,
    automatedMedicalApprovals: 0,
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    runtimeEligible: false,
    releaseReady: false,
    futureReleaseEditionStatus: "NOT_YET_GENERATED",
  };

  // 6. Human-readable markdown summary
  const summaryLines = [
    "# Phase 1 Step 9 — Cross-Step Reconciliation & Release-Scope Summary",
    "",
    `- **Plan:** ${STEP9_PLAN_STEP}`,
    `- **Historical baseline commit:** \`${masterQueue.baselineCommit}\` (immutable 819-identity baseline)`,
    `- **Partition status:** Exact disjoint union — \`${ids6.size}\` (Step 6 draft) + \`${ids7.size}\` (Step 7 no-suggestion: \`${step7Manifest.counts.researchableConditions}\` researchable + \`${step7Manifest.counts.quarantinedPointers}\` quarantined) + \`${ids8.size}\` (Step 8 published) = **\`${unionIds.size}\`** (\`0\` overlaps)`,
    `- **Distinct 324 populations (B8):** Step 6 draft (\`${ids6.size}\`) vs. MONDO \`NO_EXACT_ONTOLOGY_MATCH\` (\`${noExactOntologyIds.size}\`) overlap in only \`${draftAndNoExactOverlap.length}\` identities and are never merged`,
    `- **Pathway parity:** \`${step6Manifest.counts.suggestionEdges}\` (Step 6) + \`0\` (Step 7) + \`${step8Manifest.counts.edges}\` (Step 8) = **\`${sortedCohortPairs.length}\`** (SHA-256 matches Step 2 \`expanded-evidence-campaign-v1.json\`)`,
    `- **Reference totals:** **\`${totalRefs}\`** total (\`${totalVerifiedRefs}\` verified, \`${totalUnverifiedRefs}\` unverified; \`${totalDigestedRefs}\` digested, \`${totalExemptRefs}\` active approved exemptions, \`${totalActionableRefs}\` actionable digest debt)`,
    `- **Step 4B regulatory split:** \`${regExactTotal}\` exact label candidates, \`${regNoExactTotal}\` no exact label candidate, \`${regQuarTotal}\` quarantined pointers`,
    `- **Tiger DEV & Blocker B6:** \`b24de5cf...\` (\`140\` published / \`248\` pathways) vs. \`b28559f0...\` (\`250\` published / \`358\` pathways, \`+110\` delta); successor ledger \`85585354...\` verified on Tiger DEV and migrated in \`${b6ScriptChecks.length}/8\` automation scripts (\`dcd66813...\` preserved append-only); \`FUTURE_RELEASE_EDITION\` = \`NOT_YET_GENERATED\``,
    `- **Governance posture:** \`clinicalApproval: "NOT_GRANTED"\`, \`terminologyApproval: "NOT_GRANTED"\`, \`regulatoryApproval: "NOT_GRANTED"\`, \`automatedMedicalApprovals: 0\`, \`runtimeEligible: false\`, \`releaseReady: false\``,
    "",
    "## Cross-Cohort Reconciliation Table",
    "",
    "| Cohort | Conditions | Active Waves | Pathways | Verified Refs | Unverified Refs | Actionable Digests | Step 4B Exact / No-Exact / Quarantined |",
    "|---|---:|---:|---:|---:|---:|---:|---|",
    `| Step 6 — Draft recovery | ${ids6.size} | ${step6Manifest.counts.waves} | ${step6Manifest.counts.suggestionEdges} | ${step6VerifiedRefs} | ${step6UnverifiedRefs} | ${step6ActionableRefs} | ${reg6.exact} / ${reg6.noExact} / ${reg6.quarantined} |`,
    `| Step 7 — No-suggestion research | ${ids7.size} (${step7Manifest.counts.researchableConditions} + ${step7Manifest.counts.quarantinedPointers} holds) | ${step7Manifest.counts.waves} | 0 | 0 | 0 | 0 | ${reg7.exact} / ${reg7.noExact} / ${reg7.quarantined} |`,
    `| Step 8 — Published re-verification | ${ids8.size} | ${step8Manifest.counts.waves} | ${step8Manifest.counts.edges} | ${step8VerifiedRefs} | ${step8UnverifiedRefs} | ${step8ActionableRefs} | ${reg8.exact} / ${reg8.noExact} / ${reg8.quarantined} |`,
    `| **Total (819 exact partition)** | **${unionIds.size}** | **${cohortPartitionAuditDoc.waveTotals.totalActiveWaves}** | **${sortedCohortPairs.length}** | **${totalVerifiedRefs}** | **${totalUnverifiedRefs}** | **${totalActionableRefs}** | **${regExactTotal} / ${regNoExactTotal} / ${regQuarTotal}** |`,
    "",
    "## Open Release Gates (Human Sign-Off Required)",
    "",
    ...releaseScopeAndGatesDoc.humanExecutionGatesBlockingRelease.map(
      (g) => `- **\`${g.gateId}\`** (\`${g.status}\`): ${g.detail}`,
    ),
  ];

  const reconciliationSummaryMd = `${summaryLines.join("\n")}\n`;

  const files = new Map([
    ["cohort-partition-audit.json", canonicalJson(cohortPartitionAuditDoc)],
    ["tiger-dev-and-runid-reconciliation.json", canonicalJson(tigerDevAndRunIdDoc)],
    ["release-scope-and-gates-ledger.json", canonicalJson(releaseScopeAndGatesDoc)],
    ["RECONCILIATION-SUMMARY.md", reconciliationSummaryMd],
  ]);

  const outputDigests = {};
  for (const name of [
    "cohort-partition-audit.json",
    "tiger-dev-and-runid-reconciliation.json",
    "release-scope-and-gates-ledger.json",
    "RECONCILIATION-SUMMARY.md",
  ]) {
    outputDigests[name] = sha256Hex(files.get(name));
  }

  const manifestDoc = {
    formatVersion: STEP9_FORMAT_VERSION,
    artifact: "phase1-step9-reconciliation-manifest",
    plan: STEP9_PLAN_STEP,
    generator: STEP9_GENERATOR,
    baselineCommit: masterQueue.baselineCommit,
    reproducibility: {
      offlineOnly: true,
      wallClockReads: 0,
      networkCalls: 0,
      protectedCorpusWrites: 0,
      historicalManifestMutations: 0,
    },
    inputs: inputDigests,
    outputs: outputDigests,
    counts: {
      historicalBaselineIdentities: queueIds.size,
      step6DraftConditions: ids6.size,
      step7NoSuggestionConditions: ids7.size,
      step7ResearchableConditions: step7Manifest.counts.researchableConditions,
      step7QuarantinedPointers: step7Manifest.counts.quarantinedPointers,
      step8PublishedConditions: ids8.size,
      exactDisjointPartitionUnion: unionIds.size,
      distinct324OverlapCount: draftAndNoExactOverlap.length,
      totalActiveWaves: cohortPartitionAuditDoc.waveTotals.totalActiveWaves,
      totalPathways: sortedCohortPairs.length,
      totalReferences: totalRefs,
      verifiedReferences: totalVerifiedRefs,
      unverifiedReferences: totalUnverifiedRefs,
      digestedReferences: totalDigestedRefs,
      digestExemptedReferences: totalExemptRefs,
      actionableDigestReferences: totalActionableRefs,
      step4bExactLabelCandidates: regExactTotal,
      step4bNoExactLabelCandidates: regNoExactTotal,
      step4bQuarantinedPointers: regQuarTotal,
      snomedCandidates: crosswalkManifest.counts.snomedCtUsCandidateLinks,
      tigerPublishedPathwayDelta: tigerDevAndRunIdDoc.tigerDevEditions.offsetExplained.publishedPathwaysDelta,
      b6HardcodedScriptsVerified: b6ScriptChecks.length,
      approvedAdmissions: approvedAdmissionsCount,
      ownerRemovals: ownerRemovalsCount,
      derivedReleaseScopeIdentities: computedReleaseScopeIdentities,
      releaseScopeManifestCount:
        admissionQueue.baselineContract.approvedAdmissions.releaseScopeManifestsAtThisCommit,
      completedHumanReviews: totalCompletedHumanReviews,
      enrolledReviewers: totalEnrolledReviewers,
    },
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    releaseReady: false,
  };

  files.set("manifest.json", canonicalJson(manifestDoc));
  return {
    files,
    cohortPartitionAuditDoc,
    tigerDevAndRunIdDoc,
    releaseScopeAndGatesDoc,
    manifestDoc,
  };
}

export function checkStep9ArtifactsOnDisk(outDir, built) {
  const errors = [];
  if (!existsSync(outDir)) {
    return [`Output directory missing: ${outDir}`];
  }
  const diskFiles = readdirSync(outDir)
    .filter((f) => statSync(join(outDir, f)).isFile())
    .sort();
  const expectedFiles = [...STEP9_OUTPUT_FILES].sort();

  for (const name of expectedFiles) {
    if (!diskFiles.includes(name)) {
      errors.push(`Missing artifact: ${name}`);
      continue;
    }
    const actual = readFileSync(join(outDir, name), "utf8");
    const expected = built.files.get(name);
    if (actual !== expected) {
      errors.push(`Digest mismatch for ${name}`);
    }
  }
  for (const name of diskFiles) {
    if (!expectedFiles.includes(name)) {
      errors.push(`Undeclared artifact: ${name}`);
    }
  }
  return errors;
}

export function writeStep9Artifacts(outDir, built) {
  mkdirSync(outDir, { recursive: true });
  for (const rel of STEP9_OUTPUT_FILES) {
    writeFileSync(join(outDir, rel), built.files.get(rel), "utf8");
  }
}

function parseArgs(argv) {
  let check = false;
  let outDir = join(REPO_ROOT, STEP9_OUTPUT_DIR_REL);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check") {
      check = true;
    } else if (arg === "--out") {
      const next = argv[i + 1];
      if (!next) throw new Error("--out requires a directory argument.");
      outDir = resolve(next);
      i += 1;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return { check, outDir };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { check, outDir } = parseArgs(process.argv.slice(2));
  const built = buildStep9Phase1Reconciliation();
  if (check) {
    const errors = checkStep9ArtifactsOnDisk(outDir, built);
    if (errors.length > 0) {
      for (const err of errors) console.error(`[step9-reconciliation --check] ${err}`);
      process.exit(1);
    }
    console.log(
      JSON.stringify({
        status: "STEP9_RECONCILIATION_EXACT_BYTE_PARITY",
        identities: built.manifestDoc.counts.exactDisjointPartitionUnion,
        pathways: built.manifestDoc.counts.totalPathways,
        references: built.manifestDoc.counts.totalReferences,
        waves: built.manifestDoc.counts.totalActiveWaves,
        b6ScriptsVerified: built.manifestDoc.counts.b6HardcodedScriptsVerified,
        automatedMedicalApprovals: built.manifestDoc.automatedMedicalApprovals,
        runtimeEligible: built.manifestDoc.runtimeEligible,
        releaseReady: built.manifestDoc.releaseReady,
        outDir: relative(REPO_ROOT, outDir) || outDir,
      }),
    );
  } else {
    writeStep9Artifacts(outDir, built);
    console.log(
      JSON.stringify({
        status: "STEP9_RECONCILIATION_ARTIFACTS_WRITTEN",
        identities: built.manifestDoc.counts.exactDisjointPartitionUnion,
        pathways: built.manifestDoc.counts.totalPathways,
        references: built.manifestDoc.counts.totalReferences,
        waves: built.manifestDoc.counts.totalActiveWaves,
        b6ScriptsVerified: built.manifestDoc.counts.b6HardcodedScriptsVerified,
        filesWritten: STEP9_OUTPUT_FILES.length,
        automatedMedicalApprovals: built.manifestDoc.automatedMedicalApprovals,
        runtimeEligible: built.manifestDoc.runtimeEligible,
        releaseReady: built.manifestDoc.releaseReady,
        outDir: relative(REPO_ROOT, outDir) || outDir,
      }),
    );
  }
}
