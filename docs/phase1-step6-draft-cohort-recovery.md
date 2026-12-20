# Phase 1 Step 6 — 324-Condition Draft Cohort Recovery

This work package delivers the offline, deterministic draft-cohort recovery artifacts for **SCF-Lighthouse-Master-Plan Phase 1 Step 6**, grounded in the pinned Step 3 master condition queue (`819` identities), Step 4 clinical terminology crosswalk, Step 4B 38 CFR Part 4 review preparation, and the authored knowledge base — with zero writes to `data/conditions/` or `data/knowledge-base/`.

## Artifacts (`data/recovery/step6-draft-cohort/`)

- `cohort-batches.json`: `21` active review waves partitioning all `324` draft conditions (`19` conditions in Wave 1), kept strictly distinct from the `324` MONDO `NO_EXACT_ONTOLOGY_MATCH` population (`128`-identity overlap only; Blocker B8).
- `draft-recovery-packets.json`: deterministic per-condition recovery packets covering `517` authored suggestion edges, `1,324` reference links (`18` verified, `1,306` unverified, `1,324` active approved digest exemptions), `927` open TODOs, and Step 4B regulatory candidate splits (`22` exact label candidates, `302` no exact label candidate, `0` quarantined).
- `recovery-ledger.json`: empty human-review baseline (`completedReviews: 0`, `enrolledReviewers: 0`) ready to record qualified clinical, terminology, and regulatory dispositions once reviewers are enrolled.
- `REVIEW-INDEX.md`: reviewer-facing wave index and pinned digest summary.
- `manifest.json`: SHA-256 pins of every input and emitted output plus aggregate reconciliation checks.

## Governance Posture

Every wave, packet, ledger, and manifest carries `clinicalApproval: "NOT_GRANTED"`, `terminologyApproval: "NOT_GRANTED"`, `regulatoryApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`, and `runtimeEligible: false`. Draft conditions remain isolated from live runtime recommendations until qualified human sign-off.

## Verification

- `node scripts/recovery/build-step6-draft-recovery.mjs --check` regenerates all five artifacts in memory, compares byte-for-byte, and rejects undeclared files.
- `node --test tests/recovery-step6-builder.test.mjs` pins determinism, exact `324`/`517`/`1,324`/`21` counts, and fail-closed tamper checks.
- `tests/recovery-step6-validator.test.ts` runs inside `npm test`, exercising all fail-closed validation layers in `src/lib/recovery/step6-validator.ts`.
