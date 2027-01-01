# Phase 3 Production Access Submission Checklist

Use this immediately before completing the VA API Platform production-access form. Gather all answers and URLs first; do not submit while any blocking item below is incomplete.

## Blocking submission gate

- [x] Issue #189 is closed with sanitized credentialed sandbox success evidence for VA Forms and Benefits Reference Data.

  This historical public-reference gate is complete and must not be relabelled missing, but it does not satisfy the account sandbox evidence gate for Option A. Record separate sanitized credentialed sandbox evidence for Veteran Verification v2 (`disability_rating_summary.read`) and Benefits Claims v1 (`claim.read`) before submission.
- [ ] The L-02 production account implementation is separately reviewed and approved; the package's production account configuration is an explicit draft, not implemented anywhere in source or `.env.example`, and production remains disabled.
- [ ] VA production OAuth client registration/grant exists separately for each service, with exact callback URLs and approved origins (`disability_rating_summary.read` only; `claim.read` only; one service per connection).
- [ ] Separate account sandbox evidence (or gated synthetic rehearsal where credentialed evidence is unavailable) is recorded without tokens, callback values, identity or records; synthetic fixtures are code evidence only and do not prove live integration.
- [ ] The live `/about`, `/privacy`, and `/terms` product-copy blocker is resolved by a separately approved change that is merged and deployed; current public copy still describes the sandbox-only baseline and the local draft is not merged or deployed.
- [ ] Hosted-use residuals #537/#538 are addressed, including the explicit review trigger for credentialed hosted account use; no hosted account credential is treated as approved by the completed sandbox work.
- [ ] Issue #195 is closed with recorded manual Section 508/accessibility evidence and any material findings remediated/retested.
- [ ] `docs/section508-manual-review-workbook.md` contains build-specific human evidence rather than automated-test substitutes.
- [ ] Truthful applicant/organization/business-model details are supplied.
- [ ] Final public URLs are rechecked against the deployed application.
- [ ] Final deployed-app rehearsal passes `docs/phase3-demo-script.md` with synthetic/non-sensitive data.
- [ ] The exact production `main` commit selected for submission has green repository CI.
- [ ] The same commit has a READY Vercel production deployment serving the canonical production alias.
- [ ] Production Runtime Readiness succeeded from that same successful `main` CI lineage.
- [ ] `SECURITY.md`, `docs/security-operations.md`, `docs/deployment-readiness.md`, and `docs/va-api-runtime-configuration.md` match the final production architecture.

## Historical production checkpoint — not current submission proof

The following repository-recorded checkpoint is historical; resolve and verify the exact final submission build instead of copying these values into current evidence:

- [x] `main` `193f26030b9b90b81c832c6a645f179717abf307` verified.
- [x] CI #797 succeeded on that exact commit, including real-browser E2E.
- [x] Vercel production deployment `dpl_BwX77rhfw5Bank2oRe3zjgYaykR6` is READY on that exact commit.
- [x] Canonical `https://secondary-condition-finder.vercel.app` served that deployment.
- [x] Production Runtime Readiness #156 succeeded on that exact lineage.
- [x] Production `/va-reference` returned HTTP 200 and clearly labeled local fallback while VA access remained disabled.

This checkpoint does not replace the separately recorded #189 sandbox evidence, does not satisfy #195, and is not a production grant or live VA production connectivity check.

## Applicant and organization information

Prepare truthful values for:

- [ ] US-based applicant/company confirmation, if required by the form.
- [ ] Company/organization legal name.
- [ ] Primary technical contact.
- [ ] Primary business/product contact.
- [ ] Notification email.
- [ ] Current operating/funding/business model.
- [ ] Explicit truthful statement about whether Veteran data is sold or monetized.

Do not infer or invent organization, revenue, compliance, or certification facts from repository code.

## Application information

- [ ] Application name: Secondary Condition Finder.
- [ ] Public product URL.
- [ ] Public `/about` URL.
- [ ] Public `/privacy` URL.
- [ ] Public `/terms` URL.
- [ ] Brief app description derived from `docs/phase3-production-access-package.md`.
- [ ] Primary users identified as Veterans researching/organizing their own disability-benefit claim preparation.
- [ ] Compatible browsers/devices supported by current deployed testing evidence.
- [ ] Veteran value statement prepared.

