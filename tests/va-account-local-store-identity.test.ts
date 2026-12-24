import { randomBytes } from "node:crypto";
import { expect, it, vi } from "vitest";
import { loadVaAccountConfig } from "@/lib/va/account/config";

it("shares the explicitly local encrypted store across route/page module instances, never hosted", async () => {
  const env = {
    APP_URL: "http://localhost:3141", VA_ACCOUNT_SANDBOX_ENABLED: "true",
    VA_ACCOUNT_ENV: "sandbox", VA_ACCOUNT_LOCAL_ONLY: "true",
    VA_ACCOUNT_SESSION_SECRET: randomBytes(32).toString("hex"),
    VA_ACCOUNT_RATINGS_CLIENT_ID: "synthetic-browser-store", NODE_ENV: "test",
  };
  const config = loadVaAccountConfig("ratings", env)!;
  const routeModule = await import("@/lib/va/account/store");
  const routeStore = routeModule.loadAccountStore(config, env)!;
  expect(await routeStore.put("synthetic:handle", { kind: "test" }, 60)).toBe(true);
  // Next may load route and page bundles as distinct module instances.
  vi.resetModules();
  const pageModule = await import("@/lib/va/account/store");
  const pageStore = pageModule.loadAccountStore(config, env)!;
  expect(pageStore).toBe(routeStore);
  expect(await pageStore.read("synthetic:handle")).toEqual({ kind: "test" });
  expect(await pageStore.remove("synthetic:handle")).toBe(true);
  expect(await routeStore.read("synthetic:handle")).toBeNull();
  expect(pageModule.loadAccountStore(config, { ...env, NODE_ENV: "production" })).toBeNull();
  expect(pageModule.loadAccountStore(config, { ...env, VERCEL: "1" })).toBeNull();
  expect(pageModule.loadAccountStore(config, { ...env, VA_ACCOUNT_LOCAL_ONLY: "false" })).toBeNull();
  const other = loadVaAccountConfig("ratings", { ...env, VA_ACCOUNT_SESSION_SECRET: randomBytes(32).toString("hex") })!;
  expect(pageModule.loadAccountStore(other, env)).not.toBe(routeStore);
});

