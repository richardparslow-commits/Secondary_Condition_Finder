import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  ADJUDICATION_ARTIFACT_DIR,
  ADJUDICATION_MANIFEST_FILE,
  ADJUDICATION_REASON_CODES,
  ADJUDICATION_REVIEW_INDEX_FILE,
  formatAdjudicationValidationIssues,
  validateAdjudicationArtifactSet,
  type AdjudicationArtifactSetInput,
  type AdjudicationSetValidationResult,
} from "../src/lib/terminology/adjudication-validator";
import { ADJUDICATION_TIERS, reviewerDecisionSchema } from "../src/lib/terminology/adjudication-schemas";
import { canonicalArtifactText, sha256Hex } from "../src/lib/terminology/crosswalk-validator";

/**
 * Phase 1 Step 4.3 — the six-layer fail-closed validator gate over the committed
 * `data/terminology/adjudication-packets/` artifacts, run by Vitest (`npm test`).
 *
 * Happy path: the committed packet set passes all six layers. Every other test
 * breaks exactly one invariant and asserts the reason code it should produce: a
 * duplicate identity spread across two packets, a missing identity, an ICD-10-CM
 * candidate code the crosswalk never produced, a self-asserted reviewer decision,
 * a granted approval, `runtimeEligible: true`, a quarantined pointer promoted into
 * an active tier with an active action, an injected SNOMED CT candidate, a manifest
 * digest mismatch, an undeclared file, and a FHIR/PHI pattern. Mutated packets are
 * re-digested and the manifest counts re-derived, so each test reaches the layer it
 * is named after instead of tripping Layer 1.
 */

const ROOT = process.cwd();
const ARTIFACT_DIR = join(ROOT, ADJUDICATION_ARTIFACT_DIR);
const readArtifact = (relative: string) => readFileSync(join(ARTIFACT_DIR, relative), "utf8");

type ManifestEntry = {
  packetId: string;
  tier: string;
  jsonPath: string;
  jsonSha256: string;
  worksheetPath: string | null;
  worksheetSha256: string | null;
  recordCount: number;
  publishedCount: number;
};

type Manifest = {
  packets: ManifestEntry[];
  reviewIndexSha256: string;
  counts: Record<string, unknown>;
  reconciliationChecks: Array<{ id: string; claim: string; expected: unknown; actual: unknown; pass: boolean }>;
};

const manifestRaw = readArtifact(ADJUDICATION_MANIFEST_FILE);
const manifest = JSON.parse(manifestRaw) as Manifest;
const registryRaw = readFileSync(join(ROOT, "data", "terminology", "crosswalk", "crosswalk-registry.json"), "utf8");
const registry = JSON.parse(registryRaw) as unknown;
const reviewIndexRaw = readArtifact(ADJUDICATION_REVIEW_INDEX_FILE);

