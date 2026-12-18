/**
 * Phase 1 Step 4.3 — six-layer fail-closed validator for the terminology
 * adjudication packets (SCF-P1-TERM-001 … 006 extended to Step 4.3).
 *
 * The packets are review input. This module's job is to make sure nothing in them
 * pretends to be more than that, and that every candidate a reviewer is shown is
 * the candidate the pinned crosswalk actually produced.
 *
 *   Layer 1  schema + digest integrity — every packet, worksheet and the review
 *            index parses against its `.strict()` schema and hashes to what
 *            `packet-manifest.json` declares. A file sitting in the output tree that
 *            the manifest never declared is a defect, not an extra.
 *   Layer 2  partition parity          — the packet items are exactly the 819
 *            `crosswalk-registry.json` identities: no duplicate, no missing, no
 *            invented identity, one tier each.
 *   Layer 3  candidate grounding       — every MONDO / ICD-10-CM block equals the
 *            crosswalk record byte-for-byte, the 83 / 51 / 3 cohorts reconcile, and
 *            every risk flag is one this data actually supports.
 *   Layer 4  approval + empty-decision gate — nothing granted, nothing
 *            runtime-eligible, no automated medical approval, and no reviewer
 *            decision unless its `reviewerId` is in `GOVERNED_TERMINOLOGY_REVIEWERS`
 *            (empty today), so a self-asserted decision is rejected.
 *   Layer 5  quarantine + SNOMED isolation — all 3 quarantined pointers live in P0
 *            with `HOLD_QUARANTINED_POINTER` as their only action, no active tier
 *            contains one, and every item carries zero SNOMED CT candidates.
 *   Layer 6  PHI / FHIR guard          — no `Patient/` reference, SSN-shaped value
 *            or email address in any emitted artifact.
 *
 * No clock, network or environment reads: the same rules run in CI, in a unit test
 * and in a review tool.
 */
import {
  ADJUDICATION_TIERS,
  PACKET_RECORD_CAP,
  adjudicationPacketManifestSchema,
  adjudicationPacketSchema,
  type AdjudicationItem,
  type AdjudicationPacket,
  type AdjudicationPacketEntry,
  type AdjudicationPacketManifest,
  type AdjudicationTier,
} from "./adjudication-schemas";
import {
  canonicalArtifactText,
  GOVERNED_TERMINOLOGY_REVIEWERS,
  sha256Hex,
  type GovernedTerminologyReviewer,
} from "./crosswalk-validator";
import {
  crosswalkRegistrySchema,
  CROSSWALK_PHI_PATTERNS,
  issuesFromZod,
  type CrosswalkArtifactValidationIssue,
  type CrosswalkRecord,
  type CrosswalkRegistry,
} from "./schemas";

export const ADJUDICATION_ARTIFACT_DIR = "data/terminology/adjudication-packets";
export const ADJUDICATION_MANIFEST_FILE = "packet-manifest.json";
export const ADJUDICATION_REVIEW_INDEX_FILE = "REVIEW-INDEX.md";
export const ADJUDICATION_PACKETS_SUBDIR = "packets";
export const ADJUDICATION_WORKSHEETS_SUBDIR = "worksheets";

export const ADJUDICATION_EXPECTED = Object.freeze({
  totalIdentities: 819,
  quarantinedPointers: 3,
  icd10cmAmbiguous: 83,
  mondoAmbiguous: 51,
  grantedApprovals: 0,
  recordedReviewerDecisions: 0,
  runtimeEligibleRecords: 0,
  snomedCtUsCandidateLinks: 0,
});

export const ADJUDICATION_VALIDATION_LAYERS = {
  LAYER_1_SCHEMA_AND_DIGEST: "LAYER_1_SCHEMA_AND_DIGEST",
  LAYER_2_PARTITION_PARITY: "LAYER_2_PARTITION_PARITY",
  LAYER_3_CANDIDATE_GROUNDING: "LAYER_3_CANDIDATE_GROUNDED",
  LAYER_4_APPROVAL_AND_DECISION_GATE: "LAYER_4_APPROVAL_AND_DECISION_GATE",
  LAYER_5_QUARANTINE_AND_SOMNED_ISOLATION: "LAYER_5_QUARANTINE_AND_SOMNED_ISOLATION",
  LAYER_6_PHI_GUARD: "LAYER_6_PHI_GUARD",
} as const;

export type AdjudicationLayerCode = (typeof ADJUDICATION_VALIDATION_LAYERS)[keyof typeof ADJUDICATION_VALIDATION_LAYERS];


