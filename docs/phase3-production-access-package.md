# Phase 3 Production Access Package

## Package status

**Draft for VA production-access review. Do not submit yet.**

This package requests public Forms and Benefits Reference Data only. The separately gated `/va-account` experiment is sandbox-only, veteran-self-service, and read-only; it is not part of this production request. See [sandbox account setup and P0 gates](va-account-sandbox.md). No account production endpoints, Claims submission, Intake upload, or representative authorization are enabled.

**Shipped integration scope (exhaustive, verified against source):**

- **VA Forms API** (`va_forms`): public form metadata for the Forms Finder.
- **Benefits Reference Data API** (`benefits-reference-data`, read-only): public disabilities and service-branch reference lists.
- **VA Account (sandbox experiment only, OAuth 2.0 Authorization Code Grant with PKCE):** exactly two separately registered connections, one service per connection — `disability_rating_summary.read` (rating summary) and `claim.read` (existing claim status). The authorization request assembles only `openid offline_access ${service scope}` (`src/lib/va/account/oauth.ts`); there is no `profile`, `email`, or `benefits.claims.read` scope anywhere in the codebase, and the token validator hard-refuses any access token carrying a `.write` scope or missing `openid` as least-privilege evidence.

**Future phase — not requested in this submission:** the restricted Claims/Intake HTTP client (`src/lib/va/api-client.ts`) is pre-built groundwork with no production caller (its only importers are its own test suites). It is retained deliberately for a separately designed, separately requested future phase; it is not a delivered integration and is not part of this request.

Repository implementation is current for the selected public/reference API scope, but submission remains blocked by external/final gates:

1. Freshness review of the sanitized credentialed sandbox evidence recorded for closed issue #189; do not relabel this completed gate as missing.
2. Manual deployed-app Section 508/accessibility evidence in issue #195.
3. Truthful applicant/organization/business information.
4. Final absolute public URL verification.
5. Final 30–60 minute deployed-app rehearsal.
6. Fresh exact-commit CI, Vercel production deployment, alias convergence, and Production Runtime Readiness immediately before submission.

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

The initial production use case is intentionally narrow:

- Veterans researching and organizing information for their own VA disability-benefit claim preparation.
- A Veteran may use the output when speaking with a VSO, accredited representative/attorney, or health-care professional.

The initial request does not require authenticated access to an individual Veteran's VA account, claims file, or health records.

## First production use case

A Veteran can:

1. Explore secondary or presumptive claim-preparation concepts using the local knowledge base.
2. Review rationale, evidence gaps, and source references without the app making an eligibility or medical determination.
3. Optionally analyze supported medical-evidence documents locally in the browser without raw document upload to the application server.
4. Search public VA form metadata through the VA Forms Finder.
5. Review standardized public VBA disability terminology and service-branch reference data through Benefits Reference Data.
6. See a separate administrative VA-reference block on Secondary results when a conservative exact/curated terminology mapping exists.
7. Continue to VA or an accredited representative for filing, representation, or official adjudication.

VA reference capabilities are supporting administrative enrichments. The core recommendation, evidence-review, and presumptive workflows remain functional without VA API availability.

## Production APIs requested

### 1. VA Forms API — Open Data

**Requested access:** production API key for the existing public Forms reference/Finder workflow.

**Implemented value:**

- `/va-forms` provides the direct Form 21-526EZ reference surface.
- `/va-forms/finder` accepts bounded public form number/title/keyword search text and displays validated current-record metadata such as title, revision date, page count, PDF validity, and official form link. The search is submitted in the request body, so the visitor's text never appears in the page URL, browser history, or a copied link (audit A01).
- Successful live responses use the shared five-minute reference cache and non-sensitive source/retrieval/cache status.
- Failure or disabled mode degrades to clearly labeled local/reference behavior rather than breaking the product.

**Why necessary:** authoritative machine-readable public form metadata helps reduce the risk of directing users to outdated or invalid form references.

**Data sent:** only public form lookup text needed by the Finder. No Veteran-specific claim payload, diagnosis, rating, service history, PII, or PHI is required.

### 2. Benefits Reference Data API — Open Data

**Requested access:** production API key for the existing public disability/service-branch reference workflows.

**Implemented value:**

- `/va-reference` loads the public `/disabilities` list without user disability-search text; browser filtering occurs after the list is loaded.
- `/va-reference/service-branches` loads standardized service-branch reference values.
- Secondary result cards can display VA/VBA administrative terminology and reference ID after local conservative matching against the already loaded reference list.
- Presumptive intake can store optional standardized service-branch context in its versioned, schema-bounded, tab-scoped browser record.

**Why necessary:** Benefits Reference Data provides standardized VBA administrative terminology that can improve consistency and reduce ambiguity in claim-preparation research.

**Data sent:** the current disability and service-branch list requests require no Veteran-specific input parameters. Secondary condition selections and presumptive branch selections are not sent to VA for matching.

## Administrative-reference guardrail

VA reference data is deliberately separated from medical/evidence decision logic:

- secondary recommendations are computed independently before VA terminology annotation;
- VA terminology does not change evidence strength, recommendation rank, or nexus reasoning;
- terminology matching uses normalized exact names or explicitly curated aliases only, not fuzzy matching;
- `matchPresumptives()` does not consume service-branch reference context;
- a VA reference match is not presented as diagnosis, service connection, eligibility, or rating evidence.

## APIs deliberately not requested

The initial request excludes Benefits Intake, Benefits Claims, Benefits Documents, Veteran health APIs, and other authenticated Veteran-specific APIs. They are not required to demonstrate the first production use case and would add unnecessary authorization/privacy obligations.

Precision about two exclusions this package is often asked about:

- **Benefits Claims (restricted write path).** Excluded and explicitly labelled *future phase — not requested in this submission*. The requested account sandbox `claim.read` scope is a different, already-wired, read-only path authorized against the VA-authorized sandbox identity flow only; describing it accurately is what the restricted label above exists to protect, not to erase it.
- **Benefits Intake (document upload).** Excluded and not implemented anywhere in the codebase (grep for intake-document upload identifiers returns no application code). There is deliberately nothing to relabel here: no upload endpoint, no signed-location handling, no upload API machinery exists in this submission.

## Runtime configuration and credential handling

The server-side contract is documented in `docs/va-api-runtime-configuration.md`.

Safe default: VA network access is disabled.

Environment controls:

- `VA_API_ENV=sandbox|production`
- `VA_API_ENABLED=true` for environment-neutral activation
- `VA_SANDBOX_ENABLED=true` retained only as the backward-compatible Phase 2 sandbox-enable path

Service-specific sandbox credentials:

- `VA_FORMS_SANDBOX_API_KEY`
- `VA_BENEFITS_REFERENCE_SANDBOX_API_KEY`

Service-specific production credentials:

- `VA_FORMS_PRODUCTION_API_KEY`
- `VA_BENEFITS_REFERENCE_PRODUCTION_API_KEY`

Production mode must remain disabled until VA grants production access. Merely setting `VA_API_ENV=production` does not activate traffic; the explicit enable flag and relevant production service key are also required.

Credentials are stored only in the hosting platform's protected server environment, never in source control, browser-exposed variables, logs, URLs, screenshots, or artifacts. The current production host is Vercel and runtime values are configured in its **Production** environment.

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

Forms search, disability terminology, and service branches share a bounded five-minute successful-response cache. User-facing status may expose only source label, environment, last successful retrieval time, and cache hit/miss state. Local fallback is not retained as a successful VA cache entry.

## Reliability, rate limiting, and failures

The adapter uses bounded behavior:

- default per-attempt timeout: 4 seconds (`VA_API_TIMEOUT_MS`, capped by `VA_API_MAX_TIMEOUT_MS`; legacy alias `VA_SANDBOX_TIMEOUT_MS` is still honored);
- at most three public-reference attempts for HTTP 503/504 or transient timeout/network failure, with bounded backoff/jitter;
- immediate labelled fallback without an immediate retry for HTTP 429/500, with one exception: an upstream that explicitly authorizes retrying at once (Retry-After of 0, or an already-past HTTP-date) is retried once in the same request after the minimum backoff delay, because the circuit breaker's one-second floor would otherwise turn a documented immediate retry into a one-second outage; the B06/B07 shared coordination defects (unfenced cooldown recovery, Retry-After truncation, false-success and lease-ownership races) were repaired locally per the October 4 audit §9, but live fleet verification at production enablement is still required;
- invalid payloads fail closed;
- HTTPS-only configurable endpoints;
- upstream failure falls back locally and does not break core intake/recommendation/presumptive flows;
- no background polling or bulk synchronization is implemented.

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

The former Azure Static Web Apps path is retained only as manual legacy fallback infrastructure and is not the normal production deployment/readiness signal.

## Public URLs

Canonical deployed root:

- `https://secondary-condition-finder.vercel.app`

Relevant routes:

- `/about`
- `/privacy`
- `/terms`
- `/va-forms`
- `/va-forms/finder`
- `/va-reference`
- `/va-reference/service-branches`

Absolute URLs must be rechecked immediately before submission.

## Business model response

The repository does not define the applicant's current commercial/funding model. The applicant must provide truthful current organization/business information and explicitly confirm whether Veteran data is sold or monetized.

**Do not invent a revenue model** or organization facts for the production-access request.

## Section 508 / accessibility response

Automated/browser regression evidence supports structural accessibility safeguards but is **not a conformance certification**.

Before submission, complete issue #195 against the exact deployed build using synthetic/non-sensitive data, including keyboard-only operation, form/error behavior, NVDA and/or VoiceOver, 200% zoom/reflow, contrast, and forced-colors/high-contrast review. Any material finding must be remediated and retested before making a conformance claim.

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

Repository implementation and production runtime lineage are healthy on the current checkpoint. Submission is **not ready** until:

- issue #189 has objective credentialed sandbox success evidence;
- issue #195 has objective manual accessibility evidence;
- applicant/business facts and final public URLs are supplied;
- final deployed-app rehearsal passes; and
- fresh exact-commit production readiness is verified immediately before submission.

Issue #539 (R-04 gate C) is now **COMPLETE / CLOSED (2026-12-23)**: the operator approval (2026-10-15), named handler, fulfilment procedure, live channel verification (watch `green`, #777 closed), and sanitized external send/receive round-trip (`g.austincc.edu` ↔ `secondaryconditionfinder.org`) are all recorded above. Issue #538 — the callback-URL log scrubbing review — was closed on 2026-10-15 on the [ownership register's](external-manual-gates-status.md) per-sink record of the hosting platform's *documented* behaviour: a callback request line, with its query string, reaches runtime logs and any account-configured drain, and no documented setting removes `code`, `state`, or query parameters, so the retained line is recorded as an accepted residual with *credentialed hosted use* kept as the trigger that reopens it. H-02 gate A (#537) closed the same day on the register's per-sink record of the platform's published retention, access-role and redaction terms, with the account-level facts that were not read named and accepted there. Neither is a read of the hosting account, so neither establishes a configured retention value and neither claims that scrubbing was configured, tested or observed. Issue #287 was closed on 2026-10-15 as a recorded scope decision — the VA public-reference production transition is not pursued — so this package makes no production-reference access request: the labelled local catalog fallback is the intended steady state, and no VA grant, credential, or live production connectivity is claimed or implied.
