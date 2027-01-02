# Expanded VA sandbox API operator pilot

Date: 2027-01-02. Scope: isolated, local, synthetic VA sandbox connectivity only.

## Scope and existing integrations

The four sandbox grant notices cover distinct services not wired into the existing app:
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
| Veteran Confirmation v1 | POST /services/veteran-confirmation/v1/status | Separate API key; official synthetic test birth date and ZIP only | Confirmation status, enumerated reason where applicable |
| Patient Health R4 | GET /services/fhir/v0/r4/Condition | Veteran-consented ACG bearer, patient/Condition.read | Count of validated Condition entries on first page only |
| Community Care v0 | GET /services/community-care/v0/eligibility/search | Separate Veteran-consented ACG bearer, patient/CommunityCareEligibility.read | Likely/unlikely/indeterminate, explicitly not final |

Official VA contracts:
- [Facilities OpenAPI](https://api.va.gov/internal/docs/facilities/v1/openapi.json)
- [Veteran Confirmation OpenAPI](https://api.va.gov/internal/docs/veteran-confirmation/v1/openapi.json)
- [Patient Health R4](https://developer.va.gov/explore/api/patient-health/docs)
- [Patient Health authorization](https://developer.va.gov/explore/api/patient-health/authorization-code)
- [Community Care OpenAPI](https://api.va.gov/services/community-care/v0/eligibility/openapi.json)
- [Community Care authorization](https://developer.va.gov/explore/api/community-care-eligibility/authorization-code)

The Veteran Confirmation documentation specifically permits birth date and ZIP alone in sandbox.
The production contract requires additional demographics; this pilot does not implement it.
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
- Veteran Confirmation: VA_VETERAN_CONFIRMATION_SANDBOX_API_KEY, VA_CONFIRMATION_TEST_BIRTH_DATE,
  VA_CONFIRMATION_TEST_ZIP (use the VA sandbox test-users page only).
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

These paths are **not yet implemented** for these services. The existing account route only
supports ratings and claims. A separately reviewed sandbox ACG implementation (PKCE, state,
nonce, fixed issuer and endpoints, verified OIDC identity, per-service binding, secure session
storage, revocation, consent and privacy/accessibility review) is required before these callbacks
can be used. Do not assume the sandbox access notices prove an OAuth flow is functional.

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

- Synthetic contract coverage: tested independently of VA using mocked transport.
- Credentialed sandbox checks: pending; grants alone do not prove connectivity.
- Hosted OAuth callback and consent/identity tests: pending for both OAuth services.
- Public resource-finder UI, confirmation UX, health-record workflow and community-care UX:
  not implemented; each needs separate scope and privacy review before integration.
- Production permission, activation, clinical use and existing release gates: unchanged.
