#!/usr/bin/env node
/**
 * Phase 1 Step 4A — pin the Tiger DEV Part 4 regulatory inventory.
 *
 * Reads `scf_ecfr_title38_dev.latest_section_status` for 38 CFR Part 4 and
 * writes a committed pin (`data/regulatory/ecfr-part4-inventory/
 * tiger-dev-inventory-pin.json`) that `build-part4-inventory.mjs` verifies
 * every section checksum against. The pin is what makes Step 4A reproducible
 * without a live database: the builder compares its own eCFR-derived checksums
 * to this file and fails closed on any divergence.
 *
 * READ-ONLY BY CONSTRUCTION. This script issues one `SELECT`, uses the same
 * pinned lab client as the Step 4a inventory audit (`scripts/lib/tiger-lab-client.mjs`,
 * which pins service id, service name, DEV environment, READY status, host,
 * port and TLS before connecting), and never accepts `--dev-write`, `seed`, or
 * any DDL/DML. No credential, connection string, or URI is ever printed.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { executeLabSql, getLabConnection } from "../lib/tiger-lab-client.mjs";

const ROOT = process.cwd();
const SERVICE = "lntiisvfhb";
const SCHEMA = "scf_ecfr_title38_dev";
const OUT_FILE = join(ROOT, "data", "regulatory", "ecfr-part4-inventory", "tiger-dev-inventory-pin.json");
/** Unit separator (U+001F): cannot occur in a CFR heading, note or hex digest. */
const DELIM = String.fromCharCode(31);

const SELECT = [
  "SELECT",
  [
    "section_id",
    "section_type",
    `coalesce(subpart, '')`,
    `coalesce(heading, '')`,
    `coalesce(amendment_date::text, '')`,
    `coalesce(issue_date::text, '')`,
    "version_count",
    `CASE WHEN substantive THEN 'true' ELSE 'false' END`,
    `CASE WHEN removed THEN 'true' ELSE 'false' END`,
    "correction_count",
    `coalesce(latest_correction_date::text, '')`,
    `coalesce(array_to_string(diagnostic_codes, ','), '')`,
    "kb_reference_count",
    `coalesce(content_sha256, '')`,
    "metadata_sha256",
    "title_up_to_date_as_of",
    "title_latest_amended_on",
    `coalesce(checked_at::text, '')`,
  ].join(` || '${DELIM}' || `),
  `FROM ${SCHEMA}.latest_section_status`,
  "WHERE part = 4",
  "ORDER BY section_id",
].join(" ");

export function parsePinRows(output) {
  return String(output ?? "").split("\n").filter((line) => line.length > 0).map((line) => {
    const fields = line.split(DELIM);
    assert.equal(fields.length, 18, `Expected 18 pinned fields, received ${fields.length}.`);
    const codes = fields[11] ? fields[11].split(",") : [];
    return {
      sectionId: fields[0],
      sectionType: fields[1],
      subpart: fields[2],
      heading: fields[3],
      amendmentDate: fields[4] || null,
      issueDate: fields[5] || null,
      versionCount: Number(fields[6]),
      substantive: fields[7] === "true",
      removed: fields[8] === "true",
      correctionCount: Number(fields[9]),
      latestCorrectionDate: fields[10] || null,
      diagnosticCodes: codes,
      kbReferenceCount: Number(fields[12]),
      contentSha256: fields[13] || null,
      metadataSha256: fields[14],
      titleUpToDateAsOf: fields[15],
      titleLatestAmendedOn: fields[16],
      checkedAt: fields[17],
    };
  });
}

export function buildPin(rows) {
  assert.ok(rows.length > 0, "The DEV Part 4 inventory returned no rows.");
  const editions = new Set(rows.map((row) => row.titleUpToDateAsOf));
  assert.equal(editions.size, 1, "The DEV Part 4 pin spans more than one eCFR edition date.");
  const editionDate = [...editions][0];
  assert.match(editionDate, /^\d{4}-\d{2}-\d{2}$/);
  const amended = new Set(rows.map((row) => row.titleLatestAmendedOn));
  const removed = rows.filter((row) => row.removed);
  const codes = new Set();
  for (const row of rows) for (const code of row.diagnosticCodes) codes.add(code);
  const checked = rows.map((row) => row.checkedAt).filter(Boolean).sort();
  return {
    schemaVersion: 1,
    artifact: "tiger-dev-part4-inventory-pin",
    serviceId: SERVICE,
    schema: SCHEMA,
    table: "latest_section_status",
    access: "SELECT-only through scripts/lib/tiger-lab-client.mjs; no --dev-write, no seed, no DDL or DML",
    editionDate,
    titleLatestAmendedOn: [...amended].sort()[0] ?? null,
    probeWindow: { earliest: checked[0] ?? null, latest: checked.at(-1) ?? null },
    counts: {
      sections: rows.length,
      active: rows.length - removed.length,
      removed: removed.length,
      removedSectionIds: removed.map((row) => row.sectionId),
      sectionsWithDiagnosticCodes: rows.filter((row) => row.diagnosticCodes.length > 0).length,
      diagnosticCodeOccurrences: rows.reduce((sum, row) => sum + row.diagnosticCodes.length, 0),
      distinctDiagnosticCodes: codes.size,
      sectionsWithContentChecksum: rows.filter((row) => row.contentSha256).length,
    },
    sections: rows,
  };
}

export async function pin({ connection = getLabConnection(SERVICE, "verify"), run = executeLabSql } = {}) {
  const output = run(connection, `${SELECT};`);
  return buildPin(parsePinRows(output));
}

function isMain() {
  return process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
}

if (isMain()) {
  try {
    const pinned = await pin();
    mkdirSync(join(OUT_FILE, ".."), { recursive: true });
    writeFileSync(OUT_FILE, `${JSON.stringify(pinned, null, 2)}\n`);
    console.log(JSON.stringify({ out: OUT_FILE, editionDate: pinned.editionDate, ...pinned.counts }, null, 2));
  } catch (error) {
    // The lab client already refuses to echo credentials; keep that invariant here.
    console.error(`Tiger DEV Part 4 pin failed: ${String(error?.message ?? error).slice(0, 200)}`);
    process.exitCode = 1;
  }
}
