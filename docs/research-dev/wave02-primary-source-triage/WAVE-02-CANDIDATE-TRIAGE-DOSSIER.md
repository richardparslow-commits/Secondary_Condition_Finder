# Step 7 `WAVE-02` Candidate Triage Dossier (Auditory & Special Senses, Part 1 of 2)

- **Dossier SHA-256:** `1f8fdc46092ffe40b0e554afde11b1c27a29cacf7af549c494db1e7d74ca2ba9`
- **Pinned Plan SHA-256:** `6ac7fee91e434ac1b35e1eb61bffe4ab287e1d02bfee0e487924a53ea174b17f`
- **Reconciled Live NCBI Run SHA-256:** `23bd922a100de7f4709ecc3866822a2203e60f7f1ee2536689cf3fb3d2842f0d` (`2026-12-27T02:02:52Z`)
- **Totals:** `8` conditions, `20` cases, `117` retrieved slots (`112` unique PMIDs) -> **`19` unique prioritized PMIDs** (`6` with PMC full text) and **`93` unique excluded PMIDs**.
- **Governance & Isolation:** `clinicalApproval: "NOT_GRANTED"`, `terminologyApproval: "NOT_GRANTED"`, `regulatoryApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false`, `abstractBodiesStored: 0`, zero writes under `data/`.

## Condition-Level Triage Dispositions (`8` Conditions)

| `scfId` | Mode | Triage Status | Recommended Disposition | Rationale |
| --- | --- | --- | --- | --- |
| `anosmia` | `REOPENING_CHECK` | `REAFFIRM_DEFERRAL_CANDIDATE` | `DEFER_INSUFFICIENT_EVIDENCE` | All 24 retained citations across depression, malnutrition, and dementia fail reopening bars (COVID-19 manifestation duplicates, congenital anosmia, retracted PMID 32441370, and prodromal neurodegeneration/aging-olfaction reverse direction); ME-32 and D1 batch-24 deferral stands. |
| `color-blindness` | `REOPENING_CHECK` | `REAFFIRM_DEFERRAL_CANDIDATE` | `DEFER_SCOPE_DISPOSITION` | Zero controlled PubMed hits returned on W02-04; D1 batch-13 deferral (marker-versus-outcome inversion, static congenital X-linked phenotype, and ME-41 overlap on visual-impairment) stands. |
| `diplopia` | `REOPENING_CHECK` | `REAFFIRM_DEFERRAL_CANDIDATE` | `DEFER_INSUFFICIENT_EVIDENCE` | All 24 retained citations across depression, anxiety, and tension-type headache are confounded by upstream etiologies (MG, Graves, TBI, IIH, pituitary apoplexy, SCA), antiepileptic drug AE trials, or surgical QoL; D1 batch-23 symptom-identity deferral stands. |
| `iritis` | `REOPENING_CHECK` | `REAFFIRM_DEFERRAL_CANDIDATE` | `DEFER_SCOPE_DISPOSITION` | D1 batch-49 duplicate-scope deferral relative to published uveitis stands; however, 2 corneal-complication cohorts (PMIDs 26133756, 34780793) are flagged under W02-08 for qualified-human governance review to decide whether corneal scarring belongs on uveitis or a separated iritis identity. |
| `loss-of-auricle` | `REOPENING_CHECK` | `REAFFIRM_DEFERRAL_CANDIDATE` | `DEFER_INSUFFICIENT_EVIDENCE` | No controlled acquired auricular-loss psychiatric or audiometric cohort located (only auricular AVM management and a single canal-stenosis case report); D1 batch-55 deferral stands. |
| `loss-of-eyebrow` | `REOPENING_CHECK` | `REAFFIRM_DEFERRAL_CANDIDATE` | `DEFER_INSUFFICIENT_EVIDENCE` | No controlled acquired eyebrow-loss ocular-surface or psychiatric cohort located (only blepharitis RCT, FFA case report, cosmetic mesotherapy, and surgical reconstruction SOP); D1 batch-55 deferral stands. |
| `loss-of-eyelashes` | `REOPENING_CHECK` | `REAFFIRM_DEFERRAL_CANDIDATE` | `DEFER_INSUFFICIENT_EVIDENCE` | Zero keratitis hits and 8 excluded dry-eye hits (blepharitis/MGD treatments, radiation complications, progeria, single post-COVID pediatric case); D1 batch-56 deferral stands. |
| `macular-degeneration` | `OUTBOUND_DISCOVERY` | `ACTIVE_PRIMARY_SOURCE_QUEUE` | `FULL_TEXT_REVIEW_REQUIRED` | Unscreened WAVE-02 outbound discovery target yielded 17 unique prioritized PMIDs across all 5 planned targets — strongest support for Charles Bonnet syndrome (meta-analysis 31654492 + AMD cohorts) and longitudinal mood/anxiety onset (32179798, 36075924, 32279886), with confounding/directionality gates documented for dementia and insomnia. |

