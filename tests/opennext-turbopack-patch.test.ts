import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import {
  patchNextServerSource,
  patchTurbopackSource,
} from "../scripts/patch-opennext-turbopack.mjs";

const ROOT = process.cwd();
const PATCH_SCRIPT = path.join(ROOT, "scripts", "patch-opennext-turbopack.mjs");
const LIVE_TURBOPACK_PLUGIN = path.join(
  ROOT,
  "node_modules",
  "@opennextjs",
  "cloudflare",
  "dist",
  "cli",
  "build",
  "patches",
  "plugins",
  "turbopack.js",
);
const LIVE_NEXT_SERVER_PLUGIN = path.join(
  ROOT,
  "node_modules",
  "@opennextjs",
  "cloudflare",
  "dist",
  "cli",
  "build",
  "patches",
  "plugins",
  "next-server.js",
);

const UNPATCHED_TURBOPACK_SOURCE = [
  "const inlineChunksRule = `",
  "rule:",
  "  kind: call_expression",
  "  pattern: require(resolved)",
  "fix:",
  "  requireChunk(chunkPath)",
  "`;",
  "function inlineChunksFn(tracedFiles) {",
  "  return `",
  "  function requireChunk(chunkPath) {",
  "    switch(chunkPath) {",
  "      default:",
  '        throw new Error(`Not found ${chunkPath}`);',
  "    }",
  "  }",
  "`;",
  "}",
  "",
].join("\n");

const UNPATCHED_NEXT_SERVER_SOURCE = [
  "export function patchNextServer(updater, buildOpts) {",
  "  contents = patchCode(contents, disableNodeMiddlewareRule);",
  "  contents = patchCode(contents, attachRequestMetaRule);",
  "  return contents;",
  "}",
  "export const disableNodeMiddlewareRule = `",
  "rule:",
  "  pattern:",
  "    selector: method_definition",
  '    context: "class { async loadNodeMiddleware($$$PARAMS) { $$$_ } }"',
  "fix: |-",
  "  async loadNodeMiddleware($$$PARAMS) {",
  "    // patched by open next",
  "  }",
  "`;",
  "",
].join("\n");

function expectPartialMatch(fn: () => unknown): void {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(Error);
  const err = caught as Error & { code?: string };
  expect(err.code).toBe("PARTIAL_MATCH");
  expect(err.message).toMatch(/partial match/i);
}

describe("patch-opennext-turbopack — turbopack.js transform", () => {
  it("renames both requireChunk sites on the @opennextjs/cloudflare@1.20.19 shape", () => {
    const result = patchTurbopackSource(UNPATCHED_TURBOPACK_SOURCE);
    expect(result.changed).toBe(true);
    expect(result.output).toContain("fix:\n  __openNextRequireChunk(chunkPath)");
    expect(result.output).toContain("  function __openNextRequireChunk(chunkPath) {\n");
    expect(result.output).not.toContain("requireChunk");
  });

  it("is idempotent on re-run and accepts already-fixed upstream source as a no-op", () => {
    const first = patchTurbopackSource(UNPATCHED_TURBOPACK_SOURCE);
    const second = patchTurbopackSource(first.output);
    expect(second.changed).toBe(false);
    expect(second.output).toBe(first.output);

    const fixedUpstream = "export const patchTurbopackRuntime = { name: 'inline-turbopack-chunks' };\n";
    expect(patchTurbopackSource(fixedUpstream)).toEqual({
      changed: false,
      output: fixedUpstream,
    });
  });

  it("fails closed with PARTIAL_MATCH when only one of the two sites matches", () => {
    const onlyRule = UNPATCHED_TURBOPACK_SOURCE.replace(
      "  function requireChunk(chunkPath) {\n",
      "  function renamedElsewhere(chunkPath) {\n",
    );
    const onlyFn = UNPATCHED_TURBOPACK_SOURCE.replace(
      "fix:\n  requireChunk(chunkPath)",
      "fix:\n  renamedElsewhere(chunkPath)",
    );
    expectPartialMatch(() => patchTurbopackSource(onlyRule));
    expectPartialMatch(() => patchTurbopackSource(onlyFn));
  });

  it("proves same-name collision shadows Next 16.5 requireChunk while distinct names do not", () => {
    const runScenario = (helperName: string): number => {
      const code = `
        let installed = 0;
        function installCompressedModuleFactories() { installed += 1; }
        function requireChunk(chunkPath, _sourceModuleId) {
          const mods = ${helperName}(chunkPath);
          installCompressedModuleFactories(mods, 0);
          return Promise.resolve();
        }
        function ${helperName}(chunkPath) {
          return [82254, chunkPath];
        }
        requireChunk("server/chunks/embedded-bootstrap.js", 23322);
        installed;
      `;
      return vm.runInNewContext(code) as number;
    };

    expect(runScenario("requireChunk")).toBe(0);
    expect(runScenario("__openNextRequireChunk")).toBe(1);
  });
});

