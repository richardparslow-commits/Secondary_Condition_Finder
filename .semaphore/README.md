# Supplemental Semaphore CI

This is independent of GitHub Actions. Do not make Semaphore a required check or use it for deployment. All project event triggers must remain disabled until a separate review approves a selective PR-only rule. Never enable fork runs, organization/project secret sharing, scheduled tasks, paid overages, or production deployment.

## Start a pilot

From the project Tasks page create a **manual-only** task (no schedule), choose the trusted feature branch and `.semaphore/semaphore.yml`, then Run now. Keep manual commit-status reporting enabled. Verify the checked-out commit against GitHub and the job environment artifact. Do not run the old `setup-semaphore` Docker sample. Use the manual promotion buttons only after the pilot is green and the remaining free balance is checked.

The pilot runs typecheck, ESLint, KB validation, doc-lint and README snapshot verification. The three optional promotions run the offline unit/reproducibility gates, regulatory/security/privacy checks, and local synthetic browser/accessibility checks respectively. They have independent limits and are never automatically promoted. The full suite uses the existing package test split and the offline reproducibility commands from GitHub CI; the browser runs a subset of the existing GitHub browser gates. GitHub remains authoritative for deployment and all required checks.

## Reproducibility and safety

The runner is f1-standard-2 on Ubuntu 24.04. Node 22.24.0 and npm 10.9.9 match the observed main GitHub Actions verify job. Every job runs npm ci from the committed lockfile, including the existing postinstall generation; only content-addressed npm tarballs are cached with a lockfile/toolchain key. Never cache node_modules, environment files, logs, credentials or generated application artifacts. A cache miss does not waive npm ci. Tests use repository fixtures and public data, never production credentials or real veteran data.

## Troubleshooting and rollback

A failed command terminates the job; inspect its log and exact SHA. A mismatch in software versions, checkout, install or artifact upload is a failure, not a reason to bypass an assertion. Check the free balance before rerunning and measure actual runner minutes and billing delta before promoting the other stages (job limits: 15, 25, 15, 25 minutes). If the free-only arrangement becomes uncertain, do not run. Revert/remove the feature configuration through a reviewed PR if unwanted, and leave the project event triggers off. Do not alter GitHub rulesets, existing workflows or Vercel settings.

Pilot and promotion results are not claimed until observed on Semaphore. A green pilot is not a green optional promotion; each must be checked separately.
