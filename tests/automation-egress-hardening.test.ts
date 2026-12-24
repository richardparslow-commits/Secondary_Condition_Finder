import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("automation and CI hardening", () => {
  it("keeps Azure preview cleanup retired and credential-free", () => {
    const source = read(".github/workflows/azure-static-web-apps-preview-cleanup.yml");

    expect(source).toContain("workflow_dispatch:");
    expect(source).not.toContain("schedule:");
    expect(source).not.toContain("cron:");
    expect(source).not.toContain("AZURE_STATIC_WEB_APPS_API_TOKEN");
    expect(source).not.toContain("Azure/static-web-apps-deploy@");
  });

  it("keeps ClickUp failure reporting metadata-only", () => {
    const source = read(".github/workflows/ci-to-clickup.yml");
    // Escalation policy and the task body moved into the reporter script so
    // they are testable; the metadata-only guarantee is asserted where the text
    // now lives, and the no-log-egress rule across BOTH halves of the pipeline.
    const reporter = read("scripts/ci-failure-report.js");

    expect(source).toContain("CLICKUP_LIST_ID: ${{ secrets.CLICKUP_LIST_ID }}");
    expect(reporter).toContain(
      "Diagnostic logs and error excerpts remain in GitHub Actions and are not copied into ClickUp.",
    );

    for (const forbidden of ["/logs", "ci-logs.zip", "ci-error-excerpts.txt", "download-artifact"]) {
      expect(source, `ci-to-clickup.yml must not reference ${forbidden}`).not.toContain(forbidden);
      expect(reporter, `scripts/ci-failure-report.js must not reference ${forbidden}`).not.toContain(
        forbidden,
      );
    }
  });

  it("keeps CI verification read-only while retaining diagnostics", () => {
    const source = read(".github/workflows/ci.yml");

    expect(source).toContain("permissions:\n  contents: read");
    expect(source).not.toContain("issues: write");
    expect(source).toContain("ci-diagnostic-summary.md");
    expect(source).toContain("ci-diagnostics-${{ github.run_id }}");
  });

  it("pins CI marketplace actions to immutable commits", () => {
    const source = read(".github/workflows/ci.yml");

    expect(source).toContain(
      "actions/checkout@fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09",
    );
    expect(source).toContain(
      "actions/setup-node@a0853c24544627f65ddf259abe73b1d18a591444",
    );
    expect(source).toContain(
      "actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9",
    );
    expect(source).not.toMatch(/actions\/(?:checkout|setup-node|upload-artifact)@v\d+/);
  });

  it("pins every marketplace action in every workflow to an immutable commit", () => {
    // The rule already covered ci.yml, the ClickUp notifier, the secret scan and
    // the scheduled watches individually. Two active workflows were missed:
    // pr-508-compliance.yml (the per-PR accessibility gate) and the
    // live-regression-monitor's artifact upload still used mutable @v4 tags, so
    // a force-updated tag could change what an active gate executes. The
    // invariant is checked over the directory instead of per workflow, so a new
    // workflow joins the rule by existing.
    const workflowsDir = path.join(process.cwd(), ".github/workflows");
    const workflows = fs.readdirSync(workflowsDir).filter((name) => /\.ya?ml$/.test(name));
    expect(workflows).toContain("pr-508-compliance.yml");
    expect(workflows).toContain("live-regression-monitor.yml");

    let refs = 0;
    for (const name of workflows) {
      const source = read(`.github/workflows/${name}`);
      for (const match of source.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)) {
        const ref = match[1];
        // Local actions and container references are not marketplace refs.
        if (ref.startsWith("./") || ref.startsWith("docker://")) continue;
        refs += 1;
        expect(ref, `${name}: ${ref} is not pinned to a commit`).toMatch(
          /^[^@\s]+@[0-9a-f]{40}$/,
        );
      }
    }
    // A mis-derived scan must not pass vacuously.
    expect(refs).toBeGreaterThan(10);
  });

  it("pins the secrets-bearing ClickUp notifier to immutable action commits", () => {
    const source = read(".github/workflows/ci-to-clickup.yml");

    // This job can read CLICKUP_API_TOKEN, so a mutable `@v4` tag would let an
    // upstream force-update redirect a secrets-bearing job. Same refs as ci.yml.
    expect(source).toContain("actions/checkout@fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09");
    expect(source).toContain("actions/setup-node@a0853c24544627f65ddf259abe73b1d18a591444");
    expect(source).not.toMatch(/uses:\s*actions\/[a-z0-9-]+@v\d+/);
  });

  it("keeps a real Chrome browser journey in the CI gate", () => {
    const workflow = read(".github/workflows/ci.yml");
    const browserJourney = read("e2e/secondary-workflow.mjs");

    expect(workflow).toContain("Run real-browser E2E workflow");
    expect(workflow).toContain("node e2e/secondary-workflow.mjs");
    expect(workflow).toContain("steps.e2e.outcome");
    expect(workflow).toContain("ci-e2e.log");
    expect(browserJourney).toContain('browserName: "chrome"');
    expect(browserJourney).toContain("chromedriver");
    expect(browserJourney).toContain("/session/${sessionId}/element");
  });

  it("keeps the offline VA account browser lifecycle inside the required E2E gate", () => {
    const workflow = read(".github/workflows/ci.yml");
    const lifecycle = read("e2e/va-oauth-lifecycle.mjs");
    expect(workflow).toContain('CHROME_PATH="$browser" node e2e/va-oauth-lifecycle.mjs');
    expect(workflow).toContain('[ "${{ steps.e2e.outcome }}" = "failure" ]');
    expect(lifecycle).toContain('VA_ACCOUNT_DEMO_FIXTURES: "true"');
    expect(lifecycle).toContain('VA_ACCOUNT_LOCAL_ONLY: "true"');
    expect(lifecycle).toContain('VA_BROWSER_TEST_BLOCKED_EGRESS');
    expect(lifecycle).toContain('Use an isolated checkout with no private .env files');
    expect(lifecycle).toContain('await context.addCookies([originalBinding])');
    expect(lifecycle).toContain('Original synthetic binding was not sent on replay');
    expect(lifecycle).toContain('Callback replay rejected; claims disconnect and both egress guards pass');
  });

  it("keeps the production COI isolation journey in the CI gate", () => {
    const workflow = read(".github/workflows/ci.yml");
    const coiJourney = read("e2e/coi-isolation.mjs");

    // The journey rides the same real-browser E2E step as the other journeys
    // (which runs only after the production build, so `next start` has
    // build output to serve).
    expect(workflow).toContain("node e2e/coi-isolation.mjs");
    expect(workflow).toContain("ci-e2e.log");

    // The journey asserts production responses (next start), not dev.
    expect(coiJourney).toContain('"start", "-H", "127.0.0.1"');
    expect(coiJourney).toContain("BUILD_ID");
    expect(coiJourney).not.toContain('["dev"');

    // COI header + worker-context assertions are load-bearing source, not
    // comments.
    expect(coiJourney).toContain('coop !== "same-origin"');
    expect(coiJourney).toContain('coep !== "require-corp"');
    expect(coiJourney).toContain("self.crossOriginIsolated === true");
    expect(coiJourney).toContain("new Worker(");

    // The worker probe must be the static same-origin file (the Trusted
    // Types default policy refuses blob:/data: script URLs), mirroring the
    // tesseract.js OCR worker construction.
    expect(coiJourney).toContain('new Worker("/tesseract/coi-probe.js")');
    const coiProbe = read("public/tesseract/coi-probe.js");
    expect(coiProbe).toContain("self.crossOriginIsolated === true");
    expect(coiProbe).toContain("postMessage");
  });

  it("bounds Chrome session startup retries without retrying browser journey failures", () => {
    const browserJourney = read("e2e/secondary-workflow.mjs");

    expect(browserJourney).toContain("const WEBDRIVER_SESSION_TIMEOUT_MS = 30_000;");
    expect(browserJourney).toContain("const WEBDRIVER_SESSION_ATTEMPTS = 2;");
    expect(browserJourney).toContain("function isTransientSessionTransportError(error)");
    expect(browserJourney).toContain(
      'error.message.startsWith("WebDriver POST /session request failed or timed out:")',
    );
    expect(browserJourney).toContain(
      "if (!isTransientSessionTransportError(error) || attempt === WEBDRIVER_SESSION_ATTEMPTS)",
    );
    expect(browserJourney).toContain("const session = await createWebDriverSession();");
    expect(browserJourney).toContain("await runJourney();");
    expect(browserJourney).not.toContain("runJourneyAttempt");
  });
});
