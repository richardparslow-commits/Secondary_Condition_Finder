# Phase 1 Step 4 — decoupled clinical-terminology crosswalk

Deterministic, fully offline crosswalk **review input** between the SCF catalog
identities and the three clinical terminologies the Step 4 plan names: MONDO,
ICD-10-CM and SNOMED CT US Edition. This step produces a review queue, not a
mapping, and grants nothing.

| Item | Value |
|---|---|
| Status | **TERMINOLOGY_REVIEW_REQUIRED** — candidate codes only; no approval and no runtime eligibility. |
| Branch | `feat/phase1-step4-clinical-terminology-crosswalk` (off `main`, `80ada08e`) |
| Produced | 2026-12-17 |
| Plan reference | `SCF-Lighthouse-Master-Plan.md`, Phase 1 Step 4 |
| Generator | `node scripts/terminology/build-terminology-crosswalk.mjs` (zero third-party imports, zero network, zero clock reads) |
| Output | `data/terminology/crosswalk/` — four artifacts, byte-reproducible |
| Writes performed | **None.** No change to `data/conditions/`, `data/knowledge-base/`, `data/regulatory/`, `docs/master-condition-queue.*`, `package.json` or `package-lock.json`. |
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
  candidate links (561 distinct concepts). Every candidate names the exact MONDO
  concept, the match rule and the matched term that produced it. A candidate is a
  string match pending terminology review; it is not a confirmed diagnosis.
- **ICD-10-CM and SNOMED CT US blocks:** empty by construction. This builder holds
  no pinned source for either terminology, so it emits no code from either. The
  source-pin gate (see below) makes it impossible to add one later without first
  pinning the official release.

## Terminology authority state

| Terminology | Authority | License / redistribution | Source status | Pinned release |
|---|---|---|---|---|
| MONDO | Monarch Initiative | CC-BY-4.0 / `PERMITTED_WITH_ATTRIBUTION` | `PINNED_OFFLINE_AUDIT_SUBSET` | `v2026-10-06` — `sourceSha256` `2631e8e1…fed60b`, snapshot `a165dc2f…f2a8c7`, CSVs pinned to `c19ee92c…7731e6` and `60abb80c…badc27e` |
| ICD-10-CM | CMS / CDC NCHS | U.S. public domain / `PERMITTED_PUBLIC_DOMAIN` | `PENDING_OFFICIAL_SOURCE_PIN` | `null` |
| SNOMED CT US Edition | NLM / SNOMED International | UMLS affiliate / `RESTRICTED_NO_GIT_REDISTRIBUTION` | `PENDING_LICENSED_SOURCE_INGESTION` | `null` |

MONDO v2026-10-06 is the **only** checksum-pinned official terminology source in
this repository, held as the offline audit subset under
`scripts/automation/fixtures/mondo-v2026-10-06/`. ICD-10-CM is public-domain but
no official release file has been retrieved and pinned yet, so no ICD-10-CM code
is emitted and none may be added until a release, its digest and its effective
date are pinned in a reviewed diff. SNOMED CT US Edition is licensed UMLS
affiliate content whose release files may **not** be redistributed into Git; its
block stays empty until a governed, digest-pinned ingestion route exists.

## Fail-closed engineering (mirrors Phase 1 Step 4A)

- **Digest-pinned inputs.** The builder re-derives the SHA-256 of
  `docs/master-condition-queue.json`, `docs/master-condition-queue.csv` and the
  three MONDO fixture files and throws before writing anything on any mismatch or
  row-count drift (819 audits, 565 candidates, 819 queue rows). It also verifies
  the queue's own `csvSha256` claim and the fixture manifest's claims
  independently.
- **Reconciliation as assertions.** 21 invariant checks (A1–A21) confirm the
  exact counts above, sorted/unique `scf_id`, quarantine isolation, zero
  ICD-10-CM/SNOMED candidates, zero granted approvals and zero PHI; a failing
  check throws, so a self-contradictory report is never written.
- **`--check` byte gate.** `node scripts/terminology/build-terminology-crosswalk.mjs --check`
  regenerates everything in memory and compares byte-for-byte against
  `data/terminology/crosswalk/`, including rejecting an undeclared file in the
  directory. It writes nothing. CI runs it alongside the Step 4A gate.
- **Strict schemas.** `src/lib/terminology/schemas.ts` validates every artifact
  with `.strict()` Zod schemas, including the MONDO CURIE (`MONDO:` plus seven
  digits), ICD-10-CM and SNOMED CT SCTID code formats, so a malformed or
  fabricated code fails shape validation.
- **Six-layer validator.** `src/lib/terminology/crosswalk-validator.ts` enforces
  schema + digest integrity, 1:1 `scf_id` parity with the queue, the source-pin
  rule (no candidate while the authority is `PENDING_*`), the approval/runtime
  gate with an empty governed reviewer registry (`GOVERNED_TERMINOLOGY_REVIEWERS`),
  a PHI/FHIR guard (`Patient/`, SSN-shaped and email-shaped values), and
  quarantine isolation for the 3 pointers.
- **No self-asserted review.** A reviewer decision may only be recorded by a
  reviewer already admitted to the governed registry against checksum-pinned
  authority evidence; the registry is empty, so any recorded decision or granted
  approval fails closed.

## Artifacts

| File | Contents |
|---|---|
| `data/terminology/crosswalk/source-provenance.json` | three authority blocks with licensing, ingestion state and committed-file digests |
| `data/terminology/crosswalk/crosswalk-registry.json` | 819 records, one per catalog identity |
| `data/terminology/crosswalk/reconciliation-report.json` | counts + the 21 invariant checks |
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
- No MONDO candidate is an approved mapping, no ICD-10-CM code exists yet, and no
  SNOMED CT code exists yet.
- No terminology or clinical approval is granted by this step, and no record is
  runtime-eligible. Publishing a candidate here is the opposite of approval: it is
  the admission that a qualified reviewer must decide it.


