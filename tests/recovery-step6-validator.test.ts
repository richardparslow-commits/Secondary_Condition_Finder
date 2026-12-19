import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { loadConditionCatalog } from "../src/lib/catalog/load";
import { recommend } from "../src/lib/engine/recommend";
import { loadKnowledgeBase } from "../src/lib/kb/load";
import {
  GOVERNED_STEP6_REVIEWERS,
  STEP6_ARTIFACT_DIR,
  STEP6_ARTIFACT_FILES,
  STEP6_REASON_CODES,
  canonicalStep6Text,
  formatStep6ValidationIssues,
  sha256Hex,
  validateStep6DraftRecoveryArtifactSet,
  type Step6ArtifactSetInput,
} from "../src/lib/recovery/step6-validator";

const ROOT = process.cwd();
const ARTIFACT_DIR = join(ROOT, STEP6_ARTIFACT_DIR);

function fileSha(relPath: string): string {
  return createHash("sha256").update(readFileSync(join(ROOT, relPath), "utf8"), "utf8").digest("hex");
}

function loadLiveFixtureInput(): Step6ArtifactSetInput {
  const files = new Map<string, string>();
  for (const name of readdirSync(ARTIFACT_DIR).sort()) {
    const full = join(ARTIFACT_DIR, name);
    if (statSync(full).isFile()) {
      files.set(name, readFileSync(full, "utf8"));
    }
  }

  const queueJson = JSON.parse(readFileSync(join(ROOT, "docs/master-condition-queue.json"), "utf8")) as {
    rows: Array<{ scf_id: string; relationship_cohort: string }>;
  };
  const draftRows = queueJson.rows.filter((r) => r.relationship_cohort === "draft");
  const knownDraftScfIds = new Set(draftRows.map((r) => r.scf_id));

  const expectedKbDigests: Record<string, string> = {};
  for (const id of [...knownDraftScfIds].sort()) {
    expectedKbDigests[id] = fileSha(join("data/knowledge-base", `${id}.json`));
  }

  const publishedRuntimeScfIds = new Set<string>();
  const kbDir = join(ROOT, "data/knowledge-base");
  for (const entry of readdirSync(kbDir)) {
    if (!entry.endsWith(".json")) continue;
    const full = join(kbDir, entry);
    if (!statSync(full).isFile()) continue;
    const parsed = JSON.parse(readFileSync(full, "utf8")) as { draft?: boolean; conditionId?: string };
    if (parsed.draft !== true) {
      publishedRuntimeScfIds.add(parsed.conditionId ?? entry.replace(/\.json$/, ""));
    }
  }

  const step4bJson = JSON.parse(
    readFileSync(join(ROOT, "data/regulatory/reconciliation/step4b-review-preparation-v1.json"), "utf8"),
  ) as { scfToRegulatory: Array<{ scfId: string; candidateStatus: string }> };
  const step4bCandidateStatusByScfId = new Map(
    step4bJson.scfToRegulatory.map((e) => [e.scfId, e.candidateStatus]),
  );

  const exemptionsJson = JSON.parse(
    readFileSync(join(ROOT, "data/citation-digest-exemptions.json"), "utf8"),
  ) as {
    exemptions: Array<{
      id: string;
      review?: { status?: string; reviewedOn?: string };
      assessment?: { assessedOn?: string };
    }>;
  };
  const knownExemptionRuleIds = new Set(
    exemptionsJson.exemptions
      .filter(
        (e) =>
          e.review?.status === "approved" &&
          typeof e.review.reviewedOn === "string" &&
          e.review.reviewedOn <= "2026-12-18" &&
          typeof e.assessment?.assessedOn === "string" &&
          e.assessment.assessedOn <= e.review.reviewedOn,
      )
      .map((e) => e.id),
  );

  return {
    files,
    expectedInputDigests: {
      "docs/master-condition-queue.json": fileSha("docs/master-condition-queue.json"),
      "data/regulatory/reconciliation/step4b-review-preparation-v1.json": fileSha(
        "data/regulatory/reconciliation/step4b-review-preparation-v1.json",
      ),
      "data/citation-digest-exemptions.json": fileSha("data/citation-digest-exemptions.json"),
      "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json": fileSha(
        "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json",
      ),
    },
    expectedKbDigests,
    knownDraftScfIds,
    publishedRuntimeScfIds,
    step4bCandidateStatusByScfId,
    knownExemptionRuleIds,
  };
}

