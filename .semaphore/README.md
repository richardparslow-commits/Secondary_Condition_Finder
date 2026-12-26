# Semaphore primary CI candidate — not yet authoritative

This branch proposes a single aggregate pipeline, **SCF primary verification**, with nine mandatory blocks. No manual promotion can make a partial pass look like full CI. Every job verifies the exact SHA, installs the pinned lockfile on Ubuntu 24.04 / f1-standard-2 / Node 22.24.0 / npm 10.9.9, and fails on nonzero status. No secrets, real veteran data, deployment, or live research writes. The synthetic privacy sentinel runs on every candidate instead of conditionally skipping. Keep the existing supplemental promotion files for history and rollback.

## Migration gates

1. With the project currently event-disabled, run an isolated candidate manually. Confirm all nine jobs pass and GitHub reports the exact commit with authenticated Semaphore provenance. Run a deliberately failing sibling commit and confirm a red aggregate context; never merge that branch.
2. Enable first-party PR events only after verifying provider settings, source authentication, cancellation/deduplication, no forks and no schedules. Test an automatic PR event and confirm the exact head SHA and context. A fork PR without a trusted run must remain blocked, not silently pass.
3. Audit branch-rule source selection. Main ruleset 20881942 requires Actions verify and verify-doc-lint; research-dev ruleset 26987864 also requires gitleaks, SAST, a11y-508-gate and verify-regulatory-intelligence. Preserve all review and branch rules, including research-dev strict updates. No 'any source' checks. Require the authenticated aggregate context only after verification and explicit owner approval. Retain independent security and review checks until safe equivalent coverage is demonstrated.
4. Do not disable CI wholesale: its main push governance checks explicitly require verify, and Production Runtime Readiness and ClickUp escalation depend on its workflow_run event. Preserve or separately migrate these functions with equivalent review and security before any retirement. Do not modify Vercel or deployment configurations. Retain scheduled, secret-bearing, live research, notification, and dependency review workflows independently. No paid overages.
5. After approval and green check parity, change only reviewed branch rules; keep Actions workflow files. Test on an isolated PR; no bypass or test merge without approval.

## Rollback

Stop Semaphore automatic triggers; restore known original GitHub Actions required checks with GitHub Actions source on both rulesets; re-enable any selectively disabled workflows and verify required checks on a new PR. Keep original rules and review settings, Vercel, production lineage, and independent security unchanged. If GitHub capacity is exhausted, leave merge blocked rather than bypassing checks. Revert this configuration through a reviewed PR if necessary; never force push protected branches.
