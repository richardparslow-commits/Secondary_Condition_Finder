#!/usr/bin/env node
// Local operator-only adapters. No app imports, routes, database, or production URLs.
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";

export const SERVICES = Object.freeze(["facilities", "veteran-confirmation", "patient-health", "community-care"]);
export const MAX_BYTES = 2 * 1024 * 1024;
export const TIMEOUT_MS = 4_000;
const ORIGIN = "https://sandbox-api.va.gov";
const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value, max = 256) => typeof value === "string" && value.length > 0 && value.length <= max;
const secret = (value) => text(value, 16_384) && /^[!-~]+$/.test(value);
const patientId = (value) => text(value, 64) && /^[A-Za-z0-9.-]+$/.test(value);
const reasons = new Set(["ERROR", "MORE_RESEARCH_REQUIRED", "NOT_TITLE_38", "PERSON_NOT_FOUND"]);
const processing = new Set(["successful", "geocoding-not-available", "geocoding-out-of-date", "geocoding-incomplete"]);
const oidcScopes = new Set(["openid", "profile", "offline_access", "launch/patient"]);

function parseToken(raw, scope) {
  if (!text(raw, 64 * 1024)) return null;
  try {
    const token = JSON.parse(raw);
    if (!record(token) || !secret(token.access_token) || token.token_type?.toLowerCase() !== "bearer" ||
        !patientId(token.patient) || !text(token.scope, 2048)) return null;
    const scopes = token.scope.split(/\s+/);
    if (!scopes.includes(scope) || scopes.some((s) => s !== scope && !oidcScopes.has(s))) return null;
    return { accessToken: token.access_token, patient: token.patient };
  } catch { return null; }
}

function confirmationInput(env) {
  // The current sandbox returned HTTP 400 for the two matching fields alone.
  // The live contract required all eight request fields on VA's official
  // synthetic test user. Never pass real demographics or arbitrary JSON.
  const raw = env.VA_VETERAN_CONFIRMATION_TEST_FIXTURE;
  if (!text(raw, 4096)) return null;
  try {
    const value = JSON.parse(raw);
    const fields = ["birthDate", "zipCode", "firstName", "lastName", "city", "country", "state", "streetAddressLine1"];
    if (!record(value) || Object.keys(value).length !== fields.length ||
        !fields.every((field) => text(value[field], 256) && !/[\u0000-\u001f\u007f]/.test(value[field]))) return null;
    const { birthDate, zipCode } = value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || !/^\d{5}$/.test(zipCode)) return null;
    const date = new Date(birthDate + "T00:00:00Z");
    if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== birthDate) return null;
    return Object.fromEntries(fields.map((field) => [field, value[field]]));
  } catch { return null; }
}

function plan(service, env) {
  if (service === "facilities") {
    const key = env.VA_FACILITIES_SANDBOX_API_KEY;
    if (!secret(key)) return null;
    return { path: "/services/va_facilities/v1/facilities?per_page=1",
      method: "GET", headers: { apikey: key },
      parse: (value) => record(value) && Array.isArray(value.data) && value.data.length === 1 &&
        value.data.every((row) => record(row) && text(row.id) && record(row.attributes) && text(row.attributes.name))
        ? { count: value.data.length } : null };
  }
  if (service === "veteran-confirmation") {
    const key = env.VA_VETERAN_CONFIRMATION_SANDBOX_API_KEY;
    const input = confirmationInput(env);
    if (!secret(key) || !input) return null;
    return { path: "/services/veteran-confirmation/v1/status", method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify(input),
      parse: (value) => {
        if (!record(value)) return null;
        if (value.veteran_status === "confirmed" && value.not_confirmed_reason == null) return { result: "confirmed" };
        if (["not_confirmed", "not confirmed"].includes(value.veteran_status) && reasons.has(value.not_confirmed_reason))
          return { result: "not-confirmed", reason: value.not_confirmed_reason };
        return null;
      } };
  }
  if (service === "patient-health") {
    const token = parseToken(env.VA_PATIENT_HEALTH_SANDBOX_TOKEN_RESPONSE, "patient/Condition.read");
    if (!token) return null;
    const query = new URLSearchParams({ patient: token.patient, _count: "10" });
    return { path: "/services/fhir/v0/r4/Condition?" + query, method: "GET",
      headers: { Authorization: "Bearer " + token.accessToken, Accept: "application/fhir+json" },
      parse: (value) => {
        if (!record(value) || value.resourceType !== "Bundle" || value.type !== "searchset") return null;
        const entries = value.entry === undefined ? [] : value.entry;
        if (!Array.isArray(entries) || entries.length > 100) return null;
        // Refuse cross-patient data, including unexpected included resource types.
        if (!entries.every((e) => record(e) && record(e.resource) &&
          e.resource.resourceType === "Condition" &&
          e.resource.subject?.reference === "Patient/" + token.patient)) return null;
        return { count: entries.length }; // Does not follow pagination or retain diagnosis data.
      } };
  }
  if (service === "community-care") {
    const token = parseToken(env.VA_COMMUNITY_CARE_SANDBOX_TOKEN_RESPONSE, "patient/CommunityCareEligibility.read");
    if (!token) return null;
    const query = new URLSearchParams({ patient: token.patient, serviceType: "PrimaryCare" });
    return { path: "/services/community-care/v0/eligibility/search?" + query, method: "GET",
      headers: { Authorization: "Bearer " + token.accessToken },
      parse: (value) => {
        if (!record(value) || !record(value.patientRequest) ||
            value.patientRequest.patientIcn !== token.patient || value.patientRequest.serviceType !== "PrimaryCare" ||
            !processing.has(value.processingStatus) || typeof value.eligible !== "boolean") return null;
        return { result: value.processingStatus !== "successful" ? "indeterminate" :
          value.eligible ? "likely-eligible" : "unlikely-eligible", finalEligibilityDecision: false };
      } };
  }
  return null;
}