## Case-Level Triage Matrix (`20` Cases)

| Case | Source (`A`) | Target (`B`) | Hits / Retained | Prioritized | Excluded | Disposition |
| --- | --- | --- | ---: | ---: | ---: | --- |
| `W02-01` | `anosmia` | `depressive-disorder` | 40 / 8 | 0 | 8 | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` |
| `W02-02` | `anosmia` | `malnutrition-residuals` | 9 / 8 | 0 | 8 | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` |
| `W02-03` | `anosmia` | `dementia` | 34 / 8 | 0 | 8 | `HOLD_REVERSE_DIRECTION_ONLY` |
| `W02-04` | `color-blindness` | `depressive-disorder` | 0 / 0 | 0 | 0 | `REAFFIRM_DEFER_SCOPE_DISPOSITION` |
| `W02-05` | `diplopia` | `depressive-disorder` | 32 / 8 | 0 | 8 | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` |
| `W02-06` | `diplopia` | `anxiety-disorder` | 12 / 8 | 0 | 8 | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` |
| `W02-07` | `diplopia` | `tension-type-headache` | 85 / 8 | 0 | 8 | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` |
| `W02-08` | `iritis` | `corneal-scarring` | 28 / 8 | 2 | 6 | `DEFER_SCOPE_DISPOSITION_CANDIDATE` |
| `W02-09` | `iritis` | `depressive-disorder` | 2 / 2 | 0 | 2 | `REAFFIRM_DEFER_SCOPE_DISPOSITION` |
| `W02-10` | `loss-of-auricle` | `depressive-disorder` | 1 / 1 | 0 | 1 | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` |
| `W02-11` | `loss-of-auricle` | `conductive-hearing-loss` | 2 / 2 | 0 | 2 | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` |
| `W02-12` | `loss-of-eyebrow` | `dry-eye-syndrome` | 1 / 1 | 0 | 1 | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` |
| `W02-13` | `loss-of-eyebrow` | `depressive-disorder` | 3 / 3 | 0 | 3 | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` |
| `W02-14` | `loss-of-eyelashes` | `dry-eye-syndrome` | 14 / 8 | 0 | 8 | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` |
| `W02-15` | `loss-of-eyelashes` | `keratitis` | 0 / 0 | 0 | 0 | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` |
| `W02-16` | `macular-degeneration` | `depressive-disorder` | 54 / 10 | 3 | 7 | `ACTIVE_FULL_TEXT_QUEUE` |
| `W02-17` | `macular-degeneration` | `anxiety-disorder` | 26 / 10 | 4 | 6 | `ACTIVE_FULL_TEXT_QUEUE` |
| `W02-18` | `macular-degeneration` | `charles-bonnet-syndrome` | 19 / 10 | 4 | 6 | `ACTIVE_FULL_TEXT_QUEUE` |
| `W02-19` | `macular-degeneration` | `dementia` | 53 / 10 | 3 | 7 | `ACTIVE_FULL_TEXT_QUEUE` |
| `W02-20` | `macular-degeneration` | `insomnia` | 4 / 4 | 4 | 0 | `ACTIVE_FULL_TEXT_QUEUE` |

## Prioritized Full-Text Review Queue

| Case | Pair | PMID | PMCID | Year / Journal | Triage Focus |
| --- | --- | --- | --- | --- | --- |
| `W02-08` | `iritis -> corneal-scarring` | `26133756` | `—` | 2016 Jun (Ocular immunology and inflammation) | Compares ocular complications in non-infectious HLA-B27/AS vs. herpetic anterior uveitis; inspect full text for corneal scarring rates only if governance separates iritis from uveitis or routes corneal complications onto uveitis. |
| `W02-08` | `iritis -> corneal-scarring` | `34780793` | `PMC8957566` | 2022 Apr (American journal of ophthalmology) | PMC8957566 (AJO 2022) quantifies corneal endothelial transplantation incidence and risk factors in uveitis; inspect full text for anterior-uveitis subgroup and uveitis-vs-iritis catalog placement. |
| `W02-16` | `macular-degeneration -> depressive-disorder` | `27913556` | `PMC5168634` | 2016 Dec 2 (BMJ open) | PMC5168634 (BMJ Open 2016) systematic review of AMD impact on real-world visual ability and psychosocial outcomes; inspect depression-specific findings alongside W02-17 longitudinal mood cohorts (36075924, 32179798). |
| `W02-16` | `macular-degeneration -> depressive-disorder` | `18497530` | `—` | 2008 (Ophthalmologica. Journal international d'ophtalmologie. International journal of ophthalmology. Zeitschrift fur Augenheilkunde) | Comparative study of psychological and vision-related functional outcomes in subretinal hemorrhage secondary to AMD; inspect validated depression endpoints in full text. |
| `W02-16` | `macular-degeneration -> depressive-disorder` | `32981226` | `—` | 2021 Jun (Acta ophthalmologica) | Cohort quantifying prevalence and risk factors for depressive symptoms in neovascular AMD presenting for anti-VEGF therapy; inspect baseline timing and clinical depression instruments in full text. |
| `W02-17` | `macular-degeneration -> anxiety-disorder` | `32279886` | `—` | 2021 Jan-Feb (Journal of the Academy of Consultation-Liaison Psychiatry) | ELSA-Brasil cross-sectional and longitudinal cohort examining posterior segment eye diseases, common mental disorders, and depression; inspect AMD-stratified anxiety/CMD estimates in full text. |
| `W02-17` | `macular-degeneration -> anxiety-disorder` | `36075924` | `PMC9458640` | 2022 Sep 8 (Scientific reports) | PMC9458640 (Sci Rep 2022) population-based cohort quantifying increased probability of incident mood disorders AFTER AMD diagnosis; inspect anxiety vs. depressive disorder stratification in full text. |
| `W02-17` | `macular-degeneration -> anxiety-disorder` | `32179798` | `PMC7075932` | 2020 Mar 16 (Scientific reports) | PMC7075932 (Sci Rep 2020) European cohort directly quantifying prevalence and NEW ONSET of both depression and anxiety among participants with AMD; high-priority longitudinal evidence for both W02-16 and W02-17. |
| `W02-17` | `macular-degeneration -> anxiety-disorder` | `38718102` | `PMC11543918` | 2025 Feb (Ophthalmic epidemiology) | PMC11543918 (Ophthalmic Epidemiol 2025) examines age-related eye disease and neuropsychiatric outcomes in older adults; inspect AMD-specific anxiety/psychiatric subgroup estimates in full text. |
| `W02-18` | `macular-degeneration -> charles-bonnet-syndrome` | `28829845` | `—` | 2017 Aug 1 (Investigative ophthalmology & visual science) | IOVS 2017 cohort of Charles Bonnet syndrome in neovascular AMD; inspect baseline prevalence and separate AMD deafferentation effect from PPI medication covariate in full text. |
| `W02-18` | `macular-degeneration -> charles-bonnet-syndrome` | `31654492` | `—` | 2020 Mar (Acta ophthalmologica) | Acta Ophthalmol 2020 systematic review and meta-analysis directly quantifying Charles Bonnet syndrome prevalence in AMD; primary anchor candidate for macular-degeneration -> charles-bonnet-syndrome. |
| `W02-18` | `macular-degeneration -> charles-bonnet-syndrome` | `17325191` | `—` | 2007 Mar (Investigative ophthalmology & visual science) | IOVS 2007 cohort quantifying visual loss and Charles Bonnet visual hallucinations specifically in AMD patients; inspect acuity thresholds and insight criteria in full text. |
| `W02-18` | `macular-degeneration -> charles-bonnet-syndrome` | `18569816` | `—` | 2008 May-Jun (Ophthalmic epidemiology) | Ophthalmic Epidemiol 2008 cohort characterizing Charles Bonnet syndrome in end-stage AMD; verify differential exclusion of cognitive/psychotic mimics in full text. |
| `W02-19` | `macular-degeneration -> dementia` | `31712068` | `—` | 2020 Feb (American journal of ophthalmology) | Am J Ophthalmol 2020 retrospective cohort examining AMD and subsequent Alzheimer or Parkinson disease; inspect temporal ordering and vascular/smoking adjustment in full text. |
| `W02-19` | `macular-degeneration -> dementia` | `31000510` | `—` | 2019 Dec (The British journal of ophthalmology) | Br J Ophthalmol 2019 meta-analysis quantifying comorbidity of dementia and AMD; inspect longitudinal vs. cross-sectional pooling and shared vascular confounding (likely ASSOCIATION_ONLY ceiling). |
| `W02-19` | `macular-degeneration -> dementia` | `38718102` | `PMC11543918` | 2025 Feb (Ophthalmic epidemiology) | PMC11543918 (Ophthalmic Epidemiol 2025) neuropsychiatric outcomes in older adults with age-related eye disease; inspect AMD-stratified cognitive/dementia endpoints in full text. |
| `W02-20` | `macular-degeneration -> insomnia` | `31496121` | `—` | 2020 Mar (Acta ophthalmologica) | Acta Ophthalmol 2020 population-based cohort on clinically diagnosed insomnia and AMD; verify whether cohort tracks AMD -> insomnia or insomnia -> incident AMD (reverse direction) in full text. |
| `W02-20` | `macular-degeneration -> insomnia` | `41687120` | `—` | 2026 Jul 1 (Retina (Philadelphia, Pa.)) | Retina 2026 systematic review and meta-analysis of sleep disorders and AMD; full-text verification required to separate AMD -> incident insomnia from reverse sleep-disorder -> AMD direction. |
| `W02-20` | `macular-degeneration -> insomnia` | `40767441` | `PMC12347150` | 2025 Aug 1 (Investigative ophthalmology & visual science) | PMC12347150 (IOVS 2025) longitudinal and mediation analyses of sleep duration/quality and age-related ocular diseases; verify directionality (AMD -> sleep vs. sleep -> AMD) in full text. |
| `W02-20` | `macular-degeneration -> insomnia` | `36054031` | `—` | 2022 Dec (Clinical & experimental ophthalmology) | Clin Exp Ophthalmol 2022 systematic review of AMD and sleep dysfunction; verify directional ordering and circadian/melanopsin vs. sleep-apnea confounding in full text. |

## Reproducible Verification

```sh
python3 scripts/automation/wave02_candidate_dossier.py --check
python3 scripts/automation/wave02_candidate_dossier.py --reconcile-live /tmp/scf-wave02-research/wave02-pubmed-retrieval.json
python3 -m unittest tests/test_wave02_candidate_dossier.py -v
```
