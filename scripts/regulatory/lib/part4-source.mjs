#!/usr/bin/env node
/**
 * Phase 1 Step 4A — offline, deterministic provisioning of the pinned
 * 38 CFR Part 4 eCFR edition (SCF-P1-REG-006).
 *
 * The pinned edition is committed as a compressed fixture:
 *
 *   data/regulatory/ecfr-part4-inventory/source/part4-<edition>.xml.gz
 *
 * and pinned by digest in `data/regulatory/ecfr-part4-inventory/source-provenance.json`
 * (`xmlSha256`, `xmlBytes`, and the `localFixture` block that names this file and
 * its own compressed digest). A clean `git clone` plus `npm ci` is therefore
 * sufficient to rebuild every Step 4A artifact: no cache directory, no network
 * call, no clock read and no environment read is involved.
 *
 * Before this module existed, the builder read `tmp/ecfr-cache/part4-<date>.xml`,
 * a gitignored machine-local file. That made the inventory unreproducible from a
 * clean checkout: a fresh clone had the digests but not the bytes they describe,
 * and the only way to get them back was to call eCFR live — under load the
 * versioner answers 503 (recorded in `retrievalNote`), so CI could not rebuild
 * the artifacts at all, and a silent fetch would let an un-pinned edition of a
 * regulation enter an artifact that claims to be reconciled against a pinned one.
 *
 * Future editions are provisioned deliberately, not implicitly, by
 * `scripts/regulatory/fetch-ecfr-part4-source.mjs` — a reviewed, human-invoked
 * operation that is never imported by the builder and never run by a test.
 *
 * Every failure mode here is fail-closed and says which one it is:
 *   - the fixture file is missing;
 *   - the fixture is not valid gzip;
 *   - the decompressed length differs from the pinned byte count;
 *   - the decompressed digest differs from the pinned SHA-256;
 *   - the bytes are not a CFR Part 4 XML document;
 *   - the provenance names a different edition than the caller asked for;
 *   - the extraction is empty or a section/appendix is unexpectedly missing.
 */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

import { sha256 } from "../../lib/ecfr-title38-collect.mjs";

export const INVENTORY_DIR = join("data", "regulatory", "ecfr-part4-inventory");
export const SOURCE_DIR = join(INVENTORY_DIR, "source");
export const SOURCE_PROVENANCE_PATH = join(INVENTORY_DIR, "source-provenance.json");

/** Structural floors for the pinned Part 4 edition, deliberately conservative. */
export const MIN_DIV8_SECTIONS = 90;
export const MIN_DIV9_APPENDICES = 3;

const ISO_DATE = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
const HEX64 = /^[0-9a-f]{64}$/;

/** Compressed-fixture path for one edition, relative to the repository root. */
export function fixturePathForEdition(editionDate) {
  return join(SOURCE_DIR, `part4-${editionDate}.xml.gz`);
}

