#!/usr/bin/env node
/**
 * Deterministic, offline-checked VA legal-authority research queue (#693 / #690 Track A).
 *
 * Inputs (strictly read-only):
 *   - scripts/automation/fixtures/va-legal-authorities-queue.json
 *
 * Outputs (under docs/research-dev/va-legal-authorities/, zero writes to data/):
 *   - docs/research-dev/va-legal-authorities/va-legal-authorities-dossier.json
 *   - docs/research-dev/va-legal-authorities/va-legal-coverage.json
 *   - docs/research-dev/va-legal-authorities/va-legal-review-queue.csv
 *   - docs/research-dev/va-legal-authorities/VA-LEGAL-AUTHORITIES-REPORT.md
 *
 * Governance invariants:
 *   - Pure Node.js built-ins only; zero network calls, zero DB writes, zero LLM inference.
 *   - Refuses any write inside data/ (preserving the frozen catalog-admission baseline and sealed Step 7).
 *   - Hard-locks approval="NOT_GRANTED", authorityStatus="LEGAL_HUMAN_REVIEW_REQUIRED",
 *     runtimeEligible=false, legal_human_approvals=0, production_changes=0.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT = path.resolve(__dirname, "../..");
export const FIXTURE_PATH = path.join(
  ROOT,
  "scripts/automation/fixtures/va-legal-authorities-queue.json",
);
export const OUTPUT_DIR = path.join(ROOT, "docs/research-dev/va-legal-authorities");
const FORBIDDEN_DATA_DIR = path.resolve(ROOT, "data");

export const LEGAL_STATUS = "LEGAL_HUMAN_REVIEW_REQUIRED";
export const DOSSIER_SCOPE = "VA_LEGAL_AUTHORITIES_RESEARCH_QUEUE_NOT_LEGAL_ADVICE";

export const ALLOWED_OFFICIAL_HOSTS = new Set([
  "uscode.house.gov",
  "www.ecfr.gov",
  "www.knowva.ebenefits.va.gov",
  "www.cafc.uscourts.gov",
  "www.uscourts.cavc.gov",
  "www.supremecourt.gov",
  "www.govinfo.gov",
]);

const ALLOWED_KINDS = new Set(["statute", "regulation", "manual", "court_case"]);
const ALLOWED_COURTS = new Set(["CAVC", "Federal Circuit", "Supreme Court"]);
const ALLOWED_SOURCE_ROLES = new Set([
  "PRIMARY_OFFICIAL",
  "OFFICIAL_COURT_SECONDARY_CITATION",
]);

export const DECLARED_OUTPUT_FILES = [
  "VA-LEGAL-AUTHORITIES-REPORT.md",
  "va-legal-authorities-dossier.json",
  "va-legal-coverage.json",
  "va-legal-review-queue.csv",
];

export function canonical(value) {
  if (Array.isArray(value)) {
    return "[" + value.map(canonical).join(",") + "]";
  }
  if (value && typeof value === "object") {
    return (
      "{" +
      Object.keys(value)
        .sort()
        .map((key) => JSON.stringify(key) + ":" + canonical(value[key]))
        .join(",") +
      "}"
    );
  }
  return JSON.stringify(value);
}

export function sha256(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function objectHash(value) {
  return sha256(canonical(value));
}

export function assertSafeOutputDir(targetDir) {
  const resolved = path.resolve(targetDir);
  if (
    resolved === FORBIDDEN_DATA_DIR ||
    resolved.startsWith(FORBIDDEN_DATA_DIR + path.sep)
  ) {
    throw new Error(`Refusing to write inside frozen data/ tree: ${resolved}`);
  }
}

function assertOfficialHttpsUrl(rawUrl, context) {
  const parsed = new URL(rawUrl);
  assert.equal(parsed.protocol, "https:", `${context}: URL must use https`);
  assert.ok(
    ALLOWED_OFFICIAL_HOSTS.has(parsed.hostname),
    `${context}: host not on official legal allowlist (${parsed.hostname})`,
  );
  assert.equal(parsed.username, "", `${context}: URL must not contain credentials`);
  assert.equal(parsed.password, "", `${context}: URL must not contain credentials`);
}

export function loadFixture(fixturePath = FIXTURE_PATH) {
  const rawText = readFileSync(fixturePath, "utf8");
  const input = JSON.parse(rawText);

  assert.equal(input.schemaVersion, 1, "Unsupported fixture schemaVersion");
  assert.equal(input.approval, "NOT_GRANTED", "Fixture approval must remain NOT_GRANTED");
  assert.equal(input.runtimeEligible, false, "Fixture runtimeEligible must remain false");
  assert.equal(
    input.bvaFactPatternRecordsImported,
    0,
    "bvaFactPatternRecordsImported must remain 0 in this phase",
  );
  assert.match(input.observedAt, /^\d{4}-\d{2}-\d{2}$/, "observedAt must be ISO YYYY-MM-DD");
  assert.ok(
    Array.isArray(input.records) && input.records.length === 11,
    "Expected exact 11 initial official VA legal-authority records",
  );

  const ids = new Set();
  const rows = input.records.map((rec) => {
    assert.match(rec.id, /^[a-z0-9-]{6,100}$/, `Invalid record id: ${rec.id}`);
    assert.ok(!ids.has(rec.id), `Duplicate record id: ${rec.id}`);
    ids.add(rec.id);

    assert.ok(ALLOWED_KINDS.has(rec.kind), `Invalid kind on ${rec.id}`);
    assert.equal(
      rec.authorityStatus,
      LEGAL_STATUS,
      `authorityStatus must be ${LEGAL_STATUS} on ${rec.id}`,
    );
    assert.ok(
      typeof rec.title === "string" && rec.title.length >= 8 && rec.title.length <= 300,
      `Invalid title on ${rec.id}`,
    );
    assert.ok(
      typeof rec.citation === "string" && rec.citation.length >= 4 && rec.citation.length <= 230,
      `Invalid citation on ${rec.id}`,
    );
    assert.ok(
      typeof rec.summary === "string" && rec.summary.length >= 20 && rec.summary.length <= 800,
      `Invalid summary on ${rec.id}`,
    );
    assert.match(
      rec.sourceDate,
      /^\d{4}-\d{2}-\d{2}$/,
      `sourceDate must be ISO YYYY-MM-DD on ${rec.id} (got ${rec.sourceDate})`,
    );
    assertOfficialHttpsUrl(rec.sourceUrl, rec.id);

    assert.ok(
      Array.isArray(rec.reviewFlags) && rec.reviewFlags.includes(LEGAL_STATUS),
      `reviewFlags must include ${LEGAL_STATUS} on ${rec.id}`,
    );
    assert.ok(
      ALLOWED_SOURCE_ROLES.has(rec.sourceRole),
      `Invalid sourceRole on ${rec.id}: ${rec.sourceRole}`,
    );

    assert.ok(
      Array.isArray(rec.officialSupplementalRefs),
      `officialSupplementalRefs must be an array on ${rec.id}`,
    );
    for (const ref of rec.officialSupplementalRefs) {
      assert.ok(
        typeof ref.label === "string" && ref.label.length >= 8 && ref.label.length <= 240,
        `Invalid supplemental ref label on ${rec.id}`,
      );
      assertOfficialHttpsUrl(ref.url, `${rec.id} supplementalRef`);
    }

    if (rec.kind === "court_case") {
      assert.ok(ALLOWED_COURTS.has(rec.court), `Invalid court on ${rec.id}`);
      assert.notEqual(
        rec.precedentialStatus,
        "NOT_APPLICABLE",
        `court_case requires precedentialStatus on ${rec.id}`,
      );
      assert.ok(
        typeof rec.docket === "string" && rec.docket.length >= 4,
        `court_case requires verified docket on ${rec.id}`,
      );
      assert.match(
        rec.decisionDate,
        /^\d{4}-\d{2}-\d{2}$/,
        `court_case requires ISO decisionDate on ${rec.id}`,
      );
    } else {
      assert.equal(
        rec.precedentialStatus,
        "NOT_APPLICABLE",
        `Non-court record must use NOT_APPLICABLE precedentialStatus on ${rec.id}`,
      );
    }

    if (rec.id === "cavc-allen-1995") {
      assert.equal(rec.docket, "93-245", "Allen v. Brown docket must be 93-245");
      assert.equal(rec.decisionDate, "1995-03-17", "Allen v. Brown decisionDate must be 1995-03-17");
      assert.equal(
        rec.sourceRole,
        "OFFICIAL_COURT_SECONDARY_CITATION",
        "Allen v. Brown must remain OFFICIAL_COURT_SECONDARY_CITATION until primary slip PDF is verified",
      );
      assert.ok(
        rec.reviewFlags.includes("ORIGINAL_OPINION_URL_NOT_YET_VERIFIED"),
        "Allen v. Brown must keep ORIGINAL_OPINION_URL_NOT_YET_VERIFIED flag",
      );
      assert.ok(
        rec.officialSupplementalRefs.length >= 2,
        "Allen v. Brown should carry official KnowVA DAD and 71 FR 52744 supplemental refs",
      );
    }

    if (rec.id === "cfr-201303") {
      assert.equal(rec.sourceDate, "2026-12-22", "38 CFR 20.1303 eCFR currency must be verified");
      assert.ok(
        rec.reviewFlags.includes("BVA_NONPRECEDENTIAL_GUARDRAIL"),
        "38 CFR 20.1303 must carry BVA_NONPRECEDENTIAL_GUARDRAIL",
      );
    }

    return {
      ...rec,
      recordHash: objectHash(rec),
    };
  });

  assert.ok(
    Array.isArray(input.reconciliationIssues) && input.reconciliationIssues.length >= 5,
    "Expected structured reconciliationIssues matrix",
  );
  const issueIds = new Set();
  const issues = input.reconciliationIssues.map((issue) => {
    assert.match(issue.issueId, /^[a-z0-9-]{8,100}$/, `Invalid issueId: ${issue.issueId}`);
    assert.ok(!issueIds.has(issue.issueId), `Duplicate issueId: ${issue.issueId}`);
    issueIds.add(issue.issueId);
    assert.equal(
      issue.reviewStatus,
      LEGAL_STATUS,
      `Reconciliation issue ${issue.issueId} must remain ${LEGAL_STATUS}`,
    );
    assert.ok(
      Array.isArray(issue.involvedAuthorities) && issue.involvedAuthorities.length >= 1,
      `Reconciliation issue ${issue.issueId} must reference at least one authority`,
    );
    for (const authId of issue.involvedAuthorities) {
      assert.ok(ids.has(authId), `Unknown authority ${authId} referenced in ${issue.issueId}`);
    }
    return {
      ...issue,
      issueHash: objectHash(issue),
    };
  });

  assert.ok(
    rows.some((r) => r.reviewFlags.includes("CFR_M21_SPICER_AGGRAVATION_RECONCILIATION")),
    "Must flag CFR / M21-1 / Spicer reconciliation",
  );

  return {
    fixtureSha256: sha256(rawText),
    input,
    rows,
    issues,
  };
}

export function buildDossier(fixturePath = FIXTURE_PATH) {
  const { fixtureSha256, input, rows, issues } = loadFixture(fixturePath);

  const recordsByKind = {};
  const flags = {};
  for (const r of rows) {
    recordsByKind[r.kind] = (recordsByKind[r.kind] ?? 0) + 1;
    for (const flag of r.reviewFlags) {
      flags[flag] = (flags[flag] ?? 0) + 1;
    }
  }

  const core = {
    schemaVersion: 1,
    artifact: "va-legal-authorities-dossier",
    workstream: "official-va-legal-authorities",
    scope: DOSSIER_SCOPE,
    seedId: input.seedId,
    originSeedId: input.originSeedId,
    originCommit: input.originCommit,
    observedAt: input.observedAt,
    environment: input.environment,
    approval: input.approval,
    runtimeEligible: false,
    dataTreeUntouched: true,
    sealedStep7Untouched: true,
    legalHumanApprovals: 0,
    productionChanges: 0,
    bvaFactPatternRecordsImported: input.bvaFactPatternRecordsImported,
    fixtureSha256,
    records: rows,
    reconciliationIssues: issues,
  };

  const runId = objectHash(core);
  const dossier = { ...core, runId };

  const coverage = {
    workstream: "official-va-legal-authorities",
    environment: input.environment,
    source_run: runId,
    origin_commit: input.originCommit,
    observed_at: input.observedAt,
    records: rows.length,
    records_by_kind: recordsByKind,
    reconciliation_issues: issues.length,
    flags,
    official_primary_source_records: rows.filter((r) => r.sourceRole === "PRIMARY_OFFICIAL").length,
    indirect_official_case_citations: rows.filter((r) => r.sourceRole !== "PRIMARY_OFFICIAL")
      .length,
    bva_fact_pattern_records_imported: input.bvaFactPatternRecordsImported,
    legal_human_approvals: 0,
    production_changes: 0,
    runtime_eligible: false,
    data_tree_untouched: true,
    case_law_completeness: "NOT_CLAIMED",
    authority_effective_dates: "HUMAN_REVIEW_PENDING",
  };

  return { dossier, coverage };
}

export function renderArtifacts({ dossier, coverage }) {
  const quote = (val) => '"' + String(val ?? "").replaceAll('"', '""') + '"';
  const csvFields = [
    "id",
    "kind",
    "citation",
    "title",
    "sourceUrl",
    "sourceDate",
    "court",
    "docket",
    "decisionDate",
    "effectiveDate",
    "precedentialStatus",
    "sourceRole",
    "authorityStatus",
    "reviewFlags",
    "recordHash",
  ];
  const csvLines = [csvFields.map(quote).join(",")];
  for (const r of dossier.records) {
    csvLines.push(
      csvFields
        .map((field) => quote(field === "reviewFlags" ? r.reviewFlags.join(";") : r[field]))
        .join(","),
    );
  }

  const mdLines = [
    "# VA Legal Authorities & Reconciliation Queue — Research Dev (`#693` / `#690` Track A)",
    "",
    "- **Status:** Unverified research metadata (`approval: \"NOT_GRANTED\"`, `authorityStatus: \"LEGAL_HUMAN_REVIEW_REQUIRED\"`, `runtimeEligible: false`).",
    `- **Run SHA-256:** \`${dossier.runId}\``,
    `- **Ported from:** \`origin/research-dev\` commit \`${dossier.originCommit.slice(0, 8)}\` (\`${dossier.originSeedId}\`)`,
    `- **Observed date:** \`${dossier.observedAt}\` (eCFR Title 38 currency verified \`2026-12-22\`; May 1, 2026 \`M21-1\` edition)`,
    `- **Coverage:** \`${coverage.records}\` official authorities (\`${JSON.stringify(coverage.records_by_kind)}\`), \`${coverage.official_primary_source_records}\` primary official links, \`${coverage.indirect_official_case_citations}\` indirect official court citation (\`cavc-allen-1995\`), \`${coverage.reconciliation_issues}\` structured legal reconciliation issues, \`${coverage.bva_fact_pattern_records_imported}\` BVA fact-pattern entries.`,
    "- **Isolation:** Zero writes anywhere under `data/`; zero legal human approvals; zero production changes.",
    "",
    "## Official Authority Inventory (`LEGAL_HUMAN_REVIEW_REQUIRED`)",
    "",
    "| ID | Kind | Citation | Source Date | Court / Docket / Decision | Source Role |",
    "| --- | --- | --- | --- | --- | --- |",
  ];

  for (const r of dossier.records) {
    const courtMeta =
      r.kind === "court_case" ? `${r.court} (${r.docket}, ${r.decisionDate})` : "—";
    mdLines.push(
      `| \`${r.id}\` | \`${r.kind}\` | ${r.citation} | \`${r.sourceDate}\` | ${courtMeta} | \`${r.sourceRole}\` |`,
    );
  }

  mdLines.push(
    "",
    "## Reconciliation Matrix (`38 C.F.R. § 3.310(b)` vs. May 2026 `M21-1` vs. *Spicer* / *Ward* / *Allen*)",
    "",
    "| Issue ID | Authorities | Legal Tension | App & Copy Guardrail | Status |",
    "| --- | --- | --- | --- | --- |",
  );

  for (const issue of dossier.reconciliationIssues) {
    const authList = issue.involvedAuthorities.map((id) => `\`${id}\``).join(", ");
    mdLines.push(
      `| \`${issue.issueId}\` | ${authList} | ${issue.tensionSummary} | ${issue.appMappingImplication} | \`${issue.reviewStatus}\` |`,
    );
  }

  mdLines.push(
    "",
    "## Explicit Provenance & Non-Precedential Guardrails",
    "",
    "- ***Allen v. Brown* (`7 Vet. App. 439`, Docket `93-245`, decided `1995-03-17`):** `uscourts.cavc.gov` does not host a standalone 1995 slip-opinion PDF. This record keeps `OFFICIAL_COURT_SECONDARY_CITATION` (linking to the official *Ward* CAVC PDF citing *Allen*) plus supplemental official references to VA's KnowVA Decision Assessment Document (`554400000061556`) and `71 FR 52744` (`2006-09-07`, effective `2006-10-10`), while preserving `ORIGINAL_OPINION_URL_NOT_YET_VERIFIED`.",
    "- **Non-precedential BVA decisions (`38 C.F.R. § 20.1303`, Rule 1303, `57 FR 4109`, eCFR verified `2026-12-22`):** Prior BVA decisions bind only the individual case decided and never guarantee outcomes or establish binding precedent for other Veterans.",
    "- **Sub-regulatory M21-1 boundary:** May 1, 2026 `M21-1 V.ii.2.D` guides VA regional office adjudicators but does not amend `38 C.F.R. § 3.310(b)` or bind BVA, CAVC, or the Federal Circuit. Legally qualified human review must approve all Veteran-facing phrasing.",
    "",
    "## Reproducible Offline Verification",
    "",
    "```sh",
    "node scripts/automation/va-legal-authorities-queue.mjs --check",
    "node --test tests/va-legal-authorities-queue.test.mjs",
    "```",
    "",
  );

  return {
    "VA-LEGAL-AUTHORITIES-REPORT.md": mdLines.join("\n"),
    "va-legal-authorities-dossier.json": JSON.stringify(dossier, null, 2) + "\n",
    "va-legal-coverage.json": JSON.stringify(coverage, null, 2) + "\n",
    "va-legal-review-queue.csv": csvLines.join("\n") + "\n",
  };
}

export function writeArtifacts(outDir = OUTPUT_DIR, fixturePath = FIXTURE_PATH) {
  assertSafeOutputDir(outDir);
  const built = buildDossier(fixturePath);
  const rendered = renderArtifacts(built);
  mkdirSync(outDir, { recursive: true });
  for (const [name, content] of Object.entries(rendered)) {
    writeFileSync(path.join(outDir, name), content, { encoding: "utf8" });
  }
  return built;
}

export function checkArtifacts(outDir = OUTPUT_DIR, fixturePath = FIXTURE_PATH) {
  const built = buildDossier(fixturePath);
  const rendered = renderArtifacts(built);
  assert.ok(existsSync(outDir), `Missing output directory: ${outDir}`);
  const actualFiles = readdirSync(outDir).sort();
  assert.deepEqual(
    actualFiles,
    DECLARED_OUTPUT_FILES,
    `Unexpected file set in ${outDir}: ${JSON.stringify(actualFiles)}`,
  );
  for (const [name, expected] of Object.entries(rendered)) {
    const actual = readFileSync(path.join(outDir, name), "utf8");
    assert.equal(actual, expected, `Committed artifact drifted from deterministic build: ${name}`);
  }
  return built;
}

function main() {
  const arg = process.argv[2] ?? "--check";
  if (arg === "--build" || arg === "prepare") {
    const { dossier, coverage } = writeArtifacts();
    console.log(
      JSON.stringify({
        result: "VA_LEGAL_QUEUE_GENERATED",
        runId: dossier.runId,
        records: coverage.records,
        reconciliationIssues: coverage.reconciliation_issues,
        legalApprovals: coverage.legal_human_approvals,
        productionChanges: coverage.production_changes,
      }),
    );
    return;
  }
  if (arg === "--check" || arg === "check") {
    const { dossier, coverage } = checkArtifacts();
    console.log(
      JSON.stringify({
        result: "VA_LEGAL_QUEUE_EXACT_BYTE_PARITY",
        runId: dossier.runId,
        records: coverage.records,
        reconciliationIssues: coverage.reconciliation_issues,
        legalApprovals: coverage.legal_human_approvals,
        productionChanges: coverage.production_changes,
      }),
    );
    return;
  }
  throw new Error(`Unsupported mode "${arg}". Use --build or --check.`);
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isEntrypoint) {
  main();
}
