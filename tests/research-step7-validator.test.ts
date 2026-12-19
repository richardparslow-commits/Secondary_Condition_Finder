import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { loadConditionCatalog } from "../src/lib/catalog/load";
import { recommend } from "../src/lib/engine/recommend";
import { loadKnowledgeBase } from "../src/lib/kb/load";
import {
  GOVERNED_STEP7_REVIEWERS,
  STEP7_ARTIFACT_DIR,
  STEP7_ARTIFACT_FILES,
  STEP7_REASON_CODES,
  canonicalStep7Text,
  formatStep7ValidationIssues,
  sha256Hex,
  validateStep7NoSuggestionArtifactSet,
  type Step7ArtifactSetInput,
  type Step7CrosswalkSnapshot,
} from "../src/lib/research/step7-validator";

const ROOT = process.cwd();
const ARTIFACT_DIR = join(ROOT, STEP7_ARTIFACT_DIR);

function fileSha(relPath: string): string {
  return createHash("sha256").update(readFileSync(join(ROOT, relPath), "utf8"), "utf8").digest("hex");
}

function loadLiveFixtureInput(): Step7ArtifactSetInput {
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
  const noSugRows = queueJson.rows.filter((r) => r.relationship_cohort === "no_suggestion");
  const knownNoSuggestionScfIds = new Set(noSugRows.map((r) => r.scf_id));

  const expectedKbDigests: Record<string, string> = {};
  for (const id of [...knownNoSuggestionScfIds].sort()) {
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

  const cwJson = JSON.parse(
    readFileSync(join(ROOT, "data/terminology/crosswalk/crosswalk-registry.json"), "utf8"),
  ) as {
    records: Array<{
      scf_id: string;
      isQuarantinedPointer: boolean;
      quarantinePointerFor: string | null;
      systems: {
        mondo: { auditStatus: string; candidates: Array<{ conceptId: string }> };
        icd10cm: { auditStatus: string; candidates: Array<{ code: string }> };
      };
    }>;
  };
  const crosswalkByScfId = new Map<string, Step7CrosswalkSnapshot>(
    cwJson.records.map((rec) => [
      rec.scf_id,
      {
        isQuarantinedPointer: rec.isQuarantinedPointer,
        quarantinePointerFor: rec.quarantinePointerFor,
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
      "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json": fileSha(
        "data/pilot/step5-13-scenarios/reviewer-throughput-ledger.json",
      ),
    },
    expectedKbDigests,
    knownNoSuggestionScfIds,
    publishedRuntimeScfIds,
    crosswalkByScfId,
    step4bCandidateStatusByScfId,
  };
}

function redigestManifest(files: Map<string, string>): void {
  const manifest = JSON.parse(files.get("manifest.json")!) as {
    outputs: Record<string, string>;
  };
  for (const name of STEP7_ARTIFACT_FILES) {
    if (name === "manifest.json") continue;
    const content = files.get(name);
    if (content !== undefined) {
      manifest.outputs[name] = sha256Hex(content);
    }
  }
  files.set("manifest.json", canonicalStep7Text(manifest));
}

describe("Phase 1 Step 7 — 245-condition no-suggestion cohort validator and live isolation", () => {
  it("passes all six fail-closed validation layers on committed artifacts", () => {
    expect(GOVERNED_STEP7_REVIEWERS).toHaveLength(0);
    const result = validateStep7NoSuggestionArtifactSet(loadLiveFixtureInput());
    expect(result.passed, formatStep7ValidationIssues(result)).toBe(true);
    expect(result.layers.every((l) => l.passed)).toBe(true);
  });

  it("keeps Step 7 no-suggestion and quarantined conditions yielding zero published recommendations", () => {
    const catalog = loadConditionCatalog();
    const kb = loadKnowledgeBase();
    const packetsDoc = JSON.parse(
      readFileSync(join(ARTIFACT_DIR, "no-suggestion-packets.json"), "utf8"),
    ) as {
      packets: Array<{ scfId: string; preferredName: string; waveId: string; isQuarantinedPointer: boolean }>;
    };

    const sample = [
      ...packetsDoc.packets.filter((p) => p.waveId === "WAVE-01").slice(0, 3),
      ...packetsDoc.packets.filter((p) => p.isQuarantinedPointer),
    ];
    expect(sample.length).toBe(6);

    for (const pkt of sample) {
      const res = recommend(catalog, kb, {
        primaryConditions: [pkt.preferredName],
        diagnosedConditionIds: [pkt.scfId],
        medications: [],
        treatments: [],
        symptoms: [],
        exposures: [],
        notes: "",
      });
      expect(res.recommendations, `Step 7 condition ${pkt.scfId} leaked into recommend()`).toHaveLength(0);
    }
  });

  it("Layer 1 rejects manifest digest mismatch, input digest drift, and undeclared files", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    files.set("cohort-batches.json", `${files.get("cohort-batches.json")} `);
    files.set("rogue.json", "{}\n");
    const result = validateStep7NoSuggestionArtifactSet({
      ...input,
      files,
      expectedInputDigests: {
        ...input.expectedInputDigests,
        "docs/master-condition-queue.json": "0".repeat(64),
      },
    });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP7_REASON_CODES.MANIFEST_DIGEST_MISMATCH);
    expect(codes).toContain(STEP7_REASON_CODES.INPUT_DIGEST_MISMATCH);
    expect(codes).toContain(STEP7_REASON_CODES.UNDECLARED_FILE);
  });

  it("Layer 2 rejects truncated todos, duplicate scfId, and Wave 1 priority drift even with refreshed digests", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);

    const batches = JSON.parse(files.get("cohort-batches.json")!) as {
      waves: Array<{ waveId: string; conditionCount: number; scfIds: string[] }>;
    };
    const qTrapIdx = batches.waves[0].scfIds.indexOf("acquired-syndactyly");
    const [moved] = batches.waves[0].scfIds.splice(qTrapIdx, 1);
    batches.waves[0].conditionCount = batches.waves[0].scfIds.length;
    batches.waves[1].scfIds.push(moved, moved);
    batches.waves[1].conditionCount = batches.waves[1].scfIds.length;
    files.set("cohort-batches.json", canonicalStep7Text(batches));

    const packets = JSON.parse(files.get("no-suggestion-packets.json")!) as {
      packets: Array<{ scfId: string; waveId: string; openTodos: string[] }>;
    };
    const movedPkt = packets.packets.find((p) => p.scfId === moved)!;
    movedPkt.waveId = batches.waves[1].waveId;
    packets.packets[0].openTodos.pop();
    files.set("no-suggestion-packets.json", canonicalStep7Text(packets));
    redigestManifest(files);

    const result = validateStep7NoSuggestionArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP7_REASON_CODES.DUPLICATE_SCF_ID);
    expect(codes).toContain(STEP7_REASON_CODES.WAVE1_PRIORITY_VIOLATION);
    expect(codes).toContain(STEP7_REASON_CODES.COUNT_RECONCILIATION_MISMATCH);
  });

  it("Layer 3 rejects ungrounded scfId, KB digest mismatch, crosswalk drift, and missing Q-trap flag", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    const packets = JSON.parse(files.get("no-suggestion-packets.json")!) as {
      packets: Array<{
        scfId: string;
        kbFileSha256: string;
        riskFlags: string[];
        terminology: { icd10cmCandidateCodes: string[]; icd10cmCandidateCount: number };
      }>;
    };
    const qTrap = packets.packets.find((p) => p.scfId === "acquired-syndactyly")!;
    qTrap.kbFileSha256 = "f".repeat(64);
    qTrap.riskFlags = [];
    qTrap.terminology.icd10cmCandidateCodes = [];
    qTrap.terminology.icd10cmCandidateCount = 0;
    files.set("no-suggestion-packets.json", canonicalStep7Text(packets));
    redigestManifest(files);

    const knownNoSuggestionScfIds = new Set(input.knownNoSuggestionScfIds);
    knownNoSuggestionScfIds.delete(packets.packets[1].scfId);

    const result = validateStep7NoSuggestionArtifactSet({
      ...input,
      files,
      knownNoSuggestionScfIds,
    });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP7_REASON_CODES.UNGROUNDED_SCF_ID);
    expect(codes).toContain(STEP7_REASON_CODES.KB_DIGEST_MISMATCH);
    expect(codes).toContain(STEP7_REASON_CODES.TERMINOLOGY_GROUNDING_MISMATCH);
    expect(codes).toContain(STEP7_REASON_CODES.CONGENITAL_Q_TRAP_MISSING);
  });

  it("Layer 4 rejects granted approval, runtimeEligible=true, unenrolled disposition, and non-empty ledger", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);

    const packets = JSON.parse(files.get("no-suggestion-packets.json")!) as {
      clinicalApproval: string;
      runtimeEligible: boolean;
      packets: Array<{ scfId: string; waveId: string; reviewDisposition: unknown }>;
    };
    packets.clinicalApproval = "GRANTED";
    packets.runtimeEligible = true;
    packets.packets[0].reviewDisposition = {
      scfId: packets.packets[0].scfId,
      waveId: packets.packets[0].waveId,
      action: "CLOSE_INSUFFICIENT_EVIDENCE",
      reviewerId: "self-asserted-reviewer",
      reviewedAt: "2026-12-19T00:00:00Z",
      rationale: "Unenrolled self-asserted disposition attempt.",
    };
    files.set("no-suggestion-packets.json", canonicalStep7Text(packets));

    const ledger = JSON.parse(files.get("research-ledger.json")!) as {
      completedReviews: number;
    };
    ledger.completedReviews = 1;
    files.set("research-ledger.json", canonicalStep7Text(ledger));
    redigestManifest(files);

    const result = validateStep7NoSuggestionArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP7_REASON_CODES.APPROVAL_GRANTED_WITHOUT_AUTHORITY);
    expect(codes).toContain(STEP7_REASON_CODES.RUNTIME_ELIGIBLE_VIOLATION);
    expect(codes).toContain(STEP7_REASON_CODES.UNENROLLED_REVIEWER_DECISION);
    expect(codes).toContain(STEP7_REASON_CODES.LEDGER_NON_EMPTY_WITHOUT_REVIEWERS);
  });

  it("Layer 5 rejects quarantine authoring promotion, SNOMED injection, draftFlag=false, runtime leak, and premature promotion", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);

    const packets = JSON.parse(files.get("no-suggestion-packets.json")!) as {
      packets: Array<{
        scfId: string;
        isQuarantinedPointer: boolean;
        authoringAllowed: boolean;
        draftFlag: boolean;
        terminology: { snomedCtUs: { candidateCount: number } };
      }>;
    };
    const qPkt = packets.packets.find((p) => p.isQuarantinedPointer)!;
    qPkt.authoringAllowed = true;
    packets.packets[0].draftFlag = false;
    packets.packets[0].terminology.snomedCtUs.candidateCount = 1;
    files.set("no-suggestion-packets.json", canonicalStep7Text(packets));

    const ledger = JSON.parse(files.get("research-ledger.json")!) as {
      authoredAndPromoted: number;
    };
    ledger.authoredAndPromoted = 1;
    files.set("research-ledger.json", canonicalStep7Text(ledger));
    redigestManifest(files);

    const publishedRuntimeScfIds = new Set(input.publishedRuntimeScfIds);
    publishedRuntimeScfIds.add(packets.packets[1].scfId);

    const result = validateStep7NoSuggestionArtifactSet({
      ...input,
      files,
      publishedRuntimeScfIds,
    });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP7_REASON_CODES.QUARANTINE_ISOLATION_VIOLATION);
    expect(codes).toContain(STEP7_REASON_CODES.DRAFT_OR_EMPTY_SUGGESTION_VIOLATION);
    expect(codes).toContain(STEP7_REASON_CODES.SNOMED_ISOLATION_VIOLATION);
    expect(codes).toContain(STEP7_REASON_CODES.LEAKED_TO_PUBLISHED_RUNTIME);
    expect(codes).toContain(STEP7_REASON_CODES.PREMATURE_PROMOTION_VIOLATION);
  });

  it("Layer 6 rejects FHIR resource paths and SSN patterns in any Step 7 artifact", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    files.set(
      "REVIEW-INDEX.md",
      `${files.get("REVIEW-INDEX.md")}\nLeaked Patient/12345 and 123-45-6789\n`,
    );
    redigestManifest(files);

    const result = validateStep7NoSuggestionArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    expect(result.issues.map((i) => i.reasonCode)).toContain(
      STEP7_REASON_CODES.PHI_OR_FHIR_PATTERN_DETECTED,
    );
  });
});
