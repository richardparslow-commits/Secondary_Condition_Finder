import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  GOVERNED_STEP9_APPROVERS,
  STEP9_ARTIFACT_DIR,
  STEP9_ARTIFACT_FILES,
  STEP9_REASON_CODES,
  canonicalStep9Text,
  formatStep9ValidationIssues,
  sha256Hex,
  validateStep9Phase1ReconciliationArtifactSet,
  type Step9ArtifactSetInput,
} from "../src/lib/reconciliation/step9-validator";

const ROOT = process.cwd();
const ARTIFACT_DIR = join(ROOT, STEP9_ARTIFACT_DIR);

const PINNED_INPUTS = [
  "docs/phase1-step1-baseline-manifest.json",
  "docs/phase1-admission-queue-v1.json",
  "docs/catalog-admissions/chronic-pain-proposal-v1.json",
  "scripts/automation/manifests/expanded-evidence-campaign-v1.json",
  "docs/master-condition-queue.json",
  "data/terminology/crosswalk/manifest.json",
  "data/terminology/adjudication-packets/packet-manifest.json",
  "data/regulatory/ecfr-part4-inventory/manifest.json",
  "data/regulatory/reconciliation/step4b-review-preparation-v1.json",
  "data/pilot/step5-13-scenarios/manifest.json",
  "data/recovery/step6-draft-cohort/manifest.json",
  "data/research/step7-no-suggestion-cohort/manifest.json",
  "data/reverification/step8-published-cohort/manifest.json",
] as const;

const B6_SCRIPTS = [
  "scripts/automation/candidate-review-tiger-dev.mjs",
  "scripts/automation/citation-research-dev.mjs",
  "scripts/automation/citation_provenance_reconcile.py",
  "scripts/automation/clinical-accuracy-tiger-dev.mjs",
  "scripts/automation/clinical_accuracy_triage.py",
  "scripts/automation/secondary_evidence_discovery.py",
  "scripts/automation/source-specific-tiger-dev.mjs",
  "scripts/automation/source_specific_preflight.py",
] as const;

function fileSha(relPath: string): string {
  return createHash("sha256").update(readFileSync(join(ROOT, relPath), "utf8"), "utf8").digest("hex");
}

function loadLiveFixtureInput(): Step9ArtifactSetInput {
  const files = new Map<string, string>();
  for (const name of readdirSync(ARTIFACT_DIR).sort()) {
    const full = join(ARTIFACT_DIR, name);
    if (statSync(full).isFile()) {
      files.set(name, readFileSync(full, "utf8"));
    }
  }

  const expectedInputDigests: Record<string, string> = {};
  for (const rel of PINNED_INPUTS) {
    expectedInputDigests[rel] = fileSha(rel);
  }

  const expectedB6ScriptDigests: Record<string, string> = {};
  for (const rel of B6_SCRIPTS) {
    expectedB6ScriptDigests[rel] = fileSha(rel);
  }

  const step2Manifest = JSON.parse(
    readFileSync(join(ROOT, "scripts/automation/manifests/expanded-evidence-campaign-v1.json"), "utf8"),
  ) as { allPathwayIdsSha256: string };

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
  ) as { records: Array<{ scf_id: string; isQuarantinedPointer: boolean }> };
  const quarantinedPointerScfIds = new Set(
    cwJson.records.filter((r) => r.isQuarantinedPointer).map((r) => r.scf_id),
  );

  return {
    files,
    expectedInputDigests,
    expectedAllPathwayIdsSha256: step2Manifest.allPathwayIdsSha256,
    expectedB6ScriptDigests,
    publishedRuntimeScfIds,
    quarantinedPointerScfIds,
  };
}

function redigestManifest(files: Map<string, string>): void {
  const manifest = JSON.parse(files.get("manifest.json")!) as {
    outputs: Record<string, string>;
  };
  for (const name of STEP9_ARTIFACT_FILES) {
    if (name === "manifest.json") continue;
    const content = files.get(name);
    if (content !== undefined) {
      manifest.outputs[name] = sha256Hex(content);
    }
  }
  files.set("manifest.json", canonicalStep9Text(manifest));
}

