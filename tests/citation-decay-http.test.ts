import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashContent, mapWithConcurrency, probeUrlWithContent as probe } from "../scripts/audit-citation-decay";

const article = "<html><body>Authoritative source fixture</body></html>";
const probeUrlWithContent = (url: string, digest: string | null) => probe(url, digest, { allowPrivateIps: true });
let redirectCycleGetRequests = 0;
const server = createServer((req, res) => {
  if (req.url?.startsWith("/bad-head-")) {
    res.writeHead(302, { location: req.url.endsWith("malformed") ? "https://[" : "ftp://example.org/file" }).end();
    return;
  }
  if (req.url === "/unblock-redirect") {
    res.writeHead(302, { location: "https://unblock.federalregister.gov/" }).end();
    return;
  }
  if (req.method === "HEAD") { res.writeHead(200).end(); return; }
  switch (req.url) {
    case "/challenge": res.writeHead(203).end('<script>const challengeId = "fixture";</script>'); break;
    case "/redirect": res.writeHead(302, { location: "/article" }).end(); break;
    case "/bad-get-malformed": res.writeHead(302, { location: "https://[" }).end(); break;
    case "/bad-get-scheme": res.writeHead(302, { location: "file:///etc/passwd" }).end(); break;
    case "/redirect-cycle":
      redirectCycleGetRequests += 1;
      res.writeHead(302, { location: "/redirect-cycle" }).end();
      break;
    case "/missing": res.writeHead(404).end("Gone"); break;
    case "/huge": res.writeHead(200).end("x".repeat(2 * 1024 * 1024 + 1)); break;
    default: res.writeHead(200).end(article);
  }
});
let base = "";
beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => { await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); });

describe("citation-decay HTTP interface", () => {
  it("blocks localhost without the test-only opt-in", async () => {
    expect(await probe(`${base}/article`, null)).toMatchObject({ ok: false, status: 0, errorCode: "EPRIVATEADDR" });
  });
  it("compares an actual GET body with the recorded digest", async () => {
    expect(await probeUrlWithContent(`${base}/article`, hashContent(article))).toMatchObject({ ok: true, drift: false, digestCompared: true });
  });
  it("does not credit a 203 challenge as source health or drift", async () => {
    expect(await probeUrlWithContent(`${base}/challenge`, hashContent(article))).toMatchObject({ ok: false, blocked: true, blockedReason: "non-authoritative-status" });
  });
  it("follows a GET redirect even after HEAD succeeded", async () => {
    expect(await probeUrlWithContent(`${base}/redirect`, null)).toMatchObject({ ok: true, status: 200, body: article });
  });
  it("does not treat a Federal Register unblock interstitial as source health", async () => {
    expect(await probeUrlWithContent(`${base}/unblock-redirect`, null)).toMatchObject({
      ok: false, status: 302, blocked: true, blockedReason: "interstitial-redirect",
    });
  });
  it("stops following GET redirects after the redirect budget", async () => {
    redirectCycleGetRequests = 0;
    expect(await probeUrlWithContent(`${base}/redirect-cycle`, null)).toMatchObject({ ok: false, status: 302 });
    expect(redirectCycleGetRequests).toBe(6);
  });
  it.each(["head", "get"])("isolates malformed and non-HTTP %s redirects", async (method) => {
    for (const kind of ["malformed", "scheme"]) {
      expect(await probeUrlWithContent(`${base}/bad-${method}-${kind}`, null)).toMatchObject({
        ok: false, status: 302, errorCode: "invalid-redirect",
      });
    }
    expect(await probeUrlWithContent(`${base}/article`, null)).toMatchObject({ ok: true, status: 200 });
  });
  it("completes a concurrent sweep containing an invalid redirect", async () => {
    const results = await mapWithConcurrency(
      [`${base}/bad-head-malformed`, `${base}/article`].map((url) => () => probeUrlWithContent(url, null)),
      2,
    );
    expect(results).toMatchObject([
      { ok: false, status: 302, errorCode: "invalid-redirect" },
      { ok: true, status: 200, body: article },
    ]);
  });
  it("still flags real link rot", async () => {
    expect(await probeUrlWithContent(`${base}/missing`, null)).toMatchObject({ ok: false, status: 404 });
  });
  it("never compares a truncated body as though it were a complete source", async () => {
    const result = await probeUrlWithContent(`${base}/huge`, hashContent(article));
    expect(result).toMatchObject({ ok: false, blocked: true, blockedReason: "body-too-large" });
    expect(result).not.toHaveProperty("drift");
  });
});
