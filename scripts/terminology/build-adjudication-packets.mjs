#!/usr/bin/env node
/**
 * Phase 1 Step 4.3 — deterministic, fully offline terminology-adjudication
 * packet builder.
 *
 *   node scripts/terminology/build-adjudication-packets.mjs
 *   node scripts/terminology/build-adjudication-packets.mjs --check
 *   node scripts/terminology/build-adjudication-packets.mjs --out <dir>
 *
 * What this produces is review input, not a mapping. Step 4 emitted the
 * crosswalk (`data/terminology/crosswalk/`): 819 identities, each with unreviewed
 * MONDO and ICD-10-CM lexical candidates and an empty SNOMED CT US block. Step
 * 4.3 partitions those same 819 identities into six mutually exclusive review
 * priority tiers and chunks them into bounded packets a human terminology reviewer
 * can actually work through, plus Markdown worksheets for the quarantine holds and
 * the ambiguous cohorts.
 *
 *   P0-quarantine-hold              the 3 quarantined pointers
 *   P1-dual-ambiguous               both systems ambiguous
 *   P2-icd10cm-ambiguous            ICD-10-CM ambiguous only
 *   P3-mondo-ambiguous              MONDO ambiguous only
 *   P4-unique-candidate-review      exactly one lexical candidate somewhere
 *   P5-no-exact-match-de-novo       no exact match in either system
 *
 * Quarantine is resolved first, so the ambiguous totals are verified across ALL
 * tiers rather than assumed: every figure is computed from the pinned crosswalk and
 * asserted, never reported from a guess.
 *
 * Nothing here approves anything. Every packet, every item and the manifest carry
 * `terminologyApproval: "NOT_GRANTED"`, `clinicalApproval: "NOT_GRANTED"`,
 * `automatedMedicalApprovals: 0`, `reviewStatus: "TERMINOLOGY_REVIEW_REQUIRED"`,
 * `runtimeEligible: false` and `reviewerDecision: null`. A reviewer decision is
 * intake for a future human act; the validator
 * (`src/lib/terminology/adjudication-validator.ts`) rejects any self-asserted
 * decision, because `GOVERNED_TERMINOLOGY_REVIEWERS` is empty.
 *
 * Zero network calls, zero clock reads (`Date.now` / `new Date()`), zero
 * environment reads and zero third-party imports: only `node:crypto`, `node:fs`,
 * `node:path` and `node:url`. Candidate codes are copied verbatim from the pinned
 * `crosswalk-registry.json`; this builder contains no code table and mints nothing.
 * SNOMED CT US Edition stays structurally empty — `PENDING_LICENSED_SOURCE_INGESTION`
 * with `RESTRICTED_NO_GIT_REDISTRIBUTION` and zero candidates — because the
 * repository may not redistribute that licensed release.
 *
 * Writes are limited to `data/terminology/adjudication-packets/` (or `--out`).
 * `--check` writes nothing at all: it regenerates every JSON packet, every Markdown
 * worksheet, the review index and the manifest in memory, compares them
 * byte-for-byte against disk, and rejects any undeclared file sitting in the output
 * tree. `data/conditions/`, `data/knowledge-base/`, `data/regulatory/`,
 * `data/terminology/crosswalk/`, `docs/master-condition-queue.*`,
 * `scripts/automation/fixtures/`, `package.json` and `package-lock.json` are never
 * touched.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = resolve(import.meta.dirname, "..", "..");
const CROSSWALK_DIR = join(ROOT, "data", "terminology", "crosswalk");
const QUEUE_JSON_PATH = join(ROOT, "docs", "master-condition-queue.json");
const DEFAULT_OUT_DIR = join(ROOT, "data", "terminology", "adjudication-packets");

export const FORMAT_VERSION = 1;
export const GENERATOR = "scripts/terminology/build-adjudication-packets.mjs";
export const PLAN_BLOCK = Object.freeze({
  document: "SCF-Lighthouse-Master-Plan.md",
  phase: 1,
  step: "4.3",
});

export const PACKETS_SUBDIR = "packets";
export const WORKSHEETS_SUBDIR = "worksheets";
export const MANIFEST_NAME = "packet-manifest.json";
export const REVIEW_INDEX_NAME = "REVIEW-INDEX.md";
/** Reviewer workload bound: no packet carries more items than this. */
export const PACKET_RECORD_CAP = 50;

/**
 * Pinned inputs. Every digest here is re-derived from the bytes on disk before a
 * single packet is built, and the crosswalk manifest's own claims are checked
 * against those bytes as well — a self-asserted digest is a claim, not evidence.
 * If a pinned input legitimately changes, the pin changes in the same reviewed diff.
 */
export const PINNED_INPUTS = Object.freeze({
  crosswalkManifest: {
    path: "data/terminology/crosswalk/manifest.json",
    sha256: "8380f0c820be28ee83156573511860ea88df9b63677cd3352ce6495f44822826",
  },
  crosswalkRegistry: {
    path: "data/terminology/crosswalk/crosswalk-registry.json",
    sha256: "c3a5f25e86d3b18ec6249ba99c1ad2d64ae7eb3babdba71a1202d772d83ec7a1",
  },
  crosswalkSourceProvenance: {
    path: "data/terminology/crosswalk/source-provenance.json",
    sha256: "28ab7f4cd83dc76db97d0f12e1baade447d2eda3f220660c76b9747587cbffa9",
  },
  masterConditionQueue: {
    path: "docs/master-condition-queue.json",
    sha256: "2ef4816be1bbcfd02ec09180e51c7903d169637cdc94362ced456cda97fdae4f",
  },
});


/** Pinned reconciliation figures, asserted on every run. */
export const EXPECTED = Object.freeze({
  totalIdentities: 819,
  quarantinedPointers: 3,
  activeIdentities: 816,
  icd10cmAmbiguous: 83,
  mondoAmbiguous: 51,
  grantedApprovals: 0,
  recordedReviewerDecisions: 0,
  runtimeEligibleRecords: 0,
  snomedCtUsCandidateLinks: 0,
});

export const TIERS = Object.freeze([
  Object.freeze({ tier: "P0-quarantine-hold", filePrefix: "p0-quarantine-hold", worksheet: true }),
  Object.freeze({ tier: "P1-dual-ambiguous", filePrefix: "p1-dual-ambiguous", worksheet: true }),
  Object.freeze({ tier: "P2-icd10cm-ambiguous", filePrefix: "p2-icd10cm-ambiguous", worksheet: true }),
  Object.freeze({ tier: "P3-mondo-ambiguous", filePrefix: "p3-mondo-ambiguous", worksheet: true }),
  Object.freeze({ tier: "P4-unique-candidate-review", filePrefix: "p4-unique-candidate-review", worksheet: false }),
  Object.freeze({ tier: "P5-no-exact-match-de-novo", filePrefix: "p5-no-exact-match-de-novo", worksheet: false }),
]);

/**
 * The only action a quarantined pointer may ever be given: hold it. Every active
 * identity gets the full reviewer vocabulary, and nothing outside this vocabulary
 * is representable — there is no "auto-approve" action to reach for.
 */
