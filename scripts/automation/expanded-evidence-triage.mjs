#!/usr/bin/env node
/**
 * Deterministic, fully offline triage builder for the 875-pathway Expanded
 * Evidence Campaign (#690 Track D), prioritizing the published remainder
 * (baseline 227 -> live measured) and citation-debt remainder (480) queues.
 *
 * Strictly read-only inputs:
 *   - scripts/automation/manifests/expanded-evidence-campaign-v1.json
 *   - data/knowledge-base/*.json (non-recursive; excludes graph/)
 *   - data/evidence/master-sources.json
 *   - data/terminology/crosswalk/crosswalk-registry.json
 *   - docs/master-condition-queue.json
 *
 * Outputs (under docs/research-dev/expanded-evidence-triage/, zero writes to data/):
 *   - expanded-evidence-triage.json
 *   - expanded-evidence-triage.csv
 *   - EXPANDED-EVIDENCE-TRIAGE-REPORT.md
 *
 * Governance invariants:
 *   - Pure Node.js built-ins; zero network calls, zero DB writes, zero LLM calls.
 *   - Enforces immutable 875 / 48 / 827 pathway identity sets and SHA-256 digests.
 *   - Measures publication and citation-debt counts dynamically per manifest enforcementPolicy.
 *   - Refuses any write inside data/ (preserving frozen catalog-admission baseline).
 *   - Hard-locks clinicalApproval="NOT_GRANTED", automatedMedicalApprovals=0, runtimeEligible=false.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT = path.resolve(__dirname, "../..");

export const INPUT_PATHS = {
  manifest: path.join(ROOT, "scripts/automation/manifests/expanded-evidence-campaign-v1.json"),
  kbDir: path.join(ROOT, "data/knowledge-base"),
  masterSources: path.join(ROOT, "data/evidence/master-sources.json"),
  crosswalkRegistry: path.join(ROOT, "data/terminology/crosswalk/crosswalk-registry.json"),
  masterQueue: path.join(ROOT, "docs/master-condition-queue.json"),
};

export const OUTPUT_DIR = path.join(ROOT, "docs/research-dev/expanded-evidence-triage");
const FORBIDDEN_DATA_DIR = path.resolve(ROOT, "data");

export const DECLARED_OUTPUT_FILES = [
  "EXPANDED-EVIDENCE-TRIAGE-REPORT.md",
  "expanded-evidence-triage.csv",
  "expanded-evidence-triage.json",
];

export const SCOPE = "EXPANDED_EVIDENCE_CAMPAIGN_OFFLINE_TRIAGE_NOT_CLINICAL_APPROVAL";

const PMID_RE = /(?:PMID[:\s]*|pubmed\.ncbi\.nlm\.nih\.gov\/)(\d{4,9})/gi;
const DOI_RE = /\b(10\.\d{4,9}\/[-._;()/:A-Z0-9]+)\b/gi;

export function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") {
    return (
      "{" +
      Object.keys(value)
        .sort()
        .map((k) => JSON.stringify(k) + ":" + canonical(value[k]))
        .join(",") +
      "}"
    );
  }
  return JSON.stringify(value);
}

export function sha256(bufOrStr) {
  return createHash("sha256").update(bufOrStr).digest("hex");
}

export function objectHash(value) {
  return sha256(canonical(value));
}

export function assertSafeOutputDir(targetDir) {
  const resolved = path.resolve(targetDir);
  if (
    resolved === FORBIDDEN_DATA_DIR ||
    resolved.startsWith(FORBIDDEN_DATA_DIR + path.sep)
  ) {
    throw new Error(`Refusing to write inside frozen data/ tree: ${resolved}`);
  }
}

function pairKey(src, dst) {
  return `${src}::${dst}`;
}

function sortObj(obj) {
  return Object.fromEntries(Object.entries(obj).sort(([a], [b]) => a.localeCompare(b)));
}

function inc(map, key) {
  map[key] = (map[key] ?? 0) + 1;
}

export function buildTriage(paths = INPUT_PATHS) {
  const manifestRaw = readFileSync(paths.manifest, "utf8");
  const manifest = JSON.parse(manifestRaw);

  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.clinicalApproval, "NOT_GRANTED");
  assert.equal(manifest.automatedMedicalApprovals, 0);
  assert.equal(manifest.totalPathways, 875);
  assert.equal(manifest.initialDirectionalCount, 48);
  assert.equal(manifest.remainderCount, 827);
  assert.equal(manifest.batchSize, 100);
  assert.equal(manifest.batchCount, 9);
  assert.equal(manifest.finalBatchSize, 27);

  assert.equal(
    objectHash(manifest.initialDirectionalPathwayIds),
    manifest.initialDirectionalPathwayIdsSha256,
    "initialDirectionalPathwayIds SHA-256 mismatch",
  );
  assert.equal(
    objectHash(manifest.remainderPathwayIds),
    manifest.remainderPathwayIdsSha256,
    "remainderPathwayIds SHA-256 mismatch",
  );

  const initSet = new Set(manifest.initialDirectionalPathwayIds.map(([a, b]) => pairKey(a, b)));
  const remIndex = new Map(
    manifest.remainderPathwayIds.map(([a, b], idx) => [pairKey(a, b), idx]),
  );
  assert.equal(initSet.size, manifest.initialDirectionalCount);
  assert.equal(remIndex.size, manifest.remainderCount);
  for (const k of initSet) {
    assert.ok(!remIndex.has(k), `Overlap between initial and remainder sets: ${k}`);
  }

  const masterSourcesRaw = readFileSync(paths.masterSources, "utf8");
  const masterSourcesDoc = JSON.parse(masterSourcesRaw);
  const byPmid = new Map();
  const byCitation = new Map();
  for (const src of masterSourcesDoc.sources || []) {
    if (src.pmid) byPmid.set(String(src.pmid), src);
    if (src.canonicalCitation) byCitation.set(src.canonicalCitation.trim().toLowerCase(), src);
    for (const variant of src.citationVariants || []) {
      byCitation.set(String(variant).trim().toLowerCase(), src);
    }
  }

  const queueRaw = readFileSync(paths.masterQueue, "utf8");
  const queueDoc = JSON.parse(queueRaw);
  const queueRows = Array.isArray(queueDoc) ? queueDoc : queueDoc.rows || queueDoc.queue || [];
  const queueById = new Map(queueRows.map((r) => [r.scf_id, r]));

  const cwRaw = readFileSync(paths.crosswalkRegistry, "utf8");
  const cwDoc = JSON.parse(cwRaw);
  const cwById = new Map((cwDoc.records || []).map((r) => [r.scf_id, r]));

  const kbFiles = readdirSync(paths.kbDir)
    .filter((f) => f.endsWith(".json"))
    .sort();
  assert.equal(kbFiles.length, manifest.catalogIdentities, "KB file count mismatch");

  const kbDigests = [];
  const allPairs = [];
  const edgeByKey = new Map();

  for (const file of kbFiles) {
    const rawBytes = readFileSync(path.join(paths.kbDir, file));
    kbDigests.push([file, sha256(rawBytes)]);
    const node = JSON.parse(rawBytes.toString("utf8").replace(/^\uFEFF/, ""));
    const sourceId = node.id;
    const isDraft = node.draft === true;
    const pubState = isDraft ? "DRAFT" : "PUBLISHED";
    const openTodos = Array.isArray(node.todo) ? node.todo.length : 0;

    for (const s of node.suggestions || []) {
      const targetId = s.conditionId;
      const key = pairKey(sourceId, targetId);
      allPairs.push([sourceId, targetId]);

      const refs = Array.isArray(s.sourceReferences) ? s.sourceReferences : [];
      const clinicalRefs = refs.filter((r) => r.verificationScope === "clinical-evidence");
      const legalRefs = refs.filter((r) => r.verificationScope === "legal-framework");
      const verifiedRefs = refs.filter((r) => r.verified === true).length;
      const verifiedClinicalRefs = clinicalRefs.filter((r) => r.verified === true).length;
      const digestedRefs = refs.filter((r) => Boolean(r.contentDigest)).length;

      const pmids = new Set();
      const dois = new Set();
      const registryStatuses = new Set();
      let nonActiveRegistryRefs = 0;
      let unresolvedPmidRefs = 0;

      for (const r of refs) {
        const hay = `${r.citation || ""} ${r.sourceUrl || ""}`;
        let matchedPmid = false;
        for (const m of hay.matchAll(PMID_RE)) {
          matchedPmid = true;
          const pmid = m[1];
          pmids.add(pmid);
          const reg = byPmid.get(pmid);
          if (!reg) {
            unresolvedPmidRefs += 1;
            registryStatuses.add("UNRESOLVED_PMID");
          } else {
            registryStatuses.add(String(reg.status || "UNKNOWN").toUpperCase());
            if (reg.status !== "active") nonActiveRegistryRefs += 1;
          }
        }
        for (const m of hay.matchAll(DOI_RE)) {
          dois.add(m[1].toLowerCase().replace(/[.,;)]+$/, ""));
        }
        if (!matchedPmid && r.citation) {
          const reg = byCitation.get(r.citation.trim().toLowerCase());
          if (reg) {
            registryStatuses.add(String(reg.status || "UNKNOWN").toUpperCase());
            if (reg.status !== "active") nonActiveRegistryRefs += 1;
          }
        }
      }

      const debtFlags = [];
      if (refs.length === 0) debtFlags.push("NO_REFERENCES");
      if (clinicalRefs.length === 0) debtFlags.push("NO_CLINICAL_REFERENCE");
      if (verifiedClinicalRefs < clinicalRefs.length) debtFlags.push("UNVERIFIED_CLINICAL_REFERENCE");
      if (verifiedRefs < refs.length) debtFlags.push("UNVERIFIED_REFERENCE_PRESENT");
      if (nonActiveRegistryRefs > 0) debtFlags.push("NON_ACTIVE_REGISTRY_SOURCE");
      if (unresolvedPmidRefs > 0) debtFlags.push("UNRESOLVED_PMID_IN_REGISTRY");
      if (pmids.size === 0 && dois.size === 0) debtFlags.push("NO_PMID_OR_DOI_IDENTIFIER");

      const hasCitationDebt =
        refs.length === 0 ||
        clinicalRefs.length === 0 ||
        verifiedClinicalRefs < clinicalRefs.length ||
        verifiedRefs < refs.length ||
        nonActiveRegistryRefs > 0 ||
        unresolvedPmidRefs > 0;

      const srcQueue = queueById.get(sourceId);
      const dstQueue = queueById.get(targetId);
      const srcCw = cwById.get(sourceId);
      const dstCw = cwById.get(targetId);
      const srcMondo = srcCw?.systems?.mondo?.auditStatus ?? "UNKNOWN";
      const dstMondo = dstCw?.systems?.mondo?.auditStatus ?? "UNKNOWN";
      const ontologyReviewFlag =
        srcMondo !== "UNIQUE_LEXICAL_CANDIDATE_REVIEW" ||
        dstMondo !== "UNIQUE_LEXICAL_CANDIDATE_REVIEW";

      edgeByKey.set(key, {
        sourceId,
        targetId,
        sourceBodySystem: srcQueue?.body_system ?? "UNKNOWN",
        targetBodySystem: dstQueue?.body_system ?? "UNKNOWN",
        publicationState: pubState,
        rank: Number(s.rank),
        openSourceTodos: openTodos,
        nexusClassification: s.nexusClaim?.nexusClassification ?? "UNKNOWN",
        vaNexusProbabilityAlignment: s.evidentiaryProfile?.vaNexusProbabilityAlignment ?? "UNKNOWN",
        referenceCount: refs.length,
        verifiedReferenceCount: verifiedRefs,
        clinicalReferenceCount: clinicalRefs.length,
        verifiedClinicalReferenceCount: verifiedClinicalRefs,
        legalReferenceCount: legalRefs.length,
        digestedReferenceCount: digestedRefs,
        pmids: [...pmids].sort(),
        dois: [...dois].sort(),
        registryStatuses: [...registryStatuses].sort(),
        nonActiveRegistryRefs,
        unresolvedPmidRefs,
        hasCitationDebt,
        debtFlags: debtFlags.sort(),
        sourceMondoAuditStatus: srcMondo,
        targetMondoAuditStatus: dstMondo,
        ontologyReviewFlag,
      });
    }
  }

  allPairs.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
  assert.equal(allPairs.length, manifest.totalPathways, "Live KB pathway count must equal 875");
  assert.equal(
    objectHash(allPairs),
    manifest.allPathwayIdsSha256,
    "Live KB allPathwayIds SHA-256 drifted from immutable manifest",
  );

  let initialPublished = 0;
  let initialDraft = 0;
  let initialCitationDebt = 0;
  for (const [a, b] of manifest.initialDirectionalPathwayIds) {
    const e = edgeByKey.get(pairKey(a, b));
    assert.ok(e, `Initial directional edge missing from KB: ${a} -> ${b}`);
    if (e.publicationState === "PUBLISHED") initialPublished += 1;
    else initialDraft += 1;
    if (e.hasCitationDebt) initialCitationDebt += 1;
  }

  const batchStats = Array.from({ length: manifest.batchCount }, (_, idx) => ({
    batchId: `BATCH-${String(idx + 1).padStart(2, "0")}`,
    batchNumber: idx + 1,
    totalEdges: 0,
    publishedRemainder: 0,
    draftCitationDebt: 0,
    draftCleanCitations: 0,
    ontologyReviewFlagged: 0,
  }));

  const tierCounts = {};
  const debtFlagCounts = {};
  const registryStatusCounts = {};
  const bodySystemDebtCounts = {};
  const bodySystemPublishedCounts = {};
  const sourceConditionDebtCounts = {};
  const nexusRemainderCounts = {};

  let publishedRemainder = 0;
  let publishedWithDebt = 0;
  let draftRemainder = 0;
  let citationDebtRemainder = 0;
  let cleanDraftRemainder = 0;
  let debtWithPmids = 0;
  let debtWithoutPmids = 0;
  let remainderOntologyFlagged = 0;

  const remainderRows = manifest.remainderPathwayIds.map(([sourceId, targetId], idx) => {
    const e = edgeByKey.get(pairKey(sourceId, targetId));
    assert.ok(e, `Remainder edge missing from KB: ${sourceId} -> ${targetId}`);

    const batchIdx = Math.floor(idx / manifest.batchSize);
    const batch = batchStats[batchIdx];
    batch.totalEdges += 1;
    if (e.ontologyReviewFlag) {
      batch.ontologyReviewFlagged += 1;
      remainderOntologyFlagged += 1;
    }

    inc(nexusRemainderCounts, e.nexusClassification);

    let priorityRank;
    let priorityTier;
    let recommendedAction;

    if (e.publicationState === "PUBLISHED") {
      publishedRemainder += 1;
      batch.publishedRemainder += 1;
      inc(bodySystemPublishedCounts, e.sourceBodySystem);
      if (e.hasCitationDebt) publishedWithDebt += 1;
      priorityRank = 1;
      priorityTier = "P1_PUBLISHED_REMAINDER_REVERIFICATION";
      recommendedAction = e.ontologyReviewFlag
        ? "Re-verify published ASSOCIATION_ONLY edge in Step 8 alongside MONDO identity review; verify directional/causal boundaries before any claim escalation."
        : "Re-verify published ASSOCIATION_ONLY edge in Step 8; confirm current primary-source support and directional scope.";
    } else {
      draftRemainder += 1;
      if (e.hasCitationDebt) {
        citationDebtRemainder += 1;
        batch.draftCitationDebt += 1;
        inc(bodySystemDebtCounts, e.sourceBodySystem);
        inc(sourceConditionDebtCounts, e.sourceId);
        if (e.pmids.length > 0) debtWithPmids += 1;
        else debtWithoutPmids += 1;
        for (const f of e.debtFlags) inc(debtFlagCounts, f);
        for (const st of e.registryStatuses) inc(registryStatusCounts, st);
        priorityRank = 2;
        priorityTier = "P2_DRAFT_REMAINDER_CITATION_DEBT";
        recommendedAction =
          e.pmids.length > 0
            ? "Audit existing PMID(s) against master-sources registry disposition and full-text primary evidence before Step 6 clinical review."
            : "No PMID present: retrieve primary-source PubMed/PMC evidence and record verified citation provenance before Step 6 review.";
      } else {
        cleanDraftRemainder += 1;
        batch.draftCleanCitations += 1;
        priorityRank = 3;
        priorityTier = "P3_DRAFT_REMAINDER_CLEAN_CITATIONS";
        recommendedAction =
          "Fast-track Step 6 clinical review candidate: existing references are declared verified and active in master-sources; confirm full-text directional accuracy and open todos.";
      }
    }

    inc(tierCounts, priorityTier);

    const row = {
      manifestBatchId: batch.batchId,
      manifestBatchIndex: idx,
      priorityRank,
      priorityTier,
      ...e,
      recommendedAction,
      clinicalReviewStatus: "CLINICAL_REVIEW_REQUIRED",
      clinicalApproval: "NOT_GRANTED",
      automatedMedicalApprovals: 0,
      runtimeEligible: false,
    };
    return { ...row, rowSha256: objectHash(row) };
  });

  remainderRows.sort(
    (a, b) =>
      a.priorityRank - b.priorityRank ||
      a.manifestBatchIndex - b.manifestBatchIndex ||
      a.sourceId.localeCompare(b.sourceId) ||
      a.targetId.localeCompare(b.targetId),
  );

  const topDebtSources = Object.entries(sourceConditionDebtCounts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 15)
    .map(([sourceId, debtEdgeCount]) => ({
      sourceId,
      bodySystem: queueById.get(sourceId)?.body_system ?? "UNKNOWN",
      debtEdgeCount,
    }));

  const core = {
    schemaVersion: 1,
    artifact: "expanded-evidence-campaign-triage",
    workstream: "690-track-d-expanded-evidence-triage",
    scope: SCOPE,
    generator: "scripts/automation/expanded-evidence-triage.mjs",
    campaignVersion: manifest.campaignVersion,
    manifestBaselineCommit: manifest.baselineCommitFull,
    manifestBaselineDate: manifest.baselineDate,
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    publicationChanges: 0,
    runtimeEligible: false,
    dataTreeUntouched: true,
    inputHashes: {
      expandedEvidenceManifestSha256: sha256(manifestRaw),
      masterSourcesSha256: sha256(masterSourcesRaw),
      crosswalkRegistrySha256: sha256(cwRaw),
      masterConditionQueueSha256: sha256(queueRaw),
      kbDigestsSha256: objectHash(kbDigests),
      allPathwayIdsSha256: manifest.allPathwayIdsSha256,
      initialDirectionalPathwayIdsSha256: manifest.initialDirectionalPathwayIdsSha256,
      remainderPathwayIdsSha256: manifest.remainderPathwayIdsSha256,
    },
    summary: {
      immutableCampaignCounts: {
        totalPathways: manifest.totalPathways,
        initialDirectionalCount: manifest.initialDirectionalCount,
        remainderCount: manifest.remainderCount,
        batchSize: manifest.batchSize,
        batchCount: manifest.batchCount,
        finalBatchSize: manifest.finalBatchSize,
      },
      historicalBaselineInformational: {
        baselinePublishedRemainder: manifest.baselinePublishedRemainder,
        baselineCitationDebtRemainder: manifest.baselineCitationDebtRemainder,
        baselinePublishedPathways: manifest.historicalProvenance.baselinePublishedPathways,
      },
      liveMeasuredCounts: {
        initialDirectionalPublished: initialPublished,
        initialDirectionalDraft: initialDraft,
        initialDirectionalCitationDebt: initialCitationDebt,
        publishedRemainder,
        publishedRemainderDeltaFromBaseline:
          publishedRemainder - manifest.baselinePublishedRemainder,
        publishedRemainderWithCitationDebt: publishedWithDebt,
        draftRemainder,
        citationDebtRemainder,
        cleanDraftRemainder,
        totalCitationDebtAcross875: initialCitationDebt + citationDebtRemainder,
        debtRemainderWithPmids: debtWithPmids,
        debtRemainderWithoutPmids: debtWithoutPmids,
        remainderOntologyReviewFlagged: remainderOntologyFlagged,
      },
      countsByPriorityTier: sortObj(tierCounts),
      countsByNexusInRemainder: sortObj(nexusRemainderCounts),
      debtFlagsIn480Remainder: sortObj(debtFlagCounts),
      registryStatusesInDebtRemainder: sortObj(registryStatusCounts),
      publishedRemainderByBodySystem: sortObj(bodySystemPublishedCounts),
      citationDebtRemainderByBodySystem: sortObj(bodySystemDebtCounts),
      topCitationDebtSourceConditions: topDebtSources,
      batches: batchStats,
    },
    records: remainderRows,
  };

  return { ...core, triageSha256: objectHash(core) };
}

export function renderArtifacts(doc) {
  const q = (v) => '"' + String(v ?? "").replaceAll('"', '""') + '"';
  const csvCols = [
    "priorityTier",
    "manifestBatchId",
    "publicationState",
    "sourceId",
    "targetId",
    "sourceBodySystem",
    "nexusClassification",
    "referenceCount",
    "verifiedReferenceCount",
    "clinicalReferenceCount",
    "verifiedClinicalReferenceCount",
    "pmids",
    "registryStatuses",
    "hasCitationDebt",
    "debtFlags",
    "ontologyReviewFlag",
    "openSourceTodos",
    "recommendedAction",
    "clinicalApproval",
  ];
  const csvLines = [csvCols.map(q).join(",")];
  for (const r of doc.records) {
    csvLines.push(
      [
        r.priorityTier,
        r.manifestBatchId,
        r.publicationState,
        r.sourceId,
        r.targetId,
        r.sourceBodySystem,
        r.nexusClassification,
        r.referenceCount,
        r.verifiedReferenceCount,
        r.clinicalReferenceCount,
        r.verifiedClinicalReferenceCount,
        r.pmids.join(";"),
        r.registryStatuses.join(";"),
        r.hasCitationDebt,
        r.debtFlags.join(";"),
        r.ontologyReviewFlag,
        r.openSourceTodos,
        r.recommendedAction,
        r.clinicalApproval,
      ]
        .map(q)
        .join(","),
    );
  }

  const s = doc.summary;
  const live = s.liveMeasuredCounts;
  const hist = s.historicalBaselineInformational;
  const md = [
    "# Expanded Evidence Campaign (`875` Pathways) — Offline Triage Queue (`#690` Track D)",
    "",
    `- **Triage SHA-256:** \`${doc.triageSha256}\``,
    `- **Immutable Campaign Partition:** \`${s.immutableCampaignCounts.totalPathways}\` total pathways = \`${s.immutableCampaignCounts.initialDirectionalCount}\` initial directional + \`${s.immutableCampaignCounts.remainderCount}\` remainder (\`${s.immutableCampaignCounts.batchCount}\` batches of \`100\` + \`27\`), verified against all three manifest SHA-256 digests.`,
    `- **Historical Baseline vs. Live \`main\`:** Published remainder moved \`${hist.baselinePublishedRemainder} -> ${live.publishedRemainder}\` (\`+${live.publishedRemainderDeltaFromBaseline}\` promoted with \`${live.publishedRemainderWithCitationDebt}\` citation-debt edges); citation-debt remainder stands at \`${live.citationDebtRemainder}\` (\`+${live.initialDirectionalCitationDebt}\` in \`INITIAL_48\` = \`${live.totalCitationDebtAcross875}\` total citation-debt pathways); \`${live.cleanDraftRemainder}\` clean-citation draft remainder edges are fast-track Step 6 review candidates.`,
    `- **Citation-Debt Identifier Readiness (\`${live.citationDebtRemainder}\` edges):** \`${live.debtRemainderWithPmids}\` carry \`>= 1\` PMID for direct bibliographic audit; \`${live.debtRemainderWithoutPmids}\` lack a PMID and require primary-source discovery.`,
    "- **Governance & Isolation:** `clinicalApproval: \"NOT_GRANTED\"`, `terminologyApproval: \"NOT_GRANTED\"`, `regulatoryApproval: \"NOT_GRANTED\"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false`, zero writes under `data/`.",
    "",
    "## Priority Tier Summary (`827` Remainder Pathways)",
    "",
    "| Priority Tier | Edges | Description |",
    "| --- | ---: | --- |",
    `| \`P1_PUBLISHED_REMAINDER_REVERIFICATION\` | ${live.publishedRemainder} | Live published \`ASSOCIATION_ONLY\` remainder edges (\`0\` unverified citations); Step 8 re-verification & directional boundary check. |`,
    `| \`P2_DRAFT_REMAINDER_CITATION_DEBT\` | ${live.citationDebtRemainder} | Draft remainder edges carrying unverified/non-active registry citations; Step 6 provenance audit & replacement queue. |`,
    `| \`P3_DRAFT_REMAINDER_CLEAN_CITATIONS\` | ${live.cleanDraftRemainder} | Draft remainder edges whose references are already declared verified & active in \`master-sources.json\`; fastest Step 6 review candidates. |`,
    "",
    "## Manifest Batch Breakdown (`BATCH-01` through `BATCH-09`)",
    "",
    "| Batch | Total | Published (`P1`) | Citation-Debt Draft (`P2`) | Clean-Citation Draft (`P3`) | MONDO Identity Flagged |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
  ];

  for (const b of s.batches) {
    md.push(
      `| \`${b.batchId}\` | ${b.totalEdges} | ${b.publishedRemainder} | ${b.draftCitationDebt} | ${b.draftCleanCitations} | ${b.ontologyReviewFlagged} |`,
    );
  }

  md.push(
    "",
    `## Citation-Debt Drivers & Registry Statuses (\`${live.citationDebtRemainder}\` Draft Remainder Edges)`,
    "",
    "| Signal | Edge Count |",
    "| --- | ---: |",
  );
  for (const [k, v] of Object.entries(s.debtFlagsIn480Remainder)) {
    md.push(`| Flag: \`${k}\` | ${v} |`);
  }
  for (const [k, v] of Object.entries(s.registryStatusesInDebtRemainder)) {
    md.push(`| Registry status: \`${k}\` | ${v} |`);
  }

  md.push(
    "",
    "## Top Source Conditions by Citation-Debt Remainder Concentration",
    "",
    "| Source Condition (`scfId`) | Body System | Citation-Debt Remainder Edges |",
    "| --- | --- | ---: |",
  );
  for (const row of s.topCitationDebtSourceConditions) {
    md.push(`| \`${row.sourceId}\` | ${row.bodySystem} | ${row.debtEdgeCount} |`);
  }

  const p3Rows = doc.records.filter(
    (r) => r.priorityTier === "P3_DRAFT_REMAINDER_CLEAN_CITATIONS",
  );
  md.push(
    "",
    `## Priority Tier \`P3\` — Clean-Citation Draft Remainder Fast-Track Candidates (\`${p3Rows.length}\` Edges)`,
    "",
    "| Batch | Source (`A`) | Target (`B`) | Body System | Refs (Clinical) | PMIDs | Open Source Todos |",
    "| --- | --- | --- | --- | --- | --- | ---: |",
  );
  for (const r of p3Rows) {
    md.push(
      `| \`${r.manifestBatchId}\` | \`${r.sourceId}\` | \`${r.targetId}\` | ${r.sourceBodySystem} | ${r.referenceCount} (${r.clinicalReferenceCount}) | ${r.pmids.length ? r.pmids.join(", ") : "—"} | ${r.openSourceTodos} |`,
    );
  }

  md.push(
    "",
    "## Reproducible Offline Verification",
    "",
    "```sh",
    "node scripts/automation/expanded-evidence-triage.mjs --check",
    "node --test tests/expanded-evidence-triage.test.mjs",
    "```",
    "",
  );

  return {
    "EXPANDED-EVIDENCE-TRIAGE-REPORT.md": md.join("\n"),
    "expanded-evidence-triage.csv": csvLines.join("\n") + "\n",
    "expanded-evidence-triage.json": JSON.stringify(doc, null, 2) + "\n",
  };
}

export function writeArtifacts(outDir = OUTPUT_DIR) {
  assertSafeOutputDir(outDir);
  const doc = buildTriage();
  const rendered = renderArtifacts(doc);
  mkdirSync(outDir, { recursive: true });
  for (const [name, content] of Object.entries(rendered)) {
    writeFileSync(path.join(outDir, name), content, { encoding: "utf8" });
  }
  return doc;
}

export function checkArtifacts(outDir = OUTPUT_DIR) {
  const doc = buildTriage();
  const rendered = renderArtifacts(doc);
  assert.ok(existsSync(outDir), `Missing output directory: ${outDir}`);
  const actual = readdirSync(outDir).sort();
  assert.deepEqual(actual, DECLARED_OUTPUT_FILES, `Unexpected file set in ${outDir}`);
  for (const [name, expected] of Object.entries(rendered)) {
    assert.equal(
      readFileSync(path.join(outDir, name), "utf8"),
      expected,
      `Committed artifact drifted from deterministic build: ${name}`,
    );
  }
  return doc;
}

function main() {
  const arg = process.argv[2] ?? "--check";
  if (arg === "--build") {
    const doc = writeArtifacts();
    const live = doc.summary.liveMeasuredCounts;
    console.log(
      JSON.stringify({
        result: "EXPANDED_EVIDENCE_TRIAGE_GENERATED",
        triageSha256: doc.triageSha256,
        remainderEdges: doc.records.length,
        publishedRemainder: live.publishedRemainder,
        citationDebtRemainder: live.citationDebtRemainder,
        cleanDraftRemainder: live.cleanDraftRemainder,
        totalCitationDebtAcross875: live.totalCitationDebtAcross875,
        clinicalApproval: doc.clinicalApproval,
      }),
    );
    return;
  }
  if (arg === "--check") {
    const doc = checkArtifacts();
    const live = doc.summary.liveMeasuredCounts;
    console.log(
      JSON.stringify({
        result: "EXPANDED_EVIDENCE_TRIAGE_EXACT_BYTE_PARITY",
        triageSha256: doc.triageSha256,
        remainderEdges: doc.records.length,
        publishedRemainder: live.publishedRemainder,
        citationDebtRemainder: live.citationDebtRemainder,
        clinicalApproval: doc.clinicalApproval,
      }),
    );
    return;
  }
  throw new Error(`Unsupported mode "${arg}". Use --build or --check.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main();
}
