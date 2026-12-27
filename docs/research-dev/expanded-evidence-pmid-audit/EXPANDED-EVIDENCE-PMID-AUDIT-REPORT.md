# Expanded Evidence PMID Audit

Deterministic offline audit of PMID dependencies for P2 draft-remainder citation-debt edges.
This artifact is not clinical approval or a verification decision.

## Governance Locks

- Clinical approval: `NOT_GRANTED`
- Terminology approval: `NOT_GRANTED`
- Regulatory approval: `NOT_GRANTED`
- Automated medical approvals: `0`
- Runtime eligible: `false`
- Data tree untouched: `true`

## Coverage

- P2 edges: 480
- Edges with PMIDs: 480
- Unique PMIDs: 1062
- PMID-to-edge dependencies: 1238
- Distinct source-target edge pairs: 480
- Master-source matches: 1062
- Citation-decay review-input matches: 2
- Citation-decay probe matches: 1
- Citation-decay disposition register problems: 0
- Citation-decay dispositions status: `OFFLINE_RECONCILIATION_PASS`
- Citation-decay review-input status: `PREPARED_UNREVIEWED`
- Citation-decay evidence status: `UNREVIEWED_EVIDENCE_ONLY`
- Batch coverage: `BATCH-01`, `BATCH-02`, `BATCH-03`, `BATCH-04`, `BATCH-05`, `BATCH-06`, `BATCH-07`, `BATCH-08`, `BATCH-09`

## Input SHA-256

| Input | SHA-256 |
| --- | --- |
| `docs/research-dev/expanded-evidence-triage/expanded-evidence-triage.json` | `7948238304caa57a3bb19c09ab5dd9acdd4f369ec2d31af09f3798e13af04f83` |
| `data/evidence/master-sources.json` | `c0ee2ef3166a8255860faa11b9f076991d8cd6e9afb6ee8971025114e03c8ae4` |
| `docs/citation-decay-518-dispositions-2026-12-19.json` | `780ec201cd56bd25fc2a5856b727bde2edae811799d2977804b1a08cd6f849e3` |
| `docs/citation-decay-518-review-inputs.json` | `55fb4f062236b39f4b1b2f75d1e0547a56a88328b63eabef13d52fe402a98a6a` |
| `docs/citation-decay-518-evidence-2026-11-09.json` | `301d535318f44e5e588665e6bc9690ced6ed9abf1cce1b4a758f553de36b55b1` |

## Ranked PMID Verification Targets

Sorted by descending dependent P2 edge count, then ascending numeric PMID. `NOT_IN_DECAY_518` means no per-PMID record was found in the cited review/probe inputs.

