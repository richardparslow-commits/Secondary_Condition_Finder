# Phase 3 Production Access Package

## Package status

**Draft for VA production-access review. Do not submit yet.**

This package now targets the owner-approved **Option A** first production request: production OAuth Authorization Code Grant with PKCE for **Veteran Verification v2** (`disability_rating_summary.read`) and **Benefits Claims v1** (`claim.read`), one service per connection, for Veteran self-service read-only access. Forms and Benefits Reference Data are retained local/public-reference surfaces and are no longer requested; #287 remains closed as not pursued and is not reopened. The production account path is not implemented on `main`, production remains disabled, and this draft authorizes no submission, credential registration or activation. See [sandbox account setup and P0 gates](va-account-sandbox.md).

**Scope relevant to this submission (verified against source):**

- **VA Account sandbox implementation (OAuth 2.0 Authorization Code Grant with PKCE):** the two separately registered Option A connections, one service per connection, use `disability_rating_summary.read` (rating summary) and `claim.read` (existing claim status). For these services the authorization request assembles only `openid offline_access ${service scope}` (`src/lib/va/account/oauth.ts`); it requests no `profile`, `email`, or `benefits.claims.read` scope, and the token validator hard-refuses any access token carrying a `.write` scope or missing `openid` as least-privilege evidence. Separately gated expanded health sandbox services are not part of this submission; their token validator permits `profile`. Current code is sandbox-only; the Option A production path is a documented target, not shipped production behavior.
- **Retained public-reference fallback (not requested):** VA Forms Finder (`va_forms`) and Benefits Reference Data (`benefits-reference-data`) remain implemented as clearly labelled local-fallback/bounded public-reference surfaces. They are outside the Option A request, and #287 is closed as not pursued rather than reopened.

**Future phase — not requested in this submission:** the restricted Claims/Intake HTTP client (`src/lib/va/api-client.ts`) is pre-built groundwork with no production caller (its only importers are its own test suites). It is retained deliberately for a separately designed, separately requested future phase; it is not a delivered integration and is not part of this request. The requested `claim.read` scope is the already-wired read-only self-service claim-status path, not restricted Claims or Intake.

Submission remains blocked by external, implementation, evidence and final gates:

1. The production account path is not implemented on `main`; the L-02 configuration in this package is an explicit draft, not implemented anywhere in source or `.env.example`, and production remains disabled.
2. VA production client registration and grant for both services, plus account sandbox evidence separate from the historical public-reference evidence recorded for closed issue #189 (do not relabel that completed public gate as missing; it does not satisfy account sandbox proof).
3. Manual deployed-app Section 508/accessibility evidence in issue #195, including `/va-account` (keyboard, screen-reader, zoom/reflow, contrast and forced-colors coverage).
4. Hosted-use residual gates #537/#538 and the live product-copy blocker below: credentialed hosted account use requires review, and the code's `VA_ACCOUNT_ENV` remains sandbox-only until a separately reviewed production implementation.
5. Truthful applicant/organization/business information, final absolute public URL verification, final 30–60 minute deployed-app rehearsal, and fresh exact-commit CI, Vercel production deployment, alias convergence and Production Runtime Readiness immediately before submission.

### Historical production checkpoint — not current submission proof

The following repository-recorded checkpoint predates the October 4 audit and is not independently reverified by that audit:

- `main`: `193f26030b9b90b81c832c6a645f179717abf307`
- CI #797: success on that exact commit, including real-browser E2E
- Vercel production deployment: `dpl_BwX77rhfw5Bank2oRe3zjgYaykR6` — READY for that exact commit
- canonical production alias: serving that deployment
- Production Runtime Readiness #156: success on the same exact lineage
- production `/va-reference`: HTTP 200 with clearly labeled local fallback because VA access is disabled

Resolve the exact deployed build identity and fresh CI/runtime evidence before submission. This historical fallback checkpoint is not a VA production grant or live VA production connectivity proof.

## Product description

Secondary Condition Finder is a claim-preparation research and organization tool for Veterans. It helps users distinguish secondary-service-connection and presumptive-service-connection research paths, organize diagnosed/service-connected conditions, review possible secondary conditions to explore, identify evidence gaps, analyze supported documents locally in the browser, and consult bounded public VA administrative reference information.