export const QUARANTINE_ALLOWED_ACTIONS = Object.freeze(["HOLD_QUARANTINED_POINTER"]);
export const ACTIVE_ALLOWED_ACTIONS = Object.freeze([
  "ACCEPT_CANDIDATE",
  "ACCEPT_SUBSET",
  "ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE",
  "REJECT_ALL_CANDIDATES_NO_EQUIVALENT",
  "DEFER_TO_CLINICAL_SPECIALIST",
]);

export const RISK_FLAGS = Object.freeze([
  "QUARANTINED_POINTER_DO_NOT_APPROVE",
  "ICD10CM_AMBIGUOUS_MULTI_CANDIDATE",
  "MONDO_AMBIGUOUS_MULTI_CANDIDATE",
  "ICD10CM_HEADER_ONLY",
  "ICD10CM_HEADER_AND_BILLABLE_MIX",
  "ICD10CM_ALIAS_ONLY_MATCH",
  "ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL",
  "CROSS_SYSTEM_MATCH_ASYMMETRY",
  "PUBLISHED_CONDITION_PRIORITY",
  "SNOMED_CT_PENDING_UMLS_INGESTION",
]);

/** Byte-wise (C locale) ordering, never locale-aware. */
const compareByte = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
/** The one serialization rule the builder, `--check` and the TS validator share. */
const canonicalText = (value) => `${JSON.stringify(value, null, 2)}\n`;

const MONDO_AMBIGUOUS = "AMBIGUOUS_LEXICAL_CANDIDATES";
const ICD10CM_AMBIGUOUS = "AMBIGUOUS_LEXICAL_CANDIDATES";
const UNIQUE_REVIEW = "UNIQUE_LEXICAL_CANDIDATE_REVIEW";
const MONDO_NO_EXACT = "NO_EXACT_ONTOLOGY_MATCH";
const ICD10CM_NO_EXACT = "NO_EXACT_ICD10CM_MATCH";
const COHORT_RANK = Object.freeze({ published: 0, draft: 1, no_suggestion: 2 });
/**
 * A congenital Q-chapter code paired with an "acquired" label is the trap this
 * step exists to surface: `Q70` is a congenital syndactyly code, and accepting it
 * for "Acquired syndactyly" is a clinical error, not a lexical one.
 */
