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
    npm run audit:disposition
    npm run audit:phi-logging
    ./node_modules/.bin/vitest run tests/privacy-channel-verification.test.ts tests/regulatory-preflight.test.ts tests/evidence-architecture.test.ts tests/regulatory-intelligence.test.ts
    ;;
  browser)
    npm run build
    npm run audit:traces -- --json="$evidence/artifact-traces.json"
    node e2e/pathways-smoke.mjs
    ./node_modules/.bin/playwright install --with-deps chromium
    A11Y_FULL_BROWSER=chromium A11Y_EVIDENCE_DIR="$evidence/a11y" npm run a11y:full
    ;;
  *) echo "Unknown CI stage" >&2; exit 2 ;;
esac
artifact push job "$evidence"
