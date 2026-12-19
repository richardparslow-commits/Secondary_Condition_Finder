# MedGemma local wording pilot

Use this developer tool to flag wording for a human reviewer. It reads one synthetic
case or one directed rationale from the existing source-to-claim packet builder.
It does not read the underlying article, determine medical causation, evaluate a
veteran, interpret VA regulations, or change the catalog, ledger, database or UI.

## Start offline

Run from the repository root with Python 3. No new packages are required.

```sh
python3 -m unittest discover -s tests -p 'test_medgemma_pilot.py'
python3 scripts/automation/medgemma_pilot.py --case 9
```

The default is a dry run. Add the explicit flag below to send one case to the
locally installed Ollama service. The script makes no automatic download.

```sh
python3 scripts/automation/medgemma_pilot.py --case 9 --run-local
```

The pilot pins medgemma2:e4b by digest. A different build needs a fresh assessment.
Thinking is enabled, temperature is 0, seed is 42, context is 4096 and generation
is capped at 1024 tokens. Use one case per invocation. The client uses IPv4 loopback
on port 11434 without redirects or proxy settings. Use only a trusted local service.
Keep private records, veteran inputs, credentials and patient identifiers out of
fixtures and catalog fields. The application and hosted CI do not run inference.

## 100-case synthetic benchmark and quarantine verdict

The completed 100-case blind synthetic VA wording-triage benchmark ran against
the pinned model, and its result is the empirical basis for keeping that model
quarantined. The run used medgemma2:e4b (digest prefix `aef84387…`) served by
a local Ollama instance on IPv4 loopback `127.0.0.1:11434`, with
`temperature: 0`, `think: true` and `num_predict: 1024`.

Baseline agreement was `36/100` exact:

- `36` exact agreement.
- `47` token-length holds caused by `num_predict: 1024` clipping the reasoning
  and output before the label line completed.
- `17` false-positive direction and causality escalations, in which
  `TREATMENT` and `AGGRAVATION` cases were misclassified as `CAUSE`.

Configuration A/B/C diagnostics varied the decoding and prompting settings
against the same cases. No configuration resolved the VA wording-triage safety
failures: across the configurations the model reliably over-escalates treatment
and aggravation pathways into causal claims.

Quarantine decision and governance status: the model stays strictly
quarantined as local research-only tooling.

- `clinicalApproval: "NOT_GRANTED"`
- `terminologyApproval: "NOT_GRANTED"`
- `runtimeEligible: false`
- `automatedMedicalApprovals: 0`

This run granted zero automated clinical, terminology or regulatory approvals.
Raw benchmark artifacts are archived locally outside Git
(`~/scf-local-benchmarks/`) and are excluded from CI and production runtime
paths. Reconsidering this model requires a fresh assessment under the review
protocol below.

## Directed pathway preflight

Use the same staged ledger as the existing claim-review packet workflow. Regenerate
it from the current checkout with the existing pinned ontology workflow if stale.
The local file is /tmp/scf-clinical-review-batch1/clinical-review-ledger.json.

```sh
python3 scripts/automation/medgemma_pilot.py --pathway spermatocele hypogonadism
```

The order is source then target. Adding --run-local submits only the two condition
names and the authored rationale. The existing classification, reviewer metadata,
references and answer key are withheld. A disagreement is a prompt to read the
source. Agreement cannot validate a pathway. An exact quote establishes only
that those words occur in the rationale.

## Review protocol

1. Start with the blind synthetic cases numbered 1 through 100. The separate
   draft key contains 20 templates with five naming variants each. Obtain
   independent review of the key before interpreting any score.
2. Compare labels only after inference. Record failed requests, unsupported
   conclusions, reversed direction, uncertainty and exact quote failures.
   Count holds in the denominator and report agreement by template. The 100
   variants do not represent 100 independent clinical cases.
3. Inspect the model, input and request fingerprints. Keep outputs outside Git.
   The tool prints one JSON record and never writes an approval. A nonzero exit
   or HOLD_MANUAL_REVIEW requires manual assessment. Never reuse partial output.
4. Reviewers must check the cited paper and the specific claim through the existing
   clinical process. No model output counts toward release coverage. Use the
   pathway option for isolated wording experiments only until the benchmark
   and independent review are complete. There is no automated bulk run.