const ACQUIRED_LABEL_PATTERN = /(?:^|[-_\s])acquired(?:$|[-_\s])/i;
/** SNOMED CT US Edition is stated as absent, in exactly one shape, everywhere. */
const SNOMED_BLOCK = Object.freeze({
  sourceStatus: "PENDING_LICENSED_SOURCE_INGESTION",
  redistributionPolicy: "RESTRICTED_NO_GIT_REDISTRIBUTION",
  candidateCount: 0,
  candidates: Object.freeze([]),
});
const PHI_PATTERNS = Object.freeze([
  { name: "FHIR_PATIENT_REFERENCE", pattern: /Patient\// },
  { name: "SSN_SHAPED_VALUE", pattern: /\b\d{3}-\d{2}-\d{4}\b/ },
  { name: "EMAIL_ADDRESS", pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/ },
]);

/* ─── Inputs ─────────────────────────────────────────────────────────────── */

/** Reads the committed inputs. Split out so a test can inject tampered bytes. */
export function defaultInputs() {
  return {
    crosswalkManifestJson: readFileSync(join(CROSSWALK_DIR, "manifest.json"), "utf8"),
    crosswalkRegistryJson: readFileSync(join(CROSSWALK_DIR, "crosswalk-registry.json"), "utf8"),
    crosswalkSourceProvenanceJson: readFileSync(join(CROSSWALK_DIR, "source-provenance.json"), "utf8"),
    masterConditionQueueJson: readFileSync(QUEUE_JSON_PATH, "utf8"),
  };
}

function digestOf(label, text, expected) {
  const actual = sha256(text);
  if (actual !== expected) {
    throw new Error(`FAIL CLOSED: ${label} SHA-256 is ${actual}, not the pinned ${expected}.`);
  }
  return actual;
}

/**
 * Fail-closed input verification. The crosswalk manifest is checked against its
 * own pin, and every artifact digest the manifest publishes is re-derived from the
 * bytes it names — the manifest's claim is tested, not trusted. A crosswalk that
 * drifted from the one this packet set was cut from is a defect, not a variant.
 */
function verifyPinnedInputs(inputs) {
  const pins = PINNED_INPUTS;
  const crosswalkManifestText = digestOf(pins.crosswalkManifest.path, inputs.crosswalkManifestJson, pins.crosswalkManifest.sha256);
  const crosswalkManifest = JSON.parse(inputs.crosswalkManifestJson);
  if (crosswalkManifest.artifact !== "terminology-crosswalk-manifest") {
    throw new Error(`FAIL CLOSED: input artifact is "${crosswalkManifest.artifact}", not "terminology-crosswalk-manifest".`);
  }
  if (crosswalkManifest.formatVersion !== FORMAT_VERSION) {
    throw new Error(`FAIL CLOSED: crosswalk manifest formatVersion is ${crosswalkManifest.formatVersion}, expected ${FORMAT_VERSION}.`);
  }
  if (crosswalkManifest.terminologyApproval !== "NOT_GRANTED" || crosswalkManifest.clinicalApproval !== "NOT_GRANTED") {
    throw new Error("FAIL CLOSED: the Step 4 crosswalk manifest claims an approval it does not hold.");
  }
  if (crosswalkManifest.automatedMedicalApprovals !== 0 || crosswalkManifest.runtimeEligible !== false) {
    throw new Error("FAIL CLOSED: the Step 4 crosswalk manifest reports a nonzero medical approval or a runtime-eligible record.");
  }
  const manifestCounts = crosswalkManifest.counts ?? {};
  if (manifestCounts.totalIdentities !== EXPECTED.totalIdentities
    || manifestCounts.quarantinedPointers !== EXPECTED.quarantinedPointers
    || manifestCounts.activeCatalogIdentities !== EXPECTED.activeIdentities) {
    throw new Error(`FAIL CLOSED: the crosswalk manifest counts (${manifestCounts.totalIdentities}/${manifestCounts.quarantinedPointers}/${manifestCounts.activeCatalogIdentities}) do not match the pinned 819/3/816.`);
  }
  if ((manifestCounts.icd10cmAuditStatus?.AMBIGUOUS_LEXICAL_CANDIDATES ?? -1) !== EXPECTED.icd10cmAmbiguous
    || (manifestCounts.mondoAuditStatus?.AMBIGUOUS_LEXICAL_CANDIDATES ?? -1) !== EXPECTED.mondoAmbiguous) {
    throw new Error("FAIL CLOSED: the crosswalk manifest does not publish the pinned 83 ICD-10-CM and 51 MONDO ambiguous cohorts.");
  }
  if (manifestCounts.snomedCtUsCandidateLinks !== 0
    || manifestCounts.grantedTerminologyOrClinicalApprovals !== 0
    || manifestCounts.recordedReviewerDecisions !== 0
    || manifestCounts.runtimeEligibleRecords !== 0) {
    throw new Error("FAIL CLOSED: the crosswalk manifest reports SNOMED CT candidates, granted approvals or reviewer decisions.");
  }

  const crosswalkRegistryText = digestOf(pins.crosswalkRegistry.path, inputs.crosswalkRegistryJson, pins.crosswalkRegistry.sha256);
  const crosswalkRegistry = JSON.parse(inputs.crosswalkRegistryJson);
  const registryArtifact = crosswalkManifest.artifacts?.["crosswalk-registry.json"] ?? {};
  if (registryArtifact.sha256 !== crosswalkRegistryText || crosswalkManifest.outputDigests?.["crosswalk-registry.json"] !== crosswalkRegistryText) {
    throw new Error("FAIL CLOSED: crosswalk-registry.json bytes do not match the digest the crosswalk manifest publishes.");
  }
  if (registryArtifact.entries !== EXPECTED.totalIdentities) {
    throw new Error(`FAIL CLOSED: the crosswalk manifest pins ${registryArtifact.entries} registry entries, expected ${EXPECTED.totalIdentities}.`);
  }
  if (!Array.isArray(crosswalkRegistry.records) || crosswalkRegistry.records.length !== EXPECTED.totalIdentities) {
    throw new Error(`FAIL CLOSED: crosswalk-registry.json carries ${crosswalkRegistry.records?.length ?? "no"} records, expected ${EXPECTED.totalIdentities}.`);
  }

  const registryIds = crosswalkRegistry.records.map((record) => record.scf_id);
  if (new Set(registryIds).size !== registryIds.length) {
    throw new Error("FAIL CLOSED: crosswalk-registry.json carries a duplicate scf_id.");
  }
  if (JSON.stringify(registryIds) !== JSON.stringify([...registryIds].sort(compareByte))) {
    throw new Error("FAIL CLOSED: crosswalk-registry.json is not sorted by scf_id in byte order.");
  }

  const provenanceText = digestOf(pins.crosswalkSourceProvenance.path, inputs.crosswalkSourceProvenanceJson, pins.crosswalkSourceProvenance.sha256);
  const sourceProvenance = JSON.parse(inputs.crosswalkSourceProvenanceJson);
  const provenanceArtifact = crosswalkManifest.artifacts?.["source-provenance.json"] ?? {};
  if (provenanceArtifact.sha256 !== provenanceText || crosswalkManifest.outputDigests?.["source-provenance.json"] !== provenanceText) {
    throw new Error("FAIL CLOSED: source-provenance.json bytes do not match the digest the crosswalk manifest publishes.");
  }
  const authorities = sourceProvenance.authorities ?? [];
  const authorityByName = new Map(authorities.map((entry) => [entry.terminology, entry]));
  if (authorities.length !== 3 || !authorityByName.get("MONDO") || !authorityByName.get("ICD10CM")) {
    throw new Error("FAIL CLOSED: source-provenance.json must state MONDO, ICD10CM and SNOMED_CT_US.");
  }
  const snomedAuthority = authorityByName.get("SNOMED_CT_US");
  if (!snomedAuthority
    || snomedAuthority.sourceStatus !== "PENDING_LICENSED_SOURCE_INGESTION"
    || snomedAuthority.redistributionPolicy !== "RESTRICTED_NO_GIT_REDISTRIBUTION"
    || snomedAuthority.candidateCount !== 0
    || (snomedAuthority.committedFiles?.length ?? 0) !== 0) {
    throw new Error("FAIL CLOSED: SNOMED CT US Edition must stay PENDING_LICENSED_SOURCE_INGESTION with RESTRICTED_NO_GIT_REDISTRIBUTION and zero candidates and zero committed files.");
  }
  if (sourceProvenance.terminologyApproval !== "NOT_GRANTED" || sourceProvenance.clinicalApproval !== "NOT_GRANTED" || sourceProvenance.runtimeEligible !== false) {
    throw new Error("FAIL CLOSED: the crosswalk source provenance claims an approval or runtime eligibility.");
  }

  /* Every crosswalk record this packet set quotes must itself still be unapproved. */
  for (const record of crosswalkRegistry.records) {
    if (record.terminologyApproval !== "NOT_GRANTED" || record.clinicalApproval !== "NOT_GRANTED") {
      throw new Error(`FAIL CLOSED: crosswalk record ${record.scf_id} carries a granted approval.`);
    }
    if (record.runtimeEligible !== false || record.reviewerDecision !== null) {
      throw new Error(`FAIL CLOSED: crosswalk record ${record.scf_id} is runtime-eligible or carries a reviewer decision.`);
    }
    const systems = record.systems ?? {};
    for (const name of ["mondo", "icd10cm"]) {
      const block = systems[name];
      if (!block || !Array.isArray(block.candidates) || block.candidateCount !== block.candidates.length) {
        throw new Error(`FAIL CLOSED: crosswalk record ${record.scf_id} ${name} block disagrees with its own candidate count.`);
      }
    }
    const snomed = systems.snomedCtUs;
    if (!snomed || snomed.sourceStatus !== "PENDING_LICENSED_SOURCE_INGESTION" || snomed.candidateCount !== 0 || (snomed.candidates?.length ?? 0) !== 0) {
      throw new Error(`FAIL CLOSED: crosswalk record ${record.scf_id} carries a SNOMED CT source state or candidate while the authority is unpinned.`);
    }
  }

  const queueText = digestOf(pins.masterConditionQueue.path, inputs.masterConditionQueueJson, pins.masterConditionQueue.sha256);
  const queue = JSON.parse(inputs.masterConditionQueueJson);
  if (queue.artifact !== "master-condition-queue") {
    throw new Error(`FAIL CLOSED: input artifact is "${queue.artifact}", not "master-condition-queue".`);
  }
  if (queue.rowCount !== EXPECTED.totalIdentities || !Array.isArray(queue.rows) || queue.rows.length !== EXPECTED.totalIdentities) {
    throw new Error(`FAIL CLOSED: the master condition queue carries ${queue.rows?.length ?? "no"} rows / rowCount ${queue.rowCount}, expected ${EXPECTED.totalIdentities}.`);
  }
  if (queue.clinicalApproval !== "NOT_GRANTED" || queue.automatedMedicalApprovals !== 0) {
    throw new Error("FAIL CLOSED: the Step 3 queue does not report clinicalApproval NOT_GRANTED with zero automated medical approvals.");
  }
  const queueClaim = crosswalkManifest.inputs?.masterConditionQueue ?? {};
  if (queueClaim.sha256 !== queueText || crosswalkManifest.inputDigests?.masterConditionQueue !== queueText) {
    throw new Error("FAIL CLOSED: docs/master-condition-queue.json bytes do not match the digest the crosswalk manifest pins.");
  }
  if (queueClaim.rowCount !== queue.rowCount) {
    throw new Error(`FAIL CLOSED: the crosswalk manifest pins ${queueClaim.rowCount} queue rows but the queue carries ${queue.rowCount}.`);
  }
  const queueIds = queue.rows.map((row) => row.scf_id);
  if (new Set(queueIds).size !== queueIds.length) {
    throw new Error("FAIL CLOSED: the master condition queue carries a duplicate scf_id.");
  }
  if (JSON.stringify([...queueIds].sort(compareByte)) !== JSON.stringify(registryIds)) {
    throw new Error("FAIL CLOSED: the master condition queue and the crosswalk registry are not the same 1:1 set of catalog identities.");
  }

  return {
    crosswalkManifest,
    crosswalkRegistry,
    sourceProvenance,
    authorityByName,
    queue,
    digests: {
      crosswalkManifest: crosswalkManifestText,
      crosswalkRegistry: crosswalkRegistryText,
      crosswalkSourceProvenance: provenanceText,
      masterConditionQueue: queueText,
    },
  };
}


/* ─── Tier partition ─────────────────────────────────────────────────────── */

/**
 * One tier per identity, decided in tier order so the tiers are mutually exclusive
 * by construction. Quarantine is resolved before anything else: a quarantined
 * pointer is never a review candidate, whatever its audit statuses say. An identity
 * that fits no tier is a defect and stops the build rather than being dropped.
 */
export function tierOf(record) {
  if (record.isQuarantinedPointer) return "P0-quarantine-hold";
  const mondo = record.systems.mondo.auditStatus;
  const icd10cm = record.systems.icd10cm.auditStatus;
  if (icd10cm === ICD10CM_AMBIGUOUS && mondo === MONDO_AMBIGUOUS) return "P1-dual-ambiguous";
  if (icd10cm === ICD10CM_AMBIGUOUS) return "P2-icd10cm-ambiguous";
  if (mondo === MONDO_AMBIGUOUS) return "P3-mondo-ambiguous";
  if (mondo === UNIQUE_REVIEW || icd10cm === UNIQUE_REVIEW) return "P4-unique-candidate-review";
  if (mondo === MONDO_NO_EXACT && icd10cm === ICD10CM_NO_EXACT) return "P5-no-exact-match-de-novo";
  throw new Error(`FAIL CLOSED: ${record.scf_id} (${mondo} / ${icd10cm}) fits no adjudication tier.`);
}

/**
 * Structural risk flags. Each one is derived only from shapes already pinned in the
 * crosswalk and the Step 3 queue — no model, no similarity score, no judgement call.
 */
export function riskFlagsFor(row, record) {
  const flags = new Set();
  const mondo = record.systems.mondo;
  const icd10cm = record.systems.icd10cm;
  const candidates = icd10cm.candidates;
  if (record.isQuarantinedPointer) flags.add("QUARANTINED_POINTER_DO_NOT_APPROVE");
  else flags.add("SNOMED_CT_PENDING_UMLS_INGESTION");
  if (icd10cm.candidateCount > 1) flags.add("ICD10CM_AMBIGUOUS_MULTI_CANDIDATE");
  if (mondo.candidateCount > 1) flags.add("MONDO_AMBIGUOUS_MULTI_CANDIDATE");
  if (candidates.length > 0 && candidates.every((candidate) => candidate.isHeader === true)) flags.add("ICD10CM_HEADER_ONLY");
  if (candidates.some((candidate) => candidate.isHeader === true) && candidates.some((candidate) => candidate.billable === true)) {
    flags.add("ICD10CM_HEADER_AND_BILLABLE_MIX");
  }
  if (candidates.length > 0 && candidates.every((candidate) => typeof candidate.rule === "string" && candidate.rule.startsWith("EXACT_ALIAS"))) {
    flags.add("ICD10CM_ALIAS_ONLY_MATCH");
  }
  if (candidates.some((candidate) => candidate.code.startsWith("Q")) && ACQUIRED_LABEL_PATTERN.test(`${record.scf_id} ${record.preferred_name}`)) {
    flags.add("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL");
  }
  if ((mondo.candidateCount > 0) !== (icd10cm.candidateCount > 0)) flags.add("CROSS_SYSTEM_MATCH_ASYMMETRY");
  if (row.relationship_cohort === "published") flags.add("PUBLISHED_CONDITION_PRIORITY");
  for (const flag of flags) {
    if (!RISK_FLAGS.includes(flag)) throw new Error(`FAIL CLOSED: ${record.scf_id} produced the undeclared risk flag ${flag}.`);
  }
  return [...flags].sort(compareByte);
}

/** The published-cohort-first, trap-first, then deterministic byte ordering. */
function compareItems(a, b) {
  const cohortOrder = COHORT_RANK[a.relationship_cohort] - COHORT_RANK[b.relationship_cohort];
  if (cohortOrder !== 0) return cohortOrder;
  const trapA = a.riskFlags.includes("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL") ? 0 : 1;
  const trapB = b.riskFlags.includes("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL") ? 0 : 1;
  if (trapA !== trapB) return trapA - trapB;
  if (a.riskFlags.length !== b.riskFlags.length) return b.riskFlags.length - a.riskFlags.length;
  const bodySystem = compareByte(a.body_system, b.body_system);
  if (bodySystem !== 0) return bodySystem;
  return compareByte(a.scf_id, b.scf_id);
}

/**
 * One packet item per identity: only the fields a reviewer needs, every candidate
 * copied verbatim from the pinned crosswalk record so the packet can be checked
 * against that record byte-for-byte.
 */
function buildItems(verified) {
  const rowById = new Map(verified.queue.rows.map((row) => [row.scf_id, row]));
  const items = [];
  for (const record of verified.crosswalkRegistry.records) {
    const row = rowById.get(record.scf_id);
    if (row === undefined) throw new Error(`FAIL CLOSED: crosswalk record ${record.scf_id} has no master-condition-queue row.`);
    if (!(row.relationship_cohort in COHORT_RANK)) {
      throw new Error(`FAIL CLOSED: ${record.scf_id} carries the unknown relationship cohort "${row.relationship_cohort}".`);
    }
    for (const [field, value] of [["aliases", row.aliases], ["va_diagnostic_codes", row.va_diagnostic_codes]]) {
      if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) {
        throw new Error(`FAIL CLOSED: ${record.scf_id} carries a non-string ${field} array in the queue.`);
      }
    }
    items.push({
      scf_id: record.scf_id,
      preferred_name: record.preferred_name,
      aliases: [...row.aliases],
      body_system: record.body_system,
      catalog_file: record.catalog_file,
      relationship_cohort: row.relationship_cohort,
      publication_status: row.publication_status,
      va_diagnostic_codes: [...row.va_diagnostic_codes],
      isQuarantinedPointer: record.isQuarantinedPointer,
      quarantinePointerFor: record.quarantinePointerFor,
      priorityTier: tierOf(record),
      riskFlags: riskFlagsFor(row, record),
      allowedActions: record.isQuarantinedPointer ? [...QUARANTINE_ALLOWED_ACTIONS] : [...ACTIVE_ALLOWED_ACTIONS],
      mondo: {
        auditStatus: record.systems.mondo.auditStatus,
        candidateCount: record.systems.mondo.candidateCount,
        candidates: record.systems.mondo.candidates,
      },
      icd10cm: {
        auditStatus: record.systems.icd10cm.auditStatus,
        candidateCount: record.systems.icd10cm.candidateCount,
        candidates: record.systems.icd10cm.candidates,
      },
      snomedCtUs: { ...SNOMED_BLOCK, candidates: [] },
      terminologyApproval: "NOT_GRANTED",
      clinicalApproval: "NOT_GRANTED",
      runtimeEligible: false,
      reviewStatus: "TERMINOLOGY_REVIEW_REQUIRED",
      reviewerDecision: null,
    });
  }
  return items;
}

