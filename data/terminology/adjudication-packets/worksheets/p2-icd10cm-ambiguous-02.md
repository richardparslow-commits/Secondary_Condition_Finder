# Terminology adjudication worksheet — p2-icd10cm-ambiguous-02

Phase 1 Step 4.3 · tier `P2-icd10cm-ambiguous` · packet 2 of 2 · 19 item(s).

Grounded in `data/terminology/crosswalk/crosswalk-registry.json` (SHA-256 `c3a5f25e86d3b18ec6249ba99c1ad2d64ae7eb3babdba71a1202d772d83ec7a1`);
every candidate on this page is copied verbatim from that registry, and the packet
JSON `data/terminology/adjudication-packets/packets/p2-icd10cm-ambiguous-02.json` is the machine-readable form of it.

**Nothing on this page is approved.** Terminology approval and clinical approval are
`NOT_GRANTED` for every item, `automatedMedicalApprovals` is `0`, `reviewStatus` is
`TERMINOLOGY_REVIEW_REQUIRED` and `runtimeEligible` is `false`.

## `hydrocephalus` — Hydrocephalus

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Neurological |
| Catalog file | `neurological-expansion-wave-4.json` |
| Aliases | `hydrocephalus residuals` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0001150` | `LABEL` | hydrocephalus | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `G91` | header | 07103 | Hydrocephalus | `EXACT_PREFERRED_NAME` | Hydrocephalus |
| `G91.9` | billable | 07110 | Hydrocephalus, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Hydrocephalus |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `muscular-dystrophy` — Muscular dystrophy

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Neurological |
| Catalog file | `neurological-expansion-wave-4.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0020121` | `LABEL` | muscular dystrophy | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `G71.0` | header | 06946 | Muscular dystrophy | `EXACT_PREFERRED_NAME` | Muscular dystrophy |
| `G71.00` | billable | 06947 | Muscular dystrophy, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Muscular dystrophy |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `spina-bifida` — Spina bifida

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Neurological |
| Catalog file | `neurological-expansion-wave-4.json` |
| Aliases | `spina bifida residuals` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0008449` | `LABEL` | spina bifida | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `Q05` | header | 29579 | Spina bifida | `EXACT_PREFERRED_NAME` | Spina bifida |
| `Q05.9` | billable | 29589 | Spina bifida, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Spina bifida |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `impetigo` — Impetigo

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Skin Conditions |
| Catalog file | `skin-expansion-wave-6.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004592` | `LABEL` | impetigo | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L01` | header | 14949 | Impetigo | `EXACT_PREFERRED_NAME` | Impetigo |
| `L01.0` | header | 14950 | Impetigo | `EXACT_PREFERRED_NAME` | Impetigo |
| `L01.00` | billable | 14951 | Impetigo, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Impetigo |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `lichen-planopilaris` — Lichen planopilaris

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Skin Conditions |
| Catalog file | `skin-expansion-wave-6.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0018879` | `LABEL` | lichen planopilaris | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L66.1` | header | 15416 | Lichen planopilaris | `EXACT_PREFERRED_NAME` | Lichen planopilaris |
| `L66.10` | billable | 15417 | Lichen planopilaris, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Lichen planopilaris |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `lichen-planus` — Lichen planus

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Skin Conditions |
| Catalog file | `skin-expansion-wave-6.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0006572` | `LABEL` | lichen planus | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L43` | header | 15304 | Lichen planus | `EXACT_PREFERRED_NAME` | Lichen planus |
| `L43.9` | billable | 15310 | Lichen planus, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Lichen planus |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `rosacea` — Rosacea

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Skin Conditions |
| Catalog file | `skin-expansion-wave-6.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0006604` | `LABEL` | rosacea | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L71` | header | 15449 | Rosacea | `EXACT_PREFERRED_NAME` | Rosacea |
| `L71.9` | billable | 15453 | Rosacea, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Rosacea |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `seborrheic-dermatitis` — Seborrheic dermatitis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Skin Conditions |
| Catalog file | `skin-expansion-wave-6.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0006608` | `LABEL` | seborrheic dermatitis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L21` | header | 15200 | Seborrheic dermatitis | `EXACT_PREFERRED_NAME` | Seborrheic dermatitis |
| `L21.9` | billable | 15204 | Seborrheic dermatitis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Seborrheic dermatitis |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `acquired-syndactyly` — Acquired syndactyly

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Musculoskeletal System |
| Catalog file | `musculoskeletal-expansion-wave-2.json` |
| Aliases | `syndactyly` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0021002` | `ALIAS_LABEL` | syndactyly | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `Q70` | header | 30199 | Syndactyly | `EXACT_ALIAS` | syndactyly |
| `Q70.9` | billable | 30221 | Syndactyly, unspecified | `EXACT_ALIAS_UNSPECIFIED` | syndactyly |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `vulvodynia-vestibulitis` — Vulvodynia / Vestibulitis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Genitourinary & Gynecological Systems |
| Catalog file | `genitourinary-expansion-wave-5.json` |
| Aliases | `vestibulitis`, `vulvar vestibulitis`, `vulvodynia` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0021722` | `ALIAS_LABEL` | vulvodynia | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `N94.81` | header | 25826 | Vulvodynia | `EXACT_ALIAS` | vulvodynia |
| `N94.810` | billable | 25827 | Vulvar vestibulitis | `EXACT_ALIAS` | vulvar vestibulitis |
| `N94.819` | billable | 25829 | Vulvodynia, unspecified | `EXACT_ALIAS_UNSPECIFIED` | vulvodynia |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `myositis` — Myositis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Musculoskeletal System |
| Catalog file | `musculoskeletal-expansion-wave-1.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `NO_EXACT_ONTOLOGY_MATCH` (0)