export const ADJUDICATION_REASON_CODES = {
  // Layer 1 — schemas, digests and declared outputs.
  SCHEMA_INVALID: "SCHEMA_INVALID",
  DIGEST_MISMATCH: "DIGEST_MISMATCH",
  UNDECLARED_ARTIFACT: "UNDECLARED_ARTIFACT",
  ARTIFACT_MISSING: "ARTIFACT_MISSING",
  ARTIFACT_COUNT_MISMATCH: "ARTIFACT_COUNT_MISMATCH",
  // Layer 2 — partition parity.
  IDENTITY_MISSING: "IDENTITY_MISSING",
  IDENTITY_UNKNOWN: "IDENTITY_UNKNOWN",
  IDENTITY_DUPLICATE: "IDENTITY_DUPLICATE",
  TIER_OVERLAP: "TIER_OVERLAP",
  // Layer 3 — grounding.
  CANDIDATE_NOT_GROUNDED: "CANDIDATE_NOT_GROUNDED",
  COHORT_COUNT_MISMATCH: "COHORT_COUNT_MISMATCH",
  RISK_FLAG_UNSUPPORTED: "RISK_FLAG_UNSUPPORTED",
  PACKET_CAP_EXCEEDED: "PACKET_CAP_EXCEEDED",
  // Layer 4 — approvals and decisions.
  APPROVAL_NOT_PERMITTED: "APPROVAL_NOT_PERMITTED",
  RUNTIME_ELIGIBILITY_ASSERTED: "RUNTIME_ELIGIBILITY_ASSERTED",
  AUTOMATED_MEDICAL_APPROVAL_ASSERTED: "AUTOMATED_MEDICAL_APPROVAL_ASSERTED",
  SELF_ASSERTED_REVIEW: "SELF_ASSERTED_REVIEW",
  REVIEW_STATUS_ASSERTED: "REVIEW_STATUS_ASSERTED",
  // Layer 5 — quarantine and SNOMED isolation.
  QUARANTINE_TIER_VIOLATION: "QUARANTINE_TIER_VIOLATION",
  QUARANTINE_ACTION_ESCALATED: "QUARANTINE_ACTION_ESCALATED",
  QUARANTINE_COUNT_MISMATCH: "QUARANTINE_COUNT_MISMATCH",
  SNOMED_CANDIDATE_PRESENT: "SNOMED_CANDIDATE_PRESENT",
  SNOMED_STATE_INVALID: "SNOMED_STATE_INVALID",
  // Layer 6 — PHI guard.
  PHI_PATTERN_PRESENT: "PHI_PATTERN_PRESENT",
} as const;

export type AdjudicationReasonCode = (typeof ADJUDICATION_REASON_CODES)[keyof typeof ADJUDICATION_REASON_CODES];

export type AdjudicationPacketInput = {
  packetId: string;
  /** Raw packet JSON text as read from disk. */
  jsonText: string;
};

export type AdjudicationArtifactSetInput = {
  manifest: unknown;
  crosswalkRegistry: unknown;
  packets: readonly AdjudicationPacketInput[];
  /** packetId -> worksheet Markdown text. */
  worksheets?: ReadonlyMap<string, string>;
  reviewIndexText: string;
  /**
   * Every file present under `data/terminology/adjudication-packets/`, given relative
   * to that directory. Anything the manifest does not declare is rejected.
   */
  filesPresent?: readonly string[];
  /** Raw `packet-manifest.json` text, when the caller read it from disk. */
  manifestText?: string;
  crosswalkRegistryText?: string;
  governedReviewers?: readonly GovernedTerminologyReviewer[];
};

export type AdjudicationLayerResult = {
  layer: AdjudicationLayerCode;
  ok: boolean;
  issues: CrosswalkArtifactValidationIssue[];
};

export type AdjudicationSetValidationResult = {
  ok: boolean;
  checkedArtifacts: string[];
  issues: CrosswalkArtifactValidationIssue[];
  layers: AdjudicationLayerResult[];
};

const byteCompare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function issue(artifact: string, path: string, code: AdjudicationReasonCode, message: string): CrosswalkArtifactValidationIssue {
  return { artifact, path, code, message };
}

function summarize(ids: string[]): string {
  const shown = ids.slice(0, 8).join(", ");
  return ids.length > 8 ? `${shown}, … (${ids.length} total)` : shown;
}

/** The path inside the artifact directory that a manifest entry declares. */
function declaredPathOf(entry: AdjudicationPacketEntry, kind: "json" | "worksheet"): string | null {
  if (kind === "json") return `${ADJUDICATION_PACKETS_SUBDIR}/${entry.packetId}.json`;
  return entry.worksheetPath === null ? null : `${ADJUDICATION_WORKSHEETS_SUBDIR}/${entry.packetId}.md`;
}

/* ─── Layer 1: schemas, digests, declared outputs ────────────────────────── */

