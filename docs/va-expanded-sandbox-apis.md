# Expanded VA sandbox API operator pilot

Date: 2027-01-02. Scope: isolated, local, synthetic VA sandbox connectivity only.

## Scope and existing integrations

The four sandbox grant notices cover distinct services:
VA Facilities v1, Veteran Confirmation v1, Patient Health FHIR R4, and Community Care Eligibility v0.
The existing Veteran Verification v2 ratings service is not Veteran Confirmation.
Existing VA Forms, Benefits Reference Data, accredited representative, ratings and claims adapters are unchanged.
This pilot is not a replacement for the existing public-reference or account clients.

The December 31 Option A production scope in [VA API Access Strategy](va-api-access-strategy.md)
remains unchanged. None of these four services is enabled in the application, included in the
production-access request, or authorized for production. In particular, the two health APIs
remain excluded from that production request. No clinical mapping, nexus determination, benefits
adjudication, final community-care decision, claims submission or live medical record ingestion is implemented.

## Contracts

| Service | Sandbox operation | Authorization | Sanitized result |
| --- | --- | --- | --- |
| Facilities v1 | GET /services/va_facilities/v1/facilities (one result) | Service-specific API key | Count only |
| Veteran Confirmation v1 | POST /services/veteran-confirmation/v1/status | Separate API key; official synthetic test fixture with all eight required fields | Confirmation status, enumerated reason where applicable |
| Patient Health R4 | GET /services/fhir/v0/r4/Condition | Veteran-consented ACG bearer, patient/Condition.read | Count of validated Condition entries on first page only |
| Community Care v0 | GET /services/community-care/v0/eligibility/search | Separate Veteran-consented ACG bearer, patient/CommunityCareEligibility.read | Likely/unlikely/indeterminate, explicitly not final |

