# Step 7 `WAVE-02` Primary-Source Triage Plan (Auditory & Special Senses, Part 1 of 2)

- **Plan SHA-256:** `6ac7fee91e434ac1b35e1eb61bffe4ab287e1d02bfee0e487924a53ea174b17f`
- **Scope:** `WAVE02_OFFLINE_PRIMARY_SOURCE_TRIAGE_PLAN_NOT_CLINICAL_VERIFICATION`
- **Coverage:** `8` WAVE-02 conditions (`1` `OUTBOUND_DISCOVERY`, `7` `REOPENING_CHECK`), `20` bounded PubMed/PMC queries.
- **Governance & Isolation:** `clinicalApproval: "NOT_GRANTED"`, `terminologyApproval: "NOT_GRANTED"`, `regulatoryApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false`, `abstractBodiesStored: 0`, zero writes under `data/`.

## WAVE-02 Condition Posture (`8` Conditions)

| `scfId` | Preferred Name | Triage Mode | Prior Deferral | MONDO / ICD-10-CM | Queries |
| --- | --- | --- | --- | --- | ---: |
| `anosmia` | Loss of Smell (Anosmia) | `REOPENING_CHECK` | 2026-09-22 | `UNIQUE_LEXICAL_CANDIDATE_REVIEW` / `UNIQUE_LEXICAL_CANDIDATE_REVIEW` | 3 |
| `color-blindness` | Color blindness | `REOPENING_CHECK` | 2026-09-22 | `UNIQUE_LEXICAL_CANDIDATE_REVIEW` / `NO_EXACT_ICD10CM_MATCH` | 1 |
| `diplopia` | Diplopia (Double Vision) | `REOPENING_CHECK` | 2026-09-23 | `NO_EXACT_ONTOLOGY_MATCH` / `UNIQUE_LEXICAL_CANDIDATE_REVIEW` | 3 |
| `iritis` | Iritis | `REOPENING_CHECK` | 2026-09-24 | `UNIQUE_LEXICAL_CANDIDATE_REVIEW` / `NO_EXACT_ICD10CM_MATCH` | 2 |
| `loss-of-auricle` | Loss of auricle | `REOPENING_CHECK` | 2026-09-25 | `NO_EXACT_ONTOLOGY_MATCH` / `NO_EXACT_ICD10CM_MATCH` | 2 |
| `loss-of-eyebrow` | Loss of eyebrow | `REOPENING_CHECK` | 2026-09-25 | `NO_EXACT_ONTOLOGY_MATCH` / `NO_EXACT_ICD10CM_MATCH` | 2 |
| `loss-of-eyelashes` | Loss of eyelashes | `REOPENING_CHECK` | 2026-09-25 | `NO_EXACT_ONTOLOGY_MATCH` / `NO_EXACT_ICD10CM_MATCH` | 2 |
| `macular-degeneration` | Macular Degeneration | `OUTBOUND_DISCOVERY` | — | `UNIQUE_LEXICAL_CANDIDATE_REVIEW` / `NO_EXACT_ICD10CM_MATCH` | 5 |

## Planned Primary-Source Search Matrix (`20` Queries)

