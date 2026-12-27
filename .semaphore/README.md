# Research DEV Semaphore candidate — local preflight only

Based on the exact PR #799 nine-block pipeline, adapted to the current research-dev lineage (58e3baafb937ece34b3fae248814f731cfe4eb1e). This isolated candidate changes only the independent SAST PR trigger in GitHub Actions; no required checks or deployments are changed. It intentionally retains branch-appropriate ontology provenance and DEV review queue gates alongside the medical-reference, ontology, clinical-review and directional offline contracts. The six main-only ingestion scripts and other main-only entrypoints are absent on this branch; do not treat their absence as a passing test. Any future main integration requires rechecking this inventory and extending coverage accordingly.

Before cutover: verify all nine blocks on an automatic positive PR and an isolated negative PR, authenticate the exact-head status to Semaphore App 4187, compare against all existing research-dev Actions results, retain independent gitleaks and SAST, preserve strict updating and other rules, and check free credits. Never merge a negative control or remove a required check on the basis of this local preview.

The independently required Semgrep Actions workflow must not be filtered by PR paths on research-dev: a configuration-only PR otherwise never receives its mandatory SAST context. The candidate updates only that trigger, retaining the exact scanner, required context, scheduled/manual events and all scanner commands.

<!-- Disposable Research DEV enforcement control; DO NOT MERGE. -->
