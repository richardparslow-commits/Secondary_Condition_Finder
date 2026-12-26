# WAVE-01 Candidate Primary-Source Triage Dossier (Unreviewed)

- **Wave:** `WAVE-01` (`7` no-suggestion conditions, `19` candidate pairs)
- **Dossier SHA-256:** `4ba34d1dfeb48418df11e9f351caf9af54f007b1b920ac2bc47c78e9625c52d6`
- **Pinned Plan SHA-256:** `a50d565263521ef6cd68bf66cdef392bcf64f6910344169b6d2468a4173c1185`
- **Source Live Retrieval SHA-256:** `5415f2eb7721d975abc1f462151d1e570539a32fbb87ae04cabcd79e16ff8585` (`2026-12-26T02:01:22Z`)
- **Reading Queue:** `24` unique prioritized PMIDs (`17` open PMC full-text IDs); `45` unique excluded PMIDs (`3` reverse-direction traps, `21` off-target noise drops)
- **Governance posture:** `clinicalApproval: "NOT_GRANTED"`, `terminologyApproval: "NOT_GRANTED"`, `regulatoryApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false`, `abstractBodiesStored: 0`, `medgemmaQuarantined: true`
- **Isolation:** Zero writes anywhere under `data/` (preserving `data/conditions/`, `data/knowledge-base/`, `data/research/step7-no-suggestion-cohort/`, and the frozen catalog-admission baseline).

## Condition Triage Summary

| `scfId` | Body System | Triage Status | Recommended Disposition | Prioritized PMIDs (PMC) | Excluded PMIDs | Rationale |
| --- | --- | --- | --- | ---: | ---: | --- |
| `acquired-syndactyly` | Musculoskeletal System | `REAFFIRM_DEFERRAL_CANDIDATE` | `DEFER_SCOPE_DISPOSITION` | 0 (0) | 2 | Reopening check returned only two 2008 post-burn surgical reconstruction series without population denominators; ME-41 scar/contracture overlap and Q70/Q70.9 congenital-code alert remain intact. |
| `peritoneal-adhesions` | Digestive System | `ACTIVE_PRIMARY_SOURCE_QUEUE` | `FULL_TEXT_REVIEW_REQUIRED` | 6 (5) | 5 | Open-PMC RCT and systematic reviews identified for chronic pelvic pain and female infertility; adhesive small-bowel obstruction (ASBO) literature confirms short-bowel-syndrome is resection-mediated while standalone ASBO is absent from the catalog. |
| `proctalgia-fugax` | Digestive System | `REAFFIRM_DEFERRAL_CANDIDATE` | `DEFER_INSUFFICIENT_EVIDENCE` | 0 (0) | 3 | Reopening check returned only narrative reviews and one non-specific functional GI sleep paper; zero validated-instrument condition-specific cohorts located to reopen the 2026-09-26 deferral. |
| `sarcopenia` | Musculoskeletal System | `ACTIVE_PRIMARY_SOURCE_QUEUE` | `FULL_TEXT_REVIEW_REQUIRED` | 9 (7) | 7 | CRG anchor target with open-PMC meta-analyses, an observational umbrella review (GRADE low/very low caution), and CHARLS longitudinal/mediation studies across osteoporosis, dysphagia, and depressive symptoms. |
| `superior-mesenteric-artery-syndrome` | Digestive System | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `DEFER_INSUFFICIENT_EVIDENCE` | 2 (1) | 19 | Retrieval across all three targets is dominated by case reports, pediatric or off-target vascular compression series, and reverse-causation weight-loss confounding; retain only two series for optional confirmation before deferral. |
| `tmj-disorder` | Dental & Oral Conditions | `ACTIVE_PRIMARY_SOURCE_QUEUE` | `FULL_TEXT_REVIEW_REQUIRED` | 4 (2) | 7 | CRG anchor target with systematic reviews/meta-analyses for migraine, tinnitus, and tension-type headache; reverse-direction studies (sleep-to-TMD and OPPERA headache-to-TMD) explicitly excluded from outbound claims. |
| `zenker-s-diverticulum` | Digestive System | `ACTIVE_PRIMARY_SOURCE_QUEUE` | `FULL_TEXT_REVIEW_REQUIRED` | 3 (2) | 2 | Open-PMC multicenter weight-loss cohort and comparative/observational aspiration studies queued for malnutrition and pneumonia residuals; dysphagia held as constitutive proximity. |

## Prioritized Primary-Source Full-Text Reading Queue (`fullTextReviewed: false`)

