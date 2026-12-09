import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  buildSearchUrl,
  classifySponsorAgency,
  collect,
  inventoryEvidenceContext,
  normalizePartialDate,
  normalizeStudy,
} from "../scripts/lib/clinical-trials-collect.mjs";
import {
  applyManifest,
  assertDevAdmin,
  recordRows,
  statements,
  validateManifest,
  verifyManifest,
} from "../scripts/tiger-clinical-trials-dev.mjs";

test("inventories live KB condition slugs and tracked evidence PMIDs", async () => {
  const inv = await inventoryEvidenceContext();
  assert.ok(inv.knowledgeBaseFileCount > 0);
  assert.ok(inv.kbConditionSlugCount > 0);
  assert.ok(inv.trackedPmidCount > 0);
  assert.match(inv.inventorySha256, /^[a-f0-9]{64}$/);
});

test("builds ClinicalTrials.gov v2 search URLs, normalizes partial dates, and classifies federal sponsors", () => {
  const url = new URL(buildSearchUrl({ term: '"Gulf War Illness"', sinceDate: "2026-06-11", pageSize: 100, pageToken: "tok123" }));
  assert.equal(url.origin + url.pathname, "https://clinicaltrials.gov/api/v2/studies");
  assert.equal(url.searchParams.get("filter.advanced"), "AREA[LeadSponsorClass](FED OR NIH) AND AREA[LastUpdatePostDate]RANGE[2026-06-11,MAX]");
  assert.equal(url.searchParams.get("sort"), "LastUpdatePostDate:desc");
  assert.equal(url.searchParams.get("pageToken"), "tok123");

  assert.equal(normalizePartialDate("2026-11-15"), "2026-11-15");
  assert.equal(normalizePartialDate("2026-11"), "2026-11-01");
  assert.equal(normalizePartialDate("2026"), "2026-01-01");
  assert.equal(normalizePartialDate(""), null);

  assert.equal(classifySponsorAgency("VA Office of Research and Development", "FED"), "VA");
  assert.equal(classifySponsorAgency("U.S. Army Medical Research and Development Command", "FED"), "DOD");
  assert.equal(classifySponsorAgency("National Institute of Mental Health (NIMH)", "NIH"), "NIH");

  // Regression: sponsor classifier must recognize VHA (Veterans Health
  // Administration) as VA and USUHS (Uniformed Services University of the
  // Health Sciences) as DOD. These were previously unmatched and fell
  // through to the leadSponsorClass fallback ("FED" -> OTHER_FED).
  assert.equal(classifySponsorAgency("VHA Office of Research", "FED"), "VA");
  assert.equal(classifySponsorAgency("Veterans Health Administration", "OTHER"), "VA");
  assert.equal(classifySponsorAgency("Uniformed Services University of the Health Sciences (USUHS)", "FED"), "DOD");
  assert.equal(classifySponsorAgency("USUHS", "OTHER"), "DOD");

  // Brooke Army Medical Center is already matched by the existing
  // `brooks?\s+army` pattern; pin the behavior to guard against regression.
  assert.equal(classifySponsorAgency("Brooke Army Medical Center", "FED"), "DOD");
  assert.equal(classifySponsorAgency("Brooks Army Medical Center", "FED"), "DOD");
});