No MONDO candidate.

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `M60` | header | 20130 | Myositis | `EXACT_PREFERRED_NAME` | Myositis |
| `M60.9` | billable | 20274 | Myositis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Myositis |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `post-traumatic-headache` — Post-Traumatic Headache

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Neurological |
| Catalog file | `neurological.json` |
| Aliases | `posttraumatic headache`, `post-traumatic headache`, `PTH`, `headache attributed to traumatic injury to the head` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_ONLY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `NO_EXACT_ONTOLOGY_MATCH` (0)

No MONDO candidate.

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `G44.3` | header | 06676 | Post-traumatic headache | `EXACT_PREFERRED_NAME` | Post-Traumatic Headache |
| `G44.30` | header | 06677 | Post-traumatic headache, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Post-Traumatic Headache |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `tension-type-headache` — Tension-Type Headache

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Neurological |
| Catalog file | `neurological-expansion-wave-4.json` |
| Aliases | `tension headache`, `tension-type headaches` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_ONLY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `NO_EXACT_ONTOLOGY_MATCH` (0)

No MONDO candidate.

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `G44.2` | header | 06666 | Tension-type headache | `EXACT_PREFERRED_NAME` | Tension-Type Headache |
| `G44.20` | header | 06667 | Tension-type headache, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Tension-Type Headache |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `traumatic-subarachnoid-hemorrhage` — Traumatic Subarachnoid Hemorrhage

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Neurological |
| Catalog file | `neurological.json` |
| Aliases | `TSAH` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_ONLY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `NO_EXACT_ONTOLOGY_MATCH` (0)

No MONDO candidate.

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `S06.6` | header | 33880 | Traumatic subarachnoid hemorrhage | `EXACT_PREFERRED_NAME` | Traumatic Subarachnoid Hemorrhage |
| `S06.6X` | header | 33881 | Traumatic subarachnoid hemorrhage | `EXACT_PREFERRED_NAME` | Traumatic Subarachnoid Hemorrhage |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `urticaria` — Urticaria (Hives)

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Skin Conditions |
| Catalog file | `skin.json` |
| Aliases | `hives`, `urticaria` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005492` | `ALIAS_LABEL` | urticaria | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L50` | header | 15331 | Urticaria | `EXACT_ALIAS` | urticaria |
| `L50.9` | billable | 15340 | Urticaria, unspecified | `EXACT_ALIAS_UNSPECIFIED` | urticaria |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `strongyloidiasis` — Strongyloidiasis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Infectious & Tropical Diseases |
| Catalog file | `infectious-expansion-wave-7.json` |
| Aliases | `strongyloides infection` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005974` | `LABEL` | strongyloidiasis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `B78` | header | 01184 | Strongyloidiasis | `EXACT_PREFERRED_NAME` | Strongyloidiasis |
| `B78.9` | billable | 01188 | Strongyloidiasis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Strongyloidiasis |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `osteomyelitis` — Osteomyelitis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Musculoskeletal System |
| Catalog file | `musculoskeletal.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005246` | `LABEL` | osteomyelitis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `M86` | header | 23425 | Osteomyelitis | `EXACT_PREFERRED_NAME` | Osteomyelitis |
| `M86.9` | billable | 23686 | Osteomyelitis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Osteomyelitis |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `scoliosis` — Scoliosis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Musculoskeletal System |
| Catalog file | `musculoskeletal.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005392` | `LABEL` | scoliosis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `M41` | header | 19503 | Scoliosis | `EXACT_PREFERRED_NAME` | Scoliosis |
| `M41.9` | billable | 19567 | Scoliosis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Scoliosis |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

## `erythema-multiforme` — Erythema multiforme

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Skin Conditions |
| Catalog file | `skin-expansion-wave-6.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0006545` | `LABEL` | erythema multiforme | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L51` | header | 15341 | Erythema multiforme | `EXACT_PREFERRED_NAME` | Erythema multiforme |
| `L51.9` | billable | 15347 | Erythema multiforme, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Erythema multiforme |

### SNOMED CT US Edition

`PENDING_LICENSED_SOURCE_INGESTION` — `RESTRICTED_NO_GIT_REDISTRIBUTION` — 0 candidates.

### Allowed actions

- `ACCEPT_CANDIDATE`
- `ACCEPT_SUBSET`
- `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- `DEFER_TO_CLINICAL_SPECIALIST`

### Reviewer decision — blank intake slot

Nothing here is a decision. Check exactly one box, name yourself, and date it
only if you are a governed terminology reviewer enrolled by its own reviewed
change; `GOVERNED_TERMINOLOGY_REVIEWERS` is empty today, so no decision recorded
in this packet can be accepted by the validator.

- [ ] `ACCEPT_CANDIDATE`
- [ ] `ACCEPT_SUBSET`
- [ ] `ASSIGN_OFFICIAL_CODE_FROM_PINNED_TABLE`
- [ ] `REJECT_ALL_CANDIDATES_NO_EQUIVALENT`
- [ ] `DEFER_TO_CLINICAL_SPECIALIST`

- System (MONDO or ICD10CM): ____________________
- Selected codes: ____________________
- Pinned source release: ____________________
- Reviewer id: ____________________
- Review date (YYYY-MM-DD): ____________________
- Rationale: ____________________

