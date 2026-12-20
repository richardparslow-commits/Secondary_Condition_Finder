# Phase 1 Step 9 — Cross-Step Reconciliation & Release-Scope Summary

- **Plan:** Phase 1 Step 9
- **Historical baseline commit:** `08bb2dcce2ed48d3d7448fa533d0608079123b58` (immutable 819-identity baseline)
- **Partition status:** Exact disjoint union — `324` (Step 6 draft) + `245` (Step 7 no-suggestion: `242` researchable + `3` quarantined) + `250` (Step 8 published) = **`819`** (`0` overlaps)
- **Distinct 324 populations (B8):** Step 6 draft (`324`) vs. MONDO `NO_EXACT_ONTOLOGY_MATCH` (`324`) overlap in only `128` identities and are never merged
- **Pathway parity:** `517` (Step 6) + `0` (Step 7) + `358` (Step 8) = **`875`** (SHA-256 matches Step 2 `expanded-evidence-campaign-v1.json`)
- **Reference totals:** **`1704`** total (`398` verified, `1306` unverified; `4` digested, `1700` active approved exemptions, `0` actionable digest debt)
- **Step 4B regulatory split:** `109` exact label candidates, `707` no exact label candidate, `3` quarantined pointers
- **Tiger DEV & Blocker B6:** `b24de5cf...` (`140` published / `248` pathways) vs. `b28559f0...` (`250` published / `358` pathways, `+110` delta); `dcd66813...` verified in `8/8` automation scripts; `FUTURE_RELEASE_EDITION` = `NOT_YET_GENERATED`
- **Governance posture:** `clinicalApproval: "NOT_GRANTED"`, `terminologyApproval: "NOT_GRANTED"`, `regulatoryApproval: "NOT_GRANTED"`, `automatedMedicalApprovals: 0`, `runtimeEligible: false`, `releaseReady: false`

## Cross-Cohort Reconciliation Table

| Cohort | Conditions | Active Waves | Pathways | Verified Refs | Unverified Refs | Actionable Digests | Step 4B Exact / No-Exact / Quarantined |
|---|---:|---:|---:|---:|---:|---:|---|
| Step 6 — Draft recovery | 324 | 21 | 517 | 18 | 1306 | 0 | 22 / 302 / 0 |
| Step 7 — No-suggestion research | 245 (242 + 3 holds) | 30 | 0 | 0 | 0 | 0 | 28 / 214 / 3 |
| Step 8 — Published re-verification | 250 | 17 | 358 | 380 | 0 | 0 | 59 / 191 / 0 |
| **Total (819 exact partition)** | **819** | **68** | **875** | **398** | **1306** | **0** | **109 / 707 / 3** |

## Open Release Gates (Human Sign-Off Required)

- **`GATE-STEP5-PILOT-EXECUTION`** (`BLOCKED_PENDING_ENROLLED_REVIEWERS`): Execute 13-scenario pilot with enrolled clinical/terminology/regulatory reviewers to finalize wave sizing.
- **`GATE-STEP4-TERMINOLOGY-AND-SNOMED`** (`BLOCKED_PENDING_ENROLLED_REVIEWERS_AND_LICENSE`): Adjudicate 20 terminology packets (819 identities) and resolve licensed SNOMED CT US ingestion outside Git redistribution.
- **`GATE-STEP4C-PART4-RECONCILIATION`** (`BLOCKED_PENDING_REGULATORY_REVIEW`): Complete two-way 38 CFR Part 4 reconciliation across 761 regulatory candidates and 45 pending exclusions; queue any new discoveries in docs/phase1-admission-queue-v1.json.
- **`GATE-STEP6-STEP7-STEP8-CLINICAL-REVIEWS`** (`BLOCKED_PENDING_ENROLLED_REVIEWERS`): Complete human clinical review across all 69 active waves (324 draft + 242 researchable + 250 published) and 3 quarantined pointer holds.
- **`GATE-STEP8-ACTIONABLE-CITATION-DIGESTS`** (`CLOSED_VERIFIED_2026-12-19`): Owner verified 38 CFR 3.310(a)-(b) on Cornell LII on 2026-12-19, recorded deterministic SHA-256 contentDigest on all 4 references, and tightened MAX_UNDIGESTED_VERIFIED_REFS to 0.
- **`GATE-B6-TIGER-DEV-RUNID-DECISION`** (`DOCUMENTED_PENDING_OWNER_DECISION`): Confirm whether dcd66813... remains the pinned historical research baseline or receives a successor DEV ledger edition.