/* ─── Packets, worksheets and the review index ───────────────────────────── */

function chunkItems(items) {
  const chunks = [];
  for (let offset = 0; offset < items.length; offset += PACKET_RECORD_CAP) {
    chunks.push(items.slice(offset, offset + PACKET_RECORD_CAP));
  }
  return chunks;
}

function packetIdFor(prefix, index) {
  return `${prefix}-${String(index + 1).padStart(2, "0")}`;
}

function buildPackets(verified, items) {
  const packets = [];
  for (const tierDefinition of TIERS) {
    const tierItems = items.filter((item) => item.priorityTier === tierDefinition.tier).sort(compareItems);
    const chunks = chunkItems(tierItems);
    chunks.forEach((chunk, index) => {
      const packetId = packetIdFor(tierDefinition.filePrefix, index);
      packets.push({
        formatVersion: FORMAT_VERSION,
        artifact: "terminology-adjudication-packet",
        plan: { ...PLAN_BLOCK },
        generator: GENERATOR,
        packetId,
        tier: tierDefinition.tier,
        tierPacketIndex: index + 1,
        tierPacketTotal: chunks.length,
        recordCount: chunk.length,
        publishedCount: chunk.filter((item) => item.relationship_cohort === "published").length,
        inputDigests: { ...verified.digests },
        items: chunk,
        terminologyApproval: "NOT_GRANTED",
        clinicalApproval: "NOT_GRANTED",
        reviewStatus: "TERMINOLOGY_REVIEW_REQUIRED",
        runtimeEligible: false,
        recordedReviewerDecisions: 0,
      });
    });
  }

  return packets;
}