function filesUnder(): string[] {
  const out: string[] = [];
  const walk = (relative: string) => {
    for (const entry of readdirSync(join(ARTIFACT_DIR, relative), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const name = relative.length > 0 ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(name);
      else out.push(name);
    }
  };
  walk("");
  return out;
}

const readPacketText = (entry: ManifestEntry) => readArtifact(entry.jsonPath.slice(`${ADJUDICATION_ARTIFACT_DIR}/`.length));

function baseInput(): AdjudicationArtifactSetInput {
  return {
    manifest: JSON.parse(manifestRaw),
    crosswalkRegistry: registry,
    packets: manifest.packets.map((entry) => ({ packetId: entry.packetId, jsonText: readPacketText(entry) })),
    worksheets: new Map(
      manifest.packets
        .filter((entry) => entry.worksheetPath !== null)
        .map((entry) => [entry.packetId, readArtifact((entry.worksheetPath as string).slice(`${ADJUDICATION_ARTIFACT_DIR}/`.length))]),
    ),
    reviewIndexText: reviewIndexRaw,
    filesPresent: filesUnder(),
    manifestText: manifestRaw,
    crosswalkRegistryText: registryRaw,
  };
}

const codeSet = (result: AdjudicationSetValidationResult) => new Set(result.issues.map((issue) => issue.code));

/**
 * Minimal shape of a parsed packet item. `Record<string, unknown>`-style freedom is
 * deliberately avoided so mutations stay type-checked and the ESLint `no-explicit-any`
 * gate stays green.
 */
type PacketItem = {
  scf_id: string;
  preferred_name: string;
  relationship_cohort: string;
  priorityTier: string;
  riskFlags: string[];
  allowedActions: string[];
  icd10cm: {
    auditStatus: string;
    candidateCount: number;
    candidates: Array<{
      code: string;
      rule: string;
      isHeader: boolean;
      billable: boolean;
      matchedTerm: string;
      longDescription: string;
      rawOrderCode: string;
      orderNumber: string;
      mappingPrecision: string;
    }>;
  };
  mondo: {
    auditStatus: string;
    candidateCount: number;
    candidates: Array<{ conceptId: string; rule: string; matchedTerm: string; mappingPrecision: string }>;
  };
  snomedCtUs: { sourceStatus: string; redistributionPolicy: string; candidateCount: number; candidates: string[] };
  terminologyApproval: string;
  clinicalApproval: string;
  runtimeEligible: boolean;
  reviewStatus: string;
  reviewerDecision: {
    action: string;
    system: string;
    selectedCodes: string[];
    pinnedSourceRelease: string;
    reviewerId: string;
    reviewedAt: string;
    rationale: string;
  } | null;
  isQuarantinedPointer: boolean;
  quarantinePointerFor: string | null;
  va_diagnostic_codes: string[];
};

type PacketLike = { packetId: string; items: PacketItem[] };

/** The packet object as emitted: the parsed packet plus its packet-level fields. */
type PacketObject = PacketLike & {
  recordCount: number;
  publishedCount: number;
  [key: string]: unknown;
};

const ACTIVE_ACTIONS = [
  "ACCEPT_CANDIDATE",
  "ACCEPT_SUBSET",
  "ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE",
  "REJECT_ALL_CANDIDATES_NO_EQUIVALENT",
  "DEFER_TO_CLINICAL_SPECIALIST",
];

/**
 * Applies a mutation to the parsed packet set, then re-derives every digest the
 * manifest pins and re-derives the manifest counts, so the mutated set is
 * self-consistent enough to pass Layer 1 and reach the layer the test names.
 */
function withMutation(mutate: (packets: PacketLike[]) => void): AdjudicationSetValidationResult {
  const packetObjects: PacketObject[] = manifest.packets.map((entry) => ({
    ...(JSON.parse(readPacketText(entry)) as PacketObject),
    packetId: entry.packetId,
  }));
  const packets: PacketLike[] = packetObjects.map((packet) => ({ packetId: packet.packetId, items: packet.items }));
  mutate(packets);
  packets.forEach((packet) => {
    const object = packetObjects.find((entry) => entry.packetId === packet.packetId) as PacketObject;
    object.items = packet.items;
    object.recordCount = packet.items.length;
    object.publishedCount = packet.items.filter((item) => item.relationship_cohort === "published").length;
  });
  const items = packets.flatMap((packet) => packet.items);
  const tierCounts: Record<string, number> = {};
  for (const tier of ADJUDICATION_TIERS) tierCounts[tier] = items.filter((item) => item.priorityTier === tier).length;
  const manifestEntries: ManifestEntry[] = packets.map((packet) => {
    const original = manifest.packets.find((entry) => entry.packetId === packet.packetId) as ManifestEntry;
    const object = packetObjects.find((entry) => entry.packetId === packet.packetId) as PacketObject;
    return {
      ...original,
      recordCount: packet.items.length,
      publishedCount: object.publishedCount,
      jsonSha256: sha256Hex(canonicalArtifactText(object)),
    };
  });
  const mutatedManifest: Manifest = {
    ...manifest,
    packets: manifestEntries,
    counts: {
      ...manifest.counts,
      totalIdentities: items.length,
      tierCounts,
      totalIcd10cmAmbiguous: items.filter((item) => item.icd10cm.auditStatus === "AMBIGUOUS_LEXICAL_CANDIDATES").length,
      totalMondoAmbiguous: items.filter((item) => item.mondo.auditStatus === "AMBIGUOUS_LEXICAL_CANDIDATES").length,
      totalQuarantinedPointers: items.filter((item) => item.isQuarantinedPointer).length,
      grantedApprovals: items.filter((item) => item.terminologyApproval !== "NOT_GRANTED" || item.clinicalApproval !== "NOT_GRANTED").length,
      recordedReviewerDecisions: items.filter((item) => item.reviewerDecision !== null).length,
      runtimeEligibleRecords: items.filter((item) => item.runtimeEligible !== false).length,
      snomedCtUsCandidateLinks: items.reduce((total, item) => total + item.snomedCtUs.candidates.length, 0),
      packetCount: packets.length,
      maxPacketRecords: Math.max(...packets.map((packet) => packet.items.length)),
    },
  };
  return validateAdjudicationArtifactSet({
    ...baseInput(),
    manifest: mutatedManifest,
    packets: packets.map((packet) => ({
      packetId: packet.packetId,
      jsonText: canonicalArtifactText(packetObjects.find((entry) => entry.packetId === packet.packetId)),
    })),
    manifestText: canonicalArtifactText(mutatedManifest),
  });
}

describe("committed adjudication packet set", () => {
  it("passes all six validator layers", () => {
    const result = validateAdjudicationArtifactSet(baseInput());
    expect(formatAdjudicationValidationIssues(result)).toBe("");
    expect(result.ok).toBe(true);
    expect(result.layers).toHaveLength(6);
    for (const layer of result.layers) expect(layer.ok, layer.layer).toBe(true);
  });
});

describe("reviewer decision intake contract", () => {
  it("accepts a well-formed decision against a pinned ICD-10-CM code", () => {
    const decision = {
      action: "ACCEPT_CANDIDATE",
      system: "ICD10CM",
      selectedCodes: ["K43"],
      pinnedSourceRelease: "FY2027-2026-10-01",
      reviewerId: "governed-reviewer-placeholder",
      reviewedAt: "2026-12-01",
      rationale: "An example intake shape that only tests the schema, never an approval.",
    };
    expect(reviewerDecisionSchema.safeParse(decision).success).toBe(true);
  });

  it("rejects a selected code that no pinned release can have produced", () => {
    const decision = {
      action: "ACCEPT_CANDIDATE",
      system: "ICD10CM",
      selectedCodes: ["K43.99999"],
      pinnedSourceRelease: "FY2027-2026-10-01",
      reviewerId: "governed-reviewer-placeholder",
      reviewedAt: "2026-12-01",
      rationale: "An impossible code must never pass the intake contract.",
    };
    expect(reviewerDecisionSchema.safeParse(decision).success).toBe(false);
  });

  it("rejects a MONDO decision carrying an ICD-10-CM-shaped code", () => {
    const decision = {
      action: "ACCEPT_SUBSET",
      system: "MONDO",
      selectedCodes: ["K43"],
      pinnedSourceRelease: "v2026-10-06",
      reviewerId: "governed-reviewer-placeholder",
      reviewedAt: "2026-12-01",
      rationale: "A system mix-up must be rejected at the intake boundary.",
    };
    expect(reviewerDecisionSchema.safeParse(decision).success).toBe(false);
  });
});

describe("fail-closed negative gates over the generated packets", () => {
  it("rejects a duplicate scf_id spread across two packets", () => {
    const result = withMutation((packets) => {
      const first = packets.find((packet) => packet.packetId === "p2-icd10cm-ambiguous-01") as PacketLike;
      const second = packets.find((packet) => packet.packetId === "p2-icd10cm-ambiguous-02") as PacketLike;
      second.items.push({ ...first.items[0] });
    });
    expect(result.ok).toBe(false);
    expect(codeSet(result)).toContain(ADJUDICATION_REASON_CODES.IDENTITY_DUPLICATE);
    expect(codeSet(result)).toContain(ADJUDICATION_REASON_CODES.TIER_OVERLAP);
  });

  it("rejects a missing scf_id that the crosswalk still owns", () => {
    const result = withMutation((packets) => {
      (packets.find((packet) => packet.packetId === "p1-dual-ambiguous-01") as PacketLike).items.splice(0, 1);
    });
    expect(result.ok).toBe(false);
    expect(codeSet(result)).toContain(ADJUDICATION_REASON_CODES.IDENTITY_MISSING);
  });

  it("rejects an ICD-10-CM candidate code the crosswalk never produced", () => {
    const result = withMutation((packets) => {
      const target = packets.find((packet) => packet.packetId === "p4-unique-candidate-review-01") as PacketLike;
      const item = target.items.find(
        (entry) => entry.icd10cm.candidates.length === 1 && !entry.icd10cm.candidates[0].code.startsWith("Q") && entry.icd10cm.candidates[0].code !== "A15.9",
      );
      expect(item, "needs a single-candidate item to mutate").toBeDefined();
      if (item === undefined) throw new Error("needs a single-candidate item to mutate");
      item.icd10cm.candidates[0].code = "A15.9";
    });
    expect(result.ok).toBe(false);
    expect(codeSet(result)).toContain(ADJUDICATION_REASON_CODES.CANDIDATE_NOT_GROUNDED);
  });

  it("rejects a self-asserted reviewer decision against the empty governed registry", () => {
    const result = withMutation((packets) => {
      const item = (packets.find((packet) => packet.packetId === "p1-dual-ambiguous-01") as PacketLike).items[0];
      item.reviewerDecision = {
        action: "ACCEPT_CANDIDATE",
        system: "ICD10CM",
        selectedCodes: [item.icd10cm.candidates[0].code],
        pinnedSourceRelease: "FY2027-2026-10-01",
        reviewerId: "self-appointed-terminologist",
        reviewedAt: "2026-12-01",
        rationale: "A self-asserted decision that no governed reviewer registry backs.",
      };
    });
    expect(result.ok).toBe(false);
    expect(codeSet(result)).toContain(ADJUDICATION_REASON_CODES.SELF_ASSERTED_REVIEW);
  });

  it("rejects terminologyApproval: GRANTED anywhere in the set", () => {
    const result = withMutation((packets) => {
      (packets.find((packet) => packet.packetId === "p1-dual-ambiguous-01") as PacketLike).items[0].terminologyApproval = "GRANTED";
    });
    expect(result.ok).toBe(false);
    expect(codeSet(result)).toContain(ADJUDICATION_REASON_CODES.APPROVAL_NOT_PERMITTED);
  });



  it("rejects runtimeEligible: true on any item", () => {
    const result = withMutation((packets) => {
      (packets.find((packet) => packet.packetId === "p1-dual-ambiguous-01") as PacketLike).items[0].runtimeEligible = true;
    });
    expect(result.ok).toBe(false);
    expect(codeSet(result)).toContain(ADJUDICATION_REASON_CODES.RUNTIME_ELIGIBILITY_ASSERTED);
  });

  it("rejects a quarantined pointer promoted into an active tier with an active action", () => {
    const result = withMutation((packets) => {
      const quarantine = packets.find((packet) => packet.packetId === "p0-quarantine-hold-01") as PacketLike;
      const active = packets.find((packet) => packet.packetId === "p2-icd10cm-ambiguous-02") as PacketLike;
      const pointer = quarantine.items.find((item) => item.scf_id === "tmj-dysfunction");
      expect(pointer).toBeDefined();
      if (pointer === undefined) throw new Error("quarantined pointer tmj-dysfunction is missing");
      quarantine.items = quarantine.items.filter((item) => item.scf_id !== "tmj-dysfunction");
      pointer.priorityTier = "P2-icd10cm-ambiguous";
      pointer.allowedActions = [...ACTIVE_ACTIONS];
      active.items.push(pointer);
    });
    expect(result.ok).toBe(false);
    expect(codeSet(result)).toContain(ADJUDICATION_REASON_CODES.QUARANTINE_TIER_VIOLATION);
    expect(codeSet(result)).toContain(ADJUDICATION_REASON_CODES.QUARANTINE_ACTION_ESCALATED);
  });

  it("rejects an injected SNOMED CT candidate on any item", () => {
    const result = withMutation((packets) => {
      const item = (packets.find((packet) => packet.packetId === "p1-dual-ambiguous-01") as PacketLike).items[0];
      item.snomedCtUs.candidates = ["1234567890123"];
      item.snomedCtUs.candidateCount = 1;
    });
    expect(result.ok).toBe(false);
    expect(codeSet(result)).toContain(ADJUDICATION_REASON_CODES.SNOMED_CANDIDATE_PRESENT);
  });

  it("rejects a manifest digest that does not match the packet it pins", () => {
    const input = baseInput();
    const mutatedManifest = JSON.parse(manifestRaw) as Manifest;
    mutatedManifest.packets[0].jsonSha256 = "0".repeat(64);
    const result = validateAdjudicationArtifactSet({ ...input, manifest: mutatedManifest });
    expect(result.ok).toBe(false);
    expect(codeSet(result)).toContain(ADJUDICATION_REASON_CODES.DIGEST_MISMATCH);
  });

  it("rejects an undeclared file sitting in the artifact directory", () => {
    const result = validateAdjudicationArtifactSet({ ...baseInput(), filesPresent: [...filesUnder(), "packets/extra.json"] });
    expect(result.ok).toBe(false);
    expect(codeSet(result)).toContain(ADJUDICATION_REASON_CODES.UNDECLARED_ARTIFACT);
  });

  it("rejects a FHIR patient reference injected anywhere in the set", () => {
    const input = baseInput();
    const mutatedManifest = JSON.parse(manifestRaw) as Manifest;
    mutatedManifest.reconciliationChecks[0].claim = "No claim here may ever name a Patient/123 identifier.";
    const result = validateAdjudicationArtifactSet({
      ...input,
      manifest: mutatedManifest,
      manifestText: canonicalArtifactText(mutatedManifest),
    });
    expect(result.ok).toBe(false);
    expect(codeSet(result)).toContain(ADJUDICATION_REASON_CODES.PHI_PATTERN_PRESENT);
  });
});