| Source (`A`) | Target (`B`) | Disposition | Priority | PMID | PMCID | Study Design | Review Focus |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `peritoneal-adhesions` | `chronic-pelvic-pain-syndrome` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `24588989` | `PMC3996009` | Randomized Controlled Trial | Check whether laparoscopic adhesiolysis improved chronic pelvic pain versus diagnostic laparoscopy and note incidental-adhesion rates. |
| `peritoneal-adhesions` | `female-infertility` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `32199406` | `PMC7085418` | Meta-Analysis / Systematic Review | Extract fertility and live-birth outcomes separately from anatomical adhesion scores; check underlying gynecologic confounders. |
| `peritoneal-adhesions` | `female-infertility` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `38878233` | `PMC11258159` | Systematic Review | Check 2024 synthesis of postoperative peritoneal adhesions and subsequent subfertility outcomes. |
| `peritoneal-adhesions` | `short-bowel-syndrome` | `CATALOG_GAP_AND_RESECTION_REVIEW` | `P1_NON_PMC` | `30907786` | — | Comparative Database Study | Check statewide ASBO cohort rates of recurrent obstruction and bowel resection. |
| `peritoneal-adhesions` | `short-bowel-syndrome` | `CATALOG_GAP_AND_RESECTION_REVIEW` | `P1_OPEN_PMC` | `30788717` | `PMC6988581` | Systematic Review | Extract surgical bowel-resection frequency in expectant vs. operative ASBO management. |
| `peritoneal-adhesions` | `short-bowel-syndrome` | `CATALOG_GAP_AND_RESECTION_REVIEW` | `P1_OPEN_PMC` | `32252752` | `PMC7137409` | Population-Based Study | Verify population-level resection rates in adhesive small-bowel obstruction and check whether short-bowel-syndrome residuals are quantified. |
| `sarcopenia` | `depressive-disorder` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `38858698` | `PMC11165901` | Observational / Mediation Study | Check study design (cross-sectional vs. longitudinal) and ADL-disability mediation direction. |
| `sarcopenia` | `depressive-disorder` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `41803781` | `PMC13085359` | Longitudinal Cohort (CHARLS) | Verify temporal ordering in full text: confirm whether baseline sarcopenia predicted incident depression or reverse direction was modeled. |
| `sarcopenia` | `depressive-disorder` | `ACTIVE_FULL_TEXT_QUEUE` | `P2_CONFIRMATION_CHECK` | `35122091` | — | Systematic Review | Scope-check sarcopenic obesity restriction; do not extrapolate obese-subgroup effects to general sarcopenia without support. |
| `sarcopenia` | `depressive-disorder` | `ACTIVE_FULL_TEXT_QUEUE` | `P2_CONFIRMATION_CHECK` | `40770131` | — | Longitudinal Trajectory Study (CHARLS) | Scope-check sarcopenic obesity subgroup versus isolated sarcopenia trajectories. |
| `sarcopenia` | `dysphagia` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `32924316` | `PMC7643685` | Umbrella Review of Observational Meta-Analyses | Verify GRADE/AMSTAR ratings (low/very low observational certainty) and extract dysphagia-specific effect size separately from tumor cohorts. |
| `sarcopenia` | `dysphagia` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `35883642` | `PMC9316124` | Meta-Analysis / Systematic Review | Separate cross-sectional prevalence odds from prospective incidence of sarcopenic dysphagia in community-dwelling adults. |
| `sarcopenia` | `osteoporosis` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `34959843` | `PMC8707132` | Meta-Analysis / Systematic Review | Check whether osteoporosis is modeled as a cross-sectional correlate or longitudinal outcome of sarcopenia. |
| `sarcopenia` | `osteoporosis` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `37322416` | `PMC10273636` | Meta-Analysis / Systematic Review | Verify pooled risk-factor adjustments and observational design limits. |
| `sarcopenia` | `osteoporosis` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `38086772` | `PMC10834350` | Meta-Analysis / Systematic Review | Separate co-occurring osteosarcopenia epidemiology from directional causal inference and shared age/steroid confounders. |
| `superior-mesenteric-artery-syndrome` | `gerd` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `P2_CONFIRMATION_CHECK` | `30291587` | — | Single-Institution Prospective Study | Confirm whether secondary GERD/esophagitis incidence is quantified separately from presenting upper-GI symptoms; otherwise defer. |
| `superior-mesenteric-artery-syndrome` | `malnutrition-residuals` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `P2_CONFIRMATION_CHECK` | `24426403` | `PMC3644149` | Observational / Surgical Series | Verify whether post-onset malnutrition residuals are separated from pre-existing weight loss precipitating SMA syndrome; otherwise defer. |
| `tmj-disorder` | `migraine-headaches` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_NON_PMC` | `34649707` | — | Meta-Analysis / Systematic Review | Extract migraine-specific odds ratios and check cross-sectional vs. cohort study mix. |
| `tmj-disorder` | `migraine-headaches` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `41439318` | `PMC12902198` | Meta-Analysis / Systematic Review | Separate TMD -> migraine risk/aggravation estimates from migraine -> TMD and cross-sectional bidirectional comorbidity. |
| `tmj-disorder` | `tension-type-headache` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_NON_PMC` | `34649707` | — | Meta-Analysis / Systematic Review | Extract tension-type headache subgroup estimates separately from ICHD-3 secondary headache attributed to TMD. |
| `tmj-disorder` | `tinnitus` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_NON_PMC` | `30991812` | — | Meta-Analysis / Systematic Review | Check pooled observational association and any TMD-treatment tinnitus-response trials. |
| `tmj-disorder` | `tinnitus` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `30269683` | `PMC6168723` | Meta-Analysis / Systematic Review | Extract TMD-specific tinnitus association estimates separately from cervical spine disorders and check audiologic confounding. |
| `zenker-s-diverticulum` | `malnutrition-residuals` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `42470432` | `PMC13669967` | Multicenter Observational Study | Extract baseline prevalence of unintentional weight loss/malnutrition and note null surgical-outcome finding. |
| `zenker-s-diverticulum` | `pneumonia-residuals` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_NON_PMC` | `28470561` | — | Observational Study | Extract respiratory symptom and aspiration-pneumonia incidence before and after trans-oral septum stapling. |
| `zenker-s-diverticulum` | `pneumonia-residuals` | `ACTIVE_FULL_TEXT_QUEUE` | `P1_OPEN_PMC` | `24990870` | `PMC4273732` | NIH-Supported Comparative Study | Distinguish preoperative aspiration pneumonia rates from procedural complications across endoscopic vs. external approaches. |

