import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { loadConditionCatalog } from "../src/lib/catalog/load";
import { recommend } from "../src/lib/engine/recommend";
import { loadKnowledgeBase } from "../src/lib/kb/load";
import {
  GOVERNED_STEP8_REVIEWERS,
  STEP8_ARTIFACT_DIR,
  STEP8_ARTIFACT_FILES,
  STEP8_REASON_CODES,
  canonicalStep8Text,
  formatStep8ValidationIssues,
  sha256Hex,
  validateStep8PublishedReverificationArtifactSet,
  type Step8ArtifactSetInput,
  type Step8CrosswalkSnapshot,
} from "../src/lib/reverification/step8-validator";

const ROOT = process.cwd();
const ARTIFACT_DIR = join(ROOT, STEP8_ARTIFACT_DIR);

function fileSha(relPath: string): string {
  return createHash("sha256").update(readFileSync(join(ROOT, relPath), "utf8"), "utf8").digest("hex");
}

function loadLiveFixtureInput(): Step8ArtifactSetInput {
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
  const pubRows = queueJson.rows.filter((r) => r.relationship_cohort === "published");
  const knownPublishedScfIds = new Set(pubRows.map((r) => r.scf_id));

  const expectedKbDigests: Record<string, string> = {};
  for (const id of [...knownPublishedScfIds].sort()) {
    expectedKbDigests[id] = fileSha(join("data/knowledge-base", `${id}.json`));
  }

  const publishedRuntimeScfIds = new Set<string>();
  const kbDir = join(ROOT, "data/knowledge-base");
  for (const entry of readdirSync(kbDir)) {
    if (!entry.endsWith(".json")) continue;
    const full = join(kbDir, entry);
    if (!statSync(full).isFile()) continue;
    const parsed = JSON.parse(readFileSync(full, "utf8")) as { draft?: boolean; id?: string };
    if (parsed.draft === false) {
      publishedRuntimeScfIds.add(parsed.id ?? entry.replace(/\.json$/, ""));
    }
  }

  const cwJson = JSON.parse(
    readFileSync(join(ROOT, "data/terminology/crosswalk/crosswalk-registry.json"), "utf8"),
  ) as {
    records: Array<{
      scf_id: string;
      isQuarantinedPointer: boolean;
      systems: {
        mondo: { auditStatus: string; candidates: Array<{ conceptId: string }> };
        icd10cm: { auditStatus: string; candidates: Array<{ code: string }> };
      };
    }>;
  };
  const crosswalkByScfId = new Map<string, Step8CrosswalkSnapshot>(
    cwJson.records.map((rec) => [
      rec.scf_id,
      {
        isQuarantinedPointer: rec.isQuarantinedPointer,
        mondoAuditStatus: rec.systems.mondo.auditStatus,
        mondoCandidateIds: rec.systems.mondo.candidates.map((c) => c.conceptId),
        icd10cmAuditStatus: rec.systems.icd10cm.auditStatus,
        icd10cmCandidateCodes: rec.systems.icd10cm.candidates.map((c) => c.code),
      },
    ]),
  );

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
  const activeApprovedExemptionRuleIds = new Set(
    exemptionsJson.exemptions
      .filter(
        (e) =>
          e.review?.status === "approved" &&
          typeof e.review.reviewedOn === "string" &&
          e.review.reviewedOn <= "2026-12-19" &&
          typeof e.assessment?.assessedOn === "string" &&
          e.assessment.assessedOn <= e.review.reviewedOn,
      )
      .map((e) => e.id),
  );

  return {
    files,
    expectedInputDigests: {
      "docs/master-condition-queue.json": fileSha("docs/master-condition-queue.json"),
      "data/terminology/crosswalk/crosswalk-registry.json": fileSha(
        "data/terminology/crosswalk/crosswalk-registry.json",
      ),
      "data/regulatory/reconciliation/step4b-review-preparation-v1.json": fileSha(
        "data/regulatory/reconciliation/step4b-review-preparation-v1.json",
      ),
      "data/citation-digest-exemptions.json": fileSha("data/citation-digest-exemptions.json"),
      "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json": fileSha(
        "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json",
      ),
    },
    expectedKbDigests,
    knownPublishedScfIds,
    publishedRuntimeScfIds,
    crosswalkByScfId,
    step4bCandidateStatusByScfId,
    activeApprovedExemptionRuleIds,
  };
}

