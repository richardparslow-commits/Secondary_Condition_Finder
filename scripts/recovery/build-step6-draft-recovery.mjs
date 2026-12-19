#!/usr/bin/env node
/**
 * Phase 1 Step 6 — deterministic, offline Draft Cohort Recovery builder.
 *
 *   node scripts/recovery/build-step6-draft-recovery.mjs
 *   node scripts/recovery/build-step6-draft-recovery.mjs --check
 *   node scripts/recovery/build-step6-draft-recovery.mjs --out <dir>
 *
 * Joins:
 *   - docs/master-condition-queue.json (324 draft rows)
 *   - data/knowledge-base/<id>.json (non-recursive 819 baseline, draft: true only)
 *   - data/regulatory/reconciliation/step4b-review-preparation-v1.json (scfToRegulatory)
 *   - data/citation-digest-exemptions.json (active URL exemption rules)
 *   - data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json (batch bounds)
 *
 * Zero writes to data/knowledge-base/ or data/conditions/.
 * Hard-locks clinicalApproval: "NOT_GRANTED", terminologyApproval: "NOT_GRANTED",
 * regulatoryApproval: "NOT_GRANTED", automatedMedicalApprovals: 0, runtimeEligible: false.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import digestExemptions from "../lib/citation-digest-exemptions.js";

const { classifyDigestPosition, compileEntries, validateEntries } = digestExemptions;

const __dirname = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(__dirname, "..", "..");

export const STEP6_FORMAT_VERSION = 1;
export const STEP6_GENERATOR = "scripts/recovery/build-step6-draft-recovery.mjs";
export const STEP6_PLAN_STEP = "Phase 1 Step 6";
export const STEP6_OUTPUT_DIR_REL = "data/recovery/step6-draft-cohort";
export const STEP6_EXEMPTION_AS_OF_DATE = "2026-12-18";

export const STEP6_OUTPUT_FILES = Object.freeze([
  "cohort-batches.json",
  "draft-recovery-packets.json",
  "recovery-ledger.json",
  "REVIEW-INDEX.md",
  "manifest.json",
]);

export const STEP6_EXPECTED = Object.freeze({
  draftCount: 324,
  edgeCount: 517,
  totalRefs: 1324,
  verifiedRefs: 18,
  unverifiedRefs: 1306,
  openTodos: 927,
  waveCount: 21,
  wave1Count: 19,
  minBatchSize: 10,
  maxBatchSize: 20,
  automatedMedicalApprovals: 0,
  completedReviews: 0,
  enrolledReviewers: 0,
  runtimeEligibleCount: 0,
  exemptedRefs: 1324,
});

function sha256Hex(content) {
  return createHash("sha256").update(content).digest("hex");
}

function canonicalJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function readJson(relPath) {
  const full = join(REPO_ROOT, relPath);
  const raw = readFileSync(full, "utf8");
  return { raw, sha256: sha256Hex(raw), data: JSON.parse(raw) };
}

function partitionBatches(draftRows, ledgerData) {
  const minBatch = ledgerData?.downstreamBatchSizing?.recommendedInitialDraftBatchRange?.[0] ?? 10;
  const maxBatch = ledgerData?.downstreamBatchSizing?.recommendedInitialDraftBatchRange?.[1] ?? 20;

  const isWave1 = (r) =>
    r.evidence_status !== "NO_REFERENCES_VERIFIED" || r.graph_anchor_role !== "NOT_ANCHORED";

  const wave1Rows = draftRows.filter(isWave1).sort((a, b) => a.scf_id.localeCompare(b.scf_id));
  const remaining = draftRows.filter((r) => !isWave1(r));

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
    "Priority readiness & CRG anchors (Tier 1, Tier 2, anchored Tier 3)",
    "priority_readiness_and_anchors",
    [...new Set(wave1Rows.map((r) => r.body_system))],
    wave1Rows,
  );

  const tailRows = [];
  const systemNames = [...bySystem.keys()].sort();
  for (const sys of systemNames) {
    const rows = bySystem.get(sys).sort((a, b) => a.scf_id.localeCompare(b.scf_id));
    if (rows.length < minBatch) {
      tailRows.push(...rows);
      continue;
    }
    const slices = Math.ceil(rows.length / maxBatch);
    const baseSize = Math.floor(rows.length / slices);
    const remainder = rows.length % slices;
    let offset = 0;
    for (let i = 0; i < slices; i += 1) {
      const size = baseSize + (i < remainder ? 1 : 0);
      const chunk = rows.slice(offset, offset + size);
      offset += size;
      pushWave(
        `${sys} (part ${i + 1} of ${slices})`,
        "body_system_batch",
        [sys],
        chunk,
      );
    }
  }

  if (tailRows.length > 0) {
    tailRows.sort((a, b) => a.scf_id.localeCompare(b.scf_id));
    const tailSystems = [...new Set(tailRows.map((r) => r.body_system))];
    pushWave(
      "Small body-system tail cohort",
      "multi_system_tail",
      tailSystems,
      tailRows,
    );
  }

  for (const w of waves) {
    if (w.conditionCount < minBatch || w.conditionCount > maxBatch) {
      throw new Error(
        `Wave ${w.waveId} size ${w.conditionCount} outside [${minBatch}, ${maxBatch}]`,
      );
    }
  }

  return { waves, minBatch, maxBatch };
}

export function buildStep6DraftRecovery(options = {}) {
  const asOfDate = options.asOfDate ?? STEP6_EXEMPTION_AS_OF_DATE;
  const queueInput = readJson("docs/master-condition-queue.json");
  const step4bInput = readJson("data/regulatory/reconciliation/step4b-review-preparation-v1.json");
  const exemptionsInput = options.exemptionsPath
    ? (() => {
        const raw = readFileSync(options.exemptionsPath, "utf8");
        return { raw, sha256: sha256Hex(raw), data: JSON.parse(raw) };
      })()
    : readJson("data/citation-digest-exemptions.json");
  const ledgerInput = readJson("data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json");

  const queueRows = Array.isArray(queueInput.data.rows) ? queueInput.data.rows : [];
  const draftRows = queueRows
    .filter((r) => r.relationship_cohort === "draft")
    .sort((a, b) => a.scf_id.localeCompare(b.scf_id));

  if (draftRows.length !== STEP6_EXPECTED.draftCount) {
    throw new Error(`Expected ${STEP6_EXPECTED.draftCount} draft rows, got ${draftRows.length}`);
  }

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

  const { waves, minBatch, maxBatch } = partitionBatches(draftRows, ledgerInput.data);
  const waveById = new Map();
  for (const w of waves) {
    for (const id of w.scfIds) waveById.set(id, w.waveId);
  }

  const kbDigests = {};
  const packets = [];
  let totalEdges = 0;
  let totalRefs = 0;
  let verifiedRefs = 0;
  let exemptedRefs = 0;
  let totalTodos = 0;

  for (const row of draftRows) {
    const id = row.scf_id;
    const kbRel = join("data", "knowledge-base", `${id}.json`);
    const kbRaw = readFileSync(join(REPO_ROOT, kbRel), "utf8");
    const kbSha = sha256Hex(kbRaw);
    kbDigests[id] = kbSha;
    const kb = JSON.parse(kbRaw);

    if (kb.draft !== true) {
      throw new Error(`Expected draft: true in ${kbRel}`);
    }

    const todos = Array.isArray(kb.todo) ? kb.todo : [];
    const suggestions = Array.isArray(kb.suggestions) ? kb.suggestions : [];
    totalTodos += todos.length;
    totalEdges += suggestions.length;

    let fileTotalRefs = 0;
    let fileVerifiedRefs = 0;
    let fileExemptedRefs = 0;
    const matchedExemptionIds = new Set();

    const suggestionSummaries = suggestions.map((s) => {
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
        if (matched.length > 0) {
          fileExemptedRefs += 1;
          exemptedRefs += 1;
          for (const m of matched) matchedExemptionIds.add(m);
        }
        return {
          citation: ref.citation ?? "",
          sourceUrl: ref.sourceUrl ?? "",
          verified: ref.verified === true,
          verificationScope: ref.verificationScope ?? null,
          authorityCategory: ref.authorityCategory ?? null,
          digestExemptionIds: matched,
        };
      });

      return {
        conditionId: s.conditionId,
        rank: s.rank,
        nexusClassification: s.nexusClaim?.nexusClassification ?? null,
        causationStatus: s.nexusClaim?.causationStatus ?? null,
        etiologicalConsensus: s.evidentiaryProfile?.etiologicalConsensus ?? null,
        requiresSpecificDbqEvidence: Boolean(s.evidentiaryProfile?.requiresSpecificDbqEvidence),
        referenceCount: refs.length,
        verifiedReferenceCount: refs.filter((ref) => ref.verified === true).length,
        references: refDetails,
      };
    });

    const s4bEntry = s4bMap.get(id) ?? null;

    packets.push({
      scfId: id,
      preferredName: row.preferred_name,
      bodySystem: row.body_system,
      waveId: waveById.get(id),
      evidenceStatus: row.evidence_status,
      holdReason: row.hold_reason,
      holdWayForward: row.hold_way_forward,
      graphAnchorRole: row.graph_anchor_role,
      ontologyAuditStatus: row.ontology_audit_status,
      regulatoryCandidateStatus: s4bEntry ? s4bEntry.candidateStatus : "MISSING",
      existingRatingScheduleCitations: row.existing_rating_schedule_citations ?? [],
      kbFileSha256: kbSha,
      draftFlag: true,
      openTodoCount: todos.length,
      openTodos: todos,
      suggestionCount: suggestions.length,
      referenceSummary: {
        total: fileTotalRefs,
        verified: fileVerifiedRefs,
        unverified: fileTotalRefs - fileVerifiedRefs,
        digestExempted: fileExemptedRefs,
        exemptionRuleIds: [...matchedExemptionIds].sort(),
      },
      suggestions: suggestionSummaries,
      reviewDisposition: null,
      clinicalApproval: "NOT_GRANTED",
      terminologyApproval: "NOT_GRANTED",
      regulatoryApproval: "NOT_GRANTED",
      runtimeEligible: false,
    });
  }

  const cohortBatchesDoc = {
    formatVersion: STEP6_FORMAT_VERSION,
    artifact: "phase1-step6-cohort-batches",
    plan: STEP6_PLAN_STEP,
    generator: STEP6_GENERATOR,
    baselineCommit: queueInput.data.baselineCommit,
    sizingBasis: {
      source: "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json",
      sizingStatus: ledgerInput.data.downstreamBatchSizing.sizingStatus,
      recommendedBatchRange: [minBatch, maxBatch],
    },
    counts: {
      draftConditions: draftRows.length,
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
    waves,
  };

  const packetsDoc = {
    formatVersion: STEP6_FORMAT_VERSION,
    artifact: "phase1-step6-draft-recovery-packets",
    plan: STEP6_PLAN_STEP,
    generator: STEP6_GENERATOR,
    baselineCommit: queueInput.data.baselineCommit,
    counts: {
      conditions: packets.length,
      suggestionEdges: totalEdges,
      totalReferences: totalRefs,
      verifiedReferences: verifiedRefs,
      unverifiedReferences: totalRefs - verifiedRefs,
      digestExemptedReferences: exemptedRefs,
      openTodos: totalTodos,
    },
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    packets,
  };

  const ledgerDoc = {
    formatVersion: STEP6_FORMAT_VERSION,
    artifact: "phase1-step6-recovery-ledger",
    plan: STEP6_PLAN_STEP,
    generator: STEP6_GENERATOR,
    baselineCommit: queueInput.data.baselineCommit,
    completedReviews: 0,
    enrolledReviewers: 0,
    promotedToPublished: 0,
    heldOrRetired: 0,
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    reviewStatus: "QUALIFIED_CLINICAL_REVIEW_REQUIRED",
    entries: [],
  };

  const wave1 = waves[0];
  const wave1Packets = packets.filter((p) => p.waveId === wave1.waveId);
  const indexLines = [
    "# Phase 1 Step 6 — Draft Cohort Recovery Index",
    "",
    `- **Plan:** ${STEP6_PLAN_STEP}`,
    `- **Baseline commit:** \`${queueInput.data.baselineCommit}\``,
    `- **Cohort size:** ${draftRows.length} draft conditions (${totalEdges} suggestion edges, ${totalTodos} open todos)`,
    `- **Citation verification:** ${verifiedRefs}/${totalRefs} verified (${totalRefs - verifiedRefs} unverified; ${exemptedRefs} covered by active digest exemptions)`,
    `- **Waves:** ${waves.length} deterministic batches (range ${minBatch}–${maxBatch}; Wave 1 = ${wave1.conditionCount})`,
    `- **Governance posture:** \`clinicalApproval: "NOT_GRANTED"\`, \`automatedMedicalApprovals: 0\`, \`runtimeEligible: false\``,
    "",
    "## Wave 1 Priority Dossiers",
    "",
    "| scf_id | Body System | Evidence Status | Edges | Refs (V/T) | Todos | Step 4B Status |",
    "|---|---|---|---:|---:|---:|---|",
    ...wave1Packets.map(
      (p) =>
        `| \`${p.scfId}\` | ${p.bodySystem} | ${p.evidenceStatus} | ${p.suggestionCount} | ${p.referenceSummary.verified}/${p.referenceSummary.total} | ${p.openTodoCount} | ${p.regulatoryCandidateStatus} |`,
    ),
    "",
    "## Batch Summary",
    "",
    "| Wave | Scope | Conditions | Body Systems |",
    "|---|---|---:|---|",
    ...waves.map(
      (w) => `| ${w.waveId} | ${w.label} | ${w.conditionCount} | ${w.bodySystems.join(", ")} |`,
    ),
    "",
  ];
  const reviewIndexMd = `${indexLines.join("\n")}\n`;

  const files = new Map([
    ["cohort-batches.json", canonicalJson(cohortBatchesDoc)],
    ["draft-recovery-packets.json", canonicalJson(packetsDoc)],
    ["recovery-ledger.json", canonicalJson(ledgerDoc)],
    ["REVIEW-INDEX.md", reviewIndexMd],
  ]);

  const outputDigests = {};
  for (const name of ["cohort-batches.json", "draft-recovery-packets.json", "recovery-ledger.json", "REVIEW-INDEX.md"]) {
    outputDigests[name] = sha256Hex(files.get(name));
  }

  const manifestDoc = {
    formatVersion: STEP6_FORMAT_VERSION,
    artifact: "phase1-step6-recovery-manifest",
    plan: STEP6_PLAN_STEP,
    generator: STEP6_GENERATOR,
    baselineCommit: queueInput.data.baselineCommit,
    inputs: {
      "docs/master-condition-queue.json": queueInput.sha256,
      "data/regulatory/reconciliation/step4b-review-preparation-v1.json": step4bInput.sha256,
      "data/citation-digest-exemptions.json": exemptionsInput.sha256,
      "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json": ledgerInput.sha256,
      kbFileCount: Object.keys(kbDigests).length,
      kbDigestsSha256: sha256Hex(canonicalJson(kbDigests)),
    },
    outputs: outputDigests,
    counts: {
      draftConditions: draftRows.length,
      suggestionEdges: totalEdges,
      totalReferences: totalRefs,
      verifiedReferences: verifiedRefs,
      unverifiedReferences: totalRefs - verifiedRefs,
      digestExemptedReferences: exemptedRefs,
      openTodos: totalTodos,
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

export function checkStep6ArtifactsOnDisk(outDir, built) {
  const errors = [];
  if (!existsSync(outDir)) {
    return [`Output directory missing: ${outDir}`];
  }
  const diskFiles = readdirSync(outDir)
    .filter((f) => statSync(join(outDir, f)).isFile())
    .sort();
  const expectedFiles = [...STEP6_OUTPUT_FILES].sort();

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

export function writeStep6Artifacts(outDir, built) {
  mkdirSync(outDir, { recursive: true });
  for (const rel of STEP6_OUTPUT_FILES) {
    writeFileSync(join(outDir, rel), built.files.get(rel), "utf8");
  }
}

function parseArgs(argv) {
  let check = false;
  let outDir = join(REPO_ROOT, STEP6_OUTPUT_DIR_REL);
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
  const built = buildStep6DraftRecovery();
  if (check) {
    const errors = checkStep6ArtifactsOnDisk(outDir, built);
    if (errors.length > 0) {
      for (const err of errors) console.error(`[step6-recovery --check] ${err}`);
      process.exit(1);
    }
    console.log(
      JSON.stringify({
        status: "STEP6_RECOVERY_EXACT_BYTE_PARITY",
        conditions: built.manifestDoc.counts.draftConditions,
        waves: built.manifestDoc.counts.waves,
        automatedMedicalApprovals: built.manifestDoc.automatedMedicalApprovals,
        runtimeEligible: built.manifestDoc.runtimeEligible,
        outDir: relative(REPO_ROOT, outDir) || outDir,
      }),
    );
  } else {
    writeStep6Artifacts(outDir, built);
    console.log(
      JSON.stringify({
        status: "STEP6_RECOVERY_ARTIFACTS_WRITTEN",
        conditions: built.manifestDoc.counts.draftConditions,
        waves: built.manifestDoc.counts.waves,
        filesWritten: STEP6_OUTPUT_FILES.length,
        automatedMedicalApprovals: built.manifestDoc.automatedMedicalApprovals,
        runtimeEligible: built.manifestDoc.runtimeEligible,
        outDir: relative(REPO_ROOT, outDir) || outDir,
      }),
    );
  }
}