/** Markdown cell text: pipes and newlines are escaped so a table cannot break. */
function cell(value) {
  return String(value).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

const bulletList = (values) => (values.length > 0 ? values.map((value) => `\`${value}\``).join(", ") : "none");

function worksheetItemSection(item) {
  const lines = [];
  lines.push(`## \`${item.scf_id}\` — ${cell(item.preferred_name)}`);
  lines.push("");
  lines.push("| Field | Value |");
  lines.push("|---|---|");
  lines.push(`| Tier | \`${item.priorityTier}\` |`);
  lines.push(`| Cohort / publication status | \`${item.relationship_cohort}\` / \`${item.publication_status}\` |`);
  lines.push(`| Body system | ${cell(item.body_system)} |`);
  lines.push(`| Catalog file | \`${item.catalog_file}\` |`);
  lines.push(`| Aliases | ${bulletList(item.aliases)} |`);
  lines.push(`| VA diagnostic codes | ${bulletList(item.va_diagnostic_codes)} |`);
  lines.push(`| Quarantined pointer | ${item.isQuarantinedPointer ? `yes — points at \`${item.quarantinePointerFor}\`` : "no"} |`);
  lines.push(`| Risk flags | ${bulletList(item.riskFlags)} |`);
  lines.push(`| Terminology / clinical approval | \`NOT_GRANTED\` / \`NOT_GRANTED\` |`);
  lines.push(`| Runtime eligible | \`false\` |`);
  lines.push("");
  lines.push(`### MONDO candidates — \`${item.mondo.auditStatus}\` (${item.mondo.candidateCount})`);
  lines.push("");
  if (item.mondo.candidates.length === 0) {
    lines.push("No MONDO candidate.");
  } else {
    lines.push("| Concept id | Match rule | Matched term | Mapping precision |");
    lines.push("|---|---|---|---|");
    for (const candidate of item.mondo.candidates) {
      lines.push(`| \`${candidate.conceptId}\` | \`${candidate.rule}\` | ${cell(candidate.matchedTerm)} | \`${candidate.mappingPrecision}\` |`);
    }
  }
  lines.push("");
  lines.push(`### ICD-10-CM candidates — \`${item.icd10cm.auditStatus}\` (${item.icd10cm.candidateCount})`);
  lines.push("");
  if (item.icd10cm.candidates.length === 0) {
    lines.push("No ICD-10-CM candidate.");
  } else {
    lines.push("| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |");
    lines.push("|---|---|---|---|---|---|");
    for (const candidate of item.icd10cm.candidates) {
      const rowType = candidate.isHeader ? "header" : "billable";
      lines.push(`| \`${candidate.code}\` | ${rowType} | ${candidate.orderNumber} | ${cell(candidate.longDescription)} | \`${candidate.rule}\` | ${cell(candidate.matchedTerm)} |`);
    }
  }
  lines.push("");
  lines.push("### SNOMED CT US Edition");
  lines.push("");
  lines.push(`\`${item.snomedCtUs.sourceStatus}\` — \`${item.snomedCtUs.redistributionPolicy}\` — 0 candidates.`);
  lines.push("");
  lines.push("### Allowed actions");
  lines.push("");
  for (const action of item.allowedActions) lines.push(`- \`${action}\``);
  lines.push("");
  lines.push("### Reviewer decision — blank intake slot");
  lines.push("");
  lines.push("Nothing here is a decision. Check exactly one box, name yourself, and date it");
  lines.push("only if you are a governed terminology reviewer enrolled by its own reviewed");
  lines.push("change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded");
  lines.push("in this packet can be accepted by the validator.");
  lines.push("");
  for (const action of item.allowedActions) lines.push(`- [ ] \`${action}\``);
  lines.push("");
  lines.push("- System (MONDO or ICD10CM): ____________________");
  lines.push("- Selected codes: ____________________");
  lines.push("- Pinned source release: ____________________");
  lines.push("- Reviewer id: ____________________");
  lines.push("- Review date (YYYY-MM-DD): ____________________");
  lines.push("- Rationale: ____________________");
  lines.push("");
  return lines;
}

export function worksheetText(packet) {
  const lines = [];
  lines.push(`# Terminology adjudication worksheet — ${packet.packetId}`);
  lines.push("");
  lines.push(`Phase 1 Step 4.3 · tier \`${packet.tier}\` · packet ${packet.tierPacketIndex} of ${packet.tierPacketTotal} · ${packet.recordCount} item(s).`);
  lines.push("");
  lines.push(`Grounded in \`data/terminology/crosswalk/crosswalk-registry.json\` (SHA-256 \`${packet.inputDigests.crosswalkRegistry}\`);`);
  lines.push("every candidate on this page is copied verbatim from that registry, and the packet");
  lines.push(`JSON \`data/terminology/adjudication-packets/packets/${packet.packetId}.json\` is the machine-readable form of it.`);
  lines.push("");
  lines.push("**Nothing on this page is approved.** Terminology approval and clinical approval are");
  lines.push("`NOT_GRANTED` for every item, `automatedMedicalApprovals` is `0`, `reviewStatus` is");
  lines.push("`TERMINOLOGY_REVIEW_REQUIRED` and `runtimeEligible` is `false`.");
  lines.push("");
  for (const item of packet.items) lines.push(...worksheetItemSection(item));
  return `${lines.join("\n")}\n`;
}


/* ─── Review index ───────────────────────────────────────────────────────── */

