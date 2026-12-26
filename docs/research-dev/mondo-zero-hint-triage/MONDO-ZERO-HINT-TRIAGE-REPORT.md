# MONDO Zero-Hint Exceptions — Offline Decomposition Triage (`#690` Track C)

- **Triage SHA-256:** `d3ee4042aea9e0863482da43c164e6c30c15d9b1724feaa98c359af8d98bc261`
- **Pinned Sources:** MONDO `v2026-10-06` (`375` identity-review records: `195` with hints, `180` zero-hint); CDC NCHS ICD-10-CM `FY2027` (`98403` order rows, exact normalized `longDescription` matching only).
- **Published Priority Bridge (`68` `NO_EXACT_ONTOLOGY_MATCH`):** `33` zero-hint records decomposed below (`P1_PUBLISHED_ZERO_HINT`) + `35` published records that already carry `>= 1` MONDO lexical hints (`P0_PUBLISHED_WITH_EXISTING_HINTS`).
- **ICD-10-CM Signal Across `180` Zero-Hint Records:** `28` already have crosswalk ICD-10-CM candidates; `3` recover exact FY 2027 ICD-10-CM `longDescription` hits after label decomposition; `0` congenital `Q`-code trap alert(s).
- **Governance & Isolation:** `terminologyApproval: "NOT_GRANTED"`, `clinicalApproval: "NOT_GRANTED"`, `automatedTerminologyMappings: 0`, `runtimeEligible: false`, zero writes under `data/`.

## Bucket Distribution (`180` Zero-Hint Records vs. `33` Published Priority)

| Primary Bucket | All Zero-Hint (`180`) | Published (`33`) | Reviewer Strategy |
| --- | ---: | ---: | --- |
| `ABBREVIATION_OR_LEXICAL_VARIANT` | 2 | 1 | Expand clinical abbreviation or normalize phrasing and re-check against pinned MONDO v2026-10-06. |
| `COMPOUND_SLASH_SPLIT` | 21 | 6 | Split compound '/' label into atomic clinical concepts and adjudicate whether to keep grouped (ICD-10-CM/SNOMED) or map per sub-concept. |
| `EXACT_DISEASE_LEXICAL_GAP_VERIFY_MONDO` | 82 | 4 | Clean disease label with zero MONDO lexical hints; review manually for MONDO synonym, parent class, or legitimate ontology gap. |
| `PARENTHETICAL_SYNONYM_OR_QUALIFIER` | 15 | 5 | Re-query pinned MONDO using stripped parenthetical synonym/base term and verify exact clinical equivalence. |
| `PHENOTYPE_SYMPTOM_OR_NON_MONDO_CLINICAL_CONCEPT` | 13 | 3 | Symptom or phenotype-level concept; verify HPO / SNOMED CT / ICD-10-CM rather than forcing an approximate MONDO disease class. |
| `QUARANTINED_POINTER_DEFER` | 2 | 0 | Hold: quarantined pointer record; resolve canonical target condition instead of independent MONDO mapping. |
| `RESIDUAL_OR_POST_PROCEDURAL_STATE` | 11 | 5 | Post-procedural/residual/device state often lacks a 1:1 MONDO disease class; prefer ICD-10-CM/SNOMED adjudication or map base disease separately. |
| `TRAUMA_AMPUTATION_OR_ANATOMICAL_INJURY` | 34 | 9 | Traumatic injury, amputation, or structural MSK defect; typically outside MONDO disease scope — prioritize ICD-10-CM + SNOMED CT adjudication. |

## Priority Tier `P1` — Published Zero-Hint MONDO Exceptions (`33` Conditions)

