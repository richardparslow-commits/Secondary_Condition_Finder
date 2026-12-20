# Phase 1 Step 8 — 250-Condition Published Cohort Re-Verification

This work package delivers the offline, deterministic re-verification artifacts for **SCF-Lighthouse-Master-Plan Phase 1 Step 8**, covering all `250` published conditions and `358` published pathways — with zero writes to `data/conditions/` or `data/knowledge-base/`.

## Artifacts (`data/reverification/step8-published-cohort/`)

- `cohort-batches.json`: `17` active re-verification waves covering all `250` published conditions, prioritizing the `19` causal/aggravation conditions in Wave 1 (`19` conditions in Wave 2).
- `published-reverification-packets.json`: deterministic per-condition packets covering `358` edges (`337` `ASSOCIATION_ONLY`, `19` `DIRECT_CAUSATION`, `2` `AGGRAVATION`), `380` verified references (`4` with deterministic SHA-256 `contentDigest`, `376` active approved exemptions, `0` actionable digest debt after PR #769 closed `GATE-STEP8-ACTIONABLE-CITATION-DIGESTS`), `2` anchor targets, `8` governance notes, `0` open TODOs, `0` SNOMED CT US candidates, and Step 4B regulatory candidate splits (`59` exact label candidates, `191` no exact label candidate).
- `reverification-ledger.json`: empty human-review baseline (`completedReviews: 0`, `enrolledReviewers: 0`) ready to capture qualified clinical re-verification outcomes.
- `REVIEW-INDEX.md`: reviewer-facing wave index and pinned digest summary.
- `manifest.json`: SHA-256 pins of every input and emitted output plus aggregate reconciliation checks.

## Governance Posture

Every wave, packet, ledger, and manifest carries `clinicalApproval: "NOT_GRANTED"`, `terminologyApproval: "NOT_GRANTED"`, `regulatoryApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`, and `runtimeEligible: false`. Published runtime behavior is audited for parity without granting automated medical approval.

## Verification

- `node scripts/reverification/build-step8-published-reverification.mjs --check` regenerates all five artifacts in memory, compares byte-for-byte, and rejects undeclared files.
- `node --test tests/reverification-step8-builder.test.mjs` pins determinism, exact `250`/`358`/`380`/`376`/`0`/`17`/`19` counts, exemption freshness, and fail-closed tamper checks.
- `tests/reverification-step8-validator.test.ts` runs inside `npm test`, exercising all fail-closed validation layers in `src/lib/reverification/step8-validator.ts` plus live `recommend()` parity checks.