export function sha256OfBuffer(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function fail(cause, detail) {
  throw new Error(`FAIL CLOSED (Part 4 source provisioning): ${cause}${detail ? ` — ${detail}` : ""}`);
}

/**
 * Reads and verifies the committed compressed fixture for one edition.
 *
 * @param {object} options
 * @param {string} options.repoRoot Absolute repository root.
 * @param {object} options.provenance Parsed `source-provenance.json`.
 * @param {string} [options.editionDate] Edition to load; must equal the pinned one.
 * @returns {{editionDate: string, xml: string, xmlBytes: number, xmlSha256: string,
 *            fixturePath: string, fixtureSha256: string, gzBytes: number}}
 */
export function loadPinnedPart4Xml({ repoRoot, provenance, editionDate }) {
  if (!provenance || typeof provenance !== "object") {
    fail("missing provenance", `${SOURCE_PROVENANCE_PATH} was not supplied.`);
  }
  const pinnedEdition = String(provenance.editionDate ?? "");
  if (!ISO_DATE.test(pinnedEdition)) {
    fail("unexpected edition", `provenance editionDate "${pinnedEdition}" is not an ISO date.`);
  }
  const requested = editionDate ? String(editionDate) : pinnedEdition;
  if (requested !== pinnedEdition) {
    fail("unexpected edition", `the inventory is pinned to ${pinnedEdition}; ${requested} was requested. Provision a new edition with scripts/regulatory/fetch-ecfr-part4-source.mjs and re-pin provenance before building.`);
  }

  const declaredFixture = String(provenance?.localFixture?.path ?? "");
  const derivedFixture = fixturePathForEdition(pinnedEdition);
  if (declaredFixture && declaredFixture !== derivedFixture) {
    fail("fixture drift", `provenance names ${declaredFixture} but the pinned edition ${pinnedEdition} resolves to ${derivedFixture}.`);
  }
  const relative = declaredFixture || derivedFixture;
  const absolute = join(repoRoot, relative);

  let gz;
  try {
    gz = readFileSync(absolute);
  } catch (error) {
    fail("missing source fixture", `${relative} is not present (${error?.code ?? error}). The pinned 38 CFR Part 4 edition is committed as a compressed fixture; restore it with git checkout -- ${relative}.`);
  }

  let xmlBuffer;
  try {
    xmlBuffer = gunzipSync(gz);
  } catch (error) {
    fail("invalid compressed fixture", `${relative} did not decompress (${error?.message ?? error}).`);
  }

  const fixtureSha256 = sha256OfBuffer(gz);
  const declaredGzSha256 = provenance?.localFixture?.gzSha256 ?? null;
  if (declaredGzSha256 && HEX64.test(declaredGzSha256) && declaredGzSha256 !== fixtureSha256) {
    fail("fixture digest mismatch", `${relative} is ${fixtureSha256}, not the pinned ${declaredGzSha256}.`);
  }

  const xmlBytes = xmlBuffer.length;
  const declaredBytes = Number(provenance.xmlBytes);
  if (Number.isFinite(declaredBytes) && declaredBytes !== xmlBytes) {
    fail("source length mismatch", `decompressed Part 4 XML is ${xmlBytes} bytes, not the pinned ${declaredBytes}.`);
  }

  const xmlSha256 = sha256OfBuffer(xmlBuffer);
  const declaredXmlSha256 = String(provenance.xmlSha256 ?? "");
  if (!HEX64.test(declaredXmlSha256)) {
    fail("missing source digest", `${SOURCE_PROVENANCE_PATH} does not pin a 64-character xmlSha256.`);
  }
  if (declaredXmlSha256 !== xmlSha256) {
    fail("source digest mismatch", `decompressed Part 4 XML is ${xmlSha256}, not the pinned ${declaredXmlSha256}. The edition on disk is not the edition the inventory was reconciled against.`);
  }

  const xml = xmlBuffer.toString("utf8");
  if (!xml.trimStart().startsWith("<?xml")) {
    fail("invalid XML", `${relative} does not begin with an XML declaration.`);
  }
  if (!/<DIV5\b[^>]*\bN\s*=\s*"4"[\s\S]*?\bTYPE\s*=\s*"PART"/i.test(xml)) {
    fail("invalid XML", `${relative} is not a CFR Part 4 DIV5 document.`);
  }
  const div8Count = (xml.match(/<DIV8\b/gi) ?? []).length;
  const div9Count = (xml.match(/<DIV9\b/gi) ?? []).length;
  if (div8Count < MIN_DIV8_SECTIONS) {
    fail("empty or truncated extraction", `only ${div8Count} DIV8 sections were found in the pinned edition (expected at least ${MIN_DIV8_SECTIONS}).`);
  }
  if (div9Count < MIN_DIV9_APPENDICES) {
    fail("missing appendix", `only ${div9Count} DIV9 appendices were found in the pinned edition (expected at least ${MIN_DIV9_APPENDICES}).`);
  }

  return {
    editionDate: pinnedEdition,
    xml,
    xmlBytes,
    xmlSha256,
    fixturePath: relative,
    fixtureSha256,
    gzBytes: gz.length,
  };
}

/** The `source` block the manifest publishes for one verified load. */
export function sourceManifestBlock(loaded, provenance) {
  return {
    xmlSha256: loaded.xmlSha256,
    xmlBytes: loaded.xmlBytes,
    provisioning: {
      kind: "committed-compressed-fixture",
      path: loaded.fixturePath,
      compression: "gzip",
      gzBytes: loaded.gzBytes,
      gzSha256: loaded.fixtureSha256,
      verification: "decompressed in memory and matched against the pinned SHA-256 before any parsing",
    },
    networkFetchPolicy: "no network access during a build or a test; a new edition is provisioned explicitly with scripts/regulatory/fetch-ecfr-part4-source.mjs",
    retrievedAtUtc: provenance?.retrievedAtUtc ?? null,
    retrievalNote: provenance?.retrievalNote ?? null,
  };
}
