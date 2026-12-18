import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

import {
  EXPECTED,
  PACKET_RECORD_CAP,
  TIERS,
  buildAdjudicationPackets,
  declaredOutputFiles,
  defaultInputs,
} from "../scripts/terminology/build-adjudication-packets.mjs";
/**
 * Phase 1 Step 4.3 — the offline adjudication-packet builder gate, run by
 * `node --test` in CI (the builder imports nothing but node builtins, so a clean
 * checkout can run this before `npm ci` if necessary).
 *
 * These tests pin the Step 4.3 contract from the outside:
 *   - byte determinism: two in-memory builds are identical, and `--check` reproduces
 *     every committed packet, worksheet, index and manifest with zero writes;
 *   - the partition figures: 819 identities, tiers 3 / 14 / 69 / 37 / 427 / 269,
 *     20 packets, 5 worksheets, 83 ICD-10-CM ambiguous, 51 MONDO ambiguous,
 *     3 quarantined pointers, and zero approvals / decisions / runtime-eligible rows;
 *   - the congenital Q-code trap: `acquired-syndactyly` is flagged
 *     `ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL` and sorted to the front;
 *   - tamper detection: an altered packet, an altered manifest, a missing packet or
 *     an undeclared file all make `--check` exit non-zero;
 *   - fail-closed inputs: a tampered crosswalk manifest, registry, provenance or
 *     queue throws before any packet is produced;
 *   - the protected corpus (`data/terminology/crosswalk`, `data/conditions`,
 *     `data/knowledge-base`) is byte-identical before and after every run.
 */

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const BUILDER = join(ROOT, "scripts", "terminology", "build-adjudication-packets.mjs");
const PACKET_DIR = join(ROOT, "data", "terminology", "adjudication-packets");
const CROSSWALK_DIR = join(ROOT, "data", "terminology", "crosswalk");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

/** Recursive digest tree, so a stray byte anywhere in a directory is visible. */
function digestTree(directory) {
  const entries = [];
  const walk = (relative) => {
    const absolute = join(directory, relative);
    for (const entry of readdirSync(absolute, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const name = relative.length > 0 ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(name);
      else if (entry.isFile()) entries.push(`${name} ${sha256(readFileSync(join(directory, name)))}`);
    }
  };
  walk("");
  return entries.sort();
}

/** Copies the committed packet tree into a scratch directory for tamper tests. */
function copyPacketTreeToScratch() {
  const scratch = mkdtempSync(join(tmpdir(), "adjudication-packets-"));
  for (const relative of ["packets", "worksheets"]) {
    mkdirSync(join(scratch, relative), { recursive: true });
    for (const name of readdirSync(join(PACKET_DIR, relative))) {
      writeFileSync(join(scratch, relative, name), readFileSync(join(PACKET_DIR, relative, name)));
    }
  }
  for (const name of ["REVIEW-INDEX.md", "packet-manifest.json"]) {
    writeFileSync(join(scratch, name), readFileSync(join(PACKET_DIR, name)));
  }
  return scratch;
}

const built = buildAdjudicationPackets();
const manifest = built.manifest;
const allItems = built.packets.flatMap((packet) => packet.items);
const crosswalkRegistry = JSON.parse(readFileSync(join(CROSSWALK_DIR, "crosswalk-registry.json"), "utf8"));

test("the builder is byte-deterministic across two in-memory builds", () => {
  const second = buildAdjudicationPackets();
  assert.equal(second.files.size, built.files.size);
  for (const [path, text] of built.files) {
    assert.equal(second.files.get(path), text, `${path} is not reproducible`);
  }
  assert.equal(sha256(second.manifestText), sha256(built.manifestText));
});

test("every committed packet, worksheet, index and manifest reproduces byte-for-byte with zero writes", () => {
  const before = digestTree(PACKET_DIR);
  const run = spawnSync(process.execPath, [BUILDER, "--check"], { cwd: ROOT, encoding: "utf8", timeout: 120_000 });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /byte-check passed/);
  assert.equal(digestTree(PACKET_DIR).join("\n"), before.join("\n"), "--check wrote something");
  assert.equal(manifest.inputDigests.crosswalkRegistry, sha256(readFileSync(join(CROSSWALK_DIR, "crosswalk-registry.json"), "utf8")));
  assert.equal(declaredOutputFiles(manifest).size, built.files.size, "the manifest does not declare every emitted file");
});

