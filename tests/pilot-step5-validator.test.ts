import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { loadConditionCatalog } from "../src/lib/catalog/load";
import { recommend } from "../src/lib/engine/recommend";
import { loadKnowledgeBase } from "../src/lib/kb/load";
import {
  GOVERNED_PILOT_REVIEWERS,
  PILOT_ARTIFACT_DIR,
  PILOT_ARTIFACT_FILES,
  PILOT_REASON_CODES,
  canonicalPilotText,
  formatPilotValidationIssues,
  sha256Hex,
  validateStep5PilotArtifactSet,
  type PilotArtifactSetInput,
} from "../src/lib/pilot/step5-validator";

const ROOT = process.cwd();
const ARTIFACT_DIR = join(ROOT, PILOT_ARTIFACT_DIR);

function fileSha(relPath: string): string {
  return createHash("sha256").update(readFileSync(join(ROOT, relPath), "utf8"), "utf8").digest("hex");
}

function loadLiveFixtureInput(): PilotArtifactSetInput {
  const files = new Map<string, string>();
  for (const name of readdirSync(ARTIFACT_DIR).sort()) {
    files.set(name, readFileSync(join(ARTIFACT_DIR, name), "utf8"));
  }

  const queueJson = JSON.parse(readFileSync(join(ROOT, "docs/master-condition-queue.json"), "utf8")) as {
    rows: Array<{ scf_id: string }>;
  };
  const part4CodesJson = JSON.parse(
    readFileSync(join(ROOT, "data/regulatory/ecfr-part4-inventory/diagnostic-codes.json"), "utf8"),
  ) as { codes: Array<{ code: string }> };
  const part4SectionsJson = JSON.parse(
    readFileSync(join(ROOT, "data/regulatory/ecfr-part4-inventory/section-and-rule-inventory.json"), "utf8"),
  ) as { sections: Array<{ sectionId: string }> };

  return {
    files,
    expectedInputDigests: {
      masterConditionQueue: fileSha("docs/master-condition-queue.json"),
      crosswalkManifest: fileSha("data/terminology/crosswalk/manifest.json"),
      crosswalkRegistry: fileSha("data/terminology/crosswalk/crosswalk-registry.json"),
      adjudicationManifest: fileSha("data/terminology/adjudication-packets/packet-manifest.json"),
      part4Manifest: fileSha("data/regulatory/ecfr-part4-inventory/manifest.json"),
      part4DiagnosticCodes: fileSha("data/regulatory/ecfr-part4-inventory/diagnostic-codes.json"),
      part4Sections: fileSha("data/regulatory/ecfr-part4-inventory/section-and-rule-inventory.json"),
    },
    knownScfIds: new Set(queueJson.rows.map((r) => r.scf_id)),
    knownPart4Codes: new Set(part4CodesJson.codes.map((c) => c.code)),
    knownPart4Sections: new Set(part4SectionsJson.sections.map((s) => String(s.sectionId))),
  };
}

function redigestManifest(files: Map<string, string>): void {
  const manifest = JSON.parse(files.get("manifest.json")!) as {
    outputDigests: Record<string, string>;
  };
  for (const name of PILOT_ARTIFACT_FILES) {
    if (name === "manifest.json") continue;
    const content = files.get(name);
    if (content !== undefined) {
      manifest.outputDigests[name] = sha256Hex(content);
    }
  }
  files.set("manifest.json", canonicalPilotText(manifest));
}

