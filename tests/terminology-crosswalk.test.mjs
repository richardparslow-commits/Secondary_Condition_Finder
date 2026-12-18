import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
  ARTIFACT_NAMES,
  EXPECTED,
  buildCrosswalk,
  defaultInputs,
} from "../scripts/terminology/build-terminology-crosswalk.mjs";

/**
 * Phase 1 Step 4 — offline builder gate, run by `node --test` in CI (the builder
 * imports nothing but node builtins, so a clean checkout can run this before
 * `npm ci` if necessary).
 *
 * These tests pin the Step 4 contract from the outside:
 *   - the reconciliation figures (819 / 444 / 51 / 324 / 565 / 561 / 3 / 816 / 0);
 *   - byte determinism: a second in-memory build reproduces every artifact, and
 *     the committed `data/terminology/crosswalk/` bytes reproduce byte-for-byte;
 *   - fail-closed input pinning: a tampered MONDO CSV or a drifted queue throws
 *     before anything is written;
 *   - `--check` writes nothing and exits non-zero on any byte difference;
 *   - the builder never touches the protected corpus (`data/conditions`,
 *     `data/knowledge-base`, `data/regulatory`, `docs/master-condition-queue.*`).
 */

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CROSSWALK_DIR = join(ROOT, "data", "terminology", "crosswalk");
const BUILDER = join(ROOT, "scripts", "terminology", "build-terminology-crosswalk.mjs");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const canonicalText = (value) => `${JSON.stringify(value, null, 2)}\n`;

function runBuilder(args, cwd = ROOT) {
  return spawnSync(process.execPath, [BUILDER, ...args], { cwd, encoding: "utf8" });
}

/** Recursive path -> sha256 snapshot used to prove the builder changes nothing. */
function snapshot(path) {
  const out = new Map();
  const walk = (dir) => {
    for (const name of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      const full = join(dir, name.name);
      if (name.isDirectory()) walk(full);
      else out.set(full, sha256(readFileSync(full)));
    }
  };
  walk(path);
  return [...out.entries()];
}

const PROTECTED_CORPUS = [
  join(ROOT, "data", "conditions"),
  join(ROOT, "data", "knowledge-base"),
  join(ROOT, "data", "regulatory"),
];
const PROTECTED_QUEUE_FILES = [
  join(ROOT, "docs", "master-condition-queue.json"),
  join(ROOT, "docs", "master-condition-queue.csv"),
  join(ROOT, "docs", "master-condition-queue-reconciliation.md"),
];

// Built once in memory; the generator only reads committed data and writes nothing.
const built = buildCrosswalk();
const { records, reconciliation, counts, texts } = built;

const byId = new Map(records.map((record) => [record.scf_id, record]));
const check = (id) => {
  const found = reconciliation.checks.find((entry) => entry.id === id);
  assert.ok(found, `reconciliation check ${id} is missing`);
  return found;
};

test("the reconciliation report asserts every pinned figure and nothing fails", () => {
  const failed = reconciliation.checks.filter((entry) => entry.pass !== true);
  assert.deepEqual(failed.map((entry) => `${entry.id}: ${entry.claim}`), []);
  assert.equal(reconciliation.checks.length, 21);

  assert.equal(records.length, EXPECTED.totalIdentities, "819 records");
  assert.equal(counts.totalIdentities, 819);
  assert.equal(counts.quarantinedPointers, 3);
  assert.equal(counts.activeCatalogIdentities, 816);
  assert.deepEqual(counts.mondoAuditStatus, {
    UNIQUE_LEXICAL_CANDIDATE_REVIEW: 444,
    AMBIGUOUS_LEXICAL_CANDIDATES: 51,
    NO_EXACT_ONTOLOGY_MATCH: 324,
  });
  assert.equal(counts.mondoCandidateLinks, 565);
  assert.equal(counts.mondoDistinctConceptIds, 561);
  assert.equal(counts.icd10cmCandidateLinks, 0);
  assert.equal(counts.snomedCtUsCandidateLinks, 0);
  assert.equal(counts.grantedTerminologyOrClinicalApprovals, 0);
  assert.equal(counts.runtimeEligibleRecords, 0);
  assert.equal(check("A1").actual, 819);
  assert.equal(check("A5").actual, 3);
  assert.equal(check("A6").actual, 816);
  assert.equal(check("A9").actual.UNIQUE_LEXICAL_CANDIDATE_REVIEW, 444);
  assert.equal(check("A11").actual, 565);
  assert.equal(check("A16").actual, 0);
  assert.equal(check("A17").actual, 0);
  assert.equal(check("A18").actual, 0);
  assert.equal(check("A20").actual, 0);
});