export function validateAdjudicationArtifactIntegrity(
  manifest: AdjudicationPacketManifest,
  providedPackets: ReadonlyMap<string, { packet: AdjudicationPacket; jsonText: string }>,
  worksheets: ReadonlyMap<string, string>,
  reviewIndexText: string,
  filesPresent: readonly string[] | undefined,
): CrosswalkArtifactValidationIssue[] {
  const issues: CrosswalkArtifactValidationIssue[] = [];
  const declared = new Set<string>([ADJUDICATION_MANIFEST_FILE, ADJUDICATION_REVIEW_INDEX_FILE]);
  for (const entry of manifest.packets) {
    declared.add(`${ADJUDICATION_PACKETS_SUBDIR}/${entry.packetId}.json`);
    const worksheetPath = declaredPathOf(entry, "worksheet");
    if (worksheetPath !== null) declared.add(worksheetPath);

    const provided = providedPackets.get(entry.packetId);
    if (provided === undefined) {
      issues.push(issue(ADJUDICATION_MANIFEST_FILE, `packets.${entry.packetId}`, ADJUDICATION_REASON_CODES.ARTIFACT_MISSING,
        `The manifest declares ${entry.packetId} but no packet text was supplied for it.`));
      continue;
    }
    const digest = sha256Hex(provided.jsonText);
    if (digest !== entry.jsonSha256) {
      issues.push(issue(`${ADJUDICATION_PACKETS_SUBDIR}/${entry.packetId}.json`, "sha256", ADJUDICATION_REASON_CODES.DIGEST_MISMATCH,
        `Regenerated digest ${digest} does not match the digest the manifest pins (${entry.jsonSha256}).`));
    }
    if (provided.packet.packetId !== entry.packetId) {
      issues.push(issue(`${ADJUDICATION_PACKETS_SUBDIR}/${entry.packetId}.json`, "packetId", ADJUDICATION_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
        `The packet names ${provided.packet.packetId} while the manifest declares ${entry.packetId}.`));
    }
    if (provided.packet.tier !== entry.tier) {
      issues.push(issue(`${ADJUDICATION_PACKETS_SUBDIR}/${entry.packetId}.json`, "tier", ADJUDICATION_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
        `The packet declares tier ${provided.packet.tier} while the manifest declares ${entry.tier}.`));
    }
    if (provided.packet.items.length !== entry.recordCount) {
      issues.push(issue(`${ADJUDICATION_PACKETS_SUBDIR}/${entry.packetId}.json`, "recordCount", ADJUDICATION_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
        `The manifest pins ${entry.recordCount} record(s) for ${entry.packetId} but the packet carries ${provided.packet.items.length}.`));
    }
    const published = provided.packet.items.filter((item) => item.relationship_cohort === "published").length;
    if (published !== entry.publishedCount) {
      issues.push(issue(`${ADJUDICATION_PACKETS_SUBDIR}/${entry.packetId}.json`, "publishedCount", ADJUDICATION_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
        `The manifest pins ${entry.publishedCount} published item(s) for ${entry.packetId} but the packet carries ${published}.`));
    }
    if (provided.packet.items.length > PACKET_RECORD_CAP) {
      issues.push(issue(`${ADJUDICATION_PACKETS_SUBDIR}/${entry.packetId}.json`, "items", ADJUDICATION_REASON_CODES.PACKET_CAP_EXCEEDED,
        `${entry.packetId} carries ${provided.packet.items.length} items, above the ${PACKET_RECORD_CAP}-item review bound.`));
    }

    if (entry.worksheetPath !== null) {
      const text = worksheets.get(entry.packetId);
      if (text === undefined) {
        issues.push(issue(entry.worksheetPath, "sha256", ADJUDICATION_REASON_CODES.ARTIFACT_MISSING,
          `The manifest declares the worksheet ${entry.worksheetPath} but no worksheet text was supplied.`));
      } else {
        const worksheetDigest = sha256Hex(text);
        if (worksheetDigest !== entry.worksheetSha256) {
          issues.push(issue(entry.worksheetPath, "sha256", ADJUDICATION_REASON_CODES.DIGEST_MISMATCH,
            `Regenerated worksheet digest ${worksheetDigest} does not match the digest the manifest pins (${entry.worksheetSha256}).`));
        }
      }
    }
  }

  const indexDigest = sha256Hex(reviewIndexText);
  if (indexDigest !== manifest.reviewIndexSha256) {
    issues.push(issue(ADJUDICATION_REVIEW_INDEX_FILE, "sha256", ADJUDICATION_REASON_CODES.DIGEST_MISMATCH,
      `Regenerated review-index digest ${indexDigest} does not match the digest the manifest pins (${manifest.reviewIndexSha256}).`));
  }
  for (const packetId of providedPackets.keys()) {
    if (!manifest.packets.some((entry) => entry.packetId === packetId)) {
      issues.push(issue(`${ADJUDICATION_PACKETS_SUBDIR}/${packetId}.json`, "packets", ADJUDICATION_REASON_CODES.UNDECLARED_ARTIFACT,
        `A packet ${packetId} was supplied that the manifest never declared.`));
    }
  }
  for (const relative of filesPresent ?? []) {
    if (!declared.has(relative)) {
      issues.push(issue(ADJUDICATION_ARTIFACT_DIR, relative, ADJUDICATION_REASON_CODES.UNDECLARED_ARTIFACT,
        `An undeclared file sits in ${ADJUDICATION_ARTIFACT_DIR}: ${relative}. Every adjudication artifact is declared by ${ADJUDICATION_MANIFEST_FILE}.`));
    }
  }
  return issues;
}

/* ─── Layer 2: exact 1:1 partition of the crosswalk identities ───────────── */