test("tiers partition all 819 identities with zero overlap and pin the cohort figures", () => {
  assert.equal(manifest.counts.totalIdentities, EXPECTED.totalIdentities);
  assert.equal(manifest.counts.totalIcd10cmAmbiguous, EXPECTED.icd10cmAmbiguous);
  assert.equal(manifest.counts.totalMondoAmbiguous, EXPECTED.mondoAmbiguous);
  assert.equal(manifest.counts.totalQuarantinedPointers, EXPECTED.quarantinedPointers);
  assert.equal(manifest.counts.grantedApprovals, 0);
  assert.equal(manifest.counts.recordedReviewerDecisions, 0);
  assert.equal(manifest.counts.runtimeEligibleRecords, 0);
  assert.equal(manifest.counts.snomedCtUsCandidateLinks, 0);
  assert.deepEqual(manifest.counts.tierCounts, {
    "P0-quarantine-hold": 3,
    "P1-dual-ambiguous": 14,
    "P2-icd10cm-ambiguous": 69,
    "P3-mondo-ambiguous": 37,
    "P4-unique-candidate-review": 427,
    "P5-no-exact-match-de-novo": 269,
  });
  assert.equal(allItems.length, 819);
  const ids = allItems.map((item) => item.scf_id);
  assert.equal(new Set(ids).size, 819, "an identity appears in more than one tier");
  const registryIds = crosswalkRegistry.records.map((record) => record.scf_id);
  assert.deepEqual([...ids].sort(), [...registryIds].sort());
  assert.equal(TIERS.reduce((total, tier) => total + manifest.counts.tierCounts[tier.tier], 0), 819);
  assert.equal(manifest.counts.packetCount, 20);
  assert.equal(manifest.counts.worksheetCount, 5);
  assert.equal(manifest.counts.maxPacketRecords, 50);
  for (const packet of built.packets) {
    assert.ok(packet.recordCount <= PACKET_RECORD_CAP, `${packet.packetId} exceeds the 50-item bound`);
    assert.equal(packet.items.length, packet.recordCount);
    assert.equal(packet.publishedCount, packet.items.filter((item) => item.relationship_cohort === "published").length);
    assert.equal(packet.items.every((item) => item.priorityTier === packet.tier), true);
  }
});

test("ambiguous cohorts are summed across every tier rather than assumed to exclude quarantine", () => {
  const icdAmbiguous = allItems.filter((item) => item.icd10cm.auditStatus === "AMBIGUOUS_LEXICAL_CANDIDATES");
  const mondoAmbiguous = allItems.filter((item) => item.mondo.auditStatus === "AMBIGUOUS_LEXICAL_CANDIDATES");
  assert.equal(icdAmbiguous.length, 83);
  assert.equal(mondoAmbiguous.length, 51);
  assert.equal(icdAmbiguous.filter((item) => item.priorityTier === "P0-quarantine-hold").length, 0);
  assert.equal(icdAmbiguous.filter((item) => item.priorityTier === "P1-dual-ambiguous").length, 14);
  assert.equal(mondoAmbiguous.filter((item) => item.priorityTier === "P1-dual-ambiguous").length, 14);
  assert.equal(icdAmbiguous.filter((item) => item.priorityTier === "P2-icd10cm-ambiguous").length, 69);
  assert.equal(mondoAmbiguous.filter((item) => item.priorityTier === "P3-mondo-ambiguous").length, 37);
});

