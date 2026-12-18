# Phase 1 Step 4a — regulatory asset inventory (draft)

Read-only inventory of every regulatory asset the project already owns, produced
as groundwork for Phase 1 Step 4 ("Specify the crosswalk").

| Item | Value |
|---|---|
| Status | **DRAFT** — inventory and gap analysis only. Proposes no schema change and authorises nothing. |
| Baseline commit | `08bb2dcce2ed48d3d7448fa533d0608079123b58` |
| Worktree | `../Secondary_Condition_Finder-step4a`, branch `chore/phase1-step4a-regulatory-asset-inventory` |
| Produced | 2026-12-15 |
| Plan reference | `SCF-Lighthouse-Master-Plan.md`, Phase 1 Step 4 |
| Method | `SELECT`-only against Tiger DEV service `lntiisvfhb` through `scripts/lib/tiger-lab-client.mjs`; read-only inspection of committed repository files |
| Writes performed | **None.** No `--dev-write`, no seed, no change to `data/`, `src/`, `scripts/` or any workflow. |
| Clinical approval | `NOT_GRANTED` — unchanged by this document |

## Executive summary

The project already owns a substantial, hashed, date-stamped regulatory corpus.
What it does not own is any code that reasons about **how VA rates** a condition.
The gap is narrow and specific:

1. **A diagnostic-code layer exists in Tiger DEV but not in Git.** The eCFR
   collector has already extracted **142 distinct VA diagnostic codes** from 23
   Part 4 sections. The catalog's `ratingSchedule` has **zero** codes across all
   **780** citation entries, and `ratingReferenceSchema` has no field to hold one.
2. **None of the five rating principles named in Step 4 is implemented.** § 4.14
   pyramiding, § 4.20 analogous ratings, § 4.25 combined ratings, § 4.26 bilateral
   factor and § 4.96 single evaluation have **zero** logic in `src/` or `scripts/`.
   § 4.14 survives only as prose in a UI risk note and a review-gap placeholder.
3. **The regulatory text for all five is already harvested**, hashed and
   amendment-dated in `scf_ecfr_title38_dev`. § 4.26 was amended 2023-04-16 and
   § 4.71a on 2025-01-14, so any future logic must read `amendment_date` rather
   than assume a static rule.
4. **Nothing in the rating layer is human-verified.** `verified: false` on
   780 of 780 `ratingSchedule` references, and 63% of them carry an explicit note
   that no diagnostic code is asserted. That is a deliberate design decision, not
   an omission.
5. **Two existing joins are wired but unused.** Zero of 819 KB files carry a
   `regulatoryActionRefs` entry, and only 1 of the 4 registry actions populates
   `affectedDiagnosticCodes`.

Sections 1-3 are the inventory. Section 4 is the gap analysis Step 4 should start
from. Section 5 records what must not be assumed. Section 6 lists the exact
commands so every figure here can be re-derived.

## 1. Tiger DEV regulatory schemas

Service `lntiisvfhb` (`secondary-condition-finder-test`), project `a7rfekzmk7`,
environment DEV, status READY, direct port 30169. All queries were `SELECT`-only
and routed through `scripts/lib/tiger-lab-client.mjs`, which pins service ID,
service name, DEV tag, READY status, host, port and TLS before connecting.

### 1.1 `scf_ecfr_title38_dev` — 5 tables

| Table | Rows | Purpose |
|---|---|---|
| `section_probe_runs` | **1,616** | Append-only probe history. 4 distinct `run_id`, 2026-12-07 23:52:58Z to 2026-12-15 06:41:16Z, 404 distinct sections |
| `latest_section_status` | **404** | Current materialised view: 305 sections in Part 3, 99 in Part 4 (§ 4.1 to § 4.97) |
| `section_content_changes` | **0** | Content-hash change log. Empty: no section text has changed since probing began |
| `recent_part34_changes` | **0** | Parts 3 and 4 amendment-change log. Empty |
| `weekly_ecfr_summary` | **4** | Two week buckets (2026-12-07, 2026-12-14) by two parts |

Columns, 23 on both `section_probe_runs` and `latest_section_status`:

```
checked_at, part, section_id, run_id, title_up_to_date_as_of, title_latest_amended_on,
subpart, section_type, heading, amendment_date, issue_date, version_count, substantive,
removed, correction_count, latest_correction_date, diagnostic_codes[], is_kb_referenced,
kb_reference_count, content_sha256, recently_amended, needs_review, metadata_sha256
```

#### Version, effective-date and checksum rows

| Field | Value |
|---|---|
| `title_up_to_date_as_of` | **2026-12-11**, uniform across all 404 rows |
| `title_latest_amended_on` | **2026-08-27**, uniform across all 404 rows |
| `issue_date` | 2016-12-14 to **2026-02-27**; populated on 404 of 404 |
| `version_count` | 1 in 214 sections, 2 in 51, 3 in 64, 4 in 34, 5 in 10, 6 in 16, 7 in 5, 8 in 6, 9 in 1, 10 in 2, 11 in 1 |
| `correction_count` | 0 in 396 sections, 1 in 8 |
| `section_type` | `section` for all 404; no appendices |
| `content_sha256` | **390 of 404 populated**, 390 distinct, 64 hex characters |
| `metadata_sha256` | **404 of 404 populated**, 404 distinct |
| `recently_amended` | 0 |
| `needs_review` | 0 |
| `removed` | **14** |
| `substantive` | 318 |
| `is_kb_referenced` | **7** |

The 14 rows with a NULL `content_sha256` are **exactly the 14 `removed = true`
sections** — rescinded text with nothing to hash. This is correct behaviour, not
a data defect:

- Part 3: §§ 3.458, 3.459, 3.460, 3.461, 3.850, 3.851, 3.852, 3.853, 3.854,
  3.855, 3.856, 3.857
- Part 4: **§ 4.110 (Ulcers)** and **§ 4.111 (Postgastrectomy syndromes)**

`amendment_date` distribution for Part 4: 2016-12-14 covers 76 of the 99
sections; then 2018-08-13 (3), 2024-05-19 (3), 2022-10-20 (3), 2021-11-14 (2),
and 2018-03-05, 2018-04-24, 2021-11-29 (1 each).

#### `diagnostic_codes` — an existing, unused asset

| Metric | Value |
|---|---|
| Sections with a non-empty `diagnostic_codes` array | **23 of 404** |
| Total code occurrences | **161** |
| **Distinct VA diagnostic codes** | **142**, range `5000` to `9521` |

Extracted by `extractDiagnosticCodes()` at `scripts/lib/ecfr-title38-collect.mjs:169`,
applied **only to Part 4** (`:205`):

```js
/\b(?:diagnostic\s+codes?|DC)\s*(?:Nos?\.?\s*)?(?:[:#]\s*)?((?:[5-9]\d{3})(?:\s*(?:,|and|or|\/|–|-)\s*[5-9]\d{3})*)/gi
```

The pattern is correctly constrained to `[5-9]\d{3}`, the VA rating-schedule
range, so it cannot pick up a year or a CFR section number. Codes are returned
sorted numerically and deduplicated per section.

Most frequent codes by number of sections carrying them: `7800` (7), `5301` (3),
then `5200`, `6061`, `6063`, `6090`, `6350`, `6516`, `6519`, `6600`, `6825`,
`7804`, `7913` (2 each). Richest sections: § 4.114 digestive (27 codes),
§ 4.71a musculoskeletal (25), § 4.118 skin (13), § 4.97 respiratory (13),
§ 4.104 cardiovascular (10), § 4.96 (7), § 4.124a neurological (6), § 4.55 (6).

#### The five rating-principle sections Step 4 names

All are present in Part 4, all are hashed and dated, and **none is referenced by
the knowledge base**:

