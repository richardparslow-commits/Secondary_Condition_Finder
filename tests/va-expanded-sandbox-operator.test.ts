import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("expanded VA sandbox operator adapters", () => {
  it("passes the isolated Node contract suite with no live credentials or network", () => {
    const result = spawnSync(process.execPath, ["--test", "tests/va-expanded-sandbox-operator.test.mjs"], {
      encoding: "utf8", timeout: 8_000,
    });
    expect(result.status, result.stdout + result.stderr).toBe(0);
  });
});
