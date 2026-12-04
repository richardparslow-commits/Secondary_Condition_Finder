#!/usr/bin/env node
/**
 * Rename OpenNext's injected requireChunk helper to __openNextRequireChunk in
 * the Turbopack patch plugin so it no longer collides with Next.js 16.5's own
 * top-level `requireChunk(chunkPath, sourceModuleId)` function emitted into
 * `.next/server/chunks/[turbopack]_runtime.js`.
 *
 * Root cause (PR #698): @opennextjs/cloudflare@1.20.19 appends its inline-chunk
 * switch as another function named `requireChunk` at the same top level. In JS,
 * a later function declaration overwrites an earlier one with the same name in
 * the same scope, so the appended switch shadows Next 16.5's loader — the
 * `installCompressedModuleFactories(chunkModules, 0)` call inside Next's
 * requireChunk never runs for dynamic chunks (e.g. embedded-bootstrap module
 * 82254). The sites_worker_smoke failure on PR #698 is that collision.
 *
 * Renaming the switch to `__openNextRequireChunk` eliminates the shadowing while
 * preserving the original semantic: Node-style `require(resolved)` calls inside
 * Next's runtime are rewritten by the ast-grep rule to call the renamed helper
 * instead of falling through to Node's real `require()`, keeping the chunk
 * inline-and-statically-importable for the workerd bundler.
 *
 * Contract of this script:
 *   - Idempotent: safe to re-run when upstream has already renamed/fixed both
 *     sites. In that case we exit 0 as a no-op.
 *   - Fails closed (non-zero) ONLY when exactly one of the two expected sites
 *     matched — partial/unexpected upstream shape must be inspected manually
 *     rather than silently half-fixed.
 *   - Exits 0 cleanly when the plugin file does not exist (--omit=dev production
 *     installs never see this file and the check should not fail there).
 *
 * The pure transform is exported (`patchTurbopackSource`) so a unit test can
 * feed synthetic source shapes without touching the filesystem.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd();
const PLUGIN_FILE = path.join(
  ROOT,
  "node_modules",
  "@opennextjs/cloudflare",
  "dist",
  "cli",
  "build",
  "patches",
  "plugins",
  "turbopack.js",
);

/** Target file that needs a second Next.js 16.5 compatibility patch: the
 *  `getMiddlewareConfig` method on NextNodeServer calls `require()` on a
 *  non-existent `functions-config-manifest.json` which is unsupported in workerd.
 *  OpenNext's upstream rule disables that method by returning `{}`. We add the
 *  call + rule if they are absent from this copy of the plugin. */
const NEXT_SERVER_FILE = path.join(
  ROOT,
  "node_modules",
  "@opennextjs/cloudflare",
  "dist",
  "cli",
  "build",
  "patches",
  "plugins",
  "next-server.js",
);

const FROM = "requireChunk";
const TO = "__openNextRequireChunk";

/**
 * Pure transform over raw source text. Returns `{ changed, output }`.
 *
 * Matched signatures (anchored to surrounding literal text in the template
 * strings so they don't accidentally match unrelated occurrences):
 *   - the ast-grep fix template inside `inlineChunksRule`:
 *       `fix:\n  requireChunk(chunkPath)\n`
 *   - the function declaration inside `inlineChunksFn`:
 *       `  function requireChunk(chunkPath) {\n`
 */
export function patchTurbopackSource(source) {
  const ruleFixedAnchor = "fix:\n  requireChunk(chunkPath)";
  const fnDeclAnchor = "  function requireChunk(chunkPath) {\n";

  const ruleMatches = source.includes(ruleFixedAnchor);
  const fnMatches = source.includes(fnDeclAnchor);

  // Already clean upstream — nothing to do.
  if (!ruleMatches && !fnMatches) {
    return { changed: false, output: source };
  }

  // Partial match — refuse to half-fix. An unexpected upstream shape needs
  // human inspection rather than a silent migration.
  if ((ruleMatches ? 1 : 0) + (fnMatches ? 1 : 0) !== 2) {
    throw Object.assign(
      new Error(
        `patch-opennext-turbopack: partial match — only ${[ruleMatches, fnMatches].filter(Boolean).length} of 2 expected ` +
          `\`${FROM}\` sites found; refusing to apply a half-fix. Re-inspect the upstream source and re-add the ` +
          `two-site invariant here if appropriate.`,
      ),
      { code: "PARTIAL_MATCH" },
    );
  }

  const output = source
    .split(ruleFixedAnchor).join(`fix:\n  ${TO}(chunkPath)\n`)
    .split(fnDeclAnchor).join(`  function ${TO}(chunkPath) {\n`);

  return { changed: true, output };
}

