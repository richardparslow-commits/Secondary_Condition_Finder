# Step 7 `WAVE-03` Primary-Source Triage Plan (Auditory & Special Senses, Part 2 of 2)

- **Plan SHA-256:** `543234fd95d598552679168e37d2cc364d761131aa46485a665b7ce36f0d1e62`
- **Scope:** `WAVE03_OFFLINE_PRIMARY_SOURCE_TRIAGE_PLAN_NOT_CLINICAL_VERIFICATION`
- **Coverage:** `8` WAVE-03 conditions (`7` `OUTBOUND_DISCOVERY`, `1` `REOPENING_CHECK`), `25` bounded PubMed/PMC queries.
- **Governance & Isolation:** `clinicalApproval: "NOT_GRANTED"`, `terminologyApproval: "NOT_GRANTED"`, `regulatoryApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false`, `abstractBodiesStored: 0`, zero writes under `data/`.

## WAVE-03 Condition Posture (`8` Conditions)

| `scfId` | Preferred Name | Triage Mode | Prior Deferral | MONDO / ICD-10-CM | Queries |
| --- | --- | --- | --- | --- | ---: |
| `menieres-disease` | Meniere's Disease | `OUTBOUND_DISCOVERY` | — | `NO_EXACT_ONTOLOGY_MATCH` / `UNIQUE_LEXICAL_CANDIDATE_REVIEW` | 4 |
| `night-blindness` | Night blindness | `REOPENING_CHECK` | 2026-09-26 | `UNIQUE_LEXICAL_CANDIDATE_REVIEW` / `UNIQUE_LEXICAL_CANDIDATE_REVIEW` | 1 |
| `noise-induced-hearing-loss` | Noise-Induced Hearing Loss | `OUTBOUND_DISCOVERY` | — | `UNIQUE_LEXICAL_CANDIDATE_REVIEW` / `NO_EXACT_ICD10CM_MATCH` | 4 |
| `nystagmus` | Nystagmus | `OUTBOUND_DISCOVERY` | — | `NO_EXACT_ONTOLOGY_MATCH` / `UNIQUE_LEXICAL_CANDIDATE_REVIEW` | 2 |
| `optic-neuritis` | Optic Neuritis | `OUTBOUND_DISCOVERY` | — | `UNIQUE_LEXICAL_CANDIDATE_REVIEW` / `UNIQUE_LEXICAL_CANDIDATE_REVIEW` | 3 |
| `vestibular-disorder` | Vertigo / Vestibular Disorders | `OUTBOUND_DISCOVERY` | — | `NO_EXACT_ONTOLOGY_MATCH` / `NO_EXACT_ICD10CM_MATCH` | 4 |
| `vestibular-migraine` | Vestibular migraine | `OUTBOUND_DISCOVERY` | — | `NO_EXACT_ONTOLOGY_MATCH` / `NO_EXACT_ICD10CM_MATCH` | 3 |
| `visual-impairment` | Visual Acuity / Field Impairment | `OUTBOUND_DISCOVERY` | — | `NO_EXACT_ONTOLOGY_MATCH` / `NO_EXACT_ICD10CM_MATCH` | 4 |

## Planned Primary-Source Search Matrix (`25` Queries)

