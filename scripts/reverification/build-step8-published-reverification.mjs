#!/usr/bin/env node
/**
 * Phase 1 Step 8 deterministic, offline Published Re-Verification Cohort builder.
 *
 *   node scripts/reverification/build-step8-published-reverification.mjs
 *   node scripts/reverification/build-step8-published-reverification.mjs --check
 *   node scripts/reverification/build-step8-published-reverification.mjs --out <dir>
 *
 * Joins:
 *   - docs/master-condition-queue.json (250 published rows)
 *   - data/knowledge-base/<id>.json (250 draft: false files)
 *   - data/terminology/crosswalk/crosswalk-registry.json (250 crosswalk records)
 *   - data/regulatory/reconciliation/step4b-review-preparation-v1.json (scfToRegulatory)
 *   - data/citation-digest-exemptions.json (approved, effective, non-stale exemptions only)
 *   - data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json (review batch bounds [10, 20])
 *
 * Zero writes to data/knowledge-base/ or data/conditions/.
 * Hard-locks clinicalApproval: "NOT_GRANTED", terminologyApproval: "NOT_GRANTED",
 * regulatoryApproval: "NOT_GRANTED", automatedMedicalApprovals: 0, runtimeEligible: false
 * (publication in Git review is not itself Step 8 evidence re-verification sign-off).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import digestExemptions from "../lib/citation-digest-exemptions.js";

const { classifyDigestPosition, compileEntries, validateEntries } = digestExemptions;

const __dirname = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(__dirname, "..", "..");
export const STEP8_FORMAT_VERSION = 1;
export const STEP8_GENERATOR = "scripts/reverification/build-step8-published-reverification.mjs";
export const STEP8_PLAN_STEP = "Phase 1 Step 8";
export const STEP8_OUTPUT_DIR_REL = "data/reverification/step8-published-cohort";
export const STEP8_EXEMPTION_AS_OF_DATE = "2026-12-19";

export const STEP8_OUTPUT_FILES = Object.freeze([
  "cohort-batches.json",
  "published-reverification-packets.json",
  "reverification-ledger.json",
  "REVIEW-INDEX.md",
  "manifest.json",
]);

export const STEP8_EXPECTED = Object.freeze({
  cohortCount: 250,
  priorityCount: 22,
  causalOrAggravationConditionCount: 19,
  actionableDigestConditionCount: 3,
  anchorTargetCount: 2,
  waveCount: 18,
  priorityWaveCount: 2,
  wave1Count: 11,
  wave2Count: 11,
  minBatchSize: 10,
  maxBatchSize: 20,
  totalEdges: 358,
  associationOnlyEdges: 337,
  directCausationEdges: 19,
  aggravationEdges: 2,
  totalReferences: 380,
  verifiedReferences: 380,
  unverifiedReferences: 0,
  digestedReferences: 0,
  digestExemptedReferences: 376,
  actionableDigestReferences: 4,
  openTodos: 0,
  governanceNotes: 8,
  exactLabelCandidates: 59,
  noExactLabelCandidates: 191,
  snomedCandidateCount: 0,
  automatedMedicalApprovals: 0,
  completedReviews: 0,
  enrolledReviewers: 0,
  reaffirmedCount: 0,
  downgradedToAssociationCount: 0,
  withdrawnToDraftCount: 0,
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

function partitionStep8Batches(packetSeeds, ledgerData) {
  const [minBatch, maxBatch] = ledgerData?.downstreamBatchSizing
    ?.recommendedInitialDraftBatchRange ?? [
    STEP8_EXPECTED.minBatchSize,
    STEP8_EXPECTED.maxBatchSize,
  ];

  const isPriority = (seed) =>
    seed.hasCausalOrAggravationEdge ||
    seed.actionableDigestCount > 0 ||
    seed.graphAnchorRole !== "NOT_ANCHORED";

  const prioritySeeds = packetSeeds
    .filter(isPriority)
    .sort((a, b) => a.scfId.localeCompare(b.scfId));
  const remainingSeeds = packetSeeds
    .filter((s) => !isPriority(s))
    .sort((a, b) => a.scfId.localeCompare(b.scfId));

  const waves = [];
  const pushWave = (label, scopeType, bodySystems, seeds) => {
    const waveId = `WAVE-${String(waves.length + 1).padStart(2, "0")}`;
    waves.push({
      waveId,
      label,
      scopeType,
      bodySystems: [...new Set(bodySystems)].sort(),
      conditionCount: seeds.length,
      scfIds: seeds.map((s) => s.scfId),
    });
  };

  // Partition priority conditions into balanced [minBatch, maxBatch] waves
  const prioritySlices = Math.ceil(prioritySeeds.length / maxBatch);
  const pBase = Math.floor(prioritySeeds.length / prioritySlices);
  const pRem = prioritySeeds.length % prioritySlices;
  let pOffset = 0;
  for (let i = 0; i < prioritySlices; i += 1) {
    const size = pBase + (i < pRem ? 1 : 0);
    const chunk = prioritySeeds.slice(pOffset, pOffset + size);
    pOffset += size;
    pushWave(
      prioritySlices === 1
        ? "Priority causal/aggravation, actionable-digest & CRG anchor re-verification"
        : `Priority causal/aggravation, actionable-digest & CRG anchor re-verification (part ${i + 1} of ${prioritySlices})`,
      "priority_causal_actionable_and_anchors",
      chunk.map((s) => s.bodySystem),
      chunk,
    );
  }

  // Group remaining conditions by body system
  const bySystem = new Map();
  for (const s of remainingSeeds) {
    const list = bySystem.get(s.bodySystem) ?? [];
    list.push(s);
    bySystem.set(s.bodySystem, list);
  }

  const smallGroups = [];
  const normalGroups = [];
  for (const sys of [...bySystem.keys()].sort()) {
    const rows = bySystem.get(sys).sort((a, b) => a.scfId.localeCompare(b.scfId));
    if (rows.length < minBatch) {
      smallGroups.push({ bodySystems: [sys], rows });
    } else {
      normalGroups.push({ bodySystems: [sys], rows, combined: false });
    }
  }

  // Merge any body system smaller than minBatch into the smallest compatible group
  for (const small of smallGroups) {
    const candidates = normalGroups
      .filter((g) => g.rows.length + small.rows.length <= maxBatch)
      .sort(
        (a, b) =>
          a.rows.length - b.rows.length || a.bodySystems[0].localeCompare(b.bodySystems[0]),
      );
    if (candidates.length === 0) {
      throw new Error(
        `Unable to merge small body system ${small.bodySystems.join(", ")} (${small.rows.length}) within [${minBatch}, ${maxBatch}]`,
      );
    }
    const target = candidates[0];
    target.bodySystems = [...target.bodySystems, ...small.bodySystems].sort();
    target.rows = [...target.rows, ...small.rows].sort((a, b) => a.scfId.localeCompare(b.scfId));
    target.combined = true;
  }

  normalGroups.sort((a, b) => a.bodySystems[0].localeCompare(b.bodySystems[0]));

  for (const grp of normalGroups) {
    const slices = Math.ceil(grp.rows.length / maxBatch);
    const baseSize = Math.floor(grp.rows.length / slices);
    const remainder = grp.rows.length % slices;
    const baseLabel = grp.bodySystems.join(" + ");
    const scopeType = grp.combined ? "combined_small_body_systems" : "body_system_batch";

    let offset = 0;
    for (let i = 0; i < slices; i += 1) {
      const size = baseSize + (i < remainder ? 1 : 0);
      const chunk = grp.rows.slice(offset, offset + size);
      offset += size;
      pushWave(
        slices === 1 ? baseLabel : `${baseLabel} (part ${i + 1} of ${slices})`,
        scopeType,
        grp.bodySystems,
        chunk,
      );
    }
  }

  for (const w of waves) {
    if (w.conditionCount < minBatch || w.conditionCount > maxBatch) {
      throw new Error(
        `Wave ${w.waveId} size ${w.conditionCount} outside [${minBatch}, ${maxBatch}]`,
      );
    }
  }

  return { waves, minBatch, maxBatch, priorityCount: prioritySeeds.length };
}

export function buildStep8PublishedReverification(options = {}) {
  const asOfDate = options.asOfDate ?? STEP8_EXEMPTION_AS_OF_DATE;
  const queueInput = readJsonFile(
    options.queuePath ?? join(REPO_ROOT, "docs/master-condition-queue.json"),
  );
  const crosswalkInput = readJsonFile(
    options.crosswalkPath ?? join(REPO_ROOT, "data/terminology/crosswalk/crosswalk-registry.json"),
  );
  const step4bInput = readJsonFile(
    options.step4bPath ??
      join(REPO_ROOT, "data/regulatory/reconciliation/step4b-review-preparation-v1.json"),
  );
  const exemptionsInput = readJsonFile(
    options.exemptionsPath ?? join(REPO_ROOT, "data/citation-digest-exemptions.json"),
  );
  const ledgerInput = readJsonFile(
    options.ledgerPath ??
      join(REPO_ROOT, "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json"),
  );

  const queueRows = Array.isArray(queueInput.data.rows) ? queueInput.data.rows : [];
  const pubRows = queueRows
    .filter((r) => r.relationship_cohort === "published")
    .sort((a, b) => a.scf_id.localeCompare(b.scf_id));

  if (pubRows.length !== STEP8_EXPECTED.cohortCount) {
    throw new Error(
      `Expected ${STEP8_EXPECTED.cohortCount} published rows, got ${pubRows.length}`,
    );
  }

  const cwRecords = Array.isArray(crosswalkInput.data.records) ? crosswalkInput.data.records : [];
  const cwMap = new Map(cwRecords.map((rec) => [rec.scf_id, rec]));
  const s4bMap = new Map(
    (step4bInput.data.scfToRegulatory ?? []).map((entry) => [entry.scfId, entry]),
  );

  const rawExemptions = Array.isArray(exemptionsInput.data.exemptions)
    ? exemptionsInput.data.exemptions
    : [];
  const registerProblems =
    exemptionsInput.data.version === 1
      ? validateEntries(rawExemptions)
      : [`unsupported register version ${JSON.stringify(exemptionsInput.data.version)}`];
  const compiledExemptions = registerProblems.length === 0 ? compileEntries(rawExemptions) : [];

  const kbDigests = {};
  const packetSeeds = [];

  let totalEdges = 0;
  let associationOnlyEdges = 0;
  let directCausationEdges = 0;
  let aggravationEdges = 0;
  let totalRefs = 0;
  let verifiedRefs = 0;
  let digestedRefs = 0;
  let exemptedRefs = 0;
  let actionableDigestRefs = 0;
  let totalTodos = 0;
  let totalGovNotes = 0;
  let exactLabelCount = 0;
  let noExactLabelCount = 0;
  let snomedCandidateCount = 0;
  let causalOrAggravationConditionCount = 0;
  let actionableDigestConditionCount = 0;
  let anchorTargetCount = 0;

  for (const row of pubRows) {
    const id = row.scf_id;
    const kbRel = join("data", "knowledge-base", `${id}.json`);
    const kbRaw = readFileSync(join(REPO_ROOT, kbRel), "utf8");
    const kbSha = sha256Hex(kbRaw);
    kbDigests[id] = kbSha;
    const kb = JSON.parse(kbRaw);

    if (kb.draft !== false) {
      throw new Error(`Expected draft: false in published KB file ${kbRel}`);
    }
    const suggestions = Array.isArray(kb.suggestions) ? kb.suggestions : [];
    if (suggestions.length === 0) {
      throw new Error(`Expected at least 1 published suggestion in ${kbRel}`);
    }

    const cwRecord = cwMap.get(id);
    if (!cwRecord) {
      throw new Error(`Missing crosswalk record for Step 8 published identity: ${id}`);
    }
    if (cwRecord.isQuarantinedPointer) {
      throw new Error(`Published identity ${id} cannot be a quarantined pointer.`);
    }

    const s4bEntry = s4bMap.get(id);
    if (!s4bEntry) {
      throw new Error(`Missing Step 4B regulatory entry for Step 8 published identity: ${id}`);
    }

    const todos = Array.isArray(kb.todo) ? kb.todo : [];
    const govNotes = Array.isArray(kb.governanceNotes) ? kb.governanceNotes : [];
    totalTodos += todos.length;
    totalGovNotes += govNotes.length;

    let fileTotalRefs = 0;
    let fileVerifiedRefs = 0;
    let fileDigestedRefs = 0;
    let fileExemptedRefs = 0;
    let fileActionableDigestRefs = 0;
    let fileAssocEdges = 0;
    let fileDirectEdges = 0;
    let fileAggravEdges = 0;
    const matchedExemptionIds = new Set();

    const suggestionSummaries = suggestions.map((s) => {
      totalEdges += 1;
      const nc = s.nexusClaim?.nexusClassification ?? null;
      if (nc === "ASSOCIATION_ONLY") {
        associationOnlyEdges += 1;
        fileAssocEdges += 1;
      } else if (nc === "DIRECT_CAUSATION") {
        directCausationEdges += 1;
        fileDirectEdges += 1;
      } else if (nc === "AGGRAVATION") {
        aggravationEdges += 1;
        fileAggravEdges += 1;
      }

      const refs = Array.isArray(s.sourceReferences) ? s.sourceReferences : [];
      const refDetails = refs.map((ref) => {
        fileTotalRefs += 1;
        totalRefs += 1;
        if (ref.verified === true) {
          fileVerifiedRefs += 1;
          verifiedRefs += 1;
        }
        const digestPosition = classifyDigestPosition(ref, compiledExemptions, asOfDate);
        const matched =
          digestPosition.state === "exempt" && digestPosition.exemption
            ? [digestPosition.exemption.id]
            : [];
        if (digestPosition.state === "digested") {
          fileDigestedRefs += 1;
          digestedRefs += 1;
        } else if (digestPosition.state === "exempt") {
          fileExemptedRefs += 1;
          exemptedRefs += 1;
          for (const m of matched) matchedExemptionIds.add(m);
        } else {
          fileActionableDigestRefs += 1;
          actionableDigestRefs += 1;
        }

        return {
          citation: ref.citation ?? "",
          sourceUrl: ref.sourceUrl ?? "",
          verified: ref.verified === true,
          verificationScope: ref.verificationScope ?? null,
          authorityCategory: ref.authorityCategory ?? null,
          hasContentDigest:
            typeof ref.contentDigest === "string" && ref.contentDigest.trim().length > 0,
          digestPosition: digestPosition.state,
          digestExemptionIds: matched,
        };
      });

      return {
        conditionId: s.conditionId,
        rank: s.rank,
        nexusClassification: nc,
        causationStatus: s.nexusClaim?.causationStatus ?? null,
        referenceCount: refDetails.length,
        verifiedReferenceCount: refDetails.filter((r) => r.verified).length,
        actionableDigestReferenceCount: refDetails.filter((r) => r.digestPosition === "actionable")
          .length,
        references: refDetails,
      };
    });

    const hasCausalOrAggravationEdge = fileDirectEdges > 0 || fileAggravEdges > 0;
    if (hasCausalOrAggravationEdge) causalOrAggravationConditionCount += 1;
    if (fileActionableDigestRefs > 0) actionableDigestConditionCount += 1;
    if (row.graph_anchor_role === "ANCHOR_TARGET") anchorTargetCount += 1;

    if (s4bEntry.candidateStatus === "EXACT_LABEL_CANDIDATES") exactLabelCount += 1;
    if (s4bEntry.candidateStatus === "NO_EXACT_LABEL_CANDIDATE") noExactLabelCount += 1;

    const mondoSys = cwRecord.systems?.mondo ?? {
      auditStatus: "NO_EXACT_ONTOLOGY_MATCH",
      candidates: [],
    };
    const icdSys = cwRecord.systems?.icd10cm ?? {
      auditStatus: "NO_EXACT_ICD10CM_MATCH",
      candidates: [],
    };
    const snomedSys = cwRecord.systems?.snomedCtUs ?? {
      sourceStatus: "PENDING_LICENSED_SOURCE_INGESTION",
      candidates: [],
    };
    const mondoCandidateIds = (mondoSys.candidates ?? []).map((c) => c.conceptId);
    const icd10cmCandidateCodes = (icdSys.candidates ?? []).map((c) => c.code);
    const snomedCandidates = Array.isArray(snomedSys.candidates) ? snomedSys.candidates : [];
    snomedCandidateCount += snomedCandidates.length;

    const riskFlags = [];
    if (fileDirectEdges > 0) riskFlags.push("HAS_DIRECT_CAUSATION_EDGE");
    if (fileAggravEdges > 0) riskFlags.push("HAS_AGGRAVATION_EDGE");
    if (fileActionableDigestRefs > 0) riskFlags.push("ACTIONABLE_CITATION_DIGEST_DEBT");
    if (row.graph_anchor_role !== "NOT_ANCHORED") riskFlags.push("CRG_GRAPH_ANCHOR_TARGET");
    riskFlags.sort();

    packetSeeds.push({
      scfId: id,
      preferredName: row.preferred_name,
      aliases: Array.isArray(row.aliases) ? row.aliases : [],
      bodySystem: row.body_system,
      catalogFile: row.catalog_file,
      hasCausalOrAggravationEdge,
      actionableDigestCount: fileActionableDigestRefs,
      graphAnchorRole: row.graph_anchor_role,
      packetBody: {
        scfId: id,
        preferredName: row.preferred_name,
        aliases: Array.isArray(row.aliases) ? row.aliases : [],
        bodySystem: row.body_system,
        catalogFile: row.catalog_file,
        isQuarantinedPointer: false,
        currentlyPublishedInKb: true,
        publicationInGitIsNotEvidenceSignOff: true,
        evidenceStatus: row.evidence_status,
        holdReason: row.hold_reason,
        holdWayForward: row.hold_way_forward,
        graphAnchorRole: row.graph_anchor_role,
        ontologyAuditStatus: row.ontology_audit_status,
        regulatoryCandidateStatus: s4bEntry.candidateStatus,
        existingRatingScheduleCitations: Array.isArray(row.existing_rating_schedule_citations)
          ? row.existing_rating_schedule_citations
          : [],
        riskFlags,
        terminology: {
          mondoAuditStatus: mondoSys.auditStatus,
          mondoCandidateCount: mondoCandidateIds.length,
          mondoCandidateIds,
          icd10cmAuditStatus: icdSys.auditStatus,
          icd10cmCandidateCount: icd10cmCandidateCodes.length,
          icd10cmCandidateCodes,
          snomedCtUs: {
            sourceStatus: snomedSys.sourceStatus,
            redistributionPolicy: "RESTRICTED_NO_GIT_REDISTRIBUTION",
            candidateCount: snomedCandidates.length,
          },
        },
        kbFileSha256: kbSha,
        draftFlag: false,
        suggestionCount: suggestionSummaries.length,
        edgeClassificationSummary: {
          associationOnly: fileAssocEdges,
          directCausation: fileDirectEdges,
          aggravation: fileAggravEdges,
        },
        openTodoCount: todos.length,
        openTodos: todos,
        governanceNoteCount: govNotes.length,
        governanceNotes: govNotes,
        referenceSummary: {
          total: fileTotalRefs,
          verified: fileVerifiedRefs,
          unverified: fileTotalRefs - fileVerifiedRefs,
          digested: fileDigestedRefs,
          digestExempted: fileExemptedRefs,
          actionableDigest: fileActionableDigestRefs,
          exemptionRuleIds: [...matchedExemptionIds].sort(),
        },
        suggestions: suggestionSummaries,
        reviewDisposition: null,
        clinicalApproval: "NOT_GRANTED",
        terminologyApproval: "NOT_GRANTED",
        regulatoryApproval: "NOT_GRANTED",
        runtimeEligible: false,
      },
    });
  }

  const { waves, minBatch, maxBatch, priorityCount } = partitionStep8Batches(
    packetSeeds,
    ledgerInput.data,
  );
  const waveById = new Map();
  for (const w of waves) {
    for (const id of w.scfIds) waveById.set(id, w.waveId);
  }

  const packets = packetSeeds.map((seed) => ({
    ...seed.packetBody,
    waveId: waveById.get(seed.scfId),
  }));

  const cohortBatchesDoc = {
    formatVersion: STEP8_FORMAT_VERSION,
    artifact: "phase1-step8-published-reverification-batches",
    plan: STEP8_PLAN_STEP,
    generator: STEP8_GENERATOR,
    baselineCommit: queueInput.data.baselineCommit,
    sizingBasis: {
      source: "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json",
      sizingStatus: ledgerInput.data.downstreamBatchSizing.sizingStatus,
      recommendedBatchRange: [minBatch, maxBatch],
    },
    counts: {
      totalPublishedConditions: pubRows.length,
      priorityConditions: priorityCount,
      waves: waves.length,
      priorityWaves: waves.filter((w) => w.scopeType === "priority_causal_actionable_and_anchors")
        .length,
      wave1Conditions: waves[0].conditionCount,
      wave2Conditions: waves[1]?.conditionCount ?? 0,
      minWaveSize: Math.min(...waves.map((w) => w.conditionCount)),
      maxWaveSize: Math.max(...waves.map((w) => w.conditionCount)),
    },
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    waves,
  };

  const packetsDoc = {
    formatVersion: STEP8_FORMAT_VERSION,
    artifact: "phase1-step8-published-reverification-packets",
    plan: STEP8_PLAN_STEP,
    generator: STEP8_GENERATOR,
    baselineCommit: queueInput.data.baselineCommit,
    exemptionAsOfDate: asOfDate,
    counts: {
      conditions: packets.length,
      priorityConditions: priorityCount,
      causalOrAggravationConditions: causalOrAggravationConditionCount,
      actionableDigestConditions: actionableDigestConditionCount,
      anchorTargets: anchorTargetCount,
      edges: totalEdges,
      associationOnlyEdges,
      directCausationEdges,
      aggravationEdges,
      references: totalRefs,
      verifiedReferences: verifiedRefs,
      unverifiedReferences: totalRefs - verifiedRefs,
      digestedReferences: digestedRefs,
      digestExemptedReferences: exemptedRefs,
      actionableDigestReferences: actionableDigestRefs,
      openTodos: totalTodos,
      governanceNotes: totalGovNotes,
      exactLabelCandidates: exactLabelCount,
      noExactLabelCandidates: noExactLabelCount,
      snomedCandidates: snomedCandidateCount,
    },
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    packets,
  };

  const ledgerDoc = {
    formatVersion: STEP8_FORMAT_VERSION,
    artifact: "phase1-step8-reverification-ledger",
    plan: STEP8_PLAN_STEP,
    generator: STEP8_GENERATOR,
    baselineCommit: queueInput.data.baselineCommit,
    completedReviews: 0,
    enrolledReviewers: 0,
    reaffirmedPublished: 0,
    downgradedToAssociation: 0,
    withdrawnToDraft: 0,
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    reviewStatus: "QUALIFIED_CLINICAL_REVERIFICATION_REQUIRED",
    entries: [],
  };

  const priorityPackets = packets.filter((p) => p.waveId === "WAVE-01" || p.waveId === "WAVE-02");
  const indexLines = [
    "# Phase 1 Step 8 Published Cohort Re-Verification Index",
    "",
    `- **Plan:** ${STEP8_PLAN_STEP}`,
    `- **Baseline commit:** \`${queueInput.data.baselineCommit}\``,
    `- **Cohort size:** ${pubRows.length} published conditions (${totalEdges} edges: ${associationOnlyEdges} ASSOCIATION_ONLY, ${directCausationEdges} DIRECT_CAUSATION, ${aggravationEdges} AGGRAVATION)`,
    `- **References:** ${totalRefs} total (${verifiedRefs} verified, ${totalRefs - verifiedRefs} unverified; ${exemptedRefs} digest-exempted, ${actionableDigestRefs} actionable digest debt)`,
    `- **Step 4B regulatory split:** ${exactLabelCount} exact label candidates, ${noExactLabelCount} no exact label candidate`,
    `- **Wave bounds:** ${waves.length} deterministic re-verification batches (range ${minBatch}-${maxBatch}; priority WAVE-01=${waves[0].conditionCount}, WAVE-02=${waves[1]?.conditionCount ?? 0})`,
    `- **Governance posture:** \`clinicalApproval: "NOT_GRANTED"\`, \`terminologyApproval: "NOT_GRANTED"\`, \`regulatoryApproval: "NOT_GRANTED"\`, \`automatedMedicalApprovals: 0\`, \`runtimeEligible: false\` (Git publication is not itself Step 8 evidence sign-off)`,
    "",
    "## Priority Re-Verification Dossiers (WAVE-01 & WAVE-02)",
    "",
    "| Wave | scf_id | Body System | Edges (Assoc/Direct/Aggrav) | Actionable Digest | Risk Flags |",
    "|---|---|---|---|---:|---|",
    ...priorityPackets.map(
      (p) =>
        `| \`${p.waveId}\` | \`${p.scfId}\` | ${p.bodySystem} | ${p.edgeClassificationSummary.associationOnly}/${p.edgeClassificationSummary.directCausation}/${p.edgeClassificationSummary.aggravation} | ${p.referenceSummary.actionableDigest} | ${p.riskFlags.map((f) => `\`${f}\``).join(", ")} |`,
    ),
    "",
    "## Re-Verification Wave Summary",
    "",
    "| Wave | Scope | Conditions | Body Systems |",
    "|---|---|---:|---|",
    ...waves.map(
      (w) => `| \`${w.waveId}\` | ${w.label} | ${w.conditionCount} | ${w.bodySystems.join(", ")} |`,
    ),
  ];

  const reviewIndexMd = `${indexLines.join("\n")}\n`;

  const files = new Map([
    ["cohort-batches.json", canonicalJson(cohortBatchesDoc)],
    ["published-reverification-packets.json", canonicalJson(packetsDoc)],
    ["reverification-ledger.json", canonicalJson(ledgerDoc)],
    ["REVIEW-INDEX.md", reviewIndexMd],
  ]);

  const outputDigests = {};
  for (const name of [
    "cohort-batches.json",
    "published-reverification-packets.json",
    "reverification-ledger.json",
    "REVIEW-INDEX.md",
  ]) {
    outputDigests[name] = sha256Hex(files.get(name));
  }

  const manifestDoc = {
    formatVersion: STEP8_FORMAT_VERSION,
    artifact: "phase1-step8-published-reverification-manifest",
    plan: STEP8_PLAN_STEP,
    generator: STEP8_GENERATOR,
    baselineCommit: queueInput.data.baselineCommit,
    exemptionAsOfDate: asOfDate,
    reproducibility: {
      offlineOnly: true,
      wallClockReads: 0,
      networkCalls: 0,
      protectedCorpusWrites: 0,
    },
    inputs: {
      "docs/master-condition-queue.json": queueInput.sha256,
      "data/terminology/crosswalk/crosswalk-registry.json": crosswalkInput.sha256,
      "data/regulatory/reconciliation/step4b-review-preparation-v1.json": step4bInput.sha256,
      "data/citation-digest-exemptions.json": exemptionsInput.sha256,
      "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json": ledgerInput.sha256,
    },
    kbFileCount: Object.keys(kbDigests).length,
    kbDigestsSha256: sha256Hex(canonicalJson(kbDigests)),
    outputs: outputDigests,
    counts: {
      totalPublishedConditions: pubRows.length,
      priorityConditions: priorityCount,
      causalOrAggravationConditions: causalOrAggravationConditionCount,
      actionableDigestConditions: actionableDigestConditionCount,
      anchorTargets: anchorTargetCount,
      edges: totalEdges,
      associationOnlyEdges,
      directCausationEdges,
      aggravationEdges,
      references: totalRefs,
      verifiedReferences: verifiedRefs,
      unverifiedReferences: totalRefs - verifiedRefs,
      digestedReferences: digestedRefs,
      digestExemptedReferences: exemptedRefs,
      actionableDigestReferences: actionableDigestRefs,
      openTodos: totalTodos,
      governanceNotes: totalGovNotes,
      exactLabelCandidates: exactLabelCount,
      noExactLabelCandidates: noExactLabelCount,
      snomedCandidates: snomedCandidateCount,
      waves: waves.length,
      wave1Conditions: waves[0].conditionCount,
      wave2Conditions: waves[1]?.conditionCount ?? 0,
    },
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
  };

  files.set("manifest.json", canonicalJson(manifestDoc));
  return { files, cohortBatchesDoc, packetsDoc, ledgerDoc, manifestDoc };
}

export function checkStep8ArtifactsOnDisk(outDir, built) {
  const errors = [];
  if (!existsSync(outDir)) {
    return [`Output directory missing: ${outDir}`];
  }
  const diskFiles = readdirSync(outDir)
    .filter((f) => statSync(join(outDir, f)).isFile())
    .sort();
  const expectedFiles = [...STEP8_OUTPUT_FILES].sort();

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

export function writeStep8Artifacts(outDir, built) {
  mkdirSync(outDir, { recursive: true });
  for (const rel of STEP8_OUTPUT_FILES) {
    writeFileSync(join(outDir, rel), built.files.get(rel), "utf8");
  }
}

function parseArgs(argv) {
  let check = false;
  let outDir = join(REPO_ROOT, STEP8_OUTPUT_DIR_REL);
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
  const built = buildStep8PublishedReverification();
  if (check) {
    const errors = checkStep8ArtifactsOnDisk(outDir, built);
    if (errors.length > 0) {
      for (const err of errors) console.error(`[step8-reverification --check] ${err}`);
      process.exit(1);
    }
    console.log(
      JSON.stringify({
        status: "STEP8_REVERIFICATION_EXACT_BYTE_PARITY",
        conditions: built.manifestDoc.counts.totalPublishedConditions,
        edges: built.manifestDoc.counts.edges,
        references: built.manifestDoc.counts.references,
        actionableDigestReferences: built.manifestDoc.counts.actionableDigestReferences,
        waves: built.manifestDoc.counts.waves,
        automatedMedicalApprovals: built.manifestDoc.automatedMedicalApprovals,
        runtimeEligible: built.manifestDoc.runtimeEligible,
        outDir: relative(REPO_ROOT, outDir) || outDir,
      }),
    );
  } else {
    writeStep8Artifacts(outDir, built);
    console.log(
      JSON.stringify({
        status: "STEP8_REVERIFICATION_ARTIFACTS_WRITTEN",
        conditions: built.manifestDoc.counts.totalPublishedConditions,
        edges: built.manifestDoc.counts.edges,
        references: built.manifestDoc.counts.references,
        actionableDigestReferences: built.manifestDoc.counts.actionableDigestReferences,
        waves: built.manifestDoc.counts.waves,
        filesWritten: STEP8_OUTPUT_FILES.length,
        automatedMedicalApprovals: built.manifestDoc.automatedMedicalApprovals,
        runtimeEligible: built.manifestDoc.runtimeEligible,
        outDir: relative(REPO_ROOT, outDir) || outDir,
      }),
    );
  }
}