describe("Phase 1 Step 5 — 13-scenario pilot harness validator and live engine checks", () => {
  it("passes all six fail-closed validation layers on committed artifacts", () => {
    expect(GOVERNED_PILOT_REVIEWERS).toHaveLength(0);
    const result = validateStep5PilotArtifactSet(loadLiveFixtureInput());
    expect(result.passed, formatPilotValidationIssues(result)).toBe(true);
    expect(result.layers.every((l) => l.passed)).toBe(true);
  });

  it("matches live recommend() engine behavior on published, draft, no-suggestion, and association-only pilot scenarios", () => {
    const catalog = loadConditionCatalog();
    const kb = loadKnowledgeBase();
    const scenariosDoc = JSON.parse(
      readFileSync(join(ARTIFACT_DIR, "scenarios.json"), "utf8"),
    ) as {
      scenarios: Array<{
        scenarioId: string;
        syntheticIntake: {
          primaryConditions: string[];
          diagnosedConditionIds: string[];
          medications: string[];
          treatments: string[];
          symptoms: string[];
          exposures: string[];
          notes: string;
        };
      }>;
    };

    const byId = new Map(scenariosDoc.scenarios.map((s) => [s.scenarioId, s]));

    // S01: historical published control still surfaces ED, now guarded at runtime.
    // Do not change the pinned synthetic artifact or its historical approval fields.
    const s01 = recommend(catalog, kb, byId.get("S01-published-supported-pathway")!.syntheticIntake);
    const edRec = s01.recommendations.find((r) => r.conditionId === "erectile-dysfunction");
    expect(edRec).toBeDefined();
    expect(edRec?.etiologicalConsensus).toBe("NOT_ESTABLISHED");
    expect(edRec?.contributingPrimaries[0].nexusClaim?.nexusClassification).toBe("ASSOCIATION_ONLY");
    expect(edRec?.contributingPrimaries[0].evidentiaryProfile?.vaNexusProbabilityAlignment).toBe("NOT_ASSERTED");
    expect(edRec?.contributingPrimaries[0].rationale).toContain("not a PTSD-specific aggravation study");
    expect(edRec?.contributingPrimaries.length).toBeGreaterThan(0);

    // S02: draft tinnitus KB is excluded from published runtime
    const s02 = recommend(catalog, kb, byId.get("S02-draft-recovery-isolation")!.syntheticIntake);
    expect(s02.recommendations).toHaveLength(0);

    // S03: no-suggestion lumbar-strain yields zero recommendations and appears in unmappedPrimaries
    const s03 = recommend(catalog, kb, byId.get("S03-no-suggestion-non-finding")!.syntheticIntake);
    expect(s03.recommendations).toHaveLength(0);
    expect(s03.unmappedPrimaries).toHaveLength(1);
    expect(s03.unmappedPrimaries[0].toLowerCase()).toContain("lumbar");

    // S08: published PTSD -> sleep-apnea remains ASSOCIATION_ONLY
    const s08 = recommend(catalog, kb, byId.get("S08-insufficient-evidence-association-only")!.syntheticIntake);
    const osaRec = s08.recommendations.find((r) => r.conditionId === "sleep-apnea");
    expect(osaRec).toBeDefined();
    expect(osaRec?.etiologicalConsensus).toBe("NOT_ESTABLISHED");

    // S13: published PTSD -> migraine-headaches remains ASSOCIATION_ONLY
    const s13 = recommend(catalog, kb, byId.get("S13-insufficient-information-missing-facts")!.syntheticIntake);
    const migRec = s13.recommendations.find((r) => r.conditionId === "migraine-headaches");
    expect(migRec).toBeDefined();
    expect(migRec?.etiologicalConsensus).toBe("NOT_ESTABLISHED");
  });

  it("Layer 1 rejects manifest digest mismatch and undeclared files", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    files.set("scenarios.json", `${files.get("scenarios.json")} `);
    files.set("rogue.json", "{}\n");
    const result = validateStep5PilotArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    expect(result.issues.map((i) => i.reasonCode)).toContain(PILOT_REASON_CODES.MANIFEST_DIGEST_MISMATCH);
    expect(result.issues.map((i) => i.reasonCode)).toContain(PILOT_REASON_CODES.UNDECLARED_FILE);
  });

  it("Layer 2 rejects missing scenario category and duplicate scenario ID", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    const scenarios = JSON.parse(files.get("scenarios.json")!) as {
      scenarios: Array<{ scenarioId: string; category: string }>;
    };
    scenarios.scenarios[1] = { ...scenarios.scenarios[0] };
    files.set("scenarios.json", canonicalPilotText(scenarios));
    redigestManifest(files);
    const result = validateStep5PilotArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    expect(result.issues.map((i) => i.reasonCode)).toContain(PILOT_REASON_CODES.DUPLICATE_SCENARIO_ID);
    expect(result.issues.map((i) => i.reasonCode)).toContain(PILOT_REASON_CODES.MISSING_REQUIRED_CATEGORY);
  });

  it("Layer 3 rejects ungrounded scf_id and ungrounded Part 4 code", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    const scenarios = JSON.parse(files.get("scenarios.json")!) as {
      scenarios: Array<{ primaryScfIds: string[]; part4DiagnosticCodes: string[] }>;
    };
    scenarios.scenarios[0].primaryScfIds.push("invented-nonexistent-condition");
    scenarios.scenarios[0].part4DiagnosticCodes.push("9999");
    files.set("scenarios.json", canonicalPilotText(scenarios));
    redigestManifest(files);
    const result = validateStep5PilotArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    expect(result.issues.map((i) => i.reasonCode)).toContain(PILOT_REASON_CODES.UNGROUNDED_SCF_ID);
    expect(result.issues.map((i) => i.reasonCode)).toContain(PILOT_REASON_CODES.UNGROUNDED_PART4_CODE);
  });

  it("Layer 4 rejects granted approval, runtimeEligible=true, and self-asserted reviewer decisions", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    const scenarios = JSON.parse(files.get("scenarios.json")!) as {
      clinicalApproval: string;
      runtimeEligible: boolean;
      scenarios: Array<{ reviewerDecision: unknown }>;
    };
    scenarios.clinicalApproval = "GRANTED";
    scenarios.runtimeEligible = true;
    scenarios.scenarios[0].reviewerDecision = {
      scenarioId: "S01-published-supported-pathway",
      action: "ACCEPT_PILOT_BASELINE",
      reviewerId: "self-asserted-reviewer",
      reviewedAt: "2026-12-18T00:00:00Z",
      observedMinutes: 12,
      rationale: "Unenrolled self-asserted approval attempt.",
    };
    files.set("scenarios.json", canonicalPilotText(scenarios));
    redigestManifest(files);
    const result = validateStep5PilotArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(PILOT_REASON_CODES.APPROVAL_GRANTED_WITHOUT_AUTHORITY);
    expect(codes).toContain(PILOT_REASON_CODES.RUNTIME_ELIGIBLE_VIOLATION);
    expect(codes).toContain(PILOT_REASON_CODES.UNENROLLED_REVIEWER_DECISION);
  });

  it("Layer 5 rejects quarantined P0 promotion and injected SNOMED CT candidates", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    const report = JSON.parse(files.get("pilot-evaluation-report.json")!) as {
      scenarios: Array<{
        category: string;
        terminologyCheck: {
          allowedActions: string[];
          snomedCtUs: { candidateCount: number };
        };
      }>;
    };
    const p0 = report.scenarios.find((s) => s.category === "quarantined_pointer_p0")!;
    p0.terminologyCheck.allowedActions = ["ACCEPT_CANDIDATE"];
    report.scenarios[0].terminologyCheck.snomedCtUs.candidateCount = 1;
    files.set("pilot-evaluation-report.json", canonicalPilotText(report));
    redigestManifest(files);
    const result = validateStep5PilotArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(PILOT_REASON_CODES.QUARANTINE_ISOLATION_VIOLATION);
    expect(codes).toContain(PILOT_REASON_CODES.SNOMED_ISOLATION_VIOLATION);
  });

  it("Layer 6 rejects FHIR resource paths and SSN patterns in any pilot artifact", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    files.set(
      "REVIEW-INDEX.md",
      `${files.get("REVIEW-INDEX.md")}\nLeaked Patient/12345 and 123-45-6789\n`,
    );
    redigestManifest(files);
    const result = validateStep5PilotArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    expect(result.issues.map((i) => i.reasonCode)).toContain(
      PILOT_REASON_CODES.PHI_OR_FHIR_PATTERN_DETECTED,
    );
  });
});