export function validateAdjudicationPartition(
  packets: readonly AdjudicationPacket[],
  registry: CrosswalkRegistry,
  manifest: AdjudicationPacketManifest,
): CrosswalkArtifactValidationIssue[] {
  const issues: CrosswalkArtifactValidationIssue[] = [];
  const tierOfId = new Map<string, string>();
  const overlaps: string[] = [];
  const duplicates: string[] = [];
  let itemCount = 0;
  for (const packet of packets) {
    itemCount += packet.items.length;
    const seenInPacket = new Set<string>();
    for (const item of packet.items) {
      if (seenInPacket.has(item.scf_id)) duplicates.push(item.scf_id);
      seenInPacket.add(item.scf_id);
      if (tierOfId.has(item.scf_id)) overlaps.push(`${item.scf_id} (${tierOfId.get(item.scf_id)} and ${packet.tier})`);
      else tierOfId.set(item.scf_id, packet.tier);
    }
  }
  if (duplicates.length > 0) {
    issues.push(issue(ADJUDICATION_ARTIFACT_DIR, "items", ADJUDICATION_REASON_CODES.IDENTITY_DUPLICATE,
      `A packet carries the same identity twice: ${summarize(duplicates.sort(byteCompare))}.`));
  }
  if (overlaps.length > 0) {
    issues.push(issue(ADJUDICATION_ARTIFACT_DIR, "items", ADJUDICATION_REASON_CODES.TIER_OVERLAP,
      `An identity appears in more than one tier: ${summarize(overlaps.sort(byteCompare))}.`));
  }
  const registryIds = registry.records.map((record) => record.scf_id);
  if (registryIds.length !== new Set(registryIds).size) {
    issues.push(issue("crosswalk-registry.json", "records", ADJUDICATION_REASON_CODES.IDENTITY_DUPLICATE,
      "The crosswalk registry itself carries a duplicate scf_id."));
  }
  const missing = registryIds.filter((id) => !tierOfId.has(id)).sort(byteCompare);
  if (missing.length > 0) {
    issues.push(issue(ADJUDICATION_ARTIFACT_DIR, "items", ADJUDICATION_REASON_CODES.IDENTITY_MISSING,
      `A crosswalk identity appears in no packet: ${summarize(missing)}.`));
  }
  const unknown = [...tierOfId.keys()].filter((id) => !registryIds.includes(id)).sort(byteCompare);
  if (unknown.length > 0) {
    issues.push(issue(ADJUDICATION_ARTIFACT_DIR, "items", ADJUDICATION_REASON_CODES.IDENTITY_UNKNOWN,
      `A packet item names an identity the crosswalk never produced: ${summarize(unknown)}.`));
  }
  if (itemCount !== tierOfId.size) {
    issues.push(issue(ADJUDICATION_ARTIFACT_DIR, "items", ADJUDICATION_REASON_CODES.IDENTITY_DUPLICATE,
      `Packets carry ${itemCount} item(s) but only ${tierOfId.size} distinct identities.`));
  }
  if (tierOfId.size !== ADJUDICATION_EXPECTED.totalIdentities) {
    issues.push(issue(ADJUDICATION_ARTIFACT_DIR, "items", ADJUDICATION_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      `Packets cover ${tierOfId.size} identities, expected ${ADJUDICATION_EXPECTED.totalIdentities}.`));
  }
  if (manifest.counts.totalIdentities !== ADJUDICATION_EXPECTED.totalIdentities) {
    issues.push(issue(ADJUDICATION_MANIFEST_FILE, "counts.totalIdentities", ADJUDICATION_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      `The manifest counts ${manifest.counts.totalIdentities} identities, expected ${ADJUDICATION_EXPECTED.totalIdentities}.`));
  }
  return issues;
}

/* ─── Layer 3: verbatim candidate grounding + cohort reconciliation ──────── */

type ComparableBlock = { auditStatus: string; candidateCount: number; candidates: unknown[] };

const blockText = (block: ComparableBlock): string => canonicalArtifactText({
  auditStatus: block.auditStatus,
  candidateCount: block.candidateCount,
  candidates: block.candidates,
});

/**
 * The risk flags this data supports, derived from the crosswalk record rather than
 * from what the packet claims. A packet may not carry a flag the pinned record does
 * not produce, and may not drop one it does.
 */
export function deriveAdjudicationRiskFlags(item: AdjudicationItem, record: CrosswalkRecord): string[] {
  const flags = new Set<string>();
  const mondo = record.systems.mondo;
  const candidates = record.systems.icd10cm.candidates;
  if (record.isQuarantinedPointer) flags.add("QUARANTINED_POINTER_DO_NOT_APPROVE");
  else flags.add("SNOMED_CT_PENDING_UMLS_INGESTION");
  if (candidates.length > 1) flags.add("ICD10CM_AMBIGUOUS_MULTI_CANDIDATE");
  if (mondo.candidateCount > 1) flags.add("MONDO_AMBIGUOUS_MULTI_CANDIDATE");
  if (candidates.length > 0 && candidates.every((candidate) => candidate.isHeader === true)) flags.add("ICD10CM_HEADER_ONLY");
  if (candidates.some((candidate) => candidate.isHeader === true) && candidates.some((candidate) => candidate.billable === true)) {
    flags.add("ICD10CM_HEADER_AND_BILLABLE_MIX");
  }
  if (candidates.length > 0 && candidates.every((candidate) => candidate.rule.startsWith("EXACT_ALIAS"))) flags.add("ICD10CM_ALIAS_ONLY_MATCH");
  if (candidates.some((candidate) => candidate.code.startsWith("Q")) && /(?:^|[-_\s])acquired(?:$|[-_\s])/i.test(`${record.scf_id} ${record.preferred_name}`)) {
    flags.add("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL");
  }
  if ((mondo.candidateCount > 0) !== (candidates.length > 0)) flags.add("CROSS_SYSTEM_MATCH_ASYMMETRY");
  if (item.relationship_cohort === "published") flags.add("PUBLISHED_CONDITION_PRIORITY");
  return [...flags].sort(byteCompare);
}

