# Phase 1 new-diagnosis admission queue, format version 1

Versioned queue specification for diagnoses discovered while Phase 1 completes
the mapping of the existing catalog. Established by Phase 1 Step 1 of
`SCF-Lighthouse-Master-Plan.md`, which requires the initial 819 scope to be
verified and "a versioned admission queue for new diagnoses" to be established.

| Item | Value |
|---|---|
| Queue format version | 1 |
| Queue artifact | `docs/phase1-admission-queue-v1.json` |
| Baseline commit | `08bb2dcce2ed48d3d7448fa533d0608079123b58` |
| Baseline manifest | `docs/phase1-step1-baseline-manifest.json` |
| Diagnostic evidence | `docs/phase1-step1-3-diagnostic-2026-12-15.md` |
| Admission CLI | `scripts/catalog-identity-admission.ts` |
| Admission procedure | `docs/catalog-identity-admission.md` |
| Regression tests | `tests/catalog-identity-admission.test.ts` |
| Entries at baseline | 0 |

## Purpose and scope

This queue is a **holding area, not an admission path**. It records candidate
diagnoses so that discovering one during Phase 1 does not silently expand the
scope that Phase 1 is trying to close, and so that no candidate is lost between
discovery and review.

The mechanics of actually admitting an identity are already specified and
implemented, and this document does not restate or override them. Admission runs
through `scripts/catalog-identity-admission.ts`, invoked as
`npm run catalog:admission`, following the five stages in
`docs/catalog-identity-admission.md`: propose, record pending preflight, owner
review and decision, validate the approved candidate, reviewed landing. That CLI
remains the only path that can produce a catalog write, and it still creates
only an isolated validated candidate rather than a live write.

What this document adds is the queue layer in front of that CLI: a versioned
record format, an explicit state machine, intake rules, and the Phase 1 identity
freeze that makes the queue necessary.

## The Phase 1 identity freeze

Phase 1 completes against a **frozen catalog of 819 identities**. The freeze is
an assertion about scope, not a claim that the catalog is medically complete.

Frozen at the baseline commit `08bb2dcce2ed48d3d7448fa533d0608079123b58`:

| Quantity | Frozen value | Source |
|---|---|---|
| Catalog identities | 819 | `data/conditions/*.json`, 33 files |
| Knowledge-base files | 819 | `data/knowledge-base/*.json`, one-to-one with the catalog |
| Suggestion edges | 875 | sum of `suggestions[]` across the 819 files |
| Normalized lookup terms | 2,165 | derived from id, spaced id, name and aliases |
| Tiger catalog snapshot edition | `b28559f00cdc447708e357112371560da160cdd2a360bb119b030085ca4d7214` | `scripts/test-tiger-catalog.mjs` |
| Prior snapshot edition, retained | `b24de5cf62e227e20e7da79b0c9acd3855413e30309638a55c474b1093bc2d21` | append-only, not deleted by the new seed |
| MONDO release | `v2026-10-06` | `scripts/automation/fixtures/mondo-v2026-10-06/manifest.json` |
| MONDO snapshot | `a165dc2fc61761f5e5413b6395dd4afb14c89d78783af213a9b8f1d0a3f2a8c7` | same manifest, and `scf_medical_ontology_dev.releases` |
| Clinical approval | `NOT_GRANTED` | unchanged by this queue |

Normative rules for the duration of Phase 1:

1. No new identity is added to `data/conditions/` or `data/knowledge-base/`.
2. A newly discovered diagnosis is recorded as a queue entry instead.
3. Recording an entry confers nothing. It is not an approval, not a preflight,
   not a clinical judgment and not a claim that the identity is distinct.
4. The 819-to-819 one-to-one catalog/knowledge-base contract stays intact, and
   the pinned counts in `tests/` and in the coverage ledger stay at 819 and 875.
5. The freeze lifts only when Phase 1 closes and the owner decides, per
   `docs/catalog-identity-admission.md` stage 3. Lifting it is a separate
   reviewed change that must also re-coordinate every 819 pin.

## Queue record format, version 1

One entry per candidate diagnosis. Entries are append-only records of
discovery; state transitions are recorded by adding fields, never by rewriting
the discovery facts.

