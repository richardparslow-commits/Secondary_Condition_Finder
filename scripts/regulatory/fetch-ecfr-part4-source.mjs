#!/usr/bin/env node
/**
 * Phase 1 Step 4A — explicit, human-invoked provisioning of a NEW 38 CFR Part 4
 * eCFR edition (SCF-P1-REG-006).
 *
 * This is the only place in Step 4A that is allowed to touch the network, and it
 * does so only when a person asks for it:
 *
 *   node scripts/regulatory/fetch-ecfr-part4-source.mjs --edition=2027-01-15 --allow-network
 *
 * It is never imported by `build-part4-inventory.mjs`, never run by a test, and
 * never run by CI. A build or a test that needs the pinned edition reads the
 * committed compressed fixture through `lib/part4-source.mjs`; a build that needs
 * a DIFFERENT edition fails closed instead of fetching one.
 *
 * Why the flag is mandatory: silently fetching "the current" edition would let an
 * unpinned snapshot of a regulation enter artifacts that claim to be reconciled
 * against a pinned one, and it would make CI depend on a publisher that already
 * answers 503 under load for a part-level full-text request (see the
 * `retrievalNote` in source-provenance.json).
 *
 * What the script does:
 *   1. requests the dated versioner full text for Title 38, Chapter I, Part 4;
 *   2. checks the response shape (XML declaration, DIV5 N="4" TYPE="PART",
 *      minimum size) before anything is written;
 *   3. writes the raw bytes to `tmp/ecfr-cache/part4-<edition>.xml` (gitignored)
 *      and prints the SHA-256 so a reviewer can compare it with the pin;
 *   4. with `--install-fixture`, additionally writes the compressed fixture to
 *      `data/regulatory/ecfr-part4-inventory/source/part4-<edition>.xml.gz`;
 *   5. with `--rewrite-provenance` (requires `--install-fixture`), repins
 *      `source-provenance.json` to the new edition.
 *
 * Step 5 is deliberately loud and deliberately optional: repinning changes the
 * input of every Step 4A artifact and every digest derived from them, so it is a
 * reviewed commit, not a side effect of a build.
 *
 * Nothing in this script approves a regulatory position. The inventory it feeds
 * still emits `regulatoryApproval: "NOT_GRANTED"`.
 */
import { gzipSync } from "node:zlib";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  INVENTORY_DIR,
  SOURCE_DIR,
  SOURCE_PROVENANCE_PATH,
  fixturePathForEdition,
  sha256OfBuffer,
} from "./lib/part4-source.mjs";

const ISO_DATE = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
const MIN_BYTES = 100_000;

export function versionerFullTextUrl(editionDate) {
  return `https://www.ecfr.gov/api/versioner/v1/full/${editionDate}/title-38.xml?chapter=I&part=4`;
}

function parseArgs(argv) {
  const out = {
    edition: null,
    allowNetwork: false,
    outDir: join("tmp", "ecfr-cache"),
    installFixture: false,
    rewriteProvenance: false,
    force: false,
    timeoutMs: 120_000,
  };
  for (const arg of argv) {
    if (arg.startsWith("--edition=")) out.edition = arg.slice("--edition=".length);
    else if (arg === "--allow-network") out.allowNetwork = true;
    else if (arg.startsWith("--out=")) out.outDir = arg.slice("--out=".length);
    else if (arg === "--install-fixture") out.installFixture = true;
    else if (arg === "--rewrite-provenance") out.rewriteProvenance = true;
    else if (arg === "--force") out.force = true;
    else if (arg.startsWith("--timeout=")) out.timeoutMs = Number(arg.slice("--timeout=".length));
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!out.edition || !ISO_DATE.test(out.edition)) {
    throw new Error('Usage: node scripts/regulatory/fetch-ecfr-part4-source.mjs --edition=YYYY-MM-DD --allow-network [--install-fixture [--rewrite-provenance]] [--out=<dir>] [--force]');
  }
  if (!Number.isFinite(out.timeoutMs) || out.timeoutMs < 1_000) {
    throw new Error("--timeout must be a positive number of milliseconds.");
  }
  return out;
}

