import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { MAX_BYTES, SERVICES, TIMEOUT_MS, verifyExpandedSandbox } from "../scripts/verify-va-expanded-sandbox.mjs";

const token = (scope) => JSON.stringify({ access_token: "fictional-token", token_type: "Bearer",
  patient: "fictional-patient", scope: "openid launch/patient " + scope });
const fixture = { birthDate: "1900-01-01", zipCode: "00000", firstName: "Synthetic", lastName: "Fixture", city: "Test", country: "USA", state: "TX", streetAddressLine1: "Synthetic Street" };
const env = {
  VA_EXPANDED_SANDBOX_ENV: "sandbox",
  VA_FACILITIES_SANDBOX_API_KEY: "fictional-facilities-key",
  VA_VETERAN_CONFIRMATION_SANDBOX_API_KEY: "fictional-confirmation-key",
  VA_VETERAN_CONFIRMATION_TEST_FIXTURE: JSON.stringify(fixture),
  VA_PATIENT_HEALTH_SANDBOX_TOKEN_RESPONSE: token("patient/Condition.read"),
  VA_COMMUNITY_CARE_SANDBOX_TOKEN_RESPONSE: token("patient/CommunityCareEligibility.read"),
};
const payloads = {
  facilities: { data: [{ id: "fictional-id", attributes: { name: "private-upstream-name" } }] },
  "veteran-confirmation": { veteran_status: "confirmed", id: "private-upstream-id" },
  "patient-health": { resourceType: "Bundle", type: "searchset", entry: [
    { resource: { resourceType: "Condition", subject: { reference: "Patient/fictional-patient" },
      code: { text: "private-upstream-condition" } } }] },
  "community-care": { patientRequest: { patientIcn: "fictional-patient", serviceType: "PrimaryCare" },
    processingStatus: "successful", eligible: true, patientAddress: "private-upstream-address" },
};
const paths = [
  "/services/va_facilities/v1/facilities?per_page=1",
  "/services/veteran-confirmation/v1/status",
  "/services/fhir/v0/r4/Condition?patient=fictional-patient&_count=10",
  "/services/community-care/v0/eligibility/search?patient=fictional-patient&serviceType=PrimaryCare",
];

for (const [i, service] of SERVICES.entries()) {
  test(service + " uses one fixed sandbox operation and sanitizes output", async () => {
    let calls = 0;
    const evidence = await verifyExpandedSandbox({ service, env, confirmed: true, fetchImpl: async (url, init) => {
      calls++;
      assert.equal(url, "https://sandbox-api.va.gov" + paths[i]);
      assert.equal(init.method, i === 1 ? "POST" : "GET");
      assert.equal(init.redirect, "error");
      assert.equal(init.cache, "no-store");
      assert.ok(init.signal instanceof AbortSignal);
      if (i < 2) assert.equal(init.headers.apikey, i === 0 ? env.VA_FACILITIES_SANDBOX_API_KEY : env.VA_VETERAN_CONFIRMATION_SANDBOX_API_KEY);
      else assert.equal(init.headers.Authorization, "Bearer fictional-token");
      if (i === 1) assert.deepEqual(JSON.parse(init.body), fixture);
      else assert.equal(init.body, undefined);
      return Response.json(payloads[service]);
    } });
    assert.equal(calls, 1);
    assert.equal(evidence.passed, true);
    assert.equal(evidence.applicationActivated, false);
    assert.equal(evidence.environment, "sandbox");
    assert.equal(evidence.status, 200);
    assert.equal(evidence.outcome, "validated");
    assert.doesNotMatch(JSON.stringify(evidence), /fictional|private-upstream|1900-01-01|00000|https:/);
  });
}

test("fail closed before network without opt-in, sandbox mode, correct credentials or test inputs", async () => {
  const cases = [
    { service: "facilities", confirmed: false },
    { service: "facilities", env: { ...env, VA_EXPANDED_SANDBOX_ENV: "production" } },
    { service: "facilities", env: { ...env, VA_API_ENABLED: "true" } },
    { service: "facilities", env: { ...env, VA_ACCOUNT_SANDBOX_ENABLED: "true" } },
    { service: "facilities", env: { ...env, VA_FACILITIES_SANDBOX_API_KEY: "", VA_FACILITIES_PRODUCTION_API_KEY: "production" } },
    { service: "veteran-confirmation", env: { ...env, VA_VETERAN_CONFIRMATION_TEST_FIXTURE: JSON.stringify({ ...fixture, birthDate: "1900-02-31" }) } },
    { service: "veteran-confirmation", env: { ...env, VA_VETERAN_CONFIRMATION_TEST_FIXTURE: JSON.stringify({ ...fixture, zipCode: "invalid" }) } },
    { service: "veteran-confirmation", env: { ...env, VA_VETERAN_CONFIRMATION_TEST_FIXTURE: JSON.stringify({ ...fixture, ssn: "unexpected" }) } },
    { service: "veteran-confirmation", env: { ...env, VA_VETERAN_CONFIRMATION_TEST_FIXTURE: JSON.stringify({ birthDate: "1900-01-01", zipCode: "00000" }) } },
    { service: "patient-health", env: { ...env, VA_PATIENT_HEALTH_SANDBOX_TOKEN_RESPONSE: token("patient/Condition.write") } },
    { service: "patient-health", env: { ...env, VA_PATIENT_HEALTH_SANDBOX_TOKEN_RESPONSE: token("patient/Condition.read patient/*.read") } },
    { service: "community-care", env: { ...env, VA_COMMUNITY_CARE_SANDBOX_TOKEN_RESPONSE: token("patient/Condition.read") } },
    { service: "community-care", env: { ...env, VA_COMMUNITY_CARE_SANDBOX_TOKEN_RESPONSE: JSON.stringify({ token_type:"Bearer", access_token:"secret", patient:"https://evil.example", scope:"patient/CommunityCareEligibility.read" }) } },
    { service: "https://evil.example" },
  ];
  for (const variant of cases) {
    let calls = 0;
    const evidence = await verifyExpandedSandbox({ env, confirmed: true, ...variant, fetchImpl: async () => { calls++; throw new Error("secret"); } });
    assert.equal(calls, 0);
    assert.equal(evidence.outcome, "refused");
    assert.equal(evidence.passed, false);
    assert.doesNotMatch(JSON.stringify(evidence), /evil|secret/);
  }
});