```jsonc
{
  "formatVersion": 1,
  "entryId": "kebab-case-unique-within-queue",
  "proposedConditionId": "kebab-case, must satisfy ^[a-z0-9]+(?:-[a-z0-9]+)*$",
  "preferredName": "as discovered, verbatim",
  "aliases": [],
  "proposedBodySystem": "one of the 14 existing bodySystem values, or null if unresolved",
  "state": "QUEUED",
  "discoveredOn": "YYYY-MM-DD",
  "discoveredBy": "person or agent role, never fabricated",
  "discoverySource": {
    "kind": "one of: reviewer-note | research-finding | app-lookup-miss | external-request | audit-finding",
    "locator": "exact file path, issue number, run URL or citation",
    "quote": "verbatim triggering text where one exists"
  },
  "distinctFrom": [
    { "conditionId": "existing-catalog-id", "rationale": "why this is not that identity" }
  ],
  "ratingScopeNote": "supplied rating authority, or an explicit statement that none was supplied",
  "holdReason": "why this is queued rather than acted on now",
  "wayForward": "the concrete next action and who owns it",
  "owner": "accountable human, or null while unassigned",
  "admissionProposalPath": null,
  "admissionPreflightPath": null,
  "ownerDecisionPath": null,
  "history": [
    { "on": "YYYY-MM-DD", "state": "QUEUED", "note": "recorded from discovery source" }
  ]
}
```

Field rules that matter for correctness:

- `proposedConditionId` must not already exist in the catalog, must not
  duplicate an existing alias or normalized lookup token, and must not be a
  rename of an existing root. The admission CLI enforces this at preflight; the
  queue records the intent before that check runs.
- `distinctFrom` is required to be nonempty before an entry can leave `QUEUED`.
  The admission proposal schema at `scripts/catalog-identity-admission.ts:19-27`
  requires at least one entry with an authored rationale, so a queue entry with
  an empty `distinctFrom` cannot become a valid proposal.
- `ratingScopeNote` must never invent a diagnostic code. Following
  `docs/catalog-identity-admission.md`, an empty rating list is more truthful
  than a guessed one, and any rating reference stays `verified: false`.
- `discoveredBy` and `owner` are real attributions. The tool fabricates neither,
  and neither may this queue.
- `admissionProposalPath`, `admissionPreflightPath` and `ownerDecisionPath` stay
  `null` until the corresponding artifact actually exists under
  `docs/catalog-admissions/`.

## State machine

| State | Meaning | Entry condition | Exit condition |
|---|---|---|---|
| `QUEUED` | Recorded, not yet triaged | Discovery recorded with source locator | `distinctFrom` authored and triaged |
| `TRIAGED_HOLD` | Reviewed during Phase 1 and deliberately held | Hold reason and way forward both recorded | Phase 1 closes, or the entry is rejected |
| `PROPOSAL_DRAFTED` | An admission proposal JSON exists | `admissionProposalPath` points at a real file under `docs/catalog-admissions/` | Preflight run |
| `PREFLIGHT_RECORDED` | Pending preflight generated, no candidate data | `admissionPreflightPath` exists and reports `PENDING_OWNER_DECISION` | Owner decision recorded |
| `PENDING_OWNER_DECISION` | Awaiting the owner | Preflight bound to the current `data/` baseline hash | Owner approves or rejects |
| `APPROVED_CANDIDATE_VALIDATED` | Owner approved and the candidate validated | `ownerDecisionPath` approved and result `VALIDATED_DRAFT_CANDIDATE_NOT_LANDED` | Reviewed landing PR |
| `REJECTED` | Owner rejected, or withdrawn as a duplicate | Real owner, date, reference and rationale recorded | Terminal |
| `LANDED` | Merged through a reviewed PR after Phase 1 | Landing PR merged and the 819 pins re-coordinated | Terminal |

No entry may reach `APPROVED_CANDIDATE_VALIDATED` or `LANDED` while the Phase 1
identity freeze is in force. During Phase 1 the reachable states are `QUEUED`,
`TRIAGED_HOLD`, `PROPOSAL_DRAFTED`, `PREFLIGHT_RECORDED`,
`PENDING_OWNER_DECISION` and `REJECTED`.

Transitions are append-only in `history`. A stale baseline binding is refused by
the CLI rather than silently reused, exactly as
`docs/catalog-identity-admission.md` describes for the historical
`chronic-pain-review-v2` record, so a queue entry whose preflight predates a
`data/` change must be re-preflighted rather than advanced.

## Intake rules

Goes into the queue:

- A diagnosis a reviewer, researcher or Veteran-facing lookup surfaces that has
  no catalog identity and is not an alias of one.
- An app lookup miss that indicates a genuinely absent identity rather than a
  spelling or alias gap. An alias gap is a data fix to an existing identity, not
  a new identity, and belongs in a normal reviewed PR.
- A terminology finding from Step 4 crosswalk work where the intended concept
  has no SCF identity to attach to.
- An external request, with its locator recorded.

Does not go into the queue:

- New **relationships** between existing identities. Those are Step 6 and Step 7
  work on the 324 draft and 245 no-suggestion cohorts, not new identities.
