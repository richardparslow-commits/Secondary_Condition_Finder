import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const read = (relativePath: string): string =>
  readFileSync(resolve(process.cwd(), relativePath), "utf8");

const PLAN = read("docs/internal-review-lighthouse-release-plan-2026-12-24.md");
const PACKAGE = read("docs/phase3-production-access-package.md");
const CHECKLIST = read("docs/phase3-submission-checklist.md");
const STRATEGY = read("docs/va-api-access-strategy.md");
const SANDBOX = read("docs/va-account-sandbox.md");
const DEMO = read("docs/phase3-demo-script.md");
const RUNTIME_CONFIG = read("docs/va-api-runtime-configuration.md");
const REPORT = read("VA_Lighthouse_Readiness_Report.md");

const section = (text: string, heading: string): string =>
  text.split(heading)[1]?.split("\n## ")[0] ?? "";

const packageRequested = section(PACKAGE, "## Production APIs requested");
const packageExcluded = section(PACKAGE, "## APIs deliberately not requested");
const checklistRequested = section(CHECKLIST, "## APIs requested");
const packageProposal = section(
  PACKAGE,
  "### Proposed production account configuration (L-02 draft; not implemented)",
);

const TARGET_SCOPES = ["disability_rating_summary.read", "claim.read"] as const;

const PROPOSED_L02_NAMES = [
  "VA_ACCOUNT_PRODUCTION_ENABLED",
  "VA_ACCOUNT_PRODUCTION_SESSION_SECRET",
  "VA_ACCOUNT_PRODUCTION_RATINGS_CLIENT_ID",
  "VA_ACCOUNT_PRODUCTION_RATINGS_AUTH_METHOD",
  "VA_ACCOUNT_PRODUCTION_RATINGS_CLIENT_SECRET",
  "VA_ACCOUNT_PRODUCTION_CLAIMS_CLIENT_ID",
  "VA_ACCOUNT_PRODUCTION_CLAIMS_AUTH_METHOD",
  "VA_ACCOUNT_PRODUCTION_CLAIMS_CLIENT_SECRET",
  "VA_ACCOUNT_PRODUCTION_STORE_URL",
  "VA_ACCOUNT_PRODUCTION_STORE_TOKEN",
] as const;