test("rejects cross-patient or malformed data and error envelopes", async () => {
  for (const [service, payload] of [
    ["facilities", { data: [{}] }],
    ["facilities", { ...payloads.facilities, errors: [] }],
    ["veteran-confirmation", { veteran_status:"not_confirmed", not_confirmed_reason:"unknown" }],
    ["patient-health", { resourceType:"Bundle", type:"searchset", entry: [{ resource: { resourceType:"Condition", subject:{reference:"Patient/other"} } }] }],
    ["patient-health", { resourceType:"OperationOutcome" }],
    ["community-care", { ...payloads["community-care"], patientRequest:{patientIcn:"other", serviceType:"PrimaryCare"} }],
    ["community-care", { ...payloads["community-care"], eligible: "true" }],
  ]) {
    const evidence = await verifyExpandedSandbox({service, env, confirmed:true, fetchImpl: async () => Response.json(payload)});
    assert.equal(evidence.outcome, "invalid-payload");
    assert.equal(evidence.passed, false);
  }
});

test("distinct confirmation and provisional eligibility outcomes", async () => {
  const run = (service, payload) => verifyExpandedSandbox({ service, env, confirmed: true, fetchImpl: async () => Response.json(payload) });
  assert.equal((await run("veteran-confirmation", { veteran_status:"not confirmed", not_confirmed_reason:"MORE_RESEARCH_REQUIRED" })).reason, "MORE_RESEARCH_REQUIRED");
  const care = await run("community-care", { ...payloads["community-care"], processingStatus:"geocoding-not-available" });
  assert.equal(care.result, "indeterminate");
  assert.equal(care.finalEligibilityDecision, false);
  assert.equal((await run("community-care", { ...payloads["community-care"], eligible:false })).result, "unlikely-eligible");
});

for (const [status, outcome] of [[401,"http-error"], [403,"http-error"], [302,"http-error"], [429,"rate-limited"], [503,"http-error"]]) {
  test("no retry or leaked body on HTTP " + status, async () => {
    let calls = 0;
    const evidence = await verifyExpandedSandbox({service:"facilities", env, confirmed:true, fetchImpl: async () => {
      calls++; return new Response("private-upstream-error", {status});
    }});
    assert.equal(calls, 1);
    assert.equal(evidence.outcome, outcome);
    assert.equal(evidence.passed, false);
    assert.doesNotMatch(JSON.stringify(evidence), /private-upstream/);
  });
}

test("rejects malformed JSON, oversized responses, and redacts thrown errors", async () => {
  for (const [fetchImpl, expected] of [
    [async () => new Response("private-malformed"), "invalid-payload"],
    [async () => new Response("x".repeat(MAX_BYTES+1)), "response-too-large"],
    [async () => new Response("", {headers:{"content-length": String(MAX_BYTES+1)}}), "response-too-large"],
    [async () => { throw new Error("fictional-secret"); }, "network-error"],
  ]) {
    const evidence = await verifyExpandedSandbox({service:"facilities", env, confirmed:true, fetchImpl});
    assert.equal(evidence.outcome, expected);
    assert.doesNotMatch(JSON.stringify(evidence), /private-malformed|fictional-secret/);
  }
});

test("timeout remains armed during body streaming", async () => {
  const start = Date.now();
  const evidence = await verifyExpandedSandbox({service:"facilities", env, confirmed:true, fetchImpl: async (_url, init) => new Response(
    new ReadableStream({start(controller) { init.signal.addEventListener("abort", () => controller.error(new Error("private-upstream"))); }})
  )});
  assert.equal(evidence.outcome, "timeout");
  assert.ok(Date.now()-start >= TIMEOUT_MS-50);
  assert.doesNotMatch(JSON.stringify(evidence), /private-upstream/);
});

test("actual CLI refuses unknown arguments without echoing them", () => {
  const result = spawnSync(process.execPath, ["scripts/verify-va-expanded-sandbox.mjs", "--secret-value"], {
    cwd: new URL("..", import.meta.url), encoding:"utf8", env, timeout:5000,
  });
  assert.equal(result.status,1);
  assert.doesNotMatch(result.stdout + result.stderr, /secret-value|fictional/);
});
