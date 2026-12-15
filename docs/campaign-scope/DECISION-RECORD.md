# Expanded-evidence campaign scope decision record

Phase 1 Step 2 of `SCF-Lighthouse-Master-Plan.md` asks whether the campaign
"should stay frozen or advance", and requires the decision to be recorded and
prior manifests preserved.

| Item | Value |
|---|---|
| Decision date | 2026-12-15 |
| Decision | **Advance and re-baseline** |
| Failing run | 49454589137 |
| Baseline commit | `08bb2dcce2ed48d3d7448fa533d0608079123b58` |
| Historical manifest, preserved | `docs/campaign-scope/expanded-evidence-v1.json` |
| Active manifest | `docs/campaign-scope/expanded-evidence-v2.json` |
| Immutable edge-set invariant | `docs/campaign-scope/initial-directional-edges-v1.json` |
| Evidence | `docs/phase1-step1-3-diagnostic-2026-12-15.md` |
| Clinical approval | `NOT_GRANTED`, unchanged by this decision |

## What failed

`.github/workflows/tiger-dev-expanded-evidence.yml` step 5, "Verify fixed
ontology provenance and complete mapping ledger", failed on its fourth command:

```
File ".../scripts/automation/expanded_evidence_campaign.py", line 79, in selection
    raise ValueError("Published remainder scope drift")
ValueError: Published remainder scope drift
```

The ontology provenance half of that step **passed**. The pinned MONDO release
`v2026-10-06`, snapshot `a165dc2f...`, 819 app conditions and 565 lexical
candidates all verified, and the committed fixture CSV hashes match the
manifest. The supplied review quote "Published remainder scope drift" is
confirmed verbatim and correctly attributed.

The cause is a single stale literal. `expanded_evidence_campaign.py:78` asserted
that exactly 227 of the 827 remainder pathways are `PUBLISHED`. That was true
when the constant was written at `c4eb0542` on 2026-11-09, when 140 conditions
were published. Six reviewed promotion pull requests later, 250 conditions are
published and the true count is 337.

## Why advance rather than freeze

1. **The work the guard protects is already complete.** All 875 distinct
   pathway identities are present in
   `scf_autonomous_evidence_dev.pathway_reviews`, across 225 runs and 33
   distinct source commits, the latest observed 2026-12-15. The nine-batch
   hundred-slot rotation has fully turned. Freezing would block finished work.
2. **The scope never drifted; only a status tally did.** `totalPathways` 875,
   `remainderCount` 827, `initialDirectional` 48 and the exact 48-member edge
   set are all still byte-identical. The 48-edge set is provably stable: it is
   identical at `c4eb0542` and at `08bb2dcc`, including every record field, and
   its digest is now pinned at `eec59701...`.
3. **The drift is monotonic and fully explained.** Each promotion added exactly
   its promoted count: 227, 247, 267, 287, 298, 318, 337 across #738, #739,
   #741, #742, #743 and #745. There is no unexplained residue and no removal.
4. **The promotions were legitimate.** Each passed CI and was merged through
   normal Git review. The guard was penalising the project for succeeding at
   the exact work Phase 1 Step 8 asks for.
5. **Nothing clinical changes.** `clinicalApproval` stays `NOT_GRANTED` and
   `automatedMedicalApprovals` stays 0. Re-baselining a publication-status
   counter confers no approval and alters no medical or regulatory content.

No evidence for freezing was found. Nothing in the manifests, code comments,
issues or ledgers presents 227 as a deliberate ceiling; the module docstring at
`expanded_evidence_campaign.py:2-8` describes a rotation-completion tracker,
not a scope cap.

## What changed

The hardcoded literals are replaced by a committed, versioned, reviewed scope
manifest. Runtime ledger tallies are validated **against the committed active
manifest**, never circularly against the ephemeral
`/tmp/scf-clinical-review-batch1/clinical-review-ledger.json` that the same CI
step generates. Validating a generated artifact against itself would prove
nothing; validating it against a reviewed committed expectation is a real gate.

| Before | After |
|---|---|
| `expanded_evidence_campaign.py:78` literal `227` | `expectedTallies.publishedRemainder` from the active manifest |
| `expanded_evidence_campaign.py:81` literal `480` | `expectedTallies.citationDebtRemainder` from the active manifest |
| `expanded-evidence-coverage.mjs:51` literal `227` | same manifest value |
| `expanded-evidence-coverage.mjs:32` strict equality on `publication_state` | monotonic `DRAFT -> PUBLISHED` transition check |
| Scope constants invisible to PR CI | ledger-independent regression gate in the main `CI` workflow |

The immutable invariants are still hard-enforced, and are now enforced against
the exact committed 48-edge ID set rather than only its cardinality.

## Why the append-only history check changed

`scf_autonomous_evidence_dev.pathway_reviews` is append-only and retains
observation-time state. Rows written under ledger `dcd66813...` truthfully
recorded `DRAFT` for pathways that six later promotion batches have since
published. The old strict equality treated that honest historical record as a
contradiction.

The replacement asserts direction, not equality. `DRAFT -> DRAFT`,
`PUBLISHED -> PUBLISHED` and `DRAFT -> PUBLISHED` are all accepted, because
publication is monotonic in this project and an older row recording `DRAFT` is
correct as of its own `observed_at`. `PUBLISHED -> DRAFT` still fails, because
that means a publication was rolled back, which is a real regression worth
stopping on. The count of forward transitions is reported rather than hidden.

## Consequence for future promotion pull requests

A promotion PR that changes these tallies now fails the main `CI` workflow at
pull-request time, with a message naming the manifest to update, instead of
silently breaking a scheduled workflow that nobody watches until thirteen runs
later. Updating the expectation is a small, explicit, reviewable diff: add
`expanded-evidence-v<N+1>.json` with `status: "ACTIVE"`, move the previous one
to `SUPERSEDED` with `supersededBy`, and state the delta. Prior versions are
never edited or deleted.

## Residual risk

The gate compares against the active manifest for the commit it runs on. If a
promotion PR is merged while this branch is open, the active manifest here
becomes stale and this branch must be rebased and re-versioned to v3 before it
merges. That is the intended behaviour of the gate, not a defect in it.