Official VA contracts:
- [Facilities OpenAPI](https://api.va.gov/internal/docs/facilities/v1/openapi.json)
- [Veteran Confirmation OpenAPI](https://api.va.gov/internal/docs/veteran-confirmation/v1/openapi.json)
- [Patient Health R4](https://developer.va.gov/explore/api/patient-health/docs)
- [Patient Health authorization](https://developer.va.gov/explore/api/patient-health/authorization-code)
- [Community Care OpenAPI](https://api.va.gov/services/community-care/v0/eligibility/openapi.json)
- [Community Care authorization](https://developer.va.gov/explore/api/community-care-eligibility/authorization-code)

VA documentation describes birth date and ZIP as sufficient for sandbox matching. A controlled
credentialed check on January 2, 2027 returned HTTP 400 with just those fields, and HTTP 200
with the eight required OpenAPI request fields from an official synthetic test user. The
operator adapter therefore requires the full official sandbox test fixture, not real demographics.
The production contract is not implemented.
Not confirmed does not mean that someone is not a Veteran.
Community care is a projection; VA must make the final determination.

## Local verification

Run only on a controlled workstation with Node 22, using official VA synthetic test users.
Do not put these credentials in Git, .env.example, CI logs, browser bundles, shell history,
issue descriptions, or deployment environments. Inject them into the operator process from a
local secret manager (or an otherwise protected ephemeral environment). Never use personal
demographics, a production token, or an actual Veteran's health information.

Required environment variables by operation (blank examples are intentionally omitted):

- All: VA_EXPANDED_SANDBOX_ENV=sandbox. Existing application VA API flags must be unset or exactly false.
- Facilities: VA_FACILITIES_SANDBOX_API_KEY.
- Veteran Confirmation: VA_VETERAN_CONFIRMATION_SANDBOX_API_KEY and
  VA_VETERAN_CONFIRMATION_TEST_FIXTURE (JSON object with exactly birthDate, zipCode, firstName,
  lastName, streetAddressLine1, city, state, country, using the official VA sandbox test-users page only).
- Patient Health: VA_PATIENT_HEALTH_SANDBOX_TOKEN_RESPONSE.
- Community Care: VA_COMMUNITY_CARE_SANDBOX_TOKEN_RESPONSE.

The OAuth variables contain a short-lived sandbox ACG token response obtained independently
through an approved VA OAuth test flow, including access_token, token_type, scope and patient.
Request only the operation's single clinical read scope and necessary OIDC/launch scopes.
Use separate registrations and consent for each API. The pilot derives the patient from the
token response rather than accepting an independent patient identifier; it does not authenticate
the user or verify an ID token itself, so it must never be exposed as a public/hosted endpoint.
It does not refresh, retain or log tokens or process any unrelated resources. The operator must
ensure the supplied token response is issued by the correct sandbox provider for a synthetic user.

Registered callback paths from the sandbox access notices:
- /va-account/oauth/patient-health/callback
- /va-account/oauth/community-care/callback

The existing dynamic account route now recognizes both service paths behind a separately disabled
expanded sandbox gate. It reuses its S256 PKCE, single-use state/binding, verified OIDC issuer,
nonce, audience, encrypted session store and revocation logic. Health-specific reads request
only one read scope plus openid and launch/patient, disallow offline access/refresh, bind reads
to the launch patient, refuse cross-patient responses and render only a bounded count or
provisional eligibility. No clinical record is imported into the research engine.

Discovery was verified directly from VA on January 2, 2027:
- Patient Health: https://sandbox-api.va.gov/oauth2/health/v1/.well-known/openid-configuration
- Community Care: https://sandbox-api.va.gov/oauth2/community-care/v1/.well-known/openid-configuration

The grant notices registered callback paths on the production application hostname.
This does not authorize deployment there. The expanded gate refuses production and that
hostname; use loopback for mocked local tests or a separately approved, access-controlled
Vercel preview origin. Register both exact preview callback URLs with VA before real ACG
testing. Confirm hosting-log redaction, isolated session store, access protection and
privacy/accessibility review before enabling a preview. Do not use real Veteran accounts.

For the application preview only (not the operator CLI), use the existing sandbox account
configuration plus VA_ACCOUNT_EXPANDED_SANDBOX_ENABLED=true, exact APP_URL matching
VA_ACCOUNT_EXPANDED_SANDBOX_PREVIEW_ORIGIN on preview, and separate
VA_ACCOUNT_PATIENT_HEALTH_CLIENT_ID / VA_ACCOUNT_PATIENT_HEALTH_CLIENT_SECRET and
VA_ACCOUNT_COMMUNITY_CARE_CLIENT_ID / VA_ACCOUNT_COMMUNITY_CARE_CLIENT_SECRET,
with both AUTH_METHOD variables explicitly set to client_secret_basic if confirmed in the
issued registrations. Never set these in Vercel Production or use a shared production session
store. Keep the gate false until the preview conditions are met.

Run the dependency-free synthetic contract suite:

    node --test tests/va-expanded-sandbox-operator.test.mjs

The Vitest wrapper includes the contract suite in the normal local unit test selection.
After injecting the appropriate sandbox credentials and synthetic input, explicitly run one
operation at a time:

    node scripts/verify-va-expanded-sandbox.mjs --confirm-va-sandbox-test-data facilities
    node scripts/verify-va-expanded-sandbox.mjs --confirm-va-sandbox-test-data veteran-confirmation
    node scripts/verify-va-expanded-sandbox.mjs --confirm-va-sandbox-test-data patient-health
    node scripts/verify-va-expanded-sandbox.mjs --confirm-va-sandbox-test-data community-care

Each call sends one request to the fixed sandbox origin with redirects refused, a four-second
deadline, two-MiB response limit and no retries or pagination follow-ups. It emits only a
fixed sanitized category, status, timestamp, request UUID and bounded result projection,
never URLs, raw payloads, patient identifiers, keys or error bodies. A validated negative
result is a successful contract check, not positive status or clinical evidence. Health
records are not added to any secondary-condition recommendation or evidence library.

## Release gates

- Synthetic contract coverage: local Node operator tests 15/15; isolated Vitest account regression selection 67/67, including both new OAuth route lifecycles and existing account tests. Local runtime Node 24; repository Node 22 CI required on the updated head.
- Credentialed sandbox checks on January 2, 2027: Facilities HTTP 200 with one validated result; Veteran Confirmation HTTP 200 with the expected confirmed synthetic result after the two-field HTTP 400. The original Node Facilities operator probe timed out; after enabling the execution environment's supported HTTPS proxy configuration, the updated Node operator itself validated both services. The sanitized receipts were:
  - Facilities: HTTP 200, one result; 2027-01-02T16:25:53.264Z; request 3e05667f-80be-4178-887b-b188798ddb97.
  - Veteran Confirmation: HTTP 200, confirmed; 2027-01-02T16:25:57.007Z; request 427ee541-1090-464d-b189-a5873130c748.
  - No issued secret or test identity is retained in this report.
- Hosted OAuth callback and consent/identity tests: pending for both OAuth services. Draft code provides separately gated sandbox account cards; mocked tests do not prove live identity or credentialed health reads.
- Public resource-finder UI and confirmation UX: not implemented; each needs separate scope and privacy review before integration. Health and community care projections are sandbox-only and not part of public or production use.
- Production permission, activation, clinical use and existing release gates: unchanged.