| Section | Heading | `amendment_date` | `substantive` | codes | `kb_reference_count` |
|---|---|---|---|---|---|
| **§ 4.14** | Avoidance of pyramiding | 2016-12-14 | true | 0 | **0** |
| **§ 4.20** | Analogous ratings | 2016-12-14 | true | 0 | **0** |
| § 4.25 | Combined ratings table | 2018-04-24 | false | 0 | **0** |
| **§ 4.26** | Bilateral factor | **2023-04-16** | true | 0 | **0** |
| § 4.30 | Convalescent ratings | 2016-12-14 | true | 0 | 0 |
| § 4.40 | Functional loss | 2016-12-14 | true | 0 | 0 |
| § 4.45 | The joints | 2016-12-14 | true | 0 | 0 |
| § 4.55 | Principles of combined ratings for muscle injuries | 2016-12-14 | true | 6 | 0 |
| § 4.68 | Amputation rule | 2016-12-14 | true | 1 | 0 |
| § 4.71a | Schedule of ratings, musculoskeletal system | **2025-01-14** | false | 25 | 1 |
| **§ 4.96** | Special provisions regarding evaluation of respiratory conditions | 2016-12-14 | true | 7 | **0** |

Two carry amendment dates materially newer than the 2016-12-14 bulk: **§ 4.26
(2023-04-16)** and **§ 4.71a (2025-01-14)**. Any future rating logic must read
`amendment_date` and `content_sha256` rather than assume a static rule.

#### All 7 KB-referenced sections

| Section | Heading | `kb_reference_count` |
|---|---|---|
| § 3.310 | Disabilities proximately due to, or aggravated by, a service-connected disease or injury | **312** |
| § 4.118 | Schedule of ratings, skin | 2 |
| § 3.309 | Disease subject to presumptive service connection | 1 |
| § 4.117 | Schedule of ratings, hemic and lymphatic systems | 1 |
| § 4.130 | Schedule of ratings, mental disorders | 1 |
| § 4.150 | Schedule of ratings, dental and oral conditions | 1 |
| § 4.71a | Schedule of ratings, musculoskeletal system | 1 |

**`kb_reference_count` is a raw text-occurrence count, not a condition count, and
will be misread if taken at face value.** It is produced by
`inventoryReferences()` at `scripts/lib/ecfr-title38-collect.mjs:56-80`, which:

1. walks `data/knowledge-base` **recursively** (`walkJsonFiles`, `:43-54`), so it
   sees **824 files, not 819** — it includes the 5 CRG adjacency nodes under
   `data/knowledge-base/graph/`; and
2. regex-scans the **entire serialized JSON** of each file via
   `extractCfrReferences(JSON.stringify(data))`, so prose in `rationale`,
   `associationBasis`, `causationStatus`, `conservativeRationale` and
   `governanceNotes` all count.

Reproducing that logic against clean `08bb2dcc` gives **311** occurrences of the
literal `38 CFR 3.310` across **214 distinct KB files**. The database records
312 — a one-occurrence delta against the 2026-12-15T06:41Z probe, worth
reconciling. Of the 311, only **5** are structured `sourceReferences[].citation`
entries; the remaining 306 are prose.

The extractor requires the literal `38 CFR` prefix, flexibly punctuated:

```js
/38\s*C\.?\s*F\.?\s*R\.?\s*(?:§+\s*|Part\s+)?((?:3|4)\.[0-9]+[a-z]?)/gi
```

so a bare `3.310` in prose does not count. Bare `3.310` occurs 365 times in the
serialized KB; the difference against the 312 recorded is those unprefixed
mentions.

#### `weekly_ecfr_summary`

| Week bucket | Part | Sections checked | Recently amended | Substantive amendments | Removed | KB-referenced review hits | Corrected |
|---|---|---|---|---|---|---|---|
| 2026-12-07 | 3 | 305 | 0 | 0 | 36 | 0 | 6 |
| 2026-12-07 | 4 | 99 | 0 | 0 | 6 | 0 | 18 |
| 2026-12-14 | 3 | 305 | 0 | 0 | 12 | 0 | 2 |
| 2026-12-14 | 4 | 99 | 0 | 0 | 2 | 0 | 6 |

Zero recently-amended, zero substantive-amendment and zero removed-section hits
in both weeks, consistent with the empty `section_content_changes` and
`recent_part34_changes` tables.

### 1.2 `scf_federal_register_dev` — 4 tables

| Table | Rows | Notes |
|---|---|---|
| `federal_register_probe_runs` | **15** | 3 distinct `run_id`, 2026-12-08 15:43:26Z to 2026-12-11 22:34:31Z |
| `latest_document_status` | **5** | Current materialised view |
| `recent_review_queue` | **15** | **Not deduplicated** — 5 documents across 3 probe runs |
| `weekly_federal_register_summary` | **1** | Week 2026-12-07: 5 distinct documents, 0 final-rule hits, 12 proposed-rule hits, 3 notice hits, 0 tracked-RIN hits, 0 KB-referenced hits, 15 open-comment hits, 15 needs-review hits |

Columns, 26 on `federal_register_probe_runs` and `latest_document_status`
(`recent_review_queue` is a 16-column projection):

```
checked_at, document_number, run_id, publication_date, doc_type, citation, title,
action_text, effective_on, comments_close_on, significant, rins[], docket_ids[],
cfr_parts[], cfr_sections[], tracked_rins[], is_tracked_document, is_kb_referenced,
kb_reference_count, open_comment_period, upcoming_effective_date, needs_review,
review_reasons[], html_url, pdf_url, metadata_sha256
```

All five tracked documents:

| `document_number` | Published | Type | Citation | Docket | `effective_on` | `comments_close_on` | `cfr_parts` | `cfr_sections` | `tracked_rins` | KB ref | Needs review | `metadata_sha256` |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-23886 | 2026-11-24 | PRORULE | 91 FR 75814 | VA-2026-VHA-0496 | *(null)* | 2027-01-25 | 77 | *(empty)* | *(empty)* | false | true | `9ad5da5318114ae3…` |
| 2026-23571 | 2026-11-19 | PRORULE | 91 FR 74530 | VA-2026-VBA-0463 | *(null)* | 2027-01-19 | 21 | *(empty)* | *(empty)* | false | true | `22ab0866d4bfb68b…` |
| 2026-23364 | 2026-11-17 | PRORULE | 91 FR 73726 | VA-2026-VBA-0430 | *(null)* | 2026-12-17 | 8 | *(empty)* | *(empty)* | false | true | `9664eaacacf72b5c…` |
| 2026-23220 | 2026-11-16 | PRORULE | 91 FR 73493 | VA-2026-VBA-0397 | *(null)* | 2026-12-16 | 85 | *(empty)* | *(empty)* | false | true | `27d04012228a93bd…` |
| 2026-21800 | 2026-10-26 | NOTICE | 91 FR 67393 | OMB 2900-0515 | *(null)* | 2026-12-28 | *(empty)* | *(empty)* | *(empty)* | false | true | `282318a7619eccde…` |

Document titles: *Streamlining the Application Process for Grants for Adaptive
Sports* (VHA-0496); *Veteran Readiness and Employment Program: Update to Reduced
…* (VBA-0463); *Discontinuing Premium Collection From Policyholders on Certain
…* (VBA-0430); *Dole State and Tribal Outreach Grant Program* (VBA-0397);
*Agency Information Collection Activity: Maintenance of Records…* (OMB 2900-0515).

Observations that matter for Step 4a:

- `review_reasons` is `open-comment-period` for all five; `significant` is false
  for all; `upcoming_effective_date` is 0.
- **`effective_on` is NULL for every row.** All five are proposed rules or
  notices, so there is no effective date to track yet.
- **`cfr_sections` is empty for all five**, and no `cfr_parts` value is 38. The
  probe currently tracks VA-issued documents across whatever CFR parts they
  touch, not 38 CFR Parts 3 and 4 specifically.
- `tracked_rins` is empty for all five, so none is matched against the committed
  `data/regulatory-actions/` registry.