- Alias, spelling or normalization additions to an existing identity.
- Quarantined pointer identities. Those are governed by `quarantinePointerSchema`
  in `src/lib/kb/schema.ts` and by `docs/modeling-debt-dispositions.md`.
- Anything requiring a clinical judgment the recorder is not qualified to make.
  Record the observation and leave the judgment to the owner and qualified
  reviewers.

## Exit criteria and handoff

The queue is drained after Phase 1 closes, never during it. For each entry that
survives triage:

1. Convert the entry into a format-version-1 admission proposal under
   `docs/catalog-admissions/`, satisfying `admissionProposalSchema` at
   `scripts/catalog-identity-admission.ts:19-27`.
2. Record a pending preflight into a **fresh** output directory:

   ```bash
   npm run catalog:admission -- \
     --proposal=docs/catalog-admissions/<entry>-proposal-v1.json \
     --out=docs/catalog-admissions/<entry>-review-<date>
   ```

   Exit 0 here means the review record was generated, not that an identity was
   admitted. No candidate data is produced at this stage.
3. Obtain a real owner decision. An approved decision additionally requires
   `scope: "identity-and-draft-restoration-only"` and the four explicit
   `confirmations` flags. A JSON file alone cannot authenticate an approver;
   reviewed PR provenance and owner review establish authority.
4. Validate the approved candidate, expecting
   `VALIDATED_DRAFT_CANDIDATE_NOT_LANDED`. Never land a candidate that returned
   `VALIDATION_FAILED_NOT_LANDED`.
5. Land through a reviewed PR that re-coordinates every 819 and 875 pin, the
   coverage ledger, the current-state documents, and any saved-state or alias
   compatibility implications. The CLI never rewrites historical contracts or
   loosens pinned tests automatically.
6. Publication stays a separate review. Draft restoration cannot establish an
   individual medical nexus, mark a citation verified, publish a mapping or
   activate a new graph route.

Entries rejected as duplicates of an existing identity or of each other are
closed with `REJECTED` and a real rationale, and are retained in the queue file
rather than deleted, so the same candidate is not re-litigated later.

## Invariants this queue must never violate

- The 819-to-819 one-to-one catalog/knowledge-base contract.
- The append-only Tiger snapshot model. A new edition is inserted alongside the
  old one; `b24de5cf...` was retained when `b28559f0...` was seeded, and no
  queue operation may delete a prior edition.
- `clinicalApproval: NOT_GRANTED` and `automatedMedicalApprovals: 0`.
- Rating references stay `verified: false` until a qualified human confirms them.
- Least-privilege database grants. `preview_catalog_reader` keeps `SELECT` only;
  `scf_evidence_ci_writer` keeps `INSERT, SELECT` and never gains `UPDATE` or
  `DELETE`.
- The typed graph rules for causation and aggravation in `src/lib/kb/schema.ts`,
  including the strict `ASSOCIATION_ONLY` enforcement that makes an association
  edge incapable of presenting as established causation.

## Baseline state

At the baseline commit the queue holds **zero entries**. One pre-existing pending
proposal is recorded for completeness and is not admitted by this queue:

| Field | Value |
|---|---|
| `proposalId` | `chronic-pain-admission-v1` |
| Proposed condition | `chronic-pain` |
| Proposal | `docs/catalog-admissions/chronic-pain-proposal-v1.json` |
| Current review | `docs/catalog-admissions/chronic-pain-review-2026-10-10/owner-decision.json` |
| Outcome | `pending` |
| Recorded reason | Owner has requested process and a pending proposal only; no identity or restoration approval has been granted. |

The owner chose process plus a pending proposal for `chronic-pain` on
2026-10-09, and the prior decision not to re-root to
`unexplained-chronic-pain` remains in force. That record predates this queue and
stays governed by `docs/catalog-identity-admission.md`.

## References

- `SCF-Lighthouse-Master-Plan.md`, Phase 1 Step 1 — verify the initial 819 scope
  and establish a versioned admission queue for new diagnoses.
- `docs/phase1-step1-baseline-manifest.json` — the pinned baseline this queue is
  bound to.
- `docs/phase1-step1-3-diagnostic-2026-12-15.md` — the read-only inspection that
  produced those pins, including the record-level Tiger parity result.
- `docs/catalog-identity-admission.md` — the authoritative admission procedure.
- `scripts/catalog-identity-admission.ts` — the strict schemas and the only code
  path that can produce an isolated validated candidate.
- `tests/catalog-identity-admission.test.ts` — end-to-end regression coverage.
- `docs/catalog-identity-migration-design-2026-09-29.md` — identity migration
  design context.