| Case | Source (`A`) | Target (`B`) | Mode | Directionality / Scope Trap Guard | Max |
| --- | --- | --- | --- | --- | ---: |
| `W03-01` | `menieres-disease` | `depressive-disorder` | `OUTBOUND_DISCOVERY` | Cross-sectional QoL/DHI correlations without clinical depression diagnosis and reverse-causation psychogenic dizziness. | 8 |
| `W03-02` | `menieres-disease` | `anxiety-disorder` | `OUTBOUND_DISCOVERY` | Bidirectional anxiety-vestibular interaction and anxiety mimicking episodic vertigo. | 8 |
| `W03-03` | `menieres-disease` | `persistent-postural-perceptual-dizziness` | `OUTBOUND_DISCOVERY` | Diagnostic overlap between interictal Meniere's disequilibrium and formal Barany Society PPPD criteria. | 8 |
| `W03-04` | `menieres-disease` | `migraine-headaches` | `OUTBOUND_DISCOVERY` | Diagnostic misclassification with vestibular migraine and bidirectional association (enforce ASSOCIATION_ONLY ceiling unless directional evidence exists). | 8 |
| `W03-05` | `night-blindness` | `depressive-disorder` | `REOPENING_CHECK` | D1 batch-64 MANIFESTATION-IDENTITY / DIRECTION-INVERSION guard (retinitis pigmentosa and vitamin A deficiency are upstream causes). | 8 |
| `W03-06` | `noise-induced-hearing-loss` | `tinnitus` | `OUTBOUND_DISCOVERY` | Evaluate sibling hearing-loss -> tinnitus scope overlap and separate acoustic-trauma NIHL cohorts from general presbycusis. | 8 |
| `W03-07` | `noise-induced-hearing-loss` | `depressive-disorder` | `OUTBOUND_DISCOVERY` | Confounding by general age-related hearing loss (presbycusis), PTSD/combat exposure, and sibling hearing-loss overlap. | 8 |
| `W03-08` | `noise-induced-hearing-loss` | `dementia` | `OUTBOUND_DISCOVERY` | All-cause presbycusis extrapolation (ME-29 scope transfer) and shared aging/vascular confounding. | 8 |
| `W03-09` | `noise-induced-hearing-loss` | `hypertension` | `OUTBOUND_DISCOVERY` | SHARED-EXPOSURE CONFOUNDING: occupational noise directly causes both NIHL and hypertension; NIHL is a dosimeter biomarker unless causal mediation is shown. | 8 |
| `W03-10` | `nystagmus` | `depressive-disorder` | `OUTBOUND_DISCOVERY` | Sign/symptom-identity confounding by underlying MS/cerebellar/stroke etiology or congenital infantile nystagmus. | 8 |
| `W03-11` | `nystagmus` | `dizziness` | `OUTBOUND_DISCOVERY` | CONSTITUTIVE CO-MANIFESTATION: nystagmus and vertigo/dizziness are simultaneous signs of peripheral or central vestibulopathy. | 8 |
| `W03-12` | `optic-neuritis` | `optic-atrophy` | `OUTBOUND_DISCOVERY` | Differentiate post-neuritic optic atrophy from ischemic/compressive/hereditary optic neuropathies and check MS-associated vs. isolated optic neuritis. | 8 |
| `W03-13` | `optic-neuritis` | `depressive-disorder` | `OUTBOUND_DISCOVERY` | Confounding by underlying MS/NMOSD/MOGAD CNS disease and high-dose IV methylprednisolone treatment-state psychiatric effects. | 8 |
| `W03-14` | `optic-neuritis` | `color-blindness` | `OUTBOUND_DISCOVERY` | Distinguish acute transient dyschromatopsia during active inflammation from persistent post-recovery residual color vision loss. | 8 |
| `W03-15` | `vestibular-disorder` | `anxiety-disorder` | `OUTBOUND_DISCOVERY` | Bidirectional anxiety-dizziness comorbidity and umbrella-identity overlap with BPPV/Meniere's/labyrinthitis. | 8 |
| `W03-16` | `vestibular-disorder` | `depressive-disorder` | `OUTBOUND_DISCOVERY` | Cross-sectional screening confounding and umbrella-scope overlap with specific vestibular identities. | 8 |
| `W03-17` | `vestibular-disorder` | `persistent-postural-perceptual-dizziness` | `OUTBOUND_DISCOVERY` | Ensure prospective onset AFTER documented structural vestibular insult rather than primary psychiatric dizziness. | 8 |
| `W03-18` | `vestibular-disorder` | `cognitive-disorder` | `OUTBOUND_DISCOVERY` | Aging and cerebrovascular confounding; separate objective cognitive impairment in bilateral/unilateral vestibulopathy from dementia. | 8 |
| `W03-19` | `vestibular-migraine` | `anxiety-disorder` | `OUTBOUND_DISCOVERY` | Sibling migraine-headaches overlap and bidirectional anxiety-migraine comorbidity. | 8 |
| `W03-20` | `vestibular-migraine` | `depressive-disorder` | `OUTBOUND_DISCOVERY` | Sibling migraine-headaches overlap and cross-sectional psychiatric comorbidity confounding. | 8 |
| `W03-21` | `vestibular-migraine` | `persistent-postural-perceptual-dizziness` | `OUTBOUND_DISCOVERY` | Distinguishing chronic interictal PPPD from frequent episodic vestibular migraine attacks. | 8 |
| `W03-22` | `visual-impairment` | `depressive-disorder` | `OUTBOUND_DISCOVERY` | Umbrella-phenotype overlap with macular-degeneration/glaucoma/cataracts and bidirectional depression->poor eye care. | 10 |
| `W03-23` | `visual-impairment` | `charles-bonnet-syndrome` | `OUTBOUND_DISCOVERY` | Umbrella overlap with macular-degeneration and exclusion of dementia/delirium psychosis mimics. | 8 |
| `W03-24` | `visual-impairment` | `dementia` | `OUTBOUND_DISCOVERY` | Shared aging/vascular confounding and visual-item testing bias (assess ASSOCIATION_ONLY ceiling carefully). | 10 |
| `W03-25` | `visual-impairment` | `insomnia` | `OUTBOUND_DISCOVERY` | Confounding by comorbid depression/aging and scope distinction vs. circadian-rhythm-sleep-wake-phase-disorders. | 8 |

## Reproducible Commands

```sh
python3 scripts/automation/wave03_evidence_triage.py --check
python3 scripts/automation/wave03_evidence_triage.py --fetch-live --out /tmp/scf-wave03-research
python3 -m unittest tests/test_wave03_evidence_triage.py -v
```
