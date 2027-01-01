# SCF internal-only review and Lighthouse readiness plan — 2026-12-24

**Decision:** the sole product owner elected to keep project review internal and not solicit outside clinical, regulatory, terminology, or accessibility reviewers. This is a planning/scope decision, not a professional credential, a reviewer receipt, a conformance determination, a VA grant, or acceptance of the expanded clinical corpus.

**Status:** preparation may continue; submission and activation remain gated. No external referral outreach is authorized. No changes to runtime, reviewer identity, evidence ledger, corpus, VA endpoints, production secrets, or publication are made by this document.

**2026-12-31 scope amendment (prospective).** The owner approved Option A for the first Lighthouse production request: production OAuth authorization-code grant with PKCE for **Veteran Verification v2** (`disability_rating_summary.read`) and **Benefits Claims v1** (`claim.read`), one service per connection. This supersedes the December 24 Open-Data-only Track A limit prospectively; the original Track A text below is retained as the historical record. Production account access is not implemented on `main`, and this plan does not submit a request, enable production, register credentials, or approve activation. Forms/Benefits Reference Data and the restricted Claims/Intake/Documents/representative/health/write surfaces are not requested, and #287 remains closed as not pursued. Data-handling, accessibility (#195), hosted-use residual (#537/#538) and live product-copy gates must be satisfied before submission; see the [Phase 3 production-access package](phase3-production-access-package.md) and [submission checklist](phase3-submission-checklist.md).

## 1. Separate the two tracks

| Track | Permitted work now | Decision boundary |
| --- | --- | --- |
| A. Lighthouse public-reference readiness | Internal engineering, safety, privacy and accessibility preflight, synthetic demonstration, accurate application preparation | Existing submission checklist and #195 remain open where applicable; #287 remains closed as not pursued. No production request or activation without a separate explicit owner decision and applicable VA approval. |
| B. Medical, terminology and regulatory research | Source retrieval, citation verification, conservative research triage, synthetic testing, correction proposals and withheld candidate results | Existing qualified-human and license gates remain unsatisfied; no release of the expanded research edition, clinical approval, individual nexus, new diagnoses, rating determination, or coverage claim. |

### Historical December 24 Track A scope (retained as the historical record)

The text in this subsection is the original December 24 position. It is retained as the historical record and superseded prospectively by the 2026-12-31 scope amendment above.

Track A is limited to **VA Forms and Benefits Reference Data (Open Data)**, as described in the [Phase 3 production-access package](phase3-production-access-package.md). The current product's research workflow is veteran-entered and non-diagnostic; VA reference lists are administrative annotations, not medical evidence or scoring inputs. The locally labelled fallback remains the current intended mode. Do not request or enable the separate sandbox-only VA account experiment, Veteran-specific production data, Benefits Intake, Claims, Documents, health APIs, or writes.

VA's [production-access form guidance](https://developer.va.gov/production-access/request-prod-access) encourages Section 508 compliance and requests use cases, app/business details and applicable technical safeguards. Its [demo guidance](https://developer.va.gov/production-access/prepare-for-and-complete-a-demo) describes user/data flow review and API-specific topics. These public descriptions do not identify a universal outside clinical-review attestation for public reference APIs. This is a limited reading of the published guidance, not a legal opinion, exemption, or assurance of acceptance. Recheck the actual form and applicable requirements before considering submission. An affirmative compliance response must never be inferred from automation or owner approval. If required evidence cannot be supplied internally, remain no-go for that claim or request; do not seek a reviewer or special exception without new owner direction.

### Current Track A target (2026-12-31 amendment)

Track A now targets the two Option A read-only Veteran account services:

- **Veteran Verification v2:** `disability_rating_summary.read` only.
- **Benefits Claims v1:** `claim.read` only, the Veteran's own claim status.

Each service is a separate OAuth connection with its own registration; one connection does not establish identity equivalence with, or merge records into, the other or the research workflow. The target excludes `va_forms`, `benefits-reference-data`, restricted Benefits Claims, Benefits Intake, Benefits Documents, health APIs, representative access, uploads, representative headers and every `.write` scope. #287 remains closed as not pursued and is not reopened by this amendment.

