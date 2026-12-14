import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/admin/cache-clear/route";

const SECRET = "k".repeat(48);

/** Build a POST request with the operator bearer token and an optional prefix. */
function postWith(prefix?: string): Request {
  const url = new URL("https://example.test/api/admin/cache-clear");
  if (prefix !== undefined) url.searchParams.set("prefix", prefix);
  return new Request(url, { method: "POST", headers: { authorization: `Bearer ${SECRET}` } });
}

describe("/api/admin/cache-clear prefix validation", () => {
  beforeEach(() => {
    vi.stubEnv("REGULATORY_SYNC_SECRET", SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("accepts documented prefixes (charset + length)", async () => {
    for (const prefix of ["forms-finder:", "va-forms", "benefits-reference-data:"]) {
      const response = await POST(postWith(prefix));
      expect(response.status, `prefix: ${prefix}`).toBe(200);
      const body = await response.json();
      expect(body.ok, `prefix: ${prefix}`).toBe(true);
      expect(body.prefix, `prefix: ${prefix}`).toBe(prefix);
    }
  });

  it("clears everything when prefix omitted or empty string", async () => {
    for (const prefix of [undefined, ""]) {
      const response = await POST(postWith(prefix));
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.ok).toBe(true);
      expect(body.prefix).toBeNull();
    }
  });

  it("rejects invalid prefix with 400 and a fixed error (no echo)", async () => {
    for (const bad of [
      "bad prefix!",          // space not allowed
      "a".repeat(65),         // exceeds 64 chars
      "forms finder",         // space
      "x".repeat(200),        // far exceeds cap
      "prefix@domain",        // @ not in charset
    ]) {
      const response = await POST(postWith(bad));
      expect(response.status, `bad prefix: ${bad}`).toBe(400);
      const body = await response.json();
      expect(body).toEqual({ ok: false, error: "Invalid cache-clear prefix." });
    }
  });
});