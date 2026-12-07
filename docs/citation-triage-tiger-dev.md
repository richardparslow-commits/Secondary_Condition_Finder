# Citation Triage — Tiger Cloud DEV

This pipeline records **bibliographic metadata and availability signals only**. It does not store abstracts or full text, verify that a paper supports a clinical claim, edit any knowledge-base citation, or grant a clinical or publication approval.

## Scope and source handling

The collector scans sorted `data/knowledge-base/*.json` files, deduplicates normalized HTTP(S) citation URLs, and extracts PMID and DOI identifiers. It queries PubMed ESummary in batches of at most 200 PMIDs and Europe PMC in bounded PMID and DOI batches; DOI-resolved PMIDs are added to the PubMed cohort. PubMed requests are spaced at no more than 3 requests/second without an NCBI key; setting `NCBI_API_KEY` permits up to 10 requests/second.

Retraction status is true when PubMed publication types include `Retracted Publication` or `Retraction Notice`. The old `Retraction of Publication` label is not used as the sole criterion. Missing records, absent cross-source records, and disagreements are queued for review. No abstracts are persisted.

The JSON manifest is key-ordered by stable source inventory and sorted PMID/URL values. It contains only public citation metadata, source identifiers, a run timestamp/ID, and metadata hashes. It can be regenerated with:

```sh
node scripts/lib/citation-triage-collect.mjs --out /tmp/scf-citation-triage.json
```

## DEV database

All writes target the existing DEV service `secondary-condition-finder-test` (`lntiisvfhb`) in project `a7rfekzmk7`, database `tsdb`, direct endpoint. The script rejects any other host, port, database, service, or writer role. It has no Production connection path and does not reference project `yc5kzxwazj`.

One-time schema creation (requires the already authorized Tiger CLI and the existing verified DEV administrator access):

```sh
node scripts/tiger-citation-triage-dev.mjs setup --dev-write
```

The setup creates schema `scf_citation_triage_dev`, a 30-day-chunk hypertable, a weekly continuous aggregate, a latest-state view, a partial flagged-row index, 60-day compression, and 730-day raw retention. It grants the existing `scf_evidence_ci_writer` only schema usage and SELECT/INSERT access to the raw table plus read access to the summary and latest-state view. The raw table is append-only by pipeline behavior; conflicts are ignored, never updated.

A narrowly scoped SECURITY DEFINER procedure refreshes only complete weekly buckets within the most recent 30 days; the CI writer can execute that fixed operation but cannot pass arbitrary SQL or a wider time range. The weekly workflow collects, inserts a manifest in one transaction, refreshes that bounded continuous-aggregate range, verifies exact manifest-to-row parity in a read-only transaction, and prints the triage summary. GitHub Actions uses the existing `tiger-dev-research` environment secret `TIGER_AUTOMATION_NEW_DEV_URL` for the restricted writer. The workflow starts after it is merged to `main`; a branch or draft PR does not write to Tiger.

For a manual local apply/verification after schema setup:

```sh
SCF_CITATION_TRIAGE_MANIFEST=/tmp/scf-citation-triage.json \
TIGER_AUTOMATION_DEV_URL="$TIGER_AUTOMATION_NEW_DEV_URL" \
  node scripts/tiger-citation-triage-dev.mjs apply --dev-write

SCF_CITATION_TRIAGE_MANIFEST=/tmp/scf-citation-triage.json \
TIGER_AUTOMATION_DEV_URL="$TIGER_AUTOMATION_NEW_DEV_URL" \
  node scripts/tiger-citation-triage-dev.mjs verify
```

The output reports retracted records, missing PMIDs, source disagreements or absent cross-checks, and open-access full-text links for human reviewers. Metadata presence and access links are not clinical verification. eCFR Title 38 and openFDA FAERS remain later pipelines; this change does not create either one.