function redigestManifest(files: Map<string, string>): void {
  const manifest = JSON.parse(files.get("manifest.json")!) as {
    outputs: Record<string, string>;
  };
  for (const name of STEP6_ARTIFACT_FILES) {
    if (name === "manifest.json") continue;
    const content = files.get(name);
    if (content !== undefined) {
      manifest.outputs[name] = sha256Hex(content);
    }
  }
  files.set("manifest.json", canonicalStep6Text(manifest));
}

describe("Phase 1 Step 6 — 324-condition draft cohort recovery validator and live isolation", () => {
  it("passes all six fail-closed validation layers on committed artifacts", () => {
    expect(GOVERNED_STEP6_REVIEWERS).toHaveLength(0);
    const result = validateStep6DraftRecoveryArtifactSet(loadLiveFixtureInput());
    expect(result.passed, formatStep6ValidationIssues(result)).toBe(true);
    expect(result.layers.every((l) => l.passed)).toBe(true);
  });

  it("keeps Step 6 draft cohort isolated from live published recommend() runtime", () => {
    const catalog = loadConditionCatalog();
    const kb = loadKnowledgeBase();
    const packetsDoc = JSON.parse(
      readFileSync(join(ARTIFACT_DIR, "draft-recovery-packets.json"), "utf8"),
    ) as {
      packets: Array<{ scfId: string; preferredName: string; waveId: string }>;
    };

    const wave1Sample = packetsDoc.packets.filter((p) => p.waveId === "WAVE-01").slice(0, 5);
    expect(wave1Sample.length).toBe(5);
    for (const pkt of wave1Sample) {
      const res = recommend(catalog, kb, {
        primaryConditions: [pkt.preferredName],
        diagnosedConditionIds: [pkt.scfId],
        medications: [],
        treatments: [],
        symptoms: [],
        exposures: [],
        notes: "",
      });
      expect(res.recommendations, `Draft condition ${pkt.scfId} leaked into recommend()`).toHaveLength(0);
    }
  });

  it("Layer 1 rejects manifest digest mismatch, input digest drift, and undeclared files", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    files.set("cohort-batches.json", `${files.get("cohort-batches.json")} `);
    files.set("rogue.json", "{}\n");
    const result = validateStep6DraftRecoveryArtifactSet({
      ...input,
      files,
      expectedInputDigests: {
        ...input.expectedInputDigests,
        "docs/master-condition-queue.json": "0".repeat(64),
      },
    });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP6_REASON_CODES.MANIFEST_DIGEST_MISMATCH);
    expect(codes).toContain(STEP6_REASON_CODES.INPUT_DIGEST_MISMATCH);
    expect(codes).toContain(STEP6_REASON_CODES.UNDECLARED_FILE);
  });

  it("Layer 2 rejects wave bounds violation, duplicate scfId, and Wave 1 priority drift", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    const batches = JSON.parse(files.get("cohort-batches.json")!) as {
      waves: Array<{ waveId: string; conditionCount: number; scfIds: string[] }>;
    };
    const moved = batches.waves[0].scfIds.pop()!;
    batches.waves[0].conditionCount = batches.waves[0].scfIds.length;
    batches.waves[1].scfIds.push(moved, moved);
    batches.waves[1].conditionCount = batches.waves[1].scfIds.length;
    files.set("cohort-batches.json", canonicalStep6Text(batches));

    const packets = JSON.parse(files.get("draft-recovery-packets.json")!) as {
      packets: Array<{ scfId: string; waveId: string }>;
    };
    const movedPkt = packets.packets.find((p) => p.scfId === moved)!;
    movedPkt.waveId = batches.waves[1].waveId;
    files.set("draft-recovery-packets.json", canonicalStep6Text(packets));
    redigestManifest(files);

    const result = validateStep6DraftRecoveryArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP6_REASON_CODES.DUPLICATE_SCF_ID);
    expect(codes).toContain(STEP6_REASON_CODES.WAVE1_PRIORITY_VIOLATION);
  });

  it("Layer 3 rejects ungrounded scfId, KB digest mismatch, and undeclared exemption rule", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    const packets = JSON.parse(files.get("draft-recovery-packets.json")!) as {
      packets: Array<{
        scfId: string;
        kbFileSha256: string;
        referenceSummary: { exemptionRuleIds: string[] };
      }>;
    };
    packets.packets[0].kbFileSha256 = "f".repeat(64);
    packets.packets[0].referenceSummary.exemptionRuleIds.push("undeclared-exemption-rule");
    files.set("draft-recovery-packets.json", canonicalStep6Text(packets));
    redigestManifest(files);

    const knownDraftScfIds = new Set(input.knownDraftScfIds);
    knownDraftScfIds.delete(packets.packets[1].scfId);

    const result = validateStep6DraftRecoveryArtifactSet({
      ...input,
      files,
      knownDraftScfIds,
    });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP6_REASON_CODES.UNGROUNDED_SCF_ID);
    expect(codes).toContain(STEP6_REASON_CODES.KB_DIGEST_MISMATCH);
    expect(codes).toContain(STEP6_REASON_CODES.EXEMPTION_GROUNDING_MISMATCH);
  });

  it("Layer 4 rejects granted approval, runtimeEligible=true, unenrolled disposition, and non-empty ledger", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);

    const packets = JSON.parse(files.get("draft-recovery-packets.json")!) as {
      clinicalApproval: string;
      runtimeEligible: boolean;
      packets: Array<{ scfId: string; waveId: string; reviewDisposition: unknown }>;
    };
    packets.clinicalApproval = "GRANTED";
    packets.runtimeEligible = true;
    packets.packets[0].reviewDisposition = {
      scfId: packets.packets[0].scfId,
      waveId: packets.packets[0].waveId,
      disposition: "HOLD_PENDING_CITATIONS",
      reviewerId: "self-asserted-reviewer",
      reviewedAt: "2026-12-18T00:00:00Z",
      rationale: "Unenrolled self-asserted disposition attempt.",
    };
    files.set("draft-recovery-packets.json", canonicalStep6Text(packets));

    const ledger = JSON.parse(files.get("recovery-ledger.json")!) as {
      completedReviews: number;
    };
    ledger.completedReviews = 1;
    files.set("recovery-ledger.json", canonicalStep6Text(ledger));
    redigestManifest(files);

    const result = validateStep6DraftRecoveryArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP6_REASON_CODES.APPROVAL_GRANTED_WITHOUT_AUTHORITY);
    expect(codes).toContain(STEP6_REASON_CODES.RUNTIME_ELIGIBLE_VIOLATION);
    expect(codes).toContain(STEP6_REASON_CODES.UNENROLLED_REVIEWER_DECISION);
    expect(codes).toContain(STEP6_REASON_CODES.LEDGER_NON_EMPTY_WITHOUT_REVIEWERS);
  });

  it("Layer 5 rejects draftFlag=false, runtime leak, and premature promotion", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);

    const packets = JSON.parse(files.get("draft-recovery-packets.json")!) as {
      packets: Array<{ scfId: string; draftFlag: boolean }>;
    };
    packets.packets[0].draftFlag = false;
    files.set("draft-recovery-packets.json", canonicalStep6Text(packets));

    const ledger = JSON.parse(files.get("recovery-ledger.json")!) as {
      promotedToPublished: number;
    };
    ledger.promotedToPublished = 1;
    files.set("recovery-ledger.json", canonicalStep6Text(ledger));
    redigestManifest(files);

    const publishedRuntimeScfIds = new Set(input.publishedRuntimeScfIds);
    publishedRuntimeScfIds.add(packets.packets[1].scfId);

    const result = validateStep6DraftRecoveryArtifactSet({
      ...input,
      files,
      publishedRuntimeScfIds,
    });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP6_REASON_CODES.DRAFT_FLAG_VIOLATION);
    expect(codes).toContain(STEP6_REASON_CODES.DRAFT_LEAKED_TO_PUBLISHED_RUNTIME);
    expect(codes).toContain(STEP6_REASON_CODES.PREMATURE_PROMOTION_VIOLATION);
  });

  it("Layer 6 rejects FHIR resource paths and SSN patterns in any Step 6 artifact", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    files.set(
      "REVIEW-INDEX.md",
      `${files.get("REVIEW-INDEX.md")}\nLeaked Patient/12345 and 123-45-6789\n`,
    );
    redigestManifest(files);

    const result = validateStep6DraftRecoveryArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    expect(result.issues.map((i) => i.reasonCode)).toContain(
      STEP6_REASON_CODES.PHI_OR_FHIR_PATTERN_DETECTED,
    );
  });

  it("Layer 2 rejects truncated references, flipped verified flags, or mutated digestExemptionIds even with refreshed digests", () => {
    // 1. Truncate references array while leaving summary counts intact
    const input1 = loadLiveFixtureInput();
    const files1 = new Map(input1.files);
    const packets1 = JSON.parse(files1.get("draft-recovery-packets.json")!) as {
      packets: Array<{
        suggestions: Array<{
          references: Array<{ verified: boolean; digestExemptionIds: string[] }>;
        }>;
      }>;
    };
    packets1.packets[0].suggestions[0].references.pop();
    files1.set("draft-recovery-packets.json", canonicalStep6Text(packets1));
    redigestManifest(files1);
    const res1 = validateStep6DraftRecoveryArtifactSet({ ...input1, files: files1 });
    expect(res1.passed).toBe(false);
    expect(res1.issues.map((i) => i.reasonCode)).toContain(
      STEP6_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
    );

    // 2. Flip verified flag on a reference while leaving summary counts intact
    const input2 = loadLiveFixtureInput();
    const files2 = new Map(input2.files);
    const packets2 = JSON.parse(files2.get("draft-recovery-packets.json")!) as {
      packets: Array<{
        suggestions: Array<{
          references: Array<{ verified: boolean; digestExemptionIds: string[] }>;
        }>;
      }>;
    };
    packets2.packets[0].suggestions[0].references[0].verified =
      !packets2.packets[0].suggestions[0].references[0].verified;
    files2.set("draft-recovery-packets.json", canonicalStep6Text(packets2));
    redigestManifest(files2);
    const res2 = validateStep6DraftRecoveryArtifactSet({ ...input2, files: files2 });
    expect(res2.passed).toBe(false);
    expect(res2.issues.map((i) => i.reasonCode)).toContain(
      STEP6_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
    );

    // 3. Strip digestExemptionIds on a reference while leaving referenceSummary intact
    const input3 = loadLiveFixtureInput();
    const files3 = new Map(input3.files);
    const packets3 = JSON.parse(files3.get("draft-recovery-packets.json")!) as {
      packets: Array<{
        suggestions: Array<{
          references: Array<{ verified: boolean; digestExemptionIds: string[] }>;
        }>;
      }>;
    };
    packets3.packets[0].suggestions[0].references[0].digestExemptionIds = [];
    files3.set("draft-recovery-packets.json", canonicalStep6Text(packets3));
    redigestManifest(files3);
    const res3 = validateStep6DraftRecoveryArtifactSet({ ...input3, files: files3 });
    expect(res3.passed).toBe(false);
    expect(res3.issues.map((i) => i.reasonCode)).toContain(
      STEP6_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
    );
  });
});