| Case | Source (`A`) | Target (`B`) | Mode | Directionality / Scope Trap Guard | Max |
| --- | --- | --- | --- | --- | ---: |
| `W02-01` | `anosmia` | `depressive-disorder` | `REOPENING_CHECK` | Reverse causation (depression lowering olfactory test effort) and cross-sectional comorbidity screening (ME-32 withdrawal basis). | 8 |
| `W02-02` | `anosmia` | `malnutrition-residuals` | `REOPENING_CHECK` | General aging/frailty confounding and non-anosmia-specific olfactory impairment cohorts. | 8 |
| `W02-03` | `anosmia` | `dementia` | `REOPENING_CHECK` | Prodromal reverse causation: olfactory impairment is a hallmark preclinical biomarker of Alzheimer/Parkinson pathology, not a causal driver. | 8 |
| `W02-04` | `color-blindness` | `depressive-disorder` | `REOPENING_CHECK` | Marker-versus-outcome inversion: optic neuropathy, glaucoma, and retinal dystrophies cause acquired dyschromatopsia and separately carry psychiatric morbidity. | 8 |
| `W02-05` | `diplopia` | `depressive-disorder` | `REOPENING_CHECK` | Unquantified QoL commentary (prior batch-23 PMIDs 31584541, 30096086, 21724046) and confounding by primary TBI/stroke/myasthenia. | 8 |
| `W02-06` | `diplopia` | `anxiety-disorder` | `REOPENING_CHECK` | Unquantified QoL surveys and confounding by underlying Graves orbitopathy or cranial neuropathy. | 8 |
| `W02-07` | `diplopia` | `tension-type-headache` | `REOPENING_CHECK` | Shared intracranial etiology (aneurysm, neoplasm, giant cell arteritis, TBI) simultaneously causing both diplopia and headache. | 8 |
| `W02-08` | `iritis` | `corneal-scarring` | `REOPENING_CHECK` | Synonym-scope duplication with published uveitis identity; corticosteroid or surgical-intervention confounding. | 8 |
| `W02-09` | `iritis` | `depressive-disorder` | `REOPENING_CHECK` | Synonym-scope duplication with uveitis and confounding by underlying ankylosing spondylitis or systemic immunosuppressants. | 8 |
| `W02-10` | `loss-of-auricle` | `depressive-disorder` | `REOPENING_CHECK` | Congenital microtia / craniofacial microsomia scope transfer (ME-29) and surgical-reconstruction-only series. | 8 |
| `W02-11` | `loss-of-auricle` | `conductive-hearing-loss` | `REOPENING_CHECK` | Congenital microtia with canal atresia (middle/external canal malformation) rather than isolated acquired pinna loss. | 8 |
| `W02-12` | `loss-of-eyebrow` | `dry-eye-syndrome` | `REOPENING_CHECK` | Upstream madarosis etiology reviews (cause -> eyebrow loss) and purely theoretical protective-function modeling. | 8 |
| `W02-13` | `loss-of-eyebrow` | `depressive-disorder` | `REOPENING_CHECK` | Alopecia-areata and chemotherapy scope transfer (expansion rule 11 / ME-29). | 8 |
| `W02-14` | `loss-of-eyelashes` | `dry-eye-syndrome` | `REOPENING_CHECK` | Eyelash-extension exposure studies (PMID 41637114), upstream blepharitis/rosacea etiology reviews, and aerodynamic modeling without patient cohorts. | 8 |
| `W02-15` | `loss-of-eyelashes` | `keratitis` | `REOPENING_CHECK` | Upstream infectious/inflammatory blepharitis or trichiasis causing both lash loss and keratitis. | 8 |
| `W02-16` | `macular-degeneration` | `depressive-disorder` | `OUTBOUND_DISCOVERY` | Cross-sectional screening confounding by age/comorbidity; confirm baseline depression-free longitudinal cohorts. | 10 |
| `W02-17` | `macular-degeneration` | `anxiety-disorder` | `OUTBOUND_DISCOVERY` | Procedure-specific pre-injection state anxiety versus sustained clinical anxiety disorder. | 10 |
| `W02-18` | `macular-degeneration` | `charles-bonnet-syndrome` | `OUTBOUND_DISCOVERY` | Exclude cognitive-impairment/dementia psychosis mimics without preserved insight. | 10 |
| `W02-19` | `macular-degeneration` | `dementia` | `OUTBOUND_DISCOVERY` | Shared aging, smoking, cardiovascular, and APOE confounding; carefully evaluate whether evidence supports ASSOCIATION_ONLY vs causal pathway. | 10 |
| `W02-20` | `macular-degeneration` | `insomnia` | `OUTBOUND_DISCOVERY` | Reverse/bidirectional sleep-apnea hypoxia hypotheses affecting AMD progression; isolate AMD -> incident insomnia direction. | 10 |

## Reproducible Commands

```sh
python3 scripts/automation/wave02_evidence_triage.py --check
python3 scripts/automation/wave02_evidence_triage.py --fetch-live --out /tmp/scf-wave02-research
python3 -m unittest tests/test_wave02_evidence_triage.py -v
```
