# Phase 1 Step 8 Published Cohort Re-Verification Index

- **Plan:** Phase 1 Step 8
- **Baseline commit:** `08bb2dcce2ed48d3d7448fa533d0608079123b58`
- **Cohort size:** 250 published conditions (358 edges: 337 ASSOCIATION_ONLY, 19 DIRECT_CAUSATION, 2 AGGRAVATION)
- **References:** 380 total (380 verified, 0 unverified; 376 digest-exempted, 0 actionable digest debt)
- **Step 4B regulatory split:** 59 exact label candidates, 191 no exact label candidate
- **Wave bounds:** 17 deterministic re-verification batches (range 10-20; priority WAVE-01=19, WAVE-02=19)
- **Governance posture:** `clinicalApproval: "NOT_GRANTED"`, `terminologyApproval: "NOT_GRANTED"`, `regulatoryApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false` (Git publication is not itself Step 8 evidence sign-off)

## Priority Re-Verification Dossiers (WAVE-01)

| Wave | scf_id | Body System | Edges (Assoc/Direct/Aggrav) | Actionable Digest | Risk Flags |
|---|---|---|---|---:|---|
| `WAVE-02` | `acoustic-neuroma` | Auditory & Special Senses | 1/0/0 | 0 |  |
| `WAVE-02` | `ageusia` | Auditory & Special Senses | 1/0/0 | 0 |  |
| `WAVE-01` | `anal-fistula` | Digestive System | 0/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `ankyloglossia` | Dental & Oral Conditions | 1/0/0 | 0 |  |
| `WAVE-02` | `aphakia` | Auditory & Special Senses | 1/0/0 | 0 |  |
| `WAVE-02` | `atrophic-glossitis` | Dental & Oral Conditions | 1/0/0 | 0 |  |
| `WAVE-02` | `cataracts` | Auditory & Special Senses | 1/0/0 | 0 |  |
| `WAVE-01` | `cauda-equina-syndrome` | Neurological | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `cholesteatoma` | Auditory & Special Senses | 1/0/0 | 0 |  |
| `WAVE-01` | `chronic-liver-disease` | Digestive System | 1/1/0 | 0 | `CRG_GRAPH_ANCHOR_TARGET`, `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `chronic-pyelonephritis` | Genitourinary & Gynecological Systems | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `chronic-sinusitis` | Respiratory System | 0/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `cushings-syndrome` | Endocrine | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `depressive-disorder` | Mental Disorders | 1/1/0 | 0 | `CRG_GRAPH_ANCHOR_TARGET`, `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `diabetic-retinopathy` | Auditory & Special Senses | 1/0/0 | 0 |  |
| `WAVE-02` | `erythroplakia` | Dental & Oral Conditions | 1/0/0 | 0 |  |
| `WAVE-01` | `hyperparathyroidism` | Endocrine | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `hypertension` | Cardiovascular System | 2/2/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `hypertensive-heart-disease` | Cardiovascular System | 0/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `hypogonadism` | Endocrine | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `implantable-cardiac-pacemaker` | Cardiovascular System | 0/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `leukoplakia` | Dental & Oral Conditions | 1/0/0 | 0 |  |
| `WAVE-02` | `maxillofacial-fracture` | Dental & Oral Conditions | 1/0/0 | 0 |  |
| `WAVE-02` | `oral-lichen-planus-lichenoid-lesions` | Dental & Oral Conditions | 1/0/0 | 0 |  |
| `WAVE-02` | `otitis-media` | Auditory & Special Senses | 1/0/0 | 0 |  |
| `WAVE-01` | `ovarian-cancer` | Oncological Conditions | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `periodontal-disease` | Dental & Oral Conditions | 2/0/0 | 0 |  |
| `WAVE-01` | `pituitary-neoplasm` | Endocrine | 0/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `ptosis` | Auditory & Special Senses | 1/0/0 | 0 |  |
| `WAVE-01` | `ptsd` | Mental Disorders | 19/0/1 | 0 | `HAS_AGGRAVATION_EDGE` |
| `WAVE-01` | `pulmonary-hypertension` | Respiratory System | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `retinal-detachment` | Auditory & Special Senses | 1/0/0 | 0 |  |
| `WAVE-02` | `retinal-dystrophy` | Auditory & Special Senses | 1/0/0 | 0 |  |
| `WAVE-01` | `sleep-apnea` | Respiratory System | 1/1/1 | 0 | `HAS_AGGRAVATION_EDGE`, `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `superior-semicircular-canal-dehiscence` | Auditory & Special Senses | 1/0/0 | 0 |  |
| `WAVE-01` | `testicular-cancer` | Oncological Conditions | 1/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-01` | `urethral-stricture` | Genitourinary & Gynecological Systems | 0/1/0 | 0 | `HAS_DIRECT_CAUSATION_EDGE` |
| `WAVE-02` | `uveitis` | Auditory & Special Senses | 2/0/0 | 0 |  |

## Re-Verification Wave Summary

| Wave | Scope | Conditions | Body Systems |
|---|---|---:|---|
| `WAVE-01` | Priority causal/aggravation, actionable-digest & CRG anchor re-verification | 19 | Cardiovascular System, Digestive System, Endocrine, Genitourinary & Gynecological Systems, Mental Disorders, Neurological, Oncological Conditions, Respiratory System |
| `WAVE-02` | Auditory & Special Senses + Dental & Oral Conditions | 19 | Auditory & Special Senses, Dental & Oral Conditions |
| `WAVE-03` | Cardiovascular System | 19 | Cardiovascular System |
| `WAVE-04` | Digestive System (part 1 of 2) | 13 | Digestive System |
| `WAVE-05` | Digestive System (part 2 of 2) | 13 | Digestive System |
| `WAVE-06` | Endocrine | 15 | Endocrine |
| `WAVE-07` | Genitourinary & Gynecological Systems | 12 | Genitourinary & Gynecological Systems |
| `WAVE-08` | Hemic, Lymphatic & Immune Systems | 14 | Hemic, Lymphatic & Immune Systems |
| `WAVE-09` | Infectious & Tropical Diseases | 14 | Infectious & Tropical Diseases |
| `WAVE-10` | Mental Disorders | 16 | Mental Disorders |
| `WAVE-11` | Musculoskeletal System (part 1 of 2) | 13 | Musculoskeletal System |
| `WAVE-12` | Musculoskeletal System (part 2 of 2) | 13 | Musculoskeletal System |
| `WAVE-13` | Neurological (part 1 of 2) | 14 | Neurological |
| `WAVE-14` | Neurological (part 2 of 2) | 13 | Neurological |
| `WAVE-15` | Oncological Conditions | 13 | Oncological Conditions |
| `WAVE-16` | Respiratory System | 15 | Respiratory System |
| `WAVE-17` | Skin Conditions | 15 | Skin Conditions |
