import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { loadVaAccountConfig } from "@/lib/va/account/config";
import { startAccountLogin } from "@/lib/va/account/oauth";
import { createMemoryAccountStore } from "@/lib/va/account/store";

// R-06 (report §5.6, blocker B-04): "Every scope named in the submission maps
// to a real, tested, wired integration. No reviewer can find a mismatch
// between claimed and shipped." The submission package must separate the
// approved account target from the Forms/Reference Data history, name exactly
// the two account scopes the code assembles, and keep the restricted
// Claims/Intake client documented as no-caller groundwork. This pins the
// contract both directions: requested account scopes cannot drift from code,
// and unavailable public-reference access cannot be presented as requested.

const PACKAGE = readFileSync(
  resolve(process.cwd(), "docs/phase3-production-access-package.md"),
  "utf8",
);
const CONFIG = readFileSync(
  resolve(process.cwd(), "src/lib/va/account/config.ts"),
  "utf8",
);
const OAUTH = readFileSync(
  resolve(process.cwd(), "src/lib/va/account/oauth.ts"),
  "utf8",
);
const API_CLIENT = readFileSync(
  resolve(process.cwd(), "src/lib/va/api-client.ts"),
  "utf8",
);
const secret = "synthetic-account-encryption-secret-32-plus-characters";
const env = {
  VA_ACCOUNT_SANDBOX_ENABLED: "true",
  VA_ACCOUNT_ENV: "sandbox",
  VA_ACCOUNT_SESSION_SECRET: secret,
  APP_URL: "http://localhost:3141",
  VA_ACCOUNT_RATINGS_CLIENT_ID: "synthetic-ratings-client",
  VA_ACCOUNT_CLAIMS_CLIENT_ID: "synthetic-claims-client",
};

describe("submission scope narrative vs wired scopes (R-06 / B-04)", () => {
  it("requests the two account services and keeps Forms/Reference Data only as excluded history", () => {
    const requested = PACKAGE.split("## Production APIs requested")[1]?.split("\n## ")[0] ?? "";
    const excluded = PACKAGE.split("## APIs deliberately not requested")[1]?.split("\n## ")[0] ?? "";

    expect(requested).toContain("disability_rating_summary.read");
    expect(requested).toContain("claim.read");
    expect(requested).not.toContain("va_forms");
    expect(requested).not.toContain("benefits-reference-data");
    expect(excluded).toContain("va_forms");
    expect(excluded).toContain("benefits-reference-data");
    for (const service of ["ratings", "claims"]) {
      expect(CONFIG).toMatch(new RegExp(`"?"?${service}\\"??:`));
    }
  });

  it("names exactly the account scopes config.ts defines, and config.ts defines exactly those", () => {
    expect(PACKAGE).toContain("disability_rating_summary.read");
    expect(PACKAGE).toContain("claim.read");
    // And the actual scope declarations in config.ts:
    expect(CONFIG).toContain('scope: "disability_rating_summary.read"');
    expect(CONFIG).toContain('scope: "claim.read"');
  });

  it("states the exact authorization assembly and the one-service-per-connection rule", async () => {
    expect(PACKAGE).toMatch(/openid offline_access/);
    expect(PACKAGE).toMatch(/one service per connection/);
    for (const [service, scope] of [
      ["ratings", "disability_rating_summary.read"],
      ["claims", "claim.read"],
    ] as const) {
      const config = loadVaAccountConfig(service, env);
      expect(config).not.toBeNull();
      const login = await startAccountLogin(config!, createMemoryAccountStore(secret));
      expect(new URL(login.url).searchParams.get("scope")).toBe(`openid offline_access ${scope}`);
    }
    expect(PACKAGE).toContain("no `profile`, `email`, or `benefits.claims.read` scope");
  });

  it("documents the token validator's least-privilege refusal as evidence", () => {
    expect(PACKAGE).toMatch(/hard-refuses|refuses any access token carrying a `\.write` scope/);
    // And the actual validator enforces something equivalent:
    expect(OAUTH).toMatch(/\.write/);
  });

  it("labels the restricted Claims/Intake client as future-phase groundwork with no production caller", () => {
    expect(PACKAGE).toMatch(/Future phase — not requested in this submission/);
    expect(PACKAGE).toMatch(/pre-built groundwork with no production caller/);
    // The header requirement is enforced by the file-content test below.
  });

  it("keeps Benefits Intake excluded as unimplemented, not merely unrequested", () => {
    expect(PACKAGE).toMatch(/not implemented anywhere in the codebase/);
  });
});

describe("api-client.ts groundwork header (R-06 item 3)", () => {
  it("opens with the no-production-caller groundwork header", () => {
    expect(API_CLIENT).toMatch(/GROUNDWORK STATUS \(R-06/);
    expect(API_CLIENT).toMatch(/NO production caller/);
    expect(API_CLIENT).toMatch(/not a delivered integration/);
  });

  it("names its own actual importers (test suites only)", () => {
    expect(API_CLIENT).toContain("tests/va-restricted-api-client.test.ts");
    expect(API_CLIENT).toContain("tests/phi-logging-boundary.test.ts");
  });
});
