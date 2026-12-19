# Phase 1 Step 8 Published Cohort Re-Verification Index

- **Plan:** Phase 1 Step 8
- **Baseline commit:** `08bb2dcce2ed48d3d7448fa533d0608079123b58`
- **Cohort size:** 250 published conditions (358 edges: 337 ASSOCIATION_ONLY, 19 DIRECT_CAUSATION, 2 AGGRAVATION)
- **References:** 380 total (380 verified, 0 unverified; 376 digest-exempted, 4 actionable digest debt)
- **Step 4B regulatory split:** 59 exact label candidates, 191 no exact label candidate
- **Wave bounds:** 18 deterministic re-verification batches (range 10-20; priority WAVE-01=11, WAVE-02=11)
- **Governance posture:** `clinicalApproval: "NOT_GRANTED"`, `terminologyApproval: "NOT_GRANTED"`, `regulatoryApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false` (Git publication is not itself Step 8 evidence sign-off)

## Priority Re-Verification Dossiers (WAVE-01 & WAVE-02)

| Wave | scf_id | Body System | Edges (Assoc/Direct/Aggrav) | Actionable Digest | Risk Flags |
|---|---|---|---|---:|---|
| `WAVE-01` | `abdominal-hernia` | Digestive System | 1/0/0 | 1 | `ACTIONABLE_CITATION_DIGEST_DEBT` |
| `WAVE-01` | `anal-fistula` | Digestive System | 0/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `cauda-equina-syndrome` | Neurological | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `chronic-liver-disease` | Digestive System | 1/1/0 | 0 | `CRG_GRAPH_ANCHOR_TARGET`, `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `chronic-pyelonephritis` | Genitourinary & Gynecological Systems | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `chronic-sinusitis` | Respiratory System | 0/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `cushings-syndrome` | Endocrine | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `depressive-disorder` | Mental Disorders | 1/1/0 | 0 | `CRG_GRAPH_ANCHOR_TARGET`, `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `hyperparathyroidism` | Endocrine | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `hypertension` | Cardiovascular System | 2/2/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `hypertensive-heart-disease` | Cardiovascular System | 0/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `hypogonadism` | Endocrine | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `implantable-cardiac-pacemaker` | Cardiovascular System | 0/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `ovarian-cancer` | Oncological Conditions | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `pituitary-neoplasm` | Endocrine | 0/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `ptsd` | Mental Disorders | 19/0/1 | 0 | `HAS_AGGRAVATION_EDGE` |
| `WAVE-02` | `pulmonary-hypertension` | Respiratory System | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `rheumatoid-arthritis` | Musculoskeletal System | 2/0/0 | 2 | `ACTIONABLE_CITATION_DIGEST_DEBT` |
| `WAVE-02` | `sleep-apnea` | Respiratory System | 1/1/1 | 0 | `HAS_AGGRAVATION_EDGE`, `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `stomach-cancer` | Oncological Conditions | 1/0/0 | 1 | `ACTIONABLE_CITATION_DIGEST_DEBT` |
| `WAVE-02` | `testicular-cancer` | Oncological Conditions | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `urethral-stricture` | Genitourinary & Gynecological Systems | 0/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |

## Re-Verification Wave Summary

| Wave | Scope | Conditions | Body Systems |
|---|---|---:|---|
| `WAVE-01` | Priority causal/aggravation, actionable-digest & CRG anchor re-verification (part 1 of 2) | 11 | Cardiovascular System, Digestive System, Endocrine, Genitourinary & Gynecological Systems, Mental Disorders, Neurological, Respiratory System |
| `WAVE-02` | Priority causal/aggravation, actionable-digest & CRG anchor re-verification (part 2 of 2) | 11 | Cardiovascular System, Endocrine, Genitourinary & Gynecological Systems, Mental Disorders, Musculoskeletal System, Oncological Conditions, Respiratory System |
| `WAVE-03` | Auditory & Special Senses + Dental & Oral Conditions | 19 | Auditory & Special Senses, Dental & Oral Conditions |
| `WAVE-04` | Cardiovascular System | 19 | Cardiovascular System |
| `WAVE-05` | Digestive System (part 1 of 2) | 13 | Digestive System |
| `WAVE-06` | Digestive System (part 2 of 2) | 12 | Digestive System |
| `WAVE-07` | Endocrine | 15 | Endocrine |
| `WAVE-08` | Genitourinary & Gynecological Systems | 12 | Genitourinary & Gynecological Systems |
| `WAVE-09` | Hemic, Lymphatic & Immune Systems | 14 | Hemic, Lymphatic & Immune Systems |
| `WAVE-10` | Infectious & Tropical Diseases | 14 | Infectious & Tropical Diseases |
| `WAVE-11` | Mental Disorders | 16 | Mental Disorders |
| `WAVE-12` | Musculoskeletal System (part 1 of 2) | 13 | Musculoskeletal System |
| `WAVE-13` | Musculoskeletal System (part 2 of 2) | 12 | Musculoskeletal System |
| `WAVE-14` | Neurological (part 1 of 2) | 14 | Neurological |
| `WAVE-15` | Neurological (part 2 of 2) | 13 | Neurological |
| `WAVE-16` | Oncological Conditions | 12 | Oncological Conditions |
| `WAVE-17` | Respiratory System | 15 | Respiratory System |
| `WAVE-18` | Skin Conditions | 15 | Skin Conditions |