The application does **not** diagnose medical conditions, determine benefit eligibility, calculate or promise ratings, submit claims, or provide legal representation.

## Primary end users

The initial production use case is intentionally narrow: **Veterans acting for themselves**, using their own VA account for read-only self-service access after explicit OAuth consent. Representatives, accredited agents, attorneys, claims agents and other third parties are not supported; no representative authorization or demographic headers are requested. Core research workflows remain usable by people who do not connect an account.

## First production use case

A Veteran can:

1. Explore secondary or presumptive claim-preparation concepts using the local knowledge base, with no account required.
2. Review rationale, evidence gaps, and source references without the app making an eligibility or medical determination.
3. Optionally analyze supported medical-evidence documents locally in the browser without raw document upload to the application server.
4. Separate to the account path, connect one VA service at a time after consent to view a minimal read-only rating summary (`disability_rating_summary.read`) and existing claim statuses (`claim.read`), then disconnect.
5. Continue to VA or an accredited representative for filing, representation, official adjudication, submission or upload; this application provides no `.write` path.

The account data returned is displayed only for the connected self-service session and is not persisted or merged into the research workflow. Retained public-reference fallbacks are supporting administrative surfaces outside the approved request; core recommendation, evidence-review, and presumptive workflows remain functional without VA API availability.

## Production APIs requested

The approved Option A request contains **two read-only account services only**, with **one service per connection**. Each service requires a separately registered VA OAuth application/client and explicit user consent. Current `main` proves only the sandbox implementation; production access is not implemented and is not claimed.

### 1. Veteran Verification v2 — read-only account access

**Requested access:** production OAuth Authorization Code Grant with PKCE for the single scope `disability_rating_summary.read`, for a Veteran acting for themselves.

**Implemented value (sandbox-only on `main`):**

- `/va-account` presents a separately labelled sandbox connection for the rating summary; disabled or unconfigured states fail closed and show no mock "live" data.
- The authorization request uses S256 PKCE, state, nonce and browser binding; the signed-in Veteran is resolved from the OAuth launch context, not from an application-supplied ICN.
- The displayed rating summary is a minimal DTO (combined rating, effective dates and service-connected rating records), with diagnosis text, ICNs and rating identifiers dropped from display DTOs.
- Connect and disconnect controls are self-service, keyboard-operable and per-service; disconnect clears the application connection but does not sign the Veteran out of VA.
- Production endpoint, issuer, key and session behavior for this service does not exist on `main`; the target configuration is the non-implemented L-02 draft below.

**Why necessary:** a Veteran reviewing their own rating summary can check the service-connected ratings context they would discuss with VA or an accredited representative, without the app providing a rating determination or requiring a representative, bulk claims, health records or write access.

**Data received and handling:** the response is fetched by a fixed GET from the VA API using the OAuth token's signed-in Veteran context. No user-supplied ICN, SSN or arbitrary identifier is accepted; no representative headers are supported. Account data is not persisted, logged, substituted with local knowledge-base data or merged into the research workflow.

### 2. Benefits Claims v1 — read-only account access

**Requested access:** production OAuth Authorization Code Grant with PKCE for the single scope `claim.read`, for a Veteran acting for themselves.

**Implemented value (sandbox-only on `main`):**

- `/va-account` presents a separate claims connection using the same bounded OAuth/PKCE, cookie, CSRF, consent and revocation controls.
- Existing claim statuses display type, filing date and status, with an on-page statement that these are existing statuses and not confirmation of a submission made by this application.
- The read is a fixed GET against the self-service claims path; it does not call the restricted Claims API client or any upload route.
- Production endpoint, issuer, key and session behavior for this service does not exist on `main`; the target configuration is the non-implemented L-02 draft below.

**Why necessary:** a Veteran can review their own existing claim statuses in the same bounded self-service context, without requesting restricted bulk claims, claim submission, document upload, representative access or `.write` scopes.

**Data received and handling:** the token's signed-in Veteran context resolves existing claims; no user-supplied ICN, SSN, claim ID selector or representative headers are accepted. Account responses are not persisted, logged, substituted or merged into the research workflow. Disconnect clears the application connection and attempts token revocation; no `claim.read` authorizes writing.

