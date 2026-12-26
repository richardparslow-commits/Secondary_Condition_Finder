# Expanded Evidence Campaign (`875` Pathways) — Offline Triage Queue (`#690` Track D)

- **Triage SHA-256:** `d1a39648d23d9960b290965a241940871aa0f90541d76b2acbfcdd4bf025e1f7`
- **Immutable Campaign Partition:** `875` total pathways = `48` initial directional + `827` remainder (`9` batches of `100` + `27`), verified against all three manifest SHA-256 digests.
- **Historical Baseline vs. Live `main`:** Published remainder moved `227 -> 337` (`+110` promoted with `0` citation-debt edges); citation-debt remainder stands at `480` (`+27` in `INITIAL_48` = `507` total citation-debt pathways); `10` clean-citation draft remainder edges are fast-track Step 6 review candidates.
- **Citation-Debt Identifier Readiness (`480` edges):** `480` carry `>= 1` PMID for direct bibliographic audit; `0` lack a PMID and require primary-source discovery.
- **Governance & Isolation:** `clinicalApproval: "NOT_GRANTED"`, `terminologyApproval: "NOT_GRANTED"`, `regulatoryApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false`, zero writes under `data/`.

## Priority Tier Summary (`827` Remainder Pathways)

| Priority Tier | Edges | Description |
| --- | ---: | --- |
| `P1_PUBLISHED_REMAINDER_REVERIFICATION` | 337 | Live published `ASSOCIATION_ONLY` remainder edges (`0` unverified citations); Step 8 re-verification & directional boundary check. |
| `P2_DRAFT_REMAINDER_CITATION_DEBT` | 480 | Draft remainder edges carrying unverified/non-active registry citations; Step 6 provenance audit & replacement queue. |
| `P3_DRAFT_REMAINDER_CLEAN_CITATIONS` | 10 | Draft remainder edges whose references are already declared verified & active in `master-sources.json`; fastest Step 6 review candidates. |

## Manifest Batch Breakdown (`BATCH-01` through `BATCH-09`)

| Batch | Total | Published (`P1`) | Citation-Debt Draft (`P2`) | Clean-Citation Draft (`P3`) | MONDO Identity Flagged |
| --- | ---: | ---: | ---: | ---: | ---: |
| `BATCH-01` | 100 | 71 | 27 | 2 | 70 |
| `BATCH-02` | 100 | 50 | 49 | 1 | 73 |
| `BATCH-03` | 100 | 31 | 68 | 1 | 68 |
| `BATCH-04` | 100 | 48 | 51 | 1 | 69 |
| `BATCH-05` | 100 | 15 | 83 | 2 | 65 |
| `BATCH-06` | 100 | 28 | 70 | 2 | 68 |
| `BATCH-07` | 100 | 54 | 46 | 0 | 64 |
| `BATCH-08` | 100 | 15 | 85 | 0 | 63 |
| `BATCH-09` | 27 | 25 | 1 | 1 | 16 |

## Citation-Debt Drivers & Registry Statuses (`480` Draft Remainder Edges)

| Signal | Edge Count |
| --- | ---: |
| Flag: `NON_ACTIVE_REGISTRY_SOURCE` | 480 |
| Flag: `UNVERIFIED_CLINICAL_REFERENCE` | 480 |
| Flag: `UNVERIFIED_REFERENCE_PRESENT` | 480 |
| Registry status: `ACTIVE` | 5 |
| Registry status: `PENDING-VERIFICATION` | 480 |

## Top Source Conditions by Citation-Debt Remainder Concentration

| Source Condition (`scfId`) | Body System | Citation-Debt Remainder Edges |
| --- | --- | ---: |
| `multiple-endocrine-neoplasia` | Endocrine | 6 |
| `muscular-dystrophy` | Neurological | 6 |
| `neuroblastoma` | Endocrine | 6 |
| `oral-cancer` | Dental & Oral Conditions | 6 |
| `dermatitis` | Skin Conditions | 5 |
| `liver-abscess` | Digestive System | 5 |
| `nephrosis` | Genitourinary & Gynecological Systems | 5 |
| `bipolar-disorder` | Mental Disorders | 4 |
| `microscopic-polyangiitis` | Respiratory System | 4 |
| `myopia` | Auditory & Special Senses | 4 |
| `normal-pressure-hydrocephalus` | Neurological | 4 |
| `paraganglioma` | Endocrine | 4 |
| `rosacea` | Skin Conditions | 4 |
| `scotoma` | Auditory & Special Senses | 4 |
| `cyclic-vomiting-syndrome` | Digestive System | 3 |

## Priority Tier `P3` — Clean-Citation Draft Remainder Fast-Track Candidates (`10` Edges)

| Batch | Source (`A`) | Target (`B`) | Body System | Refs (Clinical) | PMIDs | Open Source Todos |
| --- | --- | --- | --- | --- | --- | ---: |
| `BATCH-01` | `anxiety-disorder` | `depressive-disorder` | Mental Disorders | 1 (1) | 17548747 | 3 |
| `BATCH-01` | `bipolar-disorder` | `anxiety-disorder` | Mental Disorders | 1 (1) | 17485606 | 11 |
| `BATCH-02` | `bulimia-nervosa` | `depressive-disorder` | Mental Disorders | 1 (1) | 21383252 | 1 |
| `BATCH-03` | `degenerative-disc-disease` | `radiculopathy` | Musculoskeletal System | 1 (1) | 34402323 | 1 |
| `BATCH-04` | `irritable-bowel-syndrome` | `depressive-disorder` | Digestive System | 1 (1) | 11910364 | 1 |
| `BATCH-05` | `liver-cancer` | `sarcopenia` | Oncological Conditions | 3 (3) | 26266324, 36590214, 37274463 | 1 |
| `BATCH-05` | `metabolic-syndrome` | `diabetes-mellitus-type-2` | Endocrine | 1 (1) | 24843675 | 2 |
| `BATCH-06` | `ocd` | `depressive-disorder` | Mental Disorders | 1 (1) | 18725912 | 1 |
| `BATCH-06` | `ocd` | `migraine-headaches` | Mental Disorders | 2 (1) | 24898830 | 1 |
| `BATCH-09` | `tinnitus` | `depressive-disorder` | Auditory & Special Senses | 1 (1) | 30909841 | 1 |

## Reproducible Offline Verification

```sh
node scripts/automation/expanded-evidence-triage.mjs --check
node --test tests/expanded-evidence-triage.test.mjs
```
