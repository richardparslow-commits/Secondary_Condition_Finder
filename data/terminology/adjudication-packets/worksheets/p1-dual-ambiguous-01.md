# Terminology adjudication worksheet — p1-dual-ambiguous-01

Phase 1 Step 4.3 · tier `P1-dual-ambiguous` · packet 1 of 1 · 14 item(s).

Grounded in `data/terminology/crosswalk/crosswalk-registry.json` (SHA-256 `c3a5f25e86d3b18ec6249ba99c1ad2d64ae7eb3babdba71a1202d772d83ec7a1`);
every candidate on this page is copied verbatim from that registry, and the packet
JSON `data/terminology/adjudication-packets/packets/p1-dual-ambiguous-01.json` is the machine-readable form of it.

**Nothing on this page is approved.** Terminology approval and clinical approval are
`NOT_GRANTED` for every item, `automatedMedicalApprovals` is `0`, `reviewStatus` is
`TERMINOLOGY_REVIEW_REQUIRED` and `runtimeEligible` is `false`.

## `congestive-heart-failure` — Congestive Heart Failure

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Cardiovascular System |
| Catalog file | `cardiovascular.json` |
| Aliases | `CHF`, `heart failure` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005009` | `LABEL` | congestive heart failure | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0005252` | `ALIAS_LABEL` | heart failure | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `I50` | header | 11916 | Heart failure | `EXACT_ALIAS` | heart failure |
| `I50.9` | billable | 11944 | Heart failure, unspecified | `EXACT_ALIAS_UNSPECIFIED` | heart failure |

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

## `inflammatory-bowel-disease` — Inflammatory Bowel Disease (Crohn's Disease, Ulcerative Colitis)

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Digestive System |
| Catalog file | `digestive.json` |
| Aliases | `crohn's disease`, `inflammatory bowel disease`, `ulcerative colitis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_ONLY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005011` | `ALIAS_EXACT_SYNONYM` | crohn's disease | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0005101` | `ALIAS_LABEL` | ulcerative colitis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0005265` | `ALIAS_LABEL` | inflammatory bowel disease | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `K50.9` | header | 14339 | Crohn's disease, unspecified | `EXACT_ALIAS_UNSPECIFIED` | crohn's disease |
| `K51` | header | 14348 | Ulcerative colitis | `EXACT_ALIAS` | ulcerative colitis |
| `K51.9` | header | 14403 | Ulcerative colitis, unspecified | `EXACT_ALIAS_UNSPECIFIED` | ulcerative colitis |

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

## `avascular-necrosis` — Avascular necrosis

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Musculoskeletal System |
| Catalog file | `musculoskeletal-expansion-wave-2.json` |
| Aliases | `osteonecrosis`, `avn` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005380` | `ALIAS_LABEL` | osteonecrosis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0018373` | `LABEL` | avascular necrosis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `M87` | header | 23687 | Osteonecrosis | `EXACT_ALIAS` | osteonecrosis |
| `M87.9` | billable | 23945 | Osteonecrosis, unspecified | `EXACT_ALIAS_UNSPECIFIED` | osteonecrosis |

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

## `sleep-apnea` — Sleep Apnea (Obstructive, Central, Mixed)

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Respiratory System |
| Catalog file | `respiratory.json` |
| Aliases | `central sleep apnea`, `mixed sleep apnea`, `obstructive sleep apnea`, `osa`, `sleep apnea` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005296` | `ALIAS_EXACT_SYNONYM` | sleep apnea | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0007147` | `ALIAS_EXACT_SYNONYM` | obstructive sleep apnea | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `G47.3` | header | 06742 | Sleep apnea | `EXACT_ALIAS` | sleep apnea |
| `G47.30` | billable | 06743 | Sleep apnea, unspecified | `EXACT_ALIAS_UNSPECIFIED` | sleep apnea |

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

## `hyperaldosteronism` — Hyperaldosteronism

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Endocrine |
| Catalog file | `endocrine-expansion-wave-3.json` |
| Aliases | `primary aldosteronism` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0001422` | `ALIAS_LABEL` | primary aldosteronism | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0003009` | `LABEL` | hyperaldosteronism | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `E26` | header | 04596 | Hyperaldosteronism | `EXACT_PREFERRED_NAME` | Hyperaldosteronism |
| `E26.9` | billable | 04605 | Hyperaldosteronism, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Hyperaldosteronism |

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