export function reviewIndexText({ packets, tierCounts, riskFlagCounts, counts, digests }) {
  const lines = [];
  lines.push("# Terminology adjudication packets — review index");
  lines.push("");
  lines.push("Phase 1 Step 4.3 deterministic review queue cut from the Step 4 crosswalk.");
  lines.push("Generated by `scripts/terminology/build-adjudication-packets.mjs` with zero network,");
  lines.push("zero clock reads, zero environment reads and zero third-party imports.");
  lines.push("");
  lines.push("**Nothing is approved.** `terminologyApproval` and `clinicalApproval` are `NOT_GRANTED`");
  lines.push("on every packet, item and manifest; `automatedMedicalApprovals` is `0`; `reviewStatus` is");
  lines.push("`TERMINOLOGY_REVIEW_REQUIRED`; `runtimeEligible` is `false`; `reviewerDecision` is `null`.");
  lines.push("");
  lines.push("Inputs (SHA-256, re-derived on every run):");
  lines.push("");
  lines.push("| Input | SHA-256 |");
  lines.push("|---|---|");
  lines.push(`| \`data/terminology/crosswalk/manifest.json\` | \`${digests.crosswalkManifest}\` |`);
  lines.push(`| \`data/terminology/crosswalk/crosswalk-registry.json\` | \`${digests.crosswalkRegistry}\` |`);
  lines.push(`| \`data/terminology/crosswalk/source-provenance.json\` | \`${digests.crosswalkSourceProvenance}\` |`);
  lines.push(`| \`docs/master-condition-queue.json\` | \`${digests.masterConditionQueue}\` |`);
  lines.push("");
  lines.push("## Tiers");
  lines.push("");
  const tierMeaning = {
    "P0-quarantine-hold": "quarantined pointer identities — hold only, never approve",
    "P1-dual-ambiguous": "ambiguous lexical candidates in both MONDO and ICD-10-CM",
    "P2-icd10cm-ambiguous": "ambiguous lexical candidates in ICD-10-CM",
    "P3-mondo-ambiguous": "ambiguous lexical candidates in MONDO",
    "P4-unique-candidate-review": "exactly one lexical candidate in MONDO or ICD-10-CM",
    "P5-no-exact-match-de-novo": "no exact match in either system — de-novo research",
  };
  lines.push("| Tier | Identities | Packets | Worksheets | Meaning |");
  lines.push("|---|---|---|---|---|");
  for (const tierDefinition of TIERS) {
    const tierPackets = packets.filter((packet) => packet.tier === tierDefinition.tier);
    lines.push(`| \`${tierDefinition.tier}\` | ${tierCounts[tierDefinition.tier]} | ${tierPackets.length} | ${tierDefinition.worksheet ? tierPackets.length : 0} | ${tierMeaning[tierDefinition.tier]} |`);
  }
  lines.push(`| **Total** | **${counts.totalIdentities}** | **${counts.packetCount}** | ${counts.worksheetCount} | every quarantine hold and every ambiguous identity has a worksheet |`);
  lines.push("");
  lines.push("## Cohort reconciliation");
  lines.push("");
  lines.push("| Measure | Count |");
  lines.push("|---|---|");
  lines.push(`| Catalog identities | ${counts.totalIdentities} |`);
  lines.push(`| Quarantined pointers | ${counts.totalQuarantinedPointers} |`);
  lines.push(`| ICD-10-CM \`AMBIGUOUS_LEXICAL_CANDIDATES\` (all tiers) | ${counts.totalIcd10cmAmbiguous} |`);
  lines.push(`| MONDO \`AMBIGUOUS_LEXICAL_CANDIDATES\` (all tiers) | ${counts.totalMondoAmbiguous} |`);
  lines.push("| SNOMED CT US candidates | 0 |");
  lines.push("| Granted approvals | 0 |");
  lines.push("| Recorded reviewer decisions | 0 |");
  lines.push("| Runtime-eligible records | 0 |");
  lines.push("");
  lines.push("## Risk flags");
  lines.push("");
  lines.push("| Risk flag | Items |");
  lines.push("|---|---|");
  for (const flag of RISK_FLAGS) lines.push(`| \`${flag}\` | ${riskFlagCounts[flag]} |`);
  lines.push("");
  lines.push("## Packets");
  lines.push("");
  lines.push("| Packet | Tier | Items | Published cohort | JSON | Worksheet |");
  lines.push("|---|---|---|---|---|---|");
  for (const packet of packets) {
    const backed = TIERS.find((tierDefinition) => tierDefinition.tier === packet.tier)?.worksheet === true;
    lines.push(`| \`${packet.packetId}\` | \`${packet.tier}\` | ${packet.recordCount} | ${packet.publishedCount} | \`packets/${packet.packetId}.json\` | ${backed ? `worksheets/${packet.packetId}.md` : "none"} |`);
  }
  lines.push("");
  lines.push("## How to review");
  lines.push("");
  lines.push("1. Work the tiers in order: `P0-quarantine-hold`, `P1-dual-ambiguous`,");
  lines.push("   `P2-icd10cm-ambiguous`, `P3-mondo-ambiguous`, `P4-unique-candidate-review`,");
  lines.push("   `P5-no-exact-match-de-novo`. Within a tier, published-cohort identities come first,");
  lines.push("   a congenital `Q`-code paired with an acquired label comes before everything else, then");
  lines.push("   more risk flags, then body system, then `scf_id` — all in byte order.");
  lines.push("2. Read the tier worksheet, decide, and record the decision only through the intake");
  lines.push("   contract in `src/lib/terminology/adjudication-schemas.ts`: `action`, `system`,");
  lines.push("   `selectedCodes`, `pinnedSourceRelease`, `reviewerId`, `reviewedAt`, `rationale`.");
  lines.push("3. A decision counts only if `reviewerId` appears in `GOVERNED_TERMINOLOGY_REVIEWERS` in");
  lines.push("   `src/lib/terminology/crosswalk-validator.ts`. That registry is empty today, so no");
  lines.push("   decision written into a packet can be accepted. Enrolling a reviewer is its own");
  lines.push("   reviewed change with its own authority evidence digest.");
  lines.push("4. Never hand-edit a packet, worksheet or this index. Rebuild with");
  lines.push("   `node scripts/terminology/build-adjudication-packets.mjs` and verify with `--check`.");
  lines.push("5. SNOMED CT US Edition stays empty until a governed, digest-pinned UMLS ingestion route");
  lines.push("   exists. No SCTID may be typed into a packet.");
  lines.push("");
  return `${lines.join("\n")}\n`;
}

/* ─── Counts and reconciliation ──────────────────────────────────────────── */

const OUT_DIR_REL = "data/terminology/adjudication-packets";
const worksheetBackedTiers = TIERS.filter((tierDefinition) => tierDefinition.worksheet).map((tierDefinition) => tierDefinition.tier);

function computeCounts(items, packets) {
  const tierCounts = {};
  for (const tierDefinition of TIERS) {
    tierCounts[tierDefinition.tier] = items.filter((item) => item.priorityTier === tierDefinition.tier).length;
  }
  const riskFlagCounts = {};
  for (const flag of RISK_FLAGS) {
    riskFlagCounts[flag] = items.filter((item) => item.riskFlags.includes(flag)).length;
  }
  const worksheetCount = packets.filter((packet) => worksheetBackedTiers.includes(packet.tier)).length;
  return {
    totalIdentities: items.length,
    tierCounts,
    totalIcd10cmAmbiguous: items.filter((item) => item.icd10cm.auditStatus === ICD10CM_AMBIGUOUS).length,
    totalMondoAmbiguous: items.filter((item) => item.mondo.auditStatus === MONDO_AMBIGUOUS).length,
    totalQuarantinedPointers: items.filter((item) => item.isQuarantinedPointer).length,
    packetCount: packets.length,
    worksheetCount,
    maxPacketRecords: packets.reduce((max, packet) => Math.max(max, packet.recordCount), 0),
    riskFlagCounts,
    grantedApprovals: items.filter((item) => item.terminologyApproval !== "NOT_GRANTED" || item.clinicalApproval !== "NOT_GRANTED").length,
    recordedReviewerDecisions: items.filter((item) => item.reviewerDecision !== null).length,
    runtimeEligibleRecords: items.filter((item) => item.runtimeEligible !== false).length,
    snomedCtUsCandidateLinks: items.reduce((total, item) => total + item.snomedCtUs.candidates.length, 0),
  };
}

