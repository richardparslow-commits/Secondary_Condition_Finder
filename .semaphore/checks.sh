#!/usr/bin/env bash
set -euo pipefail
# Publish only runtime facts and explicitly generated synthetic test evidence.
evidence=/tmp/scf-semaphore-evidence
case "${1:-}" in
  quality)
    npm run typecheck
    npm run lint
    npm run kb:validate
    npm run test:doc-lint
    npm run readme:snapshot:check
    ;;
  offline)
    node --test tests/primary-required-check.test.mjs tests/semaphore-notification.test.mjs
    npm run test:composition
    python3 -m unittest discover -s tests -p 'test_secondary_evidence_discovery.py'
    python3 -m unittest discover -s tests -p 'test_candidate_publication_preflight.py'
    node --test tests/candidate-review-tiger-dev.test.mjs
    node --test tests/reviewer-intake-dev.test.mjs
    python3 -m unittest discover -s tests -p 'test_medgemma_pilot.py'
    python3 -m unittest discover -s tests -p 'test_expanded_evidence_campaign.py'
    node --test tests/expanded-evidence-campaign.test.mjs
    node --test tests/master-condition-queue.test.mjs
    node --test tests/regulatory-part4-inventory.test.mjs
    python3 -m unittest discover -s tests -p 'test_step4b_review_preparation.py'
    python3 scripts/regulatory/build-step4b-review-queue.py --check
    python3 -m unittest discover -s tests -p 'test_step4a_source_review_packet.py'
    python3 scripts/regulatory/build-step4a-source-review-packet.py --check
    python3 -m unittest discover -s tests -p 'test_step4a_pinned_graphics.py'
    python3 scripts/regulatory/verify-step4a-pinned-graphics.py
    python3 -m unittest discover -s tests -p 'test_step4a_visual_chart_review.py'
    python3 scripts/regulatory/build-step4a-visual-chart-review.py --check
    python3 -m unittest discover -s tests -p 'test_step4a_graphic_evidence.py'
    python3 -m unittest discover -s tests -p 'test_step4a_amendment_evidence.py'
    python3 -m unittest discover -s tests -p 'test_step4a_graphic_candidates.py'
    python3 scripts/regulatory/build-step4a-graphic-candidates.py --check
    node scripts/terminology/build-terminology-crosswalk.mjs --check
    node --test tests/terminology-crosswalk.test.mjs
    node scripts/terminology/build-adjudication-packets.mjs --check
    node --test tests/terminology-adjudication-packets.test.mjs
    node scripts/pilot/build-step5-pilot-harness.mjs --check
    node --test tests/pilot-step5-harness.test.mjs
    node scripts/recovery/build-step6-draft-recovery.mjs --check
    node --test tests/recovery-step6-builder.test.mjs
    node scripts/research/build-step7-no-suggestion-cohort.mjs --check
    node --test tests/research-step7-builder.test.mjs
    node scripts/reverification/build-step8-published-reverification.mjs --check
    node --test tests/reverification-step8-builder.test.mjs
    node scripts/reconciliation/build-step9-phase1-reconciliation.mjs --check
    node --test tests/reconciliation-step9-builder.test.mjs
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
    node e2e/va-oauth-lifecycle.mjs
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
    npm run clinical-trials:test:dev
    npm run ecfr-title38:test:dev
    npm run fda-labels:test:dev
    npm run federal-register:test:dev
    npm run openfda-faers:test:dev
    npm run rxnorm-taxonomy:test:dev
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
