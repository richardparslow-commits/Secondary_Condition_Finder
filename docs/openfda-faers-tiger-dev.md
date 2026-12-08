# openFDA FAERS DEV aggregate monitor

This is a research-only count monitor in `scf_openfda_faers_dev` on Tiger Cloud DEV service `lntiisvfhb` / project `a7rfekzmk7`. It is isolated from runtime reads and knowledge-base authoring.

## Data boundary

Every request to `https://api.fda.gov/drug/event.json` includes `count=serious` and `limit=2`. The collector reads only the `serious` count buckets (`1` and `2`) and `meta.last_updated`. It never requests a report record, case identifier, patient field, or narrative, and it never stores or uploads an individual FAERS record. The workflow artifact and review issue contain only cohort terms and aggregate counts.

FAERS reports are spontaneous reports and do not establish incidence, comparative risk, or causation. PRR, ROR, confidence limits, and chi-square are screening statistics only; they are not clinical evidence and must not be used to change a KB mapping without qualified human review.

## Cohort release gate

`scripts/lib/openfda-faers-cohort.json` contains candidate rows mapped only to existing KB condition slugs. All 23 unique drug generic names and MedDRA Preferred Terms passed live aggregate verification against openFDA (`termVerification: "VERIFIED"` on `2026-12-07`).

The current openFDA service may require an API key for the aggregate search endpoints. Set `OPENFDA_API_KEY` locally for the read-only cohort check or as a GitHub Actions environment secret named `OPENFDA_API_KEY`. The key is sent only in an Authorization header and is never included in a URL, log, manifest, or database row.

Run the live term check before releasing the cohort:

```sh
npm run openfda-faers:cohort:verify:dev
```

This performs one aggregate-count query per unique generic name and MedDRA PT. If every term has a positive aggregate count, set `termVerification` to `VERIFIED` and add the returned UTC `checkedAt` as `termVerificationDate`; if any term is unresolved, correct or remove that cohort row and repeat the check. A pending cohort is rejected before the collector makes any requests or creates a manifest.

The preflight prints counts by term, not report details. Keep API errors sanitized and never paste the key into a command argument or URL.

## Collection and DEV operations

```sh
npm run openfda-faers:test:dev
npm run openfda-faers:collect:dev
npm run openfda-faers:setup:dev
npm run openfda-faers:apply:dev
npm run openfda-faers:verify:dev
```

`setup` requires Tiger CLI access to the designated DEV service and uses `tsdbadmin`. `apply` and `verify` require the `TIGER_AUTOMATION_NEW_DEV_URL` writer connection for host `lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com`, port `30169`, database `tsdb`, and role `scf_evidence_ci_writer`. The writer receives `SELECT` and `INSERT` on the probe table and cannot update or delete rows.

Apply inserts the run in one transaction and calls the bounded continuous-aggregate refresh procedure only after commit. SQLSTATE `25001` is reported as a safe fallback because the aggregate is configured for real-time reads. Verification compares the stored projection with the hashed manifest.

## Metrics and review rules

The collector queries the global, primary-suspect drug, MedDRA PT, pair, and pair-receivedate aggregates. It computes a 2×2 PRR/ROR screen using report counts, a 95% ROR confidence interval, and Yates-corrected chi-square. Zero cells yield null metrics; inconsistent margins are flagged. Signals use the configured Evans screen (`a >= 3`, PRR `>= 2`, chi-square `>= 4`, and lower ROR confidence bound `> 1`). Metrics are rounded to four decimal places before hashing.

Human review is raised for unresolved exact terms, a previously expected signal no longer meeting the screen when there are matching KB citation co-mentions, or a qualifying 90-day aggregate surge. `kbReferenceCount` counts textual co-mentions of the exact drug and PT in KB citation objects. It is a routing hint, not evidence that the KB asserts a drug-event relationship.

## Schedule and issue handoff

Pull requests run offline contract tests only. Main-branch scheduled Thursday runs and manual dispatch collect, apply, and verify in the `tiger-dev-research` environment. The `track-faers` job alone has `issues: write`; its issue includes aggregate counts and a run link only. It does not edit KB files.

The raw hypertable uses 30-day chunks, compression after 60 days, and 730-day retention. The weekly continuous aggregate refreshes daily over the last 30 days, so source retention exceeds its refresh window.
