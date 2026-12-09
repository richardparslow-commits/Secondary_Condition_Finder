import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

import { isDistributedRuntime } from "./runtime-deployment";

import { type RuntimeEnvironment } from "./runtime-deployment";

const COOKIE_VERSION = "v2";
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
export const MIN_WORKFLOW_SESSION_SECRET_LENGTH = 32;
export const WORKFLOW_SESSION_MAX_AGE_SECONDS = 30 * 60;
// F-06: development-only fallback — 47 chars, so it passes the 32-char minimum
// in non-production, but `workflowSessionSecret()` throws before returning it
// in production or any distributed runtime (fail-closed): a shared/multi-instance
// deployment must not seal sessions with a hardcoded key, even for a moment.
// The constant is intentionally kept in source so `tests/secret-fallback-contract`
// can assert the prod guard; it never reaches a cookie or log in a production
// or distributed runtime. No rotation needed.
const DEVELOPMENT_ONLY_SECRET =
  "development-only-workflow-session-secret-not-for-production";

interface SessionEnvelope {
  issuedAt: number;
  expiresAt: number;
  payload: unknown;
}

interface SealSessionOptions {
  nowMs?: number;
  maxAgeSeconds?: number;
}

interface OpenSessionOptions {
  nowMs?: number;
}

export function workflowSessionSecret(): string {
  // REL-04 follow-up, retired: the legacy `SECONDARY_WORKFLOW_SESSION_SECRET`
  // fallback is no longer read. Only the primary variable is accepted, so the
  // seal/open path and `workflowSessionRuntimeReady()` resolve the secret
  // identically — a deployment cannot seal sessions with a key the readiness
  // probe ignores.
  const configured = process.env.WORKFLOW_SESSION_SECRET;

  if (
    configured &&
    configured.length >= MIN_WORKFLOW_SESSION_SECRET_LENGTH
  ) {
    return configured;
  }

  // `isDistributedRuntime()` already covers NODE_ENV=production
  // (case-insensitively) and every known serverless/multi-instance marker
  // (Vercel, AWS Lambda, Azure Functions, Cloud Run). The explicit NODE_ENV
  // check is retained for clarity; both directions fail closed.
  if (isDistributedRuntime() || process.env.NODE_ENV === "production") {
    throw new Error(
      `WORKFLOW_SESSION_SECRET must be configured with at least ${MIN_WORKFLOW_SESSION_SECRET_LENGTH} characters in production or a distributed runtime.`,
    );
  }

  // #9 observability: make non-production fallback explicit in logs
  if (process.env.NODE_ENV !== "test") {
    console.warn("[workflow-session] Using development-only session secret — not for production. Set WORKFLOW_SESSION_SECRET.");
  }

  return DEVELOPMENT_ONLY_SECRET;
}

function encryptionKey(secret: string): Buffer {
  return createHash("sha256").update(secret, "utf8").digest();
}

function isSessionEnvelope(value: unknown): value is SessionEnvelope {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<SessionEnvelope>;
  return (
    Number.isSafeInteger(candidate.issuedAt) &&
    Number.isSafeInteger(candidate.expiresAt) &&
    typeof candidate.issuedAt === "number" &&
    typeof candidate.expiresAt === "number" &&
    candidate.issuedAt >= 0 &&
    candidate.expiresAt > candidate.issuedAt &&
    Object.prototype.hasOwnProperty.call(candidate, "payload")
  );
}

export function sealSessionPayload(
  payload: unknown,
  secret = workflowSessionSecret(),
  options: SealSessionOptions = {},
): string {
  if (secret.length < MIN_WORKFLOW_SESSION_SECRET_LENGTH) {
    throw new Error(
      `Workflow session secret must contain at least ${MIN_WORKFLOW_SESSION_SECRET_LENGTH} characters.`,
    );
  }

  const nowMs = options.nowMs ?? Date.now();
  const maxAgeSeconds = options.maxAgeSeconds ?? WORKFLOW_SESSION_MAX_AGE_SECONDS;
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
    throw new Error("Workflow session issuance time must be a non-negative integer.");
  }
  if (!Number.isSafeInteger(maxAgeSeconds) || maxAgeSeconds <= 0) {
    throw new Error("Workflow session max age must be a positive integer number of seconds.");
  }

  const envelope: SessionEnvelope = {
    issuedAt: nowMs,
    expiresAt: nowMs + maxAgeSeconds * 1000,
    payload,
  };

  if (!Number.isSafeInteger(envelope.expiresAt)) {
    throw new Error("Workflow session expiry exceeds the supported time range.");
  }

  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(secret), iv, {
    authTagLength: AUTH_TAG_BYTES,
  });
  cipher.setAAD(Buffer.from(COOKIE_VERSION, "utf8"));

  const plaintext = Buffer.from(JSON.stringify(envelope), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    COOKIE_VERSION,
    iv.toString("base64url"),
    ciphertext.toString("base64url"),
    tag.toString("base64url"),
  ].join(".");
}