describe("L-03 Lighthouse scope alignment", () => {
  it("states the same two-service Option A target across the controlling documents", () => {
    for (const [name, text] of [
      ["December 24 plan amendment", PLAN],
      ["production-access package", PACKAGE],
      ["submission checklist", CHECKLIST],
      ["API strategy", STRATEGY],
      ["account sandbox runbook", SANDBOX],
      ["demo script", DEMO],
      ["readiness report banner", REPORT],
    ] as const) {
      for (const scope of TARGET_SCOPES) {
        expect(text, `${name} does not name ${scope}`).toContain(scope);
      }
    }

    expect(PACKAGE).toContain("production account path is not implemented on `main`");
    expect(PACKAGE).toContain("production remains disabled");
    expect(SANDBOX).toContain("production path is not implemented on `main`");
  });

  it("keeps the package draft and checklist submission gate closed", () => {
    expect(PACKAGE).toContain("**Draft for VA production-access review. Do not submit yet.**");
    expect(CHECKLIST).toMatch(/do not submit/i);
    expect(PACKAGE).not.toMatch(/submission is ready/i);
    expect(CHECKLIST).not.toContain("- [x] Submission approved");
  });

  it("requests exactly the two read-only account scopes", () => {
    expect(packageRequested).toContain("Veteran Verification v2");
    expect(packageRequested).toContain("Benefits Claims v1");
    for (const scope of TARGET_SCOPES) {
      expect(packageRequested).toContain(scope);
      expect(checklistRequested).toContain(scope);
    }
    expect(packageRequested).toContain("one service per connection");

    for (const oldScope of [
      "VA Forms API — Open Data",
      "Benefits Reference Data API — Open Data",
      "va_forms",
      "benefits-reference-data",
    ]) {
      expect(packageRequested).not.toContain(oldScope);
      expect(checklistRequested).not.toContain(oldScope);
    }
  });

  it("keeps Forms/Reference Data, writes, health, intake and documents visibly excluded", () => {
    for (const required of [
      "va_forms",
      "benefits-reference-data",
      "restricted Benefits Claims",
      "Benefits Intake",
      "Benefits Documents",
      "health APIs",
      "representative access",
      "uploads",
      ".write",
      "CLOSED / NOT PURSUED",
    ]) {
      expect(packageExcluded, `package exclusions lost ${required}`).toContain(required);
    }

    expect(PACKAGE).toContain("does not reopen #287");
    expect(CHECKLIST).toContain("CLOSED / NOT PURSUED");
    expect(STRATEGY).toContain("does not reopen #287");
    expect(PLAN).toContain("#287 remains closed as not pursued");
    expect(SANDBOX).toContain("#287");
  });

  it("amends the December 24 plan prospectively without erasing its historical scope", () => {
    expect(PLAN).toContain("2026-12-31 scope amendment (prospective)");
    expect(PLAN).toContain("supersedes the December 24 Open-Data-only Track A limit prospectively");
    expect(PLAN).toContain(
      "Track A is limited to **VA Forms and Benefits Reference Data (Open Data)**",
    );
    expect(PLAN).toContain("retained as the historical record");
  });

  it("keeps the account sandbox runbook truthful about current code", () => {
    expect(SANDBOX).toContain("Must be exactly `sandbox`; production is rejected");
    expect(SANDBOX).toContain("2026-12-31 approved target amendment (documentation only)");
    expect(SANDBOX).toContain("This runbook remains the sandbox runbook");
    expect(SANDBOX).toContain("current code remains sandbox-only");
  });

  it("quotes the exact L-02 proposal names only inside the not-implemented package block", () => {
    expect(packageProposal).not.toBe("");
    expect(packageProposal).toMatch(/not implemented/i);
    for (const name of PROPOSED_L02_NAMES) {
      expect(packageProposal, `package proposal lost ${name}`).toContain(name);
      expect(CHECKLIST, `checklist lost proposed ${name}`).toContain(name);
    }
    expect(packageProposal).toContain("VA_ACCOUNT_ENV=production");
    expect(packageProposal).toContain("consent=production-read-only");
    expect(packageProposal).toContain("va:account:production:");
  });

  it("records the account data-handling and hosted-use boundaries", () => {
    expect(PACKAGE).toContain("30-minute absolute session");
    expect(PACKAGE).toContain("one read per two seconds");
    expect(PACKAGE).toContain("no account-data fallback");
    expect(PACKAGE).toMatch(/no user-supplied/i);
    expect(PACKAGE).toContain("representative headers");
    expect(PACKAGE).toContain("credentialed hosted account use");

    expect(CHECKLIST).toContain("/va-account");
    expect(CHECKLIST).toContain("#537");
    expect(CHECKLIST).toContain("#538");
    expect(CHECKLIST).toContain("one read per two seconds");
    expect(CHECKLIST).toContain("no account-data fallback");
  });

  it("marks the October readiness report as historical and places the banner before disposition", () => {
    const banner = "**Scope amendment — December 31, 2026.**";
    const bannerIndex = REPORT.indexOf(banner);
    const dispositionIndex = REPORT.indexOf("**Disposition:**");

    expect(bannerIndex).toBeGreaterThan(-1);
    expect(dispositionIndex).toBeGreaterThan(bannerIndex);
    expect(REPORT).toContain("does not rewrite the dated evidence");
    expect(REPORT).toContain("narrow public Forms / Benefits Reference Data scope only");
    expect(REPORT).toContain("Issues/production transitions: #287 remains");
  });

  it("updates the demo without treating sandbox as production proof", () => {
    expect(DEMO).toContain("approved Option A production target");
    expect(DEMO).toContain("not production connectivity");
    expect(DEMO).toContain("Do not sign in with a real Veteran account");
    expect(DEMO).toContain("Forms and Benefits Reference Data");
    expect(DEMO).toContain("not requested");
    expect(DEMO).not.toContain("initial production request is limited to VA Forms and Benefits Reference Data");
    expect(DEMO).not.toContain("not part of this production request");
    expect(DEMO).not.toContain("not part of the two-service request");
    expect(DEMO).not.toContain("why authenticated Veteran-specific APIs are deferred");
  });

  it("labels the old API shortlist historical and adds the runtime-contract boundary", () => {
    expect(STRATEGY).toContain("Historical initial API shortlist (superseded prospectively)");
    expect(STRATEGY).toContain("the 2026-12-31 amendment above");
    expect(RUNTIME_CONFIG).toContain("not the production account contract");
    expect(RUNTIME_CONFIG).toContain("does not implement production account access");
  });

  it("preserves the pinned privacy and hosted-log gate records while recording live-copy debt", () => {
    for (const pinned of [
      "**Gate status: COMPLETE / CLOSED (2026-12-23).**",
      "Issue #539 (R-04 gate C) is now **COMPLETE / CLOSED (2026-12-23)**",
      "accepted residual with *credentialed hosted use*",
      "evidence recorded for closed issue #189",
    ]) {
      expect(PACKAGE, `package lost pinned record: ${pinned}`).toContain(pinned);
    }

    expect(PACKAGE).toMatch(/Live `\/about`, `\/privacy`, and `\/terms` pages still describe the sandbox-only baseline/);
    expect(PACKAGE).toContain("not merged or deployed");
    expect(CHECKLIST).toContain("live `/about`, `/privacy`, and `/terms`");
  });
});
