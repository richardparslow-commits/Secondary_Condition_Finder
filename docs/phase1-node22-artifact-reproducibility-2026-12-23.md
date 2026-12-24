# Phase 1 artifact reproducibility — Node 22 verification

**Result: PASS (artifact reproducibility only).** Executed December 23, 2026 Central time / December 24 UTC, in response to the preliminary Lighthouse diagnostic audit's Node-version reproducibility finding (H-02 in that diagnostic; not the independent historical readiness report's H-02).

## Scope and provenance

- Historical source commit: `08bb2dcce2ed48d3d7448fa533d0608079123b58`.
- Audited current source commit: `ff64a91eac174eb98375f7ce6615d2151be01577`.
- Historical expected hashes and byte counts: [Phase 1 Step 1 baseline manifest](phase1-step1-baseline-manifest.json), `generatedDatasets.artifacts`; recorded original Node v24.16.0 / npm 11.13.0.
- Independent local regeneration: macOS, Node **v22.23.2**, npm **10.9.8**. Each source commit was extracted separately using `git archive` into a new isolated temporary directory; no uncommitted or ignored source files, local environment files, or pre-generated artifacts were copied. Each snapshot received its own offline lockfile install (790 packages). The original working tree remained clean at the audited current commit.
- No network requests were needed for dependency installation or artifact generation; no production, credentialed VA, database, or clinical-review actions were performed. Only the two artifact generators were run, not the full CI/test suite.

## Procedure

With Node 22.23.2 and npm 10.9.8 on PATH, execute the following from each independently extracted snapshot. The npm cache must already contain the locked dependencies; use isolated npm user/global configuration and disable the update notifier. Do not run lifecycle scripts during dependency installation.

```sh
set -eu
report_dir=$(mktemp -d)
touch "$report_dir/user.npmrc" "$report_dir/global.npmrc"
npm ci --offline --ignore-scripts --no-audit --no-fund \
  --userconfig="$report_dir/user.npmrc" \
  --globalconfig="$report_dir/global.npmrc" --update-notifier=false
# Capture hashes and byte counts before the next run overwrites artifacts.
for run in 1 2; do
  npm run build:client-corpus
  npm run build:embedded-data
  for artifact in public/kb/client-corpus.json \
    .data-bundle/embedded-data.generated.json \
    .data-bundle/embedded-data.generated.ts; do
    shasum -a 256 "$artifact"
    printf 'bytes: %s\n' "$(wc -c < "$artifact" | tr -d '[:space:]')"
  done > "$report_dir/run-$run.txt"
done
# diff exits nonzero if any hash or byte count changed.
diff -u "$report_dir/run-1.txt" "$report_dir/run-2.txt"
cat "$report_dir/run-1.txt" "$report_dir/run-2.txt"
printf 'Preserved evidence: %s\n' "$report_dir"
```

Acceptance criteria: all three historical SHA-256 digests and byte counts agree with the recorded Node 24 manifest; both historical Node 22 runs agree; both current Node 22 runs agree independently. Do not compare different source revisions as if they were the same input.

## Historical revision — expected and observed SHA-256

| Generated artifact | Historical manifest and both Node 22 runs (exact SHA-256) | Bytes | Result |
| --- | --- | ---: | --- |
| `public/kb/client-corpus.json` | `9c8a87df0bf209a157407a2287d047f0e34e3e811508928e96c0c9f04d4ce372` | 2424866 | MATCH |
| `.data-bundle/embedded-data.generated.json` | `c7d2045322131a1e1b57644afffe05cb2efa8d98575dee62c90c6d5271d8f708` | 9092356 | MATCH |
| `.data-bundle/embedded-data.generated.ts` | `103468598ca35919f6e9bea3766aaefb3ea626d4e7e88bb242f4ced83a72e5db` | 2169159 | MATCH |

All three historical artifacts reproduced the recorded Node 24 bytes exactly, independently on Node 22. The two Node 22 runs also produced identical SHA-256 lists. An independent re-run on December 24, 2026 reproduced all three historical hashes and byte counts and all three audited-current hashes again.

## Audited current revision — separate repeatability evidence

| Generated artifact | SHA-256 observed identically in both Node 22 runs | Result |
| --- | --- | --- |
| `public/kb/client-corpus.json` | `b42c770df2a2c9ba264b687d736c67edb785424b3023123d189c4a690cf0fd9f` | MATCH |
| `.data-bundle/embedded-data.generated.json` | `1bd397082b13be72f6964ea3c8500c3e866ce9a098f5d1b07964954cd536c782` | MATCH |
| `.data-bundle/embedded-data.generated.ts` | `5284ec868d959f838e59e7f228578fbb52f9d9880a10e0d9cc9f5d6314fae4f2` | MATCH |

The current digests are not historical manifest replacements. Between the two source commits the knowledge base changed in three tracked files: `data/knowledge-base/abdominal-hernia.json`, `data/knowledge-base/rheumatoid-arthritis.json`, and `data/knowledge-base/stomach-cancer.json`. Parsed generated JSON comparison found differences confined to `publishedMappings` in the client corpus and the `knowledgeBase` domain of embedded data. Generator source files were unchanged between these commits. The TypeScript artifact is the compressed representation of the embedded data; its digest changed accordingly.

Both revisions and both repeat runs reported 819 conditions, 250 published mappings, 5 graph nodes and 5 anchored graph edges. Embedded data reported 33 catalog, 819 knowledgeBase, 5 graph, 2 presumptives, and 4 regulatoryActions.

## Disposition and boundaries

- **Preliminary diagnostic Node-runtime reproducibility concern:** resolved for the historical three artifacts; current Node 22 repeatability verified for the audited commit. Current cross-runtime Node 24 equivalence was not separately tested.
- Preserve the historical Step 1 manifest, including its original runtime, baseline and hashes. The distinct current hashes above are additional evidence, not a replacement release manifest.
- This verifies deterministic generation for the tested runtime and input snapshots only. It is not proof of clinical correctness, 38 CFR Part 4 completeness, citation verification, Section 508 compliance, hosted deployment readiness, VA approval, or formal Phase 2 acceptance. Existing human-execution gates and fail-closed governance remain unchanged.
