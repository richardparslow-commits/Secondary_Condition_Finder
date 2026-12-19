#!/usr/bin/env node
/**
 * Phase 1 Step 7 deterministic, offline No-Suggestion Cohort builder.
 *
 *   node scripts/research/build-step7-no-suggestion-cohort.mjs
 *   node scripts/research/build-step7-no-suggestion-cohort.mjs --check
 *   node scripts/research/build-step7-no-suggestion-cohort.mjs --out <dir>
 *
 * Joins:
 *   - docs/master-condition-queue.json (245 no_suggestion rows)
 *   - data/knowledge-base/<id>.json (245 draft: true, suggestions: [] files)
 *   - data/terminology/crosswalk/crosswalk-registry.json (245 crosswalk records)
 *   - data/regulatory/reconciliation/step4b-review-preparation-v1.json (scfToRegulatory)
 *   - data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json (batch bounds [5, 10])
 *
 * Zero writes to data/knowledge-base/ or data/conditions/.
 * Hard-locks clinicalApproval: "NOT_GRANTED", terminologyApproval: "NOT_GRANTED",
 * regulatoryApproval: "NOT_GRANTED", automatedMedicalApprovals: 0, runtimeEligible: false.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(__dirname, "..", "..");
export const STEP7_FORMAT_VERSION = 1;
export const STEP7_GENERATOR = "scripts/research/build-step7-no-suggestion-cohort.mjs";
export const STEP7_PLAN_STEP = "Phase 1 Step 7";
export const STEP7_OUTPUT_DIR_REL = "data/research/step7-no-suggestion-cohort";
export const STEP7_QUARANTINE_WAVE_ID = "QUARANTINE-HOLD";

export const STEP7_OUTPUT_FILES = Object.freeze([
  "cohort-batches.json",
  "no-suggestion-packets.json",
  "research-ledger.json",
  "REVIEW-INDEX.md",
  "manifest.json",
]);

export const STEP7_EXPECTED = Object.freeze({
  cohortCount: 245,
  researchableCount: 242,
  quarantinedPointerCount: 3,
  anchorTargetCount: 2,
  congenitalQTrapCount: 1,
  waveCount: 30,
  wave1Count: 7,
  minBatchSize: 5,
  maxBatchSize: 10,
  totalSuggestions: 0,
  openTodos: 481,
  governanceNotes: 198,
  exactLabelCandidates: 28,
  noExactLabelCandidates: 214,
  quarantinedRegulatoryStatusCount: 3,
  snomedCandidateCount: 0,
  automatedMedicalApprovals: 0,
  completedReviews: 0,
  enrolledReviewers: 0,
  authoredAndPromoted: 0,
  closedInsufficientEvidence: 0,
  closedScopeDisposition: 0,
  runtimeEligibleCount: 0,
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

function deriveRiskFlags(row, cwRecord) {
  const flags = [];
  if (row.hold_reason === "QUARANTINED_POINTER_IDENTITY" || cwRecord.isQuarantinedPointer) {
    flags.push("QUARANTINED_POINTER_DO_NOT_AUTHOR");
  }
  const icdCodes = (cwRecord.systems?.icd10cm?.candidates ?? []).map((c) => c.code);
  if (/\bacquired\b/i.test(row.preferred_name) && icdCodes.some((c) => /^Q/i.test(c))) {
    flags.push("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL");
  }
  if (row.graph_anchor_role !== "NOT_ANCHORED") {
    flags.push("CRG_GRAPH_ANCHOR_TARGET");
  }
  return flags.sort();
}

function partitionStep7Batches(noSugRows, cwMap, ledgerData) {
  const [minBatch, maxBatch] = ledgerData?.downstreamBatchSizing
    ?.recommendedInitialNewResearchBatchRange ?? [
    STEP7_EXPECTED.minBatchSize,
    STEP7_EXPECTED.maxBatchSize,
  ];

  const quarantinedRows = noSugRows
    .filter((r) => r.hold_reason === "QUARANTINED_POINTER_IDENTITY")
    .sort((a, b) => a.scf_id.localeCompare(b.scf_id));
  const activeRows = noSugRows
    .filter((r) => r.hold_reason !== "QUARANTINED_POINTER_IDENTITY")
    .sort((a, b) => a.scf_id.localeCompare(b.scf_id));

  const activeBySystem = new Map();
  for (const r of activeRows) {
    const list = activeBySystem.get(r.body_system) ?? [];
    list.push(r);
    activeBySystem.set(r.body_system, list);
  }

  const smallSystems = new Set(
    [...activeBySystem.entries()]
      .filter(([, rows]) => rows.length < minBatch)
      .map(([sys]) => sys),
  );

  const isWave1 = (r) => {
    const flags = deriveRiskFlags(r, cwMap.get(r.scf_id));
    return (
      r.graph_anchor_role !== "NOT_ANCHORED" ||
      flags.includes("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL") ||
      smallSystems.has(r.body_system)
    );
  };

  const wave1Rows = activeRows.filter(isWave1).sort((a, b) => a.scf_id.localeCompare(b.scf_id));
  const remaining = activeRows.filter((r) => !isWave1(r));

  const bySystem = new Map();
  for (const r of remaining) {
    const list = bySystem.get(r.body_system) ?? [];
    list.push(r);
    bySystem.set(r.body_system, list);
  }

  const waves = [];
  const pushWave = (label, scopeType, bodySystems, rows) => {
    const waveId = `WAVE-${String(waves.length + 1).padStart(2, "0")}`;
    waves.push({
      waveId,
      label,
      scopeType,
      bodySystems: [...bodySystems].sort(),
      conditionCount: rows.length,
      scfIds: rows.map((r) => r.scf_id),
    });
  };

  pushWave(
    "Priority CRG anchors, congenital Q-code trap & small body-system cohort",
    "priority_anchors_and_small_system_cohort",
    [...new Set(wave1Rows.map((r) => r.body_system))],
    wave1Rows,
  );

  const systemNames = [...bySystem.keys()].sort();
  for (const sys of systemNames) {
    const rows = bySystem.get(sys).sort((a, b) => a.scf_id.localeCompare(b.scf_id));
    const slices = Math.ceil(rows.length / maxBatch);
    const baseSize = Math.floor(rows.length / slices);
    const remainder = rows.length % slices;

    let offset = 0;
    for (let i = 0; i < slices; i += 1) {
      const size = baseSize + (i < remainder ? 1 : 0);
      const chunk = rows.slice(offset, offset + size);
      offset += size;
      pushWave(
        slices === 1 ? `${sys}` : `${sys} (part ${i + 1} of ${slices})`,
        "body_system_batch",
        [sys],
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

  const quarantineHold = {
    waveId: STEP7_QUARANTINE_WAVE_ID,
    label: "Quarantined pointer identities (do not author; scope disposition only)",
    scopeType: "quarantine_pointer_hold",
    authoringAllowed: false,
    allowedActions: ["HOLD_QUARANTINED_POINTER"],
    bodySystems: [...new Set(quarantinedRows.map((r) => r.body_system))].sort(),
    conditionCount: quarantinedRows.length,
    scfIds: quarantinedRows.map((r) => r.scf_id),
  };

  return { waves, quarantineHold, minBatch, maxBatch };
}

export function buildStep7NoSuggestionCohort(options = {}) {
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
  const ledgerInput = readJsonFile(
    options.ledgerPath ??
      join(REPO_ROOT, "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json"),
  );

  const queueRows = Array.isArray(queueInput.data.rows) ? queueInput.data.rows : [];
  const noSugRows = queueRows
    .filter((r) => r.relationship_cohort === "no_suggestion")
    .sort((a, b) => a.scf_id.localeCompare(b.scf_id));

  if (noSugRows.length !== STEP7_EXPECTED.cohortCount) {
    throw new Error(
      `Expected ${STEP7_EXPECTED.cohortCount} no_suggestion rows, got ${noSugRows.length}`,
    );
  }

  const cwRecords = Array.isArray(crosswalkInput.data.records) ? crosswalkInput.data.records : [];
  const cwMap = new Map(cwRecords.map((rec) => [rec.scf_id, rec]));
  const s4bMap = new Map(
    (step4bInput.data.scfToRegulatory ?? []).map((entry) => [entry.scfId, entry]),
  );

  const { waves, quarantineHold, minBatch, maxBatch } = partitionStep7Batches(
    noSugRows,
    cwMap,
    ledgerInput.data,
  );

  const waveById = new Map();
  for (const w of waves) {
    for (const id of w.scfIds) waveById.set(id, w.waveId);
  }
  for (const id of quarantineHold.scfIds) {
    waveById.set(id, STEP7_QUARANTINE_WAVE_ID);
  }

  const kbDigests = {};
  const packets = [];
  let totalSuggestions = 0;
  let totalTodos = 0;
  let totalGovNotes = 0;
  let exactLabelCount = 0;
  let noExactLabelCount = 0;
  let quarantinedRegCount = 0;
  let snomedCandidateCount = 0;
  let congenitalQTrapCount = 0;
  let anchorTargetCount = 0;

  for (const row of noSugRows) {
    const id = row.scf_id;
    const kbRel = join("data", "knowledge-base", `${id}.json`);
    const kbRaw = readFileSync(join(REPO_ROOT, kbRel), "utf8");
    const kbSha = sha256Hex(kbRaw);
    kbDigests[id] = kbSha;
    const kb = JSON.parse(kbRaw);

    if (kb.draft !== true) {
      throw new Error(`Expected draft: true in ${kbRel}`);
    }
    const suggestions = Array.isArray(kb.suggestions) ? kb.suggestions : [];
    if (suggestions.length !== 0) {
      throw new Error(`Expected 0 authored suggestions in ${kbRel}, got ${suggestions.length}`);
    }

    const cwRecord = cwMap.get(id);
    if (!cwRecord) {
      throw new Error(`Missing crosswalk record for Step 7 identity: ${id}`);
    }

    const s4bEntry = s4bMap.get(id);
    if (!s4bEntry) {
      throw new Error(`Missing Step 4B regulatory entry for Step 7 identity: ${id}`);
    }

    const todos = Array.isArray(kb.todo) ? kb.todo : [];
    const govNotes = Array.isArray(kb.governanceNotes) ? kb.governanceNotes : [];
    const isQuarantined = row.hold_reason === "QUARANTINED_POINTER_IDENTITY";
    const riskFlags = deriveRiskFlags(row, cwRecord);

    if (isQuarantined) {
      if (kb.quarantine?.status !== "pointer" || !kb.quarantine?.canonicalId) {
        throw new Error(`Quarantined pointer ${id} is missing KB quarantine pointer metadata.`);
      }
      if (kb.quarantine.canonicalId !== row.quarantine_pointer_for) {
        throw new Error(
          `Quarantined pointer ${id} canonicalId mismatch (${kb.quarantine.canonicalId} vs ${row.quarantine_pointer_for}).`,
        );
      }
    }

    const mondoSys = cwRecord.systems?.mondo ?? {
      auditStatus: "NO_EXACT_ONTOLOGY_MATCH",
      candidateCount: 0,
      candidates: [],
    };
    const icdSys = cwRecord.systems?.icd10cm ?? {
      auditStatus: "NO_EXACT_ICD10CM_MATCH",
      candidateCount: 0,
      candidates: [],
    };
    const snomedSys = cwRecord.systems?.snomedCtUs ?? {
      sourceStatus: "PENDING_LICENSED_SOURCE_INGESTION",
      candidateCount: 0,
      candidates: [],
    };

    const mondoCandidateIds = (mondoSys.candidates ?? []).map((c) => c.conceptId);
    const icd10cmCandidateCodes = (icdSys.candidates ?? []).map((c) => c.code);
    const snomedCandidates = Array.isArray(snomedSys.candidates) ? snomedSys.candidates : [];

    totalSuggestions += suggestions.length;
    totalTodos += todos.length;
    totalGovNotes += govNotes.length;
    snomedCandidateCount += snomedCandidates.length;
    if (s4bEntry.candidateStatus === "EXACT_LABEL_CANDIDATES") exactLabelCount += 1;
    if (s4bEntry.candidateStatus === "NO_EXACT_LABEL_CANDIDATE") noExactLabelCount += 1;
    if (s4bEntry.candidateStatus === "QUARANTINED_POINTER") quarantinedRegCount += 1;
    if (riskFlags.includes("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL")) {
      congenitalQTrapCount += 1;
    }
    if (row.graph_anchor_role === "ANCHOR_TARGET") {
      anchorTargetCount += 1;
    }

    packets.push({
      scfId: id,
      preferredName: row.preferred_name,
      aliases: Array.isArray(row.aliases) ? row.aliases : [],
      bodySystem: row.body_system,
      catalogFile: row.catalog_file,
      waveId: waveById.get(id),
      isQuarantinedPointer: isQuarantined,
      quarantinePointerFor: isQuarantined ? row.quarantine_pointer_for : null,
      authoringAllowed: !isQuarantined,
      allowedActions: isQuarantined
        ? ["HOLD_QUARANTINED_POINTER"]
        : [
            "AUTHOR_SUPPORTED_EDGES",
            "CLOSE_INSUFFICIENT_EVIDENCE",
            "CLOSE_SCOPE_DISPOSITION",
          ],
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
      draftFlag: true,
      suggestionCount: suggestions.length,
      openTodoCount: todos.length,
      openTodos: todos,
      governanceNoteCount: govNotes.length,
      governanceNotes: govNotes,
      quarantine: isQuarantined
        ? {
            status: kb.quarantine.status,
            canonicalId: kb.quarantine.canonicalId,
            recordedOn: kb.quarantine.recordedOn,
            record: kb.quarantine.record,
          }
        : null,
      reviewDisposition: null,
      clinicalApproval: "NOT_GRANTED",
      terminologyApproval: "NOT_GRANTED",
      regulatoryApproval: "NOT_GRANTED",
      runtimeEligible: false,
    });
  }

  const cohortBatchesDoc = {
    formatVersion: STEP7_FORMAT_VERSION,
    artifact: "phase1-step7-no-suggestion-cohort-batches",
    plan: STEP7_PLAN_STEP,
    generator: STEP7_GENERATOR,
    baselineCommit: queueInput.data.baselineCommit,
    sizingBasis: {
      source: "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json",
      sizingStatus: ledgerInput.data.downstreamBatchSizing.sizingStatus,
      recommendedBatchRange: [minBatch, maxBatch],
    },
    counts: {
      totalNoSuggestionConditions: noSugRows.length,
      researchableConditions: noSugRows.length - quarantineHold.conditionCount,
      quarantinedPointers: quarantineHold.conditionCount,
      waves: waves.length,
      wave1Conditions: waves[0].conditionCount,
      minWaveSize: Math.min(...waves.map((w) => w.conditionCount)),
      maxWaveSize: Math.max(...waves.map((w) => w.conditionCount)),
    },
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    quarantineHold,
    waves,
  };

  const packetsDoc = {
    formatVersion: STEP7_FORMAT_VERSION,
    artifact: "phase1-step7-no-suggestion-packets",
    plan: STEP7_PLAN_STEP,
    generator: STEP7_GENERATOR,
    baselineCommit: queueInput.data.baselineCommit,
    counts: {
      conditions: packets.length,
      researchableConditions: packets.length - quarantineHold.conditionCount,
      quarantinedPointers: quarantineHold.conditionCount,
      anchorTargets: anchorTargetCount,
      congenitalQTraps: congenitalQTrapCount,
      authoredSuggestions: totalSuggestions,
      openTodos: totalTodos,
      governanceNotes: totalGovNotes,
      exactLabelCandidates: exactLabelCount,
      noExactLabelCandidates: noExactLabelCount,
      quarantinedRegulatoryStatus: quarantinedRegCount,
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
    formatVersion: STEP7_FORMAT_VERSION,
    artifact: "phase1-step7-research-ledger",
    plan: STEP7_PLAN_STEP,
    generator: STEP7_GENERATOR,
    baselineCommit: queueInput.data.baselineCommit,
    completedReviews: 0,
    enrolledReviewers: 0,
    authoredAndPromoted: 0,
    closedInsufficientEvidence: 0,
    closedScopeDisposition: 0,
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    reviewStatus: "QUALIFIED_CLINICAL_RESEARCH_REQUIRED",
    entries: [],
  };

  const wave1 = waves[0];
  const wave1Packets = packets.filter((p) => p.waveId === wave1.waveId);
  const quarantinedPackets = packets.filter((p) => p.isQuarantinedPointer);

  const indexLines = [
    "# Phase 1 Step 7 No-Suggestion Cohort Research Index",
    "",
    `- **Plan:** ${STEP7_PLAN_STEP}`,
    `- **Baseline commit:** \`${queueInput.data.baselineCommit}\``,
    `- **Cohort size:** ${noSugRows.length} no-suggestion conditions (${packetsDoc.counts.researchableConditions} researchable across ${waves.length} waves + ${quarantineHold.conditionCount} quarantined pointer holds)`,
    `- **Authored suggestions:** ${totalSuggestions} (${totalTodos} open todos, ${totalGovNotes} governance notes)`,
    `- **Step 4B regulatory split:** ${exactLabelCount} exact label candidates, ${noExactLabelCount} no exact label candidate, ${quarantinedRegCount} quarantined pointers`,
    `- **Wave bounds:** ${waves.length} deterministic research batches (range ${minBatch}-${maxBatch}, Wave 1 = ${wave1.conditionCount})`,
    `- **Governance posture:** \`clinicalApproval: "NOT_GRANTED"\`, \`terminologyApproval: "NOT_GRANTED"\`, \`regulatoryApproval: "NOT_GRANTED"\`, \`automatedMedicalApprovals: 0\`, \`runtimeEligible: false\``,
    "",
    "## Quarantined Pointer Holds (Do Not Author)",
    "",
    "| scf_id | Body System | Canonical Target | Step 4B Status | Todos | Governance Notes |",
    "|---|---|---|---|---:|---:|",
    ...quarantinedPackets.map(
      (p) =>
        `| \`${p.scfId}\` | ${p.bodySystem} | \`${p.quarantinePointerFor}\` | \`${p.regulatoryCandidateStatus}\` | ${p.openTodoCount} | ${p.governanceNoteCount} |`,
    ),
    "",
    "## Wave 1 Priority Research Dossiers",
    "",
    "| scf_id | Body System | Anchor Role | Risk Flags | Step 4B Status | Todos |",
    "|---|---|---|---|---|---:|",
    ...wave1Packets.map(
      (p) =>
        `| \`${p.scfId}\` | ${p.bodySystem} | \`${p.graphAnchorRole}\` | ${p.riskFlags.length > 0 ? p.riskFlags.map((f) => `\`${f}\``).join(", ") : "—"} | \`${p.regulatoryCandidateStatus}\` | ${p.openTodoCount} |`,
    ),
    "",
    "## Research Wave Summary",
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
    ["no-suggestion-packets.json", canonicalJson(packetsDoc)],
    ["research-ledger.json", canonicalJson(ledgerDoc)],
    ["REVIEW-INDEX.md", reviewIndexMd],
  ]);

  const outputDigests = {};
  for (const name of [
    "cohort-batches.json",
    "no-suggestion-packets.json",
    "research-ledger.json",
    "REVIEW-INDEX.md",
  ]) {
    outputDigests[name] = sha256Hex(files.get(name));
  }

  const manifestDoc = {
    formatVersion: STEP7_FORMAT_VERSION,
    artifact: "phase1-step7-no-suggestion-manifest",
    plan: STEP7_PLAN_STEP,
    generator: STEP7_GENERATOR,
    baselineCommit: queueInput.data.baselineCommit,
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
      "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json": ledgerInput.sha256,
    },
    kbFileCount: Object.keys(kbDigests).length,
    kbDigestsSha256: sha256Hex(canonicalJson(kbDigests)),
    outputs: outputDigests,
    counts: {
      totalNoSuggestionConditions: noSugRows.length,
      researchableConditions: packetsDoc.counts.researchableConditions,
      quarantinedPointers: quarantineHold.conditionCount,
      anchorTargets: anchorTargetCount,
      congenitalQTraps: congenitalQTrapCount,
      authoredSuggestions: totalSuggestions,
      openTodos: totalTodos,
      governanceNotes: totalGovNotes,
      exactLabelCandidates: exactLabelCount,
      noExactLabelCandidates: noExactLabelCount,
      quarantinedRegulatoryStatus: quarantinedRegCount,
      snomedCandidates: snomedCandidateCount,
      waves: waves.length,
      wave1Conditions: wave1.conditionCount,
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

export function checkStep7ArtifactsOnDisk(outDir, built) {
  const errors = [];
  if (!existsSync(outDir)) {
    return [`Output directory missing: ${outDir}`];
  }
  const diskFiles = readdirSync(outDir)
    .filter((f) => statSync(join(outDir, f)).isFile())
    .sort();
  const expectedFiles = [...STEP7_OUTPUT_FILES].sort();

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

export function writeStep7Artifacts(outDir, built) {
  mkdirSync(outDir, { recursive: true });
  for (const rel of STEP7_OUTPUT_FILES) {
    writeFileSync(join(outDir, rel), built.files.get(rel), "utf8");
  }
}

function parseArgs(argv) {
  let check = false;
  let outDir = join(REPO_ROOT, STEP7_OUTPUT_DIR_REL);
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
  const built = buildStep7NoSuggestionCohort();
  if (check) {
    const errors = checkStep7ArtifactsOnDisk(outDir, built);
    if (errors.length > 0) {
      for (const err of errors) console.error(`[step7-research --check] ${err}`);
      process.exit(1);
    }
    console.log(
      JSON.stringify({
        status: "STEP7_RESEARCH_EXACT_BYTE_PARITY",
        conditions: built.manifestDoc.counts.totalNoSuggestionConditions,
        researchable: built.manifestDoc.counts.researchableConditions,
        quarantinedPointers: built.manifestDoc.counts.quarantinedPointers,
        waves: built.manifestDoc.counts.waves,
        automatedMedicalApprovals: built.manifestDoc.automatedMedicalApprovals,
        runtimeEligible: built.manifestDoc.runtimeEligible,
        outDir: relative(REPO_ROOT, outDir) || outDir,
      }),
    );
  } else {
    writeStep7Artifacts(outDir, built);
    console.log(
      JSON.stringify({
        status: "STEP7_RESEARCH_ARTIFACTS_WRITTEN",
        conditions: built.manifestDoc.counts.totalNoSuggestionConditions,
        researchable: built.manifestDoc.counts.researchableConditions,
        quarantinedPointers: built.manifestDoc.counts.quarantinedPointers,
        waves: built.manifestDoc.counts.waves,
        filesWritten: STEP7_OUTPUT_FILES.length,
        automatedMedicalApprovals: built.manifestDoc.automatedMedicalApprovals,
        runtimeEligible: built.manifestDoc.runtimeEligible,
        outDir: relative(REPO_ROOT, outDir) || outDir,
      }),
    );
  }
}
