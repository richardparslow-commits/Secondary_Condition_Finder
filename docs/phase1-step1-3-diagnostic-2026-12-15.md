# Phase 1 Steps 1-3 baseline diagnostic - 2026-12-15

Read-only inspection executed against `SCF-Lighthouse-Master-Plan.md` Phase 1, Steps 1, 2 and 3.

| Item | Value |
|---|---|
| Inspection date | 2026-12-15 (repository local 2026-12-14) |
| Repository | `Secondary_Condition_Finder` |
| `main` HEAD | `08bb2dcce2ed48d3d7448fa533d0608079123b58` |
| Mode | Read-only. No knowledge-base file, workflow, manifest or Tiger DEV table was modified. |
| Database access | `SELECT` only, through `scripts/lib/tiger-lab-client.mjs`, which pins service ID, service name, DEV tag, READY status, host, port and TLS before connecting. No `--dev-write` was invoked. |
| Privacy | No secret, token, connection string or PII/PHI is reproduced here. The Tiger password stayed inside the lab client's process environment, as `scripts/lib/tiger-lab-client.mjs:23` intends. |

This document is a dated historical record in the same class as `docs/coverage-gap-report-2026-10-06.md` and `docs/clinical-baseline-reconciliation-2026-10-10/`. Its counts are point-in-time observations against the revisions named in each table, not living current state, so it is deliberately not registered in the `DOC_POLICIES` table of `tests/doc-lint.test.ts`.

## 0. Headline findings

