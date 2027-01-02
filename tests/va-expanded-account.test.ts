import { createHash } from "node:crypto";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { NextRequest } from "next/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { accountCookieName, accountTransactionCookieName, loadVaAccountConfig, type VaAccountConfig } from "@/lib/va/account/config";
import { completeAccountLogin, disconnectAccount, readAccountSession, startAccountLogin } from "@/lib/va/account/oauth";
import { createMemoryAccountStore, loadAccountStore } from "@/lib/va/account/store";
import { loadAccountData } from "@/lib/va/account/data";
import { GET, POST } from "@/app/va-account/oauth/[service]/[operation]/route";

const env = {
  APP_URL: "http://localhost:3141", VA_ACCOUNT_ENV: "sandbox", VA_ACCOUNT_SANDBOX_ENABLED: "true",
  VA_ACCOUNT_EXPANDED_SANDBOX_ENABLED: "true", VA_ACCOUNT_LOCAL_ONLY: "true",
  VA_ACCOUNT_SESSION_SECRET: "synthetic-expanded-account-secret-32-characters",
  VA_ACCOUNT_PATIENT_HEALTH_CLIENT_ID: "synthetic-health-client",
  VA_ACCOUNT_PATIENT_HEALTH_CLIENT_SECRET: "synthetic-health-secret",
  VA_ACCOUNT_PATIENT_HEALTH_AUTH_METHOD: "client_secret_basic",
  VA_ACCOUNT_COMMUNITY_CARE_CLIENT_ID: "synthetic-care-client",
  VA_ACCOUNT_COMMUNITY_CARE_CLIENT_SECRET: "synthetic-care-secret",
  VA_ACCOUNT_COMMUNITY_CARE_AUTH_METHOD: "client_secret_basic",
};
const services = ["patient-health", "community-care"] as const;
const patient = "synthetic-patient";
let keys: Awaited<ReturnType<typeof generateKeyPair>>;
let jwks: { keys: object[] };
beforeAll(async () => {
  keys = await generateKeyPair("RS256", { extractable: true });
  jwks = { keys: [{ ...await exportJWK(keys.publicKey), kid: "expanded-test-key", alg: "RS256", use: "sig" }] };
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
function token(cfg: VaAccountConfig, nonce: string) {
  return new SignJWT({ nonce }).setProtectedHeader({ alg: "RS256", kid: "expanded-test-key" })
    .setIssuer(cfg.issuer).setAudience(cfg.clientId).setSubject("synthetic-subject")
    .setIssuedAt().setExpirationTime("5m").sign(keys.privateKey);
}
function wire(cfg: VaAccountConfig, identity: string, changes: Record<string, unknown> = {}, wrongPatient = false) {
  const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.toString() === cfg.tokenUrl) {
      expect(init?.redirect).toBe("error");
      expect(new Headers(init?.headers).get("authorization")).toBe("Basic " + Buffer.from(cfg.clientId + ":" + cfg.clientSecret).toString("base64"));
      return Response.json({ access_token: "synthetic-access", token_type: "Bearer", expires_in: 300, scope: `openid launch/patient ${cfg.scope}`, patient, id_token: identity, ...changes });
    }
    if (url.toString() === cfg.keysUrl) return Response.json(jwks);
    if (url.toString() === cfg.revocationUrl) {
      expect(new URLSearchParams(init?.body as URLSearchParams).get("token")).toBe("synthetic-access");
      return new Response(null, { status: 200 });
    }
    if (url.origin + url.pathname === cfg.apiUrl) {
      expect(url.searchParams.get("patient")).toBe(patient);
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer synthetic-access");
      const subject = wrongPatient ? "other-patient" : patient;
      return Response.json(cfg.service === "patient-health" ?
        { resourceType: "Bundle", type: "searchset", entry: [{ resource: { resourceType: "Condition", subject: { reference: `Patient/${subject}` }, code: { text: "DO_NOT_EXPOSE_CONDITION" } } }] } :
        { patientRequest: { patientIcn: subject, serviceType: "PrimaryCare" }, processingStatus: "successful", eligible: true, patientAddress: "DO_NOT_EXPOSE_ADDRESS" });
    }
    throw new Error("Unexpected synthetic route");
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

describe("expanded VA account sandbox", () => {
  it("remains disabled by default, refuses production and unapproved hosted origins, and pins discovery metadata", () => {
    for (const service of services) {
      const cfg = loadVaAccountConfig(service, env)!;
      expect(cfg).not.toBeNull();
      expect(cfg.callbackUrl).toBe(env.APP_URL + "/va-account/oauth/" + service + "/callback");
      expect(loadVaAccountConfig(service, { ...env, VA_ACCOUNT_EXPANDED_SANDBOX_ENABLED: "false" })).toBeNull();
      expect(loadVaAccountConfig(service, { ...env, VA_ACCOUNT_ENV: "production" })).toBeNull();
      expect(loadVaAccountConfig(service, { ...env, VERCEL_ENV: "production" })).toBeNull();
      expect(loadVaAccountConfig(service, { ...env, APP_URL: "https://secondary-condition-finder.vercel.app", VERCEL_ENV: "preview", VA_ACCOUNT_EXPANDED_SANDBOX_PREVIEW_ORIGIN: "https://secondary-condition-finder.vercel.app" })).toBeNull();
      expect(loadVaAccountConfig(service, { ...env, APP_URL: "https://unapproved.vercel.app", VERCEL_ENV: "preview" })).toBeNull();
      expect(loadVaAccountConfig(service, { ...env, VA_ACCOUNT_DEMO_FIXTURES: "true" })).toBeNull();
    }
    expect(loadVaAccountConfig("patient-health", env)?.issuer).toBe("https://deptva-eval.okta.com/oauth2/default");
    expect(loadVaAccountConfig("community-care", env)?.issuer).toBe("https://deptva-eval.okta.com/oauth2/aus89xnh1xznM13SK2p7");
  });

  for (const service of services) {
    it(`${service}: consent, exact callback, PKCE, identity, minimal projection and revocation`, async () => {
      for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
      const cfg = loadVaAccountConfig(service, env)!;
      const args = (operation: string) => ({ params: Promise.resolve({ service, operation }) });
      const base = cfg.appOrigin + "/va-account/oauth/" + service;
      const start = (consent: string) => POST(new NextRequest(base + "/start", {
        method: "POST", body: new URLSearchParams({ consent }),
        headers: { origin: cfg.appOrigin, "Content-Type": "application/x-www-form-urlencoded" },
      }), args("start"));
      expect((await start("")).status).toBe(400);
      const response = await start("sandbox-read-only");
      expect(response.status).toBe(200);
      const binding = response.cookies.get(accountTransactionCookieName(service))!.value;
      const authorization = new URL((await response.json()).authorizationUrl);
      expect(authorization.searchParams.get("scope")).toBe(`openid launch/patient ${cfg.scope}`);
      expect(authorization.searchParams.get("redirect_uri")).toBe(cfg.callbackUrl);
      expect(authorization.searchParams.get("code_challenge_method")).toBe("S256");
      const fetcher = wire(cfg, await token(cfg, authorization.searchParams.get("nonce")!));
      const callback = new NextRequest(cfg.callbackUrl + "?code=synthetic-code&state=" + authorization.searchParams.get("state"),
        { headers: { cookie: accountTransactionCookieName(service) + "=" + binding } });
      const completed = await GET(callback, args("callback"));
      expect(completed.headers.get("location")).toBe(cfg.appOrigin + "/va-account?notice=connected");
      const handle = completed.cookies.get(accountCookieName(service))!.value;
      const exchange = fetcher.mock.calls.find(([url]) => String(url) === cfg.tokenUrl)![1]!;
      const verifier = new URLSearchParams(exchange.body as URLSearchParams).get("code_verifier")!;
      expect(createHash("sha256").update(verifier).digest("base64url")).toBe(authorization.searchParams.get("code_challenge"));
      const store = loadAccountStore(cfg, env)!;
      const result = await loadAccountData(cfg, store, handle);
      expect(result).toEqual(service === "patient-health" ?
        { status: "connected", service, data: { count: 1 } } :
        { status: "connected", service, data: { result: "likely-eligible" } });
      expect(JSON.stringify(result)).not.toMatch(/synthetic-patient|DO_NOT_EXPOSE/);
      expect(await readAccountSession(cfg, store, handle, { force: true })).toBeNull();
      const replay = await GET(callback, args("callback"));
      expect(replay.headers.get("location")).toBe(cfg.appOrigin + "/va-account?notice=connection-failed");
      const disconnect = await POST(new NextRequest(base + "/disconnect", { method: "POST",
        headers: { origin: cfg.appOrigin, cookie: accountCookieName(service) + "=" + handle } }), args("disconnect"));
      expect(disconnect.headers.get("location")).toBe(cfg.appOrigin + "/va-account?notice=disconnected");
      expect(await readAccountSession(cfg, store, handle)).toBeNull();
    });

    it(`${service}: rejects incorrect scope, no launch patient, refresh token or invalid identity`, async () => {
      const cfg = loadVaAccountConfig(service, env)!;
      for (const changes of [{ patient: undefined }, { scope: `openid launch/patient ${cfg.scope} patient/*.read` },
        { scope: `openid ${cfg.scope}` }, { refresh_token: "unrequested-refresh" }, { id_token: "not-a-token" }]) {
        const store = createMemoryAccountStore(env.VA_ACCOUNT_SESSION_SECRET);
        const login = await startAccountLogin(cfg, store);
        const query = new URL(login.url).searchParams;
        wire(cfg, await token(cfg, query.get("nonce")!), changes);
        await expect(completeAccountLogin(cfg, store, new URLSearchParams({ state: query.get("state")!, code: "synthetic-code" }), login.binding)).rejects.toThrow();
      }
    });

    it(`${service}: refuses cross-patient records`, async () => {
      const cfg = loadVaAccountConfig(service, env)!;
      const store = createMemoryAccountStore(env.VA_ACCOUNT_SESSION_SECRET);
      const login = await startAccountLogin(cfg, store);
      const query = new URL(login.url).searchParams;
      wire(cfg, await token(cfg, query.get("nonce")!), {}, true);
      const handle = await completeAccountLogin(cfg, store, new URLSearchParams({ state: query.get("state")!, code: "synthetic-code" }), login.binding);
      expect(await loadAccountData(cfg, store, handle)).toEqual({ status: "unavailable" });
      expect(await disconnectAccount(cfg, store, handle)).toEqual({ cleared: true, revoked: true });
    });
  }
});
