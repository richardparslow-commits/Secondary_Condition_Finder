# Four priority evidence-conflict runtime restrictions — 2026-12-24

## Scope

Internal source-to-render screening against main `b78118d001392c657d501e39a125301d6f6c500f` identified four priority public-facing contradictions. The remediation restricts these exact ordered pairs to **association-only research** with no individual causation, aggravation, treatment effect, or nexus probability assertion. It preserves the authored corpus and all citation provenance for internal research. It is not a new medical finding, independent reviewer sign-off, or an authorization to publish other candidate pathways.

| Source → target | Public source | Reason for conservative runtime restriction |
| --- | --- | --- |
| chronic-sinusitis → sleep-apnea | [PMID 41969980](https://pubmed.ncbi.nlm.nih.gov/41969980/) | Observational association and a directional population-level genetic signal concern obstructive apnea; the paper is not a treatment-effect study or an individual nexus determination. |
| sleep-apnea → anxiety-disorder | [PMID 30453780](https://pubmed.ncbi.nlm.nih.gov/30453780/) | Review reports anxiety symptoms and a potentially bidirectional relationship; does not establish that apnea causes diagnosed generalized anxiety disorder. |
| sleep-apnea → depressive-disorder | [PMID 38888794](https://pubmed.ncbi.nlm.nih.gov/38888794/) | Cross-sectional, heterogeneous dose-response research cannot establish individual aggravation. |
| cauda-equina-syndrome → erectile-dysfunction | [PMID 40380123](https://pubmed.ncbi.nlm.nih.gov/40380123/) | Postoperative cohorts do not isolate the procedure as the cause; restrict the research lead to compatible etiology and chronology. |

## Safety and data boundaries

- The shared runtime restriction applies in the recommendation engine, client corpus generator and parser (including stale version 2 artifacts), graph traversal, intermediate-chain guard, per-primary cards and research exports. An alternate chain cannot reinstate a restricted origin-to-terminal causal claim.
- The runtime projection preserves the source reference objects, rank, evidence gaps, catalog identity and other unaffected suggestions. It replaces the scoped nexus classification, mechanism, consensus, probability and causal prose with bounded research-only wording. It must not carry forward optional treatment labels or claimed causal chains. If the audited single citation changes, fail closed pending fresh screening.
- The original authored mappings, historical manifests, Tiger DEV research ledger, qualified-review gates, and approval/runtime-eligibility fields remain unchanged. "Association only" is a conservative presentation restriction, not newly granted evidence support. MedGemma remains quarantined and is not an adjudicator.
- Stronger unrelated primary findings cannot escalate the restricted primary's treatment/causation wording. The action plan, comparison and claim summary identify restricted associations individually; the action plan for an exclusively restricted relationship does not instruct the user to file.
- This scope is four specific conflicts only. The other 17 generic individual-probability flags in the priority queue are still outstanding; no comprehensive clinical or regulatory sign-off is claimed.

## Verification

Run the Node 22 locked-dependency build (`npm run build:client-corpus`, `npm run build:embedded-data`), `npm run typecheck`, and the focused test `tests/runtime-evidence-conflicts.test.tsx`. It checks actual recommended results and rendered cards/export output for all four, the exact changed-pair set, original citation/provenance preservation, stale corpus safety, source drift, mixed primaries and direct/alternate graph/intermediate-chain bypasses. Run the 13-scenario deterministic pilot as engineering corroboration. No production settings or approval states are changed.