| ID | Finding | Severity |
|---|---|---|
| F1 | `main` HEAD matches the pinned ledger SHA `08bb2dcc...`, but the working tree is dirty (68 modified, 2 untracked). Six knowledge-base files were flipped `draft: true` to `false`, so the working revision reads 256 published rather than the pinned 250. | HIGH |
| F2 | Run 49454589137 fails on one stale hardcoded constant: `227` at `scripts/automation/expanded_evidence_campaign.py:78`. The actual value at HEAD is `337`, a drift of +110. Reproduced deterministically. | HIGH |
| F3 | The campaign has failed for 13 consecutive scheduled runs since `c58ff607` (2026-12-12T03:22Z). Every knowledge-base promotion pull request (#738, #739, #741, #742, #743, #745) widened the drift. Main CI is green at HEAD, so the breakage is isolated to this one workflow. | HIGH |
| F4 | Tiger fixture source to validation DEV parity passes at record level: zero mismatches by primary key across 819 conditions, 2,165 terms and 875 edges. | PASS |
| F5 | Git to Tiger parity fails. Tiger holds only snapshot edition `b24de5cf...` (2026-11-08, 140 published). HEAD computes `b28559f0...` (250 published) and the working tree `37db42d8...` (256). 110 condition rows differ at HEAD, 116 at the working tree, and every difference is the `published` boolean alone. Terms and edges match byte for byte. | HIGH |
| F6 | Expanded-campaign research coverage is already complete: 875 of 875 distinct pathways are present in `scf_autonomous_evidence_dev.pathway_reviews` across 225 runs. The stale guard is blocking finished work, which supports re-baselining rather than freezing. | MEDIUM |
| F7 | Two further copies of the same stale assumption will fire after line 78 is fixed: `scripts/automation/expanded-evidence-coverage.mjs:51` (`publishedRemainingScope:227`) and `:32` (`assert.equal(row.publication_state, original.publicationState)`, which fails on exactly the 110 drifted pathways). | HIGH |
| F8 | No terminology or crosswalk field exists anywhere in the catalog or knowledge-base records, and every Zod schema is `.strict()`. MONDO linkage lives only in the database and committed CSV fixtures. Step 4 must add fields, not duplicate them, and must budget for the schema-change re-baseline. | INFO |
| F9 | Two different populations both number 324. Ontology `NO_EXACT_ONTOLOGY_MATCH` is 324 and ledger `draftWithSuggestions` is 324 at HEAD, but they overlap in only 127 IDs. The supplied review quote "Published remainder scope drift" is confirmed verbatim and correctly attributed. | MEDIUM |

## Step 1 - Baseline inventory

### 1.1 `main` HEAD against the pinned ledger SHA

| Item | Value | Result |
|---|---|---|
| Pinned ledger SHA (plan) | `08bb2dcce2ed48d3d7448fa533d0608079123b58` | - |
| `git rev-parse HEAD` | `08bb2dcce2ed48d3d7448fa533d0608079123b58` | MATCH |
| Commit subject | `feat(kb): promote Batch 6 verified mappings (231 -> 250 published) (#745)`, 2026-12-14 | - |
| Working tree | 68 modified plus 2 untracked, 70 dirty paths | NOT a clean baseline |

Dirty paths by area: `tests/` 55, `data/` 8, `docs/` 4, `scripts/` 3. Total tracked diff: `68 files changed, 1254 insertions(+), 1554 deletions(-)`.

Non-test dirty files:

```
data/evidence/master-relationships.json        (+23 / -23)
data/evidence/master-sources.json              (+257 / -105)
data/knowledge-base/bulimia-nervosa.json
data/knowledge-base/cerebrovascular-accident-stroke-residuals.json
data/knowledge-base/hearing-loss.json
data/knowledge-base/keratitis.json
data/knowledge-base/phantom-limb-pain.json
data/knowledge-base/squamous-cell-carcinoma.json
docs/citation-verification-dashboard.html
docs/mapping-coverage-ledger.json
scripts/audit-citation-verification.js
scripts/audit-master-registry.js
scripts/report-clinical-review-dev.mjs
untracked: docs/citation-verification-batch-14-approved-ledger.json
untracked: docs/citation-verification-batch-14.md
```

The untracked Batch 14 citation-verification ledger is an in-flight promotion. Each of the six knowledge-base files changed exactly one field, `draft: true` to `false`, with edge counts unchanged (2 + 1 + 2 + 1 + 2 + 2 = 10 edges). That is why the edge total stayed at 875 while published conditions moved from 250 to 256.

Consequence: the plan's 250 / 324 / 245 is true of committed HEAD. The working revision reads 256 / 318 / 245. Step 3 verification must state which revision it pins.

### 1.2 Vercel build metadata

| Item | Value |
|---|---|
| `.vercel/project.json` | `projectName: secondary-condition-finder`, `projectId: prj_yI6rWSRSC6s54Z7mVH9OaaeAO1X2`, `orgId: team_i4rGGqGqW61Drc7w0HBx2Kbu` |
| Commit status `Vercel` on `08bb2dcc...` | `state: success`, description `Deployment has completed`, `updated_at: 2026-12-14T20:34:05Z` |
| Deployed build, deployment ID | `2EABRCvSLs36Pr8PBsepupRMf1RQ` |
| Deployment target URL | `https://vercel.com/secondary-condition-finder/secondary-condition-finder/2EABRCvSLs36Pr8PBsepupRMf1RQ` |
| Vercel CLI | Not installed locally (`vercel not found`). Metadata was read from the GitHub commit-status API. |
| Build-identity resolver | `scripts/resolve-review-build-identity.mjs:91` `deploymentIdFromTargetUrl()`; `:158` emits the "Vercel production deployment ID" row |

`git rev-parse HEAD`, the SHA the Vercel deployment was built from, and the SHA the failed CI run used are all the same revision. The code baseline and the deployed build agree. The data baseline does not; see section 1.5.

Workflow conclusions recorded against `08bb2dcc`:

| Workflow | Conclusion |
|---|---|
| CI | success (run 49386240539) |
| Doc Lint | success |
| Secret scan | success |
| Regulatory Intelligence | success |
| Runtime Drift Probe | success |
| Production Runtime Readiness | success |
| Tiger DEV Autonomous Directional Evidence Review | success |
| Tiger DEV Expanded Pathway Evidence Review | failure |

### 1.3 Catalog version and graph version

There is no explicit catalog version field. All 33 files in `data/conditions/` carry exactly two top-level keys, `bodySystem` and `conditions`. `catalogConditionSchema` at `src/lib/catalog/schema.ts:24-33` is `.strict()` and defines only:

```
id (^[a-z0-9-]+$) | name | aliases[] | bodySystem | ratingSchedule[]{citation,note,verified} | reviewNotes[]
```

819 records, all six fields present on all 819. Catalog identity is therefore content-addressed rather than version-numbered, through `digest_paths()` in `scripts/lib/build-clinical-review-ledger.py:58-60` and the Tiger `snapshot` hash described in section 1.6.

Graph (CRG) version:

| Item | Value |
|---|---|
| Graph node files | `data/knowledge-base/graph/`, 5 files: `alcohol-use-disorder.json`, `bruxism-awake-sleep.json`, `liver-cancer.json`, `stress-fractures.json`, `stress-urinary-incontinence.json` |
| Node schema | `KbNodeMappingSchema`, `src/lib/kb/schema.ts:669-698`, `.strict()`: `nodeId`, `outgoingEdges[]` |
| Edge schema | `KbEdgeSchema`, `src/lib/kb/schema.ts:618-660`, `.strict()`: `sourceConditionId`, `targetConditionId`, `rank`, `nexusClaim`, `causalMechanism`, `evidentiaryProfile`, `rationale`, `evidenceGaps` |
| Client-corpus schema version | `VERSION = 2`, `scripts/build-client-corpus.mjs:53`. Emits `{version: 2, conditions: 819, publishedMappings: 256, graph: 5, graphAnchors: 5}` |
| Embedded-bundle schema version | `VERSION = 1`, `scripts/build-embedded-data.mjs:57` |
| Last graph commit | `0a67f154 Checkpoint the full catalog-v2 movement-identities landing` |
| Hop cap | `MAX_PATHWAY_HOPS` in `src/lib/kb/pathway-depth.ts` |

Caution for Step 3 and Step 4 tooling: `data/knowledge-base/graph/` is a subdirectory of the knowledge-base corpus root and is deliberately excluded by the loaders. Both `scripts/lib/kb-coverage.js:18` and `scripts/test-tiger-catalog.mjs:17-22` use non-recursive `readdirSync`. Any tool that globs recursively, including `git ls-tree -r` and recursive glob patterns, silently picks up 5 extra non-knowledge-base records and reports 824 files instead of 819. This inspection hit that trap and corrected for it.

### 1.4 Generated application datasets and SHA-256 digests

| Path | Bytes | SHA-256 | Tracked | Generated |
|---|---|---|---|---|
| `public/kb/client-corpus.json` | 2,540,901 | `9c2839f9d0fe12db25522aa94f1ca1d055df2edde75159441e608e12736481f7` | No, gitignored at `.gitignore:79` (`/public/kb/`) | Dec 14 20:51 |
| `.data-bundle/embedded-data.generated.json` | 9,082,051 | `7297b5e06874a0229ffd289ee1502757512f7f6054685f6fcae45b25d53dc93b` | No, gitignored at `.gitignore:176` (`/.data-bundle/`) | Dec 14 20:51 |
| `.data-bundle/embedded-data.generated.ts` | 2,165,975 | `17371afdb94339d4b8973ff7a18e735c250114c34676ef1917e69b7155653d20` | No, gitignored | Dec 14 20:51 |

Embedded-bundle domains at `version: 1`: `catalog` 33, `knowledgeBase` 819, `graph` 5, `presumptives` 2, `regulatoryActions` 4.

Both generated artifacts were built from the dirty working tree, not from `08bb2dcc`. `client-corpus.json` reports `publishedMappings: 256` where HEAD is 250. Both are regenerated by `postinstall`, `predev` and `prebuild`, so a deploy built from a clean checkout of `08bb2dcc` would emit `publishedMappings: 250` and different digests. These three digests are therefore not valid baseline pins for `08bb2dcc`; they pin the uncommitted state. Step 1 requires regenerating them from a clean checkout before they can be pinned.

### 1.5 Database migration versions

There is no migration framework. No `migrations/` directory exists and no `schema_migrations` or `schema_version` table exists in any schema. Only two `.sql` files exist repository-wide: `scripts/automation/reviewer-intake-setup-dev.sql` and `scripts/automation/tiger-evidence-dev.sql`. Schema is created idempotently with `CREATE TABLE IF NOT EXISTS` inside each pipeline script, at 28 call sites. Versioning is instead by content-keyed immutable editions.

Tiger DEV validation service `lntiisvfhb` (`secondary-condition-finder-test`, project `a7rfekzmk7`, direct port 30169, pooler 37188, environment DEV, status READY) holds 16 `scf_*` schemas and 63 tables:

| Schema | Tables |
|---|---|
| `scf_medical_ontology_dev` | 12 |
| `scf_candidate_review_dev` | 6 |
| `scf_ecfr_title38_dev` | 5 |
| `scf_clinical_trials_dev`, `scf_clinical_triage_dev`, `scf_fda_labels_dev`, `scf_federal_register_dev`, `scf_openfda_faers_dev`, `scf_rxnorm_taxonomy_dev` | 4 each |
| `scf_autonomous_evidence_dev`, `scf_citation_triage_dev`, `scf_clinical_review_dev`, `scf_source_claim_preflight_dev`, `scf_tiger_lab` | 3 each |
| `scf_medical_reference_dev` | 2 |
| `scf_public_research_dev` | 1 |

Version-bearing rows actually resident:

- `scf_medical_ontology_dev.releases`, one row. `release_version = v2026-10-06`, `snapshot = a165dc2fc61761f5e5413b6395dd4afb14c89d78783af213a9b8f1d0a3f2a8c7`, `source_sha256 = 2631e8e165d41def1a46749adb1ce0a336c8aba7f6bc0978729592cee8fed60b`, `clinical_status = UNREVIEWED_ONTOLOGY_MAPPING`, `installed_at = 2026-12-04 18:00:22.201186+00`. The `counts` JSON matches the committed manifest exactly: concepts 36,055, synonyms 94,313, parents 46,732, xrefs 148,013, app_candidates 565, app_audits 819, app_pathways 875.
- `scf_clinical_review_dev.runs`, one row. `run_id = dcd6681315b0b36c4a0a8270405f5446f0bd75d01465fefae1114f2206bcd7aa`, `ontology_snapshot = a165dc2f...`, `catalog_digest = f4da44c4...`, `kb_digest = 1801fc02...`, `registry_digest = 3bef8612...`, counts 819 / 875 / 1704, `approval_state = UNREVIEWED_ONLY`, `created_at = 2026-12-04 17:57:16+00`. Its `conditions` table holds 819 rows and `pathways` holds 875 rows.
- That `run_id` is hardcoded as `SOURCE_LEDGER` in eight scripts: `scripts/automation/clinical-accuracy-tiger-dev.mjs:16`, `scripts/automation/source-specific-tiger-dev.mjs:13`, `scripts/automation/citation_provenance_reconcile.py:70`, `scripts/automation/source_specific_preflight.py:26`, `scripts/automation/clinical_accuracy_triage.py:188`, `scripts/automation/secondary_evidence_discovery.py:25`, `scripts/automation/citation-research-dev.mjs:8`, `scripts/automation/candidate-review-tiger-dev.mjs:13`.
- The ledger CI generated at HEAD has runId `5ec694f5b55d8a369c74135fbc15aed55fc38e8ac67294f6b1ee73d44e73401d`, which returns zero rows in the database. The database still holds the 2026-12-04 edition.
- `scf_autonomous_evidence_dev.runs`, 225 rows, 33 distinct source commits, latest `observed_at = 2026-12-15 02:34:55+00`.
- `scf_tiger_lab`, exactly one snapshot edition: `b24de5cf62e227e20e7da79b0c9acd3855413e30309638a55c474b1093bc2d21`.

Least-privilege grants verified, consistent with the project guardrails:

- `preview_catalog_reader` holds `SELECT` only, on `scf_tiger_lab.conditions`, `scf_tiger_lab.edges` and `scf_tiger_lab.terms`.
- `scf_evidence_ci_writer` holds `INSERT, SELECT` and never `UPDATE` or `DELETE` across the evidence schemas, and `SELECT` only on the read-model views.

### 1.6 Record-level parity, Tiger fixture source against validation DEV

Services, from `tiger service list -o json`, cross-checked against `docs/tiger-vercel-preview.md:11-14`:

| Role | Service ID | Name | Env | Status | Endpoint |
|---|---|---|---|---|---|
| Fixture source | `tm27sgdhai` | `secondary-condition-finder-fixture-source` | DEV | READY | `tm27sgdhai.a7rfekzmk7.tsdb.cloud.timescale.com:36951` |
| Validation destination | `lntiisvfhb` | `secondary-condition-finder-test` | DEV | READY | `lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com:30169` |
| Not used | `pvzqvn8wsn` | `db-41579` | PROD | PAUSED | Not reachable from this account, and excluded by policy |

Method: a per-primary-key MD5 over every column of every row was computed independently on both services and diffed by primary key in process. This is a record-level comparison, not a `COUNT(*)` comparison.

Result: PASS, zero row-level mismatches by primary key.

| Table | Primary key | Source rows | Dest rows | Missing in dest | Extra in dest | Value mismatch |
|---|---|---|---|---|---|---|
| `scf_tiger_lab.conditions` | `(snapshot, id)` | 819 | 819 | 0 | 0 | 0 |
| `scf_tiger_lab.terms` | `(snapshot, term)` | 2,165 | 2,165 | 0 | 0 | 0 |
| `scf_tiger_lab.edges` | `(snapshot, source_id, target_id)` | 875 | 875 | 0 | 0 | 0 |

Ordered whole-table digests, identical on both services:

```
conditions  b1f2c38f9f886d94a5fbeae1612aa611
terms       09ef4829bcd84b756fffa3e6b8f201ea
edges       277ab5e0ecf11da2a246ea8fe9dd0785
```

`orphan_edges = 0`, `published rows = 140`, `count(DISTINCT snapshot) = 1`, value `b24de5cf...`.

Row-level mismatches by primary key between the fixture source and the validation destination: none. The plan's statement that both returned 819 conditions, 2,165 terms and 875 edges is confirmed at record level, not only in aggregate.

Git against Tiger parity, however, fails. The `snapshot` is `sha256(JSON.stringify([conditions, terms, edges]))` at `scripts/test-tiger-catalog.mjs:48`, and `conditions[i][2] = mapping.draft !== true` at `:39`, so the published flag is part of the identity of the whole edition.

That algorithm was re-implemented independently for this inspection. The re-implementation is validated two ways: it reproduces the documented baseline snapshot for `382c354` recorded in `docs/tiger-vercel-preview.md:81-82`, and it reproduces all three live database digests byte for byte.

| Git revision | published | snapshot SHA-256 | Resident in Tiger |
|---|---|---|---|
| `382c354` (2026-11-08) | 140 | `b24de5cf62e227e20e7da79b0c9acd3855413e30309638a55c474b1093bc2d21` | Yes, the only edition present |
| `2f72287c` (2026-12-10) | 140 | `b24de5cf62e227e2...`, identical | Yes |
| `08bb2dcc` (HEAD) | 250 | `b28559f00cdc447708e357112371560da160cdd2a360bb119b030085ca4d7214` | No |
| Working tree, dirty | 256 | `37db42d89437e74f4f0aa6c89acbfdb4b3210f80abd1752e0c80bc584682af17` | No |

Validation of the re-implementation against the live database:

| Edition | Table | Git-computed digest | Tiger digest | Verdict |
|---|---|---|---|---|
| `382c354` | conditions | `b1f2c38f9f886d94a5fbeae1612aa611` | `b1f2c38f9f886d94a5fbeae1612aa611` | MATCH |
| `382c354` | terms | `09ef4829bcd84b756fffa3e6b8f201ea` | `09ef4829bcd84b756fffa3e6b8f201ea` | MATCH |
| `382c354` | edges | `277ab5e0ecf11da2a246ea8fe9dd0785` | `277ab5e0ecf11da2a246ea8fe9dd0785` | MATCH |
| `08bb2dcc` | conditions | `6a2fdd36d8b820b7643d6069364b6b92` | `b1f2c38f9f886d94a5fbeae1612aa611` | DIFFER |
| `08bb2dcc` | terms | `09ef4829bcd84b756fffa3e6b8f201ea` | `09ef4829bcd84b756fffa3e6b8f201ea` | MATCH |
| `08bb2dcc` | edges | `277ab5e0ecf11da2a246ea8fe9dd0785` | `277ab5e0ecf11da2a246ea8fe9dd0785` | MATCH |
| Working tree | conditions | `050c440daf8e3ac36bb265328654b7f5` | `b1f2c38f9f886d94a5fbeae1612aa611` | DIFFER |

Record-level Git to Tiger difference, by primary key:

| Transition | condition rows differing | edge PK symmetric diff | edge rank diffs | term row diffs | names differing |
|---|---|---|---|---|---|
| `382c354` to HEAD | 110 | 0 | 0 | 0 | 0 |
| `382c354` to working tree | 116 | 0 | 0 | 0 | 0 |
| HEAD to working tree | 6 | 0 | 0 | 0 | 0 |

Every one of the 110 and 116 differences is exclusively the `published` boolean. No condition name changed. The 2,165 terms and 875 edges are byte-identical across all three editions.

Blocker for any Tiger verification run today: `node scripts/test-tiger-catalog.mjs verify lntiisvfhb` executed from this working tree computes snapshot `37db42d8...`, which was never seeded. It would return `conditions: 0, terms: 0, edges: 0, condition_rows: null` and fail the assertion at `scripts/test-tiger-catalog.mjs:128`. Re-seeding is a write operation and is out of scope for this pass.

#### The 110 mismatching condition primary keys

`scf_tiger_lab.conditions.published` is `false` in Tiger and `true` in Git HEAD `08bb2dcc`. Primary key is `(snapshot, id)`; the snapshot column differs by edition, the `id` values are listed here.

```
abdominal-migraine                          abscesses
acanthosis-nigricans                        achilles-tendinopathy-rupture
acne-scarring                               acoustic-neuroma
actinic-keratosis                           acute-interstitial-pneumonia
acute-stress-reaction                       addisons-disease
adenomyosis                                 ageusia
agoraphobia                                 agranulocytosis
al-amyloidosis                              alice-in-wonderland-syndrome
allergic-rhinitis                           alopecia-areata
als                                         alzheimer-s-disease
amebic-liver-abscess                        amputation-of-arm
amputation-of-foot                          amputation-of-hand
amputation-of-leg                           anal-fissure
anismus-pelvic-floor-dyssynergia            ankle-disarticulation
ankle-strain                                ankyloglossia
ankylosis                                   anorectal-stricture
anorgasmia                                  anterior-cord-syndrome
anterior-interosseous-nerve-syndrome        aphakia
appendicitis                                apraxia
arnold-chiari-malformation                  arrhythmogenic-right-ventricular-dysplasia
atopic-dermatitis-eczema                    atrial-flutter
atrial-septal-defect                        atrophic-glossitis
autoimmune-metaplastic-atrophic-gastritis   avascular-necrosis
bell-s-palsy                                beriberi
binge-eating-disorder                       bird-fancier-s-lung
bladder-cancer                              blind-loop-syndrome
body-dysmorphic-disorder                    bowen-s-disease
brain-abscess                               brain-tumors
brown-s-quard-syndrome                      brugada-syndrome
burns                                       cataracts
cholelithiasis                              cholesteatoma
chronic-b-cell-leukemias                    chronic-bronchitis
chronic-fatigue-syndrome                    coarctation-of-the-aorta
cyclothymic-disorder                        diabetic-gastroparesis
diabetic-nephropathy                        dysphagia
endometrial-cancer                          eosinophilic-esophagitis
erythroplakia                               fecal-incontinence
fibromyalgia                                hidradenitis-suppurativa
hoarding-disorder                           hodgkins-lymphoma
hypertrophic-obstructive-cardiomyopathy     illness-anxiety-disorder
insulin-resistance-syndrome                 leukoplakia
lichen-sclerosus                            maxillofacial-fracture
meningitis                                  menstrual-disorders
mixed-connective-tissue-disease             multiple-sclerosis
nasal-polyps                                non-hodgkins-lymphoma
nontoxic-thyroid-enlargement                oral-lichen-planus-lichenoid-lesions
otitis-media                                panic-disorder
peptic-ulcer-disease                        persistent-depressive-disorder
pheochromocytoma                            pulmonary-embolism
reactive-arthritis                          scleroderma
sjogren-s-syndrome                          somatic-symptom-disorder
specific-phobia                             subdural-hematoma
superior-semicircular-canal-dehiscence      testicular-torsion
transient-ischemic-attack-residuals         traumatic-brain-injury-residuals
varicose-veins                              vitiligo
```

Count: 110. Six further primary keys differ on the working revision only, from the uncommitted Batch 14 promotions: `bulimia-nervosa`, `cerebrovascular-accident-stroke-residuals`, `hearing-loss`, `keratitis`, `phantom-limb-pain`, `squamous-cell-carcinoma`. Total working-tree mismatch against Tiger: 116.

## Step 2 - Failed workflow reconciliation, run 49454589137

### 2.1 Run identity

| Field | Value |
|---|---|
| Run | 49454589137 |
| URL | `https://github.com/richardparslow-commits/Secondary_Condition_Finder/actions/runs/49454589137` |
| Workflow name | Tiger DEV Expanded Pathway Evidence Review |
| Workflow file | `.github/workflows/tiger-dev-expanded-evidence.yml` |
| Event / branch / SHA | `schedule` / `main` / `08bb2dcce2ed48d3d7448fa533d0608079123b58` |
| Created / updated | `2026-12-15T03:23:26Z` / `2026-12-15T03:24:11Z` |
| Conclusion | failure |
| Failed job | `expanded-public-research`, job ID 152236269472, 32s |
| Second job | `track-expanded-research`, job ID 152236551927, success |

### 2.2 Exact failing step

| Field | Value |
|---|---|
| Step name | `Verify fixed ontology provenance and complete mapping ledger`, step number 5 |
| Step definition | `.github/workflows/tiger-dev-expanded-evidence.yml:44-52` |
| Started / completed | `2026-12-15T03:23:58Z` / `2026-12-15T03:23:59Z` |
| Failing command | `python3 -m unittest discover -s tests -p 'test_expanded_evidence_campaign.py'`, line 51, the fourth of seven commands |
| Failing script path | `scripts/automation/expanded_evidence_campaign.py:79`, inside `selection()` |
| Test entry point | `tests/test_expanded_evidence_campaign.py:32`, inside `setUpClass` |

Full step body, `.github/workflows/tiger-dev-expanded-evidence.yml:45-52`:

```bash
python3 scripts/automation/stage_pinned_ontology.py                                 # passed
python3 scripts/lib/build-clinical-review-ledger.py                                 # passed
python3 -m unittest discover -s tests -p 'test_pinned_ontology_bootstrap.py'        # passed, 4 tests
python3 -m unittest discover -s tests -p 'test_clinical_review_rules.py'            # passed, 9 tests
python3 -m unittest discover -s tests -p 'test_directional_evidence_campaign.py'    # passed, 11 tests
python3 -m unittest discover -s tests -p 'test_expanded_evidence_campaign.py'       # FAILED HERE
node --test tests/clinical-review-batch1.test.mjs tests/tiger-autonomous-evidence.test.mjs tests/expanded-evidence-campaign.test.mjs   # never reached
```

### 2.3 Verbatim error output

From `gh run view 49454589137 --log-failed`. The timestamp prefix is retained as emitted; the job and step-name prefixes are omitted here only for line width.

```
2026-12-15T03:23:59.3574370Z E
2026-12-15T03:23:59.3574838Z ======================================================================
2026-12-15T03:23:59.3575422Z ERROR: setUpClass (test_expanded_evidence_campaign.ExpandedEvidenceTests)
2026-12-15T03:23:59.3575944Z ----------------------------------------------------------------------
2026-12-15T03:23:59.3576730Z Traceback (most recent call last):
2026-12-15T03:23:59.3577407Z   File "/home/runner/work/Secondary_Condition_Finder/Secondary_Condition_Finder/tests/test_expanded_evidence_campaign.py", line 32, in setUpClass
2026-12-15T03:23:59.3578380Z     cls.ledger,cls.remaining,cls.selection_digest=mod.selection()
2026-12-15T03:23:59.3578791Z                                                   ~~~~~~~~~~~~~^^
2026-12-15T03:23:59.3579813Z   File "/home/runner/work/Secondary_Condition_Finder/Secondary_Condition_Finder/scripts/automation/expanded_evidence_campaign.py", line 79, in selection
2026-12-15T03:23:59.3580505Z     raise ValueError("Published remainder scope drift")
2026-12-15T03:23:59.3580895Z ValueError: Published remainder scope drift
2026-12-15T03:23:59.3581086Z
2026-12-15T03:23:59.3581317Z ----------------------------------------------------------------------
2026-12-15T03:23:59.3581768Z Ran 0 tests in 0.104s
2026-12-15T03:23:59.3581915Z
2026-12-15T03:23:59.3582037Z FAILED (errors=1)
2026-12-15T03:23:59.3715850Z ##[error]Process completed with exit code 1.
```

Run annotations:

```
! No files were found with the provided path: /tmp/scf-autonomous-expanded-evidence/. No artifacts will be uploaded.
X Process completed with exit code 1.
```

Offending source, `scripts/automation/expanded_evidence_campaign.py:76-82`:

```python
    ordered = sorted(remaining, key=review_priority)
    if sum(x["publicationState"] == "PUBLISHED" for x in ordered) != 227:
        raise ValueError("Published remainder scope drift")
    if sum(bool({f["rule"] for f in x["findings"]} & CITATION_DEBT)
           for x in ordered) != 480:
        raise ValueError("Citation review inventory drift")
```

Skipped downstream steps, all with `conclusion: skipped`: number 6 Export review-only source-to-claim evidence packets, number 7 Collect one bounded PubMed research batch, number 8 Append immutable batch to Tiger Cloud DEV, number 9 Independently verify Tiger DEV rows and cumulative coverage, number 10 Expose provider outages, missing metadata and publication risks.

Tracking job: `track-expanded-research`, step "Maintain a scoped engineering-failure issue", succeeded. Per `.github/workflows/tiger-dev-expanded-evidence.yml:123-153` it maintains issue 740, "Tiger DEV expanded evidence workflow failed - source review required", currently open. The issue auto-closes on the first green run.

### 2.4 Ontology provenance check - passed, independently re-verified

The step name is misleading. The ontology provenance half passed; only the "complete mapping ledger" half failed. Verbatim from the log:

```
{"status": "PINNED_ONTOLOGY_AUDIT_STAGED", "release": "v2026-10-06", "sourceSHA256": "2631e8e165d41def1a46749adb1ce0a336c8aba7f6bc0978729592cee8fed60b", "ontologySnapshot": "a165dc2fc61761f5e5413b6395dd4afb14c89d78783af213a9b8f1d0a3f2a8c7", "appConditions": 819, "lexicalCandidates": 565, "clinicalApproval": "NOT_GRANTED"}
```

The ledger build, the second command in the same step, also succeeded:

```
{"runId": "5ec694f5b55d8a369c74135fbc15aed55fc38e8ac67294f6b1ee73d44e73401d", "conditions": 819, "pathways": 875, "referenceLinks": 1704, "publishedConditions": 250, "publishedPathways": 358, "uniqueOntologyCandidates": 444, "ambiguousOntologyIdentities": 51, "noExactOntologyMatches": 324, "highSeverityReviewPathways": 30, "publishedHighSeverityReviewPathways": 21, "automatedMedicalApprovals": 0}
```

Its `ruleCounts` were: `CAUSAL_CLASSIFICATION_WITH_LIMITING_EVIDENCE_LANGUAGE` 9, `CLINICAL_REFERENCE_STATUS_REVIEW` 507, `DIRECTIONAL_RELATIONSHIP_REVIEW` 48, `INDIVIDUAL_NEXUS_ASSERTION_IN_GENERIC_KNOWLEDGE_BASE` 21, `INDIVIDUAL_PROBABILITY_ALIGNMENT_REVIEW` 30, `ONTOLOGY_ENDPOINT_IDENTITY_REVIEW` 592, `SOURCE_REGISTRY_REVIEW` 507.

Local re-verification of the provenance fixture against the committed manifest:

| Check | Expected | Actual | Verdict |
|---|---|---|---|
| `app_audits.csv` SHA-256 | `c19ee92c68b985dec8e3dc91eaf29abecb78745a212d6c1080aaed51547731e6` | identical | PASS |
| `app_candidates.csv` SHA-256 | `60abb80c7db9ddad6f1d220b433f47d9dbfe31c05e106fdfefa67d80baadc27e` | identical | PASS |
| `app_audits.csv` rows | 819 | 820 lines, 819 plus header | PASS |
| `app_candidates.csv` rows | 565 | 566 lines, 565 plus header | PASS |
| `conditionCoverage` | 51 / 324 / 444 | matches the database `app_audits` distribution exactly | PASS |
| Database `scf_medical_ontology_dev.releases` | `v2026-10-06`, `a165dc2f...` | matches | PASS |

### 2.5 Governing campaign manifests, exact paths and contents

| # | Path | Committed | Role and contents |
|---|---|---|---|
| 1 | `/tmp/scf-clinical-review-batch1/clinical-review-ledger.json` | No, ephemeral, generated at CI runtime | The actual governing campaign manifest. Bound as `LEDGER` at `scripts/automation/directional_evidence_campaign.py:18` and consumed by `expanded_evidence_campaign.selection()` at `:32`. Built by `scripts/lib/build-clinical-review-ledger.py`, 339 lines. Schema: `schemaVersion: 1`, `clinicalApproval: NOT_GRANTED`, `ontologySnapshot`, `catalogDigest`, `knowledgeBaseDigest`, `sourceRegistryDigest`, `conditionCount: 819`, `pathwayCount: 875`, `sourceReferenceCount: 1704`, `conditions[819]`, `pathways[875]`, `runId` as a SHA-256 self-digest re-validated in `inputs()` at `:44-45`. At HEAD its runId is `5ec694f5...` |
| 2 | `scripts/automation/fixtures/mondo-v2026-10-06/manifest.json` | Yes, 3,059 bytes | Ontology provenance manifest. `source` is the MONDO v2026-10-06 obo release URL, `source_sha256 2631e8e1...`, `version v2026-10-06`, `snapshot a165dc2f...`, seven tables each with `rows`, `sha256`, `jsonl` and `jsonl_sha256`, `conditionCoverage {51, 324, 444}`, `appConditionCount 819`, `appPathwayCount 875`, `clinicalApproval NOT_GRANTED`, `attribution "MONDO Disease Ontology, CC BY 4.0, Monarch Initiative."` |
| 3 | `scripts/automation/fixtures/mondo-v2026-10-06/app_audits.csv` | Yes, 40,849 bytes, 819 rows | Per-condition ontology audit. Header `condition_id,audit_status,candidate_count` |
| 4 | `scripts/automation/fixtures/mondo-v2026-10-06/app_candidates.csv` | Yes, 33,824 bytes, 565 rows | Lexical MONDO candidates. Header `condition_id,concept_id,rule,matched_term` |
| 5 | `scripts/automation/fixtures/mondo-v2026-10-06/identity-review-candidates.json` | Yes, 310,052 bytes | Identity-review queue |
| 6 | `scripts/automation/stage_pinned_ontology.py` | Yes | Provenance gate. Stages items 2 to 4 into `/tmp/scf-mondo-20261006/staged`. Pins `PINNED_ONTOLOGY a165dc2f...`, `PINNED_RELEASE v2026-10-06`, `PINNED_SOURCE_SHA 2631e8e1...`, and refuses to overwrite a staged file whose hash has changed |
| 7 | `docs/mapping-coverage-ledger.json` | Yes | Coverage ledger. Not consumed by the campaign; see Step 3 |
| 8 | `docs/crg-staging-2026-10-06/manifest.json`, `docs/clinical-baseline-reconciliation-2026-10-10/manifest.json` | Yes | Unrelated CRG and baseline manifests, not in the failure path |

Structural finding: the governing manifest, item 1, is not committed to Git. It is regenerated every run from committed inputs, so its `runId` changes whenever the knowledge base changes. The campaign's scope constants, by contrast, are hardcoded literals frozen at 2026-11-09. The manifest content moves and the guard does not. That mismatch is the root cause. Neither `/tmp/scf-clinical-review-batch1` nor `/tmp/scf-mondo-20261006` exists on this machine, so there is no locally inspectable copy of the governing manifest; it was reconstructed from its generator and committed inputs.

### 2.6 Root cause, deterministic reproduction

`selection()` in `scripts/automation/expanded_evidence_campaign.py` was replicated read-only from repository data, with no writes and no database access, and it reproduces the CI failure exactly:

```
=== HEAD (08bb2dcc) ===
  KB files = 819          active registry sources = 1497
  total edges = 875       total citations = 1704   (build tripwire expects 1704, OK)
  published conditions = 250    draft = 324    no-suggestion = 245
  publishedPathways = 358                 (matches the CI log exactly)
  initial directional selection = 48      (pinned INITIAL_DIRECTIONAL = 48, OK)
  remaining = 827                         (pinned REMAINDER_COUNT = 827, OK)
  published remainder = 337   pinned constant 227   DRIFT +110   raises "Published remainder scope drift"
  citation-debt remainder = 480  pinned constant 480  OK
```

Bisect, showing when each constant was last true. All values recomputed from Git history:

| Revision | Date | Published conditions | publishedPathways | Initial | Remainder | Published remainder | Citation debt |
|---|---|---|---|---|---|---|---|
| `c4eb0542`, PR #670, pinned the constants | 2026-11-09 | 140 | 248 | 48 | 827 | 227, OK | 480, OK |
| `2f72287c` | 2026-12-10 | 140 | 248 | 48 | 827 | 227, OK | 480, OK |
| `c58ff607`, PR #738 Batch 1 | 2026-12-11 | 160 | 268 | 48 | 827 | 247, DRIFT +20 | 480, OK |
| `c8126196`, PR #739 Batch 2 | 2026-12-12 | 180 | 288 | 48 | 827 | 267, DRIFT +40 | 480, OK |
| `49653910`, PR #741 Batch 3 | 2026-12-13 | 200 | 308 | 48 | 827 | 287, DRIFT +60 | 480, OK |
| `4a3ab9af`, PR #742 Batch 4 | 2026-12-13 | 211 | 319 | 48 | 827 | 298, DRIFT +71 | 480, OK |
| `18525cd3`, PR #743 Batch 5 | 2026-12-13 | 231 | 339 | 48 | 827 | 318, DRIFT +91 | 480, OK |
| `08bb2dcc`, PR #745 Batch 6, HEAD | 2026-12-14 | 250 | 358 | 48 | 827 | 337, DRIFT +110 | 480, OK |
| Working tree, dirty | - | 256 | 368 | 48 | 827 | 347, DRIFT +120 | 471, DRIFT -9 |

Failure onset, from `gh run list --workflow=tiger-dev-expanded-evidence.yml`:

```
49454589137 failure 08bb2dcc 2026-12-15T03:23:26Z   the run in question
49395222779 failure 08bb2dcc 2026-12-14T21:18:18Z
49320466771 failure 18525cd3 2026-12-14T15:21:01Z
49254109901 failure 49653910 2026-12-14T09:26:07Z
49205231250 failure 49653910 2026-12-14T03:25:27Z   13 consecutive failures in total
48924703646 failure c58ff607 2026-12-12T03:22:17Z   FIRST FAILURE
48877718360 success 2f72287c 2026-12-11T21:17:50Z   LAST SUCCESS
```

The first failure, run 48924703646 on `c58ff607`, is the commit "Feat: promote KB Batch 1 (20 verified condition mappings) (#738)". Every subsequent promotion widened the drift by exactly the number of conditions promoted.

This is a process defect, not a data defect. Promotion PRs #738 to #745 each passed CI and were merged, and none of them touched `expanded_evidence_campaign.py`. The history of that file, `git log -- scripts/automation/expanded_evidence_campaign.py`, returns exactly one commit ever: `c4eb0542`.

### 2.7 Constant-by-constant status

| Constant | Location | Pinned | At HEAD | At working tree | Verdict |
|---|---|---|---|---|---|
| `TOTAL_PATHWAYS` | `expanded_evidence_campaign.py:24` | 875 | 875 | 875 | Valid |
| `INITIAL_DIRECTIONAL` | `expanded_evidence_campaign.py:25` | 48 | 48 | 48 | Valid, and the 48-member ID set is identical across all editions |
| `REMAINDER_COUNT` | `expanded_evidence_campaign.py:23` | 827 | 827 | 827 | Valid |
| `BATCH_SIZE` / `BATCH_COUNT` | `expanded_evidence_campaign.py:22` / `:26` | 100 / 9 | - | - | Valid |
| Published remainder | `expanded_evidence_campaign.py:78` | 227 | 337 | 347 | STALE, this is the failure |
| Citation-debt remainder | `expanded_evidence_campaign.py:81` | 480 | 480 | 471 | Valid at HEAD, breaks on the dirty tree |
| `total_citations` | `build-clinical-review-ledger.py:271` | 1704 | 1704 | 1704 | Valid |
| `conditionCount` / `pathwayCount` | `directional_evidence_campaign.py:42` | 819 / 875 | 819 / 875 | 819 / 875 | Valid |
| `publishedRemainingScope` | `expanded-evidence-coverage.mjs:51` | 227 | 337 | 347 | STALE, second copy |
| `totalRemainder` / `priorDirectional` / `fullInventory` / `batchCount` / `batchSize` | `tiger-evidence-dev.mjs:51-55` | 827 / 48 / 875 / 9 / 100 | valid | valid | Valid |
| `initial.size` | `expanded-evidence-coverage.mjs:24` | 48 | 48 | 48 | Valid |
| `SOURCE_LEDGER` run id | eight scripts, listed in section 1.5 | `dcd66813...` | database has it, CI now emits `5ec694f5...` | - | Database edition frozen at 2026-12-04 |

### 2.8 Downstream blockers that will fire after line 78 is fixed

1. `scripts/automation/expanded-evidence-coverage.mjs:32` asserts `row.publication_state === original.publicationState` for every stored database row. The resident partition in `scf_autonomous_evidence_dev.pathway_reviews` is:

```
DRAFT       10,278 rows    627 distinct pathways
PUBLISHED    5,366 rows    248 distinct pathways
distinct pathways researched = 875     (627 + 248 = 875, a clean partition)
```

   `248` is exactly `publishedPathways` at `382c354` and `2f72287c`. Against the HEAD ledger, which reports 358 published pathways, this assertion fails on exactly the 110 drifted pathways. Fixing only line 78 moves the failure downstream; it does not resolve it.
2. `scripts/automation/expanded-evidence-coverage.mjs:51` holds the second hardcoded `publishedRemainingScope: 227`, which is emitted into `coverage.json` and appended to `$GITHUB_STEP_SUMMARY`.
3. `scripts/lib/build-clinical-review-ledger.py:271` raises "Reference count changed: requires new review baseline" when `total_citations != 1704`. It is still 1704 at HEAD and on the dirty tree, but the uncommitted `data/evidence/master-sources.json` change of +257 / -105 already moved the citation-debt count from 480 to 471, so this family of tripwires is one batch away from firing again.

### 2.9 Frozen or advance - the evidence

Evidence supporting advance and re-baseline:

- Research coverage is already complete. All 875 distinct pathways are present in `scf_autonomous_evidence_dev.pathway_reviews`, across 225 runs and 33 distinct source commits, latest `2026-12-15T02:34:55Z`. The nine-batch, hundred-slot rotation has fully turned.
- The drifted quantity is a publication-status counter, not a scope boundary. `TOTAL_PATHWAYS`, `REMAINDER_COUNT`, `INITIAL_DIRECTIONAL` and the initial-48 ID set are all still exactly correct. The campaign's scope has not drifted; only its status tally has.
- The drift is monotonic and fully explained: +20 per promotion batch, traceable to six named, reviewed and merged pull requests. Nothing is unexplained.
- The promoted conditions were published through the normal Git review path. The guard is now penalising success.
- `clinicalApproval` remains `NOT_GRANTED` and `automatedMedicalApprovals` remains 0 throughout. Re-baselining the counter confers no clinical approval and changes no medical content.

Evidence supporting freeze: none found. No manifest, code comment, issue or ledger entry asserts that 227 is a deliberate ceiling rather than a point-in-time observation. The module docstring at `scripts/automation/expanded_evidence_campaign.py:2-8` describes a rotation-completion tracker, not a scope cap.

Recommendation: advance. Re-derive the published-remainder and citation-debt expectations from the generated manifest rather than hardcoding them, fix all four sites (`expanded_evidence_campaign.py:78` and `:81`, `expanded-evidence-coverage.mjs:32` and `:51`), add a regression check that fails a promotion PR when it leaves a campaign scope constant stale, preserve the prior manifests, and record the decision.

### 2.10 ID-by-ID diff, campaign manifest against coverage ledger against actual KB status

Type note: the campaign manifest, source (a), is keyed on pathway IDs `(sourceId, targetId)`. The coverage ledger, source (b), and the knowledge-base files, source (c), are keyed on condition IDs. The diff is therefore reported at both levels.

(b) against (c), `docs/mapping-coverage-ledger.json` against the 819 knowledge-base files: zero mismatches.

| Check | HEAD `08bb2dcc` | Working tree |
|---|---|---|
| `catalogIdentities` 819 | Pass | Pass |
| `publishedWithSuggestions` | ledger 250 = computed 250 | ledger 256 = computed 256 |
| `draftWithSuggestions` | ledger 324 = computed 324 | ledger 318 = computed 318 |
| `withoutSuggestions` | ledger 245 = computed 245 | Pass |
| `suggestionEdges` | 875 = 875 | Pass |
| `catalogIdentitiesWithoutKnowledgeBaseFile` | 0 | 0 |
| `withoutSuggestionsIds`, 245 IDs, set difference | in ledger not computed: empty. computed not in ledger: empty | empty both ways |
| all 14 `bodySystems` rows, five fields each | 0 mismatches | 0 mismatches |
| `ratchet` floors | `withoutSuggestionsMax 555`, `withAuthoredSuggestionsMin 574`, not breached | not breached |

The working-tree ledger was regenerated, `generatedOn` moving from `2026-12-14` to `2026-12-15`, and is self-consistent with the working-tree knowledge base. The ledger is not stale; it simply describes the uncommitted state.

(a) against (b) and (c), campaign manifest scope against current statuses: 110 condition IDs and 110 pathway IDs drifted.

The campaign's frozen constant `227` encodes the 140-published edition. Since then 110 conditions moved from DRAFT to PUBLISHED, contributing exactly 110 published-remainder edges, moving 227 to 337. Zero published-remainder edges were removed, and the initial-48 exclusion set is byte-identical across all editions, so none of the 110 leaked into or out of the directional campaign.

The "324" collision, finding F9:

| Population | Size | Source |
|---|---|---|
| Ontology `NO_EXACT_ONTOLOGY_MATCH` | 324 | `scripts/automation/fixtures/mondo-v2026-10-06/manifest.json` under `conditionCoverage`. Confirmed in the database `scf_medical_ontology_dev.app_audits` as 51 / 324 / 444, and in the CI log |
| Ledger `draftWithSuggestions` | 324 at HEAD, 318 at the working tree | `docs/mapping-coverage-ledger.json` under `metrics` |

These are different populations. Their overlap is only 127 IDs. Of the 324 `NO_EXACT_ONTOLOGY_MATCH` conditions, 128 are in the no-suggestion cohort and 69 are already published. Any Step 3 or Step 4 tooling that treats "324" as a single cohort will silently mis-scope. The plan's Step 6 cohort of 324 drafts and the Step 4 terminology-gap cohort of 324 no-exact-match conditions must be tracked as two distinct queues.

#### The 110 drifted pathway IDs, source to target

Each is a published-remainder edge that the campaign's frozen constant still counts as DRAFT. One per affected source condition. List continues in the next block.

```
abdominal-migraine                          -> migraine-headaches
abscesses                                   -> cellulitis
acanthosis-nigricans                        -> diabetes-mellitus-type-2
achilles-tendinopathy-rupture               -> deep-vein-thrombosis
acne-scarring                               -> depressive-disorder
acoustic-neuroma                            -> hearing-loss
actinic-keratosis                           -> squamous-cell-carcinoma
acute-interstitial-pneumonia                -> pulmonary-fibrosis
acute-stress-reaction                       -> ptsd
addisons-disease                            -> depressive-disorder
adenomyosis                                 -> anemia
ageusia                                     -> malnutrition-residuals
agoraphobia                                 -> depressive-disorder
agranulocytosis                             -> cellulitis
al-amyloidosis                              -> chronic-kidney-disease
alice-in-wonderland-syndrome                -> migraine-headaches
allergic-rhinitis                           -> asthma
alopecia-areata                             -> depressive-disorder
als                                         -> dysphagia
alzheimer-s-disease                         -> insomnia
amebic-liver-abscess                        -> pleural-effusion
amputation-of-arm                           -> phantom-limb-pain
amputation-of-foot                          -> phantom-limb-pain
amputation-of-hand                          -> phantom-limb-pain
amputation-of-leg                           -> phantom-limb-pain
anal-fissure                                -> fecal-incontinence
anismus-pelvic-floor-dyssynergia            -> fecal-incontinence
ankle-disarticulation                       -> phantom-limb-pain
ankle-strain                                -> osteoarthritis
ankyloglossia                               -> dysphagia
ankylosis                                   -> osteoarthritis
anorectal-stricture                         -> fecal-incontinence
anorgasmia                                  -> depressive-disorder
anterior-cord-syndrome                      -> urinary-incontinence
anterior-interosseous-nerve-syndrome        -> peripheral-nerve-paralysis
aphakia                                     -> visual-impairment
appendicitis                                -> female-infertility
apraxia                                     -> dysphagia
arnold-chiari-malformation                  -> sleep-apnea
arrhythmogenic-right-ventricular-dysplasia  -> congestive-heart-failure
atopic-dermatitis-eczema                    -> asthma
atrial-flutter                              -> cerebrovascular-accident-stroke-residuals
atrial-septal-defect                        -> pulmonary-hypertension
atrophic-glossitis                          -> anemia
autoimmune-metaplastic-atrophic-gastritis   -> stomach-cancer
avascular-necrosis                          -> osteoarthritis
bell-s-palsy                                -> keratitis
beriberi                                    -> congestive-heart-failure
binge-eating-disorder                       -> depressive-disorder
bird-fancier-s-lung                         -> pulmonary-fibrosis
bladder-cancer                              -> urinary-incontinence
blind-loop-syndrome                         -> anemia
body-dysmorphic-disorder                    -> depressive-disorder
bowen-s-disease                             -> squamous-cell-carcinoma
brain-abscess                               -> seizure-disorder
```

```
brain-tumors                                -> seizure-disorder
brown-s-quard-syndrome                      -> urinary-incontinence
brugada-syndrome                            -> cardiac-arrhythmia
burns                                       -> contractures
cataracts                                   -> visual-impairment
cholelithiasis                              -> pancreatitis
cholesteatoma                               -> conductive-hearing-loss
chronic-b-cell-leukemias                    -> anemia
chronic-bronchitis                          -> copd
chronic-fatigue-syndrome                    -> depressive-disorder
coarctation-of-the-aorta                    -> hypertension
cyclothymic-disorder                        -> bipolar-disorder
diabetic-gastroparesis                      -> gastroparesis
diabetic-nephropathy                        -> chronic-kidney-disease
dysphagia                                   -> malnutrition-residuals
endometrial-cancer                          -> lymphedema
eosinophilic-esophagitis                    -> dysphagia
erythroplakia                               -> oral-cancer
fecal-incontinence                          -> dermatitis
fibromyalgia                                -> depressive-disorder
hidradenitis-suppurativa                    -> depressive-disorder
hoarding-disorder                           -> depressive-disorder
hodgkins-lymphoma                           -> hypothyroidism
hypertrophic-obstructive-cardiomyopathy     -> congestive-heart-failure
illness-anxiety-disorder                    -> depressive-disorder
insulin-resistance-syndrome                 -> diabetes-mellitus-type-2
leukoplakia                                 -> oral-cancer
lichen-sclerosus                            -> squamous-cell-carcinoma
maxillofacial-fracture                      -> mandibular-nonunion
meningitis                                  -> hearing-loss
menstrual-disorders                         -> anemia
mixed-connective-tissue-disease             -> pulmonary-hypertension
multiple-sclerosis                          -> optic-neuritis
nasal-polyps                                -> asthma
non-hodgkins-lymphoma                       -> peripheral-neuropathy
nontoxic-thyroid-enlargement                -> hypoparathyroidism
oral-lichen-planus-lichenoid-lesions        -> oral-cancer
otitis-media                                -> hearing-loss
panic-disorder                              -> agoraphobia
peptic-ulcer-disease                        -> anemia
persistent-depressive-disorder              -> depressive-disorder
pheochromocytoma                            -> hypertension
pulmonary-embolism                          -> pulmonary-hypertension
reactive-arthritis                          -> uveitis
scleroderma                                 -> interstitial-lung-disease
sjogren-s-syndrome                          -> dry-eye-syndrome
somatic-symptom-disorder                    -> depressive-disorder
specific-phobia                             -> depressive-disorder
subdural-hematoma                           -> seizure-disorder
superior-semicircular-canal-dehiscence      -> conductive-hearing-loss
testicular-torsion                          -> testicular-atrophy
transient-ischemic-attack-residuals         -> cerebrovascular-accident-stroke-residuals
traumatic-brain-injury-residuals            -> depressive-disorder
varicose-veins                              -> deep-vein-thrombosis
vitiligo                                    -> depressive-disorder
```

Count: 55 in the first block plus 55 here, 110 total, matching the +110 drift exactly.

Ten further published-remainder edges come from the six uncommitted Batch 14 promotions, taking the working-tree drift to +120: `bulimia-nervosa` 2 edges, `cerebrovascular-accident-stroke-residuals` 1, `hearing-loss` 2, `keratitis` 1, `phantom-limb-pain` 2, `squamous-cell-carcinoma` 2.

## Step 3 - Master queue preview and cohort verification

### 3.1 Publication-status counts

Computed with the project's own single source of truth, `computeMappingCoverage()` in `scripts/lib/kb-coverage.js`, re-implemented independently and cross-checked against `docs/mapping-coverage-ledger.json`.

| Metric | Plan expects | Committed HEAD `08bb2dcc` | Current working revision |
|---|---|---|---|
| `catalogIdentities` | 819 | 819, confirmed | 819, confirmed |
| Published, with suggestions | 250 | 250, confirmed | 256, plus 6 |
| Draft, with suggestions | 324 | 324, confirmed | 318, minus 6 |
| No suggestion | 245 | 245, confirmed | 245, confirmed |
| With authored suggestions | 569 per plan, 574 per ledger | 574 | 574 |
| Suggestion edges | 875 | 875, confirmed | 875, confirmed |
| Catalog identities missing a KB file | 0 | 0, confirmed | 0, confirmed |

Verdict: the plan's 250 / 324 / 245 is exactly correct for committed `main`. On the current working revision it is 256 / 318 / 245, from six uncommitted Batch 14 promotions. The 569-identity initial disposition queue named in the plan, being 324 draft plus 245 no-suggestion, is 563 on the working revision. Step 3's master queue must declare which revision it pins. The recommendation is to pin `08bb2dcc` and treat the six as a separate in-flight batch.

Note on the 574 figure: the plan's prose says "The 569 draft or no-suggestion identities form the initial disposition queue", which is 324 + 245. The ledger's `withAuthoredSuggestions` of 574 is 250 + 324, the mapped total. Both are correct for their own definition; they are different quantities and should not be conflated in the queue.

### 3.2 Body-system breakdown of the 245 no-suggestion conditions

All four figures named in the plan are confirmed on both the committed HEAD and the working revision. The no-suggestion cohort is identical in both, because the six uncommitted changes were draft-to-published promotions, not no-suggestion-to-draft authoring.

| Body system | No-suggestion | Plan | Verdict |
|---|---|---|---|
| Musculoskeletal System | 61 | 61 | Confirmed |
| Neurological | 31 | 31 | Confirmed |
| Skin Conditions | 25 | 25 | Confirmed |
| Respiratory System | 19 | - | - |
| Genitourinary & Gynecological Systems | 19 | - | - |
| Auditory & Special Senses | 16 | - | - |
| Cardiovascular System | 14 | - | - |
| Dental & Oral Conditions | 13 | - | - |
| Endocrine | 11 | - | - |
| Mental Disorders | 10 | - | - |
| Oncological Conditions | 8 | - | - |
| Infectious & Tropical Diseases | 8 | - | - |
| Hemic, Lymphatic & Immune Systems | 6 | - | - |
| Digestive System | 4 | - | - |
| TOTAL | 245 | 245 | Confirmed |
| "128 across remaining systems" | 245 - 61 - 31 - 25 = 128 | 128 | Confirmed |

Full body-system table on the working revision, ready to seed the Step 3 master queue:

| bodySystem | catalog | mapped | published | draft | no-suggestion | edges |
|---|---|---|---|---|---|---|
| Auditory & Special Senses | 62 | 46 | 14 | 32 | 16 | 66 |
| Cardiovascular System | 65 | 51 | 22 | 29 | 14 | 76 |
| Dental & Oral Conditions | 41 | 28 | 7 | 21 | 13 | 41 |
| Digestive System | 59 | 55 | 28 | 27 | 4 | 88 |
| Endocrine | 50 | 39 | 19 | 20 | 11 | 77 |
| Genitourinary & Gynecological Systems | 55 | 36 | 14 | 22 | 19 | 53 |
| Hemic, Lymphatic & Immune Systems | 25 | 19 | 14 | 5 | 6 | 26 |
| Infectious & Tropical Diseases | 26 | 18 | 14 | 4 | 8 | 29 |
| Mental Disorders | 47 | 37 | 19 | 18 | 10 | 69 |
| Musculoskeletal System | 127 | 66 | 26 | 40 | 61 | 78 |
| Neurological | 91 | 60 | 30 | 30 | 31 | 85 |
| Oncological Conditions | 31 | 23 | 15 | 8 | 8 | 38 |
| Respiratory System | 70 | 51 | 18 | 33 | 19 | 77 |
| Skin Conditions | 70 | 45 | 16 | 29 | 25 | 72 |
| TOTAL | 819 | 574 | 256 | 318 | 245 | 875 |

At HEAD the published and draft columns shift by the six promotions, to totals of 250 and 324. The affected systems are Auditory & Special Senses 12 / 34, Mental Disorders 18 / 19, Neurological 28 / 32, Skin Conditions 15 / 30, plus two further single-condition moves. All 14 `bodySystems` rows in `docs/mapping-coverage-ledger.json` match the computed values field for field on both revisions.

### 3.3 Existing terminology fields, so Step 4 adds only what is missing

There are no terminology, crosswalk or code fields on catalog or knowledge-base records. A field-frequency scan across all 819 knowledge-base files and all 33 catalog files, filtered for `icd`, `snomed`, `mondo`, `code`, `coding`, `terminolog`, `crosswalk`, `concept`, `ontolog`, `cid`, `rxcui`, `loinc` and `cui`, returns exactly one hit:

```
EXISTING terminology-ish field names: ['evidentiaryProfile.requiresSpecificDbqEvidence']
```

That single hit is a boolean meaning "does this mapping need specific DBQ evidence", not a terminology code. There is no ICD-10, SNOMED CT, MONDO, RxNorm, LOINC or CUI field anywhere in the authored corpus.

Existing authored schema, all of it `.strict()`, so Step 4 must edit schemas and not merely add data.

`src/lib/catalog/schema.ts:24-33`, `catalogConditionSchema`, all fields present on 819 of 819 records:

```
id | name | aliases[] | bodySystem | ratingSchedule[]{citation, note, verified} | reviewNotes[]
```

`catalogFileSchema` at `:35-38` is `{ bodySystem, conditions[] }`, with no version field.

`src/lib/kb/schema.ts:548-558`, `conditionMappingSchema`, field coverage over 819 files:

```
id 819 | draft 819 | suggestions[] 819 | todo[] 817 | governanceNotes[] 435 | quarantine 3
```

`src/lib/kb/schema.ts:465-477`, `suggestionSchema`, field coverage over 875 edges:

```
conditionId 875 | rank 875 | nexusClaim 875 | causalMechanism 875 | evidentiaryProfile 875
rationale 875 | evidenceGaps[] 875 | sourceReferences[1..3] 875, 1,704 references total
claimTheories[]? | nexusRequirement? | regulatoryActionRefs[]? | pathwayIntelligence? 47
```

Nested field inventory across the 875 edges:

```
causalMechanism.mechanismCategory 875 | .primaryVector 875 | .hypothesizedOnly 875 | .secondaryVector 35
evidentiaryProfile.etiologicalConsensus 875 | .vaNexusProbabilityAlignment 875 | .conservativeRationale 875
                        .evidenceGaps 875 | .alternativeEtiologiesToRuleOut 875 | .requiresSpecificDbqEvidence 875
nexusClaim.nexusClassification 875 | .associationBasis 827 | .causationStatus 827 | .etiologicalTrigger 46
           .mechanismSummary 12 | .aggravatingFactor 2 | .baselineProgression 2
           .nexusAssertionLimit 1 | .propositionNoAutomaticNexus 1
pathwayIntelligence.pathways, .causalChain, .developmentQuestions, .issuesToResolve, 47 each
sourceReferences[].citation, .note, .verified, .sourceUrl, .sourceCheckedOn, .sourceLocator,
                  .verificationScope, .authorityCategory, 1,704 each
```

Declared in `sourceReferenceSchema` at `src/lib/kb/schema.ts:373-395` but not yet used in any data file: `propositionRole`, `federalRegisterType`, `bindingStatus`, `effectiveDate`, `applicability`, `ruleVersion` and `contentDigest` (pattern `^sha256-[0-9a-f]{64}$`). Step 4 can reuse this precedent: the schema already carries optional, additive, backfill-friendly fields.

`KbEdgeSchema` at `src/lib/kb/schema.ts:618-628`, the CRG edge, over the 5 graph node files:

```
sourceConditionId | targetConditionId | rank | nexusClaim | causalMechanism | evidentiaryProfile | rationale | evidenceGaps[]
```

The docstring at `:614-616` states the non-duplication principle explicitly: source citations live in the authored mapping layer and an edge references that evidence without duplicating it. Step 4 should apply the same principle to terminology.

Where terminology linkage already exists, in the database and committed CSV fixtures. Step 4 must not duplicate any of this.

`scf_medical_ontology_dev`, 12 tables, all keyed on the MONDO snapshot `a165dc2f...`, release `v2026-10-06`:

| Table | Columns |
|---|---|
| `releases` | `snapshot, source_sha256, release_version, counts jsonb, clinical_status, installed_at` |
| `concepts` | `snapshot, concept_id, label, obsolete, replaced_by` |
| `synonyms` | `snapshot, concept_id, term, scope` |
| `parents` | `snapshot, child_id, parent_id` |
| `xrefs` | `snapshot, concept_id, xref` - MONDO's own cross-references to other code systems, 148,013 rows |
| `app_audits` | `snapshot, condition_id, audit_status, candidate_count` - 819 rows, distributed 51 / 324 / 444 |
| `app_candidates` | `snapshot, condition_id, concept_id, rule, matched_term` - 565 rows |
| `app_pathways` | `snapshot, source_id, target_id, rank, audit_status` - 875 rows |
| `pathway_citation_audits` | `digest, source_id, target_id, rank, nexus_classification, refs, declared_verified, clinical_refs, clinical_declared_verified, pmids_count, flags jsonb, content_sha256, review_state` |
| `pathway_citation_batches` | `digest, ontology_snapshot, pathway_count, review_state` |
| `research_batches` | `source_digest, ontology_snapshot, record_count, observed_at, clinical_status` |
| `research_candidates` | `source_digest, provider, condition_id, ordinal, candidate_id, label, relation, record_status, source_url, source_version, observed_at, metadata jsonb, content_sha256, review_required` |

`scf_clinical_review_dev`, 3 tables, keyed on `run_id`:

| Table | Columns |
|---|---|
| `conditions` | `run_id, id, name, publication_state, outgoing_count, ontology_status, candidate_count, candidate_ids jsonb, review_state, clinical_approval, content_sha256` |
| `pathways` | `run_id, source_id, target_id, rank, publication_state, nexus_classification, probability, citation_count, declared_verified, clinical_ref_count, clinical_declared_verified, pmid_count, findings jsonb, review_state, clinical_approval, content_sha256` |
| `runs` | `run_id, ontology_snapshot, catalog_digest, kb_digest, registry_digest, condition_count, pathway_count, reference_count, approval_state, created_at` |

`scf_tiger_lab`, the parity lab, carries no code columns at all: `conditions(snapshot, id, name, published)`, `terms(snapshot, term, condition_id)`, `edges(snapshot, source_id, target_id, rank)`.

Step 4 gap analysis. Already present, do not re-add:

| Plan Step 4 requirement | Existing home |
|---|---|
| Preserve stable SCF IDs | `catalogConditionSchema.id` and `conditionMappingSchema.id`, pattern `^[a-z0-9-]+$` |
| Coding system and code, MONDO | `scf_medical_ontology_dev.app_candidates.concept_id`, `.rule`, `.matched_term` |
| Release and source | `scf_medical_ontology_dev.releases.release_version` (`v2026-10-06`), `.source_sha256`, `.snapshot` |
| Licensing | `scripts/automation/fixtures/mondo-v2026-10-06/manifest.json` `attribution`, "MONDO Disease Ontology, CC BY 4.0, Monarch Initiative." |
| Mapping precision, automated tier | `app_audits.audit_status`, one of `UNIQUE_LEXICAL_CANDIDATE_REVIEW` 444, `AMBIGUOUS_LEXICAL_CANDIDATES` 51, `NO_EXACT_ONTOLOGY_MATCH` 324 |
| Many-to-many | `app_candidates.candidate_count` and `conditions.candidate_ids jsonb` already model one-to-N |
| VA rating references | `catalogConditionSchema.ratingSchedule[].citation`, for example "38 CFR 4.87", with `.note` and `.verified` |
| Relationship evidence | `sourceReferenceSchema`: citation, note, verificationScope, authorityCategory, propositionRole, sourceUrl, verified, sourceCheckedOn, sourceLocator, contentDigest |
| Reviewer decision, research tier | `review_state` and `clinical_approval` columns on `conditions`, `pathways`, `pathway_citation_audits`, and `research_candidates.review_required` |
| Content digests | `content_sha256` on all review tables; `catalogDigest`, `knowledgeBaseDigest`, `sourceRegistryDigest` on `runs` |

Genuinely missing, Step 4 should add only these:

1. Non-MONDO clinical code systems on the condition record: ICD-10-CM and SNOMED CT US Edition. Today these are reachable only indirectly through MONDO `xrefs` in the database, never on the Git-authored record, never in the application bundle, and never in `scf_tiger_lab`. Plan Step 17 needs ICD-10 and SNOMED for the Patient Health FHIR API, and Plan Step 4 cites CMS ICD-10 and the NLM SNOMED CT US Edition as sources.
2. `codingSystem`, `code`, `codeRelease` and `codeSource` as explicit authored fields, with a recorded terminology release and licence per code system. MONDO has this today; ICD-10 and SNOMED would not.
3. `mappingPrecision` as an authored, reviewer-asserted value, distinct from the automated lexical `audit_status`. Today `audit_status` is machine-derived lexical matching only, with `clinicalApproval: NOT_GRANTED` and `reviewState: HUMAN_IDENTITY_REVIEW_REQUIRED` on all 819 conditions.
4. `reviewerDecision`, reviewer identity and decision date on the terminology mapping itself. The existing `review_state` columns are workflow states, not decisions. Issue 683, "Human approval gate: verify and enroll first qualified clinical-evidence reviewer in Tiger DEV", and issue 688 are both still open, so no qualified reviewer is enrolled yet.
5. An unresolved-match disposition, as a first-class "no match, reviewed" state. Today `NO_EXACT_ONTOLOGY_MATCH`, 324 conditions, is an observation rather than a disposition.
6. FHIR resource IDs. Nothing exists. Plan Step 4 requires them kept distinct from clinical codes, VA rating references and relationship evidence, so all four must be separate fields.

Constraint for Step 4 scoping: every schema listed above is `.strict()`, so any new field is a hard parse failure until the Zod schema is updated. Affected schemas are `catalogConditionSchema`, `catalogFileSchema`, `conditionMappingSchema`, `suggestionSchema`, `sourceReferenceSchema`, `KbEdgeSchema` and `KbNodeMappingSchema`. Adding fields also changes `catalogDigest` and `knowledgeBaseDigest`, which produces a new `scf_clinical_review_dev.runs.run_id`, invalidating the `dcd66813...` literal hardcoded in eight scripts, and a new Tiger `snapshot`, requiring a re-seed of `scf_tiger_lab`. Step 4 cannot be scoped without also scoping that re-baseline.

## Consolidated blocker list for Phase 1 Step 1 sign-off

| ID | Blocker | Evidence | Action |
|---|---|---|---|
| B1 | The working tree is not the pinned baseline. Six unpublished promotions and the Batch 14 ledger are in flight. | Section 1.1 | Commit or stash, then declare which revision Step 3 pins |
| B2 | Generated application datasets were built from the dirty tree, not from `08bb2dcc` | Section 1.4, `publishedMappings: 256` | Regenerate from a clean checkout with `npm run build:client-corpus` and `npm run build:embedded-data`, then pin the three SHA-256 values |
| B3 | Tiger holds only snapshot `b24de5cf...` with 140 published; HEAD is `b28559f0...` with 250 | Section 1.6, 110 condition primary keys differ | Re-seed the fixture source, wait for the connector, re-verify. A write operation, out of scope for this pass |
| B4 | `scripts/automation/expanded_evidence_campaign.py:78` constant 227 is stale; the actual value is 337 | Sections 2.6 and 2.7 | Re-derive from the manifest, and add a promotion-PR regression check |
| B5 | Two further stale copies will fire next: `expanded-evidence-coverage.mjs:51` and `:32` | Section 2.8 | Fix in the same pull request as B4 |
| B6 | `scf_clinical_review_dev.runs` is frozen at `dcd66813...` from 2026-12-04, while CI now emits `5ec694f5...`; eight scripts hardcode the old run id | Sections 1.5 and 2.7 | Decide whether to re-apply the ledger to DEV, and record the decision |
| B7 | Issue 740 open after 13 consecutive failures. Issues 683, 688, 195 and 539 also open | Sections 2.3 and 3.3 | Issue 740 closes automatically on the first green run |
| B8 | Two distinct cohorts of 324 overlap in only 127 IDs | Section 2.10 | Track as separate queues in Step 3 and Step 4 |
| B9 | No terminology fields exist, all schemas are `.strict()`, and adding fields re-baselines digests, run ids and the Tiger snapshot | Section 3.3 | Scope Step 4 together with the re-baseline |

## Reproducibility

Everything above was produced read-only. The commands used:

```
git rev-parse HEAD
git status --porcelain=v1
git log --format='%H %ad %s' --date=short
gh run view 49454589137
gh run view 49454589137 --log-failed
gh run view 49454589137 --json databaseId,headSha,jobs
gh run list --workflow=tiger-dev-expanded-evidence.yml --limit 25
gh run list --commit 08bb2dcce2ed48d3d7448fa533d0608079123b58 --limit 30
gh api repos/richardparslow-commits/Secondary_Condition_Finder/commits/08bb2dcc.../status
shasum -a 256 public/kb/client-corpus.json
shasum -a 256 .data-bundle/embedded-data.generated.json .data-bundle/embedded-data.generated.ts
shasum -a 256 scripts/automation/fixtures/mondo-v2026-10-06/app_audits.csv
shasum -a 256 scripts/automation/fixtures/mondo-v2026-10-06/app_candidates.csv
tiger service list -o json
```

Coverage, cohort and campaign arithmetic used `computeMappingCoverage()` from `scripts/lib/kb-coverage.js`, plus independent Python re-implementations of `selection()` in `scripts/automation/expanded_evidence_campaign.py`, of `build()` in `scripts/lib/build-clinical-review-ledger.py`, and of the snapshot derivation in `scripts/test-tiger-catalog.mjs`. Historical revisions were read with `git cat-file --batch`; nothing was checked out, stashed or written.

Database access was `SELECT`-only through `getLabConnection()` and `executeLabSql()` in `scripts/lib/tiger-lab-client.mjs`, against `tm27sgdhai` and `lntiisvfhb`. No `--dev-write` flag was passed to any script.

Environment notes for reproducing: `node` is not on the default `PATH` in this shell. It is at `/Users/richardparslow/.nvm/versions/node/v22.23.2/bin/node` and `/Users/richardparslow/.nvm/versions/node/v24.16.0/bin/node`; `docs/tiger-cloud-catalog-tests.md` specifies Node 24 for the lab. The `vercel` CLI is not installed, so Vercel metadata came from the GitHub commit-status API. `psql` resolves to `/opt/homebrew/opt/libpq/bin/psql`, which is what `scripts/lib/tiger-lab-client.mjs:59` prefers.

## Recommended next actions

Step 1 completion:

1. Resolve B1, deciding the fate of the six uncommitted promotions and the Batch 14 ledger.
2. From a clean checkout of the chosen SHA, regenerate the client corpus and embedded bundle, then record the three SHA-256 values in a versioned baseline manifest, resolving B2.
3. Re-seed Tiger with `node scripts/test-tiger-catalog.mjs seed tm27sgdhai`, wait for the managed connector to copy the snapshot, then re-verify with `node scripts/test-tiger-catalog.mjs verify lntiisvfhb`, and record the new snapshot edition. Resolves B3, and requires explicit authorisation because it writes to DEV.
4. Author the versioned admission queue for new diagnoses. `scripts/catalog-identity-admission.ts` already exists as the admission path.

Step 2 completion:

5. One fix PR replacing the hardcoded 227 and 480 with values derived from the generated manifest, at all four sites: `scripts/automation/expanded_evidence_campaign.py:78` and `:81`, `scripts/automation/expanded-evidence-coverage.mjs:32` and `:51`.
6. Add a regression check that fails a promotion PR when it leaves a campaign scope constant stale. This is the actual defect class: six PRs merged, none touched the campaign.
7. Preserve the prior manifests and record the freeze-versus-advance decision. The evidence in section 2.9 supports advancing.
8. Obtain a passing run on the identified revision. Issue 740 then closes automatically.

Step 3 completion:

9. Generate the master queue, one row per SCF ID, with preferred name, aliases, body system, terminology status from `app_audits.audit_status`, relationship status, evidence and publication status, hold reason, reviewer and owner. All source data is mapped in sections 3.2 and 3.3. The two 324 cohorts must be separate columns and must never be merged.

Step 4 preparation:

10. Hand the gap list in section 3.3 to the terminology reviewer, with the `.strict()`-schema constraint and the digest, run-id and snapshot re-baseline made explicit in the scope.
