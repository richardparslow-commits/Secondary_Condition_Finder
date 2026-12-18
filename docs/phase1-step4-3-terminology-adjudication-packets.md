# Phase 1 Step 4.3 — deterministic offline terminology adjudication packets & decision-intake contract

Deterministic, fully offline **review intake** built from the Phase 1 Step 4 clinical-terminology
crosswalk (`data/terminology/crosswalk/`). Step 4 produced 819 unreviewed identities with MONDO and
ICD-10-CM lexical candidates. Step 4.3 partitions those same 819 identities into six mutually
exclusive review priority tiers, chunks them into bounded packets, emits Markdown worksheets for the
quarantine holds and the ambiguous cohorts, and defines the strict decision-intake contract a human
reviewer's decision must fit. Nothing here approves anything.

| Item | Value |
|---|---|
| Status | **TERMINOLOGY_REVIEW_REQUIRED** — candidate codes only; no approval, no reviewer decision, no runtime eligibility. |
| Branch | `feat/phase1-step4-3-terminology-adjudication-packets` |
| Plan reference | `SCF-Lighthouse-Master-Plan.md`, Phase 1 Step 4.3 |
| Generator | `node scripts/terminology/build-adjudication-packets.mjs` (zero network, zero clock reads, zero environment reads, zero third-party imports) |
| Output | `data/terminology/adjudication-packets/` — 20 packets, 5 worksheets, `REVIEW-INDEX.md`, `packet-manifest.json` |
| Validator | `src/lib/terminology/adjudication-validator.ts` (six fail-closed layers) + `src/lib/terminology/adjudication-schemas.ts` |
| Writes performed | **None.** No change to `data/conditions/`, `data/knowledge-base/`, `data/regulatory/`, `data/terminology/crosswalk/`, `docs/master-condition-queue.*`, `scripts/automation/fixtures/`, `package.json` or `package-lock.json`. |
| Terminology approval | `NOT_GRANTED` on every packet, item and manifest |
| Clinical approval | `NOT_GRANTED` on every packet, item and manifest |
| Automated medical approvals | `0` |
| Reviewer decisions | `null` on every item; `0` recorded |
| Runtime eligibility | `false` on every item and packet |

## Inputs, pinned and verified

The builder reads four inputs and fails closed before emitting a byte: the crosswalk `manifest.json`,
`source-provenance.json` and `crosswalk-registry.json`, and `docs/master-condition-queue.json`. Every
input is pinned by SHA-256 (re-derived, not trusted), the registry is verified to carry exactly 819
records against the crosswalk manifest, and the queue is verified to the same 819 rows with exact 1:1
`scf_id` parity. From the queue it extracts `aliases`, `relationship_cohort`, `publication_status` and
`va_diagnostic_codes`. Candidates are copied **verbatim** from `crosswalk-registry.json`; the builder
contains no code table and mints nothing.

| Input | Pinned SHA-256 |
|---|---|
| `data/terminology/crosswalk/manifest.json` | `8380f0c8…8226` |
| `data/terminology/crosswalk/crosswalk-registry.json` | `c3a5f25e…ec7a1` |
| `data/terminology/crosswalk/source-provenance.json` | `28ab7f4c…ffa9` |
| `docs/master-condition-queue.json` | `2ef4816b…ae4f` |

## Tiers (exact counts)

Quarantine is resolved first, so the ambiguous totals are verified **across all tiers**, quarantine
included, rather than assumed: the 83 ICD-10-CM and 51 MONDO `AMBIGUOUS_LEXICAL_CANDIDATES` figures are
summed over every tier and asserted against the crosswalk on every build.

| Tier | Identities | Packets | Worksheets |
|---|---|---|---|
| `P0-quarantine-hold` | 3 | 1 | 1 |
| `P1-dual-ambiguous` | 14 | 1 | 1 |
| `P2-icd10cm-ambiguous` | 69 | 2 | 2 |
| `P3-mondo-ambiguous` | 37 | 1 | 1 |
| `P4-unique-candidate-review` | 427 | 9 | — |
| `P5-no-exact-match-de-novo` | 269 | 6 | — |
| **Total** | **819** | **20** | **5** |

Tiers are mutually exclusive (zero overlap) and their union is exactly the 819 crosswalk identities.
Every packet carries at most 50 items. Worksheets cover 100% of the quarantine holds and the ambiguous
cohorts (3 + 14 + 69 + 37 = 123 items across P0–P3).

## Deterministic ordering and structural risk flags