describe("Phase 1 Step 9 — cross-step reconciliation 6-layer validator", () => {
  it("passes all six fail-closed validation layers on committed artifacts", () => {
    expect(GOVERNED_STEP9_APPROVERS).toHaveLength(0);
    const result = validateStep9Phase1ReconciliationArtifactSet(loadLiveFixtureInput());
    expect(result.passed, formatStep9ValidationIssues(result)).toBe(true);
    expect(result.layers.every((l) => l.passed)).toBe(true);
  });

  it("Layer 1 rejects manifest digest mismatch, input digest drift, and undeclared files", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    files.set("cohort-partition-audit.json", `${files.get("cohort-partition-audit.json")} `);
    files.set("rogue.json", "{}\n");

    const result = validateStep9Phase1ReconciliationArtifactSet({
      ...input,
      files,
      expectedInputDigests: {
        ...input.expectedInputDigests,
        "docs/phase1-step1-baseline-manifest.json": "0".repeat(64),
      },
    });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP9_REASON_CODES.MANIFEST_DIGEST_MISMATCH);
    expect(codes).toContain(STEP9_REASON_CODES.INPUT_DIGEST_MISMATCH);
    expect(codes).toContain(STEP9_REASON_CODES.UNDECLARED_FILE);
  });

  it("Layer 2 rejects partition overlap, merged-324 guard tampering, pathway digest drift, and reference drift", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    const audit = JSON.parse(files.get("cohort-partition-audit.json")!) as {
      identityPartition: { overlaps: { step6AndStep7: number } };
      distinct324PopulationsGuard: { populationsAreDistinct: boolean };
      pathwayParity: { derivedCohortPathwayIdsSha256: string };
      referenceReconciliation: { actionableDigestItems: unknown[] };
      regulatoryStep4bReconciliation: { exactLabelCandidates: number };
    };
    audit.identityPartition.overlaps.step6AndStep7 = 1;
    audit.distinct324PopulationsGuard.populationsAreDistinct = false;
    audit.pathwayParity.derivedCohortPathwayIdsSha256 = "a".repeat(64);
    audit.referenceReconciliation.actionableDigestItems.push({ scfId: "x", targetConditionId: "y", citation: "z", sourceUrl: "https://example.org" });
    audit.regulatoryStep4bReconciliation.exactLabelCandidates = 110;
    files.set("cohort-partition-audit.json", canonicalStep9Text(audit));
    redigestManifest(files);

    const result = validateStep9Phase1ReconciliationArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP9_REASON_CODES.IDENTITY_PARTITION_VIOLATION);
    expect(codes).toContain(STEP9_REASON_CODES.DISTINCT_324_GUARD_VIOLATION);
    expect(codes).toContain(STEP9_REASON_CODES.PATHWAY_PARITY_VIOLATION);
    expect(codes).toContain(STEP9_REASON_CODES.REFERENCE_RECONCILIATION_MISMATCH);
    expect(codes).toContain(STEP9_REASON_CODES.REGULATORY_RECONCILIATION_MISMATCH);
  });

  it("Layer 3 rejects Tiger DEV offset drift, premature release edition, and tampered B6 script digest", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    const tiger = JSON.parse(files.get("tiger-dev-and-runid-reconciliation.json")!) as {
      tigerDevEditions: {
        offsetExplained: { publishedPathwaysDelta: number };
        futureReleaseEdition: { edition: string | null; status: string };
      };
      runIdDriftBlockerB6: {
        isDataCorruption: boolean;
        hardcodedScripts: Array<{ fileSha256: string | null }>;
      };
    };
    tiger.tigerDevEditions.offsetExplained.publishedPathwaysDelta = 0;
    tiger.tigerDevEditions.futureReleaseEdition.edition = "b".repeat(64);
    tiger.tigerDevEditions.futureReleaseEdition.status = "MINTED";
    tiger.runIdDriftBlockerB6.isDataCorruption = true;
    tiger.runIdDriftBlockerB6.hardcodedScripts[0].fileSha256 = "c".repeat(64);
    files.set("tiger-dev-and-runid-reconciliation.json", canonicalStep9Text(tiger));
    redigestManifest(files);

    const result = validateStep9Phase1ReconciliationArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP9_REASON_CODES.TIGER_DEV_OFFSET_MISMATCH);
    expect(codes).toContain(STEP9_REASON_CODES.PREMATURE_RELEASE_EDITION);
    expect(codes).toContain(STEP9_REASON_CODES.B6_RUNID_DRIFT_MISMATCH);
    expect(codes).toContain(STEP9_REASON_CODES.B6_SCRIPT_DIGEST_MISMATCH);
  });

  it("Layer 4 rejects granted approval, runtimeEligible/releaseReady=true, and premature human sign-off", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    const gates = JSON.parse(files.get("release-scope-and-gates-ledger.json")!) as {
      clinicalApproval: string;
      releaseReady: boolean;
      completedHumanReviews: number;
      phase1StepStatusMatrix: Array<{ humanSignOffStatus: string }>;
    };
    gates.clinicalApproval = "GRANTED";
    gates.releaseReady = true;
    gates.completedHumanReviews = 1;
    gates.phase1StepStatusMatrix[5].humanSignOffStatus = "APPROVED";
    files.set("release-scope-and-gates-ledger.json", canonicalStep9Text(gates));
    redigestManifest(files);

    const result = validateStep9Phase1ReconciliationArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP9_REASON_CODES.APPROVAL_GRANTED_WITHOUT_AUTHORITY);
    expect(codes).toContain(STEP9_REASON_CODES.RUNTIME_OR_RELEASE_ELIGIBLE_VIOLATION);
    expect(codes).toContain(STEP9_REASON_CODES.PREMATURE_HUMAN_SIGN_OFF);
  });

  it("Layer 5 rejects hardcoded baseline denominator, premature chronic-pain admission, runtime drift, and SNOMED leak", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);

    const gates = JSON.parse(files.get("release-scope-and-gates-ledger.json")!) as {
      dynamicReleaseScopeContract: {
        historicalBaselineNeverUsedAsReleaseDenominator: boolean;
        preExistingPendingProposals: Array<{ admittedIntoRuntime: boolean }>;
      };
    };
    gates.dynamicReleaseScopeContract.historicalBaselineNeverUsedAsReleaseDenominator = false;
    gates.dynamicReleaseScopeContract.preExistingPendingProposals[0].admittedIntoRuntime = true;
    files.set("release-scope-and-gates-ledger.json", canonicalStep9Text(gates));

    const audit = JSON.parse(files.get("cohort-partition-audit.json")!) as {
      terminologyCrosswalkSummary: { snomedCtUsCandidateLinks: number };
    };
    audit.terminologyCrosswalkSummary.snomedCtUsCandidateLinks = 1;
    files.set("cohort-partition-audit.json", canonicalStep9Text(audit));
    redigestManifest(files);

    const publishedRuntimeScfIds = new Set(input.publishedRuntimeScfIds);
    publishedRuntimeScfIds.add([...input.quarantinedPointerScfIds][0]);

    const result = validateStep9Phase1ReconciliationArtifactSet({
      ...input,
      files,
      publishedRuntimeScfIds,
    });
    expect(result.passed).toBe(false);
    const codes = result.issues.map((i) => i.reasonCode);
    expect(codes).toContain(STEP9_REASON_CODES.DYNAMIC_RELEASE_SCOPE_VIOLATION);
    expect(codes).toContain(STEP9_REASON_CODES.PENDING_PROPOSAL_ADMISSION_VIOLATION);
    expect(codes).toContain(STEP9_REASON_CODES.RUNTIME_CORPUS_PARITY_VIOLATION);
    expect(codes).toContain(STEP9_REASON_CODES.SNOMED_ISOLATION_VIOLATION);
  });

  it("Layer 6 rejects FHIR resource paths and SSN patterns in any Step 9 artifact", () => {
    const input = loadLiveFixtureInput();
    const files = new Map(input.files);
    files.set(
      "RECONCILIATION-SUMMARY.md",
      `${files.get("RECONCILIATION-SUMMARY.md")}\nLeaked Patient/12345 and 123-45-6789\n`,
    );
    redigestManifest(files);

    const result = validateStep9Phase1ReconciliationArtifactSet({ ...input, files });
    expect(result.passed).toBe(false);
    expect(result.issues.map((i) => i.reasonCode)).toContain(
      STEP9_REASON_CODES.PHI_OR_FHIR_PATTERN_DETECTED,
    );
  });
});