Current `main` remains sandbox-only for `/va-account`. Production access is not implemented, production remains disabled, and any production request or activation requires a separate explicit owner decision and applicable VA approval. The existing manual accessibility gate (#195), the hosted-use residual gate (#537/#538), the live product-copy blocker recorded in the package, and the sandbox demonstration/synthetic rehearsal remain prerequisites before submission.

VA's [production-access form guidance](https://developer.va.gov/production-access/request-prod-access) encourages Section 508 compliance and requests use cases, app/business details and applicable technical safeguards. Its [demo guidance](https://developer.va.gov/production-access/prepare-for-and-complete-a-demo) describes user/data flow review and API-specific topics. These public descriptions do not establish application compliance or acceptance. This is a limited reading of the published guidance, not a legal opinion, exemption, or assurance of acceptance. Recheck the actual form and applicable requirements before considering submission. An affirmative compliance response must never be inferred from automation or owner approval.

## 2. Track A — internal technical readiness

The 2026-12-24 engineering evidence checkpoint was main `b78118d001392c657d501e39a125301d6f6c500f`, [CI run 51638745908](https://github.com/richardparslow-commits/Secondary_Condition_Finder/actions/runs/51638745908), deployment `dpl_FZkkxPs98dPRDBxoKRszCaG1ntwz`, and [runtime readiness 51639905399](https://github.com/richardparslow-commits/Secondary_Condition_Finder/actions/runs/51639905399). The deployed alias was reachable; automated accessibility scans covered 26 routes in light/dark contexts, with zero detected axe violations and seven incomplete/degraded route findings requiring manual evaluation. These are dated automated observations, not a current claim or manual result. Resolve the exact build again at the next test or rehearsal.

| Item | Internal action | Evidence / stop condition |
| --- | --- | --- |
| A1. Reference-only scope | Verify adapter isolation, local fallback and no Veteran-specific parameters/data sent to the Open Data APIs; check #189 history and #287 scope decision. | Historical sandbox evidence remains distinct from production connectivity. Do not switch production mode on. |
| A2. Product safety and copy | Inspect rendered recommendations, exports, route accessibility, privacy/terms/about and fallback paths. Confirm no diagnosis, eligibility decision, rating estimate, probability of winning, individual nexus, or evidence stronger than the source. | Any unsupported or contradictory material must be held or corrected by a targeted PR before a release-readiness claim. A disclaimer alone is insufficient. |
| A3. Internal accessibility session | Owner or actual internal human tester may use the [manual workbook](section508-manual-review-workbook.md) and [session preparation pack](section508-session-preparation-pack.md) on the exact build, with synthetic data. | Record only observed results: tester identity/role, date, OS/browser/AT versions, keyboard, NVDA on Windows, VoiceOver on Mac, zoom/reflow, contrast and actual forced colors. Unavailable environments remain BLOCKED/NOT TESTED. Owner testing is not independent sign-off; #195 remains open pending its current independent-review requirement. Never fill manual rows from model/axe outputs. |
| A4. Privacy and security | Recheck monitored privacy channel #539 and current security/runtime docs; run existing CI, dependency/SAST, secret scanning, privacy sentinel, hostile-file tests and synthetic browser/OAuth lifecycle test. | No real Veteran data, credentials, or production writes in rehearsals/CI. Sandbox OAuth is not a request for account production access. |
| A5. Prepare, do not submit | Rehearse the [demo script](phase3-demo-script.md); assemble truthful applicant and business-model details; recheck exact build lineage and public URLs. | [Submission checklist](phase3-submission-checklist.md) remains the controlling gate. No submitting the VA form, changing #195, reopening #287, requesting an exemption, enabling production credentials, or claiming VA approval on this plan alone. |

If a strictly narrower public-reference application is ultimately pursued without independent review, evaluate permissible truthful answers and a revised scope proposal first. Do not change the checklist or close its blocking issues merely because outside reviewer outreach has been declined. This plan authorizes internal preparation, not a declaration of submission eligibility.

## 3. Track B — internal evidence triage, not clinical approval

Use pinned primary-source records and deterministic checks first. Use AI assistance to locate contradictions, extract verbatim source passages, organize evidence, and propose conservative wording; do not accept model agreement or plausibility as proof. Review exact claim, direction, population, design, full-text availability, confounders, mediators, contradiction, retractions, provenance, and applicability. If evidence is inaccessible, inconsistent, association-only, indirect, or inadequate, label it as such or withhold it. Never infer individual causation, assign VA likelihood thresholds, establish nexus, diagnose, estimate ratings, or promote unpublished evidence on this basis.

### MedGemma restriction

The [existing local MedGemma benchmark](medgemma-local-pilot.md) recorded 36/100 exact agreement, 47 token-length holds and 17 false-positive direction/causal escalations in the pinned model's synthetic wording test. It explicitly quarantines the model. The broader external-drive research stack may be evaluated locally against synthetic/public-source fixtures, but it is not a validated SCF reviewer or runtime component; do not reuse the prior 100-case answer key as independent proof of improvement. Keep MedGemma quarantined, use only the existing restricted local developer tooling as permitted, and require separate clean benchmark/reassessment before contemplating a change. Cline, Codex, Junie, SonarQube and deterministic checks can provide engineering review, not medical/regulatory attestation. No private patient records or identifiers may be sent to any model/API or committed to SCF.

### Internal-first sequence

1. **Safety triage first:** Use #683's existing 21 priority published contradiction candidates (two enum-versus-prose conflicts, 16 generic individual-nexus probability phrasing cases, three unfactored probability cases). Read the actual source before any corrective PR. Review the two priority conflicts first: chronic-sinusitis to sleep-apnea (PMID 41969980), and sleep-apnea to anxiety-disorder (PMID 30453780). Their identifiers are candidate pointers, not conclusions. Confirm the current rendered output, not merely the authored enum, and withhold disputed material where appropriate. No additional publications.
2. **Synthetic pilot:** Rerun the 13-scenario offline harness as engineering rehearsal, recording expected outputs and guard failures, not reviewer decisions or throughput calibration. Use the existing deterministic checks in [Step 5](phase1-step5-13-scenario-pilot-harness.md). Keep reviewer registry and formal receipt ledger untouched.
3. **Terminology:** Reconcile public MONDO/ICD-10-CM candidate identifiers and surface disputed mappings, including the 20 packets covering 819 identities. No automatic equivalence or SNOMED-based claims; licensed SNOMED ingestion remains separate and pending.
4. **Regulatory:** Continue only public-source reconciliation and contradiction flagging for #755/#757: 761 candidates, 45 pending exclusions, nine graphic references with 0/9 exact-edition bytes verified at the checkpoint, DC 6100 disputed and chart geometry/applicability unresolved. Do not approve exclusions, calculate ratings, or claim complete Part 4 coverage. Review exact authoritative edition, content hashes, effective date and relevant rule context before any proposed correction.
5. **Research cohorts:** Preserve all 68 waves and the three quarantined holds for future study; source checks may continue read-only or in DEV candidate staging under existing policies, but no broader clinical release or write to reviewer tables, approved corpus or production. The 875-pathway research count is coverage of research candidates, not proof of support.

## 4. Explicit decision boundaries

The [Step 9 reconciliation ledger](../data/reconciliation/step9-phase1-summary/release-scope-and-gates-ledger.json), [qualified-human intake runbook](qualified-human-review-intake-dev.md), and existing fail-closed runtime contracts remain unchanged.

- Phase 1 clinical, terminology and regulatory approvals remain NOT_GRANTED; automated medical approvals remain 0; runtime eligibility and release readiness remain false for the withheld research edition.
- Formal pilot calibration, licensed terminology adjudication, Part 4 acceptance and clinical wave reviews remain blocked. #683, #688, #755 and #757 are not closed, waived, or converted to automated approvals.
- #195 remains open. Internal testing may contribute human observations when actually performed; it does not satisfy the existing independent attestation requirement.
- #189's recorded historical sandbox success remains closed; #287 remains closed as not pursued. Current public-reference fallback is not live VA production data.
- Existing approved public content is not re-certified by this plan. No scope expansion, newly promoted pathway, release manifest, data migration, production configuration, or external communication results from it.
- Separate **owner engineering acceptance** (scope, quality and risk-tracking) from actual qualified clinical/regulatory approval, and separate both from VA production authorization.

## Recommended execution order

1. Perform the source-to-render safety triage of the 21 priority candidate conflicts and prepare targeted corrections/holds if warranted.
2. Run the synthetic offline pilot and repeat current technical safety tests with Node 22 and locked dependencies. Record checks/results against the exact SHA.
3. Complete available owner-led manual accessibility observations and mark any missing environment or independent evidence appropriately; keep unresolved rows visible.
4. Rehearse a public-reference-only demonstration and return a factual readiness/missing-evidence report. Do not submit or activate.
5. Continue research/terminology/regulatory triage internally as capacity permits; retain all formal review holds unless the owner later changes scope through a reviewed, evidence-backed proposal.

No outside reviewer outreach, paid review service, new AI subscription, or disclosure of medical records is part of this plan.
