#!/usr/bin/env node
/**
 * Deterministic, fully offline classifier for the 180 zero-hint MONDO exceptions
 * (#690 Track C), prioritizing all 68 published NO_EXACT_ONTOLOGY_MATCH conditions
 * (33 zero-hint decomposed here + 35 with existing MONDO review hints).
 *
 * Strictly read-only inputs:
 *   - scripts/automation/fixtures/mondo-v2026-10-06/identity-review-candidates.json
 *   - scripts/automation/fixtures/icd10cm-fy2027/icd10cm-order-2027.txt.gz
 *   - data/terminology/crosswalk/crosswalk-registry.json
 *   - docs/master-condition-queue.json
 *
 * Outputs (under docs/research-dev/mondo-zero-hint-triage/, zero writes to data/):
 *   - mondo-zero-hint-triage.json
 *   - mondo-zero-hint-triage.csv
 *   - MONDO-ZERO-HINT-TRIAGE-REPORT.md
 *
 * Invariants: pure Node.js built-ins; zero network/LLM calls; exact normalized
 * ICD-10-CM FY 2027 longDescription matching only; terminologyApproval="NOT_GRANTED".
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT = path.resolve(__dirname, "../..");

export const INPUT_PATHS = {
  identityCandidates: path.join(
    ROOT,
    "scripts/automation/fixtures/mondo-v2026-10-06/identity-review-candidates.json",
  ),
  icd10OrderGz: path.join(
    ROOT,
    "scripts/automation/fixtures/icd10cm-fy2027/icd10cm-order-2027.txt.gz",
  ),
  crosswalkRegistry: path.join(ROOT, "data/terminology/crosswalk/crosswalk-registry.json"),
  masterQueue: path.join(ROOT, "docs/master-condition-queue.json"),
};

export const OUTPUT_DIR = path.join(ROOT, "docs/research-dev/mondo-zero-hint-triage");
const FORBIDDEN_DATA_DIR = path.resolve(ROOT, "data");

export const DECLARED_OUTPUT_FILES = [
  "MONDO-ZERO-HINT-TRIAGE-REPORT.md",
  "mondo-zero-hint-triage.csv",
  "mondo-zero-hint-triage.json",
];

export const SCOPE = "MONDO_ZERO_HINT_DECOMPOSITION_TRIAGE_NOT_TERMINOLOGY_APPROVAL";

const ABBREV = new Map([
  ["tbi", "traumatic brain injury"],
  ["gerd", "gastroesophageal reflux disease"],
  ["ptsd", "post-traumatic stress disorder"],
  ["copd", "chronic obstructive pulmonary disease"],
  ["tmj", "temporomandibular joint"],
  ["acl", "anterior cruciate ligament"],
  ["pcl", "posterior cruciate ligament"],
  ["mcl", "medial collateral ligament"],
  ["lcl", "lateral collateral ligament"],
  ["bph", "benign prostatic hyperplasia"],
  ["ckd", "chronic kidney disease"],
  ["cad", "coronary artery disease"],
  ["pad", "peripheral artery disease"],
  ["ibs", "irritable bowel syndrome"],
  ["ibd", "inflammatory bowel disease"],
  ["dvt", "deep vein thrombosis"],
  ["uti", "urinary tract infection"],
  ["cva", "cerebrovascular accident"],
  ["tia", "transient ischemic attack"],
  ["crps", "complex regional pain syndrome"],
  ["osa", "obstructive sleep apnea"],
  ["hiv", "human immunodeficiency virus"],
]);

const RESIDUAL_POST_RE =
  /(,\s*residuals?\s+of\b|\bresiduals?\b|\bpost-?[a-z]+|\bstatus\s+post\b|\btransplant\b|\breplacement\b|\bimplantable\b|\bpacemaker\b|\bprosthes(?:is|es|tic)\b|\bscarring\b|\bscar\b|\bsurgical\b|\bpostoperative\b)/i;

const TRAUMA_ANAT_RE =
  /\b(amputation|disarticulation|loss of use|fractures?|injur(?:y|ies)|trauma|burns?|ruptures?|tears?|sprains?|strains?|dislocations?|subluxations?|impingement|instability|contusions?|lacerations?|wounds?|avulsions?|contractures?|malunion|nonunion|deformit(?:y|ies)|tendinopathy|tendinitis|bursitis|meniscus|ligament|rotator cuff|herniation|stenosis|spondylosis|spondylolisthesis|ankylosis|arthroplasty)\b/i;

const PHENOTYPE_RE =
  /\b(pain|ache|headache|incontinence|ageusia|anosmia|anorgasmia|dysfunction|impairment|fatigue|weakness|numbness|tingling|paresthesia|insufficiency|deficiency|disturbance|intolerance|sensitivity|loss of|spasm|tremor|vertigo|dizziness|tinnitus|dysphagia|dyspnea|hoarding|somatic symptom|somatoform|insomnia|hypersomnia|syncope)\b/i;

const ACQUIRED_RE = /\b(acquired|post-|traumatic|secondary|postoperative|status post)\b/i;

const PRIORITY_META = {
  published: { rank: 1, tier: "P1_PUBLISHED_ZERO_HINT" },
  no_suggestion: { rank: 2, tier: "P2_NO_SUGGESTION_ZERO_HINT" },
  draft: { rank: 3, tier: "P3_DRAFT_ZERO_HINT" },
};

const BUCKET_ACTIONS = {
  QUARANTINED_POINTER_DEFER:
    "Hold: quarantined pointer record; resolve canonical target condition instead of independent MONDO mapping.",
  COMPOUND_SLASH_SPLIT:
    "Split compound '/' label into atomic clinical concepts and adjudicate whether to keep grouped (ICD-10-CM/SNOMED) or map per sub-concept.",
  PARENTHETICAL_SYNONYM_OR_QUALIFIER:
    "Re-query pinned MONDO using stripped parenthetical synonym/base term and verify exact clinical equivalence.",
  RESIDUAL_OR_POST_PROCEDURAL_STATE:
    "Post-procedural/residual/device state often lacks a 1:1 MONDO disease class; prefer ICD-10-CM/SNOMED adjudication or map base disease separately.",
  TRAUMA_AMPUTATION_OR_ANATOMICAL_INJURY:
    "Traumatic injury, amputation, or structural MSK defect; typically outside MONDO disease scope — prioritize ICD-10-CM + SNOMED CT adjudication.",
  ABBREVIATION_OR_LEXICAL_VARIANT:
    "Expand clinical abbreviation or normalize phrasing and re-check against pinned MONDO v2026-10-06.",
  PHENOTYPE_SYMPTOM_OR_NON_MONDO_CLINICAL_CONCEPT:
    "Symptom or phenotype-level concept; verify HPO / SNOMED CT / ICD-10-CM rather than forcing an approximate MONDO disease class.",
  EXACT_DISEASE_LEXICAL_GAP_VERIFY_MONDO:
    "Clean disease label with zero MONDO lexical hints; review manually for MONDO synonym, parent class, or legitimate ontology gap.",
};

export function norm(s) {
  return String(s ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function sha256(bufOrStr) {
  return createHash("sha256").update(bufOrStr).digest("hex");
}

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

export function loadIcd10LongDescIndex(gzPath = INPUT_PATHS.icd10OrderGz) {
  const rawGz = readFileSync(gzPath);
  const rawTxt = gunzipSync(rawGz).toString("utf8");
  const byLongDesc = new Map();
  let rowCount = 0;

  for (const line of rawTxt.split(/\r?\n/)) {
    if (line.length < 78) continue;
    rowCount += 1;
    const orderNumber = line.slice(0, 5).trim();
    const rawCode = line.slice(6, 13).trim();
    const billableFlag = line.slice(14, 15).trim();
    const longDescription = line.slice(77).trim();
    if (!rawCode || !longDescription) continue;

    const code = rawCode.length > 3 ? `${rawCode.slice(0, 3)}.${rawCode.slice(3)}` : rawCode;
    const key = norm(longDescription);
    let bucket = byLongDesc.get(key);
    if (!bucket) {
      bucket = [];
      byLongDesc.set(key, bucket);
    }
    bucket.push({
      code,
      rawOrderCode: rawCode,
      orderNumber,
      longDescription,
      billable: billableFlag === "1",
    });
  }

  for (const arr of byLongDesc.values()) {
    arr.sort((a, b) => a.code.localeCompare(b.code));
  }

  return {
    gzSha256: sha256(rawGz),
    uncompressedSha256: sha256(rawTxt),
    rowCount,
    uniqueLongDescriptions: byLongDesc.size,
    byLongDesc,
  };
}

function expandAbbreviations(text) {
  const tokens = text.split(/\s+/);
  let changed = false;
  const out = tokens.map((tok) => {
    const clean = tok.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
    const exp = ABBREV.get(clean);
    if (exp && clean === tok.toLowerCase()) {
      changed = true;
      return exp;
    }
    return tok;
  });
  return changed ? out.join(" ") : null;
}

export function decomposeLabel(authoredLabel) {
  const transforms = new Set();
  const terms = new Set();
  const origNorm = norm(authoredLabel);

  const addTerm = (t) => {
    const n = norm(t);
    if (n && n.length >= 2 && n !== origNorm) terms.add(n);
  };

  if (/,\s*residuals?\s+of\s*$/i.test(authoredLabel)) {
    transforms.add("COMMA_RESIDUALS_STRIP");
    addTerm(authoredLabel.replace(/,\s*residuals?\s+of\s*$/i, ""));
  }
  if (/\bresiduals?\s*$/i.test(authoredLabel) && !/,\s*residuals?\s+of\s*$/i.test(authoredLabel)) {
    transforms.add("TRAILING_RESIDUALS_STRIP");
    addTerm(authoredLabel.replace(/\bresiduals?\s*$/i, ""));
  }

  const parenMatches = [...authoredLabel.matchAll(/\(([^()]+)\)/g)];
  if (parenMatches.length > 0) {
    transforms.add("PARENTHETICAL_SPLIT");
    const outer = authoredLabel.replace(/\s*\([^()]*\)\s*/g, " ");
    addTerm(outer);
    for (const m of parenMatches) {
      addTerm(m[1]);
      if (/\band\b/i.test(m[1])) {
        for (const sub of m[1].split(/\band\b/i)) addTerm(sub);
      }
    }
  }

  if (authoredLabel.includes("/")) {
    transforms.add("SLASH_COMPOUND_SPLIT");
    const parts = authoredLabel
      .split("/")
      .map((p) => p.trim())
      .filter(Boolean);
    for (const p of parts) addTerm(p);

    const lastWords = parts[parts.length - 1].split(/\s+/);
    if (parts.length >= 2 && lastWords.length >= 2 && lastWords.length <= 3 && !/^(of|or|and|in|with|without|to|for)$/i.test(lastWords[1]) && parts.slice(0, -1).every((p) => !p.includes(" "))) {
      const sharedNoun = lastWords.slice(1).join(" ");
      for (const p of parts.slice(0, -1)) addTerm(`${p} ${sharedNoun}`);
    }

    const firstWords = parts[0].split(/\s+/);
    if (parts.length === 2 && firstWords.length >= 2 && !parts[1].includes(" ")) {
      const sharedPrefix = firstWords.slice(0, -1).join(" ");
      addTerm(`${sharedPrefix} ${parts[1]}`);
    }
  }

  const expandedOrig = expandAbbreviations(authoredLabel);
  if (expandedOrig) {
    transforms.add("ABBREVIATION_EXPANSION");
    addTerm(expandedOrig);
  }
  for (const t of [...terms]) {
    const exp = expandAbbreviations(t);
    if (exp) {
      transforms.add("ABBREVIATION_EXPANSION");
      addTerm(exp);
    }
  }

  return {
    normalizedLabel: origNorm,
    appliedTransforms: [...transforms].sort(),
    decomposedSubTerms: [...terms].sort(),
  };
}