| `scfId` | Authored Label | Primary Bucket | Decomposed Sub-Terms | Existing Crosswalk ICD-10-CM | Exact FY27 Sub-Term ICD-10-CM |
| --- | --- | --- | --- | --- | --- |
| `mild-tbi` | Mild Tbi | `ABBREVIATION_OR_LEXICAL_VARIANT` | mild traumatic brain injury | — | — |
| `abdominal-hernia` | Inguinal / Femoral / Ventral Hernia | `COMPOUND_SLASH_SPLIT` | femoral; femoral hernia; inguinal; inguinal hernia; ventral hernia | `K43` | `K40` (inguinal hernia), `K41` (femoral hernia), `K43` (ventral hernia) |
| `achilles-tendinopathy-rupture` | Achilles Tendinopathy / Rupture | `COMPOUND_SLASH_SPLIT` | achilles rupture; achilles tendinopathy; rupture | `M76.6` | — |
| `amputation-or-loss-of-use` | Amputation / Loss of Use of Limbs or Digits | `COMPOUND_SLASH_SPLIT` | amputation; loss of use of limbs or digits | — | — |
| `fecal-incontinence` | Fecal Incontinence / Impairment of Sphincter Control | `COMPOUND_SLASH_SPLIT` | fecal incontinence; impairment of sphincter control | — | `R15` (fecal incontinence) |
| `knee-injury` | Knee Instability / Meniscus Tear | `COMPOUND_SLASH_SPLIT` | knee instability; meniscus tear | — | — |
| `maxillofacial-fracture` | Structural Maxillofacial / Mandibular Fractures | `COMPOUND_SLASH_SPLIT` | mandibular fractures; structural maxillofacial | — | — |
| `abdominal-migraine` | Abdominal migraine | `EXACT_DISEASE_LEXICAL_GAP_VERIFY_MONDO` | — | `G43.D` | — |
| `anal-fissure` | Anal fissure | `EXACT_DISEASE_LEXICAL_GAP_VERIFY_MONDO` | — | `K60.2` | — |
| `autoimmune-metaplastic-atrophic-gastritis` | Autoimmune metaplastic atrophic gastritis | `EXACT_DISEASE_LEXICAL_GAP_VERIFY_MONDO` | — | — | — |
| `campylobacter-jejuni-infection` | Campylobacter Jejuni Infection | `EXACT_DISEASE_LEXICAL_GAP_VERIFY_MONDO` | — | — | — |
| `acl-injury` | Anterior Cruciate Ligament (ACL) Injury | `PARENTHETICAL_SYNONYM_OR_QUALIFIER` | acl; anterior cruciate ligament; anterior cruciate ligament injury | — | — |
| `ageusia` | Loss of Taste (Ageusia) | `PARENTHETICAL_SYNONYM_OR_QUALIFIER` | ageusia; loss of taste | — | — |
| `hypertension` | Hypertensive Vascular Disease (Hypertension) | `PARENTHETICAL_SYNONYM_OR_QUALIFIER` | hypertension; hypertensive vascular disease | — | — |
| `pcl-injury` | Posterior Cruciate Ligament (PCL) Injury | `PARENTHETICAL_SYNONYM_OR_QUALIFIER` | pcl; posterior cruciate ligament; posterior cruciate ligament injury | — | — |
| `skull-fracture-non-basilar-and-basal` | Skull Fracture (Non-basilar and Basal) | `PARENTHETICAL_SYNONYM_OR_QUALIFIER` | basal; non-basilar; non-basilar and basal; skull fracture | — | — |
| `anorgasmia` | Anorgasmia | `PHENOTYPE_SYMPTOM_OR_NON_MONDO_CLINICAL_CONCEPT` | — | — | — |
| `hoarding-disorder` | Hoarding Disorder | `PHENOTYPE_SYMPTOM_OR_NON_MONDO_CLINICAL_CONCEPT` | — | `F42.3` | — |
| `somatic-symptom-disorder` | Somatic Symptom Disorder | `PHENOTYPE_SYMPTOM_OR_NON_MONDO_CLINICAL_CONCEPT` | — | — | — |
| `acne-scarring` | Acne Scarring | `RESIDUAL_OR_POST_PROCEDURAL_STATE` | — | — | — |
| `heart-transplant-residuals` | Heart Transplant Residuals | `RESIDUAL_OR_POST_PROCEDURAL_STATE` | heart transplant | — | — |
| `heart-valve-replacement-residuals` | Heart Valve Replacement Residuals | `RESIDUAL_OR_POST_PROCEDURAL_STATE` | heart valve replacement | — | — |
| `implantable-cardiac-pacemaker` | Implantable Cardiac Pacemaker | `RESIDUAL_OR_POST_PROCEDURAL_STATE` | — | — | — |
| `osteoporosis` | Osteoporosis, Residuals of | `RESIDUAL_OR_POST_PROCEDURAL_STATE` | osteoporosis | — | — |
| `amputation-of-arm` | Amputation of arm | `TRAUMA_AMPUTATION_OR_ANATOMICAL_INJURY` | — | — | — |
| `amputation-of-foot` | Amputation of foot | `TRAUMA_AMPUTATION_OR_ANATOMICAL_INJURY` | — | — | — |
| `amputation-of-hand` | Amputation of hand | `TRAUMA_AMPUTATION_OR_ANATOMICAL_INJURY` | — | — | — |
| `amputation-of-leg` | Amputation of leg | `TRAUMA_AMPUTATION_OR_ANATOMICAL_INJURY` | — | — | — |
| `ankle-disarticulation` | Ankle disarticulation | `TRAUMA_AMPUTATION_OR_ANATOMICAL_INJURY` | — | — | — |
| `burns` | Burns | `TRAUMA_AMPUTATION_OR_ANATOMICAL_INJURY` | — | — | — |
| `cerebral-contusion-diffuse-axonal-injury` | cerebral contusion diffuse axonal injury | `TRAUMA_AMPUTATION_OR_ANATOMICAL_INJURY` | — | — | — |
| `femoroacetabular-impingement` | Femoroacetabular Impingement | `TRAUMA_AMPUTATION_OR_ANATOMICAL_INJURY` | — | — | — |
| `penetrating-head-trauma` | Penetrating Head Trauma | `TRAUMA_AMPUTATION_OR_ANATOMICAL_INJURY` | — | — | — |

## Priority Tier `P0` — Published `NO_EXACT_ONTOLOGY_MATCH` With Existing MONDO Hints (`35` Conditions)