## Administrative-reference guardrail

VA reference data is deliberately separated from medical/evidence decision logic:

- secondary recommendations are computed independently before VA terminology annotation;
- VA terminology does not change evidence strength, recommendation rank, or nexus reasoning;
- terminology matching uses normalized exact names or explicitly curated aliases only, not fuzzy matching;
- `matchPresumptives()` does not consume service-branch reference context;
- a VA reference match is not presented as diagnosis, service connection, eligibility, or rating evidence.

## APIs deliberately not requested

The Option A request excludes every API outside the two scopes above. In particular:

- **VA Forms API (`va_forms`) and Benefits Reference Data API (`benefits-reference-data`)** — retained local/public-reference fallback only, not requested. Issue #287 was closed on 2026-10-15 as **CLOSED / NOT PURSUED**; this package does not reopen #287 and claims no public-reference production grant, live production connectivity or credential.
- **Restricted Benefits Claims (write/submission path)** — excluded and explicitly labelled *Future phase — not requested in this submission*. This excludes the restricted Benefits Claims surface; the restricted Claims client remains pre-built groundwork with no production caller and is not requested. The requested `claim.read` scope is a different, already-wired, read-only self-service claim-status path. No claim submission is included.
- **Benefits Intake (document upload)** — excluded and not implemented anywhere in the codebase (grep for intake-document upload identifiers returns no application code). There is deliberately nothing to relabel here: no upload endpoint, no signed-location handling, no upload API machinery exists in this submission.
- **Benefits Documents** — excluded; no document download, list, upload or metadata route is requested, and no document API caller exists on `main`.
- **Veteran health APIs** — excluded; no health, medical-record or treatment-history scope is requested, and no health API caller exists on `main`.
- **Representative access, demographic headers, arbitrary Veteran identifiers and uploads** — excluded; no representative access is requested. The app is self-service only, accepts no representative headers and no user-supplied ICN, SSN, claim ID selector, medical records or uploaded VA records. No representative or upload route exists on `main`.
- **Every `.write` scope** — excluded. The only requested scopes are `disability_rating_summary.read` and `claim.read`; the OAuth token validator hard-refuses any access token carrying a `.write` scope.

## Runtime configuration and credential handling

The retained public-reference adapter contract is documented in `docs/va-api-runtime-configuration.md`; that document is not the production account contract. The account runbook in [va-account-sandbox.md](va-account-sandbox.md) remains the sandbox runbook and requires `VA_ACCOUNT_ENV` to be exactly `sandbox`.

Safe default: VA network access is disabled and both account services are disabled by default. Production account access is not implemented on `main`.

Retained public-reference environment controls (not requested for Option A):

- `VA_API_ENV=sandbox|production`
- `VA_API_ENABLED=true` for environment-neutral activation
- `VA_SANDBOX_ENABLED=true` retained only as the backward-compatible Phase 2 sandbox-enable path

Retained public-reference sandbox credentials:

- `VA_FORMS_SANDBOX_API_KEY`
- `VA_BENEFITS_REFERENCE_SANDBOX_API_KEY`

Retained public-reference production credentials:

- `VA_FORMS_PRODUCTION_API_KEY`
- `VA_BENEFITS_REFERENCE_PRODUCTION_API_KEY`

Production mode for the retained public-reference adapter must remain disabled; merely setting `VA_API_ENV=production` does not activate traffic, and no public-reference production grant or credential is requested. Issue #287 remains closed as not pursued.

Credentials are stored only in the hosting platform's protected server environment, never in source control, browser-exposed variables, logs, URLs, screenshots, or artifacts. The current production host is Vercel and runtime values are configured in its **Production** environment.

### Proposed production account configuration (L-02 draft; not implemented)

This subsection records the exact **L-02 draft** configuration names for a future production account implementation. It is **not implemented** in `src/`, is absent from `.env.example`, and must not be installed in any hosted environment. Current `main` remains sandbox-only and production remains disabled until a separately reviewed implementation, VA registration/grant, evidence, hosted-use review and explicit activation decision.

Proposed server-only production names:

- `VA_ACCOUNT_PRODUCTION_ENABLED` — separate production opt-in, default disabled and fail-closed.
- `VA_ACCOUNT_ENV=production` — explicit production account mode; the current sandbox-only runbook still rejects this value and requires `VA_ACCOUNT_ENV` to be exactly `sandbox`.
- `VA_ACCOUNT_PRODUCTION_SESSION_SECRET` — independent random production session-encryption secret, separate from sandbox.
- `VA_ACCOUNT_PRODUCTION_RATINGS_CLIENT_ID` — separately registered Veteran Verification v2 production OAuth client id.
- `VA_ACCOUNT_PRODUCTION_RATINGS_AUTH_METHOD` — exact VA-issued client authentication method (`none` for registered public PKCE client or `client_secret_basic`); do not guess.
- `VA_ACCOUNT_PRODUCTION_RATINGS_CLIENT_SECRET` — required only when the issued ratings registration uses `client_secret_basic`; supplying a secret with `none` must fail closed.
- `VA_ACCOUNT_PRODUCTION_CLAIMS_CLIENT_ID` — separately registered Benefits Claims v1 production OAuth client id.
- `VA_ACCOUNT_PRODUCTION_CLAIMS_AUTH_METHOD` — exact VA-issued client authentication method; do not guess.
- `VA_ACCOUNT_PRODUCTION_CLAIMS_CLIENT_SECRET` — required only when the issued claims registration uses `client_secret_basic`; supplying a secret with `none` must fail closed.
- `VA_ACCOUNT_PRODUCTION_STORE_URL` — dedicated HTTPS Redis-REST account-session store URL, separate from the sandbox and public-reference stores.
- `VA_ACCOUNT_PRODUCTION_STORE_TOKEN` — server-only credential for that dedicated store; separate from all sandbox and public-reference credentials.

Proposed production boundaries:

- Session store namespace: `va:account:production:`; fail closed on missing, partial, ambiguous or mismatched configuration, and never reuse sandbox values or the public-reference cache.
- Consent token: `consent=production-read-only`; only the signed-in Veteran acting for themselves, one service per connection, no representative access or headers.
- Client registrations are separate per service; callback URLs and approved origins must exactly match the issued production registrations.
- The two production scopes remain only `disability_rating_summary.read` and `claim.read`; no `.write`, health, Intake, Documents, upload, representative or public-reference credential is added.
- No production secret is requested, generated, committed or placed in `.env.example` by this draft; no `NEXT_PUBLIC_*` account credential is permitted.
- L-02 implementation approvals and activation test cases remain separately required; this package does not claim that any of these names is live.

## Data handling summary

### Workflow state

Secondary and presumptive workflow state is stored in versioned, schema-bounded, tab-scoped browser `sessionStorage` records; no workflow cookie is set and private context is not sent to the server. Legacy workflow cookies are tombstoned at the edge if a stale browser presents them. Sensitive workflow values are not propagated through query strings.

### Browser-local evidence analysis

Supported PDF, DOCX, and text evidence processing occurs locally in the browser. Raw selected document bytes/text are not intentionally sent to application server state, URLs, cookies, telemetry, logs, or user accounts. Temporary excerpt objects are tab-scoped.

Current resource ceilings include 20 MB/file, 10 files/batch, 50 MB accepted bytes/batch, 300 PDF pages/source, 500,000 extracted/pasted characters/source, and 10 retained source analyses/browser tab.

### Application logging and VA observations

The application emits allowlisted operational workflow/recommendation events (action, route, status, counts and duration) to server logs. Host retention and exception sanitation require review; do not claim that event logging is absent.

VA adapter observations are limited to request ID, service, endpoint path, attempt, outcome/status, and duration. They exclude credentials, query values, response bodies, and workflow selections.

### Reference caching/status

The retained public-reference fallback uses a bounded five-minute successful-response cache for Forms search, disability terminology and service branches. User-facing status may expose only source label, environment, last successful retrieval time, and cache hit/miss state. Local fallback is not retained as a successful VA cache entry. Account sessions do not use this cache.

### Account data handling (sandbox behavior; production target)