- **The probe data and the committed registry are disjoint.** None of these five
  documents (2026-10-26 to 2026-11-24) appears in the registry, which holds
  2024-04895, 2026-01188, 2024-21852, 2026-01875, 2026-03068 and 2026-03940.
  `is_kb_referenced` is false for all five.

## 2. Repository regulatory pipelines and logic

### 2.1 `Regulatory Intelligence` workflow

`.github/workflows/regulatory-intelligence.yml`, 149 lines. Triggers on
`push: [main]`, `pull_request` and `workflow_dispatch`. `permissions:
contents: read`. Concurrency group with `cancel-in-progress: true`.

**This workflow is pure Git-side validation. It never connects to Tiger DEV.**
The DEV schemas in section 1 are populated by two separate scheduled workflows
(section 2.3).

Five parallel jobs, each repeating pinned `actions/checkout@fbc6f399…# v5` plus
`actions/setup-node@a0853c24…# v5` (Node 22, npm cache) plus `npm ci`:

| Job | Command | Script | Lines |
|---|---|---|---|
| `validate-knowledge-base` | `npm run kb:validate` | `scripts/validate-knowledge-base.js` | — |
| `audit-evidence-architecture` | `npm run evidence:architecture` | `scripts/audit-evidence-architecture.js` | 161 |
| `validate-regulatory-registry` | `npm run regulatory:validate` | `scripts/validate-regulatory-actions.js` | 48 |
| `audit-regulatory-intelligence` | `npm run regulatory:audit` | `scripts/audit-regulatory-intelligence.js` | 97 |
| `regulatory-contract-tests` | `npx vitest run` over `tests/evidence-architecture.test.ts`, `tests/regulatory-intelligence.test.ts`, `tests/regulatory-preflight.test.ts` | — | — |

Plus `verify-regulatory-intelligence`, the branch-protection required check: a
`jq` aggregator that fails closed unless all five report `success`. The job name
is deliberately historical so branch protection keeps resolving without an admin
change. The contract-test job sets `pipefail`, tees to
`regulatory-test-artifacts/vitest-output.log`, and on failure uploads an artifact
(7-day retention) with node, npm, SHA, run and attempt metadata.

### 2.2 Core logic — `scripts/lib/regulatory-intelligence.js` (175 lines)

Shared by both `regulatory:validate` and `regulatory:audit`. It models the
**lifecycle and legal authority** of a rulemaking, not rating criteria.

- `RIN_PATTERN = /^\d{4}-[A-Z0-9]{4}$/`
- `AGENDA_STAGES = {prerule, proposed-rule, final-rule, long-term, completed}`
- `LIFECYCLE_TERMINALS = {withdrawn, stayed, delayed, superseded, rescinded, vacated}`
- `FINAL_TYPES = {rule, interim-final-rule}`, `NONFINAL_TYPES = {proposed-rule, notice}`
- `regulatoryDateRange()` — day, year and month precision; **refuses to collapse
  an imprecise date into an invented exact day** (`DATE_PRECISION_COLLAPSED`)
- `deriveCommentStatus(asOf)` → `not-applicable | not-open-yet | open | closed | unknown`
- `deriveLifecycleState(asOf)` → `manualLifecycleOverride` → terminal
  `legalStatus` → `corrected` → `codified` → `effective` → `final-published` →
  `oira-review-final` → `comments-open` / `comments-closed` /
  `proposed-published` → `oira-review-proposed` → agenda stages
- `authorityStatusAsOf()` → `nonbinding`, a terminal state, `context-only`,
  `not-yet-effective`, `operative-applicability-review` or `operative`

`auditAuthenticity()` is a **fail-closed publisher authority hierarchy**:

| Publisher | Required `legalEditionStatus` |
|---|---|
| `govinfo` | `official-legal-edition` — **the only publisher permitted to claim it** |
| `federalregister-gov` | `informational-unofficial` |
| `ecfr` | `authoritative-unofficial` — "authoritative and current but is not the official legal edition of the CFR" |
| `reginfo-oira` | `planning-review-metadata` |
| `regulations-gov` | `public-comment-docket` |

GovInfo verification URLs must resolve to a `govinfo.gov` host, and
`officialEditionVerified` requires source, URL and verification date together.

`auditAction()` covers RIN validity, title, agency, self-related RIN, agenda
stage and date precision, OIRA review and meeting **authority-escalation guards**,
Federal Register identity, date and RIN match, `FR_NONFINAL_MARKED_BINDING`,
`FR_EFFECTIVE_DATE_REQUIRED`, **`BINDING_FR_NOT_OFFICIAL_VERIFIED`**, comment-date
ordering, stale-comment-status warnings, and impact-versus-lifecycle consistency.

`scripts/validate-regulatory-actions.js` (48 lines) adds filename-to-RIN
agreement, duplicate RIN detection, **duplicate Federal Register document numbers
across the whole registry**, related-RIN presence warnings, and
`correctsDocumentNumbers` / `supersedesDocumentNumbers` cross-references. Exit 1
on any error.

`scripts/audit-regulatory-intelligence.js` (97 lines) adds a lifecycle-state
histogram, `IMPACT_UNKNOWN_CONDITION` (every `impact.affectedConditionIds` entry
must exist in the catalog), `KB_REGULATORY_RIN_MISSING` (every KB
`regulatoryActionRefs[].rin` must exist in the registry), a `--markdown` mode,
and exit 1 on errors.

### 2.3 The two Tiger DEV collectors

Separate scheduled workflows; these are what populate section 1.

| Workflow | Cron | Pipeline |
|---|---|---|
| `ecfr-title38-dev.yml` — "eCFR Title 38 Parts 3 and 4 DEV" | `17 6 * * 2,5` (Tue and Fri, 06:17Z) | contract tests via `npm run ecfr-title38:test:dev`, then under `environment: tiger-dev-research`: `node scripts/lib/ecfr-title38-collect.mjs --out $ECFR_TITLE38_MANIFEST` → `node scripts/tiger-ecfr-title38-dev.mjs apply --dev-write` → `verify` → artifact upload → zero-PHI human-review issue maintainer |
| `federal-register-dev.yml` — "Federal Register VA Title 38 DEV" | `13 7 * * 3` (Wed, 07:13Z) | contract tests plus `tests/federal-register-kb-crossref.test.ts`, then collect → `apply --dev-write` → `verify` → `node scripts/lib/federal-register-kb-crossref.mjs` (read-only registry and KB cross-reference) → artifact → issue maintainer |

Both install with `npm ci --ignore-scripts --no-audit --no-fund`, both use
`secrets.TIGER_AUTOMATION_NEW_DEV_URL`, and both apply append-only then verify
parity inside the same job.

Script inventory, 2,784 lines total:

| Script | Lines |
|---|---|
| `scripts/lib/ecfr-title38-collect.mjs` | 376 |
| `scripts/tiger-ecfr-title38-dev.mjs` | 434 |
| `scripts/lib/federal-register-collect.mjs` | 472 |
| `scripts/tiger-federal-register-dev.mjs` | 523 |
| `scripts/lib/federal-register-kb-crossref.mjs` | 498 |
| `scripts/lib/regulatory-intelligence.js` | 175 |
| `scripts/validate-regulatory-actions.js` | 48 |
| `scripts/audit-regulatory-intelligence.js` | 97 |
| `scripts/audit-evidence-architecture.js` | 161 |

Application side, `src/lib/regulatory/`: `schema.ts` (16.4 KB), `adapters.ts`
(11.1 KB), `lifecycle.ts` (7.7 KB), `authenticity.ts` (4.7 KB), `load.ts`
(3.4 KB), `lineage.ts` (3.3 KB), `impact.ts` (2.5 KB), `audit.ts` (2.4 KB),
`index.ts`, and `preflight/` with 15 modules: `cache`, `client-relevance`,
`diff`, `federal-register`, `freshness`, `http`, `index`, `merge`, `oira`,
`regulations-gov`, `relevance`, `review`, `run-preflight`, `types`, `xml`.

