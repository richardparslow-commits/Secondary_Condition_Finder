# eCFR Title 38 Parts 3 and 4 — Tiger Cloud DEV

This pipeline stores public eCFR section metadata, change flags, and canonical XML hashes for 38 CFR Parts 3 and 4. It does not store full regulation text, interpret the law, determine claim eligibility, or change any knowledge-base record. Human reviewers decide whether a flagged change matters to a cited source.

## Collection and review

The collector reads JSON files under `data/knowledge-base/` and `data/regulatory-actions/`, then cross-references Title 38 Part 3 and 4 citations. It calls the official eCFR Versioner and Admin APIs for title currency, part version histories, compressed part XML, and corrections. Requests use a descriptive User-Agent and retry `429`, server failures, and timeouts up to four times with exponential backoff and `Retry-After` support.

It collapses historical version rows to the latest record per section, normalizes XML whitespace before hashing each section, and extracts Part 4 diagnostic-code labels. `needsReview` flags referenced sections that were amended in the lookback window, removed, or affected by an editorial correction; it also flags sections whose current XML could not be hashed. A JSON manifest includes the source currency date, inventory digest, section metadata, and per-record hashes. Full XML content is not included.

On scheduled or manually dispatched `main` runs, the workflow uploads the manifest as a 30-day artifact and maintains one GitHub issue for human review. The issue contains only public section identifiers, counts, and the workflow link—no section text or personal information. A successful run with no review flags closes the issue. Review the existing procedure in [Regulatory Intelligence v3](regulatory-intelligence-v3.md).

## DEV database boundaries

All connections are pinned to service `lntiisvfhb` (`secondary-condition-finder-test`) in project `a7rfekzmk7`, database `tsdb`, direct endpoint `lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com:30169`. This pipeline uses schema `scf_ecfr_title38_dev`; it has no Production connection path and does not reference project `yc5kzxwazj`.

One-time provisioning uses the verified Tiger CLI connection as `tsdbadmin`:

```sh
node scripts/tiger-ecfr-title38-dev.mjs setup --dev-write
```

The setup creates a 30-day-chunk hypertable, weekly continuous aggregate, latest-section and recent-change views, 60-day compression and 730-day retention policies. The writer role `scf_evidence_ci_writer` receives schema usage, SELECT/INSERT on raw probes, read access to summary/views, and execute access to a narrowly scoped summary-refresh procedure. It receives no UPDATE or DELETE privileges. Setup takes the distinct transaction advisory lock `(202612, 38)`.

## Local operations

```sh
node scripts/lib/ecfr-title38-collect.mjs --out /tmp/ecfr-title38-manifest.json
ECFR_TITLE38_MANIFEST=/tmp/ecfr-title38-manifest.json node scripts/tiger-ecfr-title38-dev.mjs apply --dev-write
ECFR_TITLE38_MANIFEST=/tmp/ecfr-title38-manifest.json node scripts/tiger-ecfr-title38-dev.mjs verify
npm run ecfr-title38:test:dev
```

`apply` validates the inventory and every record hash, inserts with `ON CONFLICT DO NOTHING` inside one transaction, commits, and only then refreshes the recent continuous-aggregate window. If Tiger returns SQLSTATE `25001` for that post-commit refresh, the loader reports the warning and continues; `materialized_only=false` keeps the real-time summary readable. `verify` is read-only and checks exact row parity, using fully qualified source columns and `COLLATE "C"` ordering so aliases cannot change deterministic order.

The protected GitHub environment must provide `TIGER_AUTOMATION_NEW_DEV_URL` for the existing least-privilege writer. Pull requests run contract tests only and never receive the database secret. Do not run the collector/apply cycle as part of production application requests.
