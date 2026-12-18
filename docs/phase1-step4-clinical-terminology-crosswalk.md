# Phase 1 Step 4 — decoupled clinical-terminology crosswalk (incl. FY 2027 ICD-10-CM pin)

Deterministic, fully offline crosswalk **review input** between the SCF catalog
identities and the three clinical terminologies the Step 4 plan names: MONDO,
ICD-10-CM and SNOMED CT US Edition. This step produces a review queue, not a
mapping, and grants nothing.

| Item | Value |
|---|---|
| Status | **TERMINOLOGY_REVIEW_REQUIRED** — candidate codes only; no approval and no runtime eligibility. |
| Branch | `feat/phase1-step4-icd10cm-source-pin` (off `main`, `28678a7d`) |
| Produced | 2026-12-18 |
| Plan reference | `SCF-Lighthouse-Master-Plan.md`, Phase 1 Step 4 / 4.2 |
| Generator | `node scripts/terminology/build-terminology-crosswalk.mjs` (zero third-party imports, zero network, zero clock reads) |
| Output | `data/terminology/crosswalk/` — four artifacts, byte-reproducible |
| Writes performed | **None.** No change to `data/conditions/`, `data/knowledge-base/`, `data/regulatory/`, `docs/master-condition-queue.*`, `package.json` or `package-lock.json`, and no change to the pinned ICD-10-CM fixtures. |
| Terminology approval | `NOT_GRANTED` for every record and every manifest |
| Clinical approval | `NOT_GRANTED` for every record and every manifest |
| Automated medical approvals | `0` |
| Runtime eligibility | `false` for every record |

## What is emitted

One record per catalog identity — 819 records — under
`data/terminology/crosswalk/crosswalk-registry.json`, sorted by `scf_id`:

- **Identity anchor:** `scf_id`, `preferred_name`, `body_system`, `catalog_file`,
  `isQuarantinedPointer` (3 true) and `quarantinePointerFor`.
- **MONDO block:** the lexical audit status from the digest-pinned MONDO
  v2026-10-06 subset — 444 `UNIQUE_LEXICAL_CANDIDATE_REVIEW`, 51
  `AMBIGUOUS_LEXICAL_CANDIDATES`, 324 `NO_EXACT_ONTOLOGY_MATCH` — with 565
  explicit `LEXICAL_CANDIDATE_UNREVIEWED` / `AMBIGUOUS_CANDIDATE_UNREVIEWED`
  candidate links (561 distinct concepts). A candidate is a string match pending
  terminology review; it is not a confirmed diagnosis.
- **ICD-10-CM block:** candidates emitted ONLY by exact normalized string
  equality against official CDC NCHS FY 2027 `longDescription` values (see below).
  Cohorts: 207 `UNIQUE_LEXICAL_CANDIDATE_REVIEW`, 83 `AMBIGUOUS_LEXICAL_CANDIDATES`,
  529 `NO_EXACT_ICD10CM_MATCH`, with 379 candidate links (156 header rows, 223
  billable rows; 379 distinct codes). Every candidate names its code,
  `rawOrderCode`, `orderNumber`, official `longDescription`, header/billable flags,
  the rule that matched, the matched term and an explicit unreviewed precision.
- **SNOMED CT US block:** empty and untouched. SNOMED CT US Edition is licensed
  UMLS-affiliate content this repository may not redistribute; the source-pin
  gate (see below) makes it impossible to add a code without first completing a
  governed, digest-pinned ingestion route.

## Terminology authority state

| Terminology | Authority | License / redistribution | Source status | Pinned release |
|---|---|---|---|---|
| MONDO | Monarch Initiative | CC-BY-4.0 / `PERMITTED_WITH_ATTRIBUTION` | `PINNED_OFFLINE_AUDIT_SUBSET` | `v2026-10-06` — `sourceSha256` `2631e8e1…fed60b`, snapshot `a165dc2f…f2a8c7`, CSVs pinned to `c19ee92c…7731e6` and `60abb80c…badc27e` |
| ICD-10-CM | CMS / CDC NCHS | U.S. public domain / `PERMITTED_PUBLIC_DOMAIN` | `PINNED_OFFLINE_OFFICIAL_TABLE` | `FY2027-2026-10-01`, effective `2026-10-01` through `2027-09-30` — gzip `5ccfc462…c1421`, uncompressed `38981fb2…4265f`, upstream zip `93e3ad60…1b3b9a` |
| SNOMED CT US Edition | NLM / SNOMED International | UMLS affiliate / `RESTRICTED_NO_GIT_REDISTRIBUTION` | `PENDING_LICENSED_SOURCE_INGESTION` | `null` |

### FY 2027 ICD-10-CM provenance

The official public-domain CDC NCHS FY 2027 order table
(`icd10cm-code-descriptions-2027.zip`, member `icd10cm-order-2027.txt`) is
committed as `scripts/automation/fixtures/icd10cm-fy2027/icd10cm-order-2027.txt.gz`
together with its pinned `manifest.json`. Every build re-derives the gzip digest,
decompresses with `node:zlib`, re-derives the uncompressed digest, and asserts the
exact row counts: **98,403 total rows (23,524 header rows, 74,879 billable rows)**,
zero duplicate codes, zero malformed lines. The fixed-width layout is
`orderNumber = line.slice(0, 5)`, `rawCode = line.slice(6, 13).trim()`,
`flag = line[14]` (0 = header, 1 = billable), `longDescription = line.slice(77).trim()`.