export function validateAdjudicationGrounding(
  packets: readonly AdjudicationPacket[],
  registry: CrosswalkRegistry,
  manifest: AdjudicationPacketManifest,
): CrosswalkArtifactValidationIssue[] {
  const issues: CrosswalkArtifactValidationIssue[] = [];
  const registryById = new Map(registry.records.map((record) => [record.scf_id, record]));
  const items = packets.flatMap((packet) => packet.items);

  for (const item of items) {
    const record = registryById.get(item.scf_id);
    if (record === undefined) {
      issues.push(issue(ADJUDICATION_ARTIFACT_DIR, `items.${item.scf_id}`, ADJUDICATION_REASON_CODES.CANDIDATE_NOT_GROUNDED,
        `Item ${item.scf_id} has no crosswalk record, so nothing it shows a reviewer is grounded.`));
      continue;
    }
    for (const system of ["mondo", "icd10cm"] as const) {
      if (blockText(item[system]) !== blockText(record.systems[system])) {
        issues.push(issue(ADJUDICATION_ARTIFACT_DIR, `items.${item.scf_id}.${system}.candidates`,
          ADJUDICATION_REASON_CODES.CANDIDATE_NOT_GROUNDED,
          `Item ${item.scf_id} ${system} candidates are not a verbatim copy of crosswalk-registry.json. What a reviewer is shown must be what the pinned source produced.`));
      }
    }
    const derived = deriveAdjudicationRiskFlags(item, record);
    if (JSON.stringify(derived) !== JSON.stringify(item.riskFlags)) {
      issues.push(issue(ADJUDICATION_ARTIFACT_DIR, `items.${item.scf_id}.riskFlags`, ADJUDICATION_REASON_CODES.RISK_FLAG_UNSUPPORTED,
        `Item ${item.scf_id} declares [${item.riskFlags.join(", ")}] but the pinned crosswalk supports [${derived.join(", ")}].`));
    }
  }

  const icd10cmAmbiguous = items.filter((item) => item.icd10cm.auditStatus === "AMBIGUOUS_LEXICAL_CANDIDATES").length;
  if (icd10cmAmbiguous !== ADJUDICATION_EXPECTED.icd10cmAmbiguous || manifest.counts.totalIcd10cmAmbiguous !== icd10cmAmbiguous) {
    issues.push(issue(ADJUDICATION_ARTIFACT_DIR, "counts.totalIcd10cmAmbiguous", ADJUDICATION_REASON_CODES.COHORT_COUNT_MISMATCH,
      `Packets carry ${icd10cmAmbiguous} ICD-10-CM ambiguous identities and the manifest counts ${manifest.counts.totalIcd10cmAmbiguous}; the crosswalk publishes ${ADJUDICATION_EXPECTED.icd10cmAmbiguous}.`));
  }
  const mondoAmbiguous = items.filter((item) => item.mondo.auditStatus === "AMBIGUOUS_LEXICAL_CANDIDATES").length;
  if (mondoAmbiguous !== ADJUDICATION_EXPECTED.mondoAmbiguous || manifest.counts.totalMondoAmbiguous !== mondoAmbiguous) {
    issues.push(issue(ADJUDICATION_ARTIFACT_DIR, "counts.totalMondoAmbiguous", ADJUDICATION_REASON_CODES.COHORT_COUNT_MISMATCH,
      `Packets carry ${mondoAmbiguous} MONDO ambiguous identities and the manifest counts ${manifest.counts.totalMondoAmbiguous}; the crosswalk publishes ${ADJUDICATION_EXPECTED.mondoAmbiguous}.`));
  }
  const quarantined = items.filter((item) => item.isQuarantinedPointer).length;
  const registryQuarantined = registry.records.filter((record) => record.isQuarantinedPointer).length;
  if (quarantined !== registryQuarantined || registryQuarantined !== ADJUDICATION_EXPECTED.quarantinedPointers || manifest.counts.totalQuarantinedPointers !== quarantined) {
    issues.push(issue(ADJUDICATION_ARTIFACT_DIR, "counts.totalQuarantinedPointers", ADJUDICATION_REASON_CODES.QUARANTINE_COUNT_MISMATCH,
      `Packets carry ${quarantined} quarantined pointer(s), the crosswalk marks ${registryQuarantined} and the manifest counts ${manifest.counts.totalQuarantinedPointers}.`));
  }
  for (const tier of ADJUDICATION_TIERS) {
    const observed = items.filter((item) => item.priorityTier === tier).length;
    if (manifest.counts.tierCounts[tier] !== observed) {
      issues.push(issue(ADJUDICATION_MANIFEST_FILE, `counts.tierCounts.${tier}`, ADJUDICATION_REASON_CODES.COHORT_COUNT_MISMATCH,
        `The manifest counts ${manifest.counts.tierCounts[tier]} item(s) in tier ${tier} but the packets carry ${observed}.`));
    }
  }
  return issues;
}

/* ─── Layer 4: approval gate and empty-decision gate ─────────────────────── */

