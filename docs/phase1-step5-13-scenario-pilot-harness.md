# Phase 1 Step 5 — 13-Scenario Offline Pilot Harness

This work package delivers the offline, deterministic 13-scenario pilot harness for **SCF-Lighthouse-Master-Plan Phase 1 Step 5**, grounded in the pinned Step 3 master condition queue (`819` identities), Step 4A 38 CFR Part 4 inventory (`2026-12-11`), Step 4 clinical terminology crosswalk, Step 4.3 adjudication packets (`20` packets), and the authored knowledge base — with zero writes to `data/conditions/` or `data/knowledge-base/`.

## Artifacts (`data/pilot/step5-13-scenarios/`)

- `scenarios.json`: 13 synthetic pilot scenario definitions (`S01`–`S13`) spanning published baseline, draft recovery isolation, no-suggestion non-finding, `P1`/`P2 Q-trap`/`P3` ambiguous terminology, `P0` quarantine hold, association-only/insufficient evidence, 38 CFR Part 4 separate-rating (`§ 4.25`), mandatory single-evaluation (`§ 4.96`), overlapping manifestations (`§ 4.14` / `§ 4.130`), bilateral/analogous (`§ 4.26` / `§ 4.20`), and insufficient-information missing facts.
- `pilot-evaluation-report.json`: deterministic offline evaluation output reconciling KB status, adjudication tier/flags, Part 4 diagnostic codes/sections, and SNOMED CT US isolation.
- `reviewer-throughput-ledger.json`: empty throughput baseline (`completedReviews: 0`, `enrolledReviewers: 0`) ready to capture observed reviewer minutes per scenario to size Steps 6–7 batches once qualified human reviewers execute the pilot.
- `REVIEW-INDEX.md`: reviewer-facing pilot dossier and pinned digest table.
- `manifest.json`: SHA-256 pins of every input and emitted output plus aggregate reconciliation checks.

## Governance Posture

Every scenario, report, ledger, and manifest carries `clinicalApproval: "NOT_GRANTED"`, `terminologyApproval: "NOT_GRANTED"`, `regulatoryApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false`, and `reviewerDecision: null`. `GOVERNED_PILOT_REVIEWERS` in `src/lib/pilot/step5-validator.ts` is intentionally empty, so any self-asserted decision fails closed.

## Verification

- `node scripts/pilot/build-step5-pilot-harness.mjs --check` regenerates all five artifacts in memory, compares byte-for-byte, and rejects undeclared files.
- `node --test tests/pilot-step5-harness.test.mjs` pins determinism, reconciliation counts, tamper detection, and fail-closed input checks.
- `tests/pilot-step5-validator.test.ts` runs inside `npm test`, exercising all six fail-closed validation layers plus live `recommend()` checks across published, draft, no-suggestion, and association-only pilot cases.