### 2.4 The four `regulatoryActions` files

`data/regulatory-actions/` holds four JSON files plus a README — the
`regulatoryActions: 4` domain in the embedded bundle. All four share
`agency.department = "Department of Veterans Affairs"`,
`sourceCheckedOn = "2026-09-01"`, `oiraMeetingAvailability = "unknown"` and
`relatedRins = []`.

The `impact` object has ten keys on all four: `currentLawChanged`,
`pendingChange`, `affectedConditionIds`, `affectedClaimTheories`,
`affectedDiagnosticCodes`, `affectedPresumptions`, `affectedEffectiveDateRules`,
`affectedCfrReferences`, `summary`, `reviewedOn`.

| RIN | Title | Agenda stage | CFR references | Legal authorities | Lifecycle | Federal Register documents | Impact highlights |
|---|---|---|---|---|---|---|---|
| `2900-AR32` | Clarification of VA's Processing of Survivors Benefits Claims | completed | 38 CFR **3.152**, **3.702** | 38 U.S.C. 5101, 1317 | `currentLawChanged: true` | 2024-04895 proposed-rule (`nonbinding-proposal`); 2026-01188 rule (`effective` 2026-02-23) | all impact arrays empty |
| `2900-AR75` | Updating VA Adjudication Regulations for Disability or Death Benefit Claims Based on Toxic Exposures | final-rule | **3.159, 3.317, 3.320** | 38 U.S.C. 1117, 1119, 1120, 501 | `pendingChange: true`; OIRA review **pending**, received 2026-04-03, stage `final-rule` | 2024-21852 proposed-rule | `affectedClaimTheories: [presumptive, direct]` |
| `2900-AS40` | Providing a Minimum Evaluation for Bradycardia | proposed-rule | **38 CFR 4.104** | 38 U.S.C. 501, 1155 | `pendingChange: true` | 2026-01875 proposed-rule, 2026-01-30 | **`affectedConditionIds: ["implantable-cardiac-pacemaker"]`, `affectedClaimTheories: ["increased-rating"]`, `affectedDiagnosticCodes: ["7009", "7018"]`** |
| `2900-AS49` | Evaluative Rating: Impact of Medication | completed | **38 CFR 4.10** | 38 U.S.C. 1155 | **`manualLifecycleOverride` → `rescinded`** | 2026-03068 interim-final-rule (`rescinded`, effective 2026-02-17); 2026-03940 rule (`effective` 2026-02-27) | all impact arrays empty |

`2900-AS49` carries the most instructive record in the registry:

> VA rescinded the interim final rule ten days after it took effect, restoring the
> prior text of 38 CFR 4.10. The rescission document 2026-03940 (91 FR 9712)
> itself remains operative law, so a documents-only lifecycle derivation would
> show "effective"; the RIN's rulemaking outcome is recorded as rescinded so the
> application does not treat the brief 2026-02-17 through 2026-02-27
> medication-interpretation rule as current authority.

with `sourceUrl` pointing at the federalregister.gov rescission document and
`reviewedOn: "2026-09-01"`. This is precisely the human-override escape hatch
`deriveLifecycleState()` honours before any document-derived reasoning.

Two facts matter for Step 4a:

- **Only `2900-AS40` populates `affectedDiagnosticCodes`**, with two codes
  (`7009`, `7018`). The other three are empty arrays.
- **Only two of the four touch 38 CFR Part 4** (§ 4.104 and § 4.10). The other
  two are Part 3 adjudication rules. The registry is currently weighted toward
  procedure, not rating.

### 2.5 38 CFR Part 4 rating logic — essentially none exists

| Rule | Implementation status | Every occurrence in the repository |
|---|---|---|
| **§ 4.14** pyramiding / nonpyramiding | **Prose only, zero logic** | `src/lib/secondary-workflow/combination-insights.ts:62` — a `riskNote` string; `scripts/convert-crg-packets.ts:142` — the `RATING_GAP` placeholder; `:225` — a rationale template. Plus one mention inside a long comment in `scripts/audit-master-registry.js` |
| **§ 4.20** analogous ratings | **Zero** | `"analogous rating"` matches 0 files; `"4.20"` matches 0 files. The phrase survives only inside the `RATING_GAP` string |
| **§ 4.25** combined ratings table | **Zero** | `"4.25"` matches 0 files |
| **§ 4.26** bilateral factor | **Zero** | `"bilateral factor"` matches 0 files; `"4.26"` matches 0 files |
| **§ 4.96** single evaluation | **Zero** | `"single evaluation"` matches 0 files; `"4.96"` matches 0 files |
| 4-digit VA diagnostic codes | **None in the catalog** | Only in the regulatory `impact` schema as unvalidated strings, and in the eCFR collector |

The exact § 4.14 prose at `src/lib/secondary-workflow/combination-insights.ts:62`:

```
riskNote: "Multiple musculoskeletal or same-system conditions filed together may
receive additional scrutiny for pyramiding or overlapping symptoms."
```

and the `RATING_GAP` placeholder at `scripts/convert-crg-packets.ts:142`:

```
"Qualified-human review must establish claim-period Part 4 criteria,
diagnostic-code applicability, analogous-rating scope where needed, and
§ 4.14 nonpyramiding."
```

That second string is the closest thing in the repository to a Step 4a
specification: it already names claim-period Part 4 criteria, diagnostic-code
applicability, analogous-rating scope and § 4.14 nonpyramiding as things a
qualified human must establish. It is a **deferred-work marker**, not logic.

Total `38 CFR` mentions across all of `src/` and `scripts/`: **44**, spanning
**7 distinct sections** — `4.71a` (15), `4.118` (14), `3.310` (7), `3.309` (4),
`3.320` (2), `4.130` (1), `3.307` (1). Every 4-digit literal in `src/lib/` is a
timeout or buffer size (1000, 1024, 3600, 6789, 8601), not a diagnostic code.

#### The only code paths where a diagnostic code participates in logic

| Location | What it does |
|---|---|
| `src/lib/regulatory/schema.ts:291` | `affectedDiagnosticCodes: z.array(z.string().trim().min(1).max(40)).max(200).default([])` — **free-form strings; no 4-digit format check and no VA range check** |
| `src/lib/regulatory/impact.ts:23-32` | `relevance({conditionId?, claimTheory?, diagnosticCode?, cfrText?})` matches a supplied code against `impact.affectedDiagnosticCodes` |
| `src/lib/regulatory/preflight/relevance.ts:30,43,47,53` | Relevance scoring counts `affectedDiagnosticCodes.length` and intersects it with `scope.diagnosticCodes` |
| `src/lib/regulatory/preflight/diff.ts:14,22` | Carries the array through preflight diffs |
| `src/lib/regulatory/preflight/types.ts:42,167` | Type declarations for the action side and the requested scope side |
| `scripts/lib/federal-register-kb-crossref.mjs:238` | Tokenizes the codes for the cross-reference report |
| `scripts/tiger-ecfr-title38-dev.mjs:194,226,325,354` | Asserts the array shape and round-trips `diagnostic_codes` to and from DEV |
| `scripts/lib/ecfr-title38-collect.mjs:169,205` | The extractor itself, Part 4 only |
| `scripts/convert-crg-packets.ts:31,33` | Historical `primaryDiagnosticCode` / `secondaryDiagnosticCode` in the CRG packet schema |

Note the asymmetry: the **eCFR extractor is correctly constrained** to
`[5-9]\d{3}`, while the **authored registry field is not constrained at all**.
A typo in `affectedDiagnosticCodes` would pass `regulatory:validate` silently.

#### The nearest thing to § 4.14 logic

`src/lib/secondary-workflow/combination-insights.ts` pairs authored secondaries
and classifies each pair as `synergistic` (they share a service-connected
primary), `conflicting` (same body system, which attaches the pyramiding risk
note), or `independent` (different systems, no shared primary), capped at ten
pairwise insights.

