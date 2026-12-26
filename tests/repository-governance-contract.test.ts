import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}

describe("repository governance contract", () => {
  it("keeps the post-merge provenance check and active-main-rules drift gate in CI", () => {
    const ci = read(".github/workflows/ci.yml");

    expect(ci).toContain("Verify main commit came through a merged PR");
    expect(ci).toContain("Verify active main governance rules");
    expect(ci).toContain("/rules/branches/main");
    expect(ci).toContain('"pull_request"');
    expect(ci).toContain('"required_status_checks"');
    expect(ci).toContain('"non_fast_forward"');
    expect(ci).toContain('"deletion"');
    // The workflow must call the reviewed fail-closed provider predicate, not
    // simply accept an arbitrary context with the former Actions name.
    expect(ci).toContain('await import("./scripts/ci/primary-required-check.mjs")');
    expect(ci).toContain("requiredPrimaryProvider(requiredChecks)");
    expect(ci).toContain("if (!primaryProvider)");
    const provider = read("scripts/ci/primary-required-check.mjs");
    expect(provider).toContain('has("verify", 15368)');
    expect(provider).toContain('has("verify-doc-lint", 15368)');
    expect(provider).toContain('has("ci/semaphoreci/pr: SCF primary verification", 4187)');
    expect(provider).toContain("check?.integration_id === integrationId");
    expect(read(".semaphore/checks.sh")).toContain("node --test tests/primary-required-check.test.mjs");
    expect(ci).toContain("steps.branch_rules.outcome");
  });

  it("documents that repository settings are the preventive control", () => {
    const governance = read("docs/repository-governance.md");

    expect(governance).toContain("active branch ruleset");
    expect(governance).toContain("Require a pull request before merging");
    expect(governance).toContain("`verify`");
    expect(governance).toContain("Block force pushes");
    expect(governance).toContain("Block deletion");
    expect(governance).toContain("does not replace the GitHub ruleset");
  });

  it("requires Vercel Agent review of the immutable exact head before protected merge", () => {
    const governance = read("docs/repository-governance.md");

    expect(governance).toContain("Vercel Agent immutable-head review");
    expect(governance).toContain("@vercel run a review");
    expect(governance).toContain("deployment readiness alone is insufficient");
    expect(governance).toContain("Expected-head protection remains mandatory");
    expect(governance).toMatch(/head change[\s\S]*fresh exact-head CI[\s\S]*fresh Vercel Agent review/i);
    expect(governance).not.toContain("CodeRabbit");
  });
});