## APIs requested

Request only the owner-approved Option A account services, one service per connection:

- [ ] Veteran Verification v2 — read-only OAuth Authorization Code Grant with PKCE, scope `disability_rating_summary.read` only.
- [ ] Benefits Claims v1 — read-only OAuth Authorization Code Grant with PKCE, scope `claim.read` only.

State clearly that the production account path is not implemented on `main`, production remains disabled, and this request authorizes no write, upload, representative or health access. Each connection is separately registered and requires explicit Veteran self-service consent.

## APIs deliberately not requested

- [ ] Forms and Benefits Reference Data are retained local/public-reference fallback only, not requested. Issue #287 is **CLOSED / NOT PURSUED** and is not reopened.
- [ ] Restricted Benefits Claims (write/submission path), Benefits Intake, Benefits Documents, Veteran health APIs, representative access, demographic headers, uploads and all `.write` scopes are excluded.
- [ ] No user-supplied ICN, SSN, claim ID selector, representative headers, uploaded hospitals/records or medical-record lookup is supported.
- [ ] No VA Forms or Benefits Reference Data production key, credential or request is included; their routes remain labelled fallback.

## Veteran Verification v2 justification

- [ ] Explain `/va-account` self-service rating summary connection using S256 PKCE, state, nonce and browser binding.
- [ ] Explain that the signed-in Veteran is resolved from OAuth launch context, not an application-supplied ICN, and no representative headers are supported.
- [ ] Explain the minimal rating-summary display (combined rating, effective dates and rating records) with diagnosis text, ICNs and rating identifiers dropped from DTOs.
- [ ] State that data is read-only, not persisted or merged into the research workflow, and fails closed with no account-data fallback.
- [ ] Explain `disability_rating_summary.read` is the only requested scope and no `.write` scope is requested.

## Benefits Claims v1 justification

- [ ] Explain the separate `/va-account` claims connection using the same bounded OAuth/PKCE, consent, cookie, CSRF and revocation controls.
- [ ] Explain that existing claim statuses (type, filing date, status) are not confirmation of a submission made by this application.
- [ ] State that `claim.read` is the existing self-service claim-status read path, not restricted Claims, claim submission or document upload.
- [ ] State that the signed-in Veteran context resolves claims; no arbitrary identifier, representative header or restricted API client caller is added.
- [ ] State that account responses are not persisted, logged or merged into the research workflow.

## Retained public-reference fallback (not requested)

The following surfaces remain implemented for clearly labelled local fallback and are not requested in Option A; #287 remains closed.

- `/va-forms` and searchable `/va-forms/finder` retain public form metadata and safe local fallback.
- `/va-reference` `/disabilities` loads without user search parameters; browser filtering stays local after load.
- `/va-reference/service-branches` remains standardized administrative reference data.
- Per-result Secondary VA reference blocks remain administrative annotations only; selected condition names are not sent to VA for matching.
- Optional presumptive service-branch context remains browser-local and is not used by `matchPresumptives()`.
- Five-minute successful-response caching and explicit source/retrieval/cache status apply only to the retained public-reference adapter, not to account sessions.

## Algorithm-isolation answer

Be ready to state clearly:

- VA reference terminology does not change recommendation rank, evidence score, nexus reasoning, or clinical support.
- Secondary recommendations are computed independently before VA terminology annotation.
- VA terminology matching is normalized exact-name or explicitly curated alias matching only; no fuzzy matching is used.
- Service-branch reference context does not affect presumptive matching.
- A VA administrative term/reference ID does not establish diagnosis, service connection, eligibility, or rating.

## Credential storage and runtime answer

Describe the current server-only model, distinguishing the retained public-reference adapter from the sandbox-only account path and the non-implemented L-02 draft:

