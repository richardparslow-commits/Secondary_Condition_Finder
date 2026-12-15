# Citation Verification Batch 14

## Authority

Qualified-human verification approval was provided on 2026-12-14:

> As qualified human reviewer, I approve all 19 PubMed citations (24 live reference uses) across bulimia-nervosa, cerebrovascular-accident-stroke-residuals, hearing-loss, keratitis, squamous-cell-carcinoma, and phantom-limb-pain at ASSOCIATION_ONLY.

All 19 citations were checked live against NCBI PubMed (`esummary` + `efetch` abstracts) and confirmed to support the bounded `ASSOCIATION_ONLY` (`NOT_ESTABLISHED`) propositions and explicit disclosures carried on each edge. All 6 primaries cleared CRG graph redundancy and contract-pin checks and are promoted from `draft: true` to `draft: false` in the same lockstep pass.

## Approved dispositions

1. `bulimia-nervosa` -> `dental-abrasion-erosion-abfraction` (`ASSOCIATION_ONLY`, 3 PMIDs: `37834805`, `26429686`, `38915100`) — verified and promoted (`depressive-disorder` edge already verified).
2. `cerebrovascular-accident-stroke-residuals` -> `depressive-disorder` (`ASSOCIATION_ONLY`, 3 PMIDs: `42506930`, `30711712`, `30107864`) — verified and promoted.
3. `hearing-loss` -> `cognitive-disorder` (`29222544`, `40103444`) and `depressive-disorder` (`39752630`, `41275674`) (`ASSOCIATION_ONLY`, 4 PMIDs) — verified and promoted.
4. `keratitis` -> `corneal-scarring` (`ASSOCIATION_ONLY`, 2 PMIDs: `28040524`, `28380101`) — verified and promoted.
5. `squamous-cell-carcinoma` -> `depressive-disorder` and `anxiety-disorder` (`ASSOCIATION_ONLY`, shared 3-PMID evidence set: `24368239`, `26236032`, `38959518`, 6 live uses) — verified with cutaneous/mucocutaneous scope and mixed-NMSC disclosures intact, and promoted.
6. `phantom-limb-pain` -> `depressive-disorder` (`36163201`, `42638615`, `42232879`) and `anxiety-disorder` (`36163201`, `41203039`, `42232879`) (`ASSOCIATION_ONLY`, 4 unique PMIDs / 6 live uses) — verified with cross-lagged direction-inversion, null painful-vs-painless differentiation, and rTMS pilot-trial disclosures intact, and promoted.

## Content digest note

All 19 verified URLs match the registered `pubmed-record-page` digest-ineligible class (`pubmed.ncbi.nlm.nih.gov` `^/\d+/?$`) in `docs/citation-digest-ineligible-classes.json`. Per `docs/citation-verification-sop.md`, `contentDigest` is omitted to avoid false-positive drift alerts.

## Ratchet

- Published mappings: **250 -> 256** (draft mappings **569 -> 563**; published edges **358 -> 368**)
- Live references: **1,704 -> 1,704** (clinical **1,699**, legal **5**)
- Live verified reference uses: **398 -> 422**
- Retired verified provenance: **6 -> 6** (total verified provenance **404 -> 428**)
- Live unverified reference uses: **1,306 -> 1,282**
- Active source entities: **360 -> 379** (clinical **359 -> 378**, legal **1 -> 1**)
- Pending-verification source entities: **1,128 -> 1,109**
- Published-review findings: **0 -> 0**; hard findings: **0 -> 0**

## Evidence-integrity boundary

`verified: true` records qualified-human-approved source/proposition review under `docs/citation-verification-sop.md`. It is not an individual VA medical nexus determination, and population-level `ASSOCIATION_ONLY` evidence is not converted into individual causation.