## Reverse-Direction Exclusions, Noise Drops & Deferrals

| Source (`A`) | Target (`B`) | Disposition | Excluded PMID | Reason | Note |
| --- | --- | --- | --- | --- | --- |
| `acquired-syndactyly` | `contractures` | `REAFFIRM_DEFER_SCOPE_DISPOSITION` | `21991117` | `CASE_REPORT_OR_SERIES_ONLY` | 2008 post-burn hand surgical reconstruction series; no cohort denominator separating secondary joint contracture from constitutive webbing. |
| `acquired-syndactyly` | `contractures` | `REAFFIRM_DEFER_SCOPE_DISPOSITION` | `21991127` | `CASE_REPORT_OR_SERIES_ONLY` | Companion 2008 post-burn surgical reconstruction series; does not satisfy reopening criteria. |
| `peritoneal-adhesions` | `chronic-pelvic-pain-syndrome` | `ACTIVE_FULL_TEXT_QUEUE` | `10962639` | `CONFOUNDED_PRIMARY_ETIOLOGY` | Surgical management of endometriosis; underlying endometriosis confounds adhesion-specific attribution. |
| `peritoneal-adhesions` | `chronic-pelvic-pain-syndrome` | `ACTIVE_FULL_TEXT_QUEUE` | `24491296` | `CONFOUNDED_PRIMARY_ETIOLOGY` | Ovarian suspension RCT following laparoscopic surgery for endometriosis; primary disease confounds pain attribution. |
| `peritoneal-adhesions` | `short-bowel-syndrome` | `CATALOG_GAP_AND_RESECTION_REVIEW` | `22592734` | `OFF_TARGET_NOISE` | Oral traditional Chinese medication meta-analysis; off-target intervention for short-bowel-syndrome pathway. |
| `peritoneal-adhesions` | `short-bowel-syndrome` | `CATALOG_GAP_AND_RESECTION_REVIEW` | `34739599` | `OFF_TARGET_NOISE` | Internal hernia after gastrectomy for gastric cancer; off-target mechanism. |
| `peritoneal-adhesions` | `short-bowel-syndrome` | `CATALOG_GAP_AND_RESECTION_REVIEW` | `36350946` | `OFF_TARGET_NOISE` | Cardiovascular and mortality outcomes after emergency surgery in kidney failure patients; off-target. |
| `proctalgia-fugax` | `depressive-disorder` | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` | `11394033` | `NARRATIVE_REVIEW_OR_UNQUANTIFIED` | 2001 functional anorectal pain review; no quantified mood outcomes. |
| `proctalgia-fugax` | `depressive-disorder` | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` | `27712641` | `NARRATIVE_REVIEW_OR_UNQUANTIFIED` | General anorectal and pelvic pain review; no proctalgia-fugax-specific quantified mood cohort. |
| `proctalgia-fugax` | `insomnia` | `REAFFIRM_DEFER_INSUFFICIENT_EVIDENCE` | `29316246` | `NARRATIVE_REVIEW_OR_UNQUANTIFIED` | Broad functional gastrointestinal disorder sleep study without proctalgia-fugax-specific chronic insomnia cohort quantification. |
| `sarcopenia` | `depressive-disorder` | `ACTIVE_FULL_TEXT_QUEUE` | `15123757` | `OFF_TARGET_NOISE` | DHEAS effect on skeletal muscle (InCHIANTI); off-target endpoint. |
| `sarcopenia` | `depressive-disorder` | `ACTIVE_FULL_TEXT_QUEUE` | `24886743` | `OFF_TARGET_NOISE` | EWGSOP sarcopenia vs. dynapenia for physical disability; off-target endpoint. |
| `sarcopenia` | `depressive-disorder` | `ACTIVE_FULL_TEXT_QUEUE` | `31526610` | `OFF_TARGET_NOISE` | Rapid sarcopenia measure prognosis in acutely ill older adults; not incident depression. |
| `sarcopenia` | `depressive-disorder` | `ACTIVE_FULL_TEXT_QUEUE` | `35063201` | `OFF_TARGET_NOISE` | Appetite loss, frailty, and psychosocial factors; not sarcopenia-to-depression cohort. |
| `sarcopenia` | `depressive-disorder` | `ACTIVE_FULL_TEXT_QUEUE` | `36413820` | `OFF_TARGET_NOISE` | SARC-F remote questionnaire validation study; not a depression outcome cohort. |
| `sarcopenia` | `depressive-disorder` | `ACTIVE_FULL_TEXT_QUEUE` | `41530483` | `OFF_TARGET_NOISE` | Dementia outcome of sarcopenic obesity; off-target endpoint. |
| `sarcopenia` | `dysphagia` | `ACTIVE_FULL_TEXT_QUEUE` | `39659210` | `OFF_TARGET_NOISE` | Hydration in dementia review; off-target. |
| `superior-mesenteric-artery-syndrome` | `gerd` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `31726254` | `CASE_REPORT_OR_SERIES_ONLY` | Adolescent eating-disorder mimic case report; reverse-causation weight-loss context. |
| `superior-mesenteric-artery-syndrome` | `gerd` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `32983690` | `CASE_REPORT_OR_SERIES_ONLY` | Single case report. |
| `superior-mesenteric-artery-syndrome` | `gerd` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `38605691` | `CASE_REPORT_OR_SERIES_ONLY` | Robotic surgical management case report. |
| `superior-mesenteric-artery-syndrome` | `gerd` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `39140029` | `CASE_REPORT_OR_SERIES_ONLY` | Single case report of SMA-syndrome-induced pancreatitis. |
| `superior-mesenteric-artery-syndrome` | `gerd` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `25868962` | `OFF_TARGET_NOISE` | Acute pancreatitis after Nissen fundoplication case report; off-target. |
| `superior-mesenteric-artery-syndrome` | `malnutrition-residuals` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `32695548` | `CASE_REPORT_OR_SERIES_ONLY` | Systemic sclerosis single case report. |
| `superior-mesenteric-artery-syndrome` | `malnutrition-residuals` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `35047254` | `CASE_REPORT_OR_SERIES_ONLY` | Single case report. |
| `superior-mesenteric-artery-syndrome` | `malnutrition-residuals` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `41181766` | `CASE_REPORT_OR_SERIES_ONLY` | Adolescent triple vascular compression single case report. |
| `superior-mesenteric-artery-syndrome` | `malnutrition-residuals` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `41661164` | `CASE_REPORT_OR_SERIES_ONLY` | Laparoscopic duodenojejunostomy case report. |
| `superior-mesenteric-artery-syndrome` | `malnutrition-residuals` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `22988453` | `OFF_TARGET_NOISE` | Celiac artery compression syndrome, not SMA syndrome. |
| `superior-mesenteric-artery-syndrome` | `malnutrition-residuals` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `29185149` | `OFF_TARGET_NOISE` | Median arcuate ligament syndrome (celiac axis), not SMA syndrome. |
| `superior-mesenteric-artery-syndrome` | `malnutrition-residuals` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `20601910` | `PEDIATRIC_POPULATION_ONLY` | Pediatric idiopathic SMA syndrome series; not adult/veteran cohort evidence. |
| `superior-mesenteric-artery-syndrome` | `peptic-ulcer-disease` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `24349841` | `CASE_REPORT_OR_SERIES_ONLY` | Single case report mimicking gastric outlet obstruction. |
| `superior-mesenteric-artery-syndrome` | `peptic-ulcer-disease` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `32328326` | `CASE_REPORT_OR_SERIES_ONLY` | Acute kidney injury single case report; off-target endpoint. |
| `superior-mesenteric-artery-syndrome` | `peptic-ulcer-disease` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `33655184` | `CASE_REPORT_OR_SERIES_ONLY` | Small case series without controlled ulcer-incidence denominator. |
| `superior-mesenteric-artery-syndrome` | `peptic-ulcer-disease` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `43157817` | `CASE_REPORT_OR_SERIES_ONLY` | Single CT diagnosis case report. |
| `superior-mesenteric-artery-syndrome` | `peptic-ulcer-disease` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `28002540` | `OFF_TARGET_NOISE` | Gallbladder carcinoma causing pyloric-duodenal stenosis; off-target. |
| `superior-mesenteric-artery-syndrome` | `peptic-ulcer-disease` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `37492813` | `OFF_TARGET_NOISE` | Uretero-jejunal fistula case report; off-target. |
| `superior-mesenteric-artery-syndrome` | `peptic-ulcer-disease` | `DEFER_INSUFFICIENT_EVIDENCE_CANDIDATE` | `32629635` | `REVERSE_DIRECTION_ONLY` | Weight loss from fasting in ALS precipitating SMA syndrome (reverse causation) and single case report. |
| `tmj-disorder` | `insomnia` | `HOLD_REVERSE_DIRECTION_ONLY` | `33211331` | `REVERSE_DIRECTION_ONLY` | 2021 systematic review/meta-analysis evaluating sleep dysfunction (PSQI) predicting TMD onset and progression (sleep -> TMD, not TMD -> insomnia). |
| `tmj-disorder` | `migraine-headaches` | `ACTIVE_FULL_TEXT_QUEUE` | `30932866` | `OFF_TARGET_NOISE` | Ecological momentary assessment methodology review; off-target. |
| `tmj-disorder` | `tension-type-headache` | `ACTIVE_FULL_TEXT_QUEUE` | `26313056` | `OFF_TARGET_NOISE` | Chronic pain prevalence in low- and middle-income countries; off-target. |
| `tmj-disorder` | `tension-type-headache` | `ACTIVE_FULL_TEXT_QUEUE` | `27537761` | `OFF_TARGET_NOISE` | Global burden of chronic pain without clear etiology in LMICs; off-target. |
| `tmj-disorder` | `tension-type-headache` | `ACTIVE_FULL_TEXT_QUEUE` | `30782933` | `OFF_TARGET_NOISE` | Child maltreatment and central sensitivity systematic review protocol; off-target. |
| `tmj-disorder` | `tension-type-headache` | `ACTIVE_FULL_TEXT_QUEUE` | `34205244` | `OFF_TARGET_NOISE` | Acceptance and Commitment Therapy systematic review; off-target. |
| `tmj-disorder` | `tension-type-headache` | `ACTIVE_FULL_TEXT_QUEUE` | `27984525` | `REVERSE_DIRECTION_ONLY` | OPPERA prospective cohort tests temporal change in headache predicting first-onset TMD (headache -> TMD, reverse direction). |
| `tmj-disorder` | `tinnitus` | `ACTIVE_FULL_TEXT_QUEUE` | `30932866` | `OFF_TARGET_NOISE` | Ecological momentary assessment methodology review; off-target. |
| `zenker-s-diverticulum` | `dysphagia` | `DEFER_SCOPE_DISPOSITION_CANDIDATE` | `27522437` | `CONSTITUTIVE_PROXIMITY` | Surgical cricopharyngeal bar series treats dysphagia as the index condition presentation. |
| `zenker-s-diverticulum` | `dysphagia` | `DEFER_SCOPE_DISPOSITION_CANDIDATE` | `34495387` | `CONSTITUTIVE_PROXIMITY` | Natural history of cricopharyngeus muscle dysfunction symptomatology confirms dysphagia as presenting symptom. |

## Reproducible Verification Commands

```sh
python3 scripts/automation/wave01_evidence_triage.py --check
python3 scripts/automation/wave01_candidate_dossier.py --check
python3 scripts/automation/wave01_candidate_dossier.py --reconcile-live /tmp/scf-wave01-research/wave01-pubmed-retrieval.json
```