- `VA_API_ENV=sandbox|production` selects the intended upstream environment for the retained public-reference adapter only; it is not the production account contract.
- `VA_API_ENABLED=true` is the explicit environment-neutral activation flag.
- `VA_SANDBOX_ENABLED=true` remains the backward-compatible Phase 2 sandbox gate.
- Sandbox GitHub Actions secrets are configured as `VAFORMSSANDBOXAPIKEY` and `VABENEFITSREFERENCESANDBOXAPIKEY`; the workflow maps them to the internal runtime names `VA_FORMS_SANDBOX_API_KEY` and `VA_BENEFITS_REFERENCE_SANDBOX_API_KEY`.
- Production keys for the retained adapter are separate: `VA_FORMS_PRODUCTION_API_KEY` and `VA_BENEFITS_REFERENCE_PRODUCTION_API_KEY`; they are not requested and production remains disabled.
- Production mode remains disabled until VA grants production access for the applicable service and a separately authorized activation occurs.
- No VA key is stored in source control, exposed through `NEXT_PUBLIC_*`, logged, placed in URLs, or copied into artifacts.
- Vercel **Production** environment settings become active through a new production deployment.
- Research workflow state is browser-local and uses no workflow-session cookie; `/runtime-readiness` non-sensitively verifies only the legacy `WORKFLOW_SESSION_SECRET` crypto-readiness marker. It does not prove VA-account sandbox store configuration.
- Current `/va-account` is sandbox-only: `VA_ACCOUNT_SANDBOX_ENABLED=true`, `VA_ACCOUNT_ENV` must be exactly `sandbox`, separate sandbox ratings/claims client ids and auth methods, an independent `VA_ACCOUNT_SESSION_SECRET`, and a separate sandbox account-session store. Production account access is not implemented on `main`.

Proposed L-02 production account names (**draft only; not implemented**, absent from source and `.env.example`; do not configure before separate approval):

- `VA_ACCOUNT_PRODUCTION_ENABLED` (default disabled, fail-closed)
- `VA_ACCOUNT_ENV=production`
- `VA_ACCOUNT_PRODUCTION_SESSION_SECRET`
- `VA_ACCOUNT_PRODUCTION_RATINGS_CLIENT_ID`
- `VA_ACCOUNT_PRODUCTION_RATINGS_AUTH_METHOD`
- `VA_ACCOUNT_PRODUCTION_RATINGS_CLIENT_SECRET` (only when the issued registration requires `client_secret_basic`)
- `VA_ACCOUNT_PRODUCTION_CLAIMS_CLIENT_ID`
- `VA_ACCOUNT_PRODUCTION_CLAIMS_AUTH_METHOD`
- `VA_ACCOUNT_PRODUCTION_CLAIMS_CLIENT_SECRET` (only when the issued registration requires `client_secret_basic`)
- `VA_ACCOUNT_PRODUCTION_STORE_URL`
- `VA_ACCOUNT_PRODUCTION_STORE_TOKEN`
- Dedicated production session namespace `va:account:production:`; consent `consent=production-read-only`; separate per-service registrations and values from sandbox.
- L-02 is not implemented and creates no production credential, endpoint, consent or activation claim. Current sandbox values remain separate and must never be reused for production.

## PII/PHI and data-handling answer

State only implemented behavior (and label the production target as not implemented):

- For the approved Option A account services, the signed-in Veteran context resolves the rating summary and existing claim statuses; no user-supplied ICN, SSN, claim ID selector, representative headers or uploaded records are supported, and account responses are not persisted, logged or merged into the research workflow.
- The account path uses a 30-minute absolute session lifetime, opaque HttpOnly cookies, encrypted token storage with an independent secret, verified ID tokens, and minimal DTOs that drop ICNs, claim/rating identifiers and diagnosis text.
- Account GETs are no-store, redirect-denied, four-second per-attempt, byte/item/text capped and schema validated; there is no account-data fallback and failures do not substitute local data.
- Credentialed hosted account use is not approved by sandbox completion; hosted callback/retention residuals #537/#538 remain a review trigger and current sandbox evidence is local/synthetic only.
- Retained public-reference fallback VA calls require no Veteran-specific PII/PHI; Forms Finder sends only public form lookup text; `/disabilities` and service-branch list requests require no user-specific matching parameter and browser filtering stays local.
- Health/disability/service-history workflow state is kept out of URLs; workflow state uses versioned, schema-bounded, tab-scoped browser records; retired workflow cookies are tombstoned if a stale copy is presented.
- Optional evidence ingestion is browser-local and raw selected document bytes/text are not intentionally sent to application server state.
- Operational workflow/recommendation events include allowlisted action/status/route/count/duration fields and are emitted to platform logs; client error boundaries and optional LangSmith failures use fixed content-free messages; verify deployed trace settings and host retention/access rather than claiming no event logging.
- VA adapter observations omit credentials, query values, response bodies, and workflow selections.
- Successful retained public-reference response views are cached for five minutes, including lookup parameters echoed inside cache values; hashing keys does not anonymize those values; account sessions do not use this cache.
- Shared reference status exposes only source/environment/retrieval/cache state.