That is a **body-system heuristic, not a CFR-grounded pyramiding test**. It never
reads a rating schedule, never reads a diagnostic code, and never reads the text
of § 4.14. Two conditions in different body systems that share a diagnostic code
would be reported as `independent`; two in the same body system with distinct
codes and distinct anatomical sites would be flagged as potentially pyramiding.
Neither outcome is derived from the regulation.

## 3. Catalog `ratingSchedule` audit — all 819 conditions at clean `08bb2dcc`

| Metric | Value |
|---|---|
| Conditions audited | **819** |
| **Empty `ratingSchedule: []`** | **48** |
| Exactly one entry | 762 |
| Exactly two entries | 9 |
| **Total `ratingSchedule` reference entries** | **780** |
| **Entries carrying an explicit 4-digit VA diagnostic code** | **0** |
| **Entries that are section-only (`38 CFR 4.nn[x]`)** | **780 (100%)** |
| Entries citing anything other than 38 CFR | **0** |
| **`verified: true`** | **0** |
| **`verified: false`** | **780 (100%)** |
| Distinct citation strings | **22** |
| Distinct note strings | 142 |

Citation pattern signatures, with digits reduced to `#`:

```
# CFR #.#      513
# CFR #.#a     194
# CFR #.#b      72
# CFR #.#c       1
```

### All 22 distinct citations

| Citation | Count | Dominant body systems |
|---|---|---|
| `38 CFR 4.71a` | 123 | Musculoskeletal (121), Neurological (2) |
| `38 CFR 4.97` | 76 | Respiratory (70), Infectious (4), Oncological (2) |
| `38 CFR 4.118` | 70 | Skin (68), Musculoskeletal (1), Oncological (1) |
| `38 CFR 4.124a` | 68 | Neurological (66), Musculoskeletal (1), Oncological (1) |
| `38 CFR 4.114` | 64 | Digestive (59), Oncological (5) |
| `38 CFR 4.104` | 62 | Cardiovascular (62) |
| `38 CFR 4.119` | 48 | Endocrine (47), Oncological (1) |
| `38 CFR 4.115b` | 48 | Genitourinary and Gynecological (44), Oncological (4) |
| `38 CFR 4.130` | 48 | Mental Disorders (47), Skin (1) |
| `38 CFR 4.150` | 41 | Dental and Oral (41) |
| `38 CFR 4.79` | 39 | Auditory and Special Senses (39) |
| `38 CFR 4.117` | 27 | Hemic, Lymphatic and Immune (22), Oncological (4), Cardiovascular (1) |
| `38 CFR 4.88b` | 24 | Infectious (20), Hemic (4) |
| `38 CFR 4.87` | 18 | Auditory and Special Senses (18) |
| `38 CFR 4.116` | 13 | Genitourinary (11), Oncological (2) |
| `38 CFR 4.85` | 3 | Auditory |
| `38 CFR 4.87a` | 2 | Auditory |
| `38 CFR 4.124` | 2 | Neurological |
| `38 CFR 4.73` | 1 | Musculoskeletal |
| `38 CFR 4.75` | 1 | Auditory |
| `38 CFR 4.88a` | 1 | Hemic, Lymphatic and Immune |
| `38 CFR 4.88c` | 1 | Infectious |

Every citation resolves to a **body-system schedule**, never to a
diagnosis-specific criterion. That is the structural reason no diagnostic code
appears anywhere in the catalog.

### The dominant note states the absence explicitly

**492 of 780 entries (63%)** carry this exact note:

> Applicable body-system rating framework for this catalog identity; no single
> diagnosis-specific diagnostic code is asserted here.

This is a **deliberate design decision recorded in the data**, not an oversight.
It matches `ratingReferenceSchema` at `src/lib/catalog/schema.ts:3-13`, whose
`verified` field is documented as set true *"only after a qualified human has
confirmed the citation"*, and it matches the admission CLI rule that rating
references remain `verified: false`. **No rating citation anywhere in the catalog
is human-verified.**

Representative record, `data/conditions/auditory-and-special-senses.json`,
condition `acoustic-neuroma`:

```json
{
  "citation": "38 CFR 4.87",
  "note": "Applicable body-system rating framework for this catalog identity; no single diagnosis-specific diagnostic code is asserted here.",
  "verified": false
}
```

The remaining 288 entries use schedule-descriptive notes such as *"Schedule of
ratings, musculoskeletal system."* (22), *"Schedule of ratings, digestive
system."* (19), *"Schedule of ratings, mental disorders."* (17), *"Schedule of
ratings, respiratory system."* (16), *"Schedule of ratings, infectious diseases,
immune disorders and nutritional deficiencies."* (13).

### The nine conditions with two citations

| Condition | Citations |
|---|---|
| `noise-induced-hearing-loss` | 4.85, 4.87 |
| `al-amyloidosis` | 4.117, 4.88b |
| `chronic-fatigue-syndrome` | 4.88a, 4.88b |
| `tuberculosis` | 4.88c, 4.97 |
| `carpal-tunnel-syndrome` | 4.124a, 4.71a |
| `trigeminal-neuralgia` | 4.124a, 4.124 |
| `cauda-equina-syndrome` | 4.124a, 4.71a |
| `complex-regional-pain-syndrome` | 4.124a, 4.124 |
| `skull-fracture-non-basilar-and-basal` | 4.71a, 4.124a |

These nine are the only conditions in the catalog whose rating basis spans two
schedules — the natural first candidates for a many-to-many crosswalk, which
Step 4 requires the schema to handle.

### The 48 conditions with no rating citation at all

By body system:

| Body system | Count |
|---|---|
| Neurological | **25** |
| Oncological Conditions | **11** |
| Musculoskeletal System | 4 |
| Endocrine | 3 |
| Cardiovascular System | 2 |
| Infectious and Tropical Diseases | 2 |
| Skin Conditions | 1 |
| **Total** | **48** |

By relationship cohort: **21 `no_suggestion`, 19 `published`, 8 `draft`.**

**Nineteen are already published** with no rating citation whatsoever:
`acne-scarring`, `addisons-disease`, `adrenal-histoplasmosis`, `als`,
`amebic-liver-abscess`, `cerebral-contusion-diffuse-axonal-injury`,
`cerebral-palsy`, `diabetes-mellitus-type-2`, `endometrial-cancer`, `epilepsy`,
`hypogonadism`, `lumbar-spinal-stenosis`, `migraine-headaches`, `mild-tbi`,
`penetrating-head-trauma`, `pulmonary-embolism`, `reactive-arthritis`,
`rem-sleep-disorder`, `subdural-hematoma`.

Several of these are among the highest-volume identities in the catalog.

Full list of all 48:

```
acne-scarring                            addisons-disease
adrenal-histoplasmosis                   als
amebic-liver-abscess                     biliary-tract-cancer
broncho-alveolar-carcinoma               cerebral-contusion-diffuse-axonal-injury
cerebral-palsy                           contralateral-knee-condition
diabetes-mellitus-type-2                 drug-induced-parkinsonism
endometrial-cancer                       epidural-hematoma
epilepsy                                 gastrointestinal-cancers
guillain-barre-syndrome                  head-and-neck-cancers
hypogonadism                             intracranial-injury-without-skull-fracture
lumbar-spinal-stenosis                   lymphedema
micro-tbi                                migraine-headaches
mild-tbi                                 neuroleptic-malignant-syndrome
penetrating-head-trauma                  peripheral-neuropathy
pleura-cancer                            post-concussion-syndrome
post-traumatic-headache                  pulmonary-embolism
radiculopathy                            radiculopathy-femoral
radiculopathy-sciatic                    radiculopathy-upper-extremity
reactive-arthritis                       rem-sleep-disorder
reproductive-cancers                     salivary-gland-cancer
sarcopenia                               serotonin-syndrome
small-intestine-cancer                   soft-tissue-sarcomas
subdural-hematoma                        tardive-dyskinesia
traumatic-subarachnoid-hemorrhage        urinary-tract-cancer
```

