import "server-only";

import { createHash, createHmac } from "node:crypto";

import { isDistributedRuntime } from "@/lib/runtime-deployment";
import { openSessionPayload, sealSessionPayload } from "@/lib/workflow-session-crypto";

import { type AccountEnv, type VaAccountConfig } from "./config";

export type AccountReadOutcome =
  | { status: "found"; value: unknown }
  | { status: "missing" }
  | { status: "unavailable" };

export interface AccountStore {
  put(key: string, value: unknown, ttlSeconds: number): Promise<boolean>;
  read(key: string): Promise<unknown | null>;
  // `read` folds an absent entry and an unreachable store into `null`. Callers
  // that show state to a visitor need to tell those apart, so this variant
  // keeps the reason the value could not be read.
  readOutcome(key: string): Promise<AccountReadOutcome>;
  consume(key: string): Promise<unknown | null>;
  replace(key: string, expected: unknown, value: unknown, ttlSeconds: number): Promise<boolean>;
  remove(key: string): Promise<boolean>;
}

class MemoryAccountStore implements AccountStore {
  private entries = new Map<string, { sealed: string; expiresAt: number }>();
  constructor(private secret: string) {}
  private live(key: string) {
    for (const [id, entry] of this.entries) {
      if (entry.expiresAt <= Date.now()) this.entries.delete(id);
    }
    return this.entries.get(key);
  }
  async put(key: string, value: unknown, ttlSeconds: number) {
    if (this.live(key) || this.entries.size >= 256) return false;
    this.entries.set(key, { sealed: sealSessionPayload(value, this.secret, { maxAgeSeconds: ttlSeconds }), expiresAt: Date.now() + ttlSeconds * 1000 });
    return true;
  }
  async readOutcome(key: string): Promise<AccountReadOutcome> {
    const entry = this.live(key);
    if (!entry) return { status: "missing" };
    const value = openSessionPayload(entry.sealed, this.secret);
    return value === null ? { status: "missing" } : { status: "found", value };
  }
  async read(key: string) {
    const outcome = await this.readOutcome(key);
    return outcome.status === "found" ? outcome.value : null;
  }
  async consume(key: string) {
    const entry = this.live(key);
    this.entries.delete(key);
    return entry ? openSessionPayload(entry.sealed, this.secret) : null;
  }
  async replace(key: string, expected: unknown, value: unknown, ttlSeconds: number) {
    const entry = this.live(key);
    if (!entry || JSON.stringify(openSessionPayload(entry.sealed, this.secret)) !== JSON.stringify(expected)) return false;
    this.entries.set(key, { sealed: sealSessionPayload(value, this.secret, { maxAgeSeconds: ttlSeconds }), expiresAt: Date.now() + ttlSeconds * 1000 });
    return true;
  }
  async remove(key: string) {
    this.entries.delete(key);
    return true;
  }
}

export function createMemoryAccountStore(secret: string): AccountStore {
  return new MemoryAccountStore(secret);
}