## Reliability and rate-limit answer

- [ ] State default 4-second per-attempt timeout.
- [ ] State at most three attempts for public-reference network/timeout and HTTP 503/504 failures, with bounded backoff/jitter.
- [ ] State that HTTP 429/500 returns fallback without an immediate retry, and state the single exception: an upstream that explicitly authorizes retrying at once (Retry-After of 0, or an already-past HTTP-date) is retried once in the same request after the minimum backoff delay. Do not claim faithful fleet Retry-After handling until the audited circuit/coordination defects are repaired.
- [ ] Identify the separate read-only sandbox account transport: one bounded attempt, no background polling, no account-data fallback.
- [ ] State one read per two seconds per service/client and a four-second per-attempt account deadline, with no retries/background polling.
- [ ] State the production account transport/path is not implemented on `main`; L-02 draft limits remain fail-closed and separate from the public-reference retry policy.
- [ ] State invalid payloads fail closed.
- [ ] State no background polling/bulk synchronization is implemented.
- [ ] Explain shared five-minute successful-response caching.
- [ ] Explain local fallback after bounded failure.

## Security safeguards answer

Include:

- HTTPS-only VA endpoints;
- service-specific server-only credentials;
- versioned, schema-bounded, tab-scoped browser workflow records; retired workflow cookies are tombstoned if stale copies are presented;
- privacy-sensitive state excluded from URLs;
- source-restrictive production CSP and route-wide security headers;
- read-only active CI permissions and immutable action pins where applicable;
- dependency audit plus full lint/typecheck/test/build/browser gate;
- browser-local evidence resource ceilings;
- exact-commit Vercel deployment-status verification and canonical-alias convergence;
- non-sensitive runtime crypto verification through `/runtime-readiness`;
- private vulnerability reporting and operational incident handling;
- account-specific S256 PKCE, random state/nonce/handles, one-use five-minute transactions, exact same-origin/canonical-origin and CSRF checks, HttpOnly/SameSite cookies, fixed official endpoints with no arbitrary return-to or host override, bounded JWKS verification, token encryption with a separate secret, atomic refresh compare-and-swap, logout-race protection, schema validation and code-controlled notices;
- no production account endpoint, key or issuer override exists on `main`, and no representative access, upload, mutation or `.write` route exists;
- credentialed hosted account use remains gated by the #537/#538 hosted callback/log retention review.

## Accessibility / Section 508

Automated/browser regression safeguards are positive evidence but are not a conformance determination.

**Automated corroboration behind the manual review (updated 2026-10-15).** The evidence that supports the #195 session — and that must not be used in place of it — is now broader than it was, because the real-browser gate `e2e/a11y-contrast.mjs` runs axe's `color-contrast` rule **and** WCAG 1.4.1 `link-in-text-block` across all 26 shipped routes, with the blocking bar unchanged at critical/serious, and because that second rule's first run found and closed a real Level A defect: links inside text blocks were distinguished by colour alone on `/secondary` (2.66:1 against the surrounding text) and `/privacy/request` (1.12:1 against the paragraph one of them sits in, 2.66:1 for another). A local real-browser sweep over the same routes additionally remediated three findings machine-checkable outside jsdom — the layout cross-link strip sitting outside any landmark (`region`), two unnamed `aside` landmarks per two-column step (`landmark-unique`), and `aria-label` on the workflow-progress `div`, where the generic role prohibits it and the label reached nobody (`aria-prohibited-attr`). Measured both ways: with the fixes the gate exits 0 (26/26 routes, 0 axe violations each), and removing only the stylesheet rule makes it exit 1 on `/secondary` with `[serious] link-in-text-block`; the full suite passes 380 files / 3722 tests.

