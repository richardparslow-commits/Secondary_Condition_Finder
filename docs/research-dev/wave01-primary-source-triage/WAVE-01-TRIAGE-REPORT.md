# WAVE-01 Primary-Source PubMed/PMC Triage Plan

- **Wave:** `WAVE-01` (7 no-suggestion conditions; read-only companion to sealed Phase 1 Step 7)
- **Plan SHA-256:** `a50d565263521ef6cd68bf66cdef392bcf64f6910344169b6d2468a4173c1185`
- **Planned queries:** `19` (`5` outbound discovery conditions, `2` bounded reopening checks)
- **Governance posture:** `clinicalApproval: "NOT_GRANTED"`, `terminologyApproval: "NOT_GRANTED"`, `regulatoryApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false`, `medgemmaQuarantined: true`
- **Isolation:** Zero writes anywhere under `data/` (preserving `data/conditions/`, `data/knowledge-base/`, `data/research/step7-no-suggestion-cohort/`, and the frozen catalog-admission baseline).

## Condition Summary

| `scfId` | Body System | Mode | Anchor / Flags | Queries | Terminology & Scope Notes |
| --- | --- | --- | --- | ---: | --- |
| `acquired-syndactyly` | Musculoskeletal System | `REOPENING_CHECK` | `NOT_ANCHORED, ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL` | 1 | ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL (Q70/Q70.9 candidate codes are congenital; do not map acquired syndactyly as congenital) |
| `peritoneal-adhesions` | Digestive System | `OUTBOUND_DISCOVERY` | `NOT_ANCHORED` | 3 | NO_EXACT_ONTOLOGY_MATCH (MONDO) and NO_EXACT_ICD10CM_MATCH |
| `proctalgia-fugax` | Digestive System | `REOPENING_CHECK` | `NOT_ANCHORED` | 2 | NO_EXACT_ONTOLOGY_MATCH (MONDO) and NO_EXACT_ICD10CM_MATCH |
| `sarcopenia` | Musculoskeletal System | `OUTBOUND_DISCOVERY` | `ANCHOR_TARGET, CRG_GRAPH_ANCHOR_TARGET` | 3 | NO_EXACT_ONTOLOGY_MATCH (MONDO); unique ICD-10-CM candidate M62.84 |
| `superior-mesenteric-artery-syndrome` | Digestive System | `OUTBOUND_DISCOVERY` | `NOT_ANCHORED` | 3 | Unique MONDO candidate MONDO:0002687; NO_EXACT_ICD10CM_MATCH |
| `tmj-disorder` | Dental & Oral Conditions | `OUTBOUND_DISCOVERY` | `ANCHOR_TARGET, CRG_GRAPH_ANCHOR_TARGET` | 4 | NO_EXACT_ONTOLOGY_MATCH (MONDO); unique ICD-10-CM candidate M26.6; canonical target for quarantined tmj-dysfunction |
| `zenker-s-diverticulum` | Digestive System | `OUTBOUND_DISCOVERY` | `NOT_ANCHORED` | 3 | NO_EXACT_ONTOLOGY_MATCH (MONDO) and NO_EXACT_ICD10CM_MATCH |

## Planned Candidate Directionality Queries (`NOT_ASSESSED`)