/** Verbatim grounding test: the packet block must equal the crosswalk block. */
function candidateMismatches(items, verified) {
  const registryById = new Map(verified.crosswalkRegistry.records.map((record) => [record.scf_id, record]));
  const mismatches = [];
  for (const item of items) {
    const record = registryById.get(item.scf_id);
    if (record === undefined) {
      mismatches.push(`${item.scf_id}: not a crosswalk identity`);
      continue;
    }
    for (const name of ["mondo", "icd10cm"]) {
      const quoted = canonicalText({
        auditStatus: item[name].auditStatus,
        candidateCount: item[name].candidateCount,
        candidates: item[name].candidates,
      });
      const pinned = canonicalText({
        auditStatus: record.systems[name].auditStatus,
        candidateCount: record.systems[name].candidateCount,
        candidates: record.systems[name].candidates,
      });
      if (quoted !== pinned) mismatches.push(`${item.scf_id}: ${name} block is not verbatim`);
    }
  }
  return mismatches;
}

function check(id, claim, expected, actual) {
  return { id, claim, expected, actual, pass: JSON.stringify(expected) === JSON.stringify(actual) };
}

/**
 * Every reconciliation invariant is asserted here, in the builder, before a byte is
 * written. Ambiguous totals are summed across ALL tiers — including the quarantine
 * tier — rather than assumed to exclude it.
 */
function reconciliationChecks(items, packets, counts, verified) {
  const ids = items.map((item) => item.scf_id);
  const tierOfId = new Map();
  const overlaps = [];
  for (const item of items) {
    if (tierOfId.has(item.scf_id)) overlaps.push(item.scf_id);
    tierOfId.set(item.scf_id, item.priorityTier);
  }
  const registryIds = verified.crosswalkRegistry.records.map((record) => record.scf_id).sort(compareByte);
  const packetItemTotal = packets.reduce((total, packet) => total + packet.recordCount, 0);
  const quarantineInActiveTiers = items.filter((item) => item.isQuarantinedPointer && item.priorityTier !== "P0-quarantine-hold").length;
  const icd10cmAmbiguousByTier = TIERS.map((tierDefinition) => items.filter((item) => item.priorityTier === tierDefinition.tier && item.icd10cm.auditStatus === ICD10CM_AMBIGUOUS).length);
  const mondoAmbiguousByTier = TIERS.map((tierDefinition) => items.filter((item) => item.priorityTier === tierDefinition.tier && item.mondo.auditStatus === MONDO_AMBIGUOUS).length);
  const mismatches = candidateMismatches(items, verified);
  const worksheetCoveredItems = items.filter((item) => worksheetBackedTiers.includes(item.priorityTier)).length;
  const worksheetPacketItems = packets.filter((packet) => worksheetBackedTiers.includes(packet.tier)).reduce((total, packet) => total + packet.recordCount, 0);
  const checks = [
    check("C-01", "inputs are digest-pinned to the Step 4 crosswalk manifest", 4, Object.keys(verified.digests).length),
    check("C-02", "every catalog identity appears in exactly one packet item", EXPECTED.totalIdentities, new Set(ids).size),
    check("C-03", "packet items are 1:1 with crosswalk-registry.json identities", registryIds, [...ids].sort(compareByte)),
    check("C-04", "tiers are mutually exclusive", 0, overlaps.length),
    check("C-05", "tier counts sum to the identity total", EXPECTED.totalIdentities, TIERS.reduce((total, tierDefinition) => total + counts.tierCounts[tierDefinition.tier], 0)),
    check("C-06", "packet record counts sum to the tier total", counts.totalIdentities, packetItemTotal),
    check("C-07", "no packet exceeds the reviewer workload bound", PACKET_RECORD_CAP, Math.max(PACKET_RECORD_CAP, counts.maxPacketRecords)),
    check("C-08", "quarantined pointers are counted as pinned", EXPECTED.quarantinedPointers, counts.totalQuarantinedPointers),
    check("C-09", "no quarantined pointer sits in an active tier", 0, quarantineInActiveTiers),
    check("C-10", "ICD-10-CM ambiguous identities across all tiers match the crosswalk", EXPECTED.icd10cmAmbiguous, counts.totalIcd10cmAmbiguous),
    check("C-11", "MONDO ambiguous identities across all tiers match the crosswalk", EXPECTED.mondoAmbiguous, counts.totalMondoAmbiguous),
    check("C-12", "ICD-10-CM ambiguous tier sum equals the crosswalk total", EXPECTED.icd10cmAmbiguous, icd10cmAmbiguousByTier.reduce((total, value) => total + value, 0)),
    check("C-13", "MONDO ambiguous tier sum equals the crosswalk total", EXPECTED.mondoAmbiguous, mondoAmbiguousByTier.reduce((total, value) => total + value, 0)),
    check("C-14", "every candidate block is copied verbatim from crosswalk-registry.json", [], mismatches),
    check("C-15", "SNOMED CT US carries zero candidates in every packet item", EXPECTED.snomedCtUsCandidateLinks, counts.snomedCtUsCandidateLinks),
    check("C-16", "no packet item carries a granted approval", EXPECTED.grantedApprovals, counts.grantedApprovals),
    check("C-17", "no packet item carries a reviewer decision", EXPECTED.recordedReviewerDecisions, counts.recordedReviewerDecisions),
    check("C-18", "no packet item is runtime-eligible", EXPECTED.runtimeEligibleRecords, counts.runtimeEligibleRecords),
    check("C-19", "worksheets cover every quarantine hold and every ambiguous identity", worksheetCoveredItems, worksheetPacketItems),
    check("C-20", "risk-flag counts sum to the risk flags actually emitted", items.reduce((total, item) => total + item.riskFlags.length, 0), RISK_FLAGS.reduce((total, flag) => total + counts.riskFlagCounts[flag], 0)),
  ];
  const failing = checks.filter((entry) => entry.pass !== true);
  if (failing.length > 0) {
    throw new Error(`FAIL CLOSED: adjudication packet reconciliation failed: ${failing.map((entry) => `${entry.id} ${entry.claim} (expected ${JSON.stringify(entry.expected)}, got ${JSON.stringify(entry.actual)})`).join("; ")}`);
  }
  return checks;
}

/* ─── Manifest and emitted files ─────────────────────────────────────────── */

/**
 * Build everything in memory: every packet, every worksheet, the review index and
 * the manifest that declares them. Nothing is written here, so `--check` and the
 * writer see the same bytes.
 */