Two clusters stand out as probable authoring gaps rather than genuine "no rating
schedule exists" cases:

- **All four `radiculopathy*` variants** (`radiculopathy`, `-femoral`,
  `-sciatic`, `-upper-extremity`) are empty, yet § 4.124a is already cited by 68
  other neurological conditions.
- **All eleven oncological conditions** are empty, although the Part 4
  oncological schedules are harvested in DEV and § 4.114, § 4.117, § 4.118,
  § 4.119, § 4.97 and § 4.116 all already carry oncological conditions elsewhere
  in the catalog.

Distinguishing "no schedule applies" from "nobody has authored it yet" is a
qualified-human decision and is recorded here as an open question, not resolved.

### Cross-check: `ratingSchedule` against the eCFR inventory

All **22** sections the catalog cites exist in
`scf_ecfr_title38_dev.latest_section_status`, and all 22 are Part 4. **18 of the
22 already carry extracted diagnostic codes**; the four that do not are § 4.124,
§ 4.85, § 4.88a and § 4.88c.

| Catalog-cited section | Codes in DEV | `is_kb_referenced` |
|---|---|---|
| § 4.71a | 25 | true |
| § 4.114 | 27 | false |
| § 4.118 | 13 | true |
| § 4.97 | 13 | false |
| § 4.104 | 10 | false |
| § 4.117 | 7 | true |
| § 4.119 | 7 | false |
| § 4.88b | 7 | false |
| § 4.124a | 6 | false |
| § 4.73 | 6 | false |
| § 4.79 | 6 | false |
| § 4.116 | 4 | false |
| § 4.87 | 4 | false |
| § 4.130 | 3 | true |
| § 4.75 | 2 | false |
| § 4.87a | 2 | false |
| § 4.115b | 1 | false |
| § 4.150 | 1 | true |
| § 4.124 | 0 | false |
| § 4.85 | 0 | false |
| § 4.88a | 0 | false |
| § 4.88c | 0 | false |

The catalog cites **no Part 3 section at all** in `ratingSchedule`, even though
KB prose leans heavily on § 3.310 (311 occurrences) and **two of the four
registry actions** (`2900-AR32`, `2900-AR75`) are Part 3 rules covering five
sections. Rating authority and service-connection authority are therefore already
separated in the data model, and Step 4 should preserve that separation rather
than merge the two.

Across all of Part 4, DEV holds **99 sections of which 23 carry diagnostic
codes**. The 18-way overlap between "sections the catalog cites" and "sections
DEV has extracted codes from" is the practical working set for a first crosswalk
batch — it needs no new collection, no new schema and no clinical judgement to
assemble, only a decision about where the codes should live.

## 4. Gap analysis for Step 4

Step 4 requires the crosswalk to *"Record coding system, code, release, source,
mapping precision and reviewer decision. Handle many-to-many and unresolved
matches. Keep clinical codes, VA rating references, FHIR resource IDs and
relationship evidence distinct."* Mapped against what already exists:

| Step 4 requirement | Current state | Gap |
|---|---|---|
| Coding system | MONDO only, in DEV (`scf_medical_ontology_dev`), never in Git | **No VA diagnostic code system anywhere in Git** |
| Code | 142 distinct VA codes in DEV; 2 in the regulatory registry | **Zero in the catalog.** `ratingReferenceSchema` has no code field |
| Release | MONDO `v2026-10-06` pinned in `scf_medical_ontology_dev.releases` | **No eCFR release pin.** `title_up_to_date_as_of` (2026-12-11) exists per-row in DEV but is not surfaced as a citable release identity in Git |
| Source | eCFR is harvested with `content_sha256` + `metadata_sha256` + `amendment_date` per section | Solid. The authenticity hierarchy already forbids treating eCFR as the official legal edition |
| Mapping precision | MONDO side has `audit_status` (444 / 51 / 324) | **Nothing equivalent for rating criteria.** No notion of exact versus analogous versus body-system-level match |
| Reviewer decision | `review_state`, `clinical_approval` columns in DEV | **No qualified reviewer is enrolled** (issue 683 open), and `verified: false` on 780 of 780 rating citations |
| Many-to-many | MONDO side has `candidate_count` and `candidate_ids jsonb` | The **nine two-citation conditions** are the only many-to-many rating cases today; no schema holds them as such |
| Unresolved matches | MONDO side has `NO_EXACT_ONTOLOGY_MATCH` (324) | **No rating-side equivalent.** The 48 empty-`ratingSchedule` conditions are the closest analogue but carry no recorded disposition |
| Clinical codes distinct from VA rating references | Already distinct: MONDO lives in the ontology schema, rating citations in `ratingSchedule`, service-connection citations in KB `sourceReferences` | Preserve. A VA diagnostic code is a **fourth** thing and must not collapse into any of the three |
| FHIR resource IDs | **Nothing exists** | Step 4 requires them kept distinct from all of the above |

### Where a diagnostic code could live

Three candidate homes, each with a different cost. This document records them; it
does not choose.

1. **Extend `ratingReferenceSchema`** (`src/lib/catalog/schema.ts:3-13`) with an
   optional code field. Cheapest and most local, but the schema is `.strict()`,
   so it is a data-contract change, and it conflates a rating *citation* with a
   rating *code*.
2. **A new condition-level crosswalk structure**, parallel to `ratingSchedule`,
   holding `{codingSystem, code, codeRelease, sourceSection, mappingPrecision,
   reviewerDecision, ...}`. Matches Step 4's "keep distinct" requirement and the
   precedent set by `quarantinePointerSchema` (an optional, additive,
   strictly-validated block). Larger diff.
3. **Keep codes in Tiger DEV only** and read them at runtime. Requires no Git
   schema change, but DEV is explicitly a validation lab, not an application data
   source, and the codes would then be unavailable to the Cloudflare Worker
   bundle that `scripts/build-embedded-data.mjs` produces.

Any Git-side option changes `catalogDigest`, which produces a new
`scf_clinical_review_dev.runs.run_id` and a new Tiger catalog `snapshot`, and
therefore needs the re-baseline recorded as blocker **B9** in the Step 1 baseline
manifest (`docs/phase1-step1-baseline-manifest.json`, on branch
`chore/phase1-step1-baseline-verified-08bb2dc` and pull request 747 — not present
at `08bb2dcc`). Step 4 cannot be scoped without also scoping that.

### Sequencing observation

The regulatory corpus is further along than the rating corpus. eCFR Parts 3 and 4
are harvested twice weekly, hashed, amendment-dated and cross-referenced against
the KB, with a fail-closed publisher-authority model and a working human-override
path. What is missing is not data collection but the **rating-criteria layer on
top of it**: diagnostic codes, the five Part 4 general provisions, and any notion
of mapping precision for rating criteria. Step 4a should therefore treat
collection as solved and scope only the modelling gap.

## 5. What must not be assumed

Recorded explicitly so a later reader does not over-read this inventory.

1. **`kb_reference_count` is not a condition count.** § 3.310's 312 means 311-312
   occurrences of the literal string `38 CFR 3.310` across the whole serialized
   KB, prose included, spanning 214 distinct files out of 824 recursively-walked
   files. Only 5 are structured citations.
2. **`diagnostic_codes` is lexical extraction, not adjudication.** The collector
   parses the words "diagnostic codes" or "DC" out of eCFR XML. It carries no
   clinical or legal authority, and the ontology release's `clinical_status` is
   `UNREVIEWED_ONTOLOGY_MAPPING`.
3. **No rating citation is human-verified.** `verified: false` on all 780. Step 4a
   must not treat any `ratingSchedule` entry as confirmed, and must not flip a
   `verified` flag.