These 35 published conditions already have `>= 1` lexical review hints in `identity-review-candidates.json` and can be adjudicated directly alongside the 33 decomposed zero-hint records above (`33 + 35 = 68`).

| `scfId` | Authored Label | Body System | MONDO Hints | Crosswalk ICD-10-CM Status |
| --- | --- | --- | ---: | --- |
| `adrenal-histoplasmosis` | Adrenal Histoplasmosis | Infectious & Tropical Diseases | 1 | `NO_EXACT_ICD10CM_MATCH` |
| `amebic-liver-abscess` | Amebic Liver Abscess | Infectious & Tropical Diseases | 1 | `UNIQUE_LEXICAL_CANDIDATE_REVIEW` |
| `anal-fistula` | Anal Fistula (Fistula in Ano) | Digestive System | 1 | `NO_EXACT_ICD10CM_MATCH` |
| `anterior-cord-syndrome` | Anterior cord syndrome | Neurological | 1 | `UNIQUE_LEXICAL_CANDIDATE_REVIEW` |
| `anterior-interosseous-nerve-syndrome` | Anterior interosseous nerve syndrome | Musculoskeletal System | 1 | `NO_EXACT_ICD10CM_MATCH` |
| `aphakia` | Aphakia | Auditory & Special Senses | 2 | `UNIQUE_LEXICAL_CANDIDATE_REVIEW` |
| `bladder-cancer` | Bladder Cancer | Oncological Conditions | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `bowen-s-disease` | Bowen's disease | Skin Conditions | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `brain-abscess` | Brain abscess | Neurological | 1 | `NO_EXACT_ICD10CM_MATCH` |
| `brain-tumors` | Brain tumors | Neurological | 1 | `NO_EXACT_ICD10CM_MATCH` |
| `bronchiolitis` | Constrictive / Obliterative Bronchiolitis | Respiratory System | 1 | `NO_EXACT_ICD10CM_MATCH` |
| `cataracts` | Cataracts | Auditory & Special Senses | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `charcot-arthropathy` | Charcot Neuropathic Arthropathy | Musculoskeletal System | 1 | `NO_EXACT_ICD10CM_MATCH` |
| `chronic-liver-disease` | Chronic Liver Disease Without Cirrhosis | Digestive System | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `cirrhosis-of-the-liver` | Cirrhosis of the Liver | Digestive System | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `coarctation-of-the-aorta` | Coarctation of the aorta | Cardiovascular System | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `diabetic-gastroparesis` | Diabetic gastroparesis | Endocrine | 1 | `NO_EXACT_ICD10CM_MATCH` |
| `dysphagia` | Dysphagia | Digestive System | 3 | `AMBIGUOUS_LEXICAL_CANDIDATES` |
| `hepatitis` | Hepatitis A, B, or C | Digestive System | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `hyperpituitarism` | Hyperpituitarism (Prolactin-Secreting Pituitary Dysfunction) | Endocrine | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `hypertrophic-obstructive-cardiomyopathy` | Hypertrophic obstructive cardiomyopathy | Cardiovascular System | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `illness-anxiety-disorder` | Illness Anxiety Disorder | Mental Disorders | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `insulin-resistance-syndrome` | Insulin resistance syndrome | Endocrine | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `kidney-cancer` | Kidney / Renal Cancer | Oncological Conditions | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `lichen-sclerosus` | Lichen sclerosus | Skin Conditions | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `menstrual-disorders` | Menstrual disorders | Genitourinary & Gynecological Systems | 1 | `NO_EXACT_ICD10CM_MATCH` |
| `migraine-headaches` | Migraine Headaches | Neurological | 1 | `NO_EXACT_ICD10CM_MATCH` |
| `nasal-polyps` | Nasal polyps | Respiratory System | 2 | `NO_EXACT_ICD10CM_MATCH` |
| `shigella-or-salmonella` | Shigella / Salmonella Infections | Infectious & Tropical Diseases | 1 | `NO_EXACT_ICD10CM_MATCH` |
| `sjogren-s-syndrome` | Sjogren's syndrome | Hemic, Lymphatic & Immune Systems | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `subdural-hematoma` | Subdural Hematoma | Neurological | 1 | `NO_EXACT_ICD10CM_MATCH` |
| `traumatic-brain-injury-residuals` | Traumatic brain injury residuals | Neurological | 2 | `NO_EXACT_ICD10CM_MATCH` |
| `tuberculosis` | Mycobacterium Tuberculosis | Infectious & Tropical Diseases | 3 | `NO_EXACT_ICD10CM_MATCH` |
| `uterine-fibroids` | Uterine Fibroids | Genitourinary & Gynecological Systems | 1 | `NO_EXACT_ICD10CM_MATCH` |
| `varicose-veins` | Varicose Veins | Cardiovascular System | 1 | `NO_EXACT_ICD10CM_MATCH` |

## Reproducible Offline Verification

```sh
node scripts/automation/mondo-zero-hint-classifier.mjs --check
node --test tests/mondo-zero-hint-classifier.test.mjs
```
