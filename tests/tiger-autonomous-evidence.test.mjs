import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {selectBatch,checkedDoc} from "../scripts/automation/replay-tiger-historical-evidence.mjs";
import { canonical, parseDevConnection, rows, sha, validate } from
  "../scripts/automation/tiger-evidence-dev.mjs";

const url = "postgresql://scf_evidence_ci_writer:synthetic-long-test-password-abcdefghijklmnop" +
  "@lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com:30169/tsdb?sslmode=require";

function fixture() {
  const article = {
    pmid:"12345678",status:"METADATA_RETRIEVED",title:"Synthetic public article",
    date:"2026",doi:"",publicationTypes:["Journal Article"],
  };
  const edge = {
    sourceId:"migraine",targetId:"anxiety-disorder",
    sourceName:"migraine",targetName:"anxiety disorder",
    publicationState:"PUBLISHED",nexusClassification:"DIRECT_CAUSATION",
    probabilityAlignment:"NOT_ASSERTED",reviewRules:["DIRECTIONAL_RELATIONSHIP_REVIEW"],
    citationPmids:["12345678"],citationCount:1,clinicalDisposition:"HUMAN_REVIEW_REQUIRED",
  };
  const doc = {
    schemaVersion:1,sourceLedgerId:"a".repeat(64),sourceCommit:"fixture",
    observedAt:"2026-11-08T00:00:00Z",clinicalApproval:"NOT_GRANTED",
    articles:[{...article,metadataHash:sha(article)}],edges:[edge],
    discoveries:[{
      sourceId:"migraine",targetId:"anxiety-disorder",
      candidatePmids:["12345678"],status:"CANDIDATES_FOUND",
      candidateClinicalSupport:"NOT_ASSESSED",
    }],
  };
  return {...doc,runId:sha(doc)};
}
test("Tiger DEV URL pins role, host, database and verified TLS", () => {
  const settings = parseDevConnection(url);
  assert.equal(settings.host,"lntiisvfhb.a7rfekzmk7.tsdb.cloud.timescale.com");
  assert.equal(settings.user,"scf_evidence_ci_writer");
  assert.equal(settings.ssl.rejectUnauthorized,true);
  for(const changed of [
    url.replace("scf_evidence_ci_writer","tsdbadmin"),
    url.replace("lntiisvfhb","yc5kzxwazj"),
    url.replace("30169","37615"),
    url.replace("sslmode=require","sslmode=disable"),
    url.replace("synthetic-long-test-password-abcdefghijklmnop","short"),
  ]) assert.throws(()=>parseDevConnection(changed));
});
test("digest is deterministic across object-key ordering", () => {
  assert.equal(canonical({b:[3,1],a:1}),'{"a":1,"b":[3,1]}');
  assert.equal(sha({a:1,b:2}),sha({b:2,a:1}));
});
test("raw research is validated and assigned only review-state DB rows", () => {
  const doc = fixture();
  validate(doc);
  const p = rows(doc);
  assert.equal(p.articles.length,1);
  assert.equal(p.edges.length,1);
  assert.equal(p.edges[0].review_state,"HUMAN_REVIEW_REQUIRED");
  assert.equal(p.articles[0].clinical_support,"NOT_ASSESSED");
  assert.match(p.edges[0].content_hash,/^[a-f0-9]{64}$/);
});
test("rehashing to manufacture clinical approval is prohibited", () => {
  const doc = fixture();
  doc.clinicalApproval = "GRANTED";
  doc.runId = sha(Object.fromEntries(Object.entries(doc).filter(([k])=>k!=="runId")));
  assert.throws(()=>validate(doc));
});
test("rehashing forged PubMed support state is prohibited", () => {
  const doc = fixture();
  doc.articles[0].status = "CAUSATION_PROVEN";
  doc.articles[0].metadataHash = sha(Object.fromEntries(
    Object.entries(doc.articles[0]).filter(([k])=>k!=="metadataHash")));
  doc.runId = sha(Object.fromEntries(Object.entries(doc).filter(([k])=>k!=="runId")));
  assert.throws(()=>validate(doc));
});
test("removing review gate or missing PMID record is rejected", () => {
  const doc = fixture();
  doc.edges[0].clinicalDisposition = "APPROVED";
  doc.runId = sha(Object.fromEntries(Object.entries(doc).filter(([k])=>k!=="runId")));
  assert.throws(()=>validate(doc));
  const second = fixture();
  second.articles = [];
  second.runId = sha(Object.fromEntries(Object.entries(second).filter(([k])=>k!=="runId")));
  assert.throws(()=>validate(second));
});
test("live staged public-only run is accepted when available", (t) => {
  const path="/tmp/scf-autonomous-directional-evidence/evidence-run.json";
  if(!fs.existsSync(path)) return t.skip("Live public research not staged in CI");
  const doc=JSON.parse(fs.readFileSync(path,"utf8"));
  validate(doc);
  assert.equal(doc.edges.length,48);
  assert.ok(doc.articles.length>=90 && doc.articles.length<=330);
});