export function validateAdjudicationApprovalGate(
  packets: readonly AdjudicationPacket[],
  manifest: AdjudicationPacketManifest,
  reviewers: readonly GovernedTerminologyReviewer[],
): CrosswalkArtifactValidationIssue[] {
  const issues: CrosswalkArtifactValidationIssue[] = [];
  const reviewerIds = new Set(reviewers.map((entry) => entry.reviewerId));
  let grantedApprovals = 0;
  let runtimeEligibleRecords = 0;
  let recordedDecisions = 0;

  for (const packet of packets) {
    const packetArtifact = `${ADJUDICATION_PACKETS_SUBDIR}/${packet.packetId}.json`;
    if (packet.terminologyApproval !== "NOT_GRANTED" || packet.clinicalApproval !== "NOT_GRANTED") {
      grantedApprovals += 1;
      issues.push(issue(packetArtifact, "terminologyApproval", ADJUDICATION_REASON_CODES.APPROVAL_NOT_PERMITTED,
        `Packet ${packet.packetId} carries a granted approval. Step 4.3 grants nothing (SCF-P1-TERM-002).`));
    }
    if (packet.runtimeEligible !== false) {
      issues.push(issue(packetArtifact, "runtimeEligible", ADJUDICATION_REASON_CODES.RUNTIME_ELIGIBILITY_ASSERTED,
        `Packet ${packet.packetId} is marked runtimeEligible. Nothing in an unreviewed adjudication packet may reach runtime.`));
    }
    if (packet.reviewStatus !== "TERMINOLOGY_REVIEW_REQUIRED") {
      issues.push(issue(packetArtifact, "reviewStatus", ADJUDICATION_REASON_CODES.REVIEW_STATUS_ASSERTED,
        `Packet ${packet.packetId} claims review status ${packet.reviewStatus} without any recorded reviewer decision.`));
    }
    for (const item of packet.items) {
      if (item.terminologyApproval !== "NOT_GRANTED" || item.clinicalApproval !== "NOT_GRANTED") {
        grantedApprovals += 1;
        issues.push(issue(packetArtifact, `items.${item.scf_id}.terminologyApproval`, ADJUDICATION_REASON_CODES.APPROVAL_NOT_PERMITTED,
          `Item ${item.scf_id} carries a granted approval. An adjudication packet is review input and grants nothing (SCF-P1-TERM-002).`));
      }
      if (item.runtimeEligible !== false) {
        runtimeEligibleRecords += 1;
        issues.push(issue(packetArtifact, `items.${item.scf_id}.runtimeEligible`, ADJUDICATION_REASON_CODES.RUNTIME_ELIGIBILITY_ASSERTED,
          `Item ${item.scf_id} is marked runtimeEligible before terminology review.`));
      }
      if (item.reviewStatus !== "TERMINOLOGY_REVIEW_REQUIRED") {
        issues.push(issue(packetArtifact, `items.${item.scf_id}.reviewStatus`, ADJUDICATION_REASON_CODES.REVIEW_STATUS_ASSERTED,
          `Item ${item.scf_id} claims ${item.reviewStatus} without a governed review being recorded.`));
      }
      if (item.reviewerDecision !== null) {
        recordedDecisions += 1;
        const decisionReviewer = item.reviewerDecision.reviewerId;
        if (!reviewerIds.has(decisionReviewer)) {
          issues.push(issue(packetArtifact, `items.${item.scf_id}.reviewerDecision`, ADJUDICATION_REASON_CODES.SELF_ASSERTED_REVIEW,
            `Item ${item.scf_id} records a ${item.reviewerDecision.action} decision from "${decisionReviewer}", who is not in GOVERNED_TERMINOLOGY_REVIEWERS. A reviewer is admitted by its own reviewed change with checksum-pinned authority evidence, never self-asserted.`));
        }
      }
    }
  }

  if (manifest.terminologyApproval !== "NOT_GRANTED" || manifest.clinicalApproval !== "NOT_GRANTED") {
    issues.push(issue(ADJUDICATION_MANIFEST_FILE, "terminologyApproval", ADJUDICATION_REASON_CODES.APPROVAL_NOT_PERMITTED,
      `The packet manifest carries a granted approval. Step 4.3 grants nothing (SCF-P1-TERM-002).`));
  }
  if (manifest.automatedMedicalApprovals !== 0) {
    issues.push(issue(ADJUDICATION_MANIFEST_FILE, "automatedMedicalApprovals", ADJUDICATION_REASON_CODES.AUTOMATED_MEDICAL_APPROVAL_ASSERTED,
      `The packet manifest reports ${manifest.automatedMedicalApprovals} automated medical approval(s). Step 4.3 reports zero.`));
  }
  if (manifest.runtimeEligible !== false) {
    issues.push(issue(ADJUDICATION_MANIFEST_FILE, "runtimeEligible", ADJUDICATION_REASON_CODES.RUNTIME_ELIGIBILITY_ASSERTED,
      "The packet manifest is marked runtimeEligible. An unreviewed adjudication set never is."));
  }
  if (manifest.counts.grantedApprovals !== grantedApprovals) {
    issues.push(issue(ADJUDICATION_MANIFEST_FILE, "counts.grantedApprovals", ADJUDICATION_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      `The manifest reports ${manifest.counts.grantedApprovals} granted approval(s) but the packets carry ${grantedApprovals}.`));
  }
  if (manifest.counts.runtimeEligibleRecords !== runtimeEligibleRecords) {
    issues.push(issue(ADJUDICATION_MANIFEST_FILE, "counts.runtimeEligibleRecords", ADJUDICATION_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      `The manifest reports ${manifest.counts.runtimeEligibleRecords} runtime-eligible item(s) but the packets carry ${runtimeEligibleRecords}.`));
  }
  if (manifest.counts.recordedReviewerDecisions !== recordedDecisions) {
    issues.push(issue(ADJUDICATION_MANIFEST_FILE, "counts.recordedReviewerDecisions", ADJUDICATION_REASON_CODES.ARTIFACT_COUNT_MISMATCH,
      `The manifest reports ${manifest.counts.recordedReviewerDecisions} reviewer decision(s) but the packets carry ${recordedDecisions}.`));
  }
  return issues;
}

/* ─── Layer 5: quarantine and SNOMED CT isolation ────────────────────────── */

const QUARANTINE_TIER: AdjudicationTier = "P0-quarantine-hold";

