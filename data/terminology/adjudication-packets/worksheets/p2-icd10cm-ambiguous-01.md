# Terminology adjudication worksheet — p2-icd10cm-ambiguous-01

Phase 1 Step 4.3 · tier `P2-icd10cm-ambiguous` · packet 1 of 2 · 50 item(s).

Grounded in `data/terminology/crosswalk/crosswalk-registry.json` (SHA-256 `c3a5f25e86d3b18ec6249ba99c1ad2d64ae7eb3babdba71a1202d772d83ec7a1`);
every candidate on this page is copied verbatim from that registry, and the packet
JSON `data/terminology/adjudication-packets/packets/p2-icd10cm-ambiguous-01.json` is the machine-readable form of it.

**Nothing on this page is approved.** Terminology approval and clinical approval are
`NOT_GRANTED` for every item, `automatedMedicalApprovals` is `0`, `reviewStatus` is
`TERMINOLOGY_REVIEW_REQUIRED` and `runtimeEligible` is `false`.

## `dysphagia` — Dysphagia

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Digestive System |
| Catalog file | `digestive-expansion-wave-5.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `NO_EXACT_ONTOLOGY_MATCH` (0)

No MONDO candidate.

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `R13.1` | header | 30786 | Dysphagia | `EXACT_PREFERRED_NAME` | Dysphagia |
| `R13.10` | billable | 30787 | Dysphagia, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Dysphagia |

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

## `gallbladder-disease` — Cholecystitis / Gallbladder Disease

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Digestive System |
| Catalog file | `digestive.json` |
| Aliases | `cholecystitis`, `gallbladder disease` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0002155` | `ALIAS_LABEL` | cholecystitis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `K81` | header | 14797 | Cholecystitis | `EXACT_ALIAS` | cholecystitis |
| `K81.9` | billable | 14801 | Cholecystitis, unspecified | `EXACT_ALIAS_UNSPECIFIED` | cholecystitis |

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

## `insomnia` — Chronic insomnia

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Mental Disorders |
| Catalog file | `mental-disorders.json` |
| Aliases | `chronic sleep impairment`, `insomnia` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0013600` | `ALIAS_LABEL` | insomnia | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `G47.0` | header | 06721 | Insomnia | `EXACT_ALIAS` | insomnia |
| `G47.00` | billable | 06722 | Insomnia, unspecified | `EXACT_ALIAS_UNSPECIFIED` | insomnia |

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

## `atopic-dermatitis-eczema` — Atopic Dermatitis (Eczema)

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Skin Conditions |
| Catalog file | `skin-expansion-wave-6.json` |
| Aliases | `atopic eczema`, `atopic dermatitis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004980` | `ALIAS_LABEL` | atopic eczema | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L20` | header | 15191 | Atopic dermatitis | `EXACT_ALIAS` | atopic dermatitis |
| `L20.9` | billable | 15199 | Atopic dermatitis, unspecified | `EXACT_ALIAS_UNSPECIFIED` | atopic dermatitis |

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

## `atrial-septal-defect` — Atrial septal defect

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Cardiovascular System |
| Catalog file | `cardiovascular-expansion-wave-3.json` |
| Aliases | `asd` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0006664` | `LABEL` | atrial septal defect | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `Q21.1` | header | 29690 | Atrial septal defect | `EXACT_PREFERRED_NAME` | Atrial septal defect |
| `Q21.10` | billable | 29691 | Atrial septal defect, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Atrial septal defect |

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

## `cardiomyopathy` — Cardiomyopathy

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Cardiovascular System |
| Catalog file | `cardiovascular-expansion-wave-3.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004994` | `LABEL` | cardiomyopathy | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `I42` | header | 11827 | Cardiomyopathy | `EXACT_PREFERRED_NAME` | Cardiomyopathy |
| `I42.9` | billable | 11842 | Cardiomyopathy, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Cardiomyopathy |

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

## `short-bowel-syndrome` — Short Bowel Syndrome

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Digestive System |
| Catalog file | `digestive-expansion-wave-5.json` |
| Aliases | `short gut syndrome` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0015183` | `LABEL` | short bowel syndrome | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `K90.82` | header | 14869 | Short bowel syndrome | `EXACT_PREFERRED_NAME` | Short Bowel Syndrome |
| `K90.829` | billable | 14872 | Short bowel syndrome, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Short Bowel Syndrome |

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

## `cushings-syndrome` — Cushing's Syndrome

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Endocrine |
| Catalog file | `endocrine.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0018912` | `EXACT_SYNONYM` | cushing's syndrome | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `E24` | header | 04584 | Cushing's syndrome | `EXACT_PREFERRED_NAME` | Cushing's Syndrome |
| `E24.9` | billable | 04591 | Cushing's syndrome, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Cushing's Syndrome |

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

## `hypoparathyroidism` — Hypoparathyroidism

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Endocrine |
| Catalog file | `endocrine.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0001220` | `LABEL` | hypoparathyroidism | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `E20` | header | 04552 | Hypoparathyroidism | `EXACT_PREFERRED_NAME` | Hypoparathyroidism |
| `E20.9` | billable | 04563 | Hypoparathyroidism, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Hypoparathyroidism |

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

## `thyroiditis` — Thyroiditis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Endocrine |
| Catalog file | `endocrine-expansion-wave-3.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004126` | `LABEL` | thyroiditis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `E06` | header | 03942 | Thyroiditis | `EXACT_PREFERRED_NAME` | Thyroiditis |
| `E06.9` | billable | 03949 | Thyroiditis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Thyroiditis |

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

## `endometriosis` — Endometriosis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Genitourinary & Gynecological Systems |
| Catalog file | `genitourinary-and-gynecological.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005133` | `LABEL` | endometriosis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `N80` | header | 25474 | Endometriosis | `EXACT_PREFERRED_NAME` | Endometriosis |
| `N80.9` | billable | 25651 | Endometriosis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Endometriosis |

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

## `urethral-stricture` — Urethral Stricture

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Genitourinary & Gynecological Systems |
| Catalog file | `genitourinary-expansion-wave-5.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_ONLY`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0002127` | `LABEL` | urethral stricture | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `N35` | header | 25127 | Urethral stricture | `EXACT_PREFERRED_NAME` | Urethral Stricture |
| `N35.9` | header | 25157 | Urethral stricture, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Urethral Stricture |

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

## `anemia` — Anemia (Iron Deficiency, Sickle Cell, Aplastic)

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Hemic, Lymphatic & Immune Systems |
| Catalog file | `hemic-lymphatic-immune.json` |
| Aliases | `anemia`, `aplastic`, `iron deficiency`, `sickle cell` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0002280` | `ALIAS_LABEL` | anemia | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `D64.9` | billable | 03646 | Anemia, unspecified | `EXACT_ALIAS_UNSPECIFIED` | anemia |
| `E61.1` | billable | 04732 | Iron deficiency | `EXACT_ALIAS` | iron deficiency |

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

## `myelodysplastic-syndrome` — Myelodysplastic Syndromes

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Hemic, Lymphatic & Immune Systems |
| Catalog file | `hemic-lymphatic-expansion-wave-6.json` |
| Aliases | `myelodysplastic syndrome` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0018881` | `EXACT_SYNONYM` | myelodysplastic syndromes | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `D46` | header | 03421 | Myelodysplastic syndromes | `EXACT_PREFERRED_NAME` | Myelodysplastic Syndromes |
| `D46.9` | billable | 03433 | Myelodysplastic syndrome, unspecified | `EXACT_ALIAS_UNSPECIFIED` | myelodysplastic syndrome |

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

## `systemic-lupus-erythematosus` — Systemic Lupus Erythematosus (SLE)

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Hemic, Lymphatic & Immune Systems |
| Catalog file | `hemic-lymphatic-immune.json` |
| Aliases | `systemic lupus erythematosus` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0007915` | `ALIAS_LABEL` | systemic lupus erythematosus | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `M32` | header | 19384 | Systemic lupus erythematosus (SLE) | `EXACT_PREFERRED_NAME` | Systemic Lupus Erythematosus (SLE) |
| `M32.9` | billable | 19395 | Systemic lupus erythematosus, unspecified | `EXACT_ALIAS_UNSPECIFIED` | systemic lupus erythematosus |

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

## `actinomycosis` — Actinomycosis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Infectious & Tropical Diseases |
| Catalog file | `infectious-expansion-wave-7.json` |
| Aliases | `pulmonary actinomycosis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005631` | `LABEL` | actinomycosis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `A42` | header | 00317 | Actinomycosis | `EXACT_PREFERRED_NAME` | Actinomycosis |
| `A42.0` | billable | 00318 | Pulmonary actinomycosis | `EXACT_ALIAS` | pulmonary actinomycosis |
| `A42.9` | billable | 00326 | Actinomycosis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Actinomycosis |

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

## `brucellosis` — Brucellosis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Infectious & Tropical Diseases |
| Catalog file | `infectious-and-tropical.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005683` | `LABEL` | brucellosis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `A23` | header | 00179 | Brucellosis | `EXACT_PREFERRED_NAME` | Brucellosis |
| `A23.9` | billable | 00185 | Brucellosis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Brucellosis |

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

## `lyme-disease` — Lyme Disease

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Infectious & Tropical Diseases |
| Catalog file | `infectious-and-tropical.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0019632` | `LABEL` | lyme disease | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `A69.2` | header | 00551 | Lyme disease | `EXACT_PREFERRED_NAME` | Lyme Disease |
| `A69.20` | billable | 00552 | Lyme disease, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Lyme Disease |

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

## `nocardiosis` — Nocardiosis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Infectious & Tropical Diseases |
| Catalog file | `infectious-expansion-wave-7.json` |
| Aliases | `pulmonary nocardiosis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0017776` | `LABEL` | nocardiosis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `A43` | header | 00327 | Nocardiosis | `EXACT_PREFERRED_NAME` | Nocardiosis |
| `A43.0` | billable | 00328 | Pulmonary nocardiosis | `EXACT_ALIAS` | pulmonary nocardiosis |
| `A43.9` | billable | 00331 | Nocardiosis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Nocardiosis |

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

## `typhoid-fever` — Typhoid Fever

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Infectious & Tropical Diseases |
| Catalog file | `infectious-and-tropical.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005619` | `LABEL` | typhoid fever | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `A01.0` | header | 00006 | Typhoid fever | `EXACT_PREFERRED_NAME` | Typhoid Fever |
| `A01.00` | billable | 00007 | Typhoid fever, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Typhoid Fever |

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

## `agoraphobia` — Agoraphobia

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Mental Disorders |
| Catalog file | `mental-disorders.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0003709` | `LABEL` | agoraphobia | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `F40.0` | header | 05975 | Agoraphobia | `EXACT_PREFERRED_NAME` | Agoraphobia |
| `F40.00` | billable | 05976 | Agoraphobia, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Agoraphobia |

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

## `anorexia-nervosa` — Anorexia Nervosa

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Mental Disorders |
| Catalog file | `mental-disorders.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005351` | `LABEL` | anorexia nervosa | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `F50.0` | header | 06067 | Anorexia nervosa | `EXACT_PREFERRED_NAME` | Anorexia Nervosa |
| `F50.00` | billable | 06068 | Anorexia nervosa, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Anorexia Nervosa |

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

## `binge-eating-disorder` — Binge Eating Disorder

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Mental Disorders |
| Catalog file | `mental-disorders.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005582` | `LABEL` | binge eating disorder | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `F50.81` | header | 06091 | Binge eating disorder | `EXACT_PREFERRED_NAME` | Binge Eating Disorder |
| `F50.819` | billable | 06097 | Binge eating disorder, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Binge Eating Disorder |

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

## `ptsd` — Post-Traumatic Stress Disorder (PTSD)

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Mental Disorders |
| Catalog file | `mental-disorders.json` |
| Aliases | `post-traumatic stress disorder`, `post traumatic stress disorder`, `ptsd` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005146` | `ALIAS_LABEL` | post-traumatic stress disorder | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `F43.1` | header | 06020 | Post-traumatic stress disorder (PTSD) | `EXACT_PREFERRED_NAME` | Post-Traumatic Stress Disorder (PTSD) |
| `F43.10` | billable | 06021 | Post-traumatic stress disorder, unspecified | `EXACT_ALIAS_UNSPECIFIED` | post-traumatic stress disorder |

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

## `schizophrenia` — Schizophrenia

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Mental Disorders |
| Catalog file | `mental-disorders.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005090` | `LABEL` | schizophrenia | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `F20` | header | 05877 | Schizophrenia | `EXACT_PREFERRED_NAME` | Schizophrenia |
| `F20.9` | billable | 05886 | Schizophrenia, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Schizophrenia |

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

## `gout` — Gout

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Musculoskeletal System |
| Catalog file | `musculoskeletal-expansion-wave-1.json` |
| Aliases | `gouty arthritis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005393` | `LABEL` | gout | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `M10` | header | 17507 | Gout | `EXACT_PREFERRED_NAME` | Gout |
| `M10.9` | billable | 17668 | Gout, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Gout |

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

## `alzheimer-s-disease` — Alzheimer's disease

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Neurological |
| Catalog file | `neurological-expansion-wave-4.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004975` | `EXACT_SYNONYM` | alzheimer's disease | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `G30` | header | 06412 | Alzheimer's disease | `EXACT_PREFERRED_NAME` | Alzheimer's disease |
| `G30.9` | billable | 06416 | Alzheimer's disease, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Alzheimer's disease |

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

## `cerebral-palsy` — cerebral palsy

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Neurological |
| Catalog file | `neurological.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0006497` | `LABEL` | cerebral palsy | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `G80` | header | 06996 | Cerebral palsy | `EXACT_PREFERRED_NAME` | cerebral palsy |
| `G80.9` | billable | 07003 | Cerebral palsy, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | cerebral palsy |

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

## `multiple-sclerosis` — Multiple Sclerosis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Neurological |
| Catalog file | `neurological-expansion-wave-1.json` |
| Aliases | `MS` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005301` | `LABEL` | multiple sclerosis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `G35` | header | 06439 | Multiple sclerosis | `EXACT_PREFERRED_NAME` | Multiple Sclerosis |
| `G35.D` | billable | 06449 | Multiple sclerosis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Multiple Sclerosis |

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

## `chronic-sinusitis` — Chronic Sinusitis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Respiratory System |
| Catalog file | `respiratory.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0006031` | `EXACT_SYNONYM` | chronic sinusitis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `J32` | header | 13506 | Chronic sinusitis | `EXACT_PREFERRED_NAME` | Chronic Sinusitis |
| `J32.9` | billable | 13513 | Chronic sinusitis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Chronic Sinusitis |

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

## `emphysema` — Emphysema

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Respiratory System |
| Catalog file | `respiratory.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004849` | `EXACT_SYNONYM` | emphysema | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `J43` | header | 13583 | Emphysema | `EXACT_PREFERRED_NAME` | Emphysema |
| `J43.9` | billable | 13588 | Emphysema, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Emphysema |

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

## `sarcoidosis` — Sarcoidosis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Respiratory System |
| Catalog file | `respiratory.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0019338` | `LABEL` | sarcoidosis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `D86` | header | 03850 | Sarcoidosis | `EXACT_PREFERRED_NAME` | Sarcoidosis |
| `D86.9` | billable | 03864 | Sarcoidosis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Sarcoidosis |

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

## `acne` — Acne Vulgaris / Acne Conglobata

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Skin Conditions |
| Catalog file | `skin.json` |
| Aliases | `acne conglobata`, `acne vulgaris` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0011438` | `ALIAS_EXACT_SYNONYM` | acne vulgaris | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L70.0` | billable | 15441 | Acne vulgaris | `EXACT_ALIAS` | acne vulgaris |
| `L70.1` | billable | 15442 | Acne conglobata | `EXACT_ALIAS` | acne conglobata |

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

## `alopecia-areata` — Alopecia Areata

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Skin Conditions |
| Catalog file | `skin.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005340` | `LABEL` | alopecia areata | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L63` | header | 15398 | Alopecia areata | `EXACT_PREFERRED_NAME` | Alopecia Areata |
| `L63.9` | billable | 15403 | Alopecia areata, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Alopecia Areata |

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

## `psoriasis` — Psoriasis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Skin Conditions |
| Catalog file | `skin.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005083` | `LABEL` | psoriasis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L40` | header | 15280 | Psoriasis | `EXACT_PREFERRED_NAME` | Psoriasis |
| `L40.9` | billable | 15294 | Psoriasis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Psoriasis |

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

## `irritable-bowel-syndrome` — Irritable Bowel Syndrome (IBS)

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Digestive System |
| Catalog file | `digestive.json` |
| Aliases | `irritable bowel syndrome`, `IBS` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005052` | `ALIAS_LABEL` | irritable bowel syndrome | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `K58` | header | 14522 | Irritable bowel syndrome | `EXACT_ALIAS` | irritable bowel syndrome |
| `K58.9` | billable | 14527 | Irritable bowel syndrome, unspecified | `EXACT_ALIAS_UNSPECIFIED` | irritable bowel syndrome |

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

## `ocd` — Obsessive-Compulsive Disorder (OCD)

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Mental Disorders |
| Catalog file | `mental-disorders.json` |
| Aliases | `obsessive-compulsive disorder` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0008114` | `ALIAS_LABEL` | obsessive-compulsive disorder | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `F42` | header | 06012 | Obsessive-compulsive disorder | `EXACT_ALIAS` | obsessive-compulsive disorder |
| `F42.9` | billable | 06017 | Obsessive-compulsive disorder, unspecified | `EXACT_ALIAS_UNSPECIFIED` | obsessive-compulsive disorder |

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

## `bronchitis` — Bronchitis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Respiratory System |
| Catalog file | `respiratory-expansion-wave-4.json` |
| Aliases | `acute bronchitis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0003781` | `LABEL` | bronchitis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `J20` | header | 13476 | Acute bronchitis | `EXACT_ALIAS` | acute bronchitis |
| `J20.9` | billable | 13486 | Acute bronchitis, unspecified | `EXACT_ALIAS_UNSPECIFIED` | acute bronchitis |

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

## `nasal-valve-collapse` — Nasal valve collapse

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Respiratory System |
| Catalog file | `respiratory-expansion-wave-4.json` |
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
| `J34.82` | header | 13526 | Nasal valve collapse | `EXACT_PREFERRED_NAME` | Nasal valve collapse |
| `J34.829` | billable | 13535 | Nasal valve collapse, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Nasal valve collapse |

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

## `epidermolysis-bullosa-acquired` — Epidermolysis Bullosa (Acquired)

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Skin Conditions |
| Catalog file | `skin-expansion-wave-6.json` |
| Aliases | `acquired epidermolysis bullosa` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0018747` | `ALIAS_LABEL` | acquired epidermolysis bullosa | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L12.3` | header | 15179 | Acquired epidermolysis bullosa | `EXACT_ALIAS` | acquired epidermolysis bullosa |
| `L12.30` | billable | 15180 | Acquired epidermolysis bullosa, unspecified | `EXACT_ALIAS_UNSPECIFIED` | acquired epidermolysis bullosa |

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

## `hypotension` — Hypotension

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Cardiovascular System |
| Catalog file | `cardiovascular-expansion-wave-3.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005468` | `EXACT_SYNONYM` | hypotension | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `I95` | header | 13281 | Hypotension | `EXACT_PREFERRED_NAME` | Hypotension |
| `I95.9` | billable | 13289 | Hypotension, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Hypotension |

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

## `kaposi-s-sarcoma` — Kaposi's sarcoma

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Cardiovascular System |
| Catalog file | `hemic-lymphatic-expansion-wave-6.json` |
| Aliases | `vascular`, `kaposi sarcoma`, `kaposis sarcoma` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005055` | `LABEL` | kaposi's sarcoma | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `C46` | header | 01759 | Kaposi's sarcoma | `EXACT_PREFERRED_NAME` | Kaposi's sarcoma |
| `C46.9` | billable | 01770 | Kaposi's sarcoma, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Kaposi's sarcoma |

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

## `esophagitis` — Esophagitis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Digestive System |
| Catalog file | `digestive-expansion-wave-5.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_ONLY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0001409` | `LABEL` | esophagitis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `K20` | header | 14082 | Esophagitis | `EXACT_PREFERRED_NAME` | Esophagitis |
| `K20.9` | header | 14087 | Esophagitis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Esophagitis |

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

## `microscopic-colitis` — Microscopic colitis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Digestive System |
| Catalog file | `digestive-expansion-wave-5.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0000702` | `LABEL` | microscopic colitis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `K52.83` | header | 14423 | Microscopic colitis | `EXACT_PREFERRED_NAME` | Microscopic colitis |
| `K52.839` | billable | 14427 | Microscopic colitis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Microscopic colitis |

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

## `carcinoid-syndrome` — Carcinoid syndrome

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Endocrine |
| Catalog file | `endocrine-expansion-wave-3.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0100347` | `LABEL` | carcinoid syndrome | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `E34.0` | header | 04654 | Carcinoid syndrome | `EXACT_PREFERRED_NAME` | Carcinoid syndrome |
| `E34.00` | billable | 04655 | Carcinoid syndrome, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Carcinoid syndrome |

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

## `cystitis` — Cystitis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Genitourinary & Gynecological Systems |
| Catalog file | `genitourinary-expansion-wave-5.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_ONLY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0006032` | `LABEL` | cystitis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `N30` | header | 25084 | Cystitis | `EXACT_PREFERRED_NAME` | Cystitis |
| `N30.9` | header | 25103 | Cystitis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Cystitis |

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

## `female-infertility` — Female infertility

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Infectious & Tropical Diseases |
| Catalog file | `infectious-expansion-wave-7.json` |
| Aliases | `infertility, female` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0021124` | `LABEL` | female infertility | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `N97` | header | 25839 | Female infertility | `EXACT_PREFERRED_NAME` | Female infertility |
| `N97.9` | billable | 25844 | Female infertility, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Female infertility |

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

## `leishmaniasis` — Leishmaniasis

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Infectious & Tropical Diseases |
| Catalog file | `infectious-and-tropical.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0011989` | `LABEL` | leishmaniasis | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `B55` | header | 01048 | Leishmaniasis | `EXACT_PREFERRED_NAME` | Leishmaniasis |
| `B55.9` | billable | 01052 | Leishmaniasis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Leishmaniasis |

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

## `bipolar-disorder` — Bipolar Disorder

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Mental Disorders |
| Catalog file | `mental-disorders.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004985` | `LABEL` | bipolar disorder | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `F31` | header | 05909 | Bipolar disorder | `EXACT_PREFERRED_NAME` | Bipolar Disorder |
| `F31.9` | billable | 05942 | Bipolar disorder, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Bipolar Disorder |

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

## `bulimia-nervosa` — Bulimia Nervosa

| Field | Value |
|---|---|
| Tier | `P2-icd10cm-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Mental Disorders |
| Catalog file | `mental-disorders.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_AMBIGUOUS_MULTI_CANDIDATE`, `ICD10CM_HEADER_AND_BILLABLE_MIX`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005452` | `LABEL` | bulimia nervosa | `LEXICAL_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `F50.2` | header | 06083 | Bulimia nervosa | `EXACT_PREFERRED_NAME` | Bulimia Nervosa |
| `F50.20` | billable | 06084 | Bulimia nervosa, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Bulimia Nervosa |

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