/**
 * Pure transform for `next-server.js`: inserts OpenNext's `disableMiddlewareConfigRule`
 * call and rule definition if they are absent from this copy of the plugin.
 *
 * The upstream shape at @opennextjs/cloudflare@1.20.19 contains two anchors when
 * the patch has already been applied:
 *   - `contents = patchCode(contents, disableNodeMiddlewareRule);` (the existing call)
 *   - `export const disableNodeMiddlewareRule = `` (the start of the next rule block)
 * If neither anchor exists the upstream shape changed — no-op rather than crash.
 * If exactly one matches we fail closed (PARTIAL_MATCH).
 *
 * When both match we insert:
 *   1. `contents = patchCode(contents, disableMiddlewareConfigRule);` immediately after
 *      the `callAnchor` line.
 *   2. The full `export const disableMiddlewareConfigRule` block immediately before
 *      the `ruleAnchor` line.
 * We use `.split(...).join(...)` (never `.replace()`) because the replacement text
 * itself contains `$` in regex literals that `.replace()` would misinterpret.
 */
export function patchNextServerSource(source) {
  // Already patched — either by us or upstream. Short-circuit cleanly.
  if (source.includes("getMiddlewareConfig")) {
    return { changed: false, output: source };
  }

  const callAnchor = "contents = patchCode(contents, disableNodeMiddlewareRule);";
  const ruleAnchor = "export const disableNodeMiddlewareRule = `";

  const callMatches = source.includes(callAnchor);
  const ruleMatches = source.includes(ruleAnchor);

  // Neither anchor present — upstream shape changed without our involvement; no-op.
  if (!callMatches && !ruleMatches) {
    return { changed: false, output: source };
  }

  // Partial match — refuse to half-fix. An unexpected upstream shape needs human
  // inspection rather than a silent migration.
  if ((callMatches ? 1 : 0) + (ruleMatches ? 1 : 0) !== 2) {
    throw Object.assign(
      new Error(
        `patch-opennext-turbopack/next-server: partial match — only ${[callMatches, ruleMatches].filter(Boolean).length} of 2 expected anchors found; refusing to apply a half-fix. Re-inspect the upstream source and re-add the two-anchor invariant here if appropriate.`,
      ),
      { code: "PARTIAL_MATCH" },
    );
  }

  const middlewareRuleText = [
    "export const disableMiddlewareConfigRule = `",
    "rule:",
    "  kind: statement_block",
    "  inside:",
    "    kind: method_definition",
    "    field: body",
    "    has:",
    "      field: name",
    "      regex: ^getMiddlewareConfig$",
    "fix: |-",
    "  {",
    "    // patched by open next",
    "  }",
    "`;",
  ].join("\n");

  const output = source
    .split(callAnchor).join(`${callAnchor}\n                contents = patchCode(contents, disableMiddlewareConfigRule);`)
    .split(ruleAnchor).join(`${middlewareRuleText}\n${ruleAnchor}`);

  return { changed: true, output };
}

async function main() {
  const patches = [
    { file: PLUGIN_FILE, name: "turbopack.js", transform: patchTurbopackSource },
    { file: NEXT_SERVER_FILE, name: "next-server.js", transform: patchNextServerSource },
  ];

  for (const { file, name, transform } of patches) {
    if (!fs.existsSync(file)) {
      process.stdout.write(
        `patch-opennext-turbopack: ${path.relative(ROOT, file)} absent — skipping (${name} not in non-dev install)\n`,
      );
      continue;
    }

    const source = fs.readFileSync(file, "utf8");
    try {
      const result = transform(source);
      if (!result.changed) {
        process.stdout.write(
          `patch-opennext-turbopack: already fixed upstream in ${path.relative(ROOT, file)} — no-op\n`,
        );
        continue;
      }
      fs.writeFileSync(file, result.output, "utf8");
      process.stdout.write(
        `patch-opennext-turbopack: patched ${name} via ${path.relative(ROOT, file)}\n`,
      );
    } catch (error) {
      if (error.code === "PARTIAL_MATCH") {
        process.stderr.write(`patch-opennext-turbopack: FAIL — ${error.message}\n`);
        process.exit(1);
      }
      throw error;
    }
  }

  process.exit(0);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}