4. **eCFR is authoritative but is not the official legal edition.** The
   authenticity audit enforces exactly this: only `govinfo` may claim
   `official-legal-edition`. Any binding claim must be verified against GovInfo.
5. **The empty `ratingSchedule` on 48 conditions is not evidence that no schedule
   exists.** For at least the four radiculopathy variants and the eleven
   oncological conditions it looks like an authoring gap. Deciding which is a
   qualified-human call, not something this inventory resolves.
6. **The five Part 4 general provisions are harvested, not interpreted.** Holding
   § 4.14's text and hash in DEV confers no capability to apply it. Nothing in the
   repository reasons about pyramiding, analogous ratings, the combined ratings
   table, the bilateral factor or single evaluation.
7. **The Federal Register probe and the committed registry are disjoint.** Neither
   is a superset of the other. A "current regulatory state" view must reconcile
   both, and `recent_review_queue` must be deduplicated by `document_number`
   before it is read as a queue.
8. **`affectedDiagnosticCodes` is unvalidated free text.** Unlike the eCFR
   extractor, the registry schema imposes no 4-digit or 5000-9999 constraint, so a
   malformed code there passes `npm run regulatory:validate` silently.
9. **This inventory authorises nothing.** No schema was changed, no code was
   added, no clinical or legal conclusion was drawn, and `clinicalApproval`
   remains `NOT_GRANTED`.

## 6. Reproducibility

Every figure above can be re-derived read-only. Database access was `SELECT`-only
through `getLabConnection()` and `executeLabSql()` in
`scripts/lib/tiger-lab-client.mjs`, against service `lntiisvfhb`. No `--dev-write`
flag was passed to any script and no seed command was run.

```sql
-- schema inventory
SELECT table_schema||'.'||table_name FROM information_schema.tables
  WHERE table_schema IN ('scf_ecfr_title38_dev','scf_federal_register_dev') ORDER BY 1;
SELECT table_schema||'.'||table_name||' : '||
       string_agg(column_name||' '||data_type, ', ' ORDER BY ordinal_position)
  FROM information_schema.columns
  WHERE table_schema IN ('scf_ecfr_title38_dev','scf_federal_register_dev')
  GROUP BY table_schema, table_name ORDER BY 1;

-- version, effective-date and checksum distributions
SELECT coalesce(version_count::text,'NULL'), count(*)
  FROM scf_ecfr_title38_dev.latest_section_status GROUP BY version_count ORDER BY 1;
SELECT coalesce(correction_count::text,'NULL'), count(*)
  FROM scf_ecfr_title38_dev.latest_section_status GROUP BY correction_count ORDER BY 1;
SELECT count(*), count(content_sha256), count(DISTINCT content_sha256),
       count(metadata_sha256), count(DISTINCT metadata_sha256)
  FROM scf_ecfr_title38_dev.latest_section_status;
SELECT min(title_up_to_date_as_of), max(title_up_to_date_as_of),
       min(title_latest_amended_on), max(title_latest_amended_on),
       min(issue_date), max(issue_date), min(amendment_date), max(amendment_date)
  FROM scf_ecfr_title38_dev.latest_section_status;

-- diagnostic codes
SELECT count(*),
       count(*) FILTER (WHERE cardinality(coalesce(diagnostic_codes,ARRAY[]::text[]))>0),
       coalesce(sum(cardinality(diagnostic_codes)),0)
  FROM scf_ecfr_title38_dev.latest_section_status;
SELECT count(DISTINCT dc), min(dc), max(dc)
  FROM scf_ecfr_title38_dev.latest_section_status, unnest(diagnostic_codes) AS dc;

-- the five rating-principle sections
SELECT section_id, heading, amendment_date, substantive,
       cardinality(coalesce(diagnostic_codes,ARRAY[]::text[])) AS codes,
       is_kb_referenced, kb_reference_count
  FROM scf_ecfr_title38_dev.latest_section_status
  WHERE section_id IN ('4.14','4.20','4.25','4.26','4.30','4.40','4.45','4.55',
                       '4.68','4.71a','4.96')
  ORDER BY section_id;
```

Repository-side figures came from `grep` over `src/` and `scripts/`, from
`cat -n .github/workflows/regulatory-intelligence.yml`, and from a read-only
Python pass over `data/conditions/*.json`, `data/knowledge-base/*.json`
(non-recursive), `data/knowledge-base/graph/*.json` and
`data/regulatory-actions/*.json` at `08bb2dcc`. The `kb_reference_count`
reproduction re-implements `inventoryReferences()` and `extractCfrReferences()`
from `scripts/lib/ecfr-title38-collect.mjs`.

Toolchain: Node v24.16.0, npm 11.13.0, `npm ci --ignore-scripts` (788 packages),
Python 3.9.6, Tiger CLI 0.30.0, psql 18.6 at `/opt/homebrew/opt/libpq/bin/psql`.

### Constraints honoured while producing this inventory

| Constraint | Result |
|---|---|
| Files created or edited **during the inspection** | 0 — every figure was gathered read-only; this document was written afterwards |
| Files written by this change | 2 — this document, and one deliberate registration in `tests/doc-example-schema.test.ts` (see below) |
| Tiger `--dev-write` or `seed` | 0 — `SELECT` only |
| `data/` (catalog, KB, graph) modified | 0 |
| Catalog or KB Zod schemas edited | 0 |
| The 8 `SOURCE_LEDGER` scripts touched | 0 |
| Workflows or existing manifests modified | 0 |
| Dirty working tree and the 70 Batch-14 paths | untouched — `wip/citation-verification-batch-14` remains `a50e79f0` |
| Other worktrees reset | none — Step 3 (`b01ba837`) and Step 1 (`f040050e`) left exactly as they were |
| `main` and `origin/main` | unchanged at `08bb2dcc` |
| Secrets, tokens, connection strings, PII or PHI in this document | none |

### The one test edit, and why it is not a weakened gate

`tests/doc-example-schema.test.ts` pins the list of documents that ship fenced
`json` example blocks, and its own comment states the intent: if a new doc starts
shipping them, the test fails *"until the suite decides — deliberately — whether
they carry a schema contract (add a deep-validation tier) or are wire sketches
(they are already covered by the structural tier)."*

This document ships exactly one such fenced block: a verbatim `ratingSchedule`
entry quoted from `data/conditions/auditory-and-special-senses.json`, in
section 3. The decision recorded in the test is that it is a **wire sketch**, so
it joins the structural tier only — the fence must still parse as strict JSON,
which it does — and it is deliberately **not** added to any deep-validation tier.
Pinning a read-only inventory's illustrative example to a Zod schema would couple
this audit to a contract Step 4 has not designed yet.

No assertion was relaxed, no expectation was loosened, and the pinned list grew
by exactly one entry with a written rationale. `npm run test:doc-lint` passes
153 of 153 with the change.

A second doc-lint failure appeared and was **not** caused by this document:
`readme-consistency` reported `public/pdf.worker.min.mjs` and `public/tesseract/`
missing, because this worktree was installed with `npm ci --ignore-scripts`,
which skips the `postinstall` step that copies them. Running
`node scripts/copy-pdf-worker.mjs` restored both gitignored artifacts and the
suite returned to green. The same artifact step also produced
`.data-bundle/embedded-data.generated.{json,ts}`, without which `npm run
typecheck` fails on `src/lib/data/embedded-bootstrap.ts`. Neither is a defect in
this branch.

### Cross-check against the Step 1 baseline

Building the artifacts in this worktree reproduced the Step 1 digests exactly, a
fourth independent confirmation:

| Artifact | Bytes | SHA-256 |
|---|---|---|
| `public/kb/client-corpus.json` | 2,424,866 | `9c8a87df0bf209a157407a2287d047f0e34e3e811508928e96c0c9f04d4ce372` |
| `.data-bundle/embedded-data.generated.json` | 9,092,356 | `c7d2045322131a1e1b57644afffe05cb2efa8d98575dee62c90c6d5271d8f708` |
| `.data-bundle/embedded-data.generated.ts` | 2,169,159 | `103468598ca35919f6e9bea3766aaefb3ea626d4e7e88bb242f4ced83a72e5db` |