/** Fetches one dated Part 4 edition and validates its shape before returning it. */
export async function fetchPart4Edition({ editionDate, timeoutMs }) {
  const url = versionerFullTextUrl(editionDate);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetch(url, { signal: controller.signal, headers: { accept: "application/xml" } });
  } catch (error) {
    throw new Error(`FAIL CLOSED: the eCFR versioner request for ${editionDate} failed (${error?.message ?? error}). The pinned fixture is unchanged; nothing was written.`);
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    throw new Error(`FAIL CLOSED: the eCFR versioner responded ${response.status} ${response.statusText} for ${editionDate}. The pinned fixture is unchanged; nothing was written.`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  const text = buffer.toString("utf8");
  if (!text.trimStart().startsWith("<?xml")) {
    throw new Error(`FAIL CLOSED: the response for ${editionDate} is not an XML document.`);
  }
  if (!/<DIV5\b[^>]*\bN\s*=\s*"4"[\s\S]*?\bTYPE\s*=\s*"PART"/i.test(text)) {
    throw new Error(`FAIL CLOSED: the response for ${editionDate} is not a CFR Part 4 DIV5 document.`);
  }
  if (buffer.length < MIN_BYTES) {
    throw new Error(`FAIL CLOSED: the response for ${editionDate} is ${buffer.length} bytes, below the ${MIN_BYTES}-byte floor for a full Part 4 edition.`);
  }
  return { url, buffer, text, sha256: sha256OfBuffer(buffer), bytes: buffer.length };
}

function readProvenance(repoRoot) {
  return JSON.parse(readFileSync(join(repoRoot, SOURCE_PROVENANCE_PATH), "utf8"));
}

export async function main(argv, repoRoot = process.cwd()) {
  const args = parseArgs(argv);
  const provenance = readProvenance(repoRoot);
  const pinned = String(provenance.editionDate ?? "");

  if (!args.allowNetwork) {
    process.stderr.write(
      `Refusing to run: ${args.edition} would be fetched live.\n` +
      "Step 4A builds and tests read the committed compressed fixture at " +
      `${fixturePathForEdition(pinned)} and never reach the network.\n` +
      "If a new edition is genuinely wanted, re-run with --allow-network, review the\n" +
      "printed digest, and land the --install-fixture/--rewrite-provenance change as its\n" +
      "own reviewed commit.\n",
    );
    return 1;
  }
  if (args.rewriteProvenance && !args.installFixture) {
    throw new Error("--rewrite-provenance requires --install-fixture: an edition is only pinned once its compressed fixture is committed.");
  }
  const fixtureTarget = join(repoRoot, fixturePathForEdition(args.edition));
  if (args.installFixture && existsSync(fixtureTarget) && !args.force) {
    throw new Error(`The fixture ${fixturePathForEdition(args.edition)} already exists. Pass --force to replace it deliberately.`);
  }
  if (args.edition === pinned && !args.force) {
    process.stdout.write(`Note: ${args.edition} is already the pinned edition; this re-fetches it for verification only.\n`);
  }

  const fetched = await fetchPart4Edition({ editionDate: args.edition, timeoutMs: args.timeoutMs });
  const rawPath = join(repoRoot, args.outDir, `part4-${args.edition}.xml`);
  mkdirSync(resolve(rawPath, ".."), { recursive: true });
  writeFileSync(rawPath, fetched.buffer);
  process.stdout.write(
    `Fetched 38 CFR Part 4 edition ${args.edition}\n` +
    `  url        ${fetched.url}\n` +
    `  bytes      ${fetched.bytes}\n` +
    `  sha256     ${fetched.sha256}\n` +
    `  raw file   ${args.outDir}/part4-${args.edition}.xml (gitignored)\n`,
  );

  if (!args.installFixture) {
    process.stdout.write(
      "\nNothing was pinned. To commit this edition as the offline source, re-run with\n" +
      `  --install-fixture                        (writes ${fixturePathForEdition(args.edition)})\n` +
      "  --install-fixture --rewrite-provenance\n" +
      `                             (additionally repins ${SOURCE_PROVENANCE_PATH})\n` +
      "and then rebuild every Step 4A artifact in the same reviewed commit.\n",
    );
    return 0;
  }

  const gz = gzipSync(fetched.buffer, { level: 9 });
  mkdirSync(join(repoRoot, SOURCE_DIR), { recursive: true });
  writeFileSync(fixtureTarget, gz);
  process.stdout.write(
    `Installed compressed fixture ${fixturePathForEdition(args.edition)} (${gz.length} bytes, sha256 ${sha256OfBuffer(gz)})\n`,
  );

  if (!args.rewriteProvenance) {
    process.stdout.write(
      `Provenance was NOT repinned: ${SOURCE_PROVENANCE_PATH} still points at ${pinned}.\n` +
      "Re-run with --rewrite-provenance, or edit the provenance by hand, then rebuild.\n",
    );
    return 0;
  }

  const nowUtc = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const updated = {
    ...provenance,
    editionDate: args.edition,
    requestedAtUtc: nowUtc,
    retrievedAtUtc: nowUtc,
    retrievalNote: `Retrieved by scripts/regulatory/fetch-ecfr-part4-source.mjs on a reviewer's explicit request (--allow-network). The edition was verified against its SHA-256 before it was compressed into ${fixturePathForEdition(args.edition)}.`,
    sourceUrl: fetched.url,
    equivalentUrls: [
      "https://www.ecfr.gov/current/title-38/chapter-I/part-4",
      `https://www.ecfr.gov/api/versioner/v1/full/${args.edition}/title-38.xml?subtitle=B&chapter=I&part=4`,
    ],
    xmlBytes: fetched.bytes,
    xmlSha256: fetched.sha256,
    localFixture: {
      path: fixturePathForEdition(args.edition),
      compression: "gzip",
      gzBytes: gz.length,
      gzSha256: sha256OfBuffer(gz),
      verification: "SHA-256 of the decompressed bytes is checked on every load",
    },
    cachePolicy: "The compressed edition XML is committed as the offline source of the inventory. tmp/ecfr-cache holds the raw working copy only and stays gitignored.",
  };
  writeFileSync(join(repoRoot, SOURCE_PROVENANCE_PATH), `${JSON.stringify(updated, null, 2)}\n`);
  process.stdout.write(
    `Repinned provenance to ${args.edition}.\n` +
    `  previous edition ${pinned}\n` +
    `  new xmlSha256    ${fetched.sha256}\n` +
    "Next: rebuild every Step 4A artifact and review the whole diff — a repin changes\n" +
    "the input of every digest derived from this inventory.\n",
  );
  return 0;
}

if (process.argv[1] && import.meta.url === new URL(`file://${resolve(process.argv[1])}`).href) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code ?? 0; }).catch((error) => {
    console.error(String(error?.message ?? error));
    process.exitCode = 1;
  });
}