test("nothing is approved, nothing is decided and SNOMED CT US stays empty", () => {
  for (const item of allItems) {
    assert.equal(item.terminologyApproval, "NOT_GRANTED");
    assert.equal(item.clinicalApproval, "NOT_GRANTED");
    assert.equal(item.reviewStatus, "TERMINOLOGY_REVIEW_REQUIRED");
    assert.equal(item.runtimeEligible, false);
    assert.equal(item.reviewerDecision, null);
    assert.equal(item.snomedCtUs.candidateCount, 0);
    assert.deepEqual(item.snomedCtUs.candidates, []);
    assert.equal(item.snomedCtUs.sourceStatus, "PENDING_LICENSED_SOURCE_INGESTION");
    assert.equal(item.snomedCtUs.redistributionPolicy, "RESTRICTED_NO_GIT_REDISTRIBUTION");
  }
  for (const packet of built.packets) {
    assert.equal(packet.terminologyApproval, "NOT_GRANTED");
    assert.equal(packet.clinicalApproval, "NOT_GRANTED");
    assert.equal(packet.runtimeEligible, false);
    assert.equal(packet.recordedReviewerDecisions, 0);
    assert.equal(packet.inputDigests.crosswalkRegistry, manifest.inputDigests.crosswalkRegistry);
  }
  assert.equal(manifest.terminologyApproval, "NOT_GRANTED");
  assert.equal(manifest.clinicalApproval, "NOT_GRANTED");
  assert.equal(manifest.automatedMedicalApprovals, 0);
  assert.equal(manifest.runtimeEligible, false);
  assert.equal(manifest.plan.step, "4.3");
  assert.equal(manifest.reconciliationChecks.length, 20);
  assert.equal(manifest.reconciliationChecks.filter((entry) => entry.pass).length, 20);
});

test("quarantined pointers stay in P0 with hold as their only action", () => {
  const pointers = allItems.filter((item) => item.isQuarantinedPointer);
  assert.deepEqual(pointers.map((item) => item.scf_id).sort(), ["rotator-cuff-tear", "skier-s-thumb", "tmj-dysfunction"]);
  for (const item of pointers) {
    assert.equal(item.priorityTier, "P0-quarantine-hold");
    assert.deepEqual(item.allowedActions, ["HOLD_QUARANTINED_POINTER"]);
    assert.deepEqual(item.riskFlags, ["QUARANTINED_POINTER_DO_NOT_APPROVE"]);
    assert.equal(typeof item.quarantinePointerFor, "string");
    assert.notEqual(item.quarantinePointerFor, item.scf_id);
  }
  const quarantinedInActiveTiers = allItems.filter((item) => item.isQuarantinedPointer && item.priorityTier !== "P0-quarantine-hold");
  assert.equal(quarantinedInActiveTiers.length, 0);
  const activePointersInP0 = allItems.filter((item) => !item.isQuarantinedPointer && item.priorityTier === "P0-quarantine-hold");
  assert.equal(activePointersInP0.length, 0);
  for (const item of allItems.filter((entry) => !entry.isQuarantinedPointer)) {
    assert.equal(item.allowedActions.includes("HOLD_QUARANTINED_POINTER"), false);
    assert.equal(item.allowedActions.length, 5);
  }
});

test("the congenital Q-code trap is caught and sorted to the front of its tier", () => {
  const flagged = allItems.filter((item) => item.riskFlags.includes("ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL"));
  assert.deepEqual(flagged.map((item) => item.scf_id), ["acquired-syndactyly"]);
  assert.equal(manifest.counts.riskFlagCounts.ICD10CM_CONGENITAL_Q_CODE_WITH_ACQUIRED_LABEL, 1);
  const item = flagged[0];
  assert.equal(item.preferred_name, "Acquired syndactyly");
  assert.equal(item.priorityTier, "P2-icd10cm-ambiguous");
  assert.equal(item.relationship_cohort, "no_suggestion");
  assert.equal(item.icd10cm.candidates.some((candidate) => candidate.code === "Q70"), true);
  assert.equal(item.icd10cm.candidates.some((candidate) => candidate.code === "Q70.9"), true);
  const packet = built.packets.find((entry) => entry.packetId === "p2-icd10cm-ambiguous-02");
  const index = packet.items.findIndex((entry) => entry.scf_id === "acquired-syndactyly");
  assert.ok(index > 0, "the trap item sits inside its tier packet");
  assert.ok(
    packet.items.slice(0, index).every((entry) => entry.relationship_cohort !== item.relationship_cohort),
    "the Q-code trap must lead the no_suggestion cohort of its tier",
  );
});

