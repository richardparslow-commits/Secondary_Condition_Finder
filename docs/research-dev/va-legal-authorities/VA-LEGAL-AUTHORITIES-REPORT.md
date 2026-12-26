# VA Legal Authorities & Reconciliation Queue — Research Dev (`#693` / `#690` Track A)

- **Status:** Unverified research metadata (`approval: "NOT_GRANTED"`, `authorityStatus: "LEGAL_HUMAN_REVIEW_REQUIRED"`, `runtimeEligible: false`).
- **Run SHA-256:** `c34612f1fa1a2aeb677397a034cc4e0094177caedf91e3b616b072947cee99bc`
- **Ported from:** `origin/research-dev` commit `14bb55dd` (`scf-va-authorities-initial-20261110`)
- **Observed date:** `2026-12-26` (eCFR Title 38 currency verified `2026-12-22`; May 1, 2026 `M21-1` edition)
- **Coverage:** `11` official authorities (`{"statute":4,"regulation":2,"manual":2,"court_case":3}`), `10` primary official links, `1` indirect official court citation (`cavc-allen-1995`), `5` structured legal reconciliation issues, `0` BVA fact-pattern entries.
- **Isolation:** Zero writes anywhere under `data/`; zero legal human approvals; zero production changes.

## Official Authority Inventory (`LEGAL_HUMAN_REVIEW_REQUIRED`)

| ID | Kind | Citation | Source Date | Court / Docket / Decision | Source Role |
| --- | --- | --- | --- | --- | --- |
| `usc-1110` | `statute` | 38 U.S.C. § 1110 | `2026-10-15` | — | `PRIMARY_OFFICIAL` |
| `usc-1131` | `statute` | 38 U.S.C. § 1131 | `2026-10-15` | — | `PRIMARY_OFFICIAL` |
| `usc-5103a` | `statute` | 38 U.S.C. § 5103A | `2026-10-15` | — | `PRIMARY_OFFICIAL` |
| `usc-1168` | `statute` | 38 U.S.C. § 1168 | `2026-10-15` | — | `PRIMARY_OFFICIAL` |
| `cfr-3310` | `regulation` | 38 C.F.R. § 3.310 | `2026-12-22` | — | `PRIMARY_OFFICIAL` |
| `cfr-201303` | `regulation` | 38 C.F.R. § 20.1303 | `2026-12-22` | — | `PRIMARY_OFFICIAL` |
| `m21-vii2d` | `manual` | M21-1 V.ii.2.D | `2026-05-01` | — | `PRIMARY_OFFICIAL` |
| `m21-ivib` | `manual` | M21-1 IV.i.1.B | `2026-05-01` | — | `PRIMARY_OFFICIAL` |
| `fedcir-spicer-2023` | `court_case` | Spicer v. McDonough, 61 F.4th 1360 (Fed. Cir. 2023) | `2023-03-08` | Federal Circuit (22-1239, 2023-03-08) | `PRIMARY_OFFICIAL` |
| `cavc-ward-2019` | `court_case` | Ward v. Wilkie, 31 Vet. App. 233 (2019) | `2019-06-14` | CAVC (16-2157;17-1204, 2019-06-14) | `PRIMARY_OFFICIAL` |
| `cavc-allen-1995` | `court_case` | Allen v. Brown, 7 Vet. App. 439 (1995) (en banc) | `1995-03-17` | CAVC (93-245, 1995-03-17) | `OFFICIAL_COURT_SECONDARY_CITATION` |

## Reconciliation Matrix (`38 C.F.R. § 3.310(b)` vs. May 2026 `M21-1` vs. *Spicer* / *Ward* / *Allen*)