export function openSessionPayload(
  sealed: string,
  secret = workflowSessionSecret(),
  options: OpenSessionOptions = {},
): unknown | null {
  try {
    if (secret.length < MIN_WORKFLOW_SESSION_SECRET_LENGTH) return null;

    const [version, ivValue, ciphertextValue, tagValue, extra] =
      sealed.split(".");
    if (
      version !== COOKIE_VERSION ||
      !ivValue ||
      !ciphertextValue ||
      !tagValue ||
      extra !== undefined
    ) {
      return null;
    }

    const iv = Buffer.from(ivValue, "base64url");
    const ciphertext = Buffer.from(ciphertextValue, "base64url");
    const tag = Buffer.from(tagValue, "base64url");
    if (iv.length !== IV_BYTES || tag.length !== AUTH_TAG_BYTES) return null;

    const decipher = createDecipheriv(
      "aes-256-gcm",
      encryptionKey(secret),
      iv,
      { authTagLength: AUTH_TAG_BYTES },
    );
    decipher.setAAD(Buffer.from(COOKIE_VERSION, "utf8"));
    decipher.setAuthTag(tag);

    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");
    const envelope = JSON.parse(plaintext) as unknown;
    if (!isSessionEnvelope(envelope)) return null;

    const nowMs = options.nowMs ?? Date.now();
    if (!Number.isSafeInteger(nowMs) || nowMs < 0) return null;
    if (nowMs >= envelope.expiresAt) return null;

    return envelope.payload;
  } catch {
    return null;
  }
}

export function workflowSessionRuntimeReady(): boolean {
  if (process.env.NODE_ENV !== "production") return false;

  const configured = process.env.WORKFLOW_SESSION_SECRET;
  if (
    !configured ||
    configured.length < MIN_WORKFLOW_SESSION_SECRET_LENGTH
  ) {
    return false;
  }

  try {
    const probe = {
      kind: "workflow-session-runtime-readiness",
      version: 2,
    };
    const sealed = sealSessionPayload(probe, configured);
    const opened = openSessionPayload(sealed, configured);

    return (
      typeof opened === "object" &&
      opened !== null &&
      "kind" in opened &&
      opened.kind === probe.kind &&
      "version" in opened &&
      opened.version === probe.version
    );
  } catch {
    return false;
  }
}

/**
 * Sandbox account session secret readiness. Mirrors `workflowSessionRuntimeReady()`
 * for `VA_ACCOUNT_SESSION_SECRET`, the key `SharedAccountStore` and the encrypted
 * in-memory fallback use to seal OAuth tokens and identity subjects. It seals and
 * reopens a fixed probe and reports only whether that round trip succeeded — never
 * the secret itself, its length, or any token.
 */
export function vaAccountSessionRuntimeReady(): boolean {
  const configured = process.env.VA_ACCOUNT_SESSION_SECRET;
  if (!configured || configured.length < MIN_WORKFLOW_SESSION_SECRET_LENGTH) return false;

  try {
    const probe = {
      kind: "va-account-session-readiness",
      version: 1,
    };
    const sealed = sealSessionPayload(probe, configured);
    const opened = openSessionPayload(sealed, configured);

    return (
      typeof opened === "object" &&
      opened !== null &&
      "kind" in opened &&
      opened.kind === probe.kind &&
      "version" in opened &&
      opened.version === probe.version
    );
  } catch {
    return false;
  }
}

/**
 * Reports the workflow-session capability regime for this runtime.
 *
 * In a distributed or production runtime, workflow sessions require the
 * `WORKFLOW_SESSION_SECRET` to be configured; otherwise the capability is
 * unavailable. In a single-process non-production runtime, the development
 * fallback is used and the capability is enabled.
 */
export interface WorkflowSessionScope {
  scope: "enabled" | "disabled";
  detail: string;
}

export function workflowSessionScope(
  env: RuntimeEnvironment = process.env,
): WorkflowSessionScope {
  const distributed = isDistributedRuntime(env);
  const secret = env.WORKFLOW_SESSION_SECRET?.trim();
  const configured = (secret?.length ?? 0) >= MIN_WORKFLOW_SESSION_SECRET_LENGTH;

  if (distributed) {
    return {
      scope: configured ? "enabled" : "disabled",
      detail: configured
        ? "Workflow session secret configured and round-trip verified"
        : "Workflow session unavailable in distributed runtime without WORKFLOW_SESSION_SECRET",
    };
  }

  if (env.NODE_ENV?.trim().toLowerCase() === "production") {
    return {
      scope: configured ? "enabled" : "disabled",
      detail: configured
        ? "Workflow session secret configured and round-trip verified"
        : "Workflow session unavailable in production without WORKFLOW_SESSION_SECRET",
    };
  }

  // Single-process non-production: development fallback is used.
  return {
    scope: "enabled",
    detail: "Workflow session using the development-only fallback secret",
  };
}