export function classifyZeroHintRecord({ authoredLabel, isQuarantinedPointer, decomposition }) {
  const secondaryTraits = [];
  if (authoredLabel.includes("/")) secondaryTraits.push("HAS_SLASH_COMPOUND");
  if (authoredLabel.includes("(") && authoredLabel.includes(")")) {
    secondaryTraits.push("HAS_PARENTHETICAL");
  }
  if (RESIDUAL_POST_RE.test(authoredLabel)) secondaryTraits.push("RESIDUAL_OR_POST_PROCEDURAL");
  if (TRAUMA_ANAT_RE.test(authoredLabel)) secondaryTraits.push("TRAUMA_OR_ANATOMICAL_DEFECT");
  if (PHENOTYPE_RE.test(authoredLabel)) secondaryTraits.push("PHENOTYPE_OR_SYMPTOM_LEXEME");
  if (decomposition.appliedTransforms.includes("ABBREVIATION_EXPANSION")) {
    secondaryTraits.push("HAS_ABBREVIATION");
  }

  let primaryBucket;
  if (isQuarantinedPointer) {
    primaryBucket = "QUARANTINED_POINTER_DEFER";
  } else if (authoredLabel.includes("/")) {
    primaryBucket = "COMPOUND_SLASH_SPLIT";
  } else if (authoredLabel.includes("(") && authoredLabel.includes(")")) {
    primaryBucket = "PARENTHETICAL_SYNONYM_OR_QUALIFIER";
  } else if (RESIDUAL_POST_RE.test(authoredLabel)) {
    primaryBucket = "RESIDUAL_OR_POST_PROCEDURAL_STATE";
  } else if (TRAUMA_ANAT_RE.test(authoredLabel)) {
    primaryBucket = "TRAUMA_AMPUTATION_OR_ANATOMICAL_INJURY";
  } else if (decomposition.appliedTransforms.includes("ABBREVIATION_EXPANSION")) {
    primaryBucket = "ABBREVIATION_OR_LEXICAL_VARIANT";
  } else if (PHENOTYPE_RE.test(authoredLabel)) {
    primaryBucket = "PHENOTYPE_SYMPTOM_OR_NON_MONDO_CLINICAL_CONCEPT";
  } else {
    primaryBucket = "EXACT_DISEASE_LEXICAL_GAP_VERIFY_MONDO";
  }

  return {
    primaryBucket,
    secondaryTraits: secondaryTraits.sort(),
    recommendedAction: BUCKET_ACTIONS[primaryBucket],
  };
}