| Issue ID | Authorities | Legal Tension | App & Copy Guardrail | Status |
| --- | --- | --- | --- | --- |
| `reconcile-spicer-but-for-and-treatment-interference` | `usc-1110`, `cfr-3310`, `fedcir-spicer-2023`, `m21-vii2d` | 38 C.F.R. § 3.310(a) retains 'proximately due to or the result of' text, whereas Spicer v. McDonough (61 F.4th 1360) construed 38 U.S.C. § 1110 to require but-for causation encompassing treatment impediment/interference, and May 1, 2026 M21-1 V.ii.2.D incorporates that framework. | Secondary-pathway taxonomy must keep TREATMENT_INTERFERENCE distinct from direct etiological CAUSATION and avoid implying either automatic entitlement or a narrower proximate-cause bar than Spicer allows. | `LEGAL_HUMAN_REVIEW_REQUIRED` |
| `reconcile-3310b-natural-progress-vs-may2026-m21` | `cfr-3310`, `m21-vii2d`, `fedcir-spicer-2023` | Codified 38 C.F.R. § 3.310(b) (verified eCFR currency 2026-12-22) still excludes disability resulting from 'the natural progress of the nonservice-connected disease', while May 1, 2026 M21-1 V.ii.2.D instructs VA adjudicators not to consider natural progress in secondary aggravation claims under Spicer. M21-1 guides regional offices but does not bind BVA or appellate courts. | Do not present M21-1's May 1, 2026 natural-progress instruction as having amended 38 C.F.R. § 3.310(b) or binding BVA/CAVC; flag the divergence transparently pending legal review. | `LEGAL_HUMAN_REVIEW_REQUIRED` |
| `reconcile-allen-baseline-vs-ward-nonpermanent-worsening` | `cfr-3310`, `cavc-allen-1995`, `cavc-ward-2019`, `m21-vii2d` | Allen v. Brown (7 Vet. App. 439) and 38 C.F.R. § 3.310(b) require establishing a baseline level of severity before compensating incremental aggravation, whereas Ward v. Wilkie (31 Vet. App. 233) clarifies that temporary or non-permanent worsening beyond baseline is compensable. | Evidence-preparation checklists for aggravation pathways must prompt Veterans and clinicians to document baseline severity alongside symptom flare/worsening evidence without wrongly asserting that permanent structural worsening is required. | `LEGAL_HUMAN_REVIEW_REQUIRED` |
| `reconcile-bva-201303-nonprecedential-guardrail` | `cfr-201303` | Verified eCFR 38 C.F.R. § 20.1303 (currency 2026-12-22; 57 FR 4109) mandates that prior BVA decisions bind only the specific appeal decided and cannot establish binding precedent or guarantee outcomes in another Veteran's claim. Zero BVA fact-pattern entries have been imported. | Any future BVA fact-pattern indexing must remain isolated from binding precedent tiers, carry a mandatory § 20.1303 disclaimer, and never calculate claim-grant probabilities. | `LEGAL_HUMAN_REVIEW_REQUIRED` |
| `reconcile-duty-to-assist-and-tera-exam-triggers` | `usc-5103a`, `usc-1168`, `m21-ivib` | 38 U.S.C. § 5103A, 38 U.S.C. § 1168, and May 1, 2026 M21-1 IV.i.1.B contain statutory exceptions and claim-stage limits governing when VA must provide a medical nexus or aggravation examination. | App guidance must never promise that VA will automatically order a C&P examination or TERA nexus opinion based solely on selecting a condition pair. | `LEGAL_HUMAN_REVIEW_REQUIRED` |

## Explicit Provenance & Non-Precedential Guardrails

- ***Allen v. Brown* (`7 Vet. App. 439`, Docket `93-245`, decided `1995-03-17`):** `uscourts.cavc.gov` does not host a standalone 1995 slip-opinion PDF. This record keeps `OFFICIAL_COURT_SECONDARY_CITATION` (linking to the official *Ward* CAVC PDF citing *Allen*) plus supplemental official references to VA's KnowVA Decision Assessment Document (`554400000061556`) and `71 FR 52744` (`2006-09-07`, effective `2006-10-10`), while preserving `ORIGINAL_OPINION_URL_NOT_YET_VERIFIED`.
- **Non-precedential BVA decisions (`38 C.F.R. § 20.1303`, Rule 1303, `57 FR 4109`, eCFR verified `2026-12-22`):** Prior BVA decisions bind only the individual case decided and never guarantee outcomes or establish binding precedent for other Veterans.
- **Sub-regulatory M21-1 boundary:** May 1, 2026 `M21-1 V.ii.2.D` guides VA regional office adjudicators but does not amend `38 C.F.R. § 3.310(b)` or bind BVA, CAVC, or the Federal Circuit. Legally qualified human review must approve all Veteran-facing phrasing.

## Reproducible Offline Verification

```sh
node scripts/automation/va-legal-authorities-queue.mjs --check
node --test tests/va-legal-authorities-queue.test.mjs
```