/** One bounded exchange; abort covers response body, not just headers. */
export async function boundedAccountJson(response: Response, maxBytes: number): Promise<unknown> {
  if (!response.body) throw new Error("Account response unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        throw new Error("Account response exceeds limit");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

class SharedAccountStore implements AccountStore {
  constructor(private url: string, private token: string, private secret: string) {}
  private key(key: string) { return `va:account:sandbox:${key}`; }
  // A cleartext HMAC of the plaintext payload (keyed on the session secret) is
  // stored ahead of the sealed payload. Compare-and-swap compares this token
  // against whatever the store currently holds, so a refresh that began on one
  // instance stays correct when the follow-up write lands on another instance —
  // no process-local record of "the last value this instance read" is required.
  private casToken(value: unknown): string {
    return createHmac("sha256", this.secret).update(JSON.stringify(value)).digest("base64url");
  }
  private encode(value: unknown, ttlSeconds: number): string {
    return `${this.casToken(value)}::${sealSessionPayload(value, this.secret, { maxAgeSeconds: ttlSeconds })}`;
  }
  private decode(stored: string): string | null {
    const separator = stored.indexOf("::");
    return separator < 0 ? null : stored.slice(separator + 2);
  }
  private async command(command: unknown[]): Promise<{ success: boolean; result: unknown }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 750);
    try {
      const response = await fetch(this.url, {
        method: "POST", redirect: "error", cache: "no-store", signal: controller.signal,
        headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
        body: JSON.stringify(command),
      });
      if (!response.ok) return { success: false, result: null };
      const data = await boundedAccountJson(response, 128 * 1024);
      if (!data || typeof data !== "object" || Array.isArray(data) || "error" in data || !("result" in data)) return { success: false, result: null };
      return { success: true, result: data.result };
    } catch {
      // No exception, token, URL, or command body enters a logging sink.
      return { success: false, result: null };
    } finally { clearTimeout(timer); }
  }
  async put(key: string, value: unknown, ttlSeconds: number) {
    const reply = await this.command(["SET", this.key(key), this.encode(value, ttlSeconds), "NX", "EX", String(ttlSeconds)]);
    return reply.success && reply.result === "OK";
  }
  async readOutcome(key: string): Promise<AccountReadOutcome> {
    const reply = await this.command(["GET", this.key(key)]);
    if (!reply.success) return { status: "unavailable" };
    if (typeof reply.result !== "string") return { status: "missing" };
    const sealed = this.decode(reply.result);
    if (sealed === null) return { status: "missing" };
    const opened = openSessionPayload(sealed, this.secret);
    if (opened === null) return { status: "missing" };
    return { status: "found", value: opened };
  }
  async read(key: string) {
    const outcome = await this.readOutcome(key);
    return outcome.status === "found" ? outcome.value : null;
  }
  async consume(key: string) {
    // GETDEL is atomic: concurrent/replayed callbacks cannot both redeem.
    const reply = await this.command(["GETDEL", this.key(key)]);
    if (!reply.success || typeof reply.result !== "string") return null;
    const sealed = this.decode(reply.result);
    return sealed === null ? null : openSessionPayload(sealed, this.secret);
  }
  async replace(key: string, expected: unknown, value: unknown, ttlSeconds: number) {
    // Store-level CAS: the script compares the stored content token against the
    // token for the value this caller believes is current, then swaps in a single
    // atomic EVAL. A refresh completed on another instance changes the stored
    // token first, so a stale writer fails closed instead of resurrecting it.
    const expectedToken = this.casToken(expected);
    const encoded = this.encode(value, ttlSeconds);
    const script = "local current = redis.call('GET', KEYS[1]) if current == false then return 0 end local separator = string.find(current, '::', 1, true) if not separator then return 0 end if string.sub(current, 1, separator - 1) == ARGV[1] then redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3]) return 1 end return 0";
    const reply = await this.command(["EVAL", script, "1", this.key(key), expectedToken, encoded, String(ttlSeconds)]);
    return reply.success && reply.result === 1;
  }
  async remove(key: string) {
    const reply = await this.command(["DEL", this.key(key)]);
    return reply.success && (reply.result === 0 || reply.result === 1);
  }
}

// Next dev can instantiate this module separately for route handlers and RSC
// pages. Keep the explicitly local, encrypted store shared within that one
// process, so a successful callback is readable by the account page. Do not
// initialize it until the existing loopback/non-distributed gate admits it.
function localAccountStores(): Map<string, AccountStore> {
  const runtime = globalThis as typeof globalThis & {
    __scfLocalVaAccountStores?: Map<string, AccountStore>;
  };
  return runtime.__scfLocalVaAccountStores ??= new Map<string, AccountStore>();
}

export function loadAccountStore(config: VaAccountConfig, env: AccountEnv = process.env): AccountStore | null {
  const url = env.VA_ACCOUNT_STORE_URL?.trim();
  const token = env.VA_ACCOUNT_STORE_TOKEN?.trim();
  if (url && token) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.search || parsed.hash) return null;
      return new SharedAccountStore(parsed.toString(), token, config.encryptionSecret);
    } catch { return null; }
  }
  // No implicit in-memory fallback on a hosted or production-mode runtime. The
  // classification comes from the shared fact (`runtime-deployment.ts`) rather
  // than a private marker list, so this store cannot disagree with the VA
  // cache and rate limiter about what "distributed" means.
  if (env.VA_ACCOUNT_LOCAL_ONLY !== "true" || isDistributedRuntime(env) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(new URL(config.appOrigin).hostname)) return null;
  const key = createHash("sha256").update(config.encryptionSecret).digest("hex");
  const localStores = localAccountStores();
  let store = localStores.get(key);
  if (!store) { store = createMemoryAccountStore(config.encryptionSecret); localStores.set(key, store); }
  return store;
}