- The account path uses a 30-minute absolute session lifetime (not sliding), encrypted/authenticated server-side token storage with an independent encryption secret, opaque HttpOnly/SameSite cookies, one-use transaction state and S256 PKCE; browser cookies contain no token, JWT or Veteran identifier.
- ID tokens are cryptographically verified (RS256, issuer, audience, subject, expiry, issued-at, nonce and authorized-party semantics) with bounded JWKS; unverified JWT decoding is not identity.
- Fixed GETs are no-store, redirect-denied, four-second per-attempt deadline including body read, byte/item/text capped and schema validated. Minimal display DTOs drop ICNs, claim/rating identifiers and diagnosis text.
- No user-supplied ICN, SSN, claim ID selector, representative headers, uploaded records or medical-record lookup is supported; account data is not persisted, logged, returned in errors or substituted with local knowledge-base data.
- One bounded read attempt per service with no retries/background polling; conservative atomic per-service/client pacing permits one read per two seconds and 429 records a bounded retry-not-before deadline without holding a request open.
- There is no account-data fallback: a failed, invalid or unavailable account response shows an unavailable state and does not substitute local data or another source. Disconnect clears the application session and attempts provider revocation; provider revocation failure is reported distinctly and does not claim credential success.
- Account responses are not merged into the research workflow or shared with the retained public-reference cache.
- Credentialed hosted account use is not approved by the completed sandbox work: hosted callback query logging and retention/access residuals (#537/#538) remain an explicit external gate and trigger for review before any hosted credentialed account deployment. The current sandbox runbook is local/synthetic only absent that review.

## Reliability, rate limiting, and failures

The adapter uses bounded behavior:

- default per-attempt timeout: 4 seconds (`VA_API_TIMEOUT_MS`, capped by `VA_API_MAX_TIMEOUT_MS`; legacy alias `VA_SANDBOX_TIMEOUT_MS` is still honored);
- at most three public-reference attempts for HTTP 503/504 or transient timeout/network failure, with bounded backoff/jitter;
- immediate labelled fallback without an immediate retry for HTTP 429/500, with one exception: an upstream that explicitly authorizes retrying at once (Retry-After of 0, or an already-past HTTP-date) is retried once in the same request after the minimum backoff delay, because the circuit breaker's one-second floor would otherwise turn a documented immediate retry into a one-second outage; the B06/B07 shared coordination defects (unfenced cooldown recovery, Retry-After truncation, false-success and lease-ownership races) were repaired locally per the October 4 audit §9, but live fleet verification at production enablement is still required;
- invalid payloads fail closed;
- HTTPS-only configurable endpoints;
- upstream failure falls back locally and does not break core intake/recommendation/presumptive flows;
- no background polling or bulk synchronization is implemented.

The separate `/va-account` sandbox transport is read-only, fixed-GET, no-store, redirect-denied, four-second per-attempt, one bounded attempt with no retries/background polling, one read per two seconds per service/client, byte/item/text capped and schema validated. It has no account-data fallback and does not substitute local or other-source data. A production account transport is not implemented on `main`; L-02's draft production behavior must preserve these fail-closed limits and add no write, upload, representative or health path. The pinned public-reference retry and coordination notes above do not describe account behavior.

## Security controls

Current controls include:

- server-only API credentials with service separation;
- versioned, schema-bounded, tab-scoped browser workflow records; retired workflow cookies are tombstoned if stale copies are presented;
- privacy-sensitive workflow state excluded from URLs;
- browser-local evidence parsing/resource ceilings;
- source-restrictive production CSP and route-wide security headers;
- read-only active CI permissions and immutable action pins where applicable;
- dependency audit, citation audit, KB validation, lint, typecheck, tests, build, and real-browser E2E in CI;
- exact-commit Vercel status/deployment/alias verification;
- non-sensitive `/runtime-readiness` crypto self-test from trusted CI lineage;
- private vulnerability reporting in `SECURITY.md` and operational response guidance in `docs/security-operations.md`.

Account-specific sandbox safeguards include S256 PKCE with server-side verifier, cryptographically random state/nonce/handles, one-use five-minute transactions, exact same-Origin and canonical-origin checks, form-urlencoded bounded consent bodies, HttpOnly/SameSite cookies (Secure over HTTPS), CSRF/same-origin POST protection, fixed official sandbox endpoints with no arbitrary return-to or host override, bounded JWKS verification, token encryption with a separate secret, atomic refresh compare-and-swap, logout-race protection, schema validation and code-controlled error notices that never echo upstream error text, code, state, token or account body. No production account endpoint, key or issuer override exists on `main`, and no representative access, upload, mutation or `.write` route exists. Production account hosting additionally requires the #537/#538 review before credentialed hosted account use.

The former Azure Static Web Apps path is retained only as manual legacy fallback infrastructure and is not the normal production deployment/readiness signal.

## Public URLs

Canonical deployed root:

- `https://secondary-condition-finder.vercel.app`

Relevant routes:

- `/about`
- `/privacy`
- `/terms`
- `/va-account`
- `/va-forms`
- `/va-forms/finder`
- `/va-reference`
- `/va-reference/service-branches`

Absolute URLs must be rechecked immediately before submission.

**Live product-copy blocker.** Live `/about`, `/privacy`, and `/terms` pages still describe the sandbox-only baseline and do not yet state the approved Option A production account target. The separately approved privacy/terms replacement draft exists only on a local branch and is not merged or deployed; the public product copy and its pinned tests must be reconciled in a separately approved change before submission. This package records the dependency and does not claim current public copy already describes production.

**Retained admin-reference route isolation.** The retained public-reference fallback continues to expose `/va-forms`, `/va-forms/finder`, `/va-reference` and `/va-reference/service-branches`; these are not requested Option A production services and their presence does not reopen #287.

## Business model response

The repository does not define the applicant's current commercial/funding model. The applicant must provide truthful current organization/business information and explicitly confirm whether Veteran data is sold or monetized.

**Do not invent a revenue model** or organization facts for the production-access request.

## Section 508 / accessibility response

Automated/browser regression evidence supports structural accessibility safeguards but is **not a conformance certification**.

Before submission, complete issue #195 against the exact deployed build using synthetic/non-sensitive data, including keyboard-only operation, form/error behavior, NVDA and/or VoiceOver, 200% zoom/reflow, contrast, and forced-colors/high-contrast review. Cover `/va-account` account connect, consent checkbox, callback notices, per-service status, failure states and disconnect controls in addition to the retained core and public-reference routes. Any material finding must be remediated and retested before making a conformance claim.

The existing automated route scans did not record a completed manual session for the sandbox account flow, and sandbox or fixture success is not Section 508 sign-off. The required `/va-account` keyboard focus order, consent, notices, disconnect and screen-reader evidence remains part of #195 on an identified deployed build once the account path is reviewed.

## Security, incident response, and vulnerability management

Use `SECURITY.md` and `docs/security-operations.md` as the operating sources. Responses should describe private reporting, minimum/sanitized incident records, containment, credential rotation where needed, reviewed remediation through full CI, exact-commit production recovery verification, and post-incident review. Do not invent a universal notification deadline; obligations depend on applicable facts and agreements.

## Privacy approval and monitored contact

The published deletion right, the 45-day completion commitment, the narrow statutory exceptions, and the monitored contact channel are in the [privacy policy](/privacy) section 8, mirrored in Terms section 7, and reachable through the `/privacy/request` intake page. The application does not operate a phone intake channel; VA's benefits line is published for completeness and labeled as not an intake channel for this application.

This package carries the approval surface for that language, because issue [#539](https://github.com/richardparslow-commits/Secondary_Condition_Finder/issues/539) closes only with recorded human sign-off and a verified live channel. The **approval is recorded** (2026-10-15), the fulfilment procedure with a named handler is published alongside it, and on **2026-12-23** the contact channel was verified live and confirmed via a sanitized external send/receive round-trip, superseding the historical 2026-10-15 NXDOMAIN finding.

**Gate status: COMPLETE / CLOSED (2026-12-23).** Recorded on this surface: the approver's name, affiliation, decision and date (2026-10-15); the named handler; the fulfilment procedure; live DNS/RDAP/SMTP verification (Privacy Channel Watch `green`, #777 closed); and the sanitized external send/receive-test outcome (2026-12-23).

| Field | Recorded value |
| --- | --- |
| Approver full name | Richard Parslow |
| Approver organization / affiliation | Sole operator of this application (independent developer); no separate legal approver engaged |
| Decision on the deletion right and the 45-day commitment | **Accept as published** (2026-10-15) — the deletion right, the 45-day completion commitment, the statutory exceptions with a reason on any partial handling, and the intake route, as pinned verbatim by `tests/privacy-rights-contact.test.ts`. The decision covers the published text only; it verifies no channel |
| Decision date | 2026-10-15 |
| Monitored contact channel confirmed live | **Yes — verified live (2026-12-23), superseding the 2026-10-15 NXDOMAIN finding.** `privacy@secondaryconditionfinder.org` resolves on `ns1/ns2.vercel-dns.com` (`.org` RDAP HTTP 200 vs `example.org` HTTP 200; `MX 1 smtp.google.com.`, SPF, DMARC, DKIM; SMTP `RCPT TO` `250 2.1.5 OK`), renders on production `/privacy/request`, and is monitored nightly as `green` (`docs/privacy-channel-watch-state.json`, PR #781; #777 closed) |
| Named handler for the channel | Richard Parslow (`richardparslow-commits`), with the continuity rule in the [fulfilment procedure](privacy-request-fulfilment-procedure.md) §2 |
| Sanitized send/receive test outcome and fulfillment procedure | Procedure: **recorded** ([privacy request fulfilment procedure](privacy-request-fulfilment-procedure.md)). Outcome: **recorded (2026-12-23)** — external round-trip `g.austincc.edu` → `secondaryconditionfinder.org` (14:08 UTC) → `g.austincc.edu` (14:09 UTC), TLS encrypted, inbound delivery and outbound reply (`From: privacy@secondaryconditionfinder.org`) both confirmed by named handler Richard Parslow; sanitized metadata only (no message content or requester identifiers retained) |

## Current readiness status

The current checkpoint has healthy automated engineering evidence for the retained public-reference fallback and the sandbox-only account implementation, but the Option A production account path is not implemented on `main` and production remains disabled. Submission is **not ready** until:

- the L-02 production account implementation and activation tests are separately reviewed and approved (the configuration above is a draft only, not implemented);
- VA production registration/grant and objective, sanitized account sandbox evidence are recorded; the historical sanitized public-reference evidence recorded for closed issue #189 is complete and must not be relabelled missing, but it is not account proof and does not satisfy this gate;
- issue #195 has objective manual accessibility evidence covering `/va-account` and every material finding is remediated/retested on an identified build;
- hosted-use residuals #537/#538 and the #537/#538 review trigger for credentialed hosted account use are addressed, and the live `/about`, `/privacy`, and `/terms` product-copy blocker is resolved by a separately approved change that is merged and deployed;
- truthful applicant/organization/business facts and final absolute public URLs are supplied;
- final deployed-app rehearsal passes with synthetic/sandbox data and clearly distinguishes sandbox rehearsal from production connectivity; and
- fresh exact-commit production readiness is verified immediately before submission.

Retained historical public-reference gate record (retained verbatim; it does not establish the Option A account path):

Issue #539 (R-04 gate C) is now **COMPLETE / CLOSED (2026-12-23)**: the operator approval (2026-10-15), named handler, fulfilment procedure, live channel verification (watch `green`, #777 closed), and sanitized external send/receive round-trip (`g.austincc.edu` ↔ `secondaryconditionfinder.org`) are all recorded above. Issue #538 — the callback-URL log scrubbing review — was closed on 2026-10-15 on the [ownership register's](external-manual-gates-status.md) per-sink record of the hosting platform's *documented* behaviour: a callback request line, with its query string, reaches runtime logs and any account-configured drain, and no documented setting removes `code`, `state`, or query parameters, so the retained line is recorded as an accepted residual with *credentialed hosted use* kept as the trigger that reopens it. H-02 gate A (#537) closed the same day on the register's per-sink record of the platform's published retention, access-role and redaction terms, with the account-level facts that were not read named and accepted there. Neither is a read of the hosting account, so neither establishes a configured retention value and neither claims that scrubbing was configured, tested or observed. Issue #287 was closed on 2026-10-15 as a recorded scope decision — the VA public-reference production transition is not pursued — so this package makes no production-reference access request: the labelled local catalog fallback is the intended steady state, and no VA grant, credential, or live production connectivity is claimed or implied.