describe("patch-opennext-turbopack — next-server.js transform", () => {
  it("injects disableMiddlewareConfigRule call and rule on the @opennextjs/cloudflare@1.20.19 shape", () => {
    const result = patchNextServerSource(UNPATCHED_NEXT_SERVER_SOURCE);
    expect(result.changed).toBe(true);
    expect(result.output).toContain(
      "contents = patchCode(contents, disableMiddlewareConfigRule);",
    );
    expect(result.output).toContain("export const disableMiddlewareConfigRule = `");
    expect(result.output).toContain("regex: ^getMiddlewareConfig$");
  });

  it("is idempotent on re-run and accepts upstream source already handling getMiddlewareConfig", () => {
    const first = patchNextServerSource(UNPATCHED_NEXT_SERVER_SOURCE);
    const second = patchNextServerSource(first.output);
    expect(second.changed).toBe(false);
    expect(second.output).toBe(first.output);

    const fixedUpstream =
      "export const upstreamRule = 'regex: ^getMiddlewareConfig$';\n";
    expect(patchNextServerSource(fixedUpstream)).toEqual({
      changed: false,
      output: fixedUpstream,
    });
  });

  it("fails closed with PARTIAL_MATCH when only one anchor exists", () => {
    const onlyCall = UNPATCHED_NEXT_SERVER_SOURCE.replace(
      "export const disableNodeMiddlewareRule = `",
      "export const otherRule = `",
    );
    const onlyRule = UNPATCHED_NEXT_SERVER_SOURCE.replace(
      "contents = patchCode(contents, disableNodeMiddlewareRule);",
      "contents = patchCode(contents, otherRule);",
    );
    expectPartialMatch(() => patchNextServerSource(onlyCall));
    expectPartialMatch(() => patchNextServerSource(onlyRule));
  });

  it("empties NextNodeServer.prototype.getMiddlewareConfig() via OpenNext ast-grep patchCode", async () => {
    const patchedPlugin = patchNextServerSource(UNPATCHED_NEXT_SERVER_SOURCE);
    const ruleMatch = patchedPlugin.output.match(
      /export const disableMiddlewareConfigRule = `([\s\S]*?)`;/,
    );
    expect(ruleMatch).not.toBeNull();
    const ruleYaml = ruleMatch![1];

    const patcherCandidates = [
      path.join(
        ROOT,
        "node_modules",
        "@opennextjs",
        "cloudflare",
        "node_modules",
        "@opennextjs",
        "aws",
        "dist",
        "build",
        "patch",
        "astCodePatcher.js",
      ),
      path.join(
        ROOT,
        "node_modules",
        "@opennextjs",
        "aws",
        "dist",
        "build",
        "patch",
        "astCodePatcher.js",
      ),
    ];
    const patcherPath = patcherCandidates.find((candidate) =>
      fs.existsSync(candidate),
    );
    expect(patcherPath).toBeDefined();

    const { patchCode } = (await import(pathToFileURL(patcherPath!).href)) as {
      patchCode: (code: string, rule: string) => string;
    };

    const syntheticNextServer = `
      class NextNodeServer {
        getMiddlewareConfig() {
          throw new Error('Dynamic require of "/.next/server/functions-config-manifest.json" is not supported');
        }
      }
    `;
    const patchedNextServer = patchCode(syntheticNextServer, ruleYaml);
    const value = vm.runInNewContext(
      `${patchedNextServer}\nnew NextNodeServer().getMiddlewareConfig();`,
    );
    expect(value).toBeUndefined();
  });
});

describe("patch-opennext-turbopack — live postinstall state and CLI behavior", () => {
  it("confirms live installed @opennextjs/cloudflare plugins are already patched after postinstall", () => {
    const liveTurbopack = fs.readFileSync(LIVE_TURBOPACK_PLUGIN, "utf8");
    expect(liveTurbopack).toContain("__openNextRequireChunk");
    expect(liveTurbopack).not.toContain("function requireChunk(chunkPath)");
    expect(patchTurbopackSource(liveTurbopack).changed).toBe(false);

    const liveNextServer = fs.readFileSync(LIVE_NEXT_SERVER_PLUGIN, "utf8");
    expect(liveNextServer).toContain("disableMiddlewareConfigRule");
    expect(liveNextServer).toContain("getMiddlewareConfig");
    expect(patchNextServerSource(liveNextServer).changed).toBe(false);
  });

  it("patches an isolated temp tree on first run and no-ops cleanly on second run", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "scf-opennext-patch-"));
    try {
      const pluginsDir = path.join(
        tmpDir,
        "node_modules",
        "@opennextjs",
        "cloudflare",
        "dist",
        "cli",
        "build",
        "patches",
        "plugins",
      );
      fs.mkdirSync(pluginsDir, { recursive: true });
      const turboPath = path.join(pluginsDir, "turbopack.js");
      const serverPath = path.join(pluginsDir, "next-server.js");
      fs.writeFileSync(turboPath, UNPATCHED_TURBOPACK_SOURCE, "utf8");
      fs.writeFileSync(serverPath, UNPATCHED_NEXT_SERVER_SOURCE, "utf8");

      execFileSync(process.execPath, [PATCH_SCRIPT], {
        cwd: tmpDir,
        encoding: "utf8",
      });
      const afterFirstTurbo = fs.readFileSync(turboPath, "utf8");
      const afterFirstServer = fs.readFileSync(serverPath, "utf8");
      expect(afterFirstTurbo).toContain("__openNextRequireChunk");
      expect(afterFirstServer).toContain("disableMiddlewareConfigRule");

      execFileSync(process.execPath, [PATCH_SCRIPT], {
        cwd: tmpDir,
        encoding: "utf8",
      });
      expect(fs.readFileSync(turboPath, "utf8")).toBe(afterFirstTurbo);
      expect(fs.readFileSync(serverPath, "utf8")).toBe(afterFirstServer);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("exits 0 cleanly when @opennextjs/cloudflare is absent (--omit=dev install)", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "scf-opennext-omit-dev-"));
    try {
      const out = execFileSync(process.execPath, [PATCH_SCRIPT], {
        cwd: tmpDir,
        encoding: "utf8",
      });
      expect(out).toContain("turbopack.js");
      expect(out).toContain("next-server.js");
      expect(out).toContain("absent — skipping");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