## `chronic-kidney-disease` — Chronic Kidney Disease / Renal Failure

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Genitourinary & Gynecological Systems |
| Catalog file | `genitourinary-and-gynecological.json` |
| Aliases | `chronic kidney disease`, `renal failure`, `CKD`, `ESRD`, `end stage renal disease` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0001106` | `ALIAS_EXACT_SYNONYM` | renal failure | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0004375` | `ALIAS_EXACT_SYNONYM` | esrd | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0005300` | `ALIAS_LABEL` | chronic kidney disease | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `N18.6` | billable | 25041 | End stage renal disease | `EXACT_ALIAS` | end stage renal disease |
| `N18.9` | billable | 25042 | Chronic kidney disease, unspecified | `EXACT_ALIAS_UNSPECIFIED` | chronic kidney disease |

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

## `amebiasis` — Amebiasis

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Infectious & Tropical Diseases |
| Catalog file | `infectious-expansion-wave-7.json` |
| Aliases | `amoebiasis`, `amebic dysentery` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005644` | `LABEL` | amebiasis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0024275` | `ALIAS_LABEL` | amebic dysentery | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `A06` | header | 00060 | Amebiasis | `EXACT_PREFERRED_NAME` | Amebiasis |
| `A06.9` | billable | 00073 | Amebiasis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Amebiasis |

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

## `pulmonary-hypertension` — Pulmonary Hypertension

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Respiratory System |
| Catalog file | `respiratory-expansion-wave-4.json` |
| Aliases | `primary pulmonary hypertension` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0001999` | `ALIAS_EXACT_SYNONYM` | primary pulmonary hypertension | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0005149` | `LABEL` | pulmonary hypertension | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `I27.0` | billable | 11749 | Primary pulmonary hypertension | `EXACT_ALIAS` | primary pulmonary hypertension |
| `I27.20` | billable | 11752 | Pulmonary hypertension, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Pulmonary Hypertension |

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

## `balanitis-balanoposthitis` — Balanitis / Balanoposthitis

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Genitourinary & Gynecological Systems |
| Catalog file | `genitourinary-expansion-wave-5.json` |
| Aliases | `balanitis`, `balanoposthitis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0001618` | `ALIAS_LABEL` | balanoposthitis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0006672` | `ALIAS_LABEL` | balanitis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `N47.6` | billable | 25275 | Balanoposthitis | `EXACT_ALIAS` | balanoposthitis |
| `N48.1` | billable | 25280 | Balanitis | `EXACT_ALIAS` | balanitis |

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

## `epididymitis-orchitis` — Chronic Epididymitis / Orchitis

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Genitourinary & Gynecological Systems |
| Catalog file | `genitourinary-expansion-wave-5.json` |
| Aliases | `epididymitis`, `orchitis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004779` | `ALIAS_LABEL` | epididymitis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0006882` | `ALIAS_LABEL` | orchitis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `N45.1` | billable | 25243 | Epididymitis | `EXACT_ALIAS` | epididymitis |
| `N45.2` | billable | 25244 | Orchitis | `EXACT_ALIAS` | orchitis |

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

## `aphasia-dysphasia` — Aphasia / Dysphasia

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Neurological |
| Catalog file | `neurological-expansion-wave-4.json` |
| Aliases | `dysphasia`, `aphasia` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0000598` | `ALIAS_LABEL` | aphasia | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0016226` | `ALIAS_EXACT_SYNONYM` | dysphasia | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `R47.01` | billable | 31207 | Aphasia | `EXACT_ALIAS` | aphasia |
| `R47.02` | billable | 31208 | Dysphasia | `EXACT_ALIAS` | dysphasia |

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

## `ventricular-tachycardia-fibrillation` — Ventricular Tachycardia / Fibrillation

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Cardiovascular System |
| Catalog file | `cardiovascular-expansion-wave-3.json` |
| Aliases | `ventricular tachycardia`, `ventricular fibrillation`, `vt`, `vf` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0000190` | `ALIAS_LABEL` | ventricular fibrillation | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0005477` | `ALIAS_LABEL` | ventricular tachycardia | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `I47.2` | header | 11881 | Ventricular tachycardia | `EXACT_ALIAS` | ventricular tachycardia |
| `I47.20` | billable | 11882 | Ventricular tachycardia, unspecified | `EXACT_ALIAS_UNSPECIFIED` | ventricular tachycardia |
| `I49.01` | billable | 11902 | Ventricular fibrillation | `EXACT_ALIAS` | ventricular fibrillation |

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

## `rickettsial-ehrlichial-anaplasma-infection` — Rickettsial, Ehrlichia, and Anaplasma Infections

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Infectious & Tropical Diseases |
| Catalog file | `infectious-expansion-wave-7.json` |
| Aliases | `rickettsial infection`, `ehrlichiosis`, `anaplasmosis`, `rocky mountain spotted fever`, `scrub typhus` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (4)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005118` | `ALIAS_EXACT_SYNONYM` | anaplasmosis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0016003` | `ALIAS_LABEL` | ehrlichiosis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0019359` | `ALIAS_LABEL` | rocky mountain spotted fever | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0019365` | `ALIAS_LABEL` | scrub typhus | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `A77.4` | header | 00581 | Ehrlichiosis | `EXACT_ALIAS` | ehrlichiosis |
| `A77.40` | billable | 00582 | Ehrlichiosis, unspecified | `EXACT_ALIAS_UNSPECIFIED` | ehrlichiosis |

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

## `dissociative-disorder` — Dissociative Amnesia / Dissociative Identity Disorder

| Field | Value |
|---|---|
| Tier | `P1-dual-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Mental Disorders |
| Catalog file | `mental-disorders-expansion-wave-6.json` |
| Aliases | `dissociative amnesia`, `dissociative identity disorder` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0001159` | `ALIAS_EXACT_SYNONYM` | dissociative identity disorder | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0001185` | `ALIAS_LABEL` | dissociative amnesia | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `F44.0` | billable | 06037 | Dissociative amnesia | `EXACT_ALIAS` | dissociative amnesia |
| `F44.81` | billable | 06045 | Dissociative identity disorder | `EXACT_ALIAS` | dissociative identity disorder |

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

