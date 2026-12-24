/**
 * Synthetic VA OAuth lifecycle browser regression. Never contact VA or use
 * real credentials. Run from a clean checkout without .env files under Node 22.
 * The actual Next routes, PKCE, encrypted memory store and signed demo
 * provider run unchanged; Playwright intercepts only the provider navigation.
 * This is local browser evidence, not a credentialed VA sandbox test.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

assert.equal(process.versions.node.split(".")[0], "22", "Run with Node 22");
assert(!readdirSync(".").some(name => name.startsWith(".env") &&
  ![".env.example", ".env.template"].includes(name)),
  "Use an isolated checkout with no private .env files");

const reservation = createServer();
await new Promise((resolve, reject) => reservation.once("error", reject).listen(0, "127.0.0.1", resolve));
const port = reservation.address().port;
await new Promise(resolve => reservation.close(resolve));
const origin = `http://localhost:${port}`;
const account = `${origin}/va-account`;
const provider = "https://sandbox-api.va.gov";
const authPaths = {
  ratings: "/oauth2/veteran-verification/v1/authorization",
  claims: "/oauth2/claims/v1/authorization",
};
const scopes = {
  ratings: "disability_rating_summary.read",
  claims: "claim.read",
};
const clientId = service => `synthetic-browser-${service}`;
const sessionName = service => `va-account-${service}`;
const transactionName = service => `va-account-login-${service}`;
const opaque = /^[A-Za-z0-9_-]{43}$/;
const tokenPattern = /va-account-demo-(?:access-token|refresh-token|subject)|synthetic-browser-code/;

// Do not inherit credentials, deployment markers, or NODE_OPTIONS. Also
// refuse any unexpected server fetch outside loopback before it can leave
// the process, even if the provider fixture were accidentally bypassed.
const networkGuard = `const f=globalThis.fetch; globalThis.fetch=(input,init)=>{
  const url=new URL(typeof input==="string"?input:input instanceof URL?input.href:input.url);
  // Next dev checks its own release tags. Return a fixed offline response
  // for the two exact framework metadata/advisory calls; never contact the
  // registry. The required CI dependency audit is a separate, unchanged gate.
  const method=init?.method??(typeof input==="object"&&"method" in input?input.method:"GET");
  if((url.href==="https://registry.npmjs.org/-/package/next/dist-tags"&&method==="GET")||
     (url.href==="https://registry.npmjs.org/-/npm/v1/security/advisories/bulk"&&method==="POST"))
    return Promise.resolve(new Response(null,{status:503}));
  if(![${JSON.stringify(origin)}, ${JSON.stringify(`http://127.0.0.1:${port}`)}].includes(url.origin)) {
    process.stderr.write("VA_BROWSER_TEST_BLOCKED_EGRESS\\n");
    throw new Error("Synthetic browser test blocked external fetch");
  } return f(input,init);
};`;
const env = Object.fromEntries(["PATH", "HOME", "USER", "LOGNAME", "TMPDIR", "TMP", "TEMP", "SystemRoot"]
  .filter(key => process.env[key] !== undefined).map(key => [key, process.env[key]]));
Object.assign(env, {
  NODE_ENV: "development", NEXT_TELEMETRY_DISABLED: "1",
  NODE_OPTIONS: `--import=data:text/javascript,${encodeURIComponent(networkGuard)}`,
  APP_URL: origin, VA_ACCOUNT_SANDBOX_ENABLED: "true", VA_ACCOUNT_ENV: "sandbox",
  VA_ACCOUNT_LOCAL_ONLY: "true", VA_ACCOUNT_DEMO_FIXTURES: "true",
  VA_ACCOUNT_DEMO_FAULT: "none",
  VA_ACCOUNT_SESSION_SECRET: crypto.randomBytes(32).toString("hex"),
  VA_ACCOUNT_RATINGS_CLIENT_ID: clientId("ratings"),
  VA_ACCOUNT_CLAIMS_CLIENT_ID: clientId("claims"),
});
const next = spawn(process.execPath, [join("node_modules", "next", "dist", "bin", "next"),
  "dev", "-H", "127.0.0.1", "-p", String(port)], {
  env, detached: process.platform !== "win32", stdio: ["ignore", "pipe", "pipe"],
});
let serverExited = false;
let blockedEgress = false;
let serverError = false;
next.on("exit", () => { serverExited = true; });
next.on("error", () => { serverError = true; });
for (const stream of [next.stdout, next.stderr]) {
  stream.on("data", chunk => {
    if (String(chunk).includes("VA_BROWSER_TEST_BLOCKED_EGRESS")) blockedEgress = true;
    // Do not persist or print server logs: callback URLs contain code/state.
  });
}
let browser;
const results = [];
let stage = "boot";
const pass = name => { results.push(name); console.log(`PASS: ${name}`); };
const noToken = value => assert(!tokenPattern.test(value), "Synthetic token/code escaped its expected boundary");
const callbackFor = service => `${origin}/va-account/oauth/${service}/callback`;
const waitNotice = async (page, notice) => {
  await page.waitForURL(url => url.origin === origin && url.pathname === "/va-account" &&
    url.searchParams.get("notice") === notice, { timeout: 30_000 });
};
try {
  for (let attempt = 0; attempt < 120; attempt++) {
    assert(!serverExited && !serverError, "Isolated dev server exited");
    try {
      const response = await fetch(`${origin}/api/health`, { signal: AbortSignal.timeout(2_000) });
      if (response.ok) break;
    } catch { /* startup */ }
    assert(attempt < 119, "Isolated dev server never became healthy");
    await delay(1_000);
  }
  const executablePath = process.env.CHROME_PATH ||
    (process.platform === "darwin" && existsSync("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
      ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : undefined);
  browser = await chromium.launch({
    headless: true, executablePath,
    args: ["--disable-background-networking", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1"],
  });
  const context = await browser.newContext({ serviceWorkers: "block" });
  const unexpected = [];
  let providerContractFailed = false;
  let outcome = "tamper";
  const callbacks = new Map();
  const bindings = new Map(); // Original synthetic HttpOnly bindings, retained in memory only.
  const providerVisits = [];
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) {
      // Only the callback may contain the synthetic authorization code.
      if (!url.pathname.endsWith("/callback")) noToken(url.href);
      return route.continue();
    }
    const service = Object.keys(authPaths).find(s => url.pathname === authPaths[s]);
    if (url.origin !== provider || !service || !route.request().isNavigationRequest()) {
      unexpected.push(url.origin);
      return route.abort();
    }
    try {
      const params = url.searchParams;
      assert.equal(params.get("client_id"), clientId(service));
      assert.equal(params.get("redirect_uri"), callbackFor(service));
      assert.equal(params.get("scope"), `openid offline_access ${scopes[service]}`);
      assert.equal(params.get("response_type"), "code");
      assert.equal(params.get("code_challenge_method"), "S256");
      for (const field of ["state", "nonce", "code_challenge"]) assert(opaque.test(params.get(field) ?? ""));
      assert(!params.has("code_verifier"));
      const transaction = (await context.cookies(origin)).find(cookie => cookie.name === transactionName(service));
      assert(transaction?.httpOnly && transaction.sameSite === "Lax" && transaction.path === "/" &&
        opaque.test(transaction.value), "Missing or unsafe single-use binding cookie");
      assert(transaction.expires > Date.now() / 1000 && transaction.expires <= Date.now() / 1000 + 305,
        "Unexpected binding expiry");
      const callback = new URL(callbackFor(service));
      callback.searchParams.set("state", outcome === "tamper" ? "X".repeat(43) : params.get("state"));
      if (outcome === "deny") callback.searchParams.set("error", "access_denied");
      else callback.searchParams.set("code", "synthetic-browser-code");
      providerVisits.push(service);
      if (outcome === "success") {
        callbacks.set(service, callback.href);
        bindings.set(service, transaction);
      }
      return await route.fulfill({ status: 302, headers: { location: callback.href }, body: "" });
    } catch {
      providerContractFailed = true;
      return route.abort();
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const section = service => page.locator(`section[aria-labelledby="account-${service}"]`);
  const cookies = () => context.cookies(account);
  const hasCookie = async name => (await cookies()).some(cookie => cookie.name === name);
  const storageSafe = async () => {
    const visible = await page.evaluate(() => JSON.stringify({
      html: document.documentElement.outerHTML, cookies: document.cookie,
      local: Object.entries(localStorage), session: Object.entries(sessionStorage),
    }));
    noToken(visible);
    for (const cookie of await cookies()) {
      if (cookie.name.startsWith("va-account-")) {
        assert(!visible.includes(cookie.value), "Opaque account handle escaped the cookie boundary");
      }
    }
    assert(!(await page.evaluate(() => document.cookie)).includes("va-account-"),
      "Session or transaction cookie visible to JavaScript");
    assert(!new URL(page.url()).searchParams.has("code") && !new URL(page.url()).searchParams.has("state"),
      "Callback parameters retained on landing URL");
  };
  const connect = async (service, mode, notice) => {
    outcome = mode;
    await section(service).getByRole("checkbox").check();
    await section(service).getByRole("button", { name: `Connect sandbox ${service}` }).click();
    await waitNotice(page, notice);
    await storageSafe();
    assert(!(await hasCookie(transactionName(service))), "Transaction binding survived callback");
  };
  stage = "consent";
  await page.goto(account, { timeout: 90_000 });
  const ratings = section("ratings");
  await ratings.getByRole("checkbox").waitFor();
  assert(!(await ratings.getByRole("checkbox").isChecked()));
  await ratings.getByRole("button", { name: "Connect sandbox ratings" }).click();
  assert.equal(await ratings.getByRole("checkbox").evaluate(el => el.validity.valueMissing), true);
  assert.equal(providerVisits.length, 0);
  assert(!(await hasCookie(transactionName("ratings"))));
  const start = `${account}/oauth/ratings/start`;
  const missing = await context.request.post(start, { form: {}, headers: { origin } });
  assert.equal(missing.status(), 400);
  const foreign = await context.request.post(start, { form: { consent: "sandbox-read-only" },
    headers: { origin: "https://untrusted.invalid" } });
  assert.equal(foreign.status(), 403);
  assert(!(await hasCookie(transactionName("ratings"))));
  pass("Browser and server reject absent consent; foreign origin rejected");

  stage = "tampered callback";
  await connect("ratings", "tamper", "connection-failed");
  assert(!(await hasCookie(sessionName("ratings"))));
  assert.equal(await ratings.getByText("Combined disability rating:").count(), 0);
  pass("Tampered state fails closed without a session");
  await delay(2_100); // actual service login pacing remains enforced

  stage = "ratings authorization";
  await connect("ratings", "success", "connected");
  await ratings.getByText("Combined disability rating:").waitFor();
  assert((await ratings.innerText()).includes("70%"));
  const ratingCookie = (await cookies()).find(cookie => cookie.name === sessionName("ratings"));
  assert(ratingCookie?.httpOnly && ratingCookie.sameSite === "Strict" &&
    ratingCookie.path === "/va-account" && opaque.test(ratingCookie.value));
  assert(ratingCookie.expires > Date.now() / 1000 && ratingCookie.expires <= Date.now() / 1000 + 1805);
  assert(!(await hasCookie(sessionName("claims"))));
  pass("Real ratings callback, safe opaque session, and synthetic read");

  stage = "claims denial";
  await delay(2_100);
  await connect("claims", "deny", "connection-failed");
  assert(!(await hasCookie(sessionName("claims"))));
  assert(await hasCookie(sessionName("ratings")));
  assert.equal(await section("claims").getByText(/claim status record\(s\)/).count(), 0);
  pass("Provider denial does not create a claims session or clear ratings");
  await delay(2_100);

  stage = "claims authorization";
  await connect("claims", "success", "connected");
  await section("claims").getByText("3 claim status record(s) returned by the sandbox.").waitFor();
  const claimCookie = (await cookies()).find(cookie => cookie.name === sessionName("claims"));
  assert(claimCookie?.httpOnly && claimCookie.sameSite === "Strict" &&
    claimCookie.path === "/va-account" && opaque.test(claimCookie.value));
  assert.notEqual(claimCookie.value, ratingCookie.value);
  assert(await hasCookie(sessionName("ratings")));
  pass("Claims authorized independently; separate opaque session");

  stage = "ratings disconnect";
  await delay(2_100);
  await ratings.getByRole("button", { name: "Disconnect sandbox ratings" }).click();
  await waitNotice(page, "disconnected");
  assert(!(await hasCookie(sessionName("ratings"))));
  assert(await hasCookie(sessionName("claims")));
  assert.equal(await ratings.getByText("Combined disability rating:").count(), 0);
  await storageSafe();
  // Reinsert the old handle in a separate fresh browser context: cookie removal
  // alone is not enough, the server must have deleted the session as well.
  const stale = await browser.newContext({ serviceWorkers: "block" });
  try {
    await stale.route("**/*", route => new URL(route.request().url()).origin === origin ?
      route.continue() : route.abort());
    await stale.addCookies([ratingCookie]);
    const stalePage = await stale.newPage();
    await stalePage.goto(account);
    await stalePage.getByText("No active sandbox connection. Connect again if your session has expired.").waitFor();
    assert.equal(await stalePage.getByText("Combined disability rating:").count(), 0);
  } finally { await stale.close(); }
  pass("Disconnect removes cookie and server session without affecting claims");

  stage = "replay and claims disconnect";
  await delay(2_100);
  // Replay the exact successful callback with its original, still-unexpired
  // HttpOnly binding. Merely omitting the cookie tests the input guard, not
  // whether the stored transaction was consumed on the first redemption.
  const originalBinding = bindings.get("ratings");
  const replayUrl = callbacks.get("ratings");
  assert(originalBinding && replayUrl, "Missing successful synthetic callback evidence");
  assert(originalBinding.expires > Date.now() / 1000, "Original binding expired before replay");
  await context.addCookies([originalBinding]);
  const [replayRequest] = await Promise.all([
    page.waitForRequest(request => request.url() === replayUrl && request.isNavigationRequest()),
    page.goto(replayUrl),
  ]);
  const replayCookies = (await replayRequest.headerValue("cookie") ?? "").split(/;\s*/);
  assert(replayCookies.includes(`${originalBinding.name}=${originalBinding.value}`),
    "Original synthetic binding was not sent on replay");
  await waitNotice(page, "connection-failed");
  assert(!(await hasCookie(transactionName("ratings"))), "Replayed binding survived callback");
  assert(!(await hasCookie(sessionName("ratings"))));
  assert(await hasCookie(sessionName("claims")));
  await section("claims").getByRole("button", { name: "Disconnect sandbox claims" }).click();
  await waitNotice(page, "disconnected");
  assert(!(await hasCookie(sessionName("claims"))));
  assert.equal(await section("claims").getByText(/claim status record\(s\)/).count(), 0);
  await storageSafe();
  assert.equal(unexpected.length, 0, "Unexpected browser egress");
  assert(!providerContractFailed, "Provider contract assertion failed");
  assert(!blockedEgress, "Unexpected server egress");
  assert.deepEqual(providerVisits, ["ratings", "ratings", "claims", "claims"]);
  pass("Callback replay rejected; claims disconnect and both egress guards pass");
  console.log(`Synthetic browser lifecycle: ${results.length}/7 passed`);
} catch (error) {
  // Only the fixed stage and error class; Playwright's exception may include
  // full navigation URLs, so do not print raw exception text.
  console.error(`Synthetic browser lifecycle failed at ${stage} (${error.name}); ${results.length}/7 passed`);
  console.error(String(error.stack).split("\n").find(line => line.includes("va-oauth-lifecycle.mjs:"))?.match(/va-oauth-lifecycle\.mjs:\d+:\d+/)?.[0] ?? "No local frame");
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (!serverExited && !serverError) {
    try { process.kill(process.platform === "win32" ? next.pid : -next.pid, "SIGTERM"); } catch { /* exited */ }
    for (let attempt = 0; attempt < 20 && !serverExited; attempt++) await delay(200);
    if (!serverExited) {
      try { process.kill(process.platform === "win32" ? next.pid : -next.pid, "SIGKILL"); } catch { /* exited */ }
    }
  }
}