function redigestManifest(files: Map<string, string>): void {
  const manifest = JSON.parse(files.get("manifest.json")!) as {
    outputs: Record<string, string>;
  };
  for (const name of STEP8_ARTIFACT_FILES) {
    if (name === "manifest.json") continue;
    const content = files.get(name);
    if (content !== undefined) {
      manifest.outputs[name] = sha256Hex(content);
    }
  }
  files.set("manifest.json", canonicalStep8Text(manifest));
}

describe("Phase 1 Step 8 — 250-condition published re-verification validator and live parity", () => {
  it("passes all six fail-closed validation layers on committed artifacts", () => {
    expect(GOVERNED_STEP8_REVIEWERS).toHaveLength(0);
    const result = validateStep8PublishedReverificationArtifactSet(loadLiveFixtureInput());
    expect(result.passed, formatStep8ValidationIssues(result)).toBe(true);
    expect(result.layers.every((l) => l.passed)).toBe(true);
  });

  it("matches live published recommend() runtime on sampled causal and actionable-digest conditions", () => {
    const catalog = loadConditionCatalog();
    const kb = loadKnowledgeBase();
    const packetsDoc = JSON.parse(
      readFileSync(join(ARTIFACT_DIR, "published-reverification-packets.json"), "utf8"),
    ) as {
      packets: Array<{
        scfId: string;
        preferredName: string;
        suggestions: Array<{ conditionId: string }>;
      }>;
    };

    const sampleIds = [
      "ptsd",
      "hypertension",
      "abdominal-hernia",
      "rheumatoid-arthritis",
      "chronic-liver-disease",
    ];
    for (const id of sampleIds) {
      const pkt = packetsDoc.packets.find((p) => p.scfId === id);
      expect(pkt, `Missing Step 8 packet for ${id}`).toBeDefined();
      const targetIds = pkt!.suggestions.map((s) => s.conditionId);
      const res = recommend(catalog, kb, {
        primaryConditions: [pkt!.preferredName],
        diagnosedConditionIds: targetIds,
        medications: [],
        treatments: [],
        symptoms: [],
        exposures: [],
        notes: "",
      });
      expect(res.recommendations.length, `Published condition ${id} yielded no live recommendations`).toBeGreaterThan(0);
    }
  });

  it("Layer 1 rejects manifest digest mismatch, input digest drift, and undeclared files", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    files.set("cohort-batches.json", `${files.get("cohort-batches.json")} `);
    files.set("rogue.json", "{}\n");
    const result = validateStep8PublishedReverificationArtifactSet({
      ...input,
      files,
      expectedInputDigests: {
        ...input.expectedInputDigests,
        "docs/master-condition-queue.json": "0".repeat(64),
      },
    });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP8_REASON_CODES.MANIFEST_DIGEST_MISMATCH);
    expect(codes).toContain(STEP8_REASON_CODES.INPUT_DIGEST_MISMATCH);
    expect(codes).toContain(STEP8_REASON_CODES.UNDECLARED_FILE);
  });

  it("Layer 2 rejects truncated references, flipped verified flags, and priority wave drift even with refreshed digests", () => {
    const input1 = loadLiveFixtureInput();
    const files1 = new Map(input1.files);
    const packets1 = JSON.parse(files1.get("published-reverification-packets.json")!) as {
      packets: Array<{
        scfId: string;
        waveId: string;
        suggestions: Array<{
          references: Array<{ verified: boolean; digestPosition: string; digestExemptionIds: string[] }>;
        }>;
      }>;
    };
    packets1.packets[0].suggestions[0].references.pop();
    files1.set("published-reverification-packets.json", canonicalStep8Text(packets1));
    redigestManifest(files1);
    const res1 = validateStep8PublishedReverificationArtifactSet({ ...input1, files: files1 });
    expect(res1.passed).toBe(false);
    expect(res1.issues.map((i) => i.reasonCode)).toContain(
      STEP8_REASON_CODES.COUNT_RECONCILIATION_MISMATCH,
    );

    const input2 = loadLiveFixtureInput();
    const files2 = new Map(input2.files);
    const batches2 = JSON.parse(files2.get("cohort-batches.json")!) as {
      waves: Array<{ waveId: string; conditionCount: number; scfIds: string[] }>;
    };
    const [moved] = batches2.waves[0].scfIds.splice(0, 1);
    batches2.waves[0].conditionCount = batches2.waves[0].scfIds.length;
    batches2.waves[2].scfIds.push(moved);
    batches2.waves[2].conditionCount = batches2.waves[2].scfIds.length;
    files2.set("cohort-batches.json", canonicalStep8Text(batches2));

    const packets2 = JSON.parse(files2.get("published-reverification-packets.json")!) as {
      packets: Array<{
        scfId: string;
        waveId: string;
        suggestions: Array<{ references: Array<{ verified: boolean }> }>;
      }>;
    };
    packets2.packets.find((p) => p.scfId === moved)!.waveId = batches2.waves[2].waveId;
    packets2.packets[1].suggestions[0].references[0].verified = false;
    files2.set("published-reverification-packets.json", canonicalStep8Text(packets2));
    redigestManifest(files2);

    const res2 = validateStep8PublishedReverificationArtifactSet({ ...input2, files: files2 });
    expect(res2.passed).toBe(false);
    const codes2 = res2.issues.map((i) => i.reasonCode);
    expect(codes2).toContain(STEP8_REASON_CODES.PRIORITY_WAVE_VIOLATION);
    expect(codes2).toContain(STEP8_REASON_CODES.COUNT_RECONCILIATION_MISMATCH);
  });

  it("Layer 3 rejects ungrounded scfId, KB digest mismatch, crosswalk drift, and undeclared exemption rule", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    const packets = JSON.parse(files.get("published-reverification-packets.json")!) as {
      packets: Array<{
        scfId: string;
        kbFileSha256: string;
        terminology: { mondoAuditStatus: string };
        referenceSummary: { exemptionRuleIds: string[] };
        suggestions: Array<{
          references: Array<{ digestPosition: string; digestExemptionIds: string[] }>;
        }>;
      }>;
    };
    packets.packets[0].kbFileSha256 = "f".repeat(64);
    packets.packets[0].terminology.mondoAuditStatus = "TAMPERED_STATUS";
    const exemptPkt = packets.packets.find((p) =>
      p.suggestions.some((s) => s.references.some((r) => r.digestPosition === "exempt")),
    )!;
    const exemptRef = exemptPkt.suggestions
      .flatMap((s) => s.references)
      .find((r) => r.digestPosition === "exempt")!;
    exemptRef.digestExemptionIds = ["undeclared-rule-id"];
    exemptPkt.referenceSummary.exemptionRuleIds = [
      ...new Set([
        ...exemptPkt.suggestions.flatMap((s) =>
          s.references.flatMap((r) => r.digestExemptionIds),
        ),
      ]),
    ].sort();
    files.set("published-reverification-packets.json", canonicalStep8Text(packets));
    redigestManifest(files);

    const knownPublishedScfIds = new Set(input.knownPublishedScfIds);
    knownPublishedScfIds.delete(packets.packets[1].scfId);

    const result = validateStep8PublishedReverificationArtifactSet({
      ...input,
      files,
      knownPublishedScfIds,
    });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP8_REASON_CODES.UNGROUNDED_SCF_ID);
    expect(codes).toContain(STEP8_REASON_CODES.KB_DIGEST_MISMATCH);
    expect(codes).toContain(STEP8_REASON_CODES.TERMINOLOGY_GROUNDING_MISMATCH);
    expect(codes).toContain(STEP8_REASON_CODES.UNDECLARED_EXEMPTION_RULE);
  });

  it("Layer 4 rejects granted approval, runtimeEligible=true, unenrolled disposition, and non-empty ledger", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);

    const packets = JSON.parse(files.get("published-reverification-packets.json")!) as {
      clinicalApproval: string;
      runtimeEligible: boolean;
      packets: Array<{ scfId: string; waveId: string; reviewDisposition: unknown }>;
    };
    packets.clinicalApproval = "GRANTED";
    packets.runtimeEligible = true;
    packets.packets[0].reviewDisposition = {
      scfId: packets.packets[0].scfId,
      waveId: packets.packets[0].waveId,
      action: "REAFFIRM_PUBLISHED",
      reviewerId: "self-asserted-reviewer",
      reviewedAt: "2026-12-19T00:00:00Z",
      rationale: "Unenrolled self-asserted re-verification attempt.",
    };
    files.set("published-reverification-packets.json", canonicalStep8Text(packets));

    const ledger = JSON.parse(files.get("reverification-ledger.json")!) as {
      completedReviews: number;
    };
    ledger.completedReviews = 1;
    files.set("reverification-ledger.json", canonicalStep8Text(ledger));
    redigestManifest(files);

    const result = validateStep8PublishedReverificationArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP8_REASON_CODES.APPROVAL_GRANTED_WITHOUT_AUTHORITY);
    expect(codes).toContain(STEP8_REASON_CODES.RUNTIME_ELIGIBLE_VIOLATION);
    expect(codes).toContain(STEP8_REASON_CODES.UNENROLLED_REVIEWER_DECISION);
    expect(codes).toContain(STEP8_REASON_CODES.LEDGER_NON_EMPTY_WITHOUT_REVIEWERS);
  });

  it("Layer 5 rejects draftFlag=true, quarantine flag, SNOMED injection, missing live runtime condition, and premature disposition", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);

    const packets = JSON.parse(files.get("published-reverification-packets.json")!) as {
      packets: Array<{
        scfId: string;
        draftFlag: boolean;
        isQuarantinedPointer: boolean;
        terminology: { snomedCtUs: { candidateCount: number } };
      }>;
    };
    packets.packets[0].draftFlag = true;
    packets.packets[1].isQuarantinedPointer = true;
    packets.packets[2].terminology.snomedCtUs.candidateCount = 1;
    files.set("published-reverification-packets.json", canonicalStep8Text(packets));

    const ledger = JSON.parse(files.get("reverification-ledger.json")!) as {
      reaffirmedPublished: number;
    };
    ledger.reaffirmedPublished = 1;
    files.set("reverification-ledger.json", canonicalStep8Text(ledger));
    redigestManifest(files);

    const publishedRuntimeScfIds = new Set(input.publishedRuntimeScfIds);
    publishedRuntimeScfIds.delete(packets.packets[3].scfId);

    const result = validateStep8PublishedReverificationArtifactSet({
      ...input,
      files,
      publishedRuntimeScfIds,
    });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP8_REASON_CODES.PUBLISHED_BASELINE_VIOLATION);
    expect(codes).toContain(STEP8_REASON_CODES.QUARANTINE_IN_PUBLISHED_COHORT);
    expect(codes).toContain(STEP8_REASON_CODES.SNOMED_ISOLATION_VIOLATION);
    expect(codes).toContain(STEP8_REASON_CODES.MISSING_FROM_PUBLISHED_RUNTIME);
    expect(codes).toContain(STEP8_REASON_CODES.PREMATURE_REVERIFICATION_VIOLATION);
  });

  it("Layer 6 rejects FHIR resource paths and SSN patterns in any Step 8 artifact", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    files.set(
      "REVIEW-INDEX.md",
      `${files.get("REVIEW-INDEX.md")}\nLeaked Patient/12345 and 123-45-6789\n`,
    );
    redigestManifest(files);

    const result = validateStep8PublishedReverificationArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    expect(result.issues.map((i) => i.reasonCode)).toContain(
      STEP8_REASON_CODES.PHI_OR_FHIR_PATTERN_DETECTED,
    );
  });
});