test("deduplicates studies across topics, retries 429/5xx, and detects pre-PubMed and untracked-PMID results", async () => {
  let calls = 0;
  const fetchImpl = async (reqUrl) => {
    calls += 1;
    if (calls === 1) {
      return new Response("rate limited", { status: 429, headers: { "retry-after": "0" } });
    }
    const url = new URL(reqUrl);
    const term = url.searchParams.get("query.term") || "";
    if (term.includes("PTSD")) {
      return new Response(
        JSON.stringify({
          studies: [
            {
              hasResults: true,
              protocolSection: {
                identificationModule: { nctId: "NCT05550001", briefTitle: "VA Study of Sleep Apnea and Hypertension in Veterans with PTSD" },
                statusModule: {
                  overallStatus: "COMPLETED",
                  startDateStruct: { date: "2023-04" },
                  completionDateStruct: { date: "2026-08" },
                  resultsFirstPostDateStruct: { date: "2026-11-15" },
                  lastUpdatePostDateStruct: { date: "2026-11-20" },
                },
                sponsorCollaboratorsModule: {
                  leadSponsor: { name: "VA Office of Research and Development", class: "FED" },
                },
                conditionsModule: { conditions: ["PTSD", "Obstructive Sleep Apnea", "Hypertension"] },
                designModule: { studyType: "INTERVENTIONAL", phases: ["PHASE3"] },
                referencesModule: { references: [] },
              },
            },
          ],
        }),
        { status: 200 },
      );
    }
    return new Response(
      JSON.stringify({
        studies: [
          {
            hasResults: true,
            protocolSection: {
              identificationModule: { nctId: "NCT05550001", briefTitle: "VA Study of Sleep Apnea and Hypertension in Veterans with PTSD" },
              statusModule: {
                overallStatus: "COMPLETED",
                startDateStruct: { date: "2023-04" },
                completionDateStruct: { date: "2026-08" },
                resultsFirstPostDateStruct: { date: "2026-11-15" },
                lastUpdatePostDateStruct: { date: "2026-11-20" },
              },
              sponsorCollaboratorsModule: {
                leadSponsor: { name: "VA Office of Research and Development", class: "FED" },
              },
              conditionsModule: { conditions: ["PTSD", "Obstructive Sleep Apnea", "Hypertension"] },
              designModule: { studyType: "INTERVENTIONAL", phases: ["PHASE3"] },
              referencesModule: { references: [] },
            },
          },
          {
            hasResults: false,
            protocolSection: {
              identificationModule: { nctId: "NCT06660002", briefTitle: "DoD Prospective Cohort of Burn Pit Respiratory Outcomes" },
              statusModule: {
                overallStatus: "RECRUITING",
                startDateStruct: { date: "2025-01-10" },
                lastUpdatePostDateStruct: { date: "2026-12-01" },
              },
              sponsorCollaboratorsModule: {
                leadSponsor: { name: "Defense Health Agency", class: "FED" },
              },
              conditionsModule: { conditions: ["Asthma", "Chronic Sinusitis"] },
              designModule: { studyType: "OBSERVATIONAL" },
              referencesModule: { references: [] },
            },
          },
        ],
      }),
      { status: 200 },
    );
  };

  const manifest = await collect({
    checkedAt: "2026-12-08T17:15:00.000Z",
    lookbackDays: 180,
    paceMs: 0,
    profiles: [
      { domain: "ptsd-comorbidities", term: "PTSD" },
      { domain: "toxic-exposure-burn-pits", term: "burn pit" },
    ],
    fetchImpl,
    wait: async () => {},
  });

  assert.equal(calls, 3);
  assert.equal(manifest.records.length, 2);

  const vaTrial = manifest.records.find((r) => r.nctId === "NCT05550001");
  assert.deepEqual(vaTrial.topicDomains, ["ptsd-comorbidities", "toxic-exposure-burn-pits"]);
  assert.equal(vaTrial.sponsorAgency, "VA");
  assert.equal(vaTrial.startDate, "2023-04-01");
  assert.equal(vaTrial.recentlyResulted, true);
  assert.deepEqual(vaTrial.reviewReasons, ["pre-pubmed-results", "recent-results-posted"]);

  const dodTrial = manifest.records.find((r) => r.nctId === "NCT06660002");
  assert.equal(dodTrial.sponsorAgency, "DOD");
  assert.equal(dodTrial.isActive, true);
  assert.equal(dodTrial.needsReview, false);
});

test("flags untracked result PMIDs on resulted studies", () => {
  const row = normalizeStudy(
    {
      hasResults: true,
      protocolSection: {
        identificationModule: { nctId: "NCT04440009", briefTitle: "Gulf War Illness Peripheral Neuropathy Trial" },
        statusModule: {
          overallStatus: "COMPLETED",
          resultsFirstPostDateStruct: { date: "2026-11-10" },
          lastUpdatePostDateStruct: { date: "2026-11-12" },
        },
        sponsorCollaboratorsModule: {
          leadSponsor: { name: "National Institute of Neurological Disorders and Stroke (NINDS)", class: "NIH" },
        },
        conditionsModule: { conditions: ["Gulf War Illness", "Peripheral Neuropathy"] },
        designModule: { studyType: "INTERVENTIONAL" },
        referencesModule: {
          references: [
            { pmid: "39999991", type: "RESULT" },
            { pmid: "12345678", type: "BACKGROUND" },
          ],
        },
      },
    },
    {
      topicDomains: ["gulf-war-illness"],
      checkedDate: "2026-12-08",
      lookbackDays: 180,
      inventory: {
        kbConditionSlugs: ["peripheral-neuropathy"],
        trackedPmids: ["12345678"],
      },
    },
  );
  assert.equal(row.sponsorAgency, "NIH");
  assert.deepEqual(row.matchedKbConditions, ["peripheral-neuropathy"]);
  assert.deepEqual(row.untrackedResultPmids, ["39999991"]);
  assert.deepEqual(row.reviewReasons, ["recent-results-posted", "untracked-result-pmids"]);
});