async function boundedJson(response) {
  if (Number(response.headers.get("content-length")) > MAX_BYTES) {
    void response.body?.cancel().catch(() => undefined);
    throw new RangeError();
  }
  if (!response.body) throw new SyntaxError();
  const reader = response.body.getReader();
  const chunks = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) {
        void reader.cancel().catch(() => undefined);
        throw new RangeError();
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

// Each check is one bounded request, never a retry or a follow-up URL. Only
// fixed, sanitized evidence leaves this boundary, even on upstream errors.
export async function verifyExpandedSandbox({ service, env = process.env, confirmed = false, fetchImpl = fetch } = {}) {
  const evidence = { service: SERVICES.includes(service) ? service : "unknown",
    timestamp: new Date().toISOString(), environment: "sandbox", applicationActivated: false,
    passed: false, requestId: null, status: null, outcome: "refused" };
  if (!confirmed || env.VA_EXPANDED_SANDBOX_ENV !== "sandbox" ||
      [env.VA_API_ENABLED, env.VA_SANDBOX_ENABLED, env.VA_ACCOUNT_SANDBOX_ENABLED].some(
        (flag) => flag !== undefined && flag !== "false")) return evidence;
  const request = plan(service, env);
  if (!request) return evidence;
  evidence.requestId = randomUUID();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetchImpl(ORIGIN + request.path, {
      method: request.method, headers: { Accept: "application/json", ...request.headers,
        "X-Request-ID": evidence.requestId }, body: request.body,
      redirect: "error", cache: "no-store", signal: controller.signal,
    });
    evidence.status = response.status;
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      evidence.outcome = response.status === 429 ? "rate-limited" : "http-error";
      return evidence;
    }
    const payload = await boundedJson(response);
    const projected = record(payload) && !("errors" in payload) && request.parse(payload);
    if (!projected) { evidence.outcome = "invalid-payload"; return evidence; }
    return { ...evidence, passed: true, outcome: "validated", ...projected };
  } catch (error) {
    evidence.outcome = controller.signal.aborted ? "timeout" :
      error instanceof RangeError ? "response-too-large" :
      error instanceof SyntaxError ? "invalid-payload" : "network-error";
    return evidence;
  } finally { clearTimeout(timer); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length !== 2 || args[0] !== "--confirm-va-sandbox-test-data" || !SERVICES.includes(args[1])) {
    console.error("Usage: node scripts/verify-va-expanded-sandbox.mjs --confirm-va-sandbox-test-data <facilities|veteran-confirmation|patient-health|community-care>");
    process.exitCode = 1;
  } else {
    verifyExpandedSandbox({ service: args[1], confirmed: true }).then((evidence) => {
      console.log(JSON.stringify(evidence, null, 2));
      process.exitCode = evidence.passed ? 0 : 1;
    }).catch(() => {
      console.error("Sandbox check failed; no upstream details retained.");
      process.exitCode = 1;
    });
  }
}