| Rank | PMID | P2 edges | Dependent edge pairs | Batches | Body systems | Master-source IDs | Decay review status | Probe outcomes |
| ---: | ---: | ---: | --- | --- | --- | --- | --- | --- |
| 1 | 27926760 | 4 | episcleritis->insomnia; episcleritis->unexplained-chronic-pain; erythromelalgia->insomnia; erythromelalgia->unexplained-chronic-pain | BATCH-03 | Auditory & Special Senses, Cardiovascular System, Hemic, Lymphatic & Immune Systems, Mental Disorders | pmid-27926760 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 2 | 32347918 | 4 | myopia->cataracts; myopia->glaucoma; myopia->macular-degeneration; myopia->retinal-detachment | BATCH-06 | Auditory & Special Senses | pmid-32347918 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 3 | 34979093 | 4 | nephrosis->cerebrovascular-accident-stroke-residuals; nephrosis->deep-vein-thrombosis; nephrosis->myocardial-infarction; nephrosis->pulmonary-embolism | BATCH-06 | Cardiovascular System, Genitourinary & Gynecological Systems, Neurological | pmid-34979093 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 4 | 37364616 | 4 | episcleritis->insomnia; episcleritis->unexplained-chronic-pain; erythromelalgia->insomnia; erythromelalgia->unexplained-chronic-pain | BATCH-03 | Auditory & Special Senses, Cardiovascular System, Hemic, Lymphatic & Immune Systems, Mental Disorders | pmid-37364616 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 5 | 41555208 | 4 | aphonia->anxiety-disorder; aphonia->depressive-disorder; spasmodic-dysphonia->anxiety-disorder; spasmodic-dysphonia->depressive-disorder | BATCH-01, BATCH-08 | Mental Disorders, Respiratory System | pmid-41555208 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 6 | 10544999 | 3 | sleep-related-eating-disorder->anxiety-disorder; sleep-terror-disorder->depressive-disorder; sleepwalking-disorder->anxiety-disorder | BATCH-08 | Mental Disorders | pmid-10544999 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 7 | 26304054 | 3 | scleredema->diabetes-mellitus; scleredema->interstitial-lung-disease; scleredema->multiple-myeloma | BATCH-08 | Endocrine, Oncological Conditions, Respiratory System | pmid-26304054 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 8 | 32340774 | 3 | microscopic-polyangiitis->chronic-kidney-disease; microscopic-polyangiitis->interstitial-lung-disease; microscopic-polyangiitis->peripheral-neuropathy | BATCH-05 | Genitourinary & Gynecological Systems, Neurological, Respiratory System | pmid-32340774 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 9 | 32896094 | 3 | elbow-disarticulation->phantom-limb-pain; shoulder-disarticulation->amputation-or-loss-of-use; shoulder-disarticulation->phantom-limb-pain | BATCH-03, BATCH-08 | Musculoskeletal System, Neurological | pmid-32896094 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 10 | 33675326 | 3 | dermatitis->anxiety-disorder; dermatitis->depressive-disorder; dermatitis->insomnia | BATCH-03 | Mental Disorders, Skin Conditions | pmid-33675326 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 11 | 33728815 | 3 | scleritis->rheumatoid-arthritis; scleritis->systemic-lupus-erythematosus; scleritis->uveitis | BATCH-08 | Auditory & Special Senses, Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-33728815 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 12 | 34583023 | 3 | elbow-disarticulation->phantom-limb-pain; hemipelvectomy->phantom-limb-pain; shoulder-disarticulation->phantom-limb-pain | BATCH-03, BATCH-04, BATCH-08 | Musculoskeletal System, Neurological | pmid-34583023 | pubmed-article-html-bot-challenge:pending-qualified-human | NOT_IN_DECAY_518 |
| 13 | 36791365 | 3 | cyclic-vomiting-syndrome->depressive-disorder; cyclic-vomiting-syndrome->esophagitis; cyclic-vomiting-syndrome->migraine-headaches | BATCH-02 | Digestive System, Mental Disorders, Neurological | pmid-36791365 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 14 | 38837232 | 3 | salivary-gland-cancer->depressive-disorder; salivary-gland-cancer->dysphagia; salivary-gland-cancer->xerostomia | BATCH-08 | Dental & Oral Conditions, Digestive System, Mental Disorders, Oncological Conditions | pmid-38837232 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 15 | 38905553 | 3 | mucocele->sialadenitis; salivary-gland-cancer->xerostomia; sialolithiasis->sialadenitis | BATCH-06, BATCH-08 | Dental & Oral Conditions, Oncological Conditions | pmid-38905553 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 16 | 40223700 | 3 | cyclic-vomiting-syndrome->depressive-disorder; cyclic-vomiting-syndrome->esophagitis; cyclic-vomiting-syndrome->migraine-headaches | BATCH-02 | Digestive System, Mental Disorders, Neurological | pmid-40223700 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 17 | 40439955 | 3 | prurigo-nodularis->anxiety-disorder; prurigo-nodularis->depressive-disorder; prurigo-nodularis->insomnia | BATCH-07 | Mental Disorders, Skin Conditions | pmid-40439955 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 18 | 40607214 | 3 | multiple-endocrine-neoplasia->hyperparathyroidism; multiple-endocrine-neoplasia->insulinoma; multiple-endocrine-neoplasia->pituitary-neoplasm | BATCH-06 | Endocrine | pmid-40607214 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 19 | 40947069 | 3 | prurigo-nodularis->anxiety-disorder; prurigo-nodularis->depressive-disorder; prurigo-nodularis->insomnia | BATCH-07 | Mental Disorders, Skin Conditions | pmid-40947069 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 20 | 41657358 | 3 | normal-pressure-hydrocephalus->anxiety-disorder; normal-pressure-hydrocephalus->apathy; normal-pressure-hydrocephalus->depressive-disorder | BATCH-06 | Mental Disorders, Neurological | pmid-41657358 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 21 | 41834593 | 3 | multiple-endocrine-neoplasia->gastrinoma; multiple-endocrine-neoplasia->hyperparathyroidism; multiple-endocrine-neoplasia->pituitary-neoplasm | BATCH-06 | Endocrine | pmid-41834593 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 22 | 41914550 | 3 | oral-cancer->ageusia; oral-cancer->oral-candidiasis; stomatitis->dysphagia | BATCH-06, BATCH-08 | Auditory & Special Senses, Dental & Oral Conditions, Digestive System | pmid-41914550 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 23 | 42268441 | 3 | dizziness->anxiety-disorder; persistent-postural-perceptual-dizziness->anxiety-disorder; persistent-postural-perceptual-dizziness->depressive-disorder | BATCH-03, BATCH-07 | Auditory & Special Senses, Mental Disorders | pmid-42268441 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 24 | 42339155 | 3 | liver-abscess->brain-abscess; liver-abscess->meningitis; liver-abscess->visual-impairment | BATCH-05 | Auditory & Special Senses, Digestive System, Neurological | pmid-42339155 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 25 | 7773510 | 2 | lipoid-pneumonia->bronchiectasis; lipoid-pneumonia->pulmonary-fibrosis | BATCH-05 | Respiratory System | pmid-7773510 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 26 | 8434252 | 2 | erythropoietic-protoporphyria->cholelithiasis; erythropoietic-protoporphyria->chronic-liver-disease | BATCH-03 | Digestive System, Skin Conditions | pmid-8434252 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 27 | 10616953 | 2 | sleep-related-eating-disorder->anxiety-disorder; sleep-related-eating-disorder->depressive-disorder | BATCH-08 | Mental Disorders | pmid-10616953 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 28 | 14524401 | 2 | dermatitis->cellulitis; dermatitis->impetigo | BATCH-03 | Skin Conditions | pmid-14524401 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 29 | 15902947 | 2 | conus-medullaris-syndrome->fecal-incontinence; conus-medullaris-syndrome->urinary-incontinence | BATCH-02 | Digestive System, Genitourinary & Gynecological Systems, Neurological | pmid-15902947 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 30 | 16707973 | 2 | eosinophilic-gastroenteritis->anemia; eosinophilic-gastroenteritis->malnutrition-residuals | BATCH-03 | Digestive System, Hemic, Lymphatic & Immune Systems, Infectious & Tropical Diseases | pmid-16707973 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 31 | 17071625 | 2 | nocturnal-enuresis->anxiety-disorder; nocturnal-enuresis->depressive-disorder | BATCH-06 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-17071625 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 32 | 18395419 | 2 | aphonia->anxiety-disorder; aphonia->depressive-disorder | BATCH-01 | Mental Disorders, Respiratory System | pmid-18395419 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 33 | 18766120 | 2 | raynaud-s-phenomenon->anxiety-disorder; raynaud-s-phenomenon->depressive-disorder | BATCH-07 | Cardiovascular System, Mental Disorders | pmid-18766120 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 34 | 19052445 | 2 | hallux-valgus->metatarsalgia; hallux-valgus->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-19052445 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 35 | 19442586 | 2 | conus-medullaris-syndrome->fecal-incontinence; conus-medullaris-syndrome->urinary-incontinence | BATCH-02 | Digestive System, Genitourinary & Gynecological Systems, Neurological | pmid-19442586 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 36 | 20301650 | 2 | dwarfism->sleep-apnea; dwarfism->spinal-stenosis | BATCH-03 | Endocrine, Musculoskeletal System, Respiratory System | pmid-20301650 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 37 | 20497932 | 2 | somatostatinoma->cholelithiasis; somatostatinoma->diabetes-mellitus | BATCH-08 | Digestive System, Endocrine | pmid-20497932 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 38 | 21234343 | 2 | linear-iga->keratitis; linear-iga->visual-impairment | BATCH-05 | Auditory & Special Senses, Skin Conditions | pmid-21234343 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 39 | 21623227 | 2 | scotoma->cerebrovascular-accident-stroke-residuals; scotoma->seizure-disorder | BATCH-08 | Auditory & Special Senses, Neurological | pmid-21623227 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 40 | 22384005 | 2 | pneumonia-residuals->bronchiectasis; pneumonia-residuals->copd | BATCH-07 | Respiratory System | pmid-22384005 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 41 | 23450499 | 2 | sleepwalking-disorder->anxiety-disorder; sleepwalking-disorder->depressive-disorder | BATCH-08 | Mental Disorders | pmid-23450499 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 42 | 24368239 | 2 | squamous-cell-carcinoma->anxiety-disorder; squamous-cell-carcinoma->depressive-disorder | BATCH-08 | Mental Disorders, Skin Conditions | pmid-24368239 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 43 | 24424097 | 2 | sleep-related-eating-disorder->anxiety-disorder; sleep-related-eating-disorder->depressive-disorder | BATCH-08 | Mental Disorders | pmid-24424097 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 44 | 24673364 | 2 | episcleritis->insomnia; erythromelalgia->insomnia | BATCH-03 | Auditory & Special Senses, Cardiovascular System, Mental Disorders | pmid-24673364 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 45 | 24862601 | 2 | mucocele->sialadenitis; sialolithiasis->sialadenitis | BATCH-06, BATCH-08 | Dental & Oral Conditions | pmid-24862601 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 46 | 25525045 | 2 | pleura-cancer->deep-vein-thrombosis; pleura-cancer->pulmonary-embolism | BATCH-07 | Cardiovascular System, Oncological Conditions | pmid-25525045 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 47 | 25973976 | 2 | aphonia->anxiety-disorder; aphonia->depressive-disorder | BATCH-01 | Mental Disorders, Respiratory System | pmid-25973976 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 48 | 26236032 | 2 | squamous-cell-carcinoma->anxiety-disorder; squamous-cell-carcinoma->depressive-disorder | BATCH-08 | Mental Disorders, Skin Conditions | pmid-26236032 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 49 | 26770896 | 2 | cyclic-vomiting-syndrome->esophagitis; cyclic-vomiting-syndrome->migraine-headaches | BATCH-02 | Digestive System, Neurological | pmid-26770896 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 50 | 26810545 | 2 | normal-pressure-hydrocephalus->apathy; normal-pressure-hydrocephalus->depressive-disorder | BATCH-06 | Mental Disorders, Neurological | pmid-26810545 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 51 | 27089281 | 2 | selective-mutism->separation-anxiety-disorder; selective-mutism->social-anxiety-disorder | BATCH-08 | Mental Disorders | pmid-27089281 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 52 | 27238425 | 2 | necrobiotic-xanthogranuloma->multiple-myeloma; necrobiotic-xanthogranuloma->visual-impairment | BATCH-06 | Auditory & Special Senses, Oncological Conditions, Skin Conditions | pmid-27238425 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 53 | 27939179 | 2 | nocturnal-enuresis->anxiety-disorder; nocturnal-enuresis->depressive-disorder | BATCH-06 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-27939179 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 54 | 28242264 | 2 | hip-disarticulation->phantom-limb-pain; knee-disarticulation->phantom-limb-pain | BATCH-04, BATCH-05 | Musculoskeletal System, Neurological | pmid-28242264 | pubmed-article-html-bot-challenge:pending-qualified-human | NOT_IN_DECAY_518 |
| 55 | 28605116 | 2 | multiple-endocrine-neoplasia->pheochromocytoma; multiple-endocrine-neoplasia->thyroid-cancer | BATCH-06 | Endocrine, Oncological Conditions | pmid-28605116 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 56 | 28801367 | 2 | neuroblastoma->anemia; neuroblastoma->thrombocytopenia | BATCH-06 | Endocrine, Hemic, Lymphatic & Immune Systems | pmid-28801367 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 57 | 29212311 | 2 | eosinophilic-gastroenteritis->anemia; eosinophilic-gastroenteritis->malnutrition-residuals | BATCH-03 | Digestive System, Hemic, Lymphatic & Immune Systems, Infectious & Tropical Diseases | pmid-29212311 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 58 | 29219814 | 2 | dermatitis->cellulitis; dermatitis->impetigo | BATCH-03 | Skin Conditions | pmid-29219814 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 59 | 30101219 | 2 | spasmodic-dysphonia->anxiety-disorder; spasmodic-dysphonia->depressive-disorder | BATCH-08 | Mental Disorders, Respiratory System | pmid-30101219 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 60 | 30120806 | 2 | sialadenitis->non-hodgkins-lymphoma; sialadenitis->xerostomia | BATCH-08 | Dental & Oral Conditions, Oncological Conditions | pmid-30120806 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 61 | 30571592 | 2 | short-qt-syndrome->vasovagal-syncope; short-qt-syndrome->ventricular-tachycardia-fibrillation | BATCH-08 | Cardiovascular System | pmid-30571592 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 62 | 30970367 | 2 | lichen-planopilaris->anxiety-disorder; lichen-planopilaris->depressive-disorder | BATCH-05 | Mental Disorders, Skin Conditions | pmid-30970367 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 63 | 31613509 | 2 | eosinophilic-gastroenteritis->anemia; eosinophilic-gastroenteritis->malnutrition-residuals | BATCH-03 | Digestive System, Hemic, Lymphatic & Immune Systems, Infectious & Tropical Diseases | pmid-31613509 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 64 | 31627870 | 2 | conus-medullaris-syndrome->fecal-incontinence; conus-medullaris-syndrome->urinary-incontinence | BATCH-02 | Digestive System, Genitourinary & Gynecological Systems, Neurological | pmid-31627870 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 65 | 31869077 | 2 | somatostatinoma->diabetes-mellitus; somatostatinoma->malabsorption-syndrome | BATCH-08 | Digestive System, Endocrine | pmid-31869077 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 66 | 32113716 | 2 | pleura-cancer->deep-vein-thrombosis; pleura-cancer->pulmonary-embolism | BATCH-07 | Cardiovascular System, Oncological Conditions | pmid-32113716 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 67 | 32173161 | 2 | hashimoto-s-encephalopathy->cognitive-disorder; hashimoto-s-encephalopathy->depressive-disorder | BATCH-04 | Endocrine, Mental Disorders, Neurological | pmid-32173161 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 68 | 32451884 | 2 | lipoid-pneumonia->bronchiectasis; lipoid-pneumonia->pulmonary-fibrosis | BATCH-05 | Respiratory System | pmid-32451884 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 69 | 32617124 | 2 | postherpetic-neuralgia->anxiety-disorder; postherpetic-neuralgia->depressive-disorder | BATCH-07 | Mental Disorders, Neurological | pmid-32617124 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 70 | 32710780 | 2 | microscopic-colitis->non-hodgkins-lymphoma; microscopic-colitis->respiratory-cancer | BATCH-05 | Digestive System, Oncological Conditions | pmid-32710780 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 71 | 32905002 | 2 | somatostatinoma->cholelithiasis; somatostatinoma->malabsorption-syndrome | BATCH-08 | Digestive System, Endocrine | pmid-32905002 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 72 | 33034929 | 2 | lichen-simplex-chronicus->anxiety-disorder; lichen-simplex-chronicus->depressive-disorder | BATCH-05 | Mental Disorders, Skin Conditions | pmid-33034929 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 73 | 33321263 | 2 | dermatitis->depressive-disorder; dermatitis->insomnia | BATCH-03 | Mental Disorders, Skin Conditions | pmid-33321263 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 74 | 33326962 | 2 | postherpetic-neuralgia->anxiety-disorder; postherpetic-neuralgia->depressive-disorder | BATCH-07 | Mental Disorders, Neurological | pmid-33326962 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 75 | 33407155 | 2 | short-qt-syndrome->cardiac-arrhythmia; short-qt-syndrome->ventricular-tachycardia-fibrillation | BATCH-08 | Cardiovascular System | pmid-33407155 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 76 | 33407267 | 2 | scleritis->rheumatoid-arthritis; scleritis->systemic-lupus-erythematosus | BATCH-08 | Auditory & Special Senses, Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-33407267 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 77 | 33599244 | 2 | dermatomyositis->dysphagia; dermatomyositis->interstitial-lung-disease | BATCH-03 | Digestive System, Hemic, Lymphatic & Immune Systems, Respiratory System | pmid-33599244 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 78 | 33649917 | 2 | multiple-endocrine-neoplasia->gastrinoma; multiple-endocrine-neoplasia->insulinoma | BATCH-06 | Endocrine | pmid-33649917 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 79 | 33865279 | 2 | scleredema->diabetes-mellitus; scleredema->interstitial-lung-disease | BATCH-08 | Endocrine, Respiratory System | pmid-33865279 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 80 | 33950191 | 2 | stevens-johnson-syndrome->anxiety-disorder; stevens-johnson-syndrome->depressive-disorder | BATCH-08 | Mental Disorders, Skin Conditions | pmid-33950191 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 81 | 33988353 | 2 | rumination-syndrome->anxiety-disorder; rumination-syndrome->bulimia-nervosa | BATCH-08 | Digestive System, Mental Disorders | pmid-33988353 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 82 | 34094530 | 2 | paraganglioma->cranial-nerve-palsy; paraganglioma->hearing-loss | BATCH-06 | Auditory & Special Senses, Endocrine, Neurological | pmid-34094530 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 83 | 34134687 | 2 | bone-cysts->malunion-nonunion-of-fractures; bone-tumors->malunion-nonunion-of-fractures | BATCH-02 | Musculoskeletal System | pmid-34134687 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 84 | 34197634 | 2 | neuroblastoma->anemia; neuroblastoma->thrombocytopenia | BATCH-06 | Endocrine, Hemic, Lymphatic & Immune Systems | pmid-34197634 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 85 | 35063641 | 2 | slap-tear->rotator-cuff-injury; slap-tear->shoulder-condition | BATCH-08 | Musculoskeletal System | pmid-35063641 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 86 | 35083742 | 2 | prurigo-nodularis->anxiety-disorder; prurigo-nodularis->depressive-disorder | BATCH-07 | Mental Disorders, Skin Conditions | pmid-35083742 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 87 | 35188078 | 2 | myopia->macular-degeneration; myopia->retinal-detachment | BATCH-06 | Auditory & Special Senses | pmid-35188078 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 88 | 35545326 | 2 | pulmonary-langerhans-cell-histiocytosis->diabetes-insipidus; pulmonary-langerhans-cell-histiocytosis->pneumothorax | BATCH-07 | Endocrine, Respiratory System | pmid-35545326 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 89 | 35878633 | 2 | otosclerosis->conductive-hearing-loss; otosclerosis->tinnitus | BATCH-06 | Auditory & Special Senses | pmid-35878633 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 90 | 36130707 | 2 | liver-abscess->lung-abscess; liver-abscess->pleural-effusion | BATCH-05 | Digestive System, Respiratory System | pmid-36130707 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 91 | 36163201 | 2 | phantom-limb-pain->anxiety-disorder; phantom-limb-pain->depressive-disorder | BATCH-07 | Mental Disorders, Neurological | pmid-36163201 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 92 | 36197589 | 2 | dermatitis->anxiety-disorder; dermatitis->depressive-disorder | BATCH-03 | Mental Disorders, Skin Conditions | pmid-36197589 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 93 | 36283868 | 2 | samter-s-triad->asthma; samter-s-triad->chronic-sinusitis | BATCH-08 | Respiratory System | pmid-36283868 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 94 | 36606658 | 2 | sialadenitis->xerostomia; sialolithiasis->xerostomia | BATCH-08 | Dental & Oral Conditions | pmid-36606658 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 95 | 36620810 | 2 | marantic-endocarditis->myocardial-infarction; marantic-endocarditis->pulmonary-embolism | BATCH-05 | Cardiovascular System | pmid-36620810 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 96 | 36690539 | 2 | cracked-tooth-syndrome->abscesses; cracked-tooth-syndrome->loss-of-teeth | BATCH-02 | Dental & Oral Conditions, Skin Conditions | pmid-36690539 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 97 | 36709463 | 2 | bipolar-disorder->hyperparathyroidism; bipolar-disorder->renal-toxicity | BATCH-01 | Endocrine, Genitourinary & Gynecological Systems, Mental Disorders | pmid-36709463 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 98 | 36754010 | 2 | nephrosis->deep-vein-thrombosis; nephrosis->pulmonary-embolism | BATCH-06 | Cardiovascular System, Genitourinary & Gynecological Systems | pmid-36754010 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 99 | 37364617 | 2 | episcleritis->unexplained-chronic-pain; erythromelalgia->unexplained-chronic-pain | BATCH-03 | Auditory & Special Senses, Cardiovascular System, Hemic, Lymphatic & Immune Systems | pmid-37364617 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 100 | 37558407 | 2 | strabismus->anxiety-disorder; strabismus->diplopia | BATCH-08 | Auditory & Special Senses, Mental Disorders | pmid-37558407 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 101 | 37650960 | 2 | selective-mutism->separation-anxiety-disorder; selective-mutism->social-anxiety-disorder | BATCH-08 | Mental Disorders | pmid-37650960 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 102 | 37868436 | 2 | menetrier-s-disease->malnutrition-residuals; menetrier-s-disease->stomach-cancer | BATCH-05 | Digestive System, Infectious & Tropical Diseases, Oncological Conditions | pmid-37868436 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 103 | 38193299 | 2 | malnutrition-residuals->anemia; malnutrition-residuals->peripheral-neuropathy | BATCH-05 | Hemic, Lymphatic & Immune Systems, Infectious & Tropical Diseases, Neurological | pmid-38193299 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 104 | 38272437 | 2 | cracked-tooth-syndrome->abscesses; cracked-tooth-syndrome->loss-of-teeth | BATCH-02 | Dental & Oral Conditions, Skin Conditions | pmid-38272437 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 105 | 38282510 | 2 | raynaud-s-phenomenon->anxiety-disorder; raynaud-s-phenomenon->depressive-disorder | BATCH-07 | Cardiovascular System, Mental Disorders | pmid-38282510 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 106 | 38504395 | 2 | rumination-syndrome->anxiety-disorder; rumination-syndrome->bulimia-nervosa | BATCH-08 | Digestive System, Mental Disorders | pmid-38504395 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 107 | 38959518 | 2 | squamous-cell-carcinoma->anxiety-disorder; squamous-cell-carcinoma->depressive-disorder | BATCH-08 | Mental Disorders, Skin Conditions | pmid-38959518 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 108 | 38982032 | 2 | lichen-planus->depressive-disorder; lichen-planus->squamous-cell-carcinoma | BATCH-05 | Mental Disorders, Skin Conditions | pmid-38982032 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 109 | 39136785 | 2 | microscopic-polyangiitis->chronic-kidney-disease; microscopic-polyangiitis->interstitial-lung-disease | BATCH-05 | Genitourinary & Gynecological Systems, Respiratory System | pmid-39136785 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 110 | 39152785 | 2 | lichen-planopilaris->anxiety-disorder; lichen-planopilaris->depressive-disorder | BATCH-05 | Mental Disorders, Skin Conditions | pmid-39152785 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 111 | 39154259 | 2 | hashimoto-s-encephalopathy->cognitive-disorder; hashimoto-s-encephalopathy->depressive-disorder | BATCH-04 | Endocrine, Mental Disorders, Neurological | pmid-39154259 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 112 | 39665076 | 2 | samter-s-triad->asthma; samter-s-triad->chronic-sinusitis | BATCH-08 | Respiratory System | pmid-39665076 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 113 | 39669846 | 2 | seborrheic-dermatitis->hiv-aids; seborrheic-dermatitis->parkinsons-disease | BATCH-08 | Hemic, Lymphatic & Immune Systems, Neurological, Skin Conditions | pmid-39669846 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 114 | 39687605 | 2 | guillain-barre-syndrome->depressive-disorder; guillain-barre-syndrome->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Mental Disorders, Neurological | pmid-39687605 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 115 | 39721218 | 2 | sleep-terror-disorder->depressive-disorder; sleepwalking-disorder->depressive-disorder | BATCH-08 | Mental Disorders | pmid-39721218 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 116 | 39812844 | 2 | lichen-simplex-chronicus->anxiety-disorder; lichen-simplex-chronicus->depressive-disorder | BATCH-05 | Mental Disorders, Skin Conditions | pmid-39812844 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 117 | 39839614 | 2 | liver-abscess->lung-abscess; liver-abscess->meningitis | BATCH-05 | Digestive System, Neurological, Respiratory System | pmid-39839614 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 118 | 39847128 | 2 | dwarfism->sleep-apnea; dwarfism->spinal-stenosis | BATCH-03 | Endocrine, Musculoskeletal System, Respiratory System | pmid-39847128 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 119 | 39969427 | 2 | erythropoietic-protoporphyria->cholelithiasis; erythropoietic-protoporphyria->chronic-liver-disease | BATCH-03 | Digestive System, Skin Conditions | pmid-39969427 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 120 | 40018468 | 2 | pseudobulbar-affect->anxiety-disorder; pseudobulbar-affect->depressive-disorder | BATCH-07 | Mental Disorders | pmid-40018468 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 121 | 40043694 | 2 | nephrosis->chronic-kidney-disease; nephrosis->deep-vein-thrombosis | BATCH-06 | Cardiovascular System, Genitourinary & Gynecological Systems | pmid-40043694 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 122 | 40137421 | 2 | short-qt-syndrome->cardiac-arrhythmia; short-qt-syndrome->vasovagal-syncope | BATCH-08 | Cardiovascular System | pmid-40137421 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 123 | 40283381 | 2 | malabsorption-syndrome->anemia; malabsorption-syndrome->peripheral-neuropathy | BATCH-05 | Digestive System, Hemic, Lymphatic & Immune Systems, Neurological | pmid-40283381 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 124 | 40887784 | 2 | menetrier-s-disease->anemia; menetrier-s-disease->stomach-cancer | BATCH-05 | Digestive System, Hemic, Lymphatic & Immune Systems, Oncological Conditions | pmid-40887784 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 125 | 41093741 | 2 | hallux-valgus->metatarsalgia; hallux-valgus->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-41093741 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 126 | 41161993 | 2 | malabsorption-syndrome->peripheral-neuropathy; malnutrition-residuals->peripheral-neuropathy | BATCH-05 | Digestive System, Infectious & Tropical Diseases, Neurological | pmid-41161993 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 127 | 41174859 | 2 | stevens-johnson-syndrome->anxiety-disorder; stevens-johnson-syndrome->depressive-disorder | BATCH-08 | Mental Disorders, Skin Conditions | pmid-41174859 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 128 | 41174987 | 2 | otosclerosis->conductive-hearing-loss; otosclerosis->tinnitus | BATCH-06 | Auditory & Special Senses | pmid-41174987 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 129 | 41213527 | 2 | sialolithiasis->sialadenitis; sialolithiasis->xerostomia | BATCH-08 | Dental & Oral Conditions | pmid-41213527 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 130 | 41546369 | 2 | raynaud-s-phenomenon->anxiety-disorder; raynaud-s-phenomenon->depressive-disorder | BATCH-07 | Cardiovascular System, Mental Disorders | pmid-41546369 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 131 | 41616079 | 2 | pseudobulbar-affect->anxiety-disorder; pseudobulbar-affect->depressive-disorder | BATCH-07 | Mental Disorders | pmid-41616079 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 132 | 41794082 | 2 | short-qt-syndrome->cardiac-arrhythmia; short-qt-syndrome->ventricular-tachycardia-fibrillation | BATCH-08 | Cardiovascular System | pmid-41794082 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 133 | 41862928 | 2 | oral-cancer->dysphagia; oral-cancer->oral-candidiasis | BATCH-06 | Dental & Oral Conditions, Digestive System | pmid-41862928 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 134 | 41936711 | 2 | normal-pressure-hydrocephalus->anxiety-disorder; normal-pressure-hydrocephalus->depressive-disorder | BATCH-06 | Mental Disorders, Neurological | pmid-41936711 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 135 | 42138134 | 2 | pseudobulbar-affect->anxiety-disorder; pseudobulbar-affect->depressive-disorder | BATCH-07 | Mental Disorders | pmid-42138134 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 136 | 42217214 | 2 | rumination-syndrome->anxiety-disorder; rumination-syndrome->bulimia-nervosa | BATCH-08 | Digestive System, Mental Disorders | pmid-42217214 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 137 | 42223618 | 2 | mastoiditis->brain-abscess; mastoiditis->meningitis | BATCH-05 | Auditory & Special Senses, Neurological | pmid-42223618 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 138 | 42232879 | 2 | phantom-limb-pain->anxiety-disorder; phantom-limb-pain->depressive-disorder | BATCH-07 | Mental Disorders, Neurological | pmid-42232879 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 139 | 42240653 | 2 | persistent-postural-perceptual-dizziness->anxiety-disorder; persistent-postural-perceptual-dizziness->depressive-disorder | BATCH-07 | Auditory & Special Senses, Mental Disorders | pmid-42240653 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 140 | 42241023 | 2 | linear-iga->keratitis; linear-iga->visual-impairment | BATCH-05 | Auditory & Special Senses, Skin Conditions | pmid-42241023 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 141 | 42272368 | 2 | multiple-endocrine-neoplasia->pheochromocytoma; multiple-endocrine-neoplasia->thyroid-cancer | BATCH-06 | Endocrine, Oncological Conditions | pmid-42272368 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 142 | 42298988 | 2 | nephrosis->cerebrovascular-accident-stroke-residuals; nephrosis->myocardial-infarction | BATCH-06 | Cardiovascular System, Genitourinary & Gynecological Systems, Neurological | pmid-42298988 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 143 | 42314414 | 2 | miscarriage->anxiety-disorder; miscarriage->depressive-disorder | BATCH-05 | Infectious & Tropical Diseases, Mental Disorders | pmid-42314414 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 144 | 42343723 | 2 | postherpetic-neuralgia->anxiety-disorder; postherpetic-neuralgia->depressive-disorder | BATCH-07 | Mental Disorders, Neurological | pmid-42343723 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 145 | 42371638 | 2 | salivary-gland-cancer->depressive-disorder; salivary-gland-cancer->dysphagia | BATCH-08 | Digestive System, Mental Disorders, Oncological Conditions | pmid-42371638 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 146 | 42425179 | 2 | loeffler-s-endocarditis->cerebrovascular-accident-stroke-residuals; loeffler-s-endocarditis->heart-valve-disorders | BATCH-05 | Cardiovascular System, Neurological | pmid-42425179 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 147 | 42661256 | 2 | patent-ductus-arteriosus->congestive-heart-failure; patent-ductus-arteriosus->pulmonary-hypertension | BATCH-06 | Cardiovascular System, Respiratory System | pmid-42661256 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 148 | 434591 | 1 | farmer-s-lung->pulmonary-fibrosis | BATCH-03 | Respiratory System | pmid-434591 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 149 | 485023 | 1 | median-rhomboid-glossitis->squamous-cell-carcinoma | BATCH-05 | Dental & Oral Conditions, Skin Conditions | pmid-485023 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 150 | 1871256 | 1 | broncho-alveolar-carcinoma->pleural-effusion | BATCH-02 | Oncological Conditions, Respiratory System | pmid-1871256 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 151 | 2403472 | 1 | apathy->depressive-disorder | BATCH-01 | Mental Disorders | pmid-2403472 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 152 | 2485568 | 1 | meatal-stenosis->cystitis | BATCH-05 | Genitourinary & Gynecological Systems | pmid-2485568 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 153 | 3393898 | 1 | aortic-aneurysm->hydronephrosis | BATCH-01 | Cardiovascular System, Genitourinary & Gynecological Systems | pmid-3393898 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 154 | 3511305 | 1 | aortic-aneurysm->hydronephrosis | BATCH-01 | Cardiovascular System, Genitourinary & Gynecological Systems | pmid-3511305 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 155 | 3611341 | 1 | muscular-dystrophy->scoliosis | BATCH-06 | Musculoskeletal System, Neurological | pmid-3611341 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 156 | 3773112 | 1 | meatal-stenosis->hydronephrosis | BATCH-05 | Genitourinary & Gynecological Systems | pmid-3773112 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 157 | 3941573 | 1 | chronic-laryngitis->vocal-cord-nodules-polyps-cysts-paralysis | BATCH-02 | Respiratory System | pmid-3941573 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 158 | 3970596 | 1 | bile-reflux-gastritis->esophagitis | BATCH-01 | Digestive System | pmid-3970596 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 159 | 4039493 | 1 | meatal-stenosis->cystitis | BATCH-05 | Genitourinary & Gynecological Systems | pmid-4039493 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 160 | 4413027 | 1 | chalazion->visual-impairment | BATCH-02 | Auditory & Special Senses | pmid-4413027 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 161 | 4939244 | 1 | hairy-cell-leukemia->anemia | BATCH-04 | Hemic, Lymphatic & Immune Systems | pmid-4939244 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 162 | 5311583 | 1 | menetrier-s-disease->anemia | BATCH-05 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-5311583 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 163 | 5609030 | 1 | bagassosis->interstitial-lung-disease | BATCH-01 | Respiratory System | pmid-5609030 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 164 | 6372664 | 1 | bile-reflux-gastritis->esophagitis | BATCH-01 | Digestive System | pmid-6372664 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 165 | 6857177 | 1 | pleurisy->pleural-effusion | BATCH-07 | Respiratory System | pmid-6857177 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 166 | 7487229 | 1 | katayama-fever->urticaria | BATCH-04 | Respiratory System, Skin Conditions | pmid-7487229 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 167 | 7604332 | 1 | muscle-hernias->peripheral-neuropathy | BATCH-06 | Musculoskeletal System, Neurological | pmid-7604332 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 168 | 7625193 | 1 | cotard-s-syndrome->depressive-disorder | BATCH-02 | Mental Disorders | pmid-7625193 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 169 | 7643486 | 1 | neuroblastoma->visual-impairment | BATCH-06 | Auditory & Special Senses, Endocrine | pmid-7643486 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 170 | 7722249 | 1 | dupuytren-s-contracture->trigger-finger | BATCH-03 | Musculoskeletal System | pmid-7722249 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 171 | 7751860 | 1 | livedo-reticularis->cerebrovascular-accident-stroke-residuals | BATCH-05 | Cardiovascular System, Neurological | pmid-7751860 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 172 | 8004328 | 1 | cryptogenic-organizing-pneumonia->pulmonary-fibrosis | BATCH-02 | Respiratory System | pmid-8004328 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 173 | 8164827 | 1 | cervical-strain->post-traumatic-headache | BATCH-02 | Musculoskeletal System, Neurological | pmid-8164827 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 174 | 8234114 | 1 | factitious-disorder->scars | BATCH-03 | Mental Disorders, Musculoskeletal System | pmid-8234114 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 175 | 8317802 | 1 | farmer-s-lung->pulmonary-fibrosis | BATCH-03 | Respiratory System | pmid-8317802 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 176 | 8622449 | 1 | cervical-strain->post-traumatic-headache | BATCH-02 | Musculoskeletal System, Neurological | pmid-8622449 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 177 | 8873010 | 1 | erythropoietic-protoporphyria->cholelithiasis | BATCH-03 | Digestive System, Skin Conditions | pmid-8873010 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 178 | 8920077 | 1 | menetrier-s-disease->stomach-cancer | BATCH-05 | Digestive System, Oncological Conditions | pmid-8920077 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 179 | 9218893 | 1 | necrobiotic-xanthogranuloma->multiple-myeloma | BATCH-06 | Oncological Conditions, Skin Conditions | pmid-9218893 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 180 | 9310948 | 1 | cryptogenic-organizing-pneumonia->pulmonary-fibrosis | BATCH-02 | Respiratory System | pmid-9310948 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 181 | 9426422 | 1 | carcinoid-syndrome->malnutrition-residuals | BATCH-02 | Endocrine, Infectious & Tropical Diseases | pmid-9426422 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 182 | 9451345 | 1 | bone-cysts->malunion-nonunion-of-fractures | BATCH-02 | Musculoskeletal System | pmid-9451345 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 183 | 9758394 | 1 | bruxism-awake-sleep->tmj-disorder | BATCH-02 | Dental & Oral Conditions | pmid-9758394 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 184 | 9848599 | 1 | slap-tear->shoulder-condition | BATCH-08 | Musculoskeletal System | pmid-9848599 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 185 | 10200078 | 1 | cicatricial-pemphigoid->corneal-scarring | BATCH-02 | Auditory & Special Senses, Skin Conditions | pmid-10200078 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 186 | 10221293 | 1 | sleepwalking-disorder->anxiety-disorder | BATCH-08 | Mental Disorders | pmid-10221293 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 187 | 10320433 | 1 | apathy->depressive-disorder | BATCH-01 | Mental Disorders | pmid-10320433 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 188 | 10471439 | 1 | aphasia-dysphasia->depressive-disorder | BATCH-01 | Mental Disorders, Neurological | pmid-10471439 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 189 | 10633904 | 1 | bicipital-tendinitis->rotator-cuff-injury | BATCH-01 | Musculoskeletal System | pmid-10633904 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 190 | 11061905 | 1 | central-cord-syndrome->urinary-incontinence | BATCH-02 | Genitourinary & Gynecological Systems, Neurological | pmid-11061905 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 191 | 11064989 | 1 | joint-replacement-residuals->contractures | BATCH-04 | Musculoskeletal System | pmid-11064989 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 192 | 11070376 | 1 | aphasia-dysphasia->depressive-disorder | BATCH-01 | Mental Disorders, Neurological | pmid-11070376 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 193 | 11149814 | 1 | meatal-stenosis->hydronephrosis | BATCH-05 | Genitourinary & Gynecological Systems | pmid-11149814 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 194 | 11232498 | 1 | erythropoietic-protoporphyria->chronic-liver-disease | BATCH-03 | Digestive System, Skin Conditions | pmid-11232498 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 195 | 11685074 | 1 | chalazion->visual-impairment | BATCH-02 | Auditory & Special Senses | pmid-11685074 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 196 | 12162199 | 1 | kaposi-s-sarcoma->lymphedema | BATCH-04 | Cardiovascular System | pmid-12162199 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 197 | 12165893 | 1 | neuroblastoma->hearing-loss | BATCH-06 | Auditory & Special Senses, Endocrine | pmid-12165893 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 198 | 12224690 | 1 | lichen-planus->depressive-disorder | BATCH-05 | Mental Disorders, Skin Conditions | pmid-12224690 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 199 | 12239042 | 1 | cellulitis->osteomyelitis | BATCH-02 | Musculoskeletal System, Skin Conditions | pmid-12239042 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 200 | 12445989 | 1 | fitz-hugh-curtis-syndrome->female-infertility | BATCH-03 | Digestive System, Infectious & Tropical Diseases | pmid-12445989 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 201 | 12475512 | 1 | gamekeeper-s-thumb->osteoarthritis | BATCH-03 | Musculoskeletal System | pmid-12475512 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 202 | 12622276 | 1 | burning-mouth-syndrome->depressive-disorder | BATCH-02 | Dental & Oral Conditions, Mental Disorders | pmid-12622276 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 203 | 12658088 | 1 | rosacea->dry-eye-syndrome | BATCH-08 | Auditory & Special Senses, Skin Conditions | pmid-12658088 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 204 | 12804991 | 1 | livedo-reticularis->cerebrovascular-accident-stroke-residuals | BATCH-05 | Cardiovascular System, Neurological | pmid-12804991 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 205 | 14629241 | 1 | atypical-odontalgia->trigeminal-neuralgia | BATCH-01 | Dental & Oral Conditions, Neurological | pmid-14629241 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 206 | 14658823 | 1 | libman-sacks-endocarditis->heart-valve-disorders | BATCH-05 | Cardiovascular System | pmid-14658823 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 207 | 14758313 | 1 | rickets->seizure-disorder | BATCH-08 | Musculoskeletal System, Neurological | pmid-14758313 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 208 | 14794445 | 1 | arteriosclerosis->cerebrovascular-accident-stroke-residuals | BATCH-01 | Cardiovascular System, Neurological | pmid-14794445 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 209 | 15089077 | 1 | complex-regional-pain-syndrome->osteoporosis | BATCH-02 | Musculoskeletal System, Neurological | pmid-15089077 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 210 | 15140072 | 1 | halo-nevus->vitiligo | BATCH-04 | Skin Conditions | pmid-15140072 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 211 | 15150652 | 1 | contact-dermatitis->cellulitis | BATCH-02 | Skin Conditions | pmid-15150652 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 212 | 15161169 | 1 | joint-replacement-residuals->contractures | BATCH-04 | Musculoskeletal System | pmid-15161169 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 213 | 15165529 | 1 | restless-leg-syndrome->insomnia | BATCH-07 | Mental Disorders, Neurological | pmid-15165529 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 214 | 15171775 | 1 | excoriation-disorder->scars | BATCH-03 | Mental Disorders, Musculoskeletal System | pmid-15171775 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 215 | 15243427 | 1 | freiberg-s-infraction->osteoarthritis | BATCH-03 | Musculoskeletal System | pmid-15243427 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 216 | 15291873 | 1 | phimosis->urinary-frequency-retention | BATCH-07 | Genitourinary & Gynecological Systems | pmid-15291873 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 217 | 15617989 | 1 | dysplastic-nevus-syndrome->skin-cancer | BATCH-03 | Oncological Conditions, Skin Conditions | pmid-15617989 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 218 | 15722660 | 1 | hypotension->visual-impairment | BATCH-04 | Auditory & Special Senses, Cardiovascular System | pmid-15722660 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 219 | 15956009 | 1 | restless-leg-syndrome->insomnia | BATCH-07 | Mental Disorders, Neurological | pmid-15956009 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 220 | 16004845 | 1 | auriculotemporal-neuralgia->trigeminal-neuralgia | BATCH-01 | Neurological | pmid-16004845 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 221 | 16117194 | 1 | hypopituitarism->anemia | BATCH-04 | Endocrine, Hemic, Lymphatic & Immune Systems | pmid-16117194 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 222 | 16231251 | 1 | fungal-skin-infection->cellulitis | BATCH-03 | Skin Conditions | pmid-16231251 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 223 | 16242469 | 1 | pneumothorax->hemothorax | BATCH-07 | Respiratory System | pmid-16242469 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 224 | 16279852 | 1 | postpartum-thyroiditis->hypothyroidism | BATCH-07 | Endocrine | pmid-16279852 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 225 | 16284097 | 1 | sialadenitis->non-hodgkins-lymphoma | BATCH-08 | Dental & Oral Conditions, Oncological Conditions | pmid-16284097 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 226 | 16619831 | 1 | cicatricial-pemphigoid->corneal-scarring | BATCH-02 | Auditory & Special Senses, Skin Conditions | pmid-16619831 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 227 | 16732250 | 1 | lingual-neuralgia->unexplained-chronic-pain | BATCH-05 | Hemic, Lymphatic & Immune Systems, Neurological | pmid-16732250 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 228 | 16764617 | 1 | fitz-hugh-curtis-syndrome->female-infertility | BATCH-03 | Digestive System, Infectious & Tropical Diseases | pmid-16764617 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 229 | 16848816 | 1 | kaposi-s-sarcoma->lymphedema | BATCH-04 | Cardiovascular System | pmid-16848816 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 230 | 17021450 | 1 | diaphragm-paralysis->sleep-apnea | BATCH-03 | Respiratory System | pmid-17021450 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 231 | 17023728 | 1 | bronchitis->copd | BATCH-02 | Respiratory System | pmid-17023728 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 232 | 17622069 | 1 | cystitis-or-neurogenic-bladder->kidney-stones | BATCH-02 | Genitourinary & Gynecological Systems | pmid-17622069 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 233 | 17658608 | 1 | pseudophakia->retinal-detachment | BATCH-07 | Auditory & Special Senses | pmid-17658608 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 234 | 17767614 | 1 | deviated-nasal-septum->sinusitis | BATCH-03 | Respiratory System | pmid-17767614 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 235 | 17937027 | 1 | exophthalmos->keratitis | BATCH-03 | Auditory & Special Senses | pmid-17937027 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 236 | 18085739 | 1 | libman-sacks-endocarditis->cerebrovascular-accident-stroke-residuals | BATCH-05 | Cardiovascular System, Neurological | pmid-18085739 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 237 | 18188027 | 1 | solitary-rectal-ulcer-syndrome->anemia | BATCH-08 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-18188027 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 238 | 18607990 | 1 | dizziness->anxiety-disorder | BATCH-03 | Auditory & Special Senses, Mental Disorders | pmid-18607990 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 239 | 18684853 | 1 | diaphragm-paralysis->sleep-apnea | BATCH-03 | Respiratory System | pmid-18684853 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 240 | 18720935 | 1 | porphyria-cutanea-tarda->liver-cancer | BATCH-07 | Oncological Conditions, Skin Conditions | pmid-18720935 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 241 | 18928835 | 1 | cracked-tooth-syndrome->abscesses | BATCH-02 | Dental & Oral Conditions, Skin Conditions | pmid-18928835 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 242 | 19156381 | 1 | sick-sinus-syndrome->dizziness | BATCH-08 | Auditory & Special Senses, Cardiovascular System | pmid-19156381 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 243 | 19210350 | 1 | eosinophilic-bronchitis->asthma | BATCH-03 | Respiratory System | pmid-19210350 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 244 | 19372352 | 1 | greater-trochanteric-pain-syndrome->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-19372352 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 245 | 19430560 | 1 | ganglion-cysts->carpal-tunnel-syndrome | BATCH-03 | Musculoskeletal System | pmid-19430560 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 246 | 19500605 | 1 | scotoma->seizure-disorder | BATCH-08 | Auditory & Special Senses, Neurological | pmid-19500605 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 247 | 19544754 | 1 | restless-leg-syndrome->insomnia | BATCH-07 | Mental Disorders, Neurological | pmid-19544754 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 248 | 19551663 | 1 | chalazion->visual-impairment | BATCH-02 | Auditory & Special Senses | pmid-19551663 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 249 | 19646196 | 1 | fungal-skin-infection->cellulitis | BATCH-03 | Skin Conditions | pmid-19646196 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 250 | 19716547 | 1 | stress-urinary-incontinence->depressive-disorder | BATCH-08 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-19716547 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 251 | 19915244 | 1 | factitious-disorder->scars | BATCH-03 | Mental Disorders, Musculoskeletal System | pmid-19915244 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 252 | 20143469 | 1 | gastritis->anemia | BATCH-03 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-20143469 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 253 | 20163050 | 1 | conductive-hearing-loss->tinnitus | BATCH-02 | Auditory & Special Senses | pmid-20163050 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 254 | 20194279 | 1 | neuroblastoma->hearing-loss | BATCH-06 | Auditory & Special Senses, Endocrine | pmid-20194279 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 255 | 20301581 | 1 | cleft-lip-palate-residuals->otitis-media | BATCH-02 | Auditory & Special Senses, Dental & Oral Conditions | pmid-20301581 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 256 | 20303555 | 1 | neuroblastoma->visual-impairment | BATCH-06 | Auditory & Special Senses, Endocrine | pmid-20303555 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 257 | 20308732 | 1 | dementia->anxiety-disorder | BATCH-03 | Mental Disorders, Neurological | pmid-20308732 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 258 | 20431945 | 1 | epididymitis-orchitis->testicular-atrophy | BATCH-03 | Genitourinary & Gynecological Systems | pmid-20431945 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 259 | 20512569 | 1 | premature-atrial-ventricular-contractions->cardiomyopathy | BATCH-07 | Cardiovascular System | pmid-20512569 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 260 | 20551561 | 1 | sialadenitis->non-hodgkins-lymphoma | BATCH-08 | Dental & Oral Conditions, Oncological Conditions | pmid-20551561 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 261 | 20579534 | 1 | aortic-aneurysm->valvular-heart-disease | BATCH-01 | Cardiovascular System | pmid-20579534 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 262 | 20636661 | 1 | alcohol-use-disorder->chronic-liver-disease | BATCH-01 | Digestive System, Mental Disorders | pmid-20636661 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 263 | 20724026 | 1 | conjunctivitis->corneal-scarring | BATCH-02 | Auditory & Special Senses | pmid-20724026 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 264 | 20816191 | 1 | rhinitis-vasomotor->asthma | BATCH-08 | Respiratory System | pmid-20816191 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 265 | 20819579 | 1 | gastritis->anemia | BATCH-03 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-20819579 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 266 | 21223485 | 1 | arteriovenous-fistula->congestive-heart-failure | BATCH-01 | Cardiovascular System | pmid-21223485 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 267 | 21258809 | 1 | legg-calve-perthes-disease->osteoarthritis | BATCH-05 | Musculoskeletal System | pmid-21258809 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 268 | 21335355 | 1 | bicipital-tendinitis->rotator-cuff-injury | BATCH-01 | Musculoskeletal System | pmid-21335355 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 269 | 21509040 | 1 | hypertensive-retinopathy->visual-impairment | BATCH-04 | Auditory & Special Senses | pmid-21509040 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 270 | 21534518 | 1 | bacterial-rhinitis->sinusitis | BATCH-01 | Respiratory System | pmid-21534518 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 271 | 21549536 | 1 | femoral-neuropathy->unexplained-chronic-pain | BATCH-03 | Hemic, Lymphatic & Immune Systems, Neurological | pmid-21549536 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 272 | 21600455 | 1 | complex-regional-pain-syndrome->contractures | BATCH-02 | Musculoskeletal System, Neurological | pmid-21600455 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 273 | 21644199 | 1 | cellulitis->osteomyelitis | BATCH-02 | Musculoskeletal System, Skin Conditions | pmid-21644199 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 274 | 21668790 | 1 | pseudophakia->retinal-detachment | BATCH-07 | Auditory & Special Senses | pmid-21668790 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 275 | 21756377 | 1 | spermatocele->hypogonadism | BATCH-08 | Endocrine, Genitourinary & Gynecological Systems | pmid-21756377 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 276 | 21832114 | 1 | riedel-s-thyroiditis->hypothyroidism | BATCH-08 | Endocrine | pmid-21832114 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 277 | 21860128 | 1 | bone-tumors->malunion-nonunion-of-fractures | BATCH-02 | Musculoskeletal System | pmid-21860128 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 278 | 21872098 | 1 | complex-regional-pain-syndrome->contractures | BATCH-02 | Musculoskeletal System, Neurological | pmid-21872098 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 279 | 21909645 | 1 | bladder-contracture->urinary-frequency-retention | BATCH-01 | Genitourinary & Gynecological Systems | pmid-21909645 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 280 | 22024068 | 1 | microscopic-colitis->malnutrition-residuals | BATCH-05 | Digestive System, Infectious & Tropical Diseases | pmid-22024068 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 281 | 22041322 | 1 | epidermolysis-bullosa-acquired->esophageal-stricture | BATCH-03 | Digestive System, Skin Conditions | pmid-22041322 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 282 | 22110274 | 1 | levator-ani-syndrome->unexplained-chronic-pain | BATCH-05 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-22110274 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 283 | 22215281 | 1 | diffuse-esophageal-spasm->gerd | BATCH-03 | Digestive System | pmid-22215281 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 284 | 22237486 | 1 | retrograde-ejaculation->erectile-dysfunction | BATCH-08 | Genitourinary & Gynecological Systems | pmid-22237486 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 285 | 22326447 | 1 | lingual-neuralgia->unexplained-chronic-pain | BATCH-05 | Hemic, Lymphatic & Immune Systems, Neurological | pmid-22326447 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 286 | 22419306 | 1 | cervical-strain->post-traumatic-headache | BATCH-02 | Musculoskeletal System, Neurological | pmid-22419306 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 287 | 22462354 | 1 | aortic-aneurysm->hydronephrosis | BATCH-01 | Cardiovascular System, Genitourinary & Gynecological Systems | pmid-22462354 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 288 | 22508876 | 1 | halo-nevus->vitiligo | BATCH-04 | Skin Conditions | pmid-22508876 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 289 | 22693297 | 1 | libman-sacks-endocarditis->cerebrovascular-accident-stroke-residuals | BATCH-05 | Cardiovascular System, Neurological | pmid-22693297 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 290 | 22913604 | 1 | cognitive-disorder->depressive-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-22913604 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 291 | 23015156 | 1 | iliohypogastric-ilioinguinal-nerve-neuralgia->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Neurological | pmid-23015156 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 292 | 23097829 | 1 | atypical-odontalgia->trigeminal-neuralgia | BATCH-01 | Dental & Oral Conditions, Neurological | pmid-23097829 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 293 | 23099051 | 1 | premature-atrial-ventricular-contractions->cardiomyopathy | BATCH-07 | Cardiovascular System | pmid-23099051 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 294 | 23128921 | 1 | excoriation-disorder->scars | BATCH-03 | Mental Disorders, Musculoskeletal System | pmid-23128921 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 295 | 23266056 | 1 | factitious-disorder->scars | BATCH-03 | Mental Disorders, Musculoskeletal System | pmid-23266056 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 296 | 23296640 | 1 | cluster-headache->depressive-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-23296640 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 297 | 23299621 | 1 | guillain-barre-syndrome->depressive-disorder | BATCH-04 | Mental Disorders, Neurological | pmid-23299621 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 298 | 23307686 | 1 | hemipelvectomy->phantom-limb-pain | BATCH-04 | Musculoskeletal System, Neurological | pmid-23307686 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 299 | 23348959 | 1 | chronic-laryngitis->vocal-cord-nodules-polyps-cysts-paralysis | BATCH-02 | Respiratory System | pmid-23348959 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 300 | 23374621 | 1 | rickets->seizure-disorder | BATCH-08 | Musculoskeletal System, Neurological | pmid-23374621 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 301 | 23386770 | 1 | freiberg-s-infraction->osteoarthritis | BATCH-03 | Musculoskeletal System | pmid-23386770 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 302 | 23473088 | 1 | conjunctivitis->corneal-scarring | BATCH-02 | Auditory & Special Senses | pmid-23473088 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 303 | 23606485 | 1 | retrograde-ejaculation->erectile-dysfunction | BATCH-08 | Genitourinary & Gynecological Systems | pmid-23606485 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 304 | 23622200 | 1 | hashimoto-s-encephalopathy->seizure-disorder | BATCH-04 | Endocrine, Neurological | pmid-23622200 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 305 | 23637321 | 1 | churg-strauss-syndrome->asthma | BATCH-02 | Respiratory System | pmid-23637321 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 306 | 23824220 | 1 | kienbock-s-disease->osteoarthritis | BATCH-05 | Musculoskeletal System | pmid-23824220 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 307 | 23943654 | 1 | hallux-valgus->metatarsalgia | BATCH-04 | Musculoskeletal System | pmid-23943654 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 308 | 24021894 | 1 | pseudophakia->retinal-detachment | BATCH-07 | Auditory & Special Senses | pmid-24021894 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 309 | 24068147 | 1 | bullosis-diabeticorum->cellulitis | BATCH-02 | Endocrine, Skin Conditions | pmid-24068147 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 310 | 24088195 | 1 | rosacea->anxiety-disorder | BATCH-08 | Mental Disorders, Skin Conditions | pmid-24088195 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 311 | 24275145 | 1 | rhinitis-vasomotor->migraine-headaches | BATCH-08 | Neurological, Respiratory System | pmid-24275145 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 312 | 24334963 | 1 | nasal-valve-collapse->sleep-apnea | BATCH-06 | Respiratory System | pmid-24334963 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 313 | 24359806 | 1 | strabismus->diplopia | BATCH-08 | Auditory & Special Senses | pmid-24359806 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 314 | 24373177 | 1 | necrobiosis-lipoidica->squamous-cell-carcinoma | BATCH-06 | Endocrine, Skin Conditions | pmid-24373177 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 315 | 24390164 | 1 | strabismus->anxiety-disorder | BATCH-08 | Auditory & Special Senses, Mental Disorders | pmid-24390164 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 316 | 24397709 | 1 | ichthyosis->dry-eye-syndrome | BATCH-04 | Auditory & Special Senses, Skin Conditions | pmid-24397709 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 317 | 24410585 | 1 | pyoderma-gangrenosum->scars | BATCH-07 | Musculoskeletal System, Skin Conditions | pmid-24410585 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 318 | 24439880 | 1 | bacterial-rhinitis->sinusitis | BATCH-01 | Respiratory System | pmid-24439880 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 319 | 24441659 | 1 | malabsorption-syndrome->anemia | BATCH-05 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-24441659 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 320 | 24559872 | 1 | mallet-toes->metatarsalgia | BATCH-05 | Musculoskeletal System | pmid-24559872 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 321 | 24612052 | 1 | premature-atrial-ventricular-contractions->cardiomyopathy | BATCH-07 | Cardiovascular System | pmid-24612052 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 322 | 24616355 | 1 | rickets->loss-of-teeth | BATCH-08 | Dental & Oral Conditions, Musculoskeletal System | pmid-24616355 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 323 | 24703829 | 1 | exploding-head-syndrome->insomnia | BATCH-03 | Mental Disorders | pmid-24703829 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 324 | 24733508 | 1 | miscarriage->anxiety-disorder | BATCH-05 | Infectious & Tropical Diseases, Mental Disorders | pmid-24733508 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 325 | 24745858 | 1 | bundle-branch-block->implantable-cardiac-pacemaker | BATCH-02 | Cardiovascular System | pmid-24745858 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 326 | 24806800 | 1 | spermatocele->varicocele-hydrocele | BATCH-08 | Genitourinary & Gynecological Systems | pmid-24806800 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 327 | 24910552 | 1 | diaphragm-paralysis->sleep-apnea | BATCH-03 | Respiratory System | pmid-24910552 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 328 | 24961444 | 1 | slap-tear->rotator-cuff-injury | BATCH-08 | Musculoskeletal System | pmid-24961444 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 329 | 24974815 | 1 | glaucoma->visual-impairment | BATCH-04 | Auditory & Special Senses | pmid-24974815 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 330 | 25023191 | 1 | chronic-intestinal-pseudo-obstruction->malnutrition-residuals | BATCH-02 | Digestive System, Infectious & Tropical Diseases | pmid-25023191 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 331 | 25039441 | 1 | frontal-fibrosizing-alopecia->depressive-disorder | BATCH-03 | Mental Disorders, Skin Conditions | pmid-25039441 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 332 | 25084973 | 1 | hashimoto-s-encephalopathy->seizure-disorder | BATCH-04 | Endocrine, Neurological | pmid-25084973 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 333 | 25105046 | 1 | ganglion-cysts->carpal-tunnel-syndrome | BATCH-03 | Musculoskeletal System | pmid-25105046 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 334 | 25183236 | 1 | hypoglycemia->seizure-disorder | BATCH-04 | Endocrine, Neurological | pmid-25183236 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 335 | 25250996 | 1 | dermatitis->impetigo | BATCH-03 | Skin Conditions | pmid-25250996 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 336 | 25339433 | 1 | granulomatosis-with-polyangiitis->hearing-loss | BATCH-04 | Auditory & Special Senses, Respiratory System | pmid-25339433 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 337 | 25505684 | 1 | bipolar-disorder->hyperparathyroidism | BATCH-01 | Endocrine, Mental Disorders | pmid-25505684 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 338 | 25565431 | 1 | miscarriage->anxiety-disorder | BATCH-05 | Infectious & Tropical Diseases, Mental Disorders | pmid-25565431 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 339 | 25577231 | 1 | bladder-pain-syndrome-interstitial-cystitis->depressive-disorder | BATCH-01 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-25577231 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 340 | 25584342 | 1 | benign-migratory-glossitis->psoriasis | BATCH-01 | Dental & Oral Conditions, Skin Conditions | pmid-25584342 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 341 | 25629442 | 1 | female-infertility->depressive-disorder | BATCH-03 | Infectious & Tropical Diseases, Mental Disorders | pmid-25629442 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 342 | 25642253 | 1 | leishmaniasis->anemia | BATCH-05 | Hemic, Lymphatic & Immune Systems, Infectious & Tropical Diseases | pmid-25642253 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 343 | 25732447 | 1 | chemical-pneumonitis->interstitial-lung-disease | BATCH-02 | Respiratory System | pmid-25732447 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 344 | 25762348 | 1 | chemical-pneumonitis->interstitial-lung-disease | BATCH-02 | Respiratory System | pmid-25762348 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 345 | 25762881 | 1 | de-quervain-s-tenosynovitis->carpal-tunnel-syndrome | BATCH-03 | Musculoskeletal System | pmid-25762881 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 346 | 25774930 | 1 | cannabinoid-hyperemesis-syndrome->esophagitis | BATCH-02 | Digestive System | pmid-25774930 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 347 | 25868960 | 1 | hypertensive-retinopathy->visual-impairment | BATCH-04 | Auditory & Special Senses | pmid-25868960 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 348 | 25922734 | 1 | pneumothorax->hemothorax | BATCH-07 | Respiratory System | pmid-25922734 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 349 | 26003379 | 1 | bipolar-disorder->hypothyroidism | BATCH-01 | Endocrine, Mental Disorders | pmid-26003379 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 350 | 26087832 | 1 | bladder-contracture->urinary-frequency-retention | BATCH-01 | Genitourinary & Gynecological Systems | pmid-26087832 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 351 | 26152504 | 1 | laryngomalacia->dysphagia | BATCH-05 | Digestive System, Respiratory System | pmid-26152504 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 352 | 26164737 | 1 | hyperopia->glaucoma | BATCH-04 | Auditory & Special Senses | pmid-26164737 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 353 | 26200816 | 1 | riedel-s-thyroiditis->hypoparathyroidism | BATCH-08 | Endocrine | pmid-26200816 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 354 | 26222114 | 1 | blindness->depressive-disorder | BATCH-02 | Auditory & Special Senses, Mental Disorders | pmid-26222114 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 355 | 26246258 | 1 | hallux-valgus->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-26246258 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 356 | 26373316 | 1 | heart-valve-disorders->cardiac-inflammatory-disease | BATCH-04 | Cardiovascular System | pmid-26373316 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 357 | 26429686 | 1 | bulimia-nervosa->dental-abrasion-erosion-abfraction | BATCH-02 | Dental & Oral Conditions, Mental Disorders | pmid-26429686 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 358 | 26439762 | 1 | delayed-ejaculation->depressive-disorder | BATCH-03 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-26439762 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 359 | 26448354 | 1 | hemothorax->anemia | BATCH-04 | Hemic, Lymphatic & Immune Systems, Respiratory System | pmid-26448354 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 360 | 26513168 | 1 | hairy-cell-leukemia->anemia | BATCH-04 | Hemic, Lymphatic & Immune Systems | pmid-26513168 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 361 | 26540080 | 1 | dementia->anxiety-disorder | BATCH-03 | Mental Disorders, Neurological | pmid-26540080 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 362 | 26710910 | 1 | microscopic-polyangiitis->peripheral-neuropathy | BATCH-05 | Neurological, Respiratory System | pmid-26710910 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 363 | 26718959 | 1 | labyrinthitis->hearing-loss | BATCH-05 | Auditory & Special Senses | pmid-26718959 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 364 | 26723485 | 1 | cracked-tooth-syndrome->loss-of-teeth | BATCH-02 | Dental & Oral Conditions | pmid-26723485 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 365 | 26730054 | 1 | gastrointestinal-stromal-tumors->anemia | BATCH-03 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-26730054 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 366 | 26749953 | 1 | complex-regional-pain-syndrome->contractures | BATCH-02 | Musculoskeletal System, Neurological | pmid-26749953 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 367 | 26762471 | 1 | pleurisy->pleural-effusion | BATCH-07 | Respiratory System | pmid-26762471 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 368 | 26949357 | 1 | ichthyosis->dry-eye-syndrome | BATCH-04 | Auditory & Special Senses, Skin Conditions | pmid-26949357 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 369 | 26954304 | 1 | rosacea->depressive-disorder | BATCH-08 | Mental Disorders, Skin Conditions | pmid-26954304 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 370 | 26972260 | 1 | stress-fractures->malunion-nonunion-of-fractures | BATCH-08 | Musculoskeletal System | pmid-26972260 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 371 | 26993664 | 1 | hypopituitarism->osteopenia | BATCH-04 | Endocrine, Musculoskeletal System | pmid-26993664 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 372 | 27073226 | 1 | postherpetic-neuralgia->insomnia | BATCH-07 | Mental Disorders, Neurological | pmid-27073226 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 373 | 27226264 | 1 | bipolar-disorder->hypothyroidism | BATCH-01 | Endocrine, Mental Disorders | pmid-27226264 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 374 | 27244076 | 1 | fournier-s-gangrene->scars | BATCH-03 | Genitourinary & Gynecological Systems, Musculoskeletal System | pmid-27244076 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 375 | 27411077 | 1 | gastritis->anemia | BATCH-03 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-27411077 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 376 | 27464753 | 1 | hypoglycemia->seizure-disorder | BATCH-04 | Endocrine, Neurological | pmid-27464753 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 377 | 27466221 | 1 | hill-sachs-lesion->post-traumatic-osteoarthritis | BATCH-04 | Musculoskeletal System | pmid-27466221 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 378 | 27489318 | 1 | legg-calve-perthes-disease->osteoarthritis | BATCH-05 | Musculoskeletal System | pmid-27489318 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 379 | 27516401 | 1 | halitosis->depressive-disorder | BATCH-04 | Dental & Oral Conditions, Mental Disorders | pmid-27516401 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 380 | 27518547 | 1 | dry-eye-syndrome->depressive-disorder | BATCH-03 | Auditory & Special Senses, Mental Disorders | pmid-27518547 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 381 | 27567033 | 1 | hyperhidrosis->anxiety-disorder | BATCH-04 | Mental Disorders, Skin Conditions | pmid-27567033 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 382 | 27578469 | 1 | polymyositis->interstitial-lung-disease | BATCH-07 | Hemic, Lymphatic & Immune Systems, Respiratory System | pmid-27578469 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 383 | 27651232 | 1 | strabismus->anxiety-disorder | BATCH-08 | Auditory & Special Senses, Mental Disorders | pmid-27651232 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 384 | 27694264 | 1 | cluster-headache->depressive-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-27694264 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 385 | 27698632 | 1 | gamekeeper-s-thumb->osteoarthritis | BATCH-03 | Musculoskeletal System | pmid-27698632 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 386 | 27702858 | 1 | sick-sinus-syndrome->dizziness | BATCH-08 | Auditory & Special Senses, Cardiovascular System | pmid-27702858 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 387 | 27703382 | 1 | bagassosis->interstitial-lung-disease | BATCH-01 | Respiratory System | pmid-27703382 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 388 | 27712641 | 1 | levator-ani-syndrome->unexplained-chronic-pain | BATCH-05 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-27712641 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 389 | 27749997 | 1 | dumping-syndrome->malnutrition-residuals | BATCH-03 | Digestive System, Infectious & Tropical Diseases | pmid-27749997 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 390 | 27796166 | 1 | bruxism-awake-sleep->tmj-disorder | BATCH-02 | Dental & Oral Conditions | pmid-27796166 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 391 | 27811461 | 1 | fitz-hugh-curtis-syndrome->female-infertility | BATCH-03 | Digestive System, Infectious & Tropical Diseases | pmid-27811461 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 392 | 27828690 | 1 | riedel-s-thyroiditis->hypothyroidism | BATCH-08 | Endocrine | pmid-27828690 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 393 | 27932857 | 1 | choroiditis->retinal-detachment | BATCH-02 | Auditory & Special Senses | pmid-27932857 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 394 | 27965284 | 1 | microscopic-colitis->malnutrition-residuals | BATCH-05 | Digestive System, Infectious & Tropical Diseases | pmid-27965284 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 395 | 28002123 | 1 | dizziness->anxiety-disorder | BATCH-03 | Auditory & Special Senses, Mental Disorders | pmid-28002123 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 396 | 28007053 | 1 | bullosis-diabeticorum->cellulitis | BATCH-02 | Endocrine, Skin Conditions | pmid-28007053 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 397 | 28040524 | 1 | keratitis->corneal-scarring | BATCH-04 | Auditory & Special Senses | pmid-28040524 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 398 | 28073974 | 1 | female-infertility->depressive-disorder | BATCH-03 | Infectious & Tropical Diseases, Mental Disorders | pmid-28073974 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 399 | 28112014 | 1 | laryngeal-stenosis->sleep-apnea | BATCH-05 | Respiratory System | pmid-28112014 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 400 | 28114093 | 1 | cotard-s-syndrome->depressive-disorder | BATCH-02 | Mental Disorders | pmid-28114093 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 401 | 28146614 | 1 | bipolar-disorder->tardive-dyskinesia | BATCH-01 | Mental Disorders, Neurological | pmid-28146614 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 402 | 28239978 | 1 | dwarfism->sleep-apnea | BATCH-03 | Endocrine, Respiratory System | pmid-28239978 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 403 | 28340150 | 1 | bundle-branch-block->implantable-cardiac-pacemaker | BATCH-02 | Cardiovascular System | pmid-28340150 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 404 | 28380101 | 1 | keratitis->corneal-scarring | BATCH-04 | Auditory & Special Senses | pmid-28380101 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 405 | 28387641 | 1 | hydrocephalus->visual-impairment | BATCH-04 | Auditory & Special Senses, Neurological | pmid-28387641 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 406 | 28397169 | 1 | muscular-dystrophy->sleep-apnea | BATCH-06 | Neurological, Respiratory System | pmid-28397169 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 407 | 28506603 | 1 | choroiditis->retinal-detachment | BATCH-02 | Auditory & Special Senses | pmid-28506603 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 408 | 28537045 | 1 | meatal-stenosis->hydronephrosis | BATCH-05 | Genitourinary & Gynecological Systems | pmid-28537045 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 409 | 28567234 | 1 | balanitis-balanoposthitis->phimosis | BATCH-01 | Genitourinary & Gynecological Systems | pmid-28567234 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 410 | 28579215 | 1 | choroiditis->retinal-detachment | BATCH-02 | Auditory & Special Senses | pmid-28579215 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 411 | 28608052 | 1 | rickets->loss-of-teeth | BATCH-08 | Dental & Oral Conditions, Musculoskeletal System | pmid-28608052 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 412 | 28614400 | 1 | farmer-s-lung->pulmonary-fibrosis | BATCH-03 | Respiratory System | pmid-28614400 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 413 | 28632967 | 1 | early-onset-peripheral-neuropathy->pes-cavus | BATCH-03 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-28632967 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 414 | 28676363 | 1 | coccydynia->depressive-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-28676363 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 415 | 28676916 | 1 | hammertoe->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-28676916 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 416 | 28687463 | 1 | eosinophilic-bronchitis->asthma | BATCH-03 | Respiratory System | pmid-28687463 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 417 | 28711167 | 1 | neuroblastoma->hypertension | BATCH-06 | Cardiovascular System, Endocrine | pmid-28711167 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 418 | 28722973 | 1 | cystitis-or-neurogenic-bladder->kidney-stones | BATCH-02 | Genitourinary & Gynecological Systems | pmid-28722973 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 419 | 28778699 | 1 | chronic-pelvic-pain-syndrome->endometriosis | BATCH-02 | Genitourinary & Gynecological Systems | pmid-28778699 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 420 | 28887635 | 1 | biliary-tract-cancer->malnutrition-residuals | BATCH-01 | Infectious & Tropical Diseases, Oncological Conditions | pmid-28887635 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 421 | 28929982 | 1 | postpartum-thyroiditis->depressive-disorder | BATCH-07 | Endocrine, Mental Disorders | pmid-28929982 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 422 | 28990698 | 1 | bladder-pain-syndrome-interstitial-cystitis->depressive-disorder | BATCH-01 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-28990698 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 423 | 29032195 | 1 | corneal-scarring->visual-impairment | BATCH-02 | Auditory & Special Senses | pmid-29032195 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 424 | 29073634 | 1 | sleepwalking-disorder->depressive-disorder | BATCH-08 | Mental Disorders | pmid-29073634 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 425 | 29150768 | 1 | kaposi-s-sarcoma->cellulitis | BATCH-04 | Cardiovascular System, Skin Conditions | pmid-29150768 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 426 | 29189171 | 1 | inappropriate-sinus-tachycardia->dizziness | BATCH-04 | Auditory & Special Senses, Cardiovascular System | pmid-29189171 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 427 | 29222544 | 1 | hearing-loss->cognitive-disorder | BATCH-04 | Auditory & Special Senses, Neurological | pmid-29222544 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 428 | 29316928 | 1 | polymyalgia-rheumatica->osteoporosis | BATCH-07 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-29316928 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 429 | 29362036 | 1 | mallet-toes->metatarsalgia | BATCH-05 | Musculoskeletal System | pmid-29362036 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 430 | 29380231 | 1 | riedel-s-thyroiditis->hypothyroidism | BATCH-08 | Endocrine | pmid-29380231 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 431 | 29413774 | 1 | hammertoe->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-29413774 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 432 | 29510786 | 1 | flexor-hallucis-longus-tendinitis->unexplained-chronic-pain | BATCH-03 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-29510786 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 433 | 29516093 | 1 | frontal-fibrosizing-alopecia->depressive-disorder | BATCH-03 | Mental Disorders, Skin Conditions | pmid-29516093 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 434 | 29549407 | 1 | kienbock-s-disease->osteoarthritis | BATCH-05 | Musculoskeletal System | pmid-29549407 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 435 | 29590494 | 1 | bipolar-disorder->hyperparathyroidism | BATCH-01 | Endocrine, Mental Disorders | pmid-29590494 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 436 | 29628376 | 1 | bronchitis->copd | BATCH-02 | Respiratory System | pmid-29628376 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 437 | 29637936 | 1 | churg-strauss-syndrome->asthma | BATCH-02 | Respiratory System | pmid-29637936 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 438 | 29724499 | 1 | carcinoid-syndrome->malnutrition-residuals | BATCH-02 | Endocrine, Infectious & Tropical Diseases | pmid-29724499 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 439 | 29877952 | 1 | chronic-intestinal-pseudo-obstruction->malnutrition-residuals | BATCH-02 | Digestive System, Infectious & Tropical Diseases | pmid-29877952 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 440 | 29888236 | 1 | diffuse-esophageal-spasm->gerd | BATCH-03 | Digestive System | pmid-29888236 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 441 | 29891017 | 1 | otosclerosis->hearing-loss | BATCH-06 | Auditory & Special Senses | pmid-29891017 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 442 | 29926490 | 1 | gingivitis->periodontitis | BATCH-04 | Dental & Oral Conditions | pmid-29926490 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 443 | 29926948 | 1 | dental-abrasion-erosion-abfraction->dentin-hypersensitivity | BATCH-03 | Dental & Oral Conditions | pmid-29926948 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 444 | 29985213 | 1 | encephalitis->cognitive-disorder | BATCH-03 | Neurological | pmid-29985213 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 445 | 29986022 | 1 | decubitus-ulcers->osteomyelitis | BATCH-03 | Musculoskeletal System, Skin Conditions | pmid-29986022 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 446 | 30002207 | 1 | lichen-planus->squamous-cell-carcinoma | BATCH-05 | Skin Conditions | pmid-30002207 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 447 | 30022021 | 1 | pyoderma-gangrenosum->scars | BATCH-07 | Musculoskeletal System, Skin Conditions | pmid-30022021 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 448 | 30076494 | 1 | central-cord-syndrome->urinary-incontinence | BATCH-02 | Genitourinary & Gynecological Systems, Neurological | pmid-30076494 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 449 | 30080255 | 1 | alcohol-use-disorder->chronic-liver-disease | BATCH-01 | Digestive System, Mental Disorders | pmid-30080255 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 450 | 30088450 | 1 | scleredema->interstitial-lung-disease | BATCH-08 | Endocrine, Respiratory System | pmid-30088450 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 451 | 30107864 | 1 | cerebrovascular-accident-stroke-residuals->depressive-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-30107864 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 452 | 30141437 | 1 | leishmaniasis->anemia | BATCH-05 | Hemic, Lymphatic & Immune Systems, Infectious & Tropical Diseases | pmid-30141437 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 453 | 30142407 | 1 | spermatocele->hypogonadism | BATCH-08 | Endocrine, Genitourinary & Gynecological Systems | pmid-30142407 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 454 | 30142753 | 1 | guillain-barre-syndrome->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Neurological | pmid-30142753 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 455 | 30339636 | 1 | scotoma->cerebrovascular-accident-stroke-residuals | BATCH-08 | Auditory & Special Senses, Neurological | pmid-30339636 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 456 | 30368389 | 1 | cleft-lip-palate-residuals->otitis-media | BATCH-02 | Auditory & Special Senses, Dental & Oral Conditions | pmid-30368389 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 457 | 30392161 | 1 | polymyositis->interstitial-lung-disease | BATCH-07 | Hemic, Lymphatic & Immune Systems, Respiratory System | pmid-30392161 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 458 | 30393064 | 1 | peripheral-aneurysm->amputation-or-loss-of-use | BATCH-07 | Cardiovascular System, Musculoskeletal System | pmid-30393064 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 459 | 30407258 | 1 | diverticulitis->irritable-bowel-syndrome | BATCH-03 | Digestive System | pmid-30407258 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 460 | 30453930 | 1 | sever-s-disease->stress-fractures | BATCH-08 | Musculoskeletal System | pmid-30453930 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 461 | 30466187 | 1 | rosacea->depressive-disorder | BATCH-08 | Mental Disorders, Skin Conditions | pmid-30466187 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 462 | 30474244 | 1 | normal-pressure-hydrocephalus->apathy | BATCH-06 | Mental Disorders, Neurological | pmid-30474244 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 463 | 30557132 | 1 | dermatomyositis->dysphagia | BATCH-03 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-30557132 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 464 | 30586772 | 1 | heart-block->cardiomyopathy | BATCH-04 | Cardiovascular System | pmid-30586772 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 465 | 30589926 | 1 | laryngomalacia->dysphagia | BATCH-05 | Digestive System, Respiratory System | pmid-30589926 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 466 | 30651152 | 1 | cognitive-disorder->depressive-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-30651152 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 467 | 30711712 | 1 | cerebrovascular-accident-stroke-residuals->depressive-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-30711712 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 468 | 30715032 | 1 | nasal-valve-collapse->sleep-apnea | BATCH-06 | Respiratory System | pmid-30715032 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 469 | 30739339 | 1 | benign-migratory-glossitis->psoriasis | BATCH-01 | Dental & Oral Conditions, Skin Conditions | pmid-30739339 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 470 | 30747906 | 1 | complex-regional-pain-syndrome->osteoporosis | BATCH-02 | Musculoskeletal System, Neurological | pmid-30747906 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 471 | 30820946 | 1 | dysplastic-nevus-syndrome->skin-cancer | BATCH-03 | Oncological Conditions, Skin Conditions | pmid-30820946 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 472 | 30859045 | 1 | dupuytren-s-contracture->trigger-finger | BATCH-03 | Musculoskeletal System | pmid-30859045 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 473 | 30870808 | 1 | necrobiosis-lipoidica->squamous-cell-carcinoma | BATCH-06 | Endocrine, Skin Conditions | pmid-30870808 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 474 | 30883381 | 1 | orthostatic-hypotension->dizziness | BATCH-06 | Auditory & Special Senses, Cardiovascular System | pmid-30883381 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 475 | 30885540 | 1 | cystitis-or-neurogenic-bladder->kidney-stones | BATCH-02 | Genitourinary & Gynecological Systems | pmid-30885540 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 476 | 30901304 | 1 | corneal-scarring->visual-impairment | BATCH-02 | Auditory & Special Senses | pmid-30901304 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 477 | 30938347 | 1 | chronic-laryngitis->vocal-cord-nodules-polyps-cysts-paralysis | BATCH-02 | Respiratory System | pmid-30938347 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 478 | 30944007 | 1 | porphyria-cutanea-tarda->liver-cancer | BATCH-07 | Oncological Conditions, Skin Conditions | pmid-30944007 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 479 | 31012534 | 1 | polymyositis->dysphagia | BATCH-07 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-31012534 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 480 | 31054494 | 1 | sever-s-disease->stress-fractures | BATCH-08 | Musculoskeletal System | pmid-31054494 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 481 | 31142635 | 1 | dementia->urinary-incontinence | BATCH-03 | Genitourinary & Gynecological Systems, Neurological | pmid-31142635 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 482 | 31146673 | 1 | scotoma->migraine-headaches | BATCH-08 | Auditory & Special Senses, Neurological | pmid-31146673 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 483 | 31310315 | 1 | dry-eye-syndrome->insomnia | BATCH-03 | Auditory & Special Senses, Mental Disorders | pmid-31310315 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 484 | 31325324 | 1 | muscle-hernias->peripheral-neuropathy | BATCH-06 | Musculoskeletal System, Neurological | pmid-31325324 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 485 | 31369576 | 1 | guillain-barre-syndrome->depressive-disorder | BATCH-04 | Mental Disorders, Neurological | pmid-31369576 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 486 | 31377769 | 1 | libman-sacks-endocarditis->heart-valve-disorders | BATCH-05 | Cardiovascular System | pmid-31377769 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 487 | 31418718 | 1 | conductive-hearing-loss->tinnitus | BATCH-02 | Auditory & Special Senses | pmid-31418718 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 488 | 31455543 | 1 | phimosis->urinary-frequency-retention | BATCH-07 | Genitourinary & Gynecological Systems | pmid-31455543 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 489 | 31528595 | 1 | somatostatinoma->cholelithiasis | BATCH-08 | Digestive System, Endocrine | pmid-31528595 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 490 | 31552596 | 1 | postpartum-thyroiditis->depressive-disorder | BATCH-07 | Endocrine, Mental Disorders | pmid-31552596 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 491 | 31586582 | 1 | strabismus->diplopia | BATCH-08 | Auditory & Special Senses | pmid-31586582 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 492 | 31650460 | 1 | selective-mutism->social-anxiety-disorder | BATCH-08 | Mental Disorders | pmid-31650460 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 493 | 31804047 | 1 | erythroplasia-of-queyrat->squamous-cell-carcinoma | BATCH-03 | Skin Conditions | pmid-31804047 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 494 | 31862211 | 1 | chronic-pelvic-pain-syndrome->endometriosis | BATCH-02 | Genitourinary & Gynecological Systems | pmid-31862211 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 495 | 31956092 | 1 | spina-bifida->chronic-kidney-disease | BATCH-08 | Genitourinary & Gynecological Systems, Neurological | pmid-31956092 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 496 | 31971747 | 1 | decubitus-ulcers->osteomyelitis | BATCH-03 | Musculoskeletal System, Skin Conditions | pmid-31971747 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 497 | 32008574 | 1 | cellulitis->osteomyelitis | BATCH-02 | Musculoskeletal System, Skin Conditions | pmid-32008574 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 498 | 32016441 | 1 | dermatitis->insomnia | BATCH-03 | Mental Disorders, Skin Conditions | pmid-32016441 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 499 | 32115093 | 1 | gamekeeper-s-thumb->osteoarthritis | BATCH-03 | Musculoskeletal System | pmid-32115093 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 500 | 32160869 | 1 | scleritis->systemic-lupus-erythematosus | BATCH-08 | Auditory & Special Senses, Hemic, Lymphatic & Immune Systems | pmid-32160869 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 501 | 32190181 | 1 | muscle-hernias->peripheral-neuropathy | BATCH-06 | Musculoskeletal System, Neurological | pmid-32190181 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 502 | 32192820 | 1 | guillain-barre-syndrome->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Neurological | pmid-32192820 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 503 | 32250441 | 1 | lichen-planus->depressive-disorder | BATCH-05 | Mental Disorders, Skin Conditions | pmid-32250441 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 504 | 32274162 | 1 | pleural-effusion->pneumothorax | BATCH-07 | Respiratory System | pmid-32274162 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 505 | 32282101 | 1 | exploding-head-syndrome->insomnia | BATCH-03 | Mental Disorders | pmid-32282101 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 506 | 32299198 | 1 | epididymitis-orchitis->testicular-atrophy | BATCH-03 | Genitourinary & Gynecological Systems | pmid-32299198 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 507 | 32337606 | 1 | pleural-effusion->pneumothorax | BATCH-07 | Respiratory System | pmid-32337606 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 508 | 32352164 | 1 | multiple-endocrine-neoplasia->insulinoma | BATCH-06 | Endocrine | pmid-32352164 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 509 | 32362873 | 1 | postpartum-thyroiditis->hypothyroidism | BATCH-07 | Endocrine | pmid-32362873 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 510 | 32379092 | 1 | seborrheic-dermatitis->hiv-aids | BATCH-08 | Hemic, Lymphatic & Immune Systems, Skin Conditions | pmid-32379092 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 511 | 32388798 | 1 | multiple-endocrine-neoplasia->pheochromocytoma | BATCH-06 | Endocrine | pmid-32388798 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 512 | 32457534 | 1 | dumping-syndrome->malnutrition-residuals | BATCH-03 | Digestive System, Infectious & Tropical Diseases | pmid-32457534 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 513 | 32495003 | 1 | bacterial-rhinitis->sinusitis | BATCH-01 | Respiratory System | pmid-32495003 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 514 | 32496733 | 1 | scotoma->multiple-sclerosis | BATCH-08 | Auditory & Special Senses, Neurological | pmid-32496733 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 515 | 32505725 | 1 | freiberg-s-infraction->osteoarthritis | BATCH-03 | Musculoskeletal System | pmid-32505725 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 516 | 32526639 | 1 | postural-orthostatic-tachycardia-syndrome->cognitive-disorder | BATCH-07 | Cardiovascular System, Neurological | pmid-32526639 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 517 | 32531105 | 1 | contact-dermatitis->cellulitis | BATCH-02 | Skin Conditions | pmid-32531105 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 518 | 32552169 | 1 | stress-urinary-incontinence->depressive-disorder | BATCH-08 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-32552169 | NOT_IN_DECAY_518 | E1-b[203] |
| 519 | 32579853 | 1 | slap-tear->shoulder-condition | BATCH-08 | Musculoskeletal System | pmid-32579853 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 520 | 32676936 | 1 | restless-leg-syndrome->anxiety-disorder | BATCH-07 | Mental Disorders, Neurological | pmid-32676936 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 521 | 32685792 | 1 | cicatricial-pemphigoid->corneal-scarring | BATCH-02 | Auditory & Special Senses, Skin Conditions | pmid-32685792 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 522 | 32702227 | 1 | hashimoto-s-encephalopathy->depressive-disorder | BATCH-04 | Endocrine, Mental Disorders | pmid-32702227 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 523 | 32705920 | 1 | erythroplasia-of-queyrat->squamous-cell-carcinoma | BATCH-03 | Skin Conditions | pmid-32705920 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 524 | 32740854 | 1 | muscular-dystrophy->sleep-apnea | BATCH-06 | Neurological, Respiratory System | pmid-32740854 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 525 | 32742947 | 1 | blindness->depressive-disorder | BATCH-02 | Auditory & Special Senses, Mental Disorders | pmid-32742947 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 526 | 32753975 | 1 | halitosis->depressive-disorder | BATCH-04 | Dental & Oral Conditions, Mental Disorders | pmid-32753975 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 527 | 32809628 | 1 | separation-anxiety-disorder->anxiety-disorder | BATCH-08 | Mental Disorders | pmid-32809628 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 528 | 32809652 | 1 | exploding-head-syndrome->insomnia | BATCH-03 | Mental Disorders | pmid-32809652 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 529 | 32888662 | 1 | cotard-s-syndrome->depressive-disorder | BATCH-02 | Mental Disorders | pmid-32888662 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 530 | 32896360 | 1 | laryngomalacia->sleep-apnea | BATCH-05 | Respiratory System | pmid-32896360 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 531 | 33019802 | 1 | morton-s-neuroma->metatarsalgia | BATCH-06 | Musculoskeletal System | pmid-33019802 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 532 | 33044653 | 1 | epididymitis-orchitis->testicular-atrophy | BATCH-03 | Genitourinary & Gynecological Systems | pmid-33044653 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 533 | 33077029 | 1 | diverticulosis->diverticulitis | BATCH-03 | Digestive System | pmid-33077029 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 534 | 33082921 | 1 | labyrinthitis->hearing-loss | BATCH-05 | Auditory & Special Senses | pmid-33082921 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 535 | 33085286 | 1 | coccydynia->depressive-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-33085286 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 536 | 33093692 | 1 | diverticulosis->diverticulitis | BATCH-03 | Digestive System | pmid-33093692 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 537 | 33105147 | 1 | fungal-skin-infection->cellulitis | BATCH-03 | Skin Conditions | pmid-33105147 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 538 | 33115185 | 1 | epicondylitis->ulnar-neuropathy | BATCH-03 | Musculoskeletal System, Neurological | pmid-33115185 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 539 | 33141988 | 1 | gingivitis->periodontitis | BATCH-04 | Dental & Oral Conditions | pmid-33141988 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 540 | 33168237 | 1 | morton-s-neuroma->metatarsalgia | BATCH-06 | Musculoskeletal System | pmid-33168237 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 541 | 33221413 | 1 | spina-bifida->depressive-disorder | BATCH-08 | Mental Disorders, Neurological | pmid-33221413 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 542 | 33224097 | 1 | cyclic-vomiting-syndrome->depressive-disorder | BATCH-02 | Digestive System, Mental Disorders | pmid-33224097 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 543 | 33280488 | 1 | postural-orthostatic-tachycardia-syndrome->cognitive-disorder | BATCH-07 | Cardiovascular System, Neurological | pmid-33280488 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 544 | 33294233 | 1 | cannabinoid-hyperemesis-syndrome->esophagitis | BATCH-02 | Digestive System | pmid-33294233 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 545 | 33314531 | 1 | liver-abscess->pleural-effusion | BATCH-05 | Digestive System, Respiratory System | pmid-33314531 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 546 | 33392830 | 1 | bipolar-disorder->renal-toxicity | BATCH-01 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-33392830 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 547 | 33403718 | 1 | rosacea->dry-eye-syndrome | BATCH-08 | Auditory & Special Senses, Skin Conditions | pmid-33403718 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 548 | 33414529 | 1 | corneal-scarring->visual-impairment | BATCH-02 | Auditory & Special Senses | pmid-33414529 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 549 | 33421635 | 1 | dry-eye-syndrome->insomnia | BATCH-03 | Auditory & Special Senses, Mental Disorders | pmid-33421635 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 550 | 33437694 | 1 | leishmaniasis->thrombocytopenia | BATCH-05 | Hemic, Lymphatic & Immune Systems, Infectious & Tropical Diseases | pmid-33437694 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 551 | 33462894 | 1 | miscarriage->female-infertility | BATCH-05 | Infectious & Tropical Diseases | pmid-33462894 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 552 | 33505873 | 1 | cystitis->overactive-bladder | BATCH-02 | Genitourinary & Gynecological Systems | pmid-33505873 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 553 | 33505900 | 1 | menetrier-s-disease->malnutrition-residuals | BATCH-05 | Digestive System, Infectious & Tropical Diseases | pmid-33505900 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 554 | 33506102 | 1 | pleura-cancer->pleural-effusion | BATCH-07 | Oncological Conditions, Respiratory System | pmid-33506102 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 555 | 33515066 | 1 | livedo-reticularis->cerebrovascular-accident-stroke-residuals | BATCH-05 | Cardiovascular System, Neurological | pmid-33515066 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 556 | 33569989 | 1 | spermatocele->varicocele-hydrocele | BATCH-08 | Genitourinary & Gynecological Systems | pmid-33569989 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 557 | 33597314 | 1 | multiple-endocrine-neoplasia->gastrinoma | BATCH-06 | Endocrine | pmid-33597314 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 558 | 33615403 | 1 | stress-fractures->malunion-nonunion-of-fractures | BATCH-08 | Musculoskeletal System | pmid-33615403 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 559 | 33623768 | 1 | fasciitis->amputation-or-loss-of-use | BATCH-03 | Musculoskeletal System | pmid-33623768 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 560 | 33685488 | 1 | miscarriage->depressive-disorder | BATCH-05 | Infectious & Tropical Diseases, Mental Disorders | pmid-33685488 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 561 | 33705003 | 1 | cleft-lip-palate-residuals->otitis-media | BATCH-02 | Auditory & Special Senses, Dental & Oral Conditions | pmid-33705003 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 562 | 33708984 | 1 | pulmonary-langerhans-cell-histiocytosis->pneumothorax | BATCH-07 | Respiratory System | pmid-33708984 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 563 | 33713559 | 1 | rhinitis-vasomotor->migraine-headaches | BATCH-08 | Neurological, Respiratory System | pmid-33713559 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 564 | 33727769 | 1 | diverticulitis->irritable-bowel-syndrome | BATCH-03 | Digestive System | pmid-33727769 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 565 | 33841685 | 1 | keloids->depressive-disorder | BATCH-04 | Mental Disorders, Skin Conditions | pmid-33841685 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 566 | 33844308 | 1 | contact-dermatitis->cellulitis | BATCH-02 | Skin Conditions | pmid-33844308 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 567 | 33860536 | 1 | excoriation-disorder->scars | BATCH-03 | Mental Disorders, Musculoskeletal System | pmid-33860536 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 568 | 33865875 | 1 | glaucoma->visual-impairment | BATCH-04 | Auditory & Special Senses | pmid-33865875 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 569 | 33900448 | 1 | scotoma->seizure-disorder | BATCH-08 | Auditory & Special Senses, Neurological | pmid-33900448 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 570 | 33927518 | 1 | scotoma->migraine-headaches | BATCH-08 | Auditory & Special Senses, Neurological | pmid-33927518 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 571 | 33948183 | 1 | epidermolysis-bullosa-acquired->esophageal-stricture | BATCH-03 | Digestive System, Skin Conditions | pmid-33948183 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 572 | 33952255 | 1 | scleredema->diabetes-mellitus | BATCH-08 | Endocrine | pmid-33952255 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 573 | 33957435 | 1 | cryptogenic-organizing-pneumonia->pulmonary-fibrosis | BATCH-02 | Respiratory System | pmid-33957435 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 574 | 33968466 | 1 | occipital-neuralgia->migraine-headaches | BATCH-06 | Neurological | pmid-33968466 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 575 | 34006687 | 1 | hashimoto-s-encephalopathy->seizure-disorder | BATCH-04 | Endocrine, Neurological | pmid-34006687 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 576 | 34061124 | 1 | hashimoto-s-encephalopathy->cognitive-disorder | BATCH-04 | Endocrine, Neurological | pmid-34061124 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 577 | 34133395 | 1 | joint-replacement-residuals->deep-vein-thrombosis | BATCH-04 | Cardiovascular System, Musculoskeletal System | pmid-34133395 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 578 | 34158938 | 1 | greater-trochanteric-pain-syndrome->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-34158938 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 579 | 34190853 | 1 | hyperhidrosis->anxiety-disorder | BATCH-04 | Mental Disorders, Skin Conditions | pmid-34190853 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 580 | 34204752 | 1 | halitosis->depressive-disorder | BATCH-04 | Dental & Oral Conditions, Mental Disorders | pmid-34204752 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 581 | 34209731 | 1 | rosacea->dry-eye-syndrome | BATCH-08 | Auditory & Special Senses, Skin Conditions | pmid-34209731 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 582 | 34272007 | 1 | frontal-fibrosizing-alopecia->loss-of-eyebrow | BATCH-03 | Auditory & Special Senses, Skin Conditions | pmid-34272007 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 583 | 34314015 | 1 | encephalitis->cognitive-disorder | BATCH-03 | Neurological | pmid-34314015 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 584 | 34349846 | 1 | chemical-pneumonitis->interstitial-lung-disease | BATCH-02 | Respiratory System | pmid-34349846 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 585 | 34377938 | 1 | charles-bonnet-syndrome->anxiety-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-34377938 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 586 | 34400910 | 1 | sialadenitis->xerostomia | BATCH-08 | Dental & Oral Conditions | pmid-34400910 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 587 | 34430383 | 1 | spina-bifida->chronic-kidney-disease | BATCH-08 | Genitourinary & Gynecological Systems, Neurological | pmid-34430383 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 588 | 34479179 | 1 | chronic-intestinal-pseudo-obstruction->malnutrition-residuals | BATCH-02 | Digestive System, Infectious & Tropical Diseases | pmid-34479179 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 589 | 34487632 | 1 | scotoma->cerebrovascular-accident-stroke-residuals | BATCH-08 | Auditory & Special Senses, Neurological | pmid-34487632 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 590 | 34531134 | 1 | small-intestine-cancer->anemia | BATCH-08 | Hemic, Lymphatic & Immune Systems, Oncological Conditions | pmid-34531134 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 591 | 34531270 | 1 | sever-s-disease->stress-fractures | BATCH-08 | Musculoskeletal System | pmid-34531270 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 592 | 34541740 | 1 | pneumonia-residuals->copd | BATCH-07 | Respiratory System | pmid-34541740 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 593 | 34546985 | 1 | patellar-subluxation->patellofemoral-pain-syndrome | BATCH-06 | Musculoskeletal System | pmid-34546985 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 594 | 34598813 | 1 | carcinoid-syndrome->malnutrition-residuals | BATCH-02 | Endocrine, Infectious & Tropical Diseases | pmid-34598813 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 595 | 34612613 | 1 | neuroblastoma->hypertension | BATCH-06 | Cardiovascular System, Endocrine | pmid-34612613 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 596 | 34632917 | 1 | de-quervain-s-tenosynovitis->carpal-tunnel-syndrome | BATCH-03 | Musculoskeletal System | pmid-34632917 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 597 | 34648776 | 1 | myopia->glaucoma | BATCH-06 | Auditory & Special Senses | pmid-34648776 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 598 | 34649867 | 1 | bronchomalacia->bronchiectasis | BATCH-02 | Respiratory System | pmid-34649867 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 599 | 34658714 | 1 | pruritus-ani->depressive-disorder | BATCH-07 | Digestive System, Mental Disorders | pmid-34658714 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 600 | 34661053 | 1 | libman-sacks-endocarditis->heart-valve-disorders | BATCH-05 | Cardiovascular System | pmid-34661053 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 601 | 34708282 | 1 | tinnitus->insomnia | BATCH-09 | Auditory & Special Senses, Mental Disorders | pmid-34708282 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 602 | 34778339 | 1 | gastrointestinal-stromal-tumors->malnutrition-residuals | BATCH-03 | Digestive System, Infectious & Tropical Diseases | pmid-34778339 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 603 | 34787322 | 1 | muscular-dystrophy->scoliosis | BATCH-06 | Musculoskeletal System, Neurological | pmid-34787322 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 604 | 34796746 | 1 | hyperopia->glaucoma | BATCH-04 | Auditory & Special Senses | pmid-34796746 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 605 | 34811894 | 1 | bronchomalacia->bronchiectasis | BATCH-02 | Respiratory System | pmid-34811894 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 606 | 34826231 | 1 | spina-bifida->depressive-disorder | BATCH-08 | Mental Disorders, Neurological | pmid-34826231 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 607 | 34858014 | 1 | scleredema->multiple-myeloma | BATCH-08 | Endocrine, Oncological Conditions | pmid-34858014 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 608 | 34883495 | 1 | myopia->glaucoma | BATCH-06 | Auditory & Special Senses | pmid-34883495 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 609 | 34898293 | 1 | greater-trochanteric-pain-syndrome->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-34898293 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 610 | 34915561 | 1 | granulomatosis-with-polyangiitis->hearing-loss | BATCH-04 | Auditory & Special Senses, Respiratory System | pmid-34915561 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 611 | 34965797 | 1 | kaposi-s-sarcoma->cellulitis | BATCH-04 | Cardiovascular System, Skin Conditions | pmid-34965797 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 612 | 34974487 | 1 | hypotension->visual-impairment | BATCH-04 | Auditory & Special Senses, Cardiovascular System | pmid-34974487 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 613 | 34985142 | 1 | restless-leg-syndrome->depressive-disorder | BATCH-07 | Mental Disorders, Neurological | pmid-34985142 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 614 | 34988356 | 1 | polymyalgia-rheumatica->osteoporosis | BATCH-07 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-34988356 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 615 | 34995741 | 1 | peripheral-aneurysm->amputation-or-loss-of-use | BATCH-07 | Cardiovascular System, Musculoskeletal System | pmid-34995741 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 616 | 34998366 | 1 | sialolithiasis->xerostomia | BATCH-08 | Dental & Oral Conditions | pmid-34998366 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 617 | 35015886 | 1 | hypoglycemia->dementia | BATCH-04 | Endocrine, Neurological | pmid-35015886 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 618 | 35069203 | 1 | bipolar-disorder->renal-toxicity | BATCH-01 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-35069203 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 619 | 35107234 | 1 | chronic-pelvic-pain-syndrome->endometriosis | BATCH-02 | Genitourinary & Gynecological Systems | pmid-35107234 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 620 | 35124659 | 1 | muscular-dystrophy->contractures | BATCH-06 | Musculoskeletal System, Neurological | pmid-35124659 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 621 | 35145406 | 1 | cystitis->overactive-bladder | BATCH-02 | Genitourinary & Gynecological Systems | pmid-35145406 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 622 | 35155779 | 1 | empty-nose-syndrome->depressive-disorder | BATCH-03 | Mental Disorders, Respiratory System | pmid-35155779 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 623 | 35164844 | 1 | hypoglycemia->dementia | BATCH-04 | Endocrine, Neurological | pmid-35164844 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 624 | 35243795 | 1 | pleurisy->pleural-effusion | BATCH-07 | Respiratory System | pmid-35243795 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 625 | 35368721 | 1 | heterotopic-ossification->peripheral-neuropathy | BATCH-04 | Musculoskeletal System, Neurological | pmid-35368721 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 626 | 35412499 | 1 | slap-tear->rotator-cuff-injury | BATCH-08 | Musculoskeletal System | pmid-35412499 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 627 | 35432356 | 1 | eosinophilic-bronchitis->asthma | BATCH-03 | Respiratory System | pmid-35432356 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 628 | 35491305 | 1 | meatal-stenosis->urinary-frequency-retention | BATCH-05 | Genitourinary & Gynecological Systems | pmid-35491305 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 629 | 35578218 | 1 | broncho-alveolar-carcinoma->pleural-effusion | BATCH-02 | Oncological Conditions, Respiratory System | pmid-35578218 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 630 | 35641273 | 1 | oral-cancer->hearing-loss | BATCH-06 | Auditory & Special Senses, Dental & Oral Conditions | pmid-35641273 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 631 | 35649568 | 1 | levator-ani-syndrome->unexplained-chronic-pain | BATCH-05 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-35649568 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 632 | 35663680 | 1 | granulomatosis-with-polyangiitis->hearing-loss | BATCH-04 | Auditory & Special Senses, Respiratory System | pmid-35663680 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 633 | 35710196 | 1 | inappropriate-sinus-tachycardia->dizziness | BATCH-04 | Auditory & Special Senses, Cardiovascular System | pmid-35710196 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 634 | 35717001 | 1 | spina-bifida->scoliosis | BATCH-08 | Musculoskeletal System, Neurological | pmid-35717001 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 635 | 35734714 | 1 | mallet-finger->swan-neck-deformity | BATCH-05 | Musculoskeletal System | pmid-35734714 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 636 | 35740611 | 1 | porphyria-cutanea-tarda->liver-cancer | BATCH-07 | Oncological Conditions, Skin Conditions | pmid-35740611 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 637 | 35762992 | 1 | de-quervain-s-tenosynovitis->carpal-tunnel-syndrome | BATCH-03 | Musculoskeletal System | pmid-35762992 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 638 | 35846815 | 1 | conductive-hearing-loss->tinnitus | BATCH-02 | Auditory & Special Senses | pmid-35846815 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 639 | 35846950 | 1 | flatfoot->osteoarthritis | BATCH-03 | Musculoskeletal System | pmid-35846950 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 640 | 35860658 | 1 | cystitis->overactive-bladder | BATCH-02 | Genitourinary & Gynecological Systems | pmid-35860658 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 641 | 35913459 | 1 | microscopic-colitis->malnutrition-residuals | BATCH-05 | Digestive System, Infectious & Tropical Diseases | pmid-35913459 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 642 | 35992935 | 1 | postural-orthostatic-tachycardia-syndrome->cognitive-disorder | BATCH-07 | Cardiovascular System, Neurological | pmid-35992935 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 643 | 36033630 | 1 | circadian-rhythm-sleep-wake-phase-disorders->depressive-disorder | BATCH-02 | Mental Disorders | pmid-36033630 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 644 | 36115370 | 1 | circadian-rhythm-sleep-wake-phase-disorders->depressive-disorder | BATCH-02 | Mental Disorders | pmid-36115370 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 645 | 36212586 | 1 | deviated-nasal-septum->sinusitis | BATCH-03 | Respiratory System | pmid-36212586 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 646 | 36242625 | 1 | papilledema->visual-impairment | BATCH-06 | Auditory & Special Senses | pmid-36242625 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 647 | 36315819 | 1 | flexor-hallucis-longus-tendinitis->unexplained-chronic-pain | BATCH-03 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-36315819 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 648 | 36318320 | 1 | peripheral-nerve-paralysis->muscle-atrophy | BATCH-07 | Musculoskeletal System, Neurological | pmid-36318320 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 649 | 36335911 | 1 | bronchomalacia->bronchiectasis | BATCH-02 | Respiratory System | pmid-36335911 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 650 | 36341245 | 1 | rosacea->migraine-headaches | BATCH-08 | Neurological, Skin Conditions | pmid-36341245 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 651 | 36342539 | 1 | muscular-dystrophy->osteoporosis | BATCH-06 | Musculoskeletal System, Neurological | pmid-36342539 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 652 | 36368843 | 1 | flexor-hallucis-longus-tendinitis->unexplained-chronic-pain | BATCH-03 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-36368843 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 653 | 36444928 | 1 | hydrocephalus->visual-impairment | BATCH-04 | Auditory & Special Senses, Neurological | pmid-36444928 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 654 | 36452560 | 1 | riedel-s-thyroiditis->hypoparathyroidism | BATCH-08 | Endocrine | pmid-36452560 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 655 | 36514566 | 1 | deviated-nasal-septum->sleep-apnea | BATCH-03 | Respiratory System | pmid-36514566 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 656 | 36531507 | 1 | neuroblastoma->hypertension | BATCH-06 | Cardiovascular System, Endocrine | pmid-36531507 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 657 | 36534099 | 1 | heterotopic-ossification->peripheral-neuropathy | BATCH-04 | Musculoskeletal System, Neurological | pmid-36534099 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 658 | 36566699 | 1 | nightmare-disorder->depressive-disorder | BATCH-06 | Mental Disorders | pmid-36566699 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 659 | 36627860 | 1 | polymyalgia-rheumatica->osteoporosis | BATCH-07 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-36627860 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 660 | 36658715 | 1 | churg-strauss-syndrome->asthma | BATCH-02 | Respiratory System | pmid-36658715 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 661 | 36693390 | 1 | soft-tissue-sarcomas->deep-vein-thrombosis | BATCH-08 | Cardiovascular System, Oncological Conditions | pmid-36693390 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 662 | 36717338 | 1 | loss-of-jaw->dysphagia | BATCH-05 | Dental & Oral Conditions, Digestive System | pmid-36717338 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 663 | 36718616 | 1 | aortic-aneurysm->valvular-heart-disease | BATCH-01 | Cardiovascular System | pmid-36718616 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 664 | 36796158 | 1 | mallet-finger->swan-neck-deformity | BATCH-05 | Musculoskeletal System | pmid-36796158 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 665 | 36834086 | 1 | burning-mouth-syndrome->depressive-disorder | BATCH-02 | Dental & Oral Conditions, Mental Disorders | pmid-36834086 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 666 | 36846157 | 1 | neuroblastoma->cardiomyopathy | BATCH-06 | Cardiovascular System, Endocrine | pmid-36846157 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 667 | 36926309 | 1 | alcohol-use-disorder->chronic-liver-disease | BATCH-01 | Digestive System, Mental Disorders | pmid-36926309 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 668 | 36933266 | 1 | spina-bifida->depressive-disorder | BATCH-08 | Mental Disorders, Neurological | pmid-36933266 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 669 | 36937637 | 1 | riedel-s-thyroiditis->hypoparathyroidism | BATCH-08 | Endocrine | pmid-36937637 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 670 | 36941500 | 1 | renal-toxicity->chronic-kidney-disease | BATCH-07 | Genitourinary & Gynecological Systems | pmid-36941500 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 671 | 36966028 | 1 | halo-nevus->vitiligo | BATCH-04 | Skin Conditions | pmid-36966028 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 672 | 36968942 | 1 | solitary-rectal-ulcer-syndrome->anemia | BATCH-08 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-36968942 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 673 | 36999336 | 1 | spina-bifida->chronic-kidney-disease | BATCH-08 | Genitourinary & Gynecological Systems, Neurological | pmid-36999336 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 674 | 37005523 | 1 | polymyositis->interstitial-lung-disease | BATCH-07 | Hemic, Lymphatic & Immune Systems, Respiratory System | pmid-37005523 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 675 | 37013200 | 1 | diverticulitis->irritable-bowel-syndrome | BATCH-03 | Digestive System | pmid-37013200 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 676 | 37023861 | 1 | sick-sinus-syndrome->cardiac-arrhythmia | BATCH-08 | Cardiovascular System | pmid-37023861 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 677 | 37026313 | 1 | stevens-johnson-syndrome->dry-eye-syndrome | BATCH-08 | Auditory & Special Senses, Skin Conditions | pmid-37026313 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 678 | 37048718 | 1 | empty-nose-syndrome->depressive-disorder | BATCH-03 | Mental Disorders, Respiratory System | pmid-37048718 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 679 | 37090887 | 1 | otitis-externa->cranial-nerve-palsy | BATCH-06 | Auditory & Special Senses, Neurological | pmid-37090887 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 680 | 37191605 | 1 | mallet-finger->post-traumatic-osteoarthritis | BATCH-05 | Musculoskeletal System | pmid-37191605 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 681 | 37212070 | 1 | muscular-dystrophy->dysphagia | BATCH-06 | Digestive System, Neurological | pmid-37212070 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 682 | 37230133 | 1 | morton-s-neuroma->metatarsalgia | BATCH-06 | Musculoskeletal System | pmid-37230133 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 683 | 37356462 | 1 | overactive-bladder->depressive-disorder | BATCH-06 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-37356462 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 684 | 37418264 | 1 | renal-toxicity->chronic-kidney-disease | BATCH-07 | Genitourinary & Gynecological Systems | pmid-37418264 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 685 | 37435256 | 1 | lymphangioleiomyomatosis->pleural-effusion | BATCH-05 | Respiratory System | pmid-37435256 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 686 | 37474733 | 1 | bruxism-awake-sleep->tmj-disorder | BATCH-02 | Dental & Oral Conditions | pmid-37474733 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 687 | 37486224 | 1 | postpartum-thyroiditis->depressive-disorder | BATCH-07 | Endocrine, Mental Disorders | pmid-37486224 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 688 | 37494888 | 1 | stevens-johnson-syndrome->depressive-disorder | BATCH-08 | Mental Disorders, Skin Conditions | pmid-37494888 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 689 | 37547871 | 1 | delayed-ejaculation->depressive-disorder | BATCH-03 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-37547871 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 690 | 37560919 | 1 | benign-paroxysmal-positional-vertigo->anxiety-disorder | BATCH-01 | Auditory & Special Senses, Mental Disorders | pmid-37560919 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 691 | 37578462 | 1 | soft-tissue-sarcomas->deep-vein-thrombosis | BATCH-08 | Cardiovascular System, Oncological Conditions | pmid-37578462 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 692 | 37590857 | 1 | decubitus-ulcers->osteomyelitis | BATCH-03 | Musculoskeletal System, Skin Conditions | pmid-37590857 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 693 | 37622656 | 1 | heart-valve-disorders->cardiac-inflammatory-disease | BATCH-04 | Cardiovascular System | pmid-37622656 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 694 | 37628857 | 1 | somatostatinoma->diabetes-mellitus | BATCH-08 | Endocrine | pmid-37628857 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 695 | 37638973 | 1 | sick-sinus-syndrome->cardiac-arrhythmia | BATCH-08 | Cardiovascular System | pmid-37638973 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 696 | 37701163 | 1 | scleredema->multiple-myeloma | BATCH-08 | Endocrine, Oncological Conditions | pmid-37701163 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 697 | 37722867 | 1 | meatal-stenosis->urinary-frequency-retention | BATCH-05 | Genitourinary & Gynecological Systems | pmid-37722867 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 698 | 37772033 | 1 | postherpetic-neuralgia->insomnia | BATCH-07 | Mental Disorders, Neurological | pmid-37772033 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 699 | 37814558 | 1 | dumping-syndrome->malnutrition-residuals | BATCH-03 | Digestive System, Infectious & Tropical Diseases | pmid-37814558 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 700 | 37814771 | 1 | seborrheic-keratosis->colorectal-cancer | BATCH-08 | Oncological Conditions, Skin Conditions | pmid-37814771 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 701 | 37815322 | 1 | enophthalmos->diplopia | BATCH-03 | Auditory & Special Senses | pmid-37815322 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 702 | 37822625 | 1 | biliary-tract-cancer->malnutrition-residuals | BATCH-01 | Infectious & Tropical Diseases, Oncological Conditions | pmid-37822625 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 703 | 37834805 | 1 | bulimia-nervosa->dental-abrasion-erosion-abfraction | BATCH-02 | Dental & Oral Conditions, Mental Disorders | pmid-37834805 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 704 | 37838652 | 1 | peripheral-aneurysm->amputation-or-loss-of-use | BATCH-07 | Cardiovascular System, Musculoskeletal System | pmid-37838652 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 705 | 37843094 | 1 | seborrheic-keratosis->colorectal-cancer | BATCH-08 | Oncological Conditions, Skin Conditions | pmid-37843094 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 706 | 37856077 | 1 | gastrointestinal-stromal-tumors->depressive-disorder | BATCH-03 | Digestive System, Mental Disorders | pmid-37856077 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 707 | 37872782 | 1 | mallet-finger->swan-neck-deformity | BATCH-05 | Musculoskeletal System | pmid-37872782 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 708 | 37905744 | 1 | deviated-nasal-septum->sleep-apnea | BATCH-03 | Respiratory System | pmid-37905744 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 709 | 37914173 | 1 | marantic-endocarditis->myocardial-infarction | BATCH-05 | Cardiovascular System | pmid-37914173 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 710 | 37941415 | 1 | femoral-neuropathy->unexplained-chronic-pain | BATCH-03 | Hemic, Lymphatic & Immune Systems, Neurological | pmid-37941415 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 711 | 37977871 | 1 | sick-sinus-syndrome->cerebrovascular-accident-stroke-residuals | BATCH-08 | Cardiovascular System, Neurological | pmid-37977871 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 712 | 37995383 | 1 | macroglossia->dysphagia | BATCH-05 | Dental & Oral Conditions, Digestive System | pmid-37995383 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 713 | 38008081 | 1 | rosacea->anxiety-disorder | BATCH-08 | Mental Disorders, Skin Conditions | pmid-38008081 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 714 | 38022192 | 1 | lymphangioma->dysphagia | BATCH-05 | Cardiovascular System, Digestive System | pmid-38022192 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 715 | 38031464 | 1 | pulmonary-langerhans-cell-histiocytosis->diabetes-insipidus | BATCH-07 | Endocrine, Respiratory System | pmid-38031464 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 716 | 38034251 | 1 | dental-abrasion-erosion-abfraction->dentin-hypersensitivity | BATCH-03 | Dental & Oral Conditions | pmid-38034251 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 717 | 38035924 | 1 | kaposi-s-sarcoma->lymphedema | BATCH-04 | Cardiovascular System | pmid-38035924 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 718 | 38039005 | 1 | joint-replacement-residuals->deep-vein-thrombosis | BATCH-04 | Cardiovascular System, Musculoskeletal System | pmid-38039005 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 719 | 38039101 | 1 | glucagonoma->malnutrition-residuals | BATCH-04 | Endocrine, Infectious & Tropical Diseases | pmid-38039101 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 720 | 38082176 | 1 | nightmare-disorder->depressive-disorder | BATCH-06 | Mental Disorders | pmid-38082176 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 721 | 38090265 | 1 | occipital-neuralgia->migraine-headaches | BATCH-06 | Neurological | pmid-38090265 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 722 | 38108212 | 1 | overactive-bladder->depressive-disorder | BATCH-06 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-38108212 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 723 | 38116400 | 1 | libman-sacks-endocarditis->cerebrovascular-accident-stroke-residuals | BATCH-05 | Cardiovascular System, Neurological | pmid-38116400 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 724 | 38154442 | 1 | stomatitis->depressive-disorder | BATCH-08 | Dental & Oral Conditions, Mental Disorders | pmid-38154442 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 725 | 38155997 | 1 | bullosis-diabeticorum->cellulitis | BATCH-02 | Endocrine, Skin Conditions | pmid-38155997 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 726 | 38177080 | 1 | dry-eye-syndrome->insomnia | BATCH-03 | Auditory & Special Senses, Mental Disorders | pmid-38177080 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 727 | 38187096 | 1 | astigmatism->tension-type-headache | BATCH-01 | Auditory & Special Senses, Neurological | pmid-38187096 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 728 | 38192939 | 1 | femoral-neuropathy->unexplained-chronic-pain | BATCH-03 | Hemic, Lymphatic & Immune Systems, Neurological | pmid-38192939 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 729 | 38217439 | 1 | paraganglioma->tinnitus | BATCH-06 | Auditory & Special Senses, Endocrine | pmid-38217439 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 730 | 38226006 | 1 | gastrointestinal-stromal-tumors->depressive-disorder | BATCH-03 | Digestive System, Mental Disorders | pmid-38226006 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 731 | 38265668 | 1 | malocclusion->dysphagia | BATCH-05 | Dental & Oral Conditions, Digestive System | pmid-38265668 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 732 | 38274283 | 1 | hammertoe->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-38274283 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 733 | 38321774 | 1 | lymphangioma->dysphagia | BATCH-05 | Cardiovascular System, Digestive System | pmid-38321774 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 734 | 38337384 | 1 | astigmatism->tension-type-headache | BATCH-01 | Auditory & Special Senses, Neurological | pmid-38337384 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 735 | 38346414 | 1 | cognitive-disorder->depressive-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-38346414 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 736 | 38371459 | 1 | lymphangioleiomyomatosis->pleural-effusion | BATCH-05 | Respiratory System | pmid-38371459 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 737 | 38389785 | 1 | tinnitus->insomnia | BATCH-09 | Auditory & Special Senses, Mental Disorders | pmid-38389785 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 738 | 38467330 | 1 | rhinitis-vasomotor->asthma | BATCH-08 | Respiratory System | pmid-38467330 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 739 | 38476016 | 1 | hip-labral-tear->post-traumatic-osteoarthritis | BATCH-04 | Musculoskeletal System | pmid-38476016 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 740 | 38488091 | 1 | dermatomyositis->interstitial-lung-disease | BATCH-03 | Hemic, Lymphatic & Immune Systems, Respiratory System | pmid-38488091 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 741 | 38489706 | 1 | glomus-tumor->unexplained-chronic-pain | BATCH-04 | Cardiovascular System, Hemic, Lymphatic & Immune Systems | pmid-38489706 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 742 | 38520126 | 1 | gingivitis->periodontitis | BATCH-04 | Dental & Oral Conditions | pmid-38520126 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 743 | 38548265 | 1 | dry-eye-syndrome->depressive-disorder | BATCH-03 | Auditory & Special Senses, Mental Disorders | pmid-38548265 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 744 | 38561284 | 1 | microscopic-polyangiitis->peripheral-neuropathy | BATCH-05 | Neurological, Respiratory System | pmid-38561284 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 745 | 38562425 | 1 | restless-leg-syndrome->anxiety-disorder | BATCH-07 | Mental Disorders, Neurological | pmid-38562425 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 746 | 38567279 | 1 | giant-cell-myocarditis->cardiac-arrhythmia | BATCH-04 | Cardiovascular System | pmid-38567279 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 747 | 38573510 | 1 | laryngomalacia->sleep-apnea | BATCH-05 | Respiratory System | pmid-38573510 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 748 | 38576657 | 1 | retrograde-ejaculation->female-infertility | BATCH-08 | Genitourinary & Gynecological Systems, Infectious & Tropical Diseases | pmid-38576657 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 749 | 38581468 | 1 | spina-bifida->scoliosis | BATCH-08 | Musculoskeletal System, Neurological | pmid-38581468 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 750 | 38594390 | 1 | gastrointestinal-stromal-tumors->depressive-disorder | BATCH-03 | Digestive System, Mental Disorders | pmid-38594390 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 751 | 38654944 | 1 | leishmaniasis->thrombocytopenia | BATCH-05 | Hemic, Lymphatic & Immune Systems, Infectious & Tropical Diseases | pmid-38654944 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 752 | 38704632 | 1 | hemorrhoids->anemia | BATCH-04 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-38704632 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 753 | 38709467 | 1 | hypopituitarism->osteopenia | BATCH-04 | Endocrine, Musculoskeletal System | pmid-38709467 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 754 | 38709911 | 1 | bankart-lesion->post-traumatic-osteoarthritis | BATCH-01 | Musculoskeletal System | pmid-38709911 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 755 | 38746963 | 1 | epicondylitis->ulnar-neuropathy | BATCH-03 | Musculoskeletal System, Neurological | pmid-38746963 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 756 | 38756112 | 1 | solitary-rectal-ulcer-syndrome->rectal-prolapse | BATCH-08 | Digestive System | pmid-38756112 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 757 | 38808518 | 1 | salivary-gland-cancer->xerostomia | BATCH-08 | Dental & Oral Conditions, Oncological Conditions | pmid-38808518 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 758 | 38839197 | 1 | mallet-finger->post-traumatic-osteoarthritis | BATCH-05 | Musculoskeletal System | pmid-38839197 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 759 | 38858764 | 1 | female-infertility->depressive-disorder | BATCH-03 | Infectious & Tropical Diseases, Mental Disorders | pmid-38858764 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 760 | 38873533 | 1 | sleep-related-eating-disorder->depressive-disorder | BATCH-08 | Mental Disorders | pmid-38873533 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 761 | 38882583 | 1 | hairy-cell-leukemia->anemia | BATCH-04 | Hemic, Lymphatic & Immune Systems | pmid-38882583 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 762 | 38915100 | 1 | bulimia-nervosa->dental-abrasion-erosion-abfraction | BATCH-02 | Dental & Oral Conditions, Mental Disorders | pmid-38915100 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 763 | 39008325 | 1 | dermatomyositis->dysphagia | BATCH-03 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-39008325 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 764 | 39024776 | 1 | restless-leg-syndrome->depressive-disorder | BATCH-07 | Mental Disorders, Neurological | pmid-39024776 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 765 | 39036205 | 1 | stomatitis->depressive-disorder | BATCH-08 | Dental & Oral Conditions, Mental Disorders | pmid-39036205 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 766 | 39069851 | 1 | lymphangioleiomyomatosis->pulmonary-hypertension | BATCH-05 | Respiratory System | pmid-39069851 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 767 | 39101607 | 1 | hip-labral-tear->post-traumatic-osteoarthritis | BATCH-04 | Musculoskeletal System | pmid-39101607 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 768 | 39111143 | 1 | oral-cancer->hypothyroidism | BATCH-06 | Dental & Oral Conditions, Endocrine | pmid-39111143 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 769 | 39126290 | 1 | empty-nose-syndrome->depressive-disorder | BATCH-03 | Mental Disorders, Respiratory System | pmid-39126290 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 770 | 39136700 | 1 | fasciitis->amputation-or-loss-of-use | BATCH-03 | Musculoskeletal System | pmid-39136700 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 771 | 39163445 | 1 | genitofemoral-nerve-neuralgia->unexplained-chronic-pain | BATCH-03 | Hemic, Lymphatic & Immune Systems, Neurological | pmid-39163445 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 772 | 39186830 | 1 | spermatocele->hypogonadism | BATCH-08 | Endocrine, Genitourinary & Gynecological Systems | pmid-39186830 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 773 | 39213078 | 1 | capgras-syndrome->depressive-disorder | BATCH-02 | Mental Disorders | pmid-39213078 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 774 | 39269862 | 1 | hepatic-steatosis->liver-cancer | BATCH-04 | Digestive System, Oncological Conditions | pmid-39269862 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 775 | 39286730 | 1 | heart-block->cardiomyopathy | BATCH-04 | Cardiovascular System | pmid-39286730 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 776 | 39313034 | 1 | seborrheic-dermatitis->parkinsons-disease | BATCH-08 | Neurological, Skin Conditions | pmid-39313034 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 777 | 39326398 | 1 | paraganglioma->cranial-nerve-palsy | BATCH-06 | Endocrine, Neurological | pmid-39326398 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 778 | 39326857 | 1 | dementia->urinary-incontinence | BATCH-03 | Genitourinary & Gynecological Systems, Neurological | pmid-39326857 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 779 | 39341683 | 1 | diffuse-esophageal-spasm->gerd | BATCH-03 | Digestive System | pmid-39341683 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 780 | 39348905 | 1 | hill-sachs-lesion->post-traumatic-osteoarthritis | BATCH-04 | Musculoskeletal System | pmid-39348905 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 781 | 39351142 | 1 | charles-bonnet-syndrome->anxiety-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-39351142 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 782 | 39376455 | 1 | deviated-nasal-septum->sleep-apnea | BATCH-03 | Respiratory System | pmid-39376455 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 783 | 39381308 | 1 | flatfoot->osteoarthritis | BATCH-03 | Musculoskeletal System | pmid-39381308 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 784 | 39393464 | 1 | mixed-urinary-incontinence->depressive-disorder | BATCH-06 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-39393464 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 785 | 39426424 | 1 | rhinitis-vasomotor->asthma | BATCH-08 | Respiratory System | pmid-39426424 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 786 | 39485933 | 1 | katayama-fever->urticaria | BATCH-04 | Respiratory System, Skin Conditions | pmid-39485933 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 787 | 39500695 | 1 | spasmodic-dysphonia->anxiety-disorder | BATCH-08 | Mental Disorders, Respiratory System | pmid-39500695 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 788 | 39500821 | 1 | mallet-toes->metatarsalgia | BATCH-05 | Musculoskeletal System | pmid-39500821 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 789 | 39501253 | 1 | stress-urinary-incontinence->depressive-disorder | BATCH-08 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-39501253 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 790 | 39506931 | 1 | deviated-nasal-septum->sinusitis | BATCH-03 | Respiratory System | pmid-39506931 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 791 | 39522606 | 1 | encephalitis->cognitive-disorder | BATCH-03 | Neurological | pmid-39522606 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 792 | 39557143 | 1 | giant-cell-myocarditis->cardiac-arrhythmia | BATCH-04 | Cardiovascular System | pmid-39557143 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 793 | 39577833 | 1 | loss-of-jaw->dysphagia | BATCH-05 | Dental & Oral Conditions, Digestive System | pmid-39577833 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 794 | 39597072 | 1 | knee-disarticulation->phantom-limb-pain | BATCH-05 | Musculoskeletal System, Neurological | pmid-39597072 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 795 | 39598106 | 1 | lung-abscess->pleural-effusion | BATCH-05 | Respiratory System | pmid-39598106 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 796 | 39600349 | 1 | mixed-urinary-incontinence->depressive-disorder | BATCH-06 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-39600349 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 797 | 39654324 | 1 | laryngeal-stenosis->sleep-apnea | BATCH-05 | Respiratory System | pmid-39654324 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 798 | 39656658 | 1 | prurigo-nodularis->insomnia | BATCH-07 | Mental Disorders, Skin Conditions | pmid-39656658 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 799 | 39659453 | 1 | marantic-endocarditis->myocardial-infarction | BATCH-05 | Cardiovascular System | pmid-39659453 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 800 | 39666090 | 1 | stomatitis->dysphagia | BATCH-08 | Dental & Oral Conditions, Digestive System | pmid-39666090 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 801 | 39670650 | 1 | hip-disarticulation->phantom-limb-pain | BATCH-04 | Musculoskeletal System, Neurological | pmid-39670650 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 802 | 39752630 | 1 | hearing-loss->depressive-disorder | BATCH-04 | Auditory & Special Senses, Mental Disorders | pmid-39752630 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 803 | 39756581 | 1 | mucocele->sialadenitis | BATCH-06 | Dental & Oral Conditions | pmid-39756581 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 804 | 39776640 | 1 | retrograde-ejaculation->female-infertility | BATCH-08 | Genitourinary & Gynecological Systems, Infectious & Tropical Diseases | pmid-39776640 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 805 | 39779841 | 1 | circadian-rhythm-sleep-wake-phase-disorders->depressive-disorder | BATCH-02 | Mental Disorders | pmid-39779841 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 806 | 39780085 | 1 | small-intestine-cancer->deep-vein-thrombosis | BATCH-08 | Cardiovascular System, Oncological Conditions | pmid-39780085 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 807 | 39793751 | 1 | dental-abrasion-erosion-abfraction->dentin-hypersensitivity | BATCH-03 | Dental & Oral Conditions | pmid-39793751 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 808 | 39821927 | 1 | phimosis->urinary-frequency-retention | BATCH-07 | Genitourinary & Gynecological Systems | pmid-39821927 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 809 | 39841283 | 1 | soft-tissue-sarcomas->anemia | BATCH-08 | Hemic, Lymphatic & Immune Systems, Oncological Conditions | pmid-39841283 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 810 | 39912658 | 1 | lichen-planus->squamous-cell-carcinoma | BATCH-05 | Skin Conditions | pmid-39912658 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 811 | 39926638 | 1 | liver-abscess->pleural-effusion | BATCH-05 | Digestive System, Respiratory System | pmid-39926638 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 812 | 39932712 | 1 | bipolar-disorder->hypothyroidism | BATCH-01 | Endocrine, Mental Disorders | pmid-39932712 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 813 | 39963300 | 1 | multiple-endocrine-neoplasia->thyroid-cancer | BATCH-06 | Endocrine, Oncological Conditions | pmid-39963300 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 814 | 40026960 | 1 | oral-cancer->hypothyroidism | BATCH-06 | Dental & Oral Conditions, Endocrine | pmid-40026960 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 815 | 40064304 | 1 | exophthalmos->keratitis | BATCH-03 | Auditory & Special Senses | pmid-40064304 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 816 | 40100909 | 1 | muscular-dystrophy->contractures | BATCH-06 | Musculoskeletal System, Neurological | pmid-40100909 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 817 | 40103444 | 1 | hearing-loss->cognitive-disorder | BATCH-04 | Auditory & Special Senses, Neurological | pmid-40103444 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 818 | 40142720 | 1 | frontal-fibrosizing-alopecia->loss-of-eyebrow | BATCH-03 | Auditory & Special Senses, Skin Conditions | pmid-40142720 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 819 | 40150068 | 1 | retrograde-ejaculation->female-infertility | BATCH-08 | Genitourinary & Gynecological Systems, Infectious & Tropical Diseases | pmid-40150068 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 820 | 40190862 | 1 | lung-abscess->pleural-effusion | BATCH-05 | Respiratory System | pmid-40190862 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 821 | 40191948 | 1 | small-intestine-cancer->deep-vein-thrombosis | BATCH-08 | Cardiovascular System, Oncological Conditions | pmid-40191948 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 822 | 40233546 | 1 | oral-cancer->hearing-loss | BATCH-06 | Auditory & Special Senses, Dental & Oral Conditions | pmid-40233546 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 823 | 40252849 | 1 | pneumonia-residuals->copd | BATCH-07 | Respiratory System | pmid-40252849 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 824 | 40260254 | 1 | gastrointestinal-stromal-tumors->malnutrition-residuals | BATCH-03 | Digestive System, Infectious & Tropical Diseases | pmid-40260254 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 825 | 40262183 | 1 | capgras-syndrome->depressive-disorder | BATCH-02 | Mental Disorders | pmid-40262183 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 826 | 40270668 | 1 | solitary-rectal-ulcer-syndrome->anemia | BATCH-08 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-40270668 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 827 | 40277809 | 1 | multiple-endocrine-neoplasia->hyperparathyroidism | BATCH-06 | Endocrine | pmid-40277809 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 828 | 40315941 | 1 | sick-sinus-syndrome->cerebrovascular-accident-stroke-residuals | BATCH-08 | Cardiovascular System, Neurological | pmid-40315941 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 829 | 40354513 | 1 | stevens-johnson-syndrome->anxiety-disorder | BATCH-08 | Mental Disorders, Skin Conditions | pmid-40354513 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 830 | 40356262 | 1 | periodontitis->diabetes-mellitus | BATCH-07 | Dental & Oral Conditions, Endocrine | pmid-40356262 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 831 | 40367285 | 1 | conjunctivitis->corneal-scarring | BATCH-02 | Auditory & Special Senses | pmid-40367285 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 832 | 40388576 | 1 | sick-sinus-syndrome->dizziness | BATCH-08 | Auditory & Special Senses, Cardiovascular System | pmid-40388576 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 833 | 40439077 | 1 | shoulder-disarticulation->phantom-limb-pain | BATCH-08 | Musculoskeletal System, Neurological | pmid-40439077 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 834 | 40439870 | 1 | osgood-schlatter-disease->tendinopathy | BATCH-06 | Musculoskeletal System | pmid-40439870 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 835 | 40452294 | 1 | iliohypogastric-ilioinguinal-nerve-neuralgia->unexplained-chronic-pain | BATCH-04 | Hemic, Lymphatic & Immune Systems, Neurological | pmid-40452294 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 836 | 40457820 | 1 | gastrointestinal-stromal-tumors->malnutrition-residuals | BATCH-03 | Digestive System, Infectious & Tropical Diseases | pmid-40457820 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 837 | 40538107 | 1 | necrobiosis-lipoidica->squamous-cell-carcinoma | BATCH-06 | Endocrine, Skin Conditions | pmid-40538107 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 838 | 40546093 | 1 | separation-anxiety-disorder->anxiety-disorder | BATCH-08 | Mental Disorders | pmid-40546093 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 839 | 40550276 | 1 | memory-loss->depressive-disorder | BATCH-05 | Mental Disorders, Neurological | pmid-40550276 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 840 | 40570318 | 1 | paraganglioma->hearing-loss | BATCH-06 | Auditory & Special Senses, Endocrine | pmid-40570318 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 841 | 40575830 | 1 | lymphangioleiomyomatosis->pulmonary-hypertension | BATCH-05 | Respiratory System | pmid-40575830 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 842 | 40585593 | 1 | epicondylitis->ulnar-neuropathy | BATCH-03 | Musculoskeletal System, Neurological | pmid-40585593 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 843 | 40586947 | 1 | selective-mutism->separation-anxiety-disorder | BATCH-08 | Mental Disorders | pmid-40586947 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 844 | 40597219 | 1 | hemangioma->hypothyroidism | BATCH-04 | Cardiovascular System, Endocrine | pmid-40597219 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 845 | 40607080 | 1 | sick-sinus-syndrome->cardiac-arrhythmia | BATCH-08 | Cardiovascular System | pmid-40607080 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 846 | 40613421 | 1 | glucagonoma->malnutrition-residuals | BATCH-04 | Endocrine, Infectious & Tropical Diseases | pmid-40613421 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 847 | 40621322 | 1 | hypopituitarism->anemia | BATCH-04 | Endocrine, Hemic, Lymphatic & Immune Systems | pmid-40621322 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 848 | 40641054 | 1 | paraganglioma->hypertension | BATCH-06 | Cardiovascular System, Endocrine | pmid-40641054 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 849 | 40647278 | 1 | somatostatinoma->malabsorption-syndrome | BATCH-08 | Digestive System, Endocrine | pmid-40647278 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 850 | 40693861 | 1 | flatfoot->osteoarthritis | BATCH-03 | Musculoskeletal System | pmid-40693861 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 851 | 40698610 | 1 | nutcracker-esophagus->dysphagia | BATCH-06 | Digestive System | pmid-40698610 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 852 | 40701891 | 1 | spasmodic-dysphonia->depressive-disorder | BATCH-08 | Mental Disorders, Respiratory System | pmid-40701891 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 853 | 40705318 | 1 | diverticulosis->diverticulitis | BATCH-03 | Digestive System | pmid-40705318 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 854 | 40738083 | 1 | pleural-effusion->pneumothorax | BATCH-07 | Respiratory System | pmid-40738083 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 855 | 40741710 | 1 | rosacea->anxiety-disorder | BATCH-08 | Mental Disorders, Skin Conditions | pmid-40741710 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 856 | 40741969 | 1 | samter-s-triad->chronic-sinusitis | BATCH-08 | Respiratory System | pmid-40741969 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 857 | 40751209 | 1 | bronchitis->copd | BATCH-02 | Respiratory System | pmid-40751209 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 858 | 40775245 | 1 | pleura-cancer->pleural-effusion | BATCH-07 | Oncological Conditions, Respiratory System | pmid-40775245 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 859 | 40811628 | 1 | renal-toxicity->chronic-kidney-disease | BATCH-07 | Genitourinary & Gynecological Systems | pmid-40811628 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 860 | 40812400 | 1 | hemothorax->anemia | BATCH-04 | Hemic, Lymphatic & Immune Systems, Respiratory System | pmid-40812400 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 861 | 40815545 | 1 | benign-paroxysmal-positional-vertigo->anxiety-disorder | BATCH-01 | Auditory & Special Senses, Mental Disorders | pmid-40815545 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 862 | 40815784 | 1 | nephritis->chronic-kidney-disease | BATCH-06 | Genitourinary & Gynecological Systems | pmid-40815784 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 863 | 40873917 | 1 | scotoma->migraine-headaches | BATCH-08 | Auditory & Special Senses, Neurological | pmid-40873917 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 864 | 40886835 | 1 | frontal-fibrosizing-alopecia->loss-of-eyebrow | BATCH-03 | Auditory & Special Senses, Skin Conditions | pmid-40886835 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 865 | 40899443 | 1 | rosacea->migraine-headaches | BATCH-08 | Neurological, Skin Conditions | pmid-40899443 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 866 | 40900661 | 1 | lupus-profundus->scarring-alopecia | BATCH-05 | Skin Conditions | pmid-40900661 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 867 | 40921719 | 1 | multiple-endocrine-neoplasia->pituitary-neoplasm | BATCH-06 | Endocrine | pmid-40921719 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 868 | 40923374 | 1 | solitary-rectal-ulcer-syndrome->anorectal-stricture | BATCH-08 | Digestive System | pmid-40923374 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 869 | 40929368 | 1 | persistent-postural-perceptual-dizziness->depressive-disorder | BATCH-07 | Auditory & Special Senses, Mental Disorders | pmid-40929368 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 870 | 40937118 | 1 | delayed-ejaculation->depressive-disorder | BATCH-03 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-40937118 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 871 | 40939773 | 1 | memory-loss->depressive-disorder | BATCH-05 | Mental Disorders, Neurological | pmid-40939773 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 872 | 40946365 | 1 | macroglossia->sleep-apnea | BATCH-05 | Dental & Oral Conditions, Respiratory System | pmid-40946365 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 873 | 40967662 | 1 | giant-cell-myocarditis->cardiac-arrhythmia | BATCH-04 | Cardiovascular System | pmid-40967662 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 874 | 40983254 | 1 | myopia->macular-degeneration | BATCH-06 | Auditory & Special Senses | pmid-40983254 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 875 | 41005859 | 1 | marantic-endocarditis->cerebrovascular-accident-stroke-residuals | BATCH-05 | Cardiovascular System, Neurological | pmid-41005859 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 876 | 41045207 | 1 | sleep-terror-disorder->depressive-disorder | BATCH-08 | Mental Disorders | pmid-41045207 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 877 | 41045292 | 1 | samter-s-triad->asthma | BATCH-08 | Respiratory System | pmid-41045292 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 878 | 41050387 | 1 | loss-of-testicle->depressive-disorder | BATCH-05 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-41050387 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 879 | 41064030 | 1 | hemorrhoids->anemia | BATCH-04 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-41064030 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 880 | 41076405 | 1 | mixed-urinary-incontinence->depressive-disorder | BATCH-06 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-41076405 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 881 | 41116821 | 1 | hemangioma->congestive-heart-failure | BATCH-04 | Cardiovascular System | pmid-41116821 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 882 | 41123350 | 1 | malocclusion->dysphagia | BATCH-05 | Dental & Oral Conditions, Digestive System | pmid-41123350 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 883 | 41158917 | 1 | seborrheic-keratosis->colorectal-cancer | BATCH-08 | Oncological Conditions, Skin Conditions | pmid-41158917 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 884 | 41161020 | 1 | complex-regional-pain-syndrome->osteoporosis | BATCH-02 | Musculoskeletal System, Neurological | pmid-41161020 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 885 | 41162862 | 1 | seborrheic-dermatitis->hiv-aids | BATCH-08 | Hemic, Lymphatic & Immune Systems, Skin Conditions | pmid-41162862 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 886 | 41164071 | 1 | lung-abscess->pneumothorax | BATCH-05 | Respiratory System | pmid-41164071 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 887 | 41169494 | 1 | keloids->depressive-disorder | BATCH-04 | Mental Disorders, Skin Conditions | pmid-41169494 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 888 | 41203039 | 1 | phantom-limb-pain->anxiety-disorder | BATCH-07 | Mental Disorders, Neurological | pmid-41203039 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 889 | 41209104 | 1 | menetrier-s-disease->malnutrition-residuals | BATCH-05 | Digestive System, Infectious & Tropical Diseases | pmid-41209104 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 890 | 41212238 | 1 | loss-of-testicle->depressive-disorder | BATCH-05 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-41212238 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 891 | 41222470 | 1 | pruritus-ani->depressive-disorder | BATCH-07 | Digestive System, Mental Disorders | pmid-41222470 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 892 | 41232679 | 1 | rosacea->depressive-disorder | BATCH-08 | Mental Disorders, Skin Conditions | pmid-41232679 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 893 | 41232802 | 1 | miscarriage->depressive-disorder | BATCH-05 | Infectious & Tropical Diseases, Mental Disorders | pmid-41232802 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 894 | 41234733 | 1 | stomatitis->depressive-disorder | BATCH-08 | Dental & Oral Conditions, Mental Disorders | pmid-41234733 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 895 | 41245682 | 1 | lymphangioma->dysphagia | BATCH-05 | Cardiovascular System, Digestive System | pmid-41245682 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 896 | 41275674 | 1 | hearing-loss->depressive-disorder | BATCH-04 | Auditory & Special Senses, Mental Disorders | pmid-41275674 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 897 | 41276986 | 1 | neuroblastoma->cardiomyopathy | BATCH-06 | Cardiovascular System, Endocrine | pmid-41276986 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 898 | 41288622 | 1 | stevens-johnson-syndrome->dry-eye-syndrome | BATCH-08 | Auditory & Special Senses, Skin Conditions | pmid-41288622 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 899 | 41293207 | 1 | lung-abscess->pneumothorax | BATCH-05 | Respiratory System | pmid-41293207 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 900 | 41317944 | 1 | sick-sinus-syndrome->cerebrovascular-accident-stroke-residuals | BATCH-08 | Cardiovascular System, Neurological | pmid-41317944 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 901 | 41335330 | 1 | cluster-headache->depressive-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-41335330 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 902 | 41335433 | 1 | dermatomyositis->interstitial-lung-disease | BATCH-03 | Hemic, Lymphatic & Immune Systems, Respiratory System | pmid-41335433 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 903 | 41362902 | 1 | patent-ductus-arteriosus->pulmonary-hypertension | BATCH-06 | Cardiovascular System, Respiratory System | pmid-41362902 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 904 | 41424671 | 1 | pyoderma-gangrenosum->scars | BATCH-07 | Musculoskeletal System, Skin Conditions | pmid-41424671 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 905 | 41436103 | 1 | burning-mouth-syndrome->depressive-disorder | BATCH-02 | Dental & Oral Conditions, Mental Disorders | pmid-41436103 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 906 | 41438797 | 1 | malunion-nonunion-of-fractures->post-traumatic-osteoarthritis | BATCH-05 | Musculoskeletal System | pmid-41438797 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 907 | 41451194 | 1 | genitofemoral-nerve-neuralgia->unexplained-chronic-pain | BATCH-03 | Hemic, Lymphatic & Immune Systems, Neurological | pmid-41451194 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 908 | 41458750 | 1 | coccydynia->depressive-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-41458750 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 909 | 41477176 | 1 | perforated-eardrum->conductive-hearing-loss | BATCH-07 | Auditory & Special Senses | pmid-41477176 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 910 | 41492806 | 1 | otitis-externa->cranial-nerve-palsy | BATCH-06 | Auditory & Special Senses, Neurological | pmid-41492806 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 911 | 41503884 | 1 | otitis-externa->cranial-nerve-palsy | BATCH-06 | Auditory & Special Senses, Neurological | pmid-41503884 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 912 | 41504238 | 1 | otosclerosis->tinnitus | BATCH-06 | Auditory & Special Senses | pmid-41504238 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 913 | 41519378 | 1 | malabsorption-syndrome->macular-degeneration | BATCH-05 | Auditory & Special Senses, Digestive System | pmid-41519378 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 914 | 41523174 | 1 | glaucoma->visual-impairment | BATCH-04 | Auditory & Special Senses | pmid-41523174 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 915 | 41527656 | 1 | mastoiditis->brain-abscess | BATCH-05 | Auditory & Special Senses, Neurological | pmid-41527656 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 916 | 41548716 | 1 | muscular-dystrophy->cardiomyopathy | BATCH-06 | Cardiovascular System, Neurological | pmid-41548716 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 917 | 41552144 | 1 | rickets->seizure-disorder | BATCH-08 | Musculoskeletal System, Neurological | pmid-41552144 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 918 | 41561283 | 1 | pneumonia-residuals->bronchiectasis | BATCH-07 | Respiratory System | pmid-41561283 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 919 | 41605462 | 1 | rhinitis-vasomotor->migraine-headaches | BATCH-08 | Neurological, Respiratory System | pmid-41605462 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 920 | 41615004 | 1 | fournier-s-gangrene->scars | BATCH-03 | Genitourinary & Gynecological Systems, Musculoskeletal System | pmid-41615004 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 921 | 41679891 | 1 | paraganglioma->hypertension | BATCH-06 | Cardiovascular System, Endocrine | pmid-41679891 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 922 | 41716945 | 1 | lupus-profundus->systemic-lupus-erythematosus | BATCH-05 | Hemic, Lymphatic & Immune Systems, Skin Conditions | pmid-41716945 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 923 | 41731353 | 1 | retrograde-ejaculation->erectile-dysfunction | BATCH-08 | Genitourinary & Gynecological Systems | pmid-41731353 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 924 | 41771640 | 1 | charles-bonnet-syndrome->anxiety-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-41771640 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 925 | 41783520 | 1 | macroglossia->sleep-apnea | BATCH-05 | Dental & Oral Conditions, Respiratory System | pmid-41783520 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 926 | 41793734 | 1 | salivary-gland-cancer->dysphagia | BATCH-08 | Digestive System, Oncological Conditions | pmid-41793734 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 927 | 41798516 | 1 | scotoma->multiple-sclerosis | BATCH-08 | Auditory & Special Senses, Neurological | pmid-41798516 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 928 | 41804263 | 1 | memory-loss->depressive-disorder | BATCH-05 | Mental Disorders, Neurological | pmid-41804263 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 929 | 41819034 | 1 | fournier-s-gangrene->scars | BATCH-03 | Genitourinary & Gynecological Systems, Musculoskeletal System | pmid-41819034 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 930 | 41824080 | 1 | oral-candidiasis->ageusia | BATCH-06 | Auditory & Special Senses, Dental & Oral Conditions | pmid-41824080 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 931 | 41837061 | 1 | malunion-nonunion-of-fractures->post-traumatic-osteoarthritis | BATCH-05 | Musculoskeletal System | pmid-41837061 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 932 | 41838476 | 1 | epidermolysis-bullosa-acquired->esophageal-stricture | BATCH-03 | Digestive System, Skin Conditions | pmid-41838476 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 933 | 41847509 | 1 | peripheral-nerve-paralysis->muscle-atrophy | BATCH-07 | Musculoskeletal System, Neurological | pmid-41847509 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 934 | 41868867 | 1 | glucagonoma->malnutrition-residuals | BATCH-04 | Endocrine, Infectious & Tropical Diseases | pmid-41868867 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 935 | 41869247 | 1 | marantic-endocarditis->cerebrovascular-accident-stroke-residuals | BATCH-05 | Cardiovascular System, Neurological | pmid-41869247 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 936 | 41871820 | 1 | microscopic-polyangiitis->interstitial-lung-disease | BATCH-05 | Respiratory System | pmid-41871820 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 937 | 41876249 | 1 | lung-abscess->pneumothorax | BATCH-05 | Respiratory System | pmid-41876249 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 938 | 41891982 | 1 | neuroblastoma->cardiomyopathy | BATCH-06 | Cardiovascular System, Endocrine | pmid-41891982 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 939 | 41892857 | 1 | stomatitis->dysphagia | BATCH-08 | Dental & Oral Conditions, Digestive System | pmid-41892857 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 940 | 41912872 | 1 | muscular-dystrophy->osteoporosis | BATCH-06 | Musculoskeletal System, Neurological | pmid-41912872 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 941 | 41943019 | 1 | periodontitis->cerebrovascular-accident-stroke-residuals | BATCH-07 | Dental & Oral Conditions, Neurological | pmid-41943019 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 942 | 41943771 | 1 | malabsorption-syndrome->peripheral-neuropathy | BATCH-05 | Digestive System, Neurological | pmid-41943771 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 943 | 41973294 | 1 | soft-tissue-sarcomas->anemia | BATCH-08 | Hemic, Lymphatic & Immune Systems, Oncological Conditions | pmid-41973294 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 944 | 41986666 | 1 | patent-ductus-arteriosus->congestive-heart-failure | BATCH-06 | Cardiovascular System | pmid-41986666 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 945 | 41994712 | 1 | lupus-profundus->scarring-alopecia | BATCH-05 | Skin Conditions | pmid-41994712 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 946 | 42027211 | 1 | liver-abscess->meningitis | BATCH-05 | Digestive System, Neurological | pmid-42027211 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 947 | 42028114 | 1 | loeffler-s-endocarditis->cerebrovascular-accident-stroke-residuals | BATCH-05 | Cardiovascular System, Neurological | pmid-42028114 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 948 | 42030922 | 1 | bipolar-disorder->tardive-dyskinesia | BATCH-01 | Mental Disorders, Neurological | pmid-42030922 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 949 | 42036113 | 1 | enophthalmos->diplopia | BATCH-03 | Auditory & Special Senses | pmid-42036113 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 950 | 42037624 | 1 | genitofemoral-nerve-neuralgia->unexplained-chronic-pain | BATCH-03 | Hemic, Lymphatic & Immune Systems, Neurological | pmid-42037624 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 951 | 42059538 | 1 | peripheral-nerve-paralysis->muscle-atrophy | BATCH-07 | Musculoskeletal System, Neurological | pmid-42059538 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 952 | 42080086 | 1 | patellar-subluxation->patellofemoral-pain-syndrome | BATCH-06 | Musculoskeletal System | pmid-42080086 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 953 | 42089456 | 1 | periodontitis->diabetes-mellitus | BATCH-07 | Dental & Oral Conditions, Endocrine | pmid-42089456 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 954 | 42105127 | 1 | scleritis->uveitis | BATCH-08 | Auditory & Special Senses | pmid-42105127 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 955 | 42112505 | 1 | muscular-dystrophy->cardiomyopathy | BATCH-06 | Cardiovascular System, Neurological | pmid-42112505 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 956 | 42122940 | 1 | scleritis->rheumatoid-arthritis | BATCH-08 | Auditory & Special Senses, Musculoskeletal System | pmid-42122940 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 957 | 42130488 | 1 | nasal-valve-collapse->sleep-apnea | BATCH-06 | Respiratory System | pmid-42130488 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 958 | 42130655 | 1 | loeffler-s-endocarditis->heart-valve-disorders | BATCH-05 | Cardiovascular System | pmid-42130655 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 959 | 42142020 | 1 | muscular-dystrophy->dysphagia | BATCH-06 | Digestive System, Neurological | pmid-42142020 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 960 | 42146116 | 1 | malocclusion->sleep-apnea | BATCH-05 | Dental & Oral Conditions, Respiratory System | pmid-42146116 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 961 | 42149300 | 1 | solitary-rectal-ulcer-syndrome->rectal-prolapse | BATCH-08 | Digestive System | pmid-42149300 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 962 | 42152199 | 1 | loss-of-tongue->dysphagia | BATCH-05 | Dental & Oral Conditions, Digestive System | pmid-42152199 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 963 | 42169468 | 1 | muscular-dystrophy->cardiomyopathy | BATCH-06 | Cardiovascular System, Neurological | pmid-42169468 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 964 | 42194195 | 1 | short-qt-syndrome->vasovagal-syncope | BATCH-08 | Cardiovascular System | pmid-42194195 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 965 | 42211638 | 1 | malunion-nonunion-of-fractures->post-traumatic-osteoarthritis | BATCH-05 | Musculoskeletal System | pmid-42211638 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 966 | 42218322 | 1 | loss-of-tongue->dysphagia | BATCH-05 | Dental & Oral Conditions, Digestive System | pmid-42218322 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 967 | 42220291 | 1 | lingual-neuralgia->unexplained-chronic-pain | BATCH-05 | Hemic, Lymphatic & Immune Systems, Neurological | pmid-42220291 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 968 | 42222871 | 1 | overactive-bladder->depressive-disorder | BATCH-06 | Genitourinary & Gynecological Systems, Mental Disorders | pmid-42222871 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 969 | 42228469 | 1 | separation-anxiety-disorder->anxiety-disorder | BATCH-08 | Mental Disorders | pmid-42228469 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 970 | 42232014 | 1 | hemangioma->hypothyroidism | BATCH-04 | Cardiovascular System, Endocrine | pmid-42232014 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 971 | 42252088 | 1 | retinitis->visual-impairment | BATCH-08 | Auditory & Special Senses | pmid-42252088 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 972 | 42253780 | 1 | ganglion-cysts->carpal-tunnel-syndrome | BATCH-03 | Musculoskeletal System | pmid-42253780 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 973 | 42257043 | 1 | frontal-fibrosizing-alopecia->depressive-disorder | BATCH-03 | Mental Disorders, Skin Conditions | pmid-42257043 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 974 | 42257258 | 1 | ovarian-cysts->menstrual-disorders | BATCH-06 | Genitourinary & Gynecological Systems | pmid-42257258 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 975 | 42270302 | 1 | malocclusion->sleep-apnea | BATCH-05 | Dental & Oral Conditions, Respiratory System | pmid-42270302 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 976 | 42274161 | 1 | long-qt-syndrome->cardiac-arrhythmia | BATCH-05 | Cardiovascular System | pmid-42274161 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 977 | 42274937 | 1 | retinitis->retinal-detachment | BATCH-07 | Auditory & Special Senses | pmid-42274937 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 978 | 42281724 | 1 | small-intestine-cancer->anemia | BATCH-08 | Hemic, Lymphatic & Immune Systems, Oncological Conditions | pmid-42281724 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 979 | 42289172 | 1 | lymphangioleiomyomatosis->pneumothorax | BATCH-05 | Respiratory System | pmid-42289172 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 980 | 42293699 | 1 | optic-atrophy->visual-impairment | BATCH-06 | Auditory & Special Senses | pmid-42293699 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 981 | 42294409 | 1 | oral-cancer->ageusia | BATCH-06 | Auditory & Special Senses, Dental & Oral Conditions | pmid-42294409 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 982 | 42295361 | 1 | spermatocele->varicocele-hydrocele | BATCH-08 | Genitourinary & Gynecological Systems | pmid-42295361 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 983 | 42301176 | 1 | loeffler-s-endocarditis->heart-valve-disorders | BATCH-05 | Cardiovascular System | pmid-42301176 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 984 | 42307763 | 1 | retinitis->visual-impairment | BATCH-08 | Auditory & Special Senses | pmid-42307763 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 985 | 42325174 | 1 | oral-cancer->depressive-disorder | BATCH-06 | Dental & Oral Conditions, Mental Disorders | pmid-42325174 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 986 | 42338397 | 1 | perforated-eardrum->conductive-hearing-loss | BATCH-07 | Auditory & Special Senses | pmid-42338397 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 987 | 42338517 | 1 | retinitis->retinal-detachment | BATCH-07 | Auditory & Special Senses | pmid-42338517 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 988 | 42345416 | 1 | otosclerosis->hearing-loss | BATCH-06 | Auditory & Special Senses | pmid-42345416 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 989 | 42356105 | 1 | malnutrition-residuals->osteoporosis | BATCH-05 | Infectious & Tropical Diseases, Musculoskeletal System | pmid-42356105 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 990 | 42367447 | 1 | glomus-tumor->unexplained-chronic-pain | BATCH-04 | Cardiovascular System, Hemic, Lymphatic & Immune Systems | pmid-42367447 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 991 | 42367528 | 1 | small-intestine-cancer->anemia | BATCH-08 | Hemic, Lymphatic & Immune Systems, Oncological Conditions | pmid-42367528 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 992 | 42377467 | 1 | mastoiditis->labyrinthitis | BATCH-05 | Auditory & Special Senses | pmid-42377467 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 993 | 42377577 | 1 | early-onset-peripheral-neuropathy->pes-cavus | BATCH-03 | Hemic, Lymphatic & Immune Systems, Musculoskeletal System | pmid-42377577 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 994 | 42377600 | 1 | scleritis->uveitis | BATCH-08 | Auditory & Special Senses | pmid-42377600 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 995 | 42390170 | 1 | optic-atrophy->visual-impairment | BATCH-06 | Auditory & Special Senses | pmid-42390170 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 996 | 42390920 | 1 | rosacea->migraine-headaches | BATCH-08 | Neurological, Skin Conditions | pmid-42390920 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 997 | 42420023 | 1 | paraganglioma->hearing-loss | BATCH-06 | Auditory & Special Senses, Endocrine | pmid-42420023 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 998 | 42423915 | 1 | retinitis->retinal-detachment | BATCH-07 | Auditory & Special Senses | pmid-42423915 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 999 | 42434252 | 1 | small-intestine-cancer->deep-vein-thrombosis | BATCH-08 | Cardiovascular System, Oncological Conditions | pmid-42434252 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1000 | 42435089 | 1 | papilledema->visual-impairment | BATCH-06 | Auditory & Special Senses | pmid-42435089 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1001 | 42441190 | 1 | lymphangioleiomyomatosis->pneumothorax | BATCH-05 | Respiratory System | pmid-42441190 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1002 | 42457766 | 1 | marantic-endocarditis->cerebrovascular-accident-stroke-residuals | BATCH-05 | Cardiovascular System, Neurological | pmid-42457766 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1003 | 42460187 | 1 | liver-abscess->visual-impairment | BATCH-05 | Auditory & Special Senses, Digestive System | pmid-42460187 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1004 | 42466517 | 1 | long-qt-syndrome->cardiac-arrhythmia | BATCH-05 | Cardiovascular System | pmid-42466517 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1005 | 42471349 | 1 | soft-tissue-sarcomas->deep-vein-thrombosis | BATCH-08 | Cardiovascular System, Oncological Conditions | pmid-42471349 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1006 | 42473503 | 1 | necrobiotic-xanthogranuloma->visual-impairment | BATCH-06 | Auditory & Special Senses, Skin Conditions | pmid-42473503 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1007 | 42485548 | 1 | dementia->urinary-incontinence | BATCH-03 | Genitourinary & Gynecological Systems, Neurological | pmid-42485548 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1008 | 42486335 | 1 | normal-pressure-hydrocephalus->subdural-hematoma | BATCH-06 | Neurological | pmid-42486335 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1009 | 42499732 | 1 | hemangioma->congestive-heart-failure | BATCH-04 | Cardiovascular System | pmid-42499732 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1010 | 42499790 | 1 | salivary-gland-cancer->depressive-disorder | BATCH-08 | Mental Disorders, Oncological Conditions | pmid-42499790 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1011 | 42504242 | 1 | lupus-profundus->systemic-lupus-erythematosus | BATCH-05 | Hemic, Lymphatic & Immune Systems, Skin Conditions | pmid-42504242 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1012 | 42505708 | 1 | rickets->loss-of-teeth | BATCH-08 | Dental & Oral Conditions, Musculoskeletal System | pmid-42505708 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1013 | 42506930 | 1 | cerebrovascular-accident-stroke-residuals->depressive-disorder | BATCH-02 | Mental Disorders, Neurological | pmid-42506930 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1014 | 42525314 | 1 | patent-ductus-arteriosus->pulmonary-hypertension | BATCH-06 | Cardiovascular System, Respiratory System | pmid-42525314 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1015 | 42542645 | 1 | mastoiditis->brain-abscess | BATCH-05 | Auditory & Special Senses, Neurological | pmid-42542645 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1016 | 42546716 | 1 | mastoiditis->labyrinthitis | BATCH-05 | Auditory & Special Senses | pmid-42546716 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1017 | 42546903 | 1 | loss-of-testicle->hypogonadism | BATCH-05 | Endocrine, Genitourinary & Gynecological Systems | pmid-42546903 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1018 | 42547236 | 1 | papilledema->visual-impairment | BATCH-06 | Auditory & Special Senses | pmid-42547236 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1019 | 42558230 | 1 | loss-of-eyelids->keratitis | BATCH-05 | Auditory & Special Senses | pmid-42558230 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1020 | 42561503 | 1 | soft-tissue-sarcomas->lymphedema | BATCH-08 | Cardiovascular System, Oncological Conditions | pmid-42561503 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1021 | 42563160 | 1 | malnutrition-residuals->osteoporosis | BATCH-05 | Infectious & Tropical Diseases, Musculoskeletal System | pmid-42563160 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1022 | 42573817 | 1 | lung-abscess->pleural-effusion | BATCH-05 | Respiratory System | pmid-42573817 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1023 | 42578039 | 1 | glomus-tumor->unexplained-chronic-pain | BATCH-04 | Cardiovascular System, Hemic, Lymphatic & Immune Systems | pmid-42578039 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1024 | 42585499 | 1 | periodontitis->diabetes-mellitus | BATCH-07 | Dental & Oral Conditions, Endocrine | pmid-42585499 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1025 | 42599077 | 1 | normal-pressure-hydrocephalus->subdural-hematoma | BATCH-06 | Neurological | pmid-42599077 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1026 | 42601325 | 1 | restless-leg-syndrome->anxiety-disorder | BATCH-07 | Mental Disorders, Neurological | pmid-42601325 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1027 | 42605247 | 1 | hepatic-steatosis->liver-cancer | BATCH-04 | Digestive System, Oncological Conditions | pmid-42605247 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1028 | 42605772 | 1 | retinitis->visual-impairment | BATCH-08 | Auditory & Special Senses | pmid-42605772 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1029 | 42618506 | 1 | pulmonary-langerhans-cell-histiocytosis->diabetes-insipidus | BATCH-07 | Endocrine, Respiratory System | pmid-42618506 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1030 | 42636603 | 1 | oral-cancer->dysphagia | BATCH-06 | Dental & Oral Conditions, Digestive System | pmid-42636603 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1031 | 42638615 | 1 | phantom-limb-pain->depressive-disorder | BATCH-07 | Mental Disorders, Neurological | pmid-42638615 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1032 | 42650087 | 1 | seborrheic-dermatitis->parkinsons-disease | BATCH-08 | Neurological, Skin Conditions | pmid-42650087 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1033 | 42656561 | 1 | soft-tissue-sarcomas->lymphedema | BATCH-08 | Cardiovascular System, Oncological Conditions | pmid-42656561 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1034 | 42663738 | 1 | stevens-johnson-syndrome->dry-eye-syndrome | BATCH-08 | Auditory & Special Senses, Skin Conditions | pmid-42663738 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1035 | 42669865 | 1 | long-qt-syndrome->cardiac-arrhythmia | BATCH-05 | Cardiovascular System | pmid-42669865 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1036 | 42671095 | 1 | loss-of-eyelids->keratitis | BATCH-05 | Auditory & Special Senses | pmid-42671095 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1037 | 42674562 | 1 | fasciitis->amputation-or-loss-of-use | BATCH-03 | Musculoskeletal System | pmid-42674562 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1038 | 42675332 | 1 | restless-leg-syndrome->depressive-disorder | BATCH-07 | Mental Disorders, Neurological | pmid-42675332 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1039 | 42676052 | 1 | loss-of-testicle->hypogonadism | BATCH-05 | Endocrine, Genitourinary & Gynecological Systems | pmid-42676052 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1040 | 42679647 | 1 | paraganglioma->tinnitus | BATCH-06 | Auditory & Special Senses, Endocrine | pmid-42679647 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1041 | 42682943 | 1 | lymphangioleiomyomatosis->pneumothorax | BATCH-05 | Respiratory System | pmid-42682943 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1042 | 42688267 | 1 | loeffler-s-endocarditis->cerebrovascular-accident-stroke-residuals | BATCH-05 | Cardiovascular System, Neurological | pmid-42688267 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1043 | 42693646 | 1 | loss-of-tongue->dysphagia | BATCH-05 | Dental & Oral Conditions, Digestive System | pmid-42693646 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1044 | 42693943 | 1 | microscopic-polyangiitis->deep-vein-thrombosis | BATCH-05 | Cardiovascular System, Respiratory System | pmid-42693943 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1045 | 42699893 | 1 | gastrointestinal-stromal-tumors->anemia | BATCH-03 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-42699893 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1046 | 42701434 | 1 | lymphangioleiomyomatosis->pleural-effusion | BATCH-05 | Respiratory System | pmid-42701434 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1047 | 42711802 | 1 | patent-ductus-arteriosus->congestive-heart-failure | BATCH-06 | Cardiovascular System | pmid-42711802 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1048 | 42712351 | 1 | malocclusion->sleep-apnea | BATCH-05 | Dental & Oral Conditions, Respiratory System | pmid-42712351 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1049 | 42713425 | 1 | solitary-rectal-ulcer-syndrome->rectal-prolapse | BATCH-08 | Digestive System | pmid-42713425 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1050 | 42727502 | 1 | miscarriage->female-infertility | BATCH-05 | Infectious & Tropical Diseases | pmid-42727502 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1051 | 42729962 | 1 | scotoma->multiple-sclerosis | BATCH-08 | Auditory & Special Senses, Neurological | pmid-42729962 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1052 | 42732644 | 1 | persistent-postural-perceptual-dizziness->anxiety-disorder | BATCH-07 | Auditory & Special Senses, Mental Disorders | pmid-42732644 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1053 | 42732657 | 1 | orthostatic-hypotension->cognitive-disorder | BATCH-06 | Cardiovascular System, Neurological | pmid-42732657 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1054 | 42736175 | 1 | periodontitis->cerebrovascular-accident-stroke-residuals | BATCH-07 | Dental & Oral Conditions, Neurological | pmid-42736175 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1055 | 42740891 | 1 | orthostatic-hypotension->cognitive-disorder | BATCH-06 | Cardiovascular System, Neurological | pmid-42740891 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1056 | 42755882 | 1 | liver-abscess->visual-impairment | BATCH-05 | Auditory & Special Senses, Digestive System | pmid-42755882 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1057 | 42761235 | 1 | gastrointestinal-stromal-tumors->anemia | BATCH-03 | Digestive System, Hemic, Lymphatic & Immune Systems | pmid-42761235 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1058 | 42762084 | 1 | nephritis->chronic-kidney-disease | BATCH-06 | Genitourinary & Gynecological Systems | pmid-42762084 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1059 | 42766866 | 1 | liver-abscess->brain-abscess | BATCH-05 | Digestive System, Neurological | pmid-42766866 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1060 | 42777106 | 1 | lupus-profundus->scarring-alopecia | BATCH-05 | Skin Conditions | pmid-42777106 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1061 | 42782416 | 1 | oral-cancer->depressive-disorder | BATCH-06 | Dental & Oral Conditions, Mental Disorders | pmid-42782416 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |
| 1062 | 42796306 | 1 | microscopic-polyangiitis->chronic-kidney-disease | BATCH-05 | Genitourinary & Gynecological Systems, Respiratory System | pmid-42796306 | NOT_IN_DECAY_518 | NOT_IN_DECAY_518 |

Output-file SHA-256 values are recorded in `expanded-evidence-pmid-audit-output-digests.json`.

```sh
node scripts/automation/expanded-evidence-pmid-audit.mjs --check
node --test tests/expanded-evidence-pmid-audit.test.mjs
```