export function validateAdjudicationQuarantineAndSnomed(
  packets: readonly AdjudicationPacket[],
  registry: CrosswalkRegistry,
): CrosswalkArtifactValidationIssue[] {
  const issues: CrosswalkArtifactValidationIssue[] = [];
  const registryPointerIds = new Set(registry.records.filter((record) => record.isQuarantinedPointer).map((record) => record.scf_id));

  for (const packet of packets) {
    const packetArtifact = `${ADJUDICATION_PACKETS_SUBDIR}/${packet.packetId}.json`;
    for (const item of packet.items) {
      const isPointer = item.isQuarantinedPointer || registryPointerIds.has(item.scf_id);
      if (isPointer && packet.tier !== QUARANTINE_TIER) {
        issues.push(issue(packetArtifact, `items.${item.scf_id}.priorityTier`, ADJUDICATION_REASON_CODES.QUARANTINE_TIER_VIOLATION,
          `Quarantined pointer ${item.scf_id} sits in tier ${packet.tier}. A pointer is reviewed nowhere but ${QUARANTINE_TIER}.`));
      }
      if (!isPointer && packet.tier === QUARANTINE_TIER) {
        issues.push(issue(packetArtifact, `items.${item.scf_id}.priorityTier`, ADJUDICATION_REASON_CODES.QUARANTINE_TIER_VIOLATION,
          `Item ${item.scf_id} is not a quarantined pointer but was placed in ${QUARANTINE_TIER}, which is reserved for holds.`));
      }
      if (isPointer && (item.allowedActions.length !== 1 || item.allowedActions[0] !== "HOLD_QUARANTINED_POINTER")) {
        issues.push(issue(packetArtifact, `items.${item.scf_id}.allowedActions`, ADJUDICATION_REASON_CODES.QUARANTINE_ACTION_ESCALATED,
          `Quarantined pointer ${item.scf_id} offers [${item.allowedActions.join(", ")}]. The only action a pointer may carry is HOLD_QUARANTINED_POINTER.`));
      }
      if (item.snomedCtUs.candidates.length > 0 || item.snomedCtUs.candidateCount !== 0) {
        issues.push(issue(packetArtifact, `items.${item.scf_id}.snomedCtUs.candidates`, ADJUDICATION_REASON_CODES.SNOMED_CANDIDATE_PRESENT,
          `Item ${item.scf_id} carries ${item.snomedCtUs.candidates.length} SNOMED CT candidate(s). SNOMED CT US Edition is unpinned UMLS-affiliate content, so no SCTID may appear (SCF-P1-TERM-001).`));
      }
      if (item.snomedCtUs.sourceStatus !== "PENDING_LICENSED_SOURCE_INGESTION") {
        issues.push(issue(packetArtifact, `items.${item.scf_id}.snomedCtUs.sourceStatus`, ADJUDICATION_REASON_CODES.SNOMED_STATE_INVALID,
          `Item ${item.scf_id} states SNOMED CT US source status ${item.snomedCtUs.sourceStatus} while the authority is PENDING_LICENSED_SOURCE_INGESTION.`));
      }
      if (item.snomedCtUs.redistributionPolicy !== "RESTRICTED_NO_GIT_REDISTRIBUTION") {
        issues.push(issue(packetArtifact, `items.${item.scf_id}.snomedCtUs.redistributionPolicy`, ADJUDICATION_REASON_CODES.SNOMED_STATE_INVALID,
          `Item ${item.scf_id} states SNOMED CT US redistribution policy ${item.snomedCtUs.redistributionPolicy}. SNOMED CT US release files may not be redistributed into Git.`));
      }
    }
  }
  const pointerTotal = packets.reduce((total, packet) => total + packet.items.filter((item) => item.isQuarantinedPointer).length, 0);
  if (pointerTotal !== registryPointerIds.size) {
    issues.push(issue(ADJUDICATION_ARTIFACT_DIR, "items", ADJUDICATION_REASON_CODES.QUARANTINE_COUNT_MISMATCH,
      `Packets carry ${pointerTotal} quarantined pointer(s) while the crosswalk marks ${registryPointerIds.size}.`));
  }
  return issues;
}

/* ─── Layer 6: PHI and FHIR guard ────────────────────────────────────────── */

export function validateAdjudicationPhiGuard(texts: ReadonlyMap<string, string>): CrosswalkArtifactValidationIssue[] {
  const issues: CrosswalkArtifactValidationIssue[] = [];
  for (const [artifact, text] of texts) {
    for (const rule of CROSSWALK_PHI_PATTERNS) {
      if (rule.pattern.test(text)) {
        issues.push(issue(artifact, "PHI", ADJUDICATION_REASON_CODES.PHI_PATTERN_PRESENT,
          `The ${artifact} text matches the ${rule.name} PHI pattern. No patient identifier belongs in a terminology adjudication artifact.`));
      }
    }
  }
  return issues;
}

/* ─── The set validator ──────────────────────────────────────────────────── */

type PacketParseEntry = { packetId: string; jsonText: string; data?: AdjudicationPacket; issues: CrosswalkArtifactValidationIssue[] };

function parsePacket(packetId: string, jsonText: string): { data?: AdjudicationPacket; issues: CrosswalkArtifactValidationIssue[] } {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(jsonText);
  } catch {
    return { issues: [issue(`${ADJUDICATION_PACKETS_SUBDIR}/${packetId}.json`, "json", ADJUDICATION_REASON_CODES.SCHEMA_INVALID, "The packet is not parseable JSON.")] };
  }
  const result = adjudicationPacketSchema.safeParse(parsedJson);
  if (result.success === false) return { issues: issuesFromZod(`${ADJUDICATION_PACKETS_SUBDIR}/${packetId}.json`, result) };
  return { data: result.data, issues: [] };
}