**Format note.** FY 2027 adds codes the previous regex rejected: 5 `U`-chapter
rows (`U07`, `U07.0`, `U07.1`, `U09`, `U09.9`) and 28 `QA0*` rows whose second
character is the letter `A` (e.g. `QA0`, `QA0.0101`). The code regex is now
`/^[A-Z][0-9A][0-9AB](?:\.[0-9A-TV-Z]{1,4})?$/` — verified to accept all 98,403
official codes and to reject `"INVALID"`, `"123"`, `"E11.99999"`, `"QA.1"` and
`"E11.U"`.

**Matching is conservative and exact only.** `normalizeLexical` performs NFKD
decomposition, diacritic stripping, lowercasing, typographic apostrophe/dash
normalization, and collapsing of non-alphanumeric runs to a single space — then
each catalog `preferred_name`/`alias` is looked up by byte-identical normalized
string in the official FY 2027 descriptions, under four rules in priority order
(`EXACT_PREFERRED_NAME`, `EXACT_PREFERRED_NAME_UNSPECIFIED`, `EXACT_ALIAS`,
`EXACT_ALIAS_UNSPECIFIED`). No stemming, no stopword dropping, no synonym tables,
no substring matching, no embedding similarity, and no LLM-recalled codes.
Candidates are deduplicated by code keeping the highest-priority rule and sorted
byte-wise.

## Fail-closed engineering (mirrors Phase 1 Step 4A)

- **Digest-pinned inputs.** The builder re-derives the SHA-256 of the queue, the
  MONDO fixtures, the ICD-10-CM fixture manifest, and the ICD-10-CM gzip and its
  decompressed bytes, throwing before writing anything on any mismatch or
  row-count drift. It also verifies the queue's own `csvSha256` claim and both
  fixture manifests' claims independently.
- **Reconciliation as assertions.** 29 invariant checks (A1–A29) confirm the
  exact counts above, sorted/unique `scf_id`, quarantine isolation, MONDO cohort
  and candidate figures, ICD-10-CM cohorts and header/billable breakdowns, that
  every emitted ICD-10-CM code exists in the pinned FY 2027 table, zero SNOMED
  candidates, zero granted approvals and zero PHI; a failing check throws, so a
  self-contradictory report is never written.
- **`--check` byte gate.** `node scripts/terminology/build-terminology-crosswalk.mjs --check`
  regenerates everything in memory and compares byte-for-byte against
  `data/terminology/crosswalk/`, including rejecting an undeclared file in the
  directory. It writes nothing. CI runs it alongside the Step 4A gate.
- **Strict schemas.** `src/lib/terminology/schemas.ts` validates every artifact
  with `.strict()` Zod schemas, including the MONDO CURIE (`MONDO:` plus seven
  digits), the FY 2027 ICD-10-CM format, SNOMED CT SCTID formats, and per-record
  ICD-10-CM invariants (`candidateCount === candidates.length`, audit status
  matches count, `isHeader !== billable`, candidates sorted by code), so a
  malformed or fabricated code fails shape validation.
- **Six-layer validator.** `src/lib/terminology/crosswalk-validator.ts` enforces
  schema + digest integrity, 1:1 `scf_id` parity with the queue, the source-pin
  rule (no candidate while the authority is `PENDING_*`, for all three
  terminologies), the approval/runtime gate with an empty governed reviewer
  registry (`GOVERNED_TERMINOLOGY_REVIEWERS`), a PHI/FHIR guard (`Patient/`,
  SSN-shaped and email-shaped values), and quarantine isolation for the 3 pointers.
- **No self-asserted review.** A reviewer decision may only be recorded by a
  reviewer already admitted to the governed registry against checksum-pinned
  authority evidence; the registry is empty, so any recorded decision or granted
  approval fails closed.

## Artifacts

| File | Contents |
|---|---|
| `data/terminology/crosswalk/source-provenance.json` | three authority blocks with licensing, ingestion state, digests and committed-file lists |
| `data/terminology/crosswalk/crosswalk-registry.json` | 819 records, one per catalog identity |
| `data/terminology/crosswalk/reconciliation-report.json` | counts + the 29 invariant checks |
| `data/terminology/crosswalk/manifest.json` | `formatVersion`, plan, generator, `inputDigests`, `outputDigests`, counts, `terminologyApproval: "NOT_GRANTED"`, `clinicalApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0` |

## Verification

```sh
node scripts/terminology/build-terminology-crosswalk.mjs          # write mode
node scripts/terminology/build-terminology-crosswalk.mjs --check  # byte check, no writes
node --test tests/terminology-crosswalk.test.mjs                  # builder gate
npx vitest run tests/terminology-crosswalk-validator.test.ts      # strict validator gate
```

## What this step does not claim

- No catalog or knowledge-base content was modified, so no clinical coverage is
  claimed or re-measured here; see `docs/master-condition-queue-reconciliation.md`
  for the Step 3 ledger.
- No MONDO candidate is an approved mapping, and no ICD-10-CM candidate is an
  approved code: each is an unreviewed lexical candidate that a qualified
  reviewer must decide. SNOMED CT US remains unpinned with zero candidates.
- No terminology or clinical approval is granted by this step, and no record is
  runtime-eligible. Publishing a candidate here is the opposite of approval: it is
  the admission that a qualified reviewer must decide it.