test("manifest validation, apply, and verify preserve exact hashes and handle SQLSTATE 25001", async () => {
  const manifest = await collect({
    checkedAt: "2026-12-08T17:15:00.000Z",
    lookbackDays: 180,
    paceMs: 0,
    profiles: [{ domain: "gulf-war-illness", term: '"Gulf War Illness"' }],
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          studies: [
            {
              hasResults: false,
              protocolSection: {
                identificationModule: { nctId: "NCT07770001", briefTitle: "VA Gulf War Illness Biomarker Study" },
                statusModule: {
                  overallStatus: "RECRUITING",
                  lastUpdatePostDateStruct: { date: "2026-12-02" },
                },
                sponsorCollaboratorsModule: {
                  leadSponsor: { name: "VA Office of Research and Development", class: "FED" },
                },
                conditionsModule: { conditions: ["Gulf War Illness"] },
                designModule: { studyType: "OBSERVATIONAL" },
                referencesModule: { references: [] },
              },
            },
          ],
        }),
        { status: 200 },
      ),
    wait: async () => {},
  });

  validateManifest(manifest);
  assert.equal(recordRows(manifest).length, 1);

  const warnings = [];
  const fakeDb = {
    async query(sql) {
      if (sql.startsWith("CALL scf_clinical_trials_dev.refresh_recent_summary")) {
        const err = new Error("cannot run inside transaction block");
        err.code = "25001";
        throw err;
      }
      if (sql.includes("FROM scf_clinical_trials_dev.clinical_trial_probe_runs")) {
        return {
          rows: manifest.records.map((r) => ({
            ...r,
            checkedAt: manifest.checkedAt,
            runId: manifest.runId,
          })),
        };
      }
      if (sql.includes("FROM scf_clinical_trials_dev.weekly_clinical_trials_summary")) {
        return { rows: [{ distinct_studies_checked: 1 }] };
      }
      return { rows: [] };
    },
  };

  await applyManifest(fakeDb, manifest, { warn: (msg) => warnings.push(msg) });
  assert.equal(warnings.length, 1);

  const verified = await verifyManifest(fakeDb, manifest);
  assert.equal(verified.status, "EXACT_DEV_MANIFEST_PARITY");
  assert.equal(verified.studyRows, 1);
});

test("pins schema setup to designated Tiger DEV endpoint and enforces DDL and workflow controls", () => {
  assert.throws(() =>
    assertDevAdmin("wrong-service", {
      PGHOST: "lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com",
      PGPORT: "30169",
      PGDATABASE: "tsdb",
      PGUSER: "tsdbadmin",
      TIGER_LAB_ENDPOINT: "direct",
      PGPASSWORD: "secret",
    })
  );

  const ddl = statements().join("\n");
  assert.match(ddl, /CREATE SCHEMA IF NOT EXISTS scf_clinical_trials_dev/);
  assert.match(ddl, /create_hypertable\(\s*'scf_clinical_trials_dev\.clinical_trial_probe_runs'/);
  assert.match(ddl, /weekly_clinical_trials_summary/);
  assert.match(ddl, /recent_resulted_trials/);
  assert.match(ddl, /add_compression_policy\(\s*'scf_clinical_trials_dev\.clinical_trial_probe_runs', INTERVAL '60 days'/);
  assert.match(ddl, /add_retention_policy\(\s*'scf_clinical_trials_dev\.clinical_trial_probe_runs', INTERVAL '730 days'/);
  assert.match(ddl, /GRANT SELECT, INSERT ON scf_clinical_trials_dev\.clinical_trial_probe_runs TO scf_evidence_ci_writer/);
  assert.doesNotMatch(ddl, /GRANT (?:UPDATE|DELETE|TRUNCATE) ON scf_clinical_trials_dev\.clinical_trial_probe_runs/);

  const wf = fs.readFileSync(".github/workflows/clinical-trials-dev.yml", "utf8");
  assert.match(wf, /cron: "29 7 \* \* 6"/);
  assert.match(wf, /environment: tiger-dev-research/);
  assert.match(wf, /if: github\.ref == 'refs\/heads\/main' && github\.event_name != 'pull_request'/);
  assert.match(wf, /issues: write/);
});