| Source (`A`) | Target (`B`) | Target Cohort | Mode | Constitutive Risk | Directionality & Confounding Guard |
| --- | --- | --- | --- | --- | --- |
| `acquired-syndactyly` | `contractures` | `no_suggestion` | `REOPENING_CHECK` | YES | Verify whether cohort-level evidence distinguishes secondary joint contracture from constitutive cicatricial webbing (ME-41); reject surgical case-series-only claims. |
| `peritoneal-adhesions` | `chronic-pelvic-pain-syndrome` | `draft` | `OUTBOUND_DISCOVERY` | no | Separate adhesive pain causation from endometriosis, prior pelvic inflammatory disease, and adhesiolysis trial null findings. |
| `peritoneal-adhesions` | `female-infertility` | `draft` | `OUTBOUND_DISCOVERY` | no | Distinguish postoperative peritoneal adhesion effect from underlying infection, endometriosis, or ovarian pathology. |
| `peritoneal-adhesions` | `short-bowel-syndrome` | `published` | `OUTBOUND_DISCOVERY` | no | Model strictly as treatment/resection-mediated pathway following adhesive small-bowel obstruction; do not merge with non-adhesive ischemia or Crohn resections. |
| `proctalgia-fugax` | `depressive-disorder` | `published` | `REOPENING_CHECK` | no | Reopening check only: require validated-instrument mood cohort quantification; maintain 2026-09-26 deferral if only narrative reviews or case reports exist. |
| `proctalgia-fugax` | `insomnia` | `published` | `REOPENING_CHECK` | no | Reopening check only: separate episodic nocturnal pain awakening from validated secondary chronic insomnia; maintain deferral if unquantified. |
| `sarcopenia` | `depressive-disorder` | `published` | `OUTBOUND_DISCOVERY` | no | Require prospective temporal ordering (baseline sarcopenia -> incident depression) and separate from reverse causation (depression -> sedentary loss) and shared chronic illness. |
| `sarcopenia` | `dysphagia` | `published` | `OUTBOUND_DISCOVERY` | no | Separate whole-body sarcopenia causing swallowing-muscle loss from reverse causation (neurologic/structural dysphagia causing malnutrition and secondary sarcopenia). |
| `sarcopenia` | `osteoporosis` | `published` | `OUTBOUND_DISCOVERY` | no | Distinguish directional mechanical/endocrine muscle-to-bone loss from shared aging, immobility, hypogonadism, and corticosteroid confounding. |
| `superior-mesenteric-artery-syndrome` | `gerd` | `published` | `OUTBOUND_DISCOVERY` | no | Check whether duodenal obstruction cohorts quantify secondary reflux/esophagitis versus isolated case reports or overlapping upper-GI symptoms. |
| `superior-mesenteric-artery-syndrome` | `malnutrition-residuals` | `draft` | `OUTBOUND_DISCOVERY` | no | Explicit reverse-causation guard: separate pre-existing weight loss causing SMA syndrome from duodenal obstruction perpetuating or aggravating malnutrition. |
| `superior-mesenteric-artery-syndrome` | `peptic-ulcer-disease` | `published` | `OUTBOUND_DISCOVERY` | no | Assess whether duodenal stasis cohorts document excess ulcer risk beyond case reports and confounders (NSAIDs, H. pylori). |
| `tmj-disorder` | `insomnia` | `published` | `OUTBOUND_DISCOVERY` | no | Check bidirectional temporal ordering: separate TMD pain causing/aggravating insomnia from poor sleep/bruxism predicting incident TMD. |
| `tmj-disorder` | `migraine-headaches` | `published` | `OUTBOUND_DISCOVERY` | no | Distinguish TMD-driven trigeminal aggravation of migraine frequency from bidirectional comorbidity and shared central sensitization. |
| `tmj-disorder` | `tension-type-headache` | `no_suggestion` | `OUTBOUND_DISCOVERY` | no | Separate ICHD-3 secondary headache attributed to TMD from independent primary tension-type headache comorbidity. |
| `tmj-disorder` | `tinnitus` | `draft` | `OUTBOUND_DISCOVERY` | no | Evaluate somatic-tinnitus causation and TMD-treatment response cohorts while controlling for acoustic trauma and hearing loss. |
| `zenker-s-diverticulum` | `dysphagia` | `published` | `OUTBOUND_DISCOVERY` | YES | Explicit constitutive-proximity screen: determine whether dysphagia is a defining diagnostic symptom of Zenker's diverticulum rather than an independent secondary condition. |
| `zenker-s-diverticulum` | `malnutrition-residuals` | `draft` | `OUTBOUND_DISCOVERY` | no | Verify quantified nutritional-deficiency rates directly attributable to Zenker's pouch obstruction/regurgitation versus age-related frailty. |
| `zenker-s-diverticulum` | `pneumonia-residuals` | `draft` | `OUTBOUND_DISCOVERY` | no | Separate aspiration pneumonia caused by pouch retention/regurgitation from perioperative/endoscopic procedural pneumonia. |

## Reproducible Commands

```sh
# Offline deterministic parity check (zero network calls)
python3 scripts/automation/wave01_evidence_triage.py --check

# Live PubMed + PMC metadata retrieval to /tmp (never writes to data/knowledge-base or step7)
python3 scripts/automation/wave01_evidence_triage.py --fetch-live
python3 scripts/automation/wave01_evidence_triage.py --validate /tmp/scf-wave01-research/wave01-pubmed-retrieval.json
```
