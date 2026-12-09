import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

import { describe, expect, it } from "vitest";

const root = process.cwd();
const scriptPath = path.join(root, "scripts", "promote-kb-batch.js");

function writeJson(filePath: string, value: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 3)}\n`);
}

function createValidDraftFixture(): string {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), "promote-kb-batch-valid-"));
  const kbDir = path.join(fixtureRoot, "data", "knowledge-base");
  fs.mkdirSync(kbDir, { recursive: true });

  writeJson(path.join(kbDir, "test-condition.json"), {
    id: "test-condition",
    draft: true,
    suggestions: [
      {
        conditionId: "target-condition",
        rank: 1,
        nexusClaim: { nexusClassification: "ASSOCIATION_ONLY", associationBasis: "Test association basis.", causationStatus: "Test causation status." },
        causalMechanism: { mechanismCategory: "MULTIFACTORIAL", primaryVector: "Test primary vector.", hypothesizedOnly: true },
        evidentiaryProfile: { etiologicalConsensus: "NOT_ESTABLISHED", vaNexusProbabilityAlignment: "NOT_ASSERTED" },
        rationale: "Test rationale.",
        evidenceGaps: [],
        sourceReferences: [
          {
            citation: "Test Author. Test Title. Journal. 2024. PMID 12345678.",
            note: "Test note.",
            verificationScope: "clinical-evidence",
            authorityCategory: "medical-scientific-evidence",
            sourceUrl: "https://pubmed.ncbi.nlm.nih.gov/12345678/",
            verified: true,
            sourceCheckedOn: "2026-01-01",
            sourceLocator: "PMID 12345678",
          },
        ],
      },
    ],
    todo: [],
  });

  return fixtureRoot;
}

function createUnverifiedFixture(): string {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), "promote-kb-batch-unverified-"));
  const kbDir = path.join(fixtureRoot, "data", "knowledge-base");
  fs.mkdirSync(kbDir, { recursive: true });

  writeJson(path.join(kbDir, "test-condition.json"), {
    id: "test-condition",
    draft: true,
    suggestions: [
      {
        conditionId: "target-condition",
        rank: 1,
        nexusClaim: { nexusClassification: "ASSOCIATION_ONLY", associationBasis: "Test association basis.", causationStatus: "Test causation status." },
        causalMechanism: { mechanismCategory: "MULTIFACTORIAL", primaryVector: "Test primary vector.", hypothesizedOnly: true },
        evidentiaryProfile: { etiologicalConsensus: "NOT_ESTABLISHED", vaNexusProbabilityAlignment: "NOT_ASSERTED" },
        rationale: "Test rationale.",
        evidenceGaps: [],
        sourceReferences: [
          {
            citation: "Test Author. Test Title. Journal. 2024. PMID 12345678.",
            note: "Test note.",
            verificationScope: "clinical-evidence",
            authorityCategory: "medical-scientific-evidence",
            sourceUrl: "https://pubmed.ncbi.nlm.nih.gov/12345678/",
            verified: false,
            sourceCheckedOn: "2026-01-01",
            sourceLocator: "PMID 12345678",
          },
        ],
      },
    ],
    todo: [],
  });

  return fixtureRoot;
}

function createFixtureWithTodo(): string {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), "promote-kb-batch-todo-"));
  const kbDir = path.join(fixtureRoot, "data", "knowledge-base");
  fs.mkdirSync(kbDir, { recursive: true });

  writeJson(path.join(kbDir, "test-condition.json"), {
    id: "test-condition",
    draft: true,
    suggestions: [
      {
        conditionId: "target-condition",
        rank: 1,
        nexusClaim: { nexusClassification: "ASSOCIATION_ONLY", associationBasis: "Test association basis.", causationStatus: "Test causation status." },
        causalMechanism: { mechanismCategory: "MULTIFACTORIAL", primaryVector: "Test primary vector.", hypothesizedOnly: true },
        evidentiaryProfile: { etiologicalConsensus: "NOT_ESTABLISHED", vaNexusProbabilityAlignment: "NOT_ASSERTED" },
        rationale: "Test rationale.",
        evidenceGaps: [],
        sourceReferences: [
          {
            citation: "Test Author. Test Title. Journal. 2024. PMID 12345678.",
            note: "Test note.",
            verificationScope: "clinical-evidence",
            authorityCategory: "medical-scientific-evidence",
            sourceUrl: "https://pubmed.ncbi.nlm.nih.gov/12345678/",
            verified: true,
            sourceCheckedOn: "2026-01-01",
            sourceLocator: "PMID 12345678",
          },
        ],
      },
    ],
    todo: ["Some unresolved item"],
  });

  return fixtureRoot;
}

function run(fixtureRoot: string, targetId: string, ...args: string[]): { exitCode: number; stdout: string; stderr: string } {
  try {
    const output = execFileSync(process.execPath, [scriptPath, targetId, "--root", fixtureRoot, ...args], {
      cwd: root,
      encoding: "utf8",
      timeout: 10000,
    });
    return { exitCode: 0, stdout: output.toString(), stderr: "" };
  } catch (error: unknown) {
    const err = error as { status?: number; stdout?: Buffer; stderr?: Buffer };
    return { exitCode: err.status ?? 1, stdout: err.stdout?.toString() ?? "", stderr: err.stderr?.toString() ?? "" };
  }
}

describe("promote-kb-batch script", () => {
  it("promotes a valid draft with all verified refs and empty todo", () => {
    const fixtureRoot = createValidDraftFixture();
    try {
      const result = run(fixtureRoot, "test-condition");
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain("Successfully promoted");

      const promoted = JSON.parse(fs.readFileSync(path.join(fixtureRoot, "data", "knowledge-base", "test-condition.json"), "utf8"));
      expect(promoted.draft).toBe(false);
      expect(promoted.todo).toEqual([]);
      const content = fs.readFileSync(path.join(fixtureRoot, "data", "knowledge-base", "test-condition.json"), "utf8");
      expect(content).toContain('   "draft": false');
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("rejects draft with unverified refs", () => {
    const fixtureRoot = createUnverifiedFixture();
    try {
      const result = run(fixtureRoot, "test-condition");
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain("must have 'verified: true'");
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("rejects draft with non-empty todo", () => {
    const fixtureRoot = createFixtureWithTodo();
    try {
      const result = run(fixtureRoot, "test-condition");
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain("Unresolved items remain in the 'todo' checklist");
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("preserves todo when promotion fails (does not wipe audit trail)", () => {
    const fixtureRoot = createFixtureWithTodo();
    try {
      run(fixtureRoot, "test-condition");
      const data = JSON.parse(fs.readFileSync(path.join(fixtureRoot, "data", "knowledge-base", "test-condition.json"), "utf8"));
      expect(data.todo).toEqual(["Some unresolved item"]);
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("maintains 3-space indent in output (KB convention)", () => {
    const fixtureRoot = createValidDraftFixture();
    try {
      run(fixtureRoot, "test-condition");
      const content = fs.readFileSync(path.join(fixtureRoot, "data", "knowledge-base", "test-condition.json"), "utf8");
      // Top-level keys should use 3-space indent
      expect(content).toMatch(/^   "id":/m);
      expect(content).toMatch(/^   "draft":/m);
      expect(content).toMatch(/^   "suggestions":/m);
      // File should be valid JSON with consistent 3-space indentation
      const parsed = JSON.parse(content);
      expect(parsed.id).toBe("test-condition");
      expect(parsed.draft).toBe(false);
      expect(parsed.suggestions).toHaveLength(1);
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });
});