export function buildAdjudicationPackets(inputs = defaultInputs()) {
  const verified = verifyPinnedInputs(inputs);
  const items = buildItems(verified);
  const packets = buildPackets(verified, items);
  const counts = computeCounts(items, packets);
  const checks = reconciliationChecks(items, packets, counts, verified);

  const files = new Map();
  const packetEntries = [];
  for (const packet of packets) {
    const jsonPath = `${OUT_DIR_REL}/${PACKETS_SUBDIR}/${packet.packetId}.json`;
    const jsonText = canonicalText(packet);
    files.set(jsonPath, jsonText);
    let worksheetPath = null;
    let worksheetSha256 = null;
    if (worksheetBackedTiers.includes(packet.tier)) {
      worksheetPath = `${OUT_DIR_REL}/${WORKSHEETS_SUBDIR}/${packet.packetId}.md`;
      const text = worksheetText(packet);
      worksheetSha256 = sha256(text);
      files.set(worksheetPath, text);
    }
    packetEntries.push({
      packetId: packet.packetId,
      tier: packet.tier,
      jsonPath,
      jsonSha256: sha256(jsonText),
      worksheetPath,
      worksheetSha256,
      recordCount: packet.recordCount,
      publishedCount: packet.publishedCount,
    });
  }

  const reviewIndexTextValue = reviewIndexText({
    packets,
    tierCounts: counts.tierCounts,
    riskFlagCounts: counts.riskFlagCounts,
    counts,
    digests: verified.digests,
  });
  const reviewIndexPath = `${OUT_DIR_REL}/${REVIEW_INDEX_NAME}`;
  files.set(reviewIndexPath, reviewIndexTextValue);

  const manifest = {
    formatVersion: FORMAT_VERSION,
    artifact: "terminology-adjudication-packet-manifest",
    plan: { ...PLAN_BLOCK },
    generator: GENERATOR,
    reproducibility: {
      networkAccess: "NONE",
      clockRead: false,
      environmentRead: false,
      thirdPartyImports: 0,
      serialization: "JSON.stringify(value, null, 2) plus one trailing newline",
      ordering: "tier order, then cohort rank, then congenital Q-code trap, then risk-flag count descending, then body system, then scf_id — all byte-wise (C locale)",
      note: "A clean checkout regenerates every byte listed here from the committed Step 4 crosswalk and the Step 3 queue, with no network call and no installed dependency.",
    },
    inputDigests: { ...verified.digests },
    packets: packetEntries,
    reviewIndexPath,
    reviewIndexSha256: sha256(reviewIndexTextValue),
    counts: {
      totalIdentities: counts.totalIdentities,
      tierCounts: counts.tierCounts,
      totalIcd10cmAmbiguous: counts.totalIcd10cmAmbiguous,
      totalMondoAmbiguous: counts.totalMondoAmbiguous,
      totalQuarantinedPointers: counts.totalQuarantinedPointers,
      packetCount: counts.packetCount,
      worksheetCount: counts.worksheetCount,
      maxPacketRecords: counts.maxPacketRecords,
      riskFlagCounts: counts.riskFlagCounts,
      grantedApprovals: counts.grantedApprovals,
      recordedReviewerDecisions: counts.recordedReviewerDecisions,
      runtimeEligibleRecords: counts.runtimeEligibleRecords,
      snomedCtUsCandidateLinks: counts.snomedCtUsCandidateLinks,
    },
    reconciliationChecks: checks,
    terminologyApproval: "NOT_GRANTED",
    clinicalApproval: "NOT_GRANTED",
    automatedMedicalApprovals: 0,
    reviewStatus: "TERMINOLOGY_REVIEW_REQUIRED",
    runtimeEligible: false,
  };
  const manifestPath = `${OUT_DIR_REL}/${MANIFEST_NAME}`;
  const manifestText = canonicalText(manifest);
  files.set(manifestPath, manifestText);

  /* PHI guard on the emitted bytes themselves, not only on parsed fields. */
  for (const [path, text] of files) {
    for (const rule of PHI_PATTERNS) {
      if (rule.pattern.test(text)) {
        throw new Error(`FAIL CLOSED: ${path} matches the PHI pattern ${rule.name}; no patient identifier may enter an adjudication artifact.`);
      }
    }
  }

  return { manifest, manifestText, manifestPath, packets, counts, checks, files, digests: verified.digests };
}

/** Every file this builder declares, relative to the output directory. */
export function declaredOutputFiles(manifest) {
  const declared = new Set([MANIFEST_NAME, REVIEW_INDEX_NAME]);
  for (const entry of manifest.packets) {
    declared.add(`${PACKETS_SUBDIR}/${entry.packetId}.json`);
    if (entry.worksheetPath !== null) declared.add(`${WORKSHEETS_SUBDIR}/${entry.packetId}.md`);
  }
  return declared;
}

function walkFiles(directory, prefix, collected) {
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => compareByte(a.name, b.name))) {
    const relative = prefix.length > 0 ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) walkFiles(join(directory, entry.name), relative, collected);
    else if (entry.isFile()) collected.push(relative);
  }
  return collected;
}

/** Repo-relative output path -> path inside the chosen output directory. */
const insideOutDir = (repoRelativePath) => repoRelativePath.slice(OUT_DIR_REL.length + 1);

function parseArgs(argv) {
  const out = { outDir: DEFAULT_OUT_DIR, check: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--check") out.check = true;
    else if (arg === "--out") out.outDir = resolve(argv[++index] ?? "");
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return out;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const built = buildAdjudicationPackets();

  if (args.check) {
    const problems = [];
    for (const [repoPath, text] of built.files) {
      const path = join(args.outDir, insideOutDir(repoPath));
      if (!existsSync(path)) {
        problems.push(`${repoPath}: missing from ${args.outDir}`);
        continue;
      }
      const onDisk = readFileSync(path, "utf8");
      if (onDisk !== text) {
        problems.push(`${repoPath}: on-disk SHA-256 ${sha256(onDisk)} does not match the regenerated ${sha256(text)}`);
      }
    }
    if (existsSync(args.outDir)) {
      const declared = declaredOutputFiles(built.manifest);
      const unexpected = walkFiles(args.outDir, "", []).filter((relative) => !declared.has(relative)).sort(compareByte);
      if (unexpected.length > 0) problems.push(`undeclared file(s) under ${args.outDir}: ${unexpected.join(", ")}`);
    }
    if (problems.length > 0) {
      console.error(`FAIL CLOSED: Step 4.3 adjudication packet byte-check failed:\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
      process.exitCode = 1;
      return;
    }
    console.log(`Step 4.3 adjudication packet byte-check passed: ${built.files.size} files reproduced byte-for-byte, nothing written.`);
    console.log(JSON.stringify({ counts: built.counts, outputDigests: { [MANIFEST_NAME]: sha256(built.manifestText) } }, null, 2));
    return;
  }

  mkdirSync(join(args.outDir, PACKETS_SUBDIR), { recursive: true });
  mkdirSync(join(args.outDir, WORKSHEETS_SUBDIR), { recursive: true });
  for (const [repoPath, text] of built.files) writeFileSync(join(args.outDir, insideOutDir(repoPath)), text);
  console.log(JSON.stringify({
    written: [...built.files.keys()],
    counts: built.counts,
    outputDigests: { [MANIFEST_NAME]: sha256(built.manifestText) },
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main();
  } catch (error) {
    console.error(`Step 4.3 adjudication packet build failed: ${String(error?.message ?? error).slice(0, 400)}`);
    process.exitCode = 1;
  }
}