export function buildTriage(paths = INPUT_PATHS) {
  const candRaw = readFileSync(paths.identityCandidates, "utf8");
  const candDoc = JSON.parse(candRaw);
  assert.equal(candDoc.clinicalApproval, "NOT_GRANTED");
  assert.equal(candDoc.automaticOntologyDecisions, 0);
  assert.equal(candDoc.records.length, 375, "Expected 375 MONDO identity-review records");

  const queueRaw = readFileSync(paths.masterQueue, "utf8");
  const queueDoc = JSON.parse(queueRaw);
  const queueRows = Array.isArray(queueDoc) ? queueDoc : queueDoc.rows || queueDoc.queue || [];
  const queueById = new Map(queueRows.map((r) => [r.scf_id, r]));

  const cwRaw = readFileSync(paths.crosswalkRegistry, "utf8");
  const cwDoc = JSON.parse(cwRaw);
  const cwById = new Map((cwDoc.records || []).map((r) => [r.scf_id, r]));

  const icdIndex = loadIcd10LongDescIndex(paths.icd10OrderGz);

  const zeroHintSource = candDoc.records.filter(
    (r) => !Array.isArray(r.reviewCandidates) || r.reviewCandidates.length === 0,
  );
  const withHintSource = candDoc.records.filter(
    (r) => Array.isArray(r.reviewCandidates) && r.reviewCandidates.length > 0,
  );
  assert.equal(zeroHintSource.length, 180, "Expected exact 180 zero-hint MONDO exceptions");
  assert.equal(withHintSource.length, 195, "Expected exact 195 hinted MONDO records");

  const bucketCounts = {};
  const cohortCounts = {};
  const bodySystemCounts = {};
  const publishedBucketCounts = {};
  let withExistingCrosswalkIcd10 = 0;
  let withDecomposedExactIcd10Recovery = 0;
  let congenitalQTrapCount = 0;

  const classifiedRecords = zeroHintSource.map((rec) => {
    const q = queueById.get(rec.conditionId);
    assert.ok(q, `Missing condition in master-condition-queue.json: ${rec.conditionId}`);
    const cw = cwById.get(rec.conditionId);
    assert.ok(cw, `Missing condition in crosswalk-registry.json: ${rec.conditionId}`);

    const cohort = q.relationship_cohort;
    const priority = PRIORITY_META[cohort];
    assert.ok(priority, `Unexpected relationship_cohort "${cohort}" on ${rec.conditionId}`);

    const isQuarantinedPointer = Boolean(cw.isQuarantinedPointer || q.quarantine_pointer_for);
    const decomposition = decomposeLabel(rec.authoredLabel);
    const classification = classifyZeroHintRecord({
      authoredLabel: rec.authoredLabel,
      isQuarantinedPointer,
      decomposition,
    });

    const cwIcd = cw.systems?.icd10cm || { auditStatus: "NONE", candidateCount: 0, candidates: [] };
    const existingIcdCodes = (cwIcd.candidates || []).map((c) => ({
      code: c.code,
      longDescription: c.longDescription,
      billable: Boolean(c.billable),
      rule: c.rule,
    }));
    if (existingIcdCodes.length > 0) withExistingCrosswalkIcd10 += 1;

    const decomposedExactIcd10Matches = [];
    for (const subTerm of decomposition.decomposedSubTerms) {
      const hits = icdIndex.byLongDesc.get(subTerm);
      if (!hits) continue;
      for (const h of hits) {
        decomposedExactIcd10Matches.push({
          matchedSubTerm: subTerm,
          code: h.code,
          longDescription: h.longDescription,
          billable: h.billable,
        });
      }
    }
    decomposedExactIcd10Matches.sort(
      (a, b) => a.code.localeCompare(b.code) || a.matchedSubTerm.localeCompare(b.matchedSubTerm),
    );
    if (decomposedExactIcd10Matches.length > 0) withDecomposedExactIcd10Recovery += 1;

    const allCodes = [
      ...existingIcdCodes.map((c) => c.code),
      ...decomposedExactIcd10Matches.map((c) => c.code),
    ];
    const terminologyAlerts = [];
    if (ACQUIRED_RE.test(rec.authoredLabel) && allCodes.some((c) => /^Q\d/i.test(c))) {
      terminologyAlerts.push("CONGENITAL_Q_CODE_ON_ACQUIRED_CONDITION");
      congenitalQTrapCount += 1;
    }

    bucketCounts[classification.primaryBucket] =
      (bucketCounts[classification.primaryBucket] ?? 0) + 1;
    cohortCounts[cohort] = (cohortCounts[cohort] ?? 0) + 1;
    bodySystemCounts[q.body_system] = (bodySystemCounts[q.body_system] ?? 0) + 1;
    if (cohort === "published") {
      publishedBucketCounts[classification.primaryBucket] =
        (publishedBucketCounts[classification.primaryBucket] ?? 0) + 1;
    }

    const row = {
      scfId: rec.conditionId,
      authoredLabel: rec.authoredLabel,
      bodySystem: q.body_system,
      relationshipCohort: cohort,
      priorityRank: priority.rank,
      priorityTier: priority.tier,
      isQuarantinedPointer,
      quarantinePointerFor: cw.quarantinePointerFor ?? q.quarantine_pointer_for ?? null,
      existingOntologyAudit: rec.existingOntologyAudit,
      mondoHintCount: 0,
      primaryBucket: classification.primaryBucket,
      secondaryTraits: classification.secondaryTraits,
      appliedTransforms: decomposition.appliedTransforms,
      decomposedSubTerms: decomposition.decomposedSubTerms,
      crosswalkIcd10Status: cwIcd.auditStatus,
      crosswalkIcd10CandidateCount: cwIcd.candidateCount,
      crosswalkIcd10Candidates: existingIcdCodes,
      decomposedExactIcd10Matches,
      terminologyAlerts,
      recommendedAction: classification.recommendedAction,
      terminologyApproval: "NOT_GRANTED",
      clinicalApproval: "NOT_GRANTED",
      humanIdentityReviewState: "NOT_ASSESSED",
      catalogChangeAuthorized: false,
      runtimeEligible: false,
    };
    return { ...row, rowSha256: objectHash(row) };
  });

  classifiedRecords.sort(
    (a, b) =>
      a.priorityRank - b.priorityRank ||
      a.primaryBucket.localeCompare(b.primaryBucket) ||
      a.scfId.localeCompare(b.scfId),
  );

  const publishedWithHints = withHintSource
    .filter((r) => {
      const q = queueById.get(r.conditionId);
      return q?.relationship_cohort === "published" && r.existingOntologyAudit === "NO_EXACT_ONTOLOGY_MATCH";
    })
    .map((r) => {
      const q = queueById.get(r.conditionId);
      const cw = cwById.get(r.conditionId);
      return {
        scfId: r.conditionId,
        authoredLabel: r.authoredLabel,
        bodySystem: q.body_system,
        priorityTier: "P0_PUBLISHED_WITH_EXISTING_HINTS",
        mondoHintCount: r.reviewCandidates.length,
        topMondoHints: r.reviewCandidates.slice(0, 3).map((c) => ({
          mondoId: c.mondoId || c.id || null,
          label: c.label || c.matchedLabel || null,
          matchKind: c.matchKind || c.rule || null,
        })),
        crosswalkIcd10Status: cw?.systems?.icd10cm?.auditStatus ?? "NONE",
        terminologyApproval: "NOT_GRANTED",
      };
    })
    .sort((a, b) => a.scfId.localeCompare(b.scfId));

  const publishedZeroHintCount = cohortCounts.published ?? 0;
  assert.equal(publishedZeroHintCount, 33, "Expected 33 published zero-hint MONDO exceptions");
  assert.equal(
    publishedWithHints.length,
    35,
    "Expected 35 published NO_EXACT_ONTOLOGY_MATCH records with existing hints",
  );
  assert.equal(
    publishedZeroHintCount + publishedWithHints.length,
    68,
    "Expected exact 68 published NO_EXACT_ONTOLOGY_MATCH conditions total",
  );

  const sortObj = (o) =>
    Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

  const core = {
    schemaVersion: 1,
    artifact: "mondo-zero-hint-triage",
    workstream: "690-track-c-mondo-zero-hint-classifier",
    scope: SCOPE,
    generator: "scripts/automation/mondo-zero-hint-classifier.mjs",
    ontologyVersion: candDoc.ontologyVersion,
    sourceMondoSha256: candDoc.sourceMONDOSHA256,
    icd10Release: "FY2027",
    terminologyApproval: "NOT_GRANTED",
    clinicalApproval: "NOT_GRANTED",
    automatedTerminologyMappings: 0,
    catalogChangesAuthorized: 0,
    runtimeEligible: false,
    dataTreeUntouched: true,
    inputHashes: {
      identityReviewCandidatesSha256: sha256(candRaw),
      icd10Order2027GzSha256: icdIndex.gzSha256,
      icd10Order2027TxtSha256: icdIndex.uncompressedSha256,
      crosswalkRegistrySha256: sha256(cwRaw),
      masterConditionQueueSha256: sha256(queueRaw),
    },
    summary: {
      totalIdentityReviewRecords: candDoc.records.length,
      recordsWithExistingMondoHints: withHintSource.length,
      zeroHintExceptionsClassified: classifiedRecords.length,
      publishedNoExactTotal: publishedZeroHintCount + publishedWithHints.length,
      publishedZeroHintPriorityCount: publishedZeroHintCount,
      publishedWithExistingHintsCount: publishedWithHints.length,
      icd10Fy2027OrderRowsIndexed: icdIndex.rowCount,
      zeroHintWithExistingCrosswalkIcd10: withExistingCrosswalkIcd10,
      zeroHintWithDecomposedExactIcd10Match: withDecomposedExactIcd10Recovery,
      congenitalQCodeTrapAlerts: congenitalQTrapCount,
      countsByCohort: sortObj(cohortCounts),
      countsByPrimaryBucket: sortObj(bucketCounts),
      publishedZeroHintByPrimaryBucket: sortObj(publishedBucketCounts),
      countsByBodySystem: sortObj(bodySystemCounts),
    },
    publishedNoExactWithExistingHints: publishedWithHints,
    records: classifiedRecords,
  };

  return { ...core, triageSha256: objectHash(core) };
}

