# SCF issue #729 — 15-trial source verification

**Reviewed:** 2026-12-25 · **Historical CI run:** [50460367454](https://github.com/richardparslow-commits/Secondary_Condition_Finder/actions/runs/50460367454) · **Current repository baseline:** `8d0c41a7b44d0cc06c14e6e653cf9b27231288d3`.

**Disposition: no evidence upgrades, clinical approvals, or individual-nexus findings.** The registry’s 15 studies all have posted results, but all are interventional treatment studies rather than designs testing whether a primary condition causes or aggravates a separate condition. Five PTSD treatment records contain measured depression symptoms and match a currently published PTSD→depressive-disorder pathway only as research context; the symptom scales do not establish MDD or causal direction.

## Inventory reconciliation

- Historical full probe: 127 study records, 15 flagged, 321 distinct affected edges across **all 127**. The 15 flagged records actually name **1,619 study-edge occurrences, 249 distinct edges**. The 321 count in the issue is not the number of distinct edges affected by the 15 flagged trials.
- 15/15 current official registry records retrieved by exact NCT ID and date checked; all `hasResults: true`. Registry linked seven PMIDs across six flagged records. Two (both one low-back-pain trial) are actual treatment-result articles; three are protocols, one qualitative adaptation article, one cross-sectional pilot. An independent NCT-ID PubMed search yielded eight records, including two additional SmART-TBI protocol versions and an alcohol-care protocol. This is a bounded indexed search, not a guarantee no other publications exist.
- 5 symptom-context study/pathway pairs (PTSD→depressive-disorder); 1,614 other historical study-edge occurrences are not accepted as directional evidence. This is a disposition of the queue, not 1,614 independently validated negative medical hypotheses. No mapped condition or publication status changed.

## Trial-by-trial verification

| Registry record and posted date | Actual enrollment / study allocation | Posted outcome check | Historical edge count | Disposition |
|---|---|---|---:|---|
| [NCT04207346](https://clinicaltrials.gov/study/NCT04207346) — Transcranial Magnetic Stimulation to Improve Functioning in Veterans With PTSD; 2026-12-10 | 58; randomized | TMS vs sham, PTSD treatment; CAPS mean at 2 weeks 25.23 vs 28.59; QIDS-SR16 10.73 vs 11.23 (descriptive, no posted comparison analysis). | 24 | PTSD-to-depression symptom context only; QIDS is not an incident diagnosis or test of PTSD causing depression. No linked result PMID. |
| [NCT05979844](https://clinicaltrials.gov/study/NCT05979844) — MDMA-assisted Brief Cognitive Behavioral Conjoint Therapy for PTSD; 2026-12-03 | 16; single group | Single-group MDMA/conjoint therapy pilot; clinician-rated PTSD decrease 16.1 in veteran group. Depression, sleep and sexual-functioning endpoints have no posted measurements. | 24 | No pathway support; broad sexual-functioning scale is not erectile dysfunction. PMID 38994348 is a protocol. |
| [NCT05008419](https://clinicaltrials.gov/study/NCT05008419) — Narrative Discourse Treatment Development; 2026-11-27 | 38; randomized | TBI narrative-discourse treatment feasibility; mean attendance 89.48% in treatment group, two dropouts. | 51 | No disease-to-disease causal comparison or separately established secondary diagnosis. PMID 42061839 is a protocol. |
| [NCT06335589](https://clinicaltrials.gov/study/NCT06335589) — Adapting Treatment Delivery to Improve Retention in Evidence-Based PTSD Treatment; 2026-11-27 | 31; randomized | Massed vs usual PTSD therapy; 9 vs 7 treatment completions; PHQ-9 means 9.62 vs 11.6 at post-treatment and 10.8 vs 12 at follow-up. | 44 | PTSD-to-depression symptom context only; engagement and depression symptom scores are not incident MDD or proof of causation. No linked result PMID. |
| [NCT05023317](https://clinicaltrials.gov/study/NCT05023317) — Strengths-based Linkage to Alcohol Care (SLAC) for Hazardous Drinkers in Primary Care; 2026-11-24 | 167; randomized | Alcohol-care linkage intervention; 122 followed at 3 months (62 intervention, 60 control); PHQ-9 means 12.26 vs 12.35 at follow-up. | 62 | Mixed hazardous-drinking population, PTSD and/or depression symptoms, enrollment/fidelity endpoints. Not directional PTSD-to-alcohol or PTSD-to-MDD evidence. PMID 38100057 is qualitative adaptation research; 37592359 is protocol. |
| [NCT04515784](https://clinicaltrials.gov/study/NCT04515784) — Safety Aid Reduction Treatment for PTSD Among Veterans; 2026-10-09 | 45; single group | One-arm safety aid reduction; CAPS-5 mean 27.89 at one-month follow-up; BDI-II means 24.73 after intervention and 30.37 at follow-up. | 44 | PTSD-to-depression symptom context only; no comparator or incident MDD. No linked result PMID. |
| [NCT04118283](https://clinicaltrials.gov/study/NCT04118283) — Assessment and Treatment for Chronic Pain in Veterans With Serious Mental Illness; 2026-10-29 | 47; randomized | Chronic-pain CBT vs health/wellness feasibility trial in serious mental illness; mean sessions 9.2 vs 8.4, with retention and satisfaction as primary outcomes. | 209 | Coexisting illness/pain and treatment feasibility do not distinguish direction or identify specific pain diagnoses. PMID 41535739 is cross-sectional pilot context, not treatment effect or directional nexus. |
| [NCT04407767](https://clinicaltrials.gov/study/NCT04407767) — A Case Formulation Approach to Cognitive Processing Therapy; 2026-10-29 | 194; randomized | Case formulation plus CPT vs CPT; psychosocial functioning mean 33.05 vs 36.17 post-treatment; PHQ-9 means 9.72 vs 11.04 post-treatment. PSQI has no posted measurements. | 206 | PTSD-to-depression symptom context only; no posted sleep results, no insomnia diagnosis, intervention allocated at provider level. No linked result PMID. |
| [NCT04603443](https://clinicaltrials.gov/study/NCT04603443) — SmART-TBI: Supplementation With Amino Acid Rehabilitative Therapy in TBI; 2026-10-01 | 175; randomized | TBI supplement feasibility; satisfaction means 4.2/4.2/4.5/4.5, p=0.163; ISI changes -2.3/-3.4/-0.9/-1.9 (three active groups and placebo), p=0.0947. | 51 | TBI sleep symptom treatment context only; no published TBI-residuals-to-insomnia edge in the current scoped corpus and no test that TBI causes insomnia. PubMed 41523701 and 40061338 are protocol/preprint. |
| [NCT04229134](https://clinicaltrials.gov/study/NCT04229134) — Piloting a Novel Peer Support Pain Self-Management Intervention (Project CONNECT); 2026-09-02 | 4; single group | Single-group musculoskeletal pain peer support, four enrolled; recorded retention 0% at 3 and 6 months. | 168 | Feasibility failure, no evidence of directional relationship or named secondary diagnosis. No linked result PMID. |
| [NCT04651296](https://clinicaltrials.gov/study/NCT04651296) — Compassion Meditation vs. Health Education for Veterans; 2026-09-01 | 142; randomized | Compassion meditation vs health education in chronic pain with psychological comorbidity; BPI pain interference 6.64 vs 7.07, reported p=.220; CGI 4.71 vs 4.69, p=.45. | 191 | Mixed pain/PTSD/depression context; no distinct incident diagnosis or direction. PMID 42179864 is a protocol, not the posted results. |
| [NCT03799562](https://clinicaltrials.gov/study/NCT03799562) — Neurosteroids for Treatment of PTSD in Veterans; 2026-08-26 | 97; randomized | Pregnenolone vs placebo; CAPS change -12.30 vs -11.06; LS difference -1.24, p=.596. Hamilton depression change -3.55 vs -3.07. | 24 | PTSD-to-depression symptom context only; trial compares medication vs placebo, not PTSD exposure vs nonexposure. No linked result PMID. |
| [NCT05286112](https://clinicaltrials.gov/study/NCT05286112) — Mindfulness for Pain and Suicide; 2026-08-25 | 76; randomized | Mindfulness-based cognitive therapy vs health education; acceptability mean 4.7 vs 4.3, depression score 14.6 vs 18.5 at six-month follow-up, no posted analysis. | 168 | Pain/depression/suicidality symptom-treatment context, generic chronic-pain enrollment does not establish specific primary pathology. No linked result PMID. |
| [NCT05427201](https://clinicaltrials.gov/study/NCT05427201) — Repetitive Transcranial Magnetic Stimulation and Acceptance and Commitment Therapy; 2026-07-17 | 31; randomized | rTMS plus ACT vs sham plus ACT; baseline PROMIS pain interference 68.54 vs 66.30; posted mixed-model slopes -0.38 (p=.142) and -0.88 (p=.03); no directional disease effect inferred. | 183 | Pain/depression treatment context; no specific primary condition identified and no causal disease exposure comparison. No linked result PMID. |
| [NCT03127826](https://clinicaltrials.gov/study/NCT03127826) — Validation of the STarT Back Screening Tool in the Military; 2026-06-24 | 290; randomized | Risk-stratified low-back-pain care vs usual care; RMDQ least-squares means 5.14 vs 5.16 at 1 year; no analysis in posted outcome table. | 170 | Existing condition management rather than disease causation. PMIDs 37410465 (primary RCT) and 39842027 (secondary analysis) are genuine results, not directional nexus studies. |

Registry numbers are reproduced as reported, not independently recalculated. Labels, time points, and arm ordering are checked against the JSON. A missing reported result is not a null result. P-values are the registry’s analyses, not proof of disease causation. Enrollment is not the same as analyzed sample.

## Publication verification

| PMID | Verified publication type / relevance |
|---|---|
| [37410465](https://pubmed.ncbi.nlm.nih.gov/37410465/) | Primary low-back-pain risk-stratified-care RCT, NCT03127826 |
| [39842027](https://pubmed.ncbi.nlm.nih.gov/39842027/) | Secondary analysis of that RCT, NCT03127826 |
| [38994348](https://pubmed.ncbi.nlm.nih.gov/38994348/) | MDMA therapy protocol, NCT05979844 |
| [42061839](https://pubmed.ncbi.nlm.nih.gov/42061839/) | TBI discourse intervention protocol, NCT05008419 |
| [42179864](https://pubmed.ncbi.nlm.nih.gov/42179864/) | Compassion training protocol, NCT04651296 |
| [38100057](https://pubmed.ncbi.nlm.nih.gov/38100057/) | Qualitative alcohol-care linkage adaptation, no NCT in indexed record |
| [41535739](https://pubmed.ncbi.nlm.nih.gov/41535739/) | Cross-sectional SMI/pain pilot, no NCT in indexed record |
| [37592359](https://pubmed.ncbi.nlm.nih.gov/37592359/) | Additional alcohol-care protocol, NCT05023317 |
| [41523701](https://pubmed.ncbi.nlm.nih.gov/41523701/) | Additional SmART-TBI protocol, NCT04603443 |
| [40061338](https://pubmed.ncbi.nlm.nih.gov/40061338/) | Additional SmART-TBI protocol preprint, NCT04603443 |

## Engineering findings and recommended remediation

1. The historical cross-reference splits search domains such as `chronic-pain-metabolic-musculoskeletal` and `ptsd-comorbidities` into broad words; then tests any token against free-text rationales and alternative etiologies. A search-topic hit is not an endpoint or an exposure. For example NCT03127826 (low back pain care) and NCT04118283 (pain/serious mental illness) are flagged against abdominal hernia→depressive disorder. Use exact canonical catalog identities and documented exposure/outcome roles for an independently reviewed, directional candidate; broad topics may be search hints only.
2. Load the actual condition catalog by default; the historical artifact reports `catalog.conditionCount=0` because the CLI did not supply the optional catalog. Exact matches or approved curated aliases only; ambiguous generic pain, symptom scores or residuals remain review-only.
3. Separate linked references, protocols, actual outcomes papers, cross-sectional context, and result-publication unknown. ClinicalTrials.gov `RESULT`/`DERIVED` classification or an NCT identifier does not prove a peer-reviewed trial outcome. Keep official posted results distinct from publications.
4. Never call an edge `upgradeable` solely because its current consensus is NOT_ESTABLISHED/ASSOCIATION_ONLY or its citation is unverified. Study design, actual measured outcome, direction and independently verified source relevance must be reviewed; clinical approval stays separate.
5. Report the 15 flagged-study aggregate separately from the 127-record search aggregate; do not silently change medical mappings or the historic evidence ledger. Add negative regression cases for unrelated broad-topic matches, treatment vs etiology, missing measurements, protocol references and reverse-direction confusion.

## Source traceability

All public source JSONs are from `https://clinicaltrials.gov/api/v2/studies/<NCT-ID>`. PubMed exact identifier search and linked PMID retrieval used the NCBI E-utilities API. These source hashes pin the retrieved bytes locally; official registry records can change.

| File | SHA-256 |
|---|---|
| `NCT03127826.json` | `4396f24de003aa673adfc52a7d1447fd14dcdb1a8bec487fbb166fbe10eb823a` |
| `NCT03799562.json` | `03d541f93f2ccb645de9c7f5dec15753e50cd863e0c526933c670185f75ada4c` |
| `NCT04118283.json` | `eb8f2dfac2200e839b4fab3f24a67623a06a701d8eff832d8b607a38d3d53060` |
| `NCT04207346.json` | `b301708ca688370ab1c7b361ffb148709183dda531d3c10bb803ea3fc2aed70a` |
| `NCT04229134.json` | `be41d6336066ca707e33680326f3acf3f496a9834deab4d3504f5fac493b576d` |
| `NCT04407767.json` | `648d982c77c8222eff164ac5cde5394b95cc6990fba402dc43896ba5d0ed9516` |
| `NCT04515784.json` | `adf1928e1f5a1fab3e7227f5d19206ceb1f4577c00d89e70d0c8be5a1829734b` |
| `NCT04603443.json` | `d4cd256990a33ac26bfd94a9e52c264e6fd8cd1bb0b4b3e84297eb590c8a1bc8` |
| `NCT04651296.json` | `31ff46dd3434e2fa70f2309957359436d8b03b215ef6971de8f3bb2b8f986190` |
| `NCT05008419.json` | `785e6a7fc6eab0091299217f93bbc5dd91824e1291de0794a6a0709886534f08` |
| `NCT05023317.json` | `2e3184776b4f960cfb3f5a53f9be1d5ff73e125c1272489efad49e243a6d8190` |
| `NCT05286112.json` | `c117bd9eac59f38f426aa8a061926766efb8813674057e0df58bef0171633ebe` |
| `NCT05427201.json` | `584db7a60e4892854ee21e233c62232278df3fe90c50f267bcaf3739d183b1b9` |
| `NCT05979844.json` | `30842bb24fb4837584764bacb04727c92c8d1691bba08c53029b19ee15865257` |
| `NCT06335589.json` | `2547193bf2e0bfc3654d2a0d3326b979d1fc6cf6b0be40e2e036f7112c2c56a2` |
| `clinical-trials-kb-crossref.json` | `836763e16d402813e758eb64f1aee6410b7cbc0fe2ece91ea8ce260276b63c84` |
| `clinical-trials-manifest.json` | `4403890ee9b5a9021b218925f9e11f5cf99612f85b7dbc039098099351c661fa` |
| `pubmed-linked.xml` | `28f3770bd310447d9f5436d236932db432a8010fbc95815254358485e48d7d23` |
| `pubmed-nct-search.json` | `82e866f303bb7c25427f85f6ba6c7017a05fcbfa820781d01c55fdd1e199a27a` |
| `pubmed-nct-search.xml` | `86cbf71567a14efa6fc125993abcfef2d9b930cbe087efca68267637cd026975` |

No external reviewer contacted, no new paid service, no changes to production, database, clinical approval, or evidence classifications. Issue #729 remains open pending engineering correction and appropriately qualified review.

## Corrective replay (read-only)

The patch replays the exact archived manifest from the linked run: all 127 records and 15 flagged records preserved; actual committed catalog 819 identities, 250 published mappings and 358 published suggestions unchanged. The corrected cross-reference finds five distinct co-listed pairs across all 127, one co-listed pair among the 15 flagged records (NCT04651296, PTSD/depression), five separate source-reviewed depression-symptom context pairs, one flagged study with source-verified results publications (two PMIDs), and **zero evidence-upgrade candidates**. The new co-listed pairs are unordered context in terms of study design; the KB's directed edge is not evidence of direction. The prior 249 flagged and 321 all-study counts measured broad text hits, not comparable evidence links.

The small publication-review registry pins original source hashes for audit traceability and matches a prior review only when NCT ID, first results date, last update date, exact registry condition labels, and linked PMIDs agree. The periodic probe collects metadata, not a fresh results payload, so this is a date/metadata-bound source review, not a byte-level revalidation of the current full registry result. Stale or changed metadata defaults to unverified. The legacy DEV manifest/DB fields `resultPmids`, `untrackedResultPmids`, and review reasons retain wire compatibility and raw registry linkage; the cross-reference and issue queue clearly distinguish independently verified results from unverified links. No DEV write or new approval was performed. Locally: 6 collector/database contract tests, 12 KB cross-reference tests, 153 documentation tests, TypeScript typecheck and diff whitespace validation passed on Node 22.