test("GitHub workflow is scheduled, main-only and read-only to the repo", () => {
  const yaml = fs.readFileSync(".github/workflows/tiger-dev-directional-evidence.yml","utf8");
  assert.match(yaml,/cron: "23 2,8,14,20 \* \* \*"/);
  assert.match(yaml,/github.ref == 'refs\/heads\/main'/);
  assert.match(yaml,/environment: tiger-dev-research/);
  assert.match(yaml,/permissions:\s*contents: read/);
  assert.match(yaml,/TIGER_AUTOMATION_DEV_URL: \$\{\{ secrets.TIGER_AUTOMATION_NEW_DEV_URL \}\}/);
  assert.doesNotMatch(yaml,/pull_request:\s*|contents: write|gh pr merge|tsdbadmin/i);
  assert.match(yaml,/  track-evidence:/);
  assert.match(yaml,/needs: public-evidence-review/);
  assert.match(yaml,/issues: write/);
  assert.match(yaml,/gh issue create/);
  assert.match(yaml,/gh issue close/);
});

test("resolved PubMed sources require signed metadata fields", () => {
  const doc=fixture();
  doc.articles[0].metadataHash="";
  doc.runId=sha(Object.fromEntries(Object.entries(doc).filter(([k])=>k!=="runId")));
  assert.throws(()=>validate(doc));
});

test("historical replay has exactly 149 immutable archived run identities", () => {
  const all = Array.from({length:15},(_,i)=>selectBatch(String(i))).flat();
  assert.equal(all.length,149);
  assert.equal(new Set(all.map(r=>r.runId)).size,149);
  assert.equal(all.reduce((n,r)=>n+r.pathways+r.articles,0),53016);
  assert.equal(selectBatch("14").length,9);
  for(const bad of ["-1","15","00","1.0","1; echo bad","", " 1"]) assert.throws(()=>selectBatch(bad));
});
test("replay rejects wrong identity, tampered research, altered counts and symlinks", () => {
  const d=fs.mkdtempSync(path.join(os.tmpdir(),"scf-replay-test-"));
  try {
    const doc=fixture(), file=path.join(d,"evidence-run.json");
    const record={runId:doc.runId,pathways:1,articles:1};
    fs.writeFileSync(file,JSON.stringify(doc));
    assert.equal(checkedDoc(file,record).runId,doc.runId);
    assert.throws(()=>checkedDoc(file,{...record,runId:"b".repeat(64)}));
    assert.throws(()=>checkedDoc(file,{...record,articles:2}));
    const link=path.join(d,"link.json");
    fs.symlinkSync(file,link);
    assert.throws(()=>checkedDoc(link,record));
    doc.articles[0].title="Modified";
    fs.writeFileSync(file,JSON.stringify(doc));
    assert.throws(()=>checkedDoc(file,record));
  } finally { fs.rmSync(d,{recursive:true,force:true}); }
});
test("historical replay workflow is manual, main-only, protected and bounded", () => {
  const y=fs.readFileSync(".github/workflows/tiger-dev-historical-evidence-replay.yml","utf8");
  assert.ok(y.includes("workflow_dispatch:"));
  assert.ok(y.includes("github.ref == 'refs/heads/main'"));
  assert.ok(y.includes("environment: tiger-dev-research"));
  assert.ok(y.includes("timeout-minutes: 25"));
  assert.ok(y.includes("cancel-in-progress: false"));
  assert.ok(y.includes("actions: read"));
  assert.ok(!y.includes("schedule:")&&!y.includes("pull_request:")&&!y.includes("contents: write"));
  const download=y.split("      - name: Download and verify frozen artifact identities")[1].split("      - name: Replay and independently verify research records")[0];
  assert.ok(download.includes("GH_TOKEN:")&&!download.includes("TIGER_AUTOMATION_DEV_URL"));
  const apply=y.split("      - name: Replay and independently verify research records")[1];
  assert.ok(apply.includes("secrets.TIGER_AUTOMATION_NEW_DEV_URL")&&!apply.includes("GH_TOKEN:"));
});

test("historical replay range is sequential, bounded and fail-closed", () => {
  const y=fs.readFileSync(".github/workflows/tiger-dev-historical-evidence-replay.yml","utf8");
  assert.ok(y.includes("needs: plan"));
  assert.ok(y.includes("max-parallel: 1"));
  assert.ok(y.includes("fail-fast: true"));
  assert.ok(y.includes("fromJSON(needs.plan.outputs.batches)"));
  assert.ok(y.includes("START_BATCH <= end"));
  assert.ok(y.includes("range($s;$e+1)"));
  assert.equal(y.split("RECOVERY_BATCH: ${{ matrix.batch }}").length,3);
  const plan=y.split("  plan:")[1].split("  replay:")[0];
  assert.ok(!plan.includes("secrets.")&&!plan.includes("environment: tiger-dev-research"));
});