export function renderArtifacts(doc) {
  const q = (v) => '"' + String(v ?? "").replaceAll('"', '""') + '"';
  const csvCols = [
    "priorityTier",
    "relationshipCohort",
    "scfId",
    "authoredLabel",
    "bodySystem",
    "primaryBucket",
    "appliedTransforms",
    "decomposedSubTerms",
    "crosswalkIcd10Status",
    "crosswalkIcd10Codes",
    "decomposedExactIcd10Codes",
    "terminologyAlerts",
    "recommendedAction",
    "terminologyApproval",
  ];
  const csvLines = [csvCols.map(q).join(",")];
  for (const r of doc.records) {
    const vals = [
      r.priorityTier,
      r.relationshipCohort,
      r.scfId,
      r.authoredLabel,
      r.bodySystem,
      r.primaryBucket,
      r.appliedTransforms.join(";"),
      r.decomposedSubTerms.join(" | "),
      r.crosswalkIcd10Status,
      r.crosswalkIcd10Candidates.map((c) => c.code).join(";"),
      r.decomposedExactIcd10Matches.map((m) => `${m.code} (${m.matchedSubTerm})`).join(";"),
      r.terminologyAlerts.join(";"),
      r.recommendedAction,
      r.terminologyApproval,
    ];
    csvLines.push(vals.map(q).join(","));
  }

  const s = doc.summary;
  const md = [
    "# MONDO Zero-Hint Exceptions — Offline Decomposition Triage (`#690` Track C)",
    "",
    `- **Triage SHA-256:** \`${doc.triageSha256}\``,
    `- **Pinned Sources:** MONDO \`${doc.ontologyVersion}\` (\`375\` identity-review records: \`${s.recordsWithExistingMondoHints}\` with hints, \`${s.zeroHintExceptionsClassified}\` zero-hint); CDC NCHS ICD-10-CM \`FY2027\` (\`${s.icd10Fy2027OrderRowsIndexed}\` order rows, exact normalized \`longDescription\` matching only).`,
    `- **Published Priority Bridge (\`68\` \`NO_EXACT_ONTOLOGY_MATCH\`):** \`${s.publishedZeroHintPriorityCount}\` zero-hint records decomposed below (\`P1_PUBLISHED_ZERO_HINT\`) + \`${s.publishedWithExistingHintsCount}\` published records that already carry \`>= 1\` MONDO lexical hints (\`P0_PUBLISHED_WITH_EXISTING_HINTS\`).`,
    `- **ICD-10-CM Signal Across \`180\` Zero-Hint Records:** \`${s.zeroHintWithExistingCrosswalkIcd10}\` already have crosswalk ICD-10-CM candidates; \`${s.zeroHintWithDecomposedExactIcd10Match}\` recover exact FY 2027 ICD-10-CM \`longDescription\` hits after label decomposition; \`${s.congenitalQCodeTrapAlerts}\` congenital \`Q\`-code trap alert(s).`,
    "- **Governance & Isolation:** `terminologyApproval: \"NOT_GRANTED\"`, `clinicalApproval: \"NOT_GRANTED\"`, `automatedTerminologyMappings: 0`, `runtimeEligible: false`, zero writes under `data/`.",
    "",
    "## Bucket Distribution (`180` Zero-Hint Records vs. `33` Published Priority)",
    "",
    "| Primary Bucket | All Zero-Hint (`180`) | Published (`33`) | Reviewer Strategy |",
    "| --- | ---: | ---: | --- |",
  ];

  for (const [bucket, count] of Object.entries(s.countsByPrimaryBucket)) {
    const pub = s.publishedZeroHintByPrimaryBucket[bucket] ?? 0;
    md.push(`| \`${bucket}\` | ${count} | ${pub} | ${BUCKET_ACTIONS[bucket]} |`);
  }

  md.push(
    "",
    "## Priority Tier `P1` — Published Zero-Hint MONDO Exceptions (`33` Conditions)",
    "",
    "| `scfId` | Authored Label | Primary Bucket | Decomposed Sub-Terms | Existing Crosswalk ICD-10-CM | Exact FY27 Sub-Term ICD-10-CM |",
    "| --- | --- | --- | --- | --- | --- |",
  );

  for (const r of doc.records.filter((x) => x.relationshipCohort === "published")) {
    const subTerms = r.decomposedSubTerms.length ? r.decomposedSubTerms.join("; ") : "—";
    const cwCodes = r.crosswalkIcd10Candidates.length
      ? r.crosswalkIcd10Candidates.slice(0, 3).map((c) => `\`${c.code}\``).join(", ")
      : "—";
    const decCodes = r.decomposedExactIcd10Matches.length
      ? r.decomposedExactIcd10Matches.slice(0, 3).map((m) => `\`${m.code}\` (${m.matchedSubTerm})`).join(", ")
      : "—";
    md.push(
      `| \`${r.scfId}\` | ${r.authoredLabel} | \`${r.primaryBucket}\` | ${subTerms} | ${cwCodes} | ${decCodes} |`,
    );
  }

  md.push(
    "",
    `## Priority Tier \`P0\` — Published \`NO_EXACT_ONTOLOGY_MATCH\` With Existing MONDO Hints (\`${s.publishedWithExistingHintsCount}\` Conditions)`,
    "",
    "These 35 published conditions already have `>= 1` lexical review hints in `identity-review-candidates.json` and can be adjudicated directly alongside the 33 decomposed zero-hint records above (`33 + 35 = 68`).",
    "",
    "| `scfId` | Authored Label | Body System | MONDO Hints | Crosswalk ICD-10-CM Status |",
    "| --- | --- | --- | ---: | --- |",
  );

  for (const h of doc.publishedNoExactWithExistingHints) {
    md.push(
      `| \`${h.scfId}\` | ${h.authoredLabel} | ${h.bodySystem} | ${h.mondoHintCount} | \`${h.crosswalkIcd10Status}\` |`,
    );
  }

  md.push(
    "",
    "## Reproducible Offline Verification",
    "",
    "```sh",
    "node scripts/automation/mondo-zero-hint-classifier.mjs --check",
    "node --test tests/mondo-zero-hint-classifier.test.mjs",
    "```",
    "",
  );

  return {
    "MONDO-ZERO-HINT-TRIAGE-REPORT.md": md.join("\n"),
    "mondo-zero-hint-triage.csv": csvLines.join("\n") + "\n",
    "mondo-zero-hint-triage.json": JSON.stringify(doc, null, 2) + "\n",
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
    console.log(
      JSON.stringify({
        result: "MONDO_ZERO_HINT_TRIAGE_GENERATED",
        triageSha256: doc.triageSha256,
        zeroHintClassified: doc.summary.zeroHintExceptionsClassified,
        publishedNoExactTotal: doc.summary.publishedNoExactTotal,
        publishedZeroHint: doc.summary.publishedZeroHintPriorityCount,
        publishedWithHints: doc.summary.publishedWithExistingHintsCount,
        decomposedExactIcd10Matches: doc.summary.zeroHintWithDecomposedExactIcd10Match,
        terminologyApproval: doc.terminologyApproval,
      }),
    );
    return;
  }
  if (arg === "--check") {
    const doc = checkArtifacts();
    console.log(
      JSON.stringify({
        result: "MONDO_ZERO_HINT_TRIAGE_EXACT_BYTE_PARITY",
        triageSha256: doc.triageSha256,
        zeroHintClassified: doc.summary.zeroHintExceptionsClassified,
        publishedNoExactTotal: doc.summary.publishedNoExactTotal,
        terminologyApproval: doc.terminologyApproval,
      }),
    );
    return;
  }
  throw new Error(`Unsupported mode "${arg}". Use --build or --check.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main();
}