test("records are sorted, unique, unapproved and runtime-ineligible", () => {
  const ids = records.map((record) => record.scf_id);
  assert.equal(new Set(ids).size, 819);
  assert.deepEqual(ids, [...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  for (const record of records) {
    assert.equal(record.terminologyApproval, "NOT_GRANTED");
    assert.equal(record.clinicalApproval, "NOT_GRANTED");
    assert.equal(record.runtimeEligible, false);
    assert.equal(record.reviewerDecision, null);
    assert.equal(record.reviewedBy, null);
    assert.equal(record.reviewedAt, null);
    assert.equal(record.reopenOnSourceChange, true);
    assert.equal(record.systems.icd10cm.sourceStatus, "PENDING_OFFICIAL_SOURCE_PIN");
    assert.equal(record.systems.icd10cm.candidates.length, 0);
    assert.equal(record.systems.snomedCtUs.sourceStatus, "PENDING_LICENSED_SOURCE_INGESTION");
    assert.equal(record.systems.snomedCtUs.candidates.length, 0);
  }
});

test("the three quarantined pointers are carried, point at existing identities and hold no candidates", () => {
  const pointers = records.filter((record) => record.isQuarantinedPointer);
  assert.deepEqual(
    pointers.map((record) => [record.scf_id, record.quarantinePointerFor]),
    [
      ["rotator-cuff-tear", "rotator-cuff-injury"],
      ["skier-s-thumb", "gamekeeper-s-thumb"],
      ["tmj-dysfunction", "tmj-disorder"],
    ],
  );
  for (const pointer of pointers) {
    assert.ok(byId.has(pointer.quarantinePointerFor), "canonical identity exists");
    assert.equal(pointer.systems.mondo.candidates.length, 0);
  }
  assert.equal(check("A8").actual, 0);
});

test("a second in-memory build reproduces every artifact byte-for-byte", () => {
  const rebuilt = buildCrosswalk();
  for (const name of ARTIFACT_NAMES) {
    assert.equal(rebuilt.texts.get(name), texts.get(name), `${name} is not deterministic`);
  }
  assert.deepEqual(rebuilt.outputDigests, built.outputDigests);
});

test("the committed artifacts reproduce byte-for-byte under --check", () => {
  const result = runBuilder(["--check"]);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  for (const name of ARTIFACT_NAMES) {
    assert.equal(readFileSync(join(CROSSWALK_DIR, name), "utf8"), texts.get(name), `${name} drifted`);
  }
});

test("--check performs no writes: it reports, never mutates, and leaves undeclared files alone", () => {
  const dir = mkdtempSync(join(tmpdir(), "scf-crosswalk-check-"));
  try {
    const seed = runBuilder(["--out", dir]);
    assert.equal(seed.status, 0, seed.stderr || seed.stdout);
    // A file this builder does not own must survive --check untouched.
    writeFileSync(join(dir, "unexpected.json"), "{}\n");

    const result = runBuilder(["--check", "--out", dir]);
    assert.notEqual(result.status, 0, "--check accepted an undeclared artifact");
    assert.match(result.stderr, /unexpected file/);

    // Nothing was deleted, nothing was rewritten: the undeclared file and the
    // four artifacts are byte-identical to what was there before the check.
    assert.equal(readFileSync(join(dir, "unexpected.json"), "utf8"), "{}\n");
    const present = readdirSync(dir).sort();
    assert.deepEqual(present, [...ARTIFACT_NAMES, "unexpected.json"].sort());
    for (const name of ARTIFACT_NAMES) {
      assert.equal(readFileSync(join(dir, name), "utf8"), texts.get(name), `${name} changed during --check`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("--check fails closed on a tampered artifact byte", () => {
  const dir = mkdtempSync(join(tmpdir(), "scf-crosswalk-tamper-"));
  try {
    runBuilder(["--out", dir]);
    const target = join(dir, "reconciliation-report.json");
    const original = readFileSync(target, "utf8");
    // Flip one byte in a published count, keeping valid JSON: 819 -> 818.
    writeFileSync(target, original.replace('"totalIdentities": 819', '"totalIdentities": 818'));
    const result = runBuilder(["--check", "--out", dir]);
    assert.notEqual(result.status, 0, "--check accepted a tampered artifact");
    assert.match(result.stderr, /FAIL CLOSED/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the generated crosswalk text carries no patient-identifier shape anywhere", () => {
  const PHI = [
    { name: "FHIR_PATIENT_REFERENCE", pattern: /Patient\// },
    { name: "SSN_SHAPED_VALUE", pattern: /\b\d{3}-\d{2}-\d{4}\b/ },
    { name: "EMAIL_ADDRESS", pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/ },
  ];
  for (const name of ARTIFACT_NAMES) {
    for (const rule of PHI) {
      assert.equal(rule.pattern.test(texts.get(name)), false, `${name} matches ${rule.name}`);
    }
  }
});


test("a tampered MONDO audit CSV fails the build before anything is written", () => {
  const inputs = defaultInputs();
  inputs.appAuditsCsv = inputs.appAuditsCsv
    .replace("abdominal-hernia,NO_EXACT_ONTOLOGY_MATCH,0", "abdominal-hernia,NO_EXACT_ONTOLOGY_MATCH,1");
  assert.throws(
    () => buildCrosswalk(inputs),
    /SHA-256|FAIL CLOSED/,
    "a drifted app_audits.csv digest must be caught by the pin",
  );
});

test("a tampered app_candidates.csv fails the build", () => {
  const inputs = defaultInputs();
  inputs.appCandidatesCsv = inputs.appCandidatesCsv.replace("MONDO:0005227", "MONDO:0000000");
  assert.throws(() => buildCrosswalk(inputs), /FAIL CLOSED/, "a drifted app_candidates.csv must fail");
});

test("a drifted queue rowCount fails the build", () => {
  const inputs = defaultInputs();
  inputs.masterConditionQueueJson = inputs.masterConditionQueueJson.replace('"rowCount": 819', '"rowCount": 818');
  assert.throws(() => buildCrosswalk(inputs), /FAIL CLOSED/, "a drifted queue must fail");
});

test("the builder never mutates the protected corpus or the queue", () => {
  const before = [
    ...PROTECTED_CORPUS.flatMap((dir) => snapshot(dir)),
    ...PROTECTED_QUEUE_FILES.map((file) => [file, sha256(readFileSync(file))]),
  ].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

  // Write mode into a scratch dir, then --check against the committed artifacts.
  const dir = mkdtempSync(join(tmpdir(), "scf-crosswalk-write-"));
  try {
    const write = runBuilder(["--out", dir]);
    assert.equal(write.status, 0, write.stderr || write.stdout);
    const check = runBuilder(["--check"]);
    assert.equal(check.status, 0, check.stderr || check.stdout);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  const after = [
    ...PROTECTED_CORPUS.flatMap((dir) => snapshot(dir)),
    ...PROTECTED_QUEUE_FILES.map((file) => [file, sha256(readFileSync(file))]),
  ].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  assert.deepEqual(after, before, "the builder changed data/conditions, data/knowledge-base, data/regulatory or the queue");
});

test("the manifest reports NOT_GRANTED approvals, zero automation and no network", () => {
  const manifestParsed = JSON.parse(texts.get("manifest.json"));
  assert.equal(manifestParsed.terminologyApproval, "NOT_GRANTED");
  assert.equal(manifestParsed.clinicalApproval, "NOT_GRANTED");
  assert.equal(manifestParsed.automatedMedicalApprovals, 0);
  assert.equal(manifestParsed.reviewStatus, "TERMINOLOGY_REVIEW_REQUIRED");
  assert.equal(manifestParsed.runtimeEligible, false);
  assert.equal(manifestParsed.reproducibility.networkAccess, "NONE");
  assert.equal(manifestParsed.reproducibility.clockRead, false);
  assert.equal(manifestParsed.counts.totalIdentities, 819);
  assert.equal(manifestParsed.counts.reconciliationChecks, 21);
  const parsedByText = new Map(ARTIFACT_NAMES.map((name) => [name, JSON.parse(texts.get(name))]));
  for (const name of ["crosswalk-registry.json", "reconciliation-report.json", "source-provenance.json"]) {
    assert.equal(sha256(canonicalText(parsedByText.get(name))), manifestParsed.artifacts[name].sha256, `${name} digest must round-trip`);
  }
});