Build output: `819 conditions, 250 published mappings, 5 graph nodes, 5 anchored
graph edges` and `33 catalog, 819 knowledgeBase, 5 graph, 2 presumptives,
4 regulatoryActions` — which is also the direct confirmation of the
`regulatoryActions: 4` domain referenced in section 2.4.

### Open questions for the owner

1. Which of the three candidate homes in section 4 should hold a VA diagnostic
   code, given that any Git-side choice triggers the B9 digest, run-id and
   snapshot re-baseline?
2. Should the 48 empty-`ratingSchedule` conditions be triaged as authoring gaps
   or as recorded "no schedule applies" dispositions? Nineteen are already
   published.
3. Should `affectedDiagnosticCodes` gain the same `[5-9]\d{3}` constraint the
   eCFR extractor already enforces?
4. Should the Federal Register probe start filtering to 38 CFR Parts 3 and 4, so
   `cfr_sections` and `tracked_rins` stop being empty and the probe can be joined
   to the committed registry?
5. Is the one-occurrence delta between the recorded `kb_reference_count` of 312
   for § 3.310 and the 311 recomputed at `08bb2dcc` worth reconciling, or should
   `inventoryReferences()` stop walking `data/knowledge-base/graph/` so the count
   is taken over 819 files like every other KB metric?

## Architecture Decisions Recorded (2026-12-15)

The following five decisions were approved by the owner and recorded here to
anchor the regulatory inventory against future scope creep and to document the
rationale for every regulatory data path.

### Q1: Dedicated, independently versioned regulatory registry & terminology crosswalk

**Decision:** The regulatory inventory and terminology crosswalk live in a dedicated,
independently versioned registry under `data/regulatory/` and `data/terminology/`:
- `data/regulatory/ecfr-part4-inventory/` — the 38 CFR Part 4 section inventory
- `data/regulatory/reconciliation/` — two-way reconciliation artifacts
- `data/regulatory/rules/` — rating-principle logic implementations
- `data/terminology/crosswalk/` — MONDO/VA diagnostic code crosswalk tables
- `src/lib/regulatory/` — TypeScript modules for regulatory reasoning

All entries are keyed on stable `scf_id` (the catalog identity). Before any
database rebaseline is required, the generator tests which digest inputs change
(catalog digest, knowledge-base digest, ontology snapshot, regulatory registry
digest, rules digest). A rebaseline is triggered only when an input digest that
feeds `scf_clinical_review_dev.runs` or the Tiger `snapshot` changes.

### Q2: Classification of the 48 empty rating schedules

**Decision:** All 48 identities with an empty `ratingSchedule` array are classified
as `REGULATORY_REVIEW_REQUIRED`, prioritized in three tiers:
- **P1 Published (19):** Published conditions that carry zero rating-schedule
  citations. These are the highest regulatory debt because they are in production
  use without any 38 CFR Part 4 citation.
- **P2 Draft (8):** Draft-authored conditions with zero rating-schedule citations.
- **P3 No authored suggestions (21):** Conditions in the `no_suggestion` cohort
  with zero rating-schedule citations.

The prioritization is recorded in the queue's `regulatory_hold_reason` and
`regulatory_hold_resolution` columns so Step 4A triage starts from a ranked list.

### Q3: Diagnostic-code validation strengthened beyond regex

**Decision:** The `[5-9]\d{3}` regex constraint (already enforced by the eCFR
extractor on `diagnostic_codes[]`) is necessary but not sufficient. Validation
adds five layers:
1. **Format:** Strict `[5-9]\d{3}` pattern.
2. **Official inventory membership:** Code must exist in the `scf_ecfr_title38_dev`
   `latest_section_status` Part 4 inventory (99 sections, 142 distinct codes).
3. **Effective date:** The `amendment_date` of the carrying section must be on or
   before the review date; a code from a future-dated amendment is rejected.
4. **Removed/superseded detection:** Codes from sections marked `removed: true`
   (the 14 rescinded Part 4 sections) are flagged; codes from sections where
   `recently_amended` is true within the last 12 months require re-verification.
5. **Separate analogous/hyphenated handling:** Codes used under § 4.20 (analogous
   rating) are recorded with `analogous: true` and do not count as primary
   diagnostic codes; hyphenated ranges (e.g., "5240-5243") are split into the
   constituent codes with `range: true`.

Provenance and reviewer decision are recorded: every validated code carries
`validated_by`, `validated_at`, `validation_method` (exact-match / analogous /
range) and `review_decision` (accepted / rejected / deferred).

### Q4: Dedicated Federal Register Parts 3 & 4 monitoring/reconciliation

**Decision:** A dedicated Federal Register probe monitors 38 CFR Parts 3 and 4
independently of the existing eCFR title-38 collector. The probe tracks five
event types separately, each with its own reconciliation artifact:
- **Proposed rules:** `FR_TYPE=PRORULE` — captured before publication, held for
  comment period tracking.
- **Final rules:** `FR_TYPE=FINAL` — the authoritative source for inventory
  updates; triggers a full Part 4 re-inventory.
- **Corrections:** `FR_TYPE=CORRECTION` — text-only fixes; updates `correction_count`
  and `latest_correction_date` without changing diagnostic codes.
- **Delays:** `FR_TYPE=DELAY` — effective-date postponements; updates the
  `effective_date` field on affected sections.
- **Withdrawals and rescissions:** `FR_TYPE=WITHDRAWAL` / `RESCISSION` — sections
  marked `removed: true`; diagnostic codes from these sections are flagged as
  `superseded: true` and excluded from new validation.

Cross-references between Parts 3 and 4 (e.g., § 3.310 referencing § 4.71a) are
preserved as explicit `cross_references[]` arrays in the inventory so a change
in one part can be traced to the other without re-parsing the full CFR.

### Q5: Reconciling the 312 vs 311 discrepancy

**Decision:** The discrepancy between the recorded `kb_reference_count` of 312
for § 3.310 and the 311 recomputed at `08bb2dcc` is resolved by reporting
**separate metrics** rather than forcing a single number:
- **Raw text occurrences:** Total string matches of the citation across all KB
  files (including `graph/`). This is the 312 figure.
- **Distinct condition identities:** Unique `scf_id` values carrying the citation
  (over 819 catalog files, non-recursive). This is the authoritative denominator
  for Step 4A.
- **Structured regulatory citations:** Citations where the catalog's
  `ratingSchedule[].citation` explicitly contains "38 CFR 3.310" or "38 CFR
  4.x". This subset is always ≤ distinct condition identities.
- **Graph references:** `regulatoryActionRefs` edges from CRG anchor nodes that
  cite the section. Currently 0 of 5 anchor nodes carry this.
- **Verified regulatory references:** The subset of structured citations with
  `verified: true`. Currently 0 of 780.

The authoritative denominator for Step 4A (the regulatory inventory Step 4
starts from) is **distinct condition identities over 819 catalog files**.
`inventoryReferences()` will be updated to walk only `data/knowledge-base/*.json`
(non-recursive) so the count aligns with every other KB metric. The raw-text
and graph-reference counts are retained as supplementary provenance.

### The 142 Tiger DEV diagnostic-code candidates vs verified regulatory mappings

The 142 distinct VA diagnostic codes extracted from 23 Part 4 sections in
`scf_ecfr_title38_dev.latest_section_status` are **candidates only**. They
represent raw eCFR harvest, not verified regulatory mappings. The authoritative
denominator for Step 4A (the regulatory inventory this document establishes)
remains **pending** — it will be the set of distinct condition identities over
819 catalog files that carry a validated diagnostic code after Step 4A
two-way reconciliation completes and a qualified regulatory reviewer signs off.
No figure in this document asserts that the 142 candidates equal the verified
mapping count.