export function validateAdjudicationArtifactSet(input: AdjudicationArtifactSetInput): AdjudicationSetValidationResult {
  const reviewers = input.governedReviewers ?? GOVERNED_TERMINOLOGY_REVIEWERS;
  const manifestParse = adjudicationPacketManifestSchema.safeParse(input.manifest);
  const registryParse = crosswalkRegistrySchema.safeParse(input.crosswalkRegistry);
  const packetParses: PacketParseEntry[] = input.packets.map((packet) => ({
    packetId: packet.packetId,
    jsonText: packet.jsonText,
    ...parsePacket(packet.packetId, packet.jsonText),
  }));

  const schemaIssues = [
    ...issuesFromZod(ADJUDICATION_MANIFEST_FILE, manifestParse),
    ...issuesFromZod("crosswalk-registry.json", registryParse),
    ...packetParses.flatMap((entry) => entry.issues),
  ];
  if (manifestParse.success === false || registryParse.success === false || packetParses.some((entry) => entry.data === undefined)) {
    return {
      ok: false,
      checkedArtifacts: [ADJUDICATION_MANIFEST_FILE, ADJUDICATION_REVIEW_INDEX_FILE, ...input.packets.map((packet) => `${ADJUDICATION_PACKETS_SUBDIR}/${packet.packetId}.json`)],
      issues: schemaIssues,
      layers: [{ layer: ADJUDICATION_VALIDATION_LAYERS.LAYER_1_SCHEMA_AND_DIGEST, ok: false, issues: schemaIssues }],
    };
  }

  const manifest = manifestParse.data;
  const registry = registryParse.data;
  const worksheets = input.worksheets ?? new Map<string, string>();
  const providedPackets = new Map<string, { packet: AdjudicationPacket; jsonText: string }>();
  const parsedPackets: AdjudicationPacket[] = [];
  for (const entry of packetParses) {
    if (entry.data === undefined) continue;
    parsedPackets.push(entry.data);
    providedPackets.set(entry.packetId, { packet: entry.data, jsonText: entry.jsonText });
  }

  const layer1Issues = validateAdjudicationArtifactIntegrity(
    manifest,
    providedPackets,
    worksheets,
    input.reviewIndexText,
    input.filesPresent,
  );
  if (input.crosswalkRegistryText !== undefined) {
    const registryDigest = sha256Hex(input.crosswalkRegistryText);
    if (registryDigest !== manifest.inputDigests.crosswalkRegistry) {
      layer1Issues.push(issue("crosswalk-registry.json", "sha256", ADJUDICATION_REASON_CODES.DIGEST_MISMATCH,
        `crosswalk-registry.json hashes to ${registryDigest}, but the packet manifest is keyed to ${manifest.inputDigests.crosswalkRegistry}.`));
    }
  }

  const layer2Issues = validateAdjudicationPartition(parsedPackets, registry, manifest);
  const layer3Issues = validateAdjudicationGrounding(parsedPackets, registry, manifest);
  const layer4Issues = validateAdjudicationApprovalGate(parsedPackets, manifest, reviewers);
  const layer5Issues = validateAdjudicationQuarantineAndSnomed(parsedPackets, registry);

  const texts = new Map<string, string>([
    [ADJUDICATION_MANIFEST_FILE, input.manifestText ?? canonicalArtifactText(manifest)],
    [ADJUDICATION_REVIEW_INDEX_FILE, input.reviewIndexText],
  ]);
  for (const entry of packetParses) texts.set(`${ADJUDICATION_PACKETS_SUBDIR}/${entry.packetId}.json`, entry.jsonText);
  for (const [packetId, text] of worksheets) texts.set(`${ADJUDICATION_WORKSHEETS_SUBDIR}/${packetId}.md`, text);
  const layer6Issues = validateAdjudicationPhiGuard(texts);

  const layers: AdjudicationLayerResult[] = [
    { layer: ADJUDICATION_VALIDATION_LAYERS.LAYER_1_SCHEMA_AND_DIGEST, ok: layer1Issues.length === 0, issues: layer1Issues },
    { layer: ADJUDICATION_VALIDATION_LAYERS.LAYER_2_PARTITION_PARITY, ok: layer2Issues.length === 0, issues: layer2Issues },
    { layer: ADJUDICATION_VALIDATION_LAYERS.LAYER_3_CANDIDATE_GROUNDING, ok: layer3Issues.length === 0, issues: layer3Issues },
    { layer: ADJUDICATION_VALIDATION_LAYERS.LAYER_4_APPROVAL_AND_DECISION_GATE, ok: layer4Issues.length === 0, issues: layer4Issues },
    { layer: ADJUDICATION_VALIDATION_LAYERS.LAYER_5_QUARANTINE_AND_SOMNED_ISOLATION, ok: layer5Issues.length === 0, issues: layer5Issues },
    { layer: ADJUDICATION_VALIDATION_LAYERS.LAYER_6_PHI_GUARD, ok: layer6Issues.length === 0, issues: layer6Issues },
  ];
  const issues = layers.flatMap((layer) => layer.issues);
  return {
    ok: issues.length === 0,
    checkedArtifacts: [...texts.keys()],
    issues,
    layers,
  };
}

/** One line per issue, the form CI and review tooling print. */
export function formatAdjudicationValidationIssues(result: AdjudicationSetValidationResult): string {
  return result.issues
    .map((entry) => `${entry.artifact} ${entry.path} [${entry.code}]: ${entry.message}`)
    .join("\n");
}