Within a tier, items sort by: (1) cohort rank `published` → `draft` → `no_suggestion`; (2) a congenital
`Q`-code paired with an acquired label first; (3) risk-flag count descending; (4) `body_system`
ascending; (5) `scf_id` ascending — all byte-wise (C locale). Risk flags are structural, sorted
byte-wise, and each one is derived only from shapes already pinned in the crosswalk and queue:

| Risk flag | Items |
|---|---|
| `SNOMED_CT_PENDING_UMLS_INGESTION` | 816 (every active row) |
| `PUBLISHED_CONDITION_PRIORITY` | 250 (every published cohort) |
| `CROSS_SYSTEM_MATCH_ASYMMETRY` | 309 |
| `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE` | 83 |
| `ICD10CM_HEADER_ONLY` | 79 |
| `ICD10CM_HEADER_AND_BILLABLE_MIX` | 68 |
| `ICD10CM_ALIAS_ONLY_MATCH` | 57 |
| `MONDO_AMBIGUOUS_MULTI_CANDIDATE` | 51 |
| `QUARANTINED_POINTER_DO_NOT_APPROVE` | 3 |
| `ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL` | 1 (`acquired-syndactyly`) |

`acquired-syndactyly` is the congenital trap: its ICD-10-CM candidates are `Q70` (header) and
`Q70.9` (billable) — congenital syndactyly codes matched by the alias "syndactyly" for the identity
"Acquired syndactyly". It is flagged `ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL` and sorted ahead
of every other `no_suggestion` item in `P2-icd10cm-ambiguous`, so the reviewer sees it first.

## What a reviewer decides and how

Each packet item embeds only reviewer-needed, crosswalk-grounded fields — `scf_id`, `preferred_name`,
`aliases`, `body_system`, `catalog_file`, `relationship_cohort`, `publication_status`,
`va_diagnostic_codes`, quarantine fields, `priorityTier`, `riskFlags`, `allowedActions`, the exact
MONDO / ICD-10-CM / SNOMED CT US blocks, and the governance fields below.

- **P0** items allow exactly `HOLD_QUARANTINED_POINTER`. A quarantined pointer is a pointer; it is
  never promoted, approved or given candidates.
- **Active tiers** (P1–P5) allow `ACCEPT_CANDIDATE`, `ACCEPT_SUBSET`,
  `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`, `REJECT_ALL_CANDIDATES_NO_EQUIVALENT` and
  `DEFER_TO_CLINICAL_SPECIALIST`. There is no auto-approve action to reach for.

A recorded decision must fit the intake contract `reviewerDecisionSchema`
(`src/lib/terminology/adjudication-schemas.ts`): `action`, `system` (MONDO or ICD10CM), `selectedCodes`
(validated against the same MONDO CURIE and ICD-10-CM regexes as the crosswalk), `pinnedSourceRelease`,
`reviewerId`, `reviewedAt` and `rationale`. The validator then requires `reviewerId` to appear in
`GOVERNED_TERMINOLOGY_REVIEWERS` (`src/lib/terminology/crosswalk-validator.ts`) — a registry that is
**empty**, so any self-asserted decision fails closed. Enrolling a reviewer is a separate reviewed
change with its own checksum-pinned authority evidence; it is never inferred from the packet that
wants to be approved.

## Governance state (explicit)

Every packet, item and manifest carries `terminologyApproval: "NOT_GRANTED"`,
`clinicalApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`,
`reviewStatus: "TERMINOLOGY_REVIEW_REQUIRED"`, `runtimeEligible: false` and `reviewerDecision: null`.
SNOMED CT US Edition stays structurally empty everywhere: `PENDING_LICENSED_SOURCE_INGESTION`,
`RESTRICTED_NO_GIT_REDISTRIBUTION`, `candidateCount: 0`, `candidates: []`. No SCTID may be typed into
a packet until a governed, digest-pinned UMLS ingestion route exists.

## Verification

`node scripts/terminology/build-adjudication-packets.mjs --check` regenerates every packet, worksheet,
`REVIEW-INDEX.md` and `packet-manifest.json` in memory and compares byte-for-byte, rejecting any
undeclared file in the output tree. `src/lib/terminology/adjudication-validator.ts` enforces six
fail-closed layers: (1) schema + digest integrity and undeclared-file rejection; (2) exact 1:1
`scf_id` partition of the 819 identities; (3) verbatim candidate grounding and the exact 83 / 51 / 3
cohort reconciliation; (4) the approval and empty-decision gate against the governed reviewer registry;
(5) quarantine and SNOMED isolation; (6) the PHI / FHIR guard. The suites are
`tests/terminology-adjudication-packets.test.mjs` and `tests/terminology-adjudication-validator.test.ts`,
both wired into `.github/workflows/ci.yml` below the Step 4 crosswalk gate.