test("risk flags are deterministic, sorted and counted", () => {
  for (const item of allItems) {
    const sorted = [...item.riskFlags].sort();
    assert.deepEqual(item.riskFlags, sorted);
    assert.equal(new Set(item.riskFlags).size, item.riskFlags.length);
  }
  const totalFlags = allItems.reduce((total, item) => total + item.riskFlags.length, 0);
  assert.equal(Object.values(manifest.counts.riskFlagCounts).reduce((total, value) => total + value, 0), totalFlags);
  assert.equal(manifest.counts.riskFlagCounts.SNOMED_CT_PENDING_UMLS_INGESTION, 816);
  assert.equal(manifest.counts.riskFlagCounts.QUARANTINED_POINTER_DO_NOT_APPROVE, 3);
  assert.equal(manifest.counts.riskFlagCounts.ICD10CM_AMBIGUOUS_MULTI_CANDIDATE, 83);
  assert.equal(manifest.counts.riskFlagCounts.MONDO_AMBIGUOUS_MULTI_CANDIDATE, 51);
});

test("worksheets cover every quarantine hold and every ambiguous identity, and nothing else", () => {
  const worksheetEntries = manifest.packets.filter((entry) => entry.worksheetPath !== null);
  assert.equal(worksheetEntries.length, 5);
  for (const entry of worksheetEntries) {
    assert.match(entry.worksheetPath, /^data\/terminology\/adjudication-packets\/worksheets\/p[0-3]-.*\.md$/);
    const text = readFileSync(join(ROOT, entry.worksheetPath), "utf8");
    assert.equal(sha256(text), entry.worksheetSha256);
    const packet = built.packets.find((candidate) => candidate.packetId === entry.packetId);
    for (const item of packet.items) {
      assert.match(text, new RegExp(`## \`${item.scf_id}\``, "m"), `${entry.packetId} worksheet omits ${item.scf_id}`);
    }
    assert.match(text, /\[ \] `HOLD_QUARANTINED_POINTER`|\[ \] `ACCEPT_CANDIDATE`/);
  }
  const covered = manifest.packets
    .filter((entry) => entry.tier.startsWith("P0") || entry.tier.startsWith("P1") || entry.tier.startsWith("P2") || entry.tier.startsWith("P3"))
    .reduce((total, entry) => total + entry.recordCount, 0);
  assert.equal(covered, 3 + 14 + 69 + 37);
  const index = readFileSync(join(ROOT, "data/terminology/adjudication-packets/REVIEW-INDEX.md"), "utf8");
  assert.equal(sha256(index), manifest.reviewIndexSha256);
  assert.match(index, /\| `P0-quarantine-hold` \| 3 \| 1 \| 1 \|/);
  assert.match(index, /\| \*\*Total\*\* \| \*\*819\*\* \| \*\*20\*\* \| 5 \|/);
});