**This does not tick the Section 508 line, and no box above changes because of it.** Every item under this heading still requires the identified-build human session: keyboard-only operation, NVDA/VoiceOver, real 200% zoom/reflow, a real Windows forced-colours/high-contrast session, and the interaction-dependent states automation cannot reach. Issue #195 remains open, its workbook rows all remain `NOT TESTED`, and no tester, session date or sign-off exists. What has changed is only that a human tester now starts from a build where the automated half of the matrix is clean, corroborated in a browser rather than asserted from source.

Before answering VA's accessibility question:

- [ ] Complete issue #195 against the exact deployed Vercel build using synthetic/non-sensitive data.
- [ ] Record the session identity and every required result in `docs/section508-manual-review-workbook.md`.
- [ ] Record keyboard-only operation, form/error behavior, NVDA, VoiceOver, 200% zoom/reflow, contrast, and forced-colors/high-contrast evidence.
- [ ] Include the evidence-upload/review workflow using synthetic PDF, DOCX, and text documents only.
- [ ] Cover `/va-account` consent checkbox, keyboard focus order, service connection/status notices, failure states and disconnect controls on the identified build, using synthetic/sandbox test data only.
- [ ] Cover retained `/va-forms/finder` and `/va-reference/service-branches` fallback surfaces in addition to the core route/workflow matrix.
- [ ] Remediate and retest material findings against an identified build.
- [ ] Update `docs/accessibility-audit.md` from the completed human evidence.
- [ ] Answer only from the completed evidence record.

## Demo package

- [ ] Presenter has `docs/phase3-demo-script.md`.
- [ ] Demo uses synthetic/sample data only.
- [ ] No API key appears in screen sharing, developer tools, terminal output, logs, screenshots, or artifacts.
- [ ] Presenter can explain retained source/environment/cache status and local fallback without presenting it as an Option A production service.
- [ ] Presenter can explain the per-result VA reference block and why it does not affect recommendation scoring.
- [ ] Presenter can explain structured service-branch context and why it does not affect presumptive matching.
- [ ] Presenter can explain why the two Option A read-only account APIs are requested, one service per connection, and why Forms/Benefits Reference Data, restricted Claims, Intake, Documents, health, representatives, uploads and `.write` are excluded.
- [ ] Presenter labels `/va-account` as sandbox rehearsal using synthetic or sandbox test data only, never a real Veteran account, and does not present it as production connectivity.
- [ ] Presenter can explain the account data limits (30-minute absolute session, one read per two seconds, no account-data fallback, no persistence or workflow merge) and the pending #195/#537/#538 and live-copy blockers.

## Final review

- [ ] Product description matches `/about` and actual product behavior; the live `/about`, `/privacy`, and `/terms` sandbox-only baseline blocker is resolved by a separately approved merged and deployed change.
- [ ] Data-handling statements match `/privacy` and actual implementation, including approved Option A account wording once live copy is corrected.
- [ ] Legal/medical scope matches `/terms`.
- [ ] API scope matches `docs/va-api-access-strategy.md` (2026-12-31 amendment) and the current sandbox-only implemented routes.
- [ ] Runtime/credential description distinguishes the retained public-reference adapter (`docs/va-api-runtime-configuration.md`) from the L-02 production account configuration draft, which is not implemented on `main`.
- [x] #189 is closed only with objective sanitized credentialed evidence; its historical public-reference evidence is distinct from account sandbox evidence.
- [ ] Account sandbox evidence, VA production registration/grant and the L-02 implementation approvals are recorded before submission.
- [ ] #195 is closed only with objective manual accessibility evidence recorded in the workbook, including `/va-account`.
- [x] Issue #287 is closed: the VA public-reference production transition was recorded as not pursued on 2026-10-15, and no VA production grant or live production connectivity is claimed.
- [ ] Hosted-use residuals #537/#538 and the live product-copy blocker are resolved or explicitly held; no unsupported business, accessibility, security-certification, regulatory-compliance, or production-access claim is included.
