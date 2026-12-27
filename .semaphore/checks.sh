#!/usr/bin/env bash
set -euo pipefail
# Publish only runtime facts and explicitly generated synthetic test evidence.
evidence=/tmp/scf-semaphore-evidence
case "${1:-}" in
  quality)
    echo "CONTROL ONLY: intentional Semaphore quality failure; DO NOT MERGE" >&2
    exit 73
    npm run typecheck
    npm run lint
    npm run kb:validate
    npm run test:doc-lint
    npm run readme:snapshot:check
    ;;
  offline)
    npm run test:composition
    test -f tests/test_secondary_evidence_discovery.py
    python3 -m unittest discover -s tests -p 'test_secondary_evidence_discovery.py'
    test -f tests/test_candidate_publication_preflight.py
    python3 -m unittest discover -s tests -p 'test_candidate_publication_preflight.py'
    node --test tests/candidate-review-tiger-dev.test.mjs
    node --test tests/reviewer-intake-dev.test.mjs
    test -f tests/test_expanded_evidence_campaign.py
    python3 -m unittest discover -s tests -p 'test_expanded_evidence_campaign.py'
    node --test tests/expanded-evidence-campaign.test.mjs
    npm test
    npm run test:fleet -- --record
    ;;
  assurance)
    npm run evidence:architecture
    npm run regulatory:validate
    npm run regulatory:audit
    npm run citations:audit
    npm run audit:me-compliance
    npm run audit:crg
    npm run audit:crg:graph
    npm run audit:high
    # Full-tree inventory remains informational; disposition is mandatory.
    npm run audit:high:all || true
    npm run audit:disposition
    npm run audit:phi-logging
    ./node_modules/.bin/vitest run tests/privacy-channel-verification.test.ts tests/regulatory-preflight.test.ts tests/evidence-architecture.test.ts tests/regulatory-intelligence.test.ts
    ;;
  browser)
    npm run build
    npm run audit:traces -- --json="$evidence/artifact-traces.json"
    export CHROME_PATH=$(command -v google-chrome || command -v google-chrome-stable || command -v chromium || command -v chromium-browser)
    test -x "$CHROME_PATH"
    if ! command -v chromedriver >/dev/null; then
      test -x "${CHROMEWEBDRIVER:-/nonexistent}/chromedriver"
      export CHROMEDRIVER_PATH="$CHROMEWEBDRIVER/chromedriver"
    fi
    node e2e/secondary-workflow.mjs
    node e2e/validation-errors.mjs
    node e2e/coi-isolation.mjs
    node e2e/pathways-smoke.mjs
    A11Y_EVIDENCE_DIR="$evidence/contrast" node e2e/a11y-contrast.mjs
    ./node_modules/.bin/playwright install --with-deps chromium
    A11Y_FULL_BROWSER=chromium A11Y_EVIDENCE_DIR="$evidence/a11y" npm run a11y:full
    npm run stress:hostile
    ;;
  sentinel)
    # Run on every candidate commit; never skip due to a missing PR diff.
    export CHROME_PATH=$(command -v google-chrome || command -v google-chrome-stable || command -v chromium || command -v chromium-browser)
    test -x "$CHROME_PATH"
    timeout 18m npm run acceptance:sentinel -- --port 3117 --server-log "$evidence/sentinel-server.log" --report "$evidence/sentinel-report.json"
    # Only synthetic report, not application/server logs, leaves the VM.
    rm -f "$evidence/sentinel-server.log"
    ;;
  worker)
    npm run smoke:worker -- --sites --sites-config scripts/ci/sites-open-next.config.ts
    ;;
  a11y)
    ./node_modules/.bin/vitest run tests/accessibility-automation.test.tsx tests/accessibility-form-page.test.tsx tests/accessibility-ux-reliability.test.ts tests/workflow-validation-accessibility.test.ts src/components/__tests__/accessibility.test.tsx src/app/secondary/__tests__/page.accessibility.test.tsx
    ;;
  research)
    # Actual research-dev branch contracts; main-only ingestion scripts are not present here.
    test -f tests/test_ontology_expansion_provenance.py
    python3 -m unittest discover -s tests -p 'test_ontology_expansion_provenance.py'
    node --test tests/dev-ontology-review-queue.test.mjs
    test -f tests/test_clinical_review_rules.py
    test -f tests/test_directional_evidence_campaign.py
    npm run test:medical-reference-dev
    npm run test:ontology-dev
    npm run test:clinical-review:dev
    npm run test:research:directional
    ;;
  security)
    # The scan must reach every ancestor of the exact commit, not only a shallow diff.
    if [ "$(git rev-parse --is-shallow-repository)" = true ]; then git fetch --unshallow origin; fi
    test "$(git rev-parse --is-shallow-repository)" = false
    test "$(git rev-parse HEAD)" = "$SEMAPHORE_GIT_SHA"
    archive=/tmp/gitleaks_8.30.1_linux_x64.tar.gz
    if ! curl --fail --silent --show-error --location --retry 3 --output "$archive" https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz; then
      curl --fail --silent --show-error --location --retry 3 --header 'Accept: application/octet-stream' --header 'X-GitHub-Api-Version: 2022-11-28' --output "$archive" https://api.github.com/repos/gitleaks/gitleaks/releases/assets/378332058
    fi
    echo "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb  $archive" | sha256sum --check --strict -
    tar --extract --gzip --file "$archive" --directory /tmp gitleaks
    /tmp/gitleaks git --config .gitleaks.toml --redact --verbose --exit-code 1 --report-format json --report-path /tmp/gitleaks-report.json
    # Semgrep runs without CI or deployment secrets. Never publish matched source.
    docker run --rm -v "$PWD:/src:ro" -w /src semgrep/semgrep:1.180.0 semgrep scan --config p/typescript --severity ERROR --error --json --exclude 'tmp/' --exclude 'data/' --exclude 'tests/' --metrics=off src scripts > /tmp/semgrep-report.json
    ;;
  *) echo "Unknown CI stage" >&2; exit 2 ;;
esac
artifact push job "$evidence"
