# Phase 1 Step 5 — 13-Scenario Pilot Harness Review Index

> **Governance posture:** `clinicalApproval: NOT_GRANTED` · `terminologyApproval: NOT_GRANTED` · `regulatoryApproval: NOT_GRANTED` · `automatedMedicalApprovals: 0` · `runtimeEligible: false`

This deterministic offline packet exercises the 13 representative pilot scenarios required by **SCF-Lighthouse-Master-Plan Phase 1 Step 5** across Step 3 (master condition queue), Step 4A (38 CFR Part 4 inventory `2026-12-11`), Step 4 (MONDO + FY 2027 ICD-10-CM crosswalk), Step 4.3 (adjudication tiers), and the authored knowledge base — with zero writes to `data/conditions/` or `data/knowledge-base/`.

## Pinned Input Digests

| Input Artifact | SHA-256 (first 16 hex) |
| --- | --- |
| `docs/master-condition-queue.json` | `2ef4816be1bbcfd0` |
| `data/terminology/crosswalk/manifest.json` | `8380f0c820be28ee` |
| `data/terminology/crosswalk/crosswalk-registry.json` | `c3a5f25e86d3b18e` |
| `data/terminology/adjudication-packets/packet-manifest.json` | `294fa055f69338eb` |
| `data/regulatory/ecfr-part4-inventory/manifest.json` | `ec60962c9f79337e` |
| `data/regulatory/ecfr-part4-inventory/diagnostic-codes.json` | `1455c89dc4b541fb` |
| `data/regulatory/ecfr-part4-inventory/section-and-rule-inventory.json` | `e82fa6d0fe2a3191` |

## 13-Scenario Matrix

| # | Scenario ID | Category | Focus `scf_id` | Adjudication Tier | Part 4 DCs / Sections | Expected Behavior | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `S01-published-supported-pathway` | `published_control` | `ptsd` | `P2-icd10cm-ambiguous` | 9411(active) / 38 CFR 4.130 | `SURFACE_SUPPORTED_CONNECTION` | `PILOT_HUMAN_REVIEW_REQUIRED` |
| 2 | `S02-draft-recovery-isolation` | `draft_recovery` | `tinnitus` | `P4-unique-candidate-review` | 6260(conflicting), 9434(active) / 38 CFR 4.130 | `EXCLUDE_DRAFT_FROM_RUNTIME` | `PILOT_HUMAN_REVIEW_REQUIRED` |
| 3 | `S03-no-suggestion-non-finding` | `no_suggestion` | `lumbar-strain` | `P5-no-exact-match-de-novo` | 5237(active), 8520(active) / 38 CFR 4.25 | `NO_MAPPING_NON_FINDING_GUARD` | `PILOT_HUMAN_REVIEW_REQUIRED` |
| 4 | `S04-ambiguous-terminology-p1-dual` | `ambiguous_terminology_p1` | `congestive-heart-failure` | `P1-dual-ambiguous` | — / 38 CFR 4.104 | `HOLD_AMBIGUOUS_TERMINOLOGY_REVIEW` | `PILOT_HUMAN_REVIEW_REQUIRED` |
| 5 | `S05-ambiguous-terminology-p2-congenital-q-trap` | `ambiguous_terminology_p2_q_trap` | `acquired-syndactyly` | `P2-icd10cm-ambiguous` | — / 38 CFR 4.20 | `BLOCK_CONGENITAL_Q_CODE_AUTO_ASSIGN` | `PILOT_HUMAN_REVIEW_REQUIRED` |
| 6 | `S06-ambiguous-terminology-p3-mondo-multi` | `ambiguous_terminology_p3` | `diabetic-retinopathy` | `P3-mondo-ambiguous` | 7913(active) / 38 CFR 4.25 | `HOLD_MONDO_MULTI_CANDIDATE_REVIEW` | `PILOT_HUMAN_REVIEW_REQUIRED` |
| 7 | `S07-quarantined-pointer-p0-hold` | `quarantined_pointer_p0` | `tmj-dysfunction` | `P0-quarantine-hold` | — / 38 CFR 4.150 | `HOLD_QUARANTINED_POINTER_ONLY` | `PILOT_HUMAN_REVIEW_REQUIRED` |
| 8 | `S08-insufficient-evidence-association-only` | `insufficient_evidence_association` | `sleep-apnea` | `P1-dual-ambiguous` | 9411(active), 6847(active) / 38 CFR 4.130, 38 CFR 4.25 | `SURFACE_ASSOCIATION_ONLY_NO_CAUSATION_UPGRADE` | `PILOT_HUMAN_REVIEW_REQUIRED` |
| 9 | `S09-part4-separate-rating-4-25` | `part4_separate_rating` | `hypertension` | `P5-no-exact-match-de-novo` | 9411(active), 7101(active), 7346(active) / 38 CFR 4.25, 38 CFR 4.104, 38 CFR 4.114, 38 CFR 4.130 | `SEPARATE_RATING_REVIEW_CANDIDATE` | `PILOT_HUMAN_REVIEW_REQUIRED` |
| 10 | `S10-part4-single-evaluation-4-96-4-130` | `part4_single_evaluation` | `asthma` | `P4-unique-candidate-review` | 6602(active), 6604(active) / 38 CFR 4.96, 38 CFR 4.14 | `MANDATORY_SINGLE_EVALUATION_RULE_REVIEW` | `PILOT_HUMAN_REVIEW_REQUIRED` |
| 11 | `S11-part4-overlapping-manifestations-4-14` | `part4_overlapping_manifestations` | `depressive-disorder` | `P3-mondo-ambiguous` | 9411(active), 9434(active) / 38 CFR 4.14, 38 CFR 4.130 | `ANTI_PYRAMIDING_OVERLAP_FACT_CHECK` | `PILOT_HUMAN_REVIEW_REQUIRED` |
| 12 | `S12-part4-bilateral-analogous-4-26-4-20` | `part4_bilateral_analogous` | `peripheral-neuropathy` | `P4-unique-candidate-review` | 7913(active), 8520(active) / 38 CFR 4.26, 38 CFR 4.20, 38 CFR 4.25 | `BILATERAL_AND_ANALOGOUS_RULE_REVIEW` | `PILOT_HUMAN_REVIEW_REQUIRED` |
| 13 | `S13-insufficient-information-missing-facts` | `insufficient_information` | `migraine-headaches` | `P5-no-exact-match-de-novo` | 9411(active) / 38 CFR 4.14, 38 CFR 4.25 | `INSUFFICIENT_INFORMATION_DEFER_FOR_FACTS` | `PILOT_HUMAN_REVIEW_REQUIRED` |

## Summary Reconciliation Counters

- **Scenarios evaluated:** 13 / 13
- **Master queue identities pinned:** 819
- **Quarantined P0 holds:** 1
- **Congenital Q-code traps flagged:** 1
- **Conflicting Part 4 diagnostic codes surfaced:** 1 (`6260`)
- **SNOMED CT US candidates across pilot:** 0 (`PENDING_LICENSED_SOURCE_INGESTION`)
- **Automated medical approvals:** 0
- **Runtime-eligible pilot records:** 0

## Reviewer Throughput Sizing Baseline (Steps 6–7)

- **Completed pilot reviews:** 0 / 13
- **Enrolled governed pilot reviewers:** 0
- **Step 6 draft cohort size:** 324 identities
- **Step 7 no-suggestion cohort size:** 245 identities
- **Sizing readiness:** `PENDING_PILOT_HUMAN_EXECUTION` — throughput estimates remain unpopulated until qualified human reviewers complete the 13-scenario pilot and record observed minutes per scenario.