test("tampered inputs fail closed before a packet is produced", () => {
  const mutations = [
    ["crosswalkManifestJson", (text) => text.replace("\"quarantinedPointers\": 3", "\"quarantinedPointers\": 4")],
    ["crosswalkRegistryJson", (text) => text.replace("\"terminologyApproval\": \"NOT_GRANTED\"", "\"terminologyApproval\": \"GRANTED\"")],
    ["crosswalkSourceProvenanceJson", (text) => text.replace("\"candidateCount\": 0,\n      \"note\": \"SNOMED CT", "\"candidateCount\": 7,\n      \"note\": \"SNOMED CT")],
    ["masterConditionQueueJson", (text) => text.replace("\"rowCount\": 819", "\"rowCount\": 820")],
  ];
  for (const [field, mutate] of mutations) {
    const inputs = defaultInputs();
    inputs[field] = mutate(inputs[field]);
    assert.throws(() => buildAdjudicationPackets(inputs), /FAIL CLOSED/, `${field} was accepted without its pinned digest`);
  }
});

test("--check rejects a tampered packet, a tampered manifest, a missing packet and an undeclared file", () => {
  const tamperCases = [
    {
      name: "tampered packet candidate",
      apply: (scratch) => {
        const path = join(scratch, "packets", "p1-dual-ambiguous-01.json");
        writeFileSync(path, readFileSync(path, "utf8").replace("MONDO:", "MONDO0"));
      },
      expect: /does not match the regenerated/,
    },
    {
      name: "tampered manifest digest",
      apply: (scratch) => {
        const path = join(scratch, "packet-manifest.json");
        const onDisk = JSON.parse(readFileSync(path, "utf8"));
        onDisk.packets[0].jsonSha256 = "0".repeat(64);
        writeFileSync(path, `${JSON.stringify(onDisk, null, 2)}\n`);
      },
      expect: /packet-manifest\.json: on-disk SHA-256/,
    },
    {
      name: "missing packet",
      apply: (scratch) => rmSync(join(scratch, "packets", "p2-icd10cm-ambiguous-02.json")),
      expect: /missing from/,
    },
    {
      name: "undeclared packet file",
      apply: (scratch) => writeFileSync(join(scratch, "packets", "p9-invented-review-01.json"), "{}\n"),
      expect: /undeclared file/,
    },
    {
      name: "undeclared stray file",
      apply: (scratch) => writeFileSync(join(scratch, "reviewer-notes.md"), "# notes\n"),
      expect: /reviewer-notes\.md/,
    },
  ];
  for (const testCase of tamperCases) {
    const scratch = copyPacketTreeToScratch();
    try {
      testCase.apply(scratch);
      const run = spawnSync(process.execPath, [BUILDER, "--check", "--out", scratch], { cwd: ROOT, encoding: "utf8", timeout: 120_000 });
      assert.equal(run.status, 1, `${testCase.name} did not fail the byte-check`);
      assert.match(run.stderr, testCase.expect, `${testCase.name} failed for the wrong reason`);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }
});

test("writing to a fresh directory reproduces the committed packet tree exactly", () => {
  const scratch = mkdtempSync(join(tmpdir(), "adjudication-write-"));
  try {
    const run = spawnSync(process.execPath, [BUILDER, "--out", scratch], { cwd: ROOT, encoding: "utf8", timeout: 120_000 });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(digestTree(scratch).join("\n"), digestTree(PACKET_DIR).join("\n"));
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test("the builder never touches the crosswalk, the catalog or the knowledge base", () => {
  const protectedDirs = [
    CROSSWALK_DIR,
    join(ROOT, "data", "conditions"),
    join(ROOT, "data", "knowledge-base"),
  ];
  const before = protectedDirs.map((directory) => digestTree(directory));
  const write = spawnSync(process.execPath, [BUILDER], { cwd: ROOT, encoding: "utf8", timeout: 120_000 });
  assert.equal(write.status, 0, write.stderr);
  const check = spawnSync(process.execPath, [BUILDER, "--check"], { cwd: ROOT, encoding: "utf8", timeout: 120_000 });
  assert.equal(check.status, 0, check.stderr);
  const after = protectedDirs.map((directory) => digestTree(directory));
  for (let index = 0; index < protectedDirs.length; index += 1) {
    assert.equal(after[index].join("\n"), before[index].join("\n"), `${protectedDirs[index]} changed`);
  }
});
