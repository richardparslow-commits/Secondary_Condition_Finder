#!/usr/bin/env node
/**
 * Deterministic, fully offline PMID dependency audit for the 480 P2
 * Expanded Evidence Campaign citation-debt edges.
 *
 * Inputs are strictly read-only. All generated artifacts live under
 * docs/research-dev/expanded-evidence-pmid-audit/; writes inside data/ are
 * explicitly rejected.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT = path.resolve(__dirname, "../..");

export const INPUT_PATHS = {
  expandedEvidenceTriage: path.join(
    ROOT,
    "docs/research-dev/expanded-evidence-triage/expanded-evidence-triage.json",
  ),
  masterSources: path.join(ROOT, "data/evidence/master-sources.json"),
  citationDecay518Dispositions: path.join(
    ROOT,
    "docs/citation-decay-518-dispositions-2026-12-19.json",
  ),
  citationDecay518ReviewInputs: path.join(
    ROOT,
    "docs/citation-decay-518-review-inputs.json",
  ),
  citationDecay518Evidence: path.join(
    ROOT,
    "docs/citation-decay-518-evidence-2026-11-09.json",
  ),
};

const INPUT_RELATIVE_PATHS = {
  expandedEvidenceTriage:
    "docs/research-dev/expanded-evidence-triage/expanded-evidence-triage.json",
  masterSources: "data/evidence/master-sources.json",
  citationDecay518Dispositions:
    "docs/citation-decay-518-dispositions-2026-12-19.json",
  citationDecay518ReviewInputs: "docs/citation-decay-518-review-inputs.json",
  citationDecay518Evidence: "docs/citation-decay-518-evidence-2026-11-09.json",
};

export const OUTPUT_DIR = path.join(
  ROOT,
  "docs/research-dev/expanded-evidence-pmid-audit",
);
export const DECLARED_OUTPUT_FILES = [
  "EXPANDED-EVIDENCE-PMID-AUDIT-REPORT.md",
  "expanded-evidence-pmid-audit-output-digests.json",
  "expanded-evidence-pmid-audit.csv",
  "expanded-evidence-pmid-audit.json",
];

const FORBIDDEN_DATA_DIR = path.resolve(ROOT, "data");
const EXPECTED_P2_EDGE_COUNT = 480;
const EXPECTED_BATCHES = Array.from(
  { length: 9 },
  (_, index) => `BATCH-${String(index + 1).padStart(2, "0")}`,
);
const NOT_IN_DECAY_518 = "NOT_IN_DECAY_518";
const SCOPE = "EXPANDED_EVIDENCE_P2_PMID_AUDIT_NOT_CLINICAL_APPROVAL";

export function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function isWithin(targetPath, parentPath) {
  return targetPath === parentPath || targetPath.startsWith(parentPath + path.sep);
}

export function assertSafeOutputDir(targetDir) {
  const resolved = path.resolve(targetDir);
  if (isWithin(resolved, FORBIDDEN_DATA_DIR)) {
    throw new Error(`Refusing to write inside frozen data/ tree: ${resolved}`);
  }

  let existingAncestor = resolved;
  const missingParts = [];
  while (!existsSync(existingAncestor)) {
    const parent = path.dirname(existingAncestor);
    if (parent === existingAncestor) break;
    missingParts.unshift(path.basename(existingAncestor));
    existingAncestor = parent;
  }

  const realTarget = path.resolve(
    realpathSync(existingAncestor),
    ...missingParts,
  );
  const realDataDir = realpathSync(FORBIDDEN_DATA_DIR);
  if (isWithin(realTarget, realDataDir)) {
    throw new Error(`Refusing to write inside frozen data/ tree: ${resolved}`);
  }
  return resolved;
}

function readJsonInput(filePath) {
  const raw = readFileSync(filePath);
  const json = JSON.parse(raw.toString("utf8").replace(/^\uFEFF/, ""));
  return { json, sha256: sha256(raw) };
}

function normalizePmid(value) {
  const pmid = String(value).trim();
  assert.match(pmid, /^\d{4,9}$/, `Invalid PMID value: ${pmid}`);
  return pmid;
}

function extractPmidsFromText(value) {
  if (typeof value !== "string") return [];
  const pmids = new Set();
  for (const match of value.matchAll(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d{4,9})/gi)) {
    pmids.add(match[1]);
  }
  for (const match of value.matchAll(/\bPMID[:\s]+(\d{4,9})\b/gi)) {
    pmids.add(match[1]);
  }
  return [...pmids];
}

function sortedUnique(values) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

function comparePmids(a, b) {
  const left = BigInt(a.pmid);
  const right = BigInt(b.pmid);
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function addToMapArray(map, key, value) {
  const values = map.get(key) ?? [];
  values.push(value);
  map.set(key, values);
}

function buildMasterSourceIndex(masterSources) {
  assert.ok(Array.isArray(masterSources.sources), "master-sources.sources must be an array");
  const index = new Map();
  for (const source of masterSources.sources) {
    if (source.pmid === null || source.pmid === undefined || source.pmid === "") continue;
    const pmid = normalizePmid(source.pmid);
    addToMapArray(index, pmid, {
      sourceId: source.sourceId ?? null,
      status: source.status ?? null,
      doi: source.doi ?? null,
      canonicalCitation: source.canonicalCitation ?? null,
    });
  }
  for (const sources of index.values()) {
    sources.sort((a, b) => String(a.sourceId).localeCompare(String(b.sourceId)));
  }
  return index;
}

function buildReviewInputDispositionIndex(reviewInputs) {
  const index = new Map();
  for (const exemption of reviewInputs.exemptions ?? []) {
    const proposal = exemption.proposal ?? {};
    const disposition = {
      sourceFile: INPUT_RELATIVE_PATHS.citationDecay518ReviewInputs,
      exemptionId: proposal.id ?? exemption.worksheetId ?? null,
      host: proposal.host ?? null,
      reviewStatus: proposal.review?.status ?? "UNSPECIFIED",
    };
    for (const reference of exemption.affectedReferences ?? []) {
      for (const pmid of extractPmidsFromText(reference.sourceUrl)) {
        addToMapArray(index, pmid, disposition);
      }
    }
  }
  for (const dispositions of index.values()) {
    const unique = new Map(
      dispositions.map((entry) => [
        `${entry.exemptionId}\0${entry.reviewStatus}`,
        entry,
      ]),
    );
    dispositions.splice(0, dispositions.length, ...[...unique.values()].sort((a, b) =>
      String(a.exemptionId).localeCompare(String(b.exemptionId)),
    ));
  }
  return index;
}

function buildProbeOutcomeIndex(evidence) {
  const index = new Map();
  for (const target of evidence.targets ?? []) {
    const targetPmids = new Set(extractPmidsFromText(target.url));
    for (const sample of target.samples ?? []) {
      for (const url of [sample.requestedUrl, sample.finalUrl]) {
        for (const pmid of extractPmidsFromText(url)) targetPmids.add(pmid);
      }
      for (const redirect of sample.redirects ?? []) {
        for (const pmid of extractPmidsFromText(redirect.url)) targetPmids.add(pmid);
      }
    }
    if (targetPmids.size === 0) continue;

    const outcome = {
      sourceFile: INPUT_RELATIVE_PATHS.citationDecay518Evidence,
      targetId: target.id ?? null,
      exemptionId: target.exemptionId ?? null,
      url: target.url ?? null,
      statuses: [...(target.statuses ?? [])],
      distinctBodySha256Count: target.distinctBodySha256 ?? null,
      bodyBytes: [...(target.bodyBytes ?? [])],
      finalUrls: [...(target.finalUrls ?? [])],
      samples: (target.samples ?? []).map((sample) => ({
        status: sample.status ?? null,
        finalUrl: sample.finalUrl ?? null,
        bodyBytes: sample.bodyBytes ?? null,
        bodySha256: sample.bodySha256 ?? null,
        challengeMarker: sample.challengeMarker ?? null,
        hasCspNonce: sample.hasCspNonce ?? null,
        hasSection3310: sample.hasSection3310 ?? null,
        hasArticleTitle: sample.hasArticleTitle ?? null,
        hasPubmedChallengeId: sample.hasPubmedChallengeId ?? null,
        errorCode: sample.errorCode ?? null,
      })),
    };
    for (const pmid of targetPmids) addToMapArray(index, pmid, outcome);
  }
  for (const outcomes of index.values()) {
    const unique = new Map(outcomes.map((entry) => [entry.targetId, entry]));
    outcomes.splice(0, outcomes.length, ...[...unique.values()].sort((a, b) =>
      String(a.targetId).localeCompare(String(b.targetId)),
    ));
  }
  return index;
}

export function buildPmidAudit(paths = INPUT_PATHS) {
  const loaded = Object.fromEntries(
    Object.entries(paths).map(([name, filePath]) => [name, readJsonInput(filePath)]),
  );
  const triage = loaded.expandedEvidenceTriage.json;
  const masterSources = loaded.masterSources.json;
  const dispositions = loaded.citationDecay518Dispositions.json;
  const reviewInputs = loaded.citationDecay518ReviewInputs.json;
  const evidence = loaded.citationDecay518Evidence.json;

  assert.ok(Array.isArray(triage.records), "expanded-evidence-triage.records must be an array");
  const p2Edges = triage.records.filter(
    (record) => record.priorityTier === "P2_DRAFT_REMAINDER_CITATION_DEBT",
  );
  assert.equal(p2Edges.length, EXPECTED_P2_EDGE_COUNT, "Expected exactly 480 P2 edges");

  const aggregates = new Map();
  const allEdgePairs = new Set();
  let p2EdgesWithoutPmids = 0;
  for (const edge of p2Edges) {
    assert.equal(typeof edge.sourceId, "string", "P2 sourceId must be a string");
    assert.equal(typeof edge.targetId, "string", "P2 targetId must be a string");
    assert.equal(typeof edge.manifestBatchId, "string", "P2 manifestBatchId must be a string");
    const pair = `${edge.sourceId}->${edge.targetId}`;
    assert.ok(!allEdgePairs.has(pair), `Duplicate P2 edge pair: ${pair}`);
    allEdgePairs.add(pair);

    const edgePmids = sortedUnique((edge.pmids ?? []).map(normalizePmid));
    if (edgePmids.length === 0) p2EdgesWithoutPmids += 1;
    for (const pmid of edgePmids) {
      let aggregate = aggregates.get(pmid);
      if (!aggregate) {
        aggregate = {
          pmid,
          dependentEdgePairs: new Set(),
          manifestBatches: new Set(),
          bodySystems: new Set(),
        };
        aggregates.set(pmid, aggregate);
      }
      aggregate.dependentEdgePairs.add(pair);
      aggregate.manifestBatches.add(edge.manifestBatchId);
      if (edge.sourceBodySystem) aggregate.bodySystems.add(edge.sourceBodySystem);
      if (edge.targetBodySystem) aggregate.bodySystems.add(edge.targetBodySystem);
    }
  }

  assert.equal(p2EdgesWithoutPmids, 0, "Every P2 edge must name at least one PMID");
  assert.equal(allEdgePairs.size, EXPECTED_P2_EDGE_COUNT);
  const observedBatches = sortedUnique(p2Edges.map((edge) => edge.manifestBatchId));
  assert.deepEqual(observedBatches, EXPECTED_BATCHES, "P2 edges must cover BATCH-01 through BATCH-09");

  const masterSourceIndex = buildMasterSourceIndex(masterSources);
  const reviewDispositionIndex = buildReviewInputDispositionIndex(reviewInputs);
  const probeOutcomeIndex = buildProbeOutcomeIndex(evidence);

  const records = [...aggregates.values()].map((aggregate) => {
    const masterMatches = masterSourceIndex.get(aggregate.pmid) ?? [];
    const decayDispositions = reviewDispositionIndex.get(aggregate.pmid) ?? [];
    const probeOutcomes = probeOutcomeIndex.get(aggregate.pmid) ?? [];
    return {
      pmid: aggregate.pmid,
      dependentP2EdgeCount: aggregate.dependentEdgePairs.size,
      dependentEdgePairs: [...aggregate.dependentEdgePairs].sort((a, b) => a.localeCompare(b)),
      manifestBatches: [...aggregate.manifestBatches].sort((a, b) => a.localeCompare(b)),
      bodySystems: [...aggregate.bodySystems].sort((a, b) => a.localeCompare(b)),
      masterSourceMatchStatus:
        masterMatches.length === 0
          ? "NOT_IN_MASTER_SOURCES"
          : masterMatches.length === 1
            ? "MATCHED"
            : "MULTIPLE_MATCHES",
      masterSources: masterMatches,
      citationDecay518Disposition:
        decayDispositions.length === 0 ? NOT_IN_DECAY_518 : decayDispositions,
      citationDecay518ProbeOutcomes:
        probeOutcomes.length === 0 ? NOT_IN_DECAY_518 : probeOutcomes,
    };
  });

  records.sort((a, b) => {
    if (a.dependentP2EdgeCount !== b.dependentP2EdgeCount) {
      return b.dependentP2EdgeCount - a.dependentP2EdgeCount;
    }
    return comparePmids(a, b);
  });

  const inputHashes = Object.fromEntries(
    Object.keys(INPUT_PATHS).map((name) => [name, loaded[name].sha256]),
  );
  const masterMatched = records.filter((record) => record.masterSourceMatchStatus === "MATCHED").length;
  return {
    schemaVersion: 1,
    artifact: "expanded-evidence-pmid-audit",
    scope: SCOPE,
    generator: "scripts/automation/expanded-evidence-pmid-audit.mjs",
    clinicalApproval: "NOT_GRANTED",
    terminologyApproval: "NOT_GRANTED",
    regulatoryApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    runtimeEligible: false,
    dataTreeUntouched: true,
    inputHashes,
    summary: {
      p2EdgeCount: p2Edges.length,
      p2EdgesWithPmids: p2Edges.length - p2EdgesWithoutPmids,
      uniquePmidCount: records.length,
      totalPmidEdgeDependencies: records.reduce(
        (total, record) => total + record.dependentP2EdgeCount,
        0,
      ),
      distinctEdgePairCount: allEdgePairs.size,
      manifestBatches: observedBatches,
      masterSourceMatchedPmidCount: masterMatched,
      masterSourceMissingPmidCount: records.length - masterMatched,
      citationDecay518DispositionMatchCount: records.filter(
        (record) => record.citationDecay518Disposition !== NOT_IN_DECAY_518,
      ).length,
      citationDecay518ProbeOutcomeMatchCount: records.filter(
        (record) => record.citationDecay518ProbeOutcomes !== NOT_IN_DECAY_518,
      ).length,
      citationDecay518DispositionsStatus: dispositions.status ?? null,
      citationDecay518DispositionRegisterProblemCount: Array.isArray(dispositions.registerProblems)
        ? dispositions.registerProblems.length
        : null,
      citationDecay518ReviewInputsStatus: reviewInputs.status ?? null,
      citationDecay518EvidenceStatus: evidence.status ?? null,
    },
    records,
  };
}

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function dispositionCell(value) {
  if (value === NOT_IN_DECAY_518) return value;
  return value.map((entry) => `${entry.exemptionId}:${entry.reviewStatus}`).join(";");
}

function probeCell(value) {
  if (value === NOT_IN_DECAY_518) return value;
  return value
    .map((entry) => `${entry.targetId}[${entry.statuses.join("/")}]`)
    .join(";");
}

function renderCsv(doc) {
  const rows = [
    [
      "pmid",
      "dependentP2EdgeCount",
      "dependentEdgePairs",
      "manifestBatches",
      "bodySystems",
      "masterSourceMatchStatus",
      "masterSourceIds",
      "masterSourceStatuses",
      "masterSourceDois",
      "masterSourceCanonicalCitations",
      "citationDecay518Disposition",
      "citationDecay518ProbeOutcomes",
    ],
  ];
  for (const record of doc.records) {
    rows.push([
      record.pmid,
      record.dependentP2EdgeCount,
      record.dependentEdgePairs.join(";"),
      record.manifestBatches.join(";"),
      record.bodySystems.join(";"),
      record.masterSourceMatchStatus,
      record.masterSources.map((source) => source.sourceId ?? "").join(";"),
      record.masterSources.map((source) => source.status ?? "").join(";"),
      record.masterSources.map((source) => source.doi ?? "").join(";"),
      record.masterSources.map((source) => source.canonicalCitation ?? "").join(";"),
      dispositionCell(record.citationDecay518Disposition),
      probeCell(record.citationDecay518ProbeOutcomes),
    ]);
  }
  return rows.map((row) => row.map(csvCell).join(",")).join("\n") + "\n";
}

function markdownCell(value) {
  return String(value ?? "").replaceAll("|", "\\|").replaceAll("\n", " ");
}

function renderMarkdown(doc) {
  const md = [
    "# Expanded Evidence PMID Audit",
    "",
    "Deterministic offline audit of PMID dependencies for P2 draft-remainder citation-debt edges.",
    "This artifact is not clinical approval or a verification decision.",
    "",
    "## Governance Locks",
    "",
    `- Clinical approval: \`${doc.clinicalApproval}\``,
    `- Terminology approval: \`${doc.terminologyApproval}\``,
    `- Regulatory approval: \`${doc.regulatoryApproval}\``,
    `- Automated medical approvals: \`${doc.automatedMedicalApprovals}\``,
    `- Runtime eligible: \`${doc.runtimeEligible}\``,
    `- Data tree untouched: \`${doc.dataTreeUntouched}\``,
    "",
    "## Coverage",
    "",
    `- P2 edges: ${doc.summary.p2EdgeCount}`,
    `- Edges with PMIDs: ${doc.summary.p2EdgesWithPmids}`,
    `- Unique PMIDs: ${doc.summary.uniquePmidCount}`,
    `- PMID-to-edge dependencies: ${doc.summary.totalPmidEdgeDependencies}`,
    `- Distinct source-target edge pairs: ${doc.summary.distinctEdgePairCount}`,
    `- Master-source matches: ${doc.summary.masterSourceMatchedPmidCount}`,
    `- Citation-decay review-input matches: ${doc.summary.citationDecay518DispositionMatchCount}`,
    `- Citation-decay probe matches: ${doc.summary.citationDecay518ProbeOutcomeMatchCount}`,
    `- Citation-decay disposition register problems: ${doc.summary.citationDecay518DispositionRegisterProblemCount}`,
    `- Citation-decay dispositions status: \`${doc.summary.citationDecay518DispositionsStatus}\``,
    `- Citation-decay review-input status: \`${doc.summary.citationDecay518ReviewInputsStatus}\``,
    `- Citation-decay evidence status: \`${doc.summary.citationDecay518EvidenceStatus}\``,
    `- Batch coverage: ${doc.summary.manifestBatches.map((batch) => `\`${batch}\``).join(", ")}`,
    "",
    "## Input SHA-256",
    "",
    "| Input | SHA-256 |",
    "| --- | --- |",
  ];
  for (const [name, digest] of Object.entries(doc.inputHashes)) {
    md.push(`| \`${INPUT_RELATIVE_PATHS[name]}\` | \`${digest}\` |`);
  }
  md.push(
    "",
    "## Ranked PMID Verification Targets",
    "",
    "Sorted by descending dependent P2 edge count, then ascending numeric PMID. `NOT_IN_DECAY_518` means no per-PMID record was found in the cited review/probe inputs.",
    "",
    "| Rank | PMID | P2 edges | Dependent edge pairs | Batches | Body systems | Master-source IDs | Decay review status | Probe outcomes |",
    "| ---: | ---: | ---: | --- | --- | --- | --- | --- | --- |",
  );
  for (const [index, record] of doc.records.entries()) {
    md.push(
      `| ${index + 1} | ${record.pmid} | ${record.dependentP2EdgeCount} | ${markdownCell(record.dependentEdgePairs.join("; "))} | ${markdownCell(record.manifestBatches.join(", "))} | ${markdownCell(record.bodySystems.join(", "))} | ${markdownCell(record.masterSources.map((source) => source.sourceId).join("; ") || "NOT_IN_MASTER_SOURCES")} | ${markdownCell(dispositionCell(record.citationDecay518Disposition))} | ${markdownCell(probeCell(record.citationDecay518ProbeOutcomes))} |`,
    );
  }
  md.push(
    "",
    "Output-file SHA-256 values are recorded in `expanded-evidence-pmid-audit-output-digests.json`.",
    "",
    "```sh",
    "node scripts/automation/expanded-evidence-pmid-audit.mjs --check",
    "node --test tests/expanded-evidence-pmid-audit.test.mjs",
    "```",
    "",
  );
  return md.join("\n");
}

export function renderArtifacts(doc) {
  const json = JSON.stringify(doc, null, 2) + "\n";
  const csv = renderCsv(doc);
  const markdown = renderMarkdown(doc);
  const coreArtifacts = {
    "EXPANDED-EVIDENCE-PMID-AUDIT-REPORT.md": markdown,
    "expanded-evidence-pmid-audit.csv": csv,
    "expanded-evidence-pmid-audit.json": json,
  };
  const digestManifest = {
    schemaVersion: 1,
    inputSha256: doc.inputHashes,
    outputSha256: Object.fromEntries(
      Object.entries(coreArtifacts).map(([name, contents]) => [name, sha256(contents)]),
    ),
  };
  return {
    ...coreArtifacts,
    "expanded-evidence-pmid-audit-output-digests.json":
      JSON.stringify(digestManifest, null, 2) + "\n",
  };
}

export function writeArtifacts(outDir = OUTPUT_DIR) {
  const safeOutputDir = assertSafeOutputDir(outDir);
  const doc = buildPmidAudit();
  const rendered = renderArtifacts(doc);
  for (const name of Object.keys(rendered)) {
    assertSafeOutputDir(path.join(safeOutputDir, name));
  }
  mkdirSync(safeOutputDir, { recursive: true });
  for (const [name, contents] of Object.entries(rendered)) {
    writeFileSync(path.join(safeOutputDir, name), contents, { encoding: "utf8" });
  }
  return doc;
}

export function checkArtifacts(outDir = OUTPUT_DIR) {
  const safeOutputDir = assertSafeOutputDir(outDir);
  const doc = buildPmidAudit();
  const rendered = renderArtifacts(doc);
  assert.ok(existsSync(safeOutputDir), `Missing output directory: ${safeOutputDir}`);
  const actual = readdirSync(safeOutputDir).sort((a, b) => a.localeCompare(b));
  assert.deepEqual(
    actual,
    [...DECLARED_OUTPUT_FILES].sort((a, b) => a.localeCompare(b)),
    `Unexpected file set in ${safeOutputDir}`,
  );
  for (const [name, expected] of Object.entries(rendered)) {
    assert.equal(
      readFileSync(path.join(safeOutputDir, name), "utf8"),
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
    console.log(
      JSON.stringify({
        result: "EXPANDED_EVIDENCE_PMID_AUDIT_GENERATED",
        p2Edges: doc.summary.p2EdgeCount,
        uniquePmids: doc.summary.uniquePmidCount,
        masterSourceMatches: doc.summary.masterSourceMatchedPmidCount,
        clinicalApproval: doc.clinicalApproval,
      }),
    );
    return;
  }
  if (arg === "--check") {
    const doc = checkArtifacts();
    console.log(
      JSON.stringify({
        result: "EXPANDED_EVIDENCE_PMID_AUDIT_EXACT_BYTE_PARITY",
        p2Edges: doc.summary.p2EdgeCount,
        uniquePmids: doc.summary.uniquePmidCount,
        masterSourceMatches: doc.summary.masterSourceMatchedPmidCount,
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