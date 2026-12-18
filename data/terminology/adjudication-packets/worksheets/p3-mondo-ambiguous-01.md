# Terminology adjudication worksheet — p3-mondo-ambiguous-01

Phase 1 Step 4.3 · tier `P3-mondo-ambiguous` · packet 1 of 1 · 37 item(s).

Grounded in `data/terminology/crosswalk/crosswalk-registry.json` (SHA-256 `c3a5f25e86d3b18ec6249ba99c1ad2d64ae7eb3babdba71a1202d772d83ec7a1`);
every candidate on this page is copied verbatim from that registry, and the packet
JSON `data/terminology/adjudication-packets/packets/p3-mondo-ambiguous-01.json` is the machine-readable form of it.

**Nothing on this page is approved.** Terminology approval and clinical approval are
`NOT_GRANTED` for every item, `automatedMedicalApprovals` is `0`, `reviewStatus` is
`TERMINOLOGY_REVIEW_REQUIRED` and `runtimeEligible` is `false`.

## `diabetic-retinopathy` — Diabetic retinopathy

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Auditory & Special Senses |
| Catalog file | `ophthalmologic-expansion-wave-4.json` |
| Aliases | `retinopathy` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005266` | `LABEL` | diabetic retinopathy | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0005283` | `ALIAS_EXACT_SYNONYM` | retinopathy | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `retinal-dystrophy` — Retinal Dystrophy

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Auditory & Special Senses |
| Catalog file | `ophthalmologic-expansion-wave-4.json` |
| Aliases | `retinitis pigmentosa`, `rod-cone dystrophy`, `cone-rod dystrophy` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0015993` | `ALIAS_LABEL` | cone-rod dystrophy | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0019118` | `EXACT_SYNONYM` | retinal dystrophy | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0019200` | `ALIAS_LABEL` | retinitis pigmentosa | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `cardiac-inflammatory-disease` — Pericarditis / Endocarditis / Myocarditis

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Cardiovascular System |
| Catalog file | `cardiovascular.json` |
| Aliases | `endocarditis`, `myocarditis`, `pericarditis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004496` | `ALIAS_LABEL` | myocarditis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0005025` | `ALIAS_LABEL` | endocarditis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0005904` | `ALIAS_LABEL` | pericarditis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `I51.4` | billable | 11950 | Myocarditis, unspecified | `EXACT_ALIAS_UNSPECIFIED` | myocarditis |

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

## `ischemic-heart-disease` — Coronary Artery Disease / Ischemic Heart Disease

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Cardiovascular System |
| Catalog file | `cardiovascular.json` |
| Aliases | `coronary artery disease`, `ischemic heart disease`, `CAD` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (4)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005010` | `ALIAS_EXACT_SYNONYM` | coronary artery disease | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0018922` | `ALIAS_EXACT_SYNONYM` | cad | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0024644` | `ALIAS_EXACT_SYNONYM` | ischemic heart disease | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0100077` | `ALIAS_EXACT_SYNONYM` | cad | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `cholelithiasis` — Cholelithiasis

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Digestive System |
| Catalog file | `digestive-expansion-wave-5.json` |
| Aliases | `gallstones`, `cholelithiasis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_HEADER_ONLY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005346` | `ALIAS_LABEL` | gallstones | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0012672` | `LABEL` | cholelithiasis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `K80` | header | 14747 | Cholelithiasis | `EXACT_PREFERRED_NAME` | Cholelithiasis |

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

## `addisons-disease` — Addison's Disease

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Endocrine |
| Catalog file | `endocrine.json` |
| Aliases | `Primary Adrenal Insufficiency`, `primary adrenal cortical insufficiency`, `primary hypoadrenalism` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0015128` | `ALIAS_LABEL` | primary adrenal insufficiency | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0015129` | `ALIAS_EXACT_SYNONYM` | primary hypoadrenalism | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0100480` | `EXACT_SYNONYM` | addison's disease | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `diabetes-mellitus-type-1` — Diabetes Mellitus Type 1

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Endocrine |
| Catalog file | `endocrine.json` |
| Aliases | `Type 1 Diabetes`, `DM1` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005147` | `ALIAS_EXACT_SYNONYM` | type 1 diabetes | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0008056` | `ALIAS_EXACT_SYNONYM` | dm1 | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `scleroderma` — Scleroderma

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Hemic, Lymphatic & Immune Systems |
| Catalog file | `hemic-lymphatic-expansion-wave-6.json` |
| Aliases | `systemic sclerosis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005100` | `ALIAS_LABEL` | systemic sclerosis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0019340` | `LABEL` | scleroderma | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `M34.9` | billable | 19429 | Systemic sclerosis, unspecified | `EXACT_ALIAS_UNSPECIFIED` | systemic sclerosis |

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

## `depressive-disorder` — Major Depressive Disorder

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Mental Disorders |
| Catalog file | `mental-disorders.json` |
| Aliases | `MDD`, `depression` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0002009` | `LABEL` | major depressive disorder | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0002050` | `ALIAS_EXACT_SYNONYM` | depression | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0016217` | `ALIAS_EXACT_SYNONYM` | mdd | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `F32.A` | billable | 05954 | Depression, unspecified | `EXACT_ALIAS_UNSPECIFIED` | depression |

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

## `colorectal-cancer` — Colon / Rectal Cancer

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Oncological Conditions |
| Catalog file | `oncological.json` |
| Aliases | `colon`, `rectal cancer`, `colon cancer` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0006519` | `ALIAS_LABEL` | rectal cancer | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0021063` | `ALIAS_EXACT_SYNONYM` | colon cancer | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `endometrial-cancer` — Endometrial Cancer

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Oncological Conditions |
| Catalog file | `oncological-expansion-wave-7.json` |
| Aliases | `endometrial carcinoma`, `uterine endometrial cancer` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0002447` | `ALIAS_LABEL` | endometrial carcinoma | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0011962` | `LABEL` | endometrial cancer | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `multiple-myeloma` — Multiple Myeloma

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Oncological Conditions |
| Catalog file | `oncological.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_HEADER_ONLY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0009693` | `EXACT_SYNONYM` | multiple myeloma | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:1013329` | `EXACT_SYNONYM` | multiple myeloma | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `C90.0` | header | 02689 | Multiple myeloma | `EXACT_PREFERRED_NAME` | Multiple Myeloma |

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

## `pneumoconiosis` — Pneumoconiosis (Asbestosis, Silicosis)

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Respiratory System |
| Catalog file | `respiratory.json` |
| Aliases | `asbestosis`, `pneumoconiosis`, `silicosis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005960` | `ALIAS_LABEL` | silicosis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0015926` | `ALIAS_LABEL` | pneumoconiosis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0016466` | `ALIAS_LABEL` | asbestosis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `rheumatoid-arthritis` — Rheumatoid Arthritis

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Musculoskeletal System |
| Catalog file | `musculoskeletal.json` |
| Aliases | `RA` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005272` | `ALIAS_EXACT_SYNONYM` | ra | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0008383` | `LABEL` | rheumatoid arthritis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `M06.9` | billable | 16903 | Rheumatoid arthritis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Rheumatoid Arthritis |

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

## `cauda-equina-syndrome` — Cauda Equina Syndrome

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `published` / `PUBLISHED` |
| Body system | Neurological |
| Catalog file | `neurological-expansion-wave-2.json` |
| Aliases | `CES` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `PUBLISHED_CONDITION_PRIORITY`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005693` | `LABEL` | cauda equina syndrome | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0007276` | `ALIAS_EXACT_SYNONYM` | ces | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `G83.4` | billable | 07054 | Cauda equina syndrome | `EXACT_PREFERRED_NAME` | Cauda Equina Syndrome |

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

## `hearing-loss` — Hearing loss

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Auditory & Special Senses |
| Catalog file | `auditory-and-special-senses.json` |
| Aliases | `sensorineural`, `mixed`, `total`, `sensorineural hearing loss`, `mixed hearing loss`, `total deafness` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005365` | `EXACT_SYNONYM` | hearing loss | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0020678` | `ALIAS_EXACT_SYNONYM` | sensorineural hearing loss | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0044001` | `ALIAS_EXACT_SYNONYM` | mixed hearing loss | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `oral-cancer` — Oral cancer

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Dental & Oral Conditions |
| Catalog file | `dental-oral-expansion-wave-7.json` |
| Aliases | `oral cavity cancer` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005515` | `ALIAS_LABEL` | oral cavity cancer | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0023644` | `EXACT_SYNONYM` | oral cancer | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `hepatic-steatosis` — Hepatic steatosis

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Digestive System |
| Catalog file | `digestive-expansion-wave-5.json` |
| Aliases | `fatty liver`, `nonalcoholic fatty liver disease`, `nafld` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004790` | `ALIAS_EXACT_SYNONYM` | fatty liver | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0013209` | `ALIAS_EXACT_SYNONYM` | nonalcoholic fatty liver disease | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `gastrinoma` — Gastrinoma

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Endocrine |
| Catalog file | `endocrine-expansion-wave-3.json` |
| Aliases | `Zollinger-Ellison syndrome` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0003523` | `EXACT_SYNONYM` | gastrinoma | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0019610` | `ALIAS_LABEL` | zollinger-ellison syndrome | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `multiple-endocrine-neoplasia` — Multiple endocrine neoplasia

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Endocrine |
| Catalog file | `endocrine-expansion-wave-3.json` |
| Aliases | `MEN`, `MEN1`, `MEN2` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0007540` | `ALIAS_EXACT_SYNONYM` | men1 | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0017169` | `LABEL` | multiple endocrine neoplasia | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0019003` | `ALIAS_EXACT_SYNONYM` | men2 | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `nephritis` — Nephritis

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Genitourinary & Gynecological Systems |
| Catalog file | `genitourinary-expansion-wave-5.json` |
| Aliases | `glomerulonephritis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0001166` | `LABEL` | nephritis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0002462` | `ALIAS_LABEL` | glomerulonephritis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `fasciitis` — Fasciitis

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Musculoskeletal System |
| Catalog file | `musculoskeletal-expansion-wave-2.json` |
| Aliases | `necrotizing fasciitis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004830` | `LABEL` | fasciitis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0004835` | `ALIAS_LABEL` | necrotizing fasciitis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `M72.6` | billable | 21483 | Necrotizing fasciitis | `EXACT_ALIAS` | necrotizing fasciitis |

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

## `complex-regional-pain-syndrome` — Complex Regional Pain Syndrome

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Neurological |
| Catalog file | `neurological-expansion-wave-2.json` |
| Aliases | `CRPS`, `reflex sympathetic dystrophy`, `causalgia` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0011441` | `ALIAS_EXACT_SYNONYM` | reflex sympathetic dystrophy | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0019369` | `LABEL` | complex regional pain syndrome | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0020572` | `ALIAS_EXACT_SYNONYM` | causalgia | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `biliary-tract-cancer` — Biliary tract cancer

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Oncological Conditions |
| Catalog file | `oncological-expansion-wave-7.json` |
| Aliases | `bile duct cancer`, `cholangiocarcinoma` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0003059` | `ALIAS_LABEL` | bile duct cancer | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0003060` | `LABEL` | biliary tract cancer | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0019087` | `ALIAS_LABEL` | cholangiocarcinoma | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `brain-cancer` — Brain Cancer / Glioblastoma

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Oncological Conditions |
| Catalog file | `oncological.json` |
| Aliases | `brain cancer`, `glioblastoma` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0001657` | `ALIAS_LABEL` | brain cancer | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0018177` | `ALIAS_LABEL` | glioblastoma | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `broncho-alveolar-carcinoma` — Broncho-alveolar carcinoma

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Oncological Conditions |
| Catalog file | `oncological-expansion-wave-7.json` |
| Aliases | `bronchioloalveolar carcinoma`, `lung adenocarcinoma` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004991` | `ALIAS_EXACT_SYNONYM` | bronchioloalveolar carcinoma | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0005061` | `ALIAS_LABEL` | lung adenocarcinoma | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `pleura-cancer` — Pleura cancer

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Oncological Conditions |
| Catalog file | `oncological-expansion-wave-7.json` |
| Aliases | `pleural mesothelioma`, `pleural cancer` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0003308` | `ALIAS_LABEL` | pleural mesothelioma | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0006294` | `EXACT_SYNONYM` | pleura cancer | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `long-qt-syndrome` — Long QT syndrome

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Cardiovascular System |
| Catalog file | `cardiovascular-expansion-wave-3.json` |
| Aliases | none |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0002442` | `LABEL` | long qt syndrome | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0019171` | `EXACT_SYNONYM` | long qt syndrome | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `I45.81` | billable | 11868 | Long QT syndrome | `EXACT_PREFERRED_NAME` | Long QT syndrome |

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

## `metabolic-syndrome` — Metabolic Syndrome

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Endocrine |
| Catalog file | `endocrine-expansion-wave-3.json` |
| Aliases | `metabolic syndrome x` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0000816` | `EXACT_SYNONYM` | metabolic syndrome | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0011565` | `ALIAS_LABEL` | metabolic syndrome x | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `E88.810` | billable | 05133 | Metabolic syndrome | `EXACT_PREFERRED_NAME` | Metabolic Syndrome |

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

## `cellulitis` — Cellulitis

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `draft` / `DRAFT` |
| Body system | Skin Conditions |
| Catalog file | `skin-expansion-wave-6.json` |
| Aliases | `skin infection` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005230` | `LABEL` | cellulitis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0021201` | `ALIAS_LABEL` | skin infection | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L03.90` | billable | 15135 | Cellulitis, unspecified | `EXACT_PREFERRED_NAME_UNSPECIFIED` | Cellulitis |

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

## `diabetes-mellitus` — Diabetes mellitus

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Endocrine |
| Catalog file | `endocrine-expansion-wave-3.json` |
| Aliases | `secondary diabetes`, `dm` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0005015` | `LABEL` | diabetes mellitus | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0016367` | `ALIAS_EXACT_SYNONYM` | dm | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `varicocele-hydrocele` — Varicocele / Hydrocele

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Genitourinary & Gynecological Systems |
| Catalog file | `genitourinary-expansion-wave-5.json` |
| Aliases | `hydrocele`, `varicocele` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0001498` | `ALIAS_LABEL` | varicocele | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0004920` | `ALIAS_LABEL` | hydrocele | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `N43.3` | billable | 25227 | Hydrocele, unspecified | `EXACT_ALIAS_UNSPECIFIED` | hydrocele |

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

## `systemic-vasculitis` — Systemic vasculitis

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Hemic, Lymphatic & Immune Systems |
| Catalog file | `hemic-lymphatic-expansion-wave-6.json` |
| Aliases | `vasculitis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0018882` | `ALIAS_LABEL` | vasculitis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0800113` | `EXACT_SYNONYM` | systemic vasculitis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `tendinopathy` — Tendinitis / Tendinosis / Tendinopathy

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Musculoskeletal System |
| Catalog file | `musculoskeletal-expansion-wave-1.json` |
| Aliases | `tendinitis`, `tendinosis`, `tendinopathy` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004857` | `ALIAS_LABEL` | tendinitis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0100010` | `ALIAS_EXACT_SYNONYM` | tendinopathy | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0100011` | `ALIAS_LABEL` | tendinosis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `respiratory-cancer` — Lung Cancer / Tracheal Cancer / Bronchial Cancer

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Oncological Conditions |
| Catalog file | `oncological.json` |
| Aliases | `bronchial cancer`, `lung cancer`, `tracheal cancer`, `respiratory cancer`, `bronchogenic carcinoma` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `CROSS_SYSTEM_MATCH_ASYMMETRY`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (3)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0001407` | `ALIAS_LABEL` | tracheal cancer | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0002806` | `ALIAS_LABEL` | bronchogenic carcinoma | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0008903` | `ALIAS_LABEL` | lung cancer | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `NO_EXACT_ICD10CM_MATCH` (0)

No ICD-10-CM candidate.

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

## `laryngitis` — Laryngitis

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Respiratory System |
| Catalog file | `respiratory-expansion-wave-4.json` |
| Aliases | `acute laryngitis` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (2)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0002647` | `LABEL` | laryngitis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0004777` | `ALIAS_LABEL` | acute laryngitis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `J04.0` | billable | 13391 | Acute laryngitis | `EXACT_ALIAS` | acute laryngitis |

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

## `alopecia` — Alopecia

| Field | Value |
|---|---|
| Tier | `P3-mondo-ambiguous` |
| Cohort / publication status | `no_suggestion` / `NOT_AUTHORED` |
| Body system | Skin Conditions |
| Catalog file | `skin-expansion-wave-6.json` |
| Aliases | `androgenetic alopecia`, `alopecia totalis`, `alopecia universalis`, `traction alopecia` |
| VA diagnostic codes | none |
| Quarantined pointer | no |
| Risk flags | `ICD10CM_ALIAS_ONLY_MATCH`, `MONDO_AMBIGUOUS_MULTI_CANDIDATE`, `SNOMED_CT_PENDING_UMLS_INGESTION` |
| Terminology / clinical approval | `NOT_GRANTED` / `NOT_GRANTED` |
| Runtime eligible | `false` |

### MONDO candidates — `AMBIGUOUS_LEXICAL_CANDIDATES` (4)

| Concept id | Match rule | Matched term | Mapping precision |
|---|---|---|---|
| `MONDO:0004907` | `LABEL` | alopecia | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0005339` | `ALIAS_LABEL` | androgenetic alopecia | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0019080` | `ALIAS_LABEL` | alopecia totalis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |
| `MONDO:0800198` | `ALIAS_LABEL` | alopecia universalis | `AMBIGUOUS_CANDIDATE_UNREVIEWED` |

### ICD-10-CM candidates — `UNIQUE_LEXICAL_CANDIDATE_REVIEW` (1)

| Code | Row type | Order # | Official FY 2027 long description | Match rule | Matched term |
|---|---|---|---|---|---|
| `L63.1` | billable | 15400 | Alopecia universalis | `EXACT_ALIAS` | alopecia universalis |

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

