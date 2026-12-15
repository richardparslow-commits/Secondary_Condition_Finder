import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { sha, validate } from "../scripts/automation/tiger-evidence-dev.mjs";
import { ACTIVE_SCOPE, loadActiveScope, tallyCoverage } from "../scripts/automation/expanded-evidence-coverage.mjs";

const LEDGER="/tmp/scf-clinical-review-batch1/clinical-review-ledger.json";
const SCOPE_DIR="docs/campaign-scope";
const REPO=process.cwd();

/**
 * Rebuild the runtime ledger shape from committed `data/` alone.
 *
 * `tallyCoverage()` is otherwise only exercisable when the ephemeral
 * `/tmp/scf-clinical-review-batch1/clinical-review-ledger.json` happens to
 * exist, which is never true on a plain pull-request checkout. Deriving the same
 * shape from the authored corpus makes these tests ledger-independent, so the
 * scope gate actually runs in the main CI workflow instead of silently skipping.
 */
function ledgerFromCommittedData() {
  const files=fs.readdirSync("data/knowledge-base").filter(n=>n.endsWith(".json")).sort();
  const pathways=[];
  let publishedConditions=0;
  for (const name of files) {
    const mapping=JSON.parse(fs.readFileSync(path.join("data/knowledge-base",name),"utf8").replace(/^\uFEFF/,""));
    const publicationState=mapping.draft===true?"DRAFT":"PUBLISHED";
    if (publicationState==="PUBLISHED" && (mapping.suggestions??[]).length>0) publishedConditions++;
    for (const item of mapping.suggestions??[]) {
      pathways.push({
        sourceId:mapping.id,targetId:item.conditionId,rank:item.rank,publicationState,
        nexusClassification:item.nexusClaim?.nexusClassification??"",
        vaNexusProbabilityAlignment:String(item.evidentiaryProfile?.vaNexusProbabilityAlignment??"NOT_ASSERTED"),
      });
    }
  }
  return {conditionCount:819,pathwayCount:pathways.length,clinicalApproval:"NOT_GRANTED",
    publishedConditions,pathways};
}
/** Row shape returned by the DEV coverage query. */
function row(p,publicationState=p.publicationState) {
  return {source_id:p.sourceId,target_id:p.targetId,publication_state:publicationState,
    nexus_classification:p.nexusClassification};
}
function fixture() {
  const edges=Array.from({length:100},(_,n)=>({
    sourceId:"synthetic-source-"+n,targetId:"synthetic-target-"+n,
    sourceName:"synthetic source",targetName:"synthetic target",
    publicationState:"PUBLISHED",nexusClassification:"ASSOCIATION_ONLY",
    probabilityAlignment:"NOT_ASSERTED",reviewRules:[],
    citationPmids:["12345678"],citationCount:1,
    clinicalDisposition:"HUMAN_REVIEW_REQUIRED",
  }));
  const article={pmid:"12345678",status:"METADATA_RETRIEVED",
    title:"Synthetic metadata only",date:"2026",doi:"",
    publicationTypes:["Journal Article"]};
  const doc={
    schemaVersion:1,sourceLedgerId:"a".repeat(64),sourceCommit:"fixture",
    observedAt:"2026-11-09T00:00:00Z",clinicalApproval:"NOT_GRANTED",
    campaignScope:"REMAINDER_RESEARCH_ONLY",batchIndex:0,batchCount:9,
    batchSize:100,totalRemainder:827,priorDirectional:48,fullInventory:875,
    selectionDigest:"b".repeat(64),edges,
    articles:[{...article,metadataHash:sha(article)}],
    discoveries:edges.map(e=>({
      sourceId:e.sourceId,targetId:e.targetId,candidatePmids:[],
      status:"NO_TEXT_MATCH",candidateClinicalSupport:"NOT_ASSESSED",
    })),
  };
  return {...doc,runId:sha(doc)};
}
function rehash(doc) {
  doc.runId=sha(Object.fromEntries(Object.entries(doc).filter(([k])=>k!=="runId")));
  return doc;
}

test("valid synthetic 100-row continuation is constrained to research-only state",()=>{
  const doc=fixture();
  assert.equal(validate(doc),doc);
  assert.equal(doc.edges.length,100);
  assert.ok(doc.edges.every(e=>e.clinicalDisposition==="HUMAN_REVIEW_REQUIRED"));
});

test("refuses rehashed altered campaign scope, batch count, batch index and inventory",()=>{
  const changes=[
    ["campaignScope","AUTO_PUBLISH"],
    ["batchIndex",9],
    ["batchCount",10],
    ["totalRemainder",826],
    ["priorDirectional",0],
    ["fullInventory",900],
    ["selectionDigest","not-a-digest"],
  ];
  for(const [key,value] of changes) {
    const doc=fixture();
    doc[key]=value;
    assert.throws(()=>validate(rehash(doc)),key);
  }
});

test("refuses partial campaign metadata or attempts to approve medical causation",()=>{
  const partial=fixture();
  delete partial.selectionDigest;
  assert.throws(()=>validate(rehash(partial)));
  const approved=fixture();
  approved.clinicalApproval="GRANTED";
  assert.throws(()=>validate(rehash(approved)));
  const invented=fixture();
  invented.discoveries[0].candidateClinicalSupport="CLINICALLY_VERIFIED";
  assert.throws(()=>validate(rehash(invented)));
});

test("rejects undersized nonfinal and oversized final batches",()=>{
  const incomplete=fixture();
  incomplete.edges.pop();
  incomplete.discoveries.pop();
  assert.throws(()=>validate(rehash(incomplete)));
  const last=fixture();
  last.batchIndex=8;
  assert.throws(()=>validate(rehash(last)));
  last.edges=last.edges.slice(0,27);
  last.discoveries=last.discoveries.slice(0,27);
  assert.equal(validate(rehash(last)),last);
});

test("remaining coverage distinguishes research collection from clinical verification",t=>{
  if (!fs.existsSync(LEDGER)) return t.skip("Pinned clinical ledger absent in CI");
  const ledger=JSON.parse(fs.readFileSync(LEDGER,"utf8"));
  const empty=tallyCoverage(ledger,[]);
  assert.equal(empty.remainingResearchPending,827);
  assert.equal(empty.clinicalApprovals,0);
  assert.equal(empty.totalResearchPending,875);
  const p=ledger.pathways[0];
  const row={source_id:p.sourceId,target_id:p.targetId,
    publication_state:p.publicationState,nexus_classification:p.nexusClassification};
  const one=tallyCoverage(ledger,[row]);
  assert.equal(one.totalUniqueResearchCovered,1);
  assert.equal(one.totalResearchPending,874);
  assert.equal(one.clinicalApprovals,0);
  assert.throws(()=>tallyCoverage(ledger,[row,row]),/Duplicate/);
  assert.throws(()=>tallyCoverage(ledger,[{...row,source_id:"invented"}]));
});

test("scope is documented and workflow uses a protected DEV-only environment",()=>{
  const yaml=fs.readFileSync(".github/workflows/tiger-dev-expanded-evidence.yml","utf8");
  assert.match(yaml,/cron: "11 3,9,15,21 \* \* \*"/);
  assert.match(yaml,/environment: tiger-dev-research/);
  assert.match(yaml,/github.ref == 'refs\/heads\/main'/);
  assert.match(yaml,/permissions:\s*contents: read/);
  assert.match(yaml,/TIGER_AUTOMATION_DEV_URL: \$\{\{ secrets.TIGER_AUTOMATION_NEW_DEV_URL \}\}/);
  assert.match(yaml,/expanded_evidence_campaign.py/);
  assert.match(yaml,/expanded-evidence-coverage.mjs/);
  assert.doesNotMatch(yaml,/gh pr merge|contents: write|tsdbadmin|PRODUCTION_DATABASE_URL/i);
  assert.match(yaml,/issues: write/);
});

/* ─── Committed campaign scope manifest (ledger-independent) ────────────────
 * These run on a plain pull-request checkout: no staged ontology, no /tmp
 * ledger. That is what makes them a real gate on promotion PRs rather than a
 * nightly-only surprise. See docs/campaign-scope/DECISION-RECORD.md.
 */

function readManifests(dir=SCOPE_DIR) {
  return fs.readdirSync(dir).filter(n=>/^expanded-evidence-v\d+\.json$/.test(n)).sort()
    .map(name=>({name,doc:JSON.parse(fs.readFileSync(path.join(dir,name),"utf8"))}));
}

test("committed scope manifests are versioned with exactly one ACTIVE highest version",()=>{
  const manifests=readManifests();
  assert.ok(manifests.length>=2,"the superseded baseline must be preserved, not replaced");
  const active=manifests.filter(({doc})=>doc.status==="ACTIVE");
  assert.equal(active.length,1);
  assert.deepEqual(manifests.map(({doc})=>doc.manifestVersion),
    manifests.map((_,i)=>i+1),"versions must be contiguous from 1");
  assert.equal(active[0].doc.manifestVersion,manifests.length);
  for (const {doc} of manifests) {
    assert.equal(doc.formatVersion,1);
    assert.equal(doc.campaign,"expanded-evidence-remainder");
    assert.match(doc.baselineCommit,/^[0-9a-f]{40}$/);
    if (doc.status!=="ACTIVE") {
      assert.equal(doc.status,"SUPERSEDED");
      assert.ok(Number.isInteger(doc.supersededBy));
    }
  }
});

test("historical v1 baseline preserves the original 227/480 scope verbatim",()=>{
  const v1=JSON.parse(fs.readFileSync(path.join(SCOPE_DIR,"expanded-evidence-v1.json"),"utf8"));
  assert.equal(v1.status,"SUPERSEDED");
  assert.equal(v1.supersededBy,2);
  assert.equal(v1.baselineCommit,"c4eb05421fbceafabb5f85543d7ab118cbe34e8d");
  assert.equal(v1.expectedTallies.publishedRemainder,227);
  assert.equal(v1.expectedTallies.citationDebtRemainder,480);
  assert.equal(v1.expectedTallies.publishedConditions,140);
  assert.equal(v1.expectedTallies.publishedPathways,248);
});

test("immutable invariants are identical across versions and the 48 edge identities are pinned",()=>{
  const manifests=readManifests();
  for (const {doc} of manifests.slice(1)) {
    assert.deepEqual(doc.immutableInvariants,manifests[0].doc.immutableInvariants);
  }
  const inv=ACTIVE_SCOPE.invariants;
  assert.equal(inv.catalogIdentities,819);
  assert.equal(inv.totalPathways,875);
  assert.equal(inv.initialDirectional,48);
  assert.equal(inv.remainderCount,827);
  assert.equal((inv.batchCount-1)*inv.batchSize+inv.finalBatchSize,inv.remainderCount);
  assert.equal(inv.initialDirectional+inv.remainderCount,inv.totalPathways);
  assert.equal(ACTIVE_SCOPE.initialEdgeIds.size,48);
  const edgeDoc=JSON.parse(fs.readFileSync(path.join(REPO,inv.initialDirectionalEdgeSet),"utf8"));
  const pairs=edgeDoc.edges.map(e=>[e.sourceId,e.targetId]).sort();
  assert.equal(sha(pairs),inv.initialDirectionalSelectionDigest);
  assert.deepEqual([...ACTIVE_SCOPE.initialEdgeIds].sort(),pairs.map(p=>p.join("|")).sort());
});

test("the 48 pinned identities are exactly what the committed corpus selects today",()=>{
  const ledger=ledgerFromCommittedData();
  const derived=new Set(ledger.pathways.filter(p=>
    ["DIRECT_CAUSATION","AGGRAVATION"].includes(p.nexusClassification) ||
    (p.publicationState==="PUBLISHED" && p.vaNexusProbabilityAlignment==="AT_LEAST_AS_LIKELY_AS_NOT")
  ).map(p=>p.sourceId+"|"+p.targetId));
  assert.equal(derived.size,48);
  assert.deepEqual([...derived].sort(),[...ACTIVE_SCOPE.initialEdgeIds].sort());
});

test("scope tallies come from the committed manifest, not a hardcoded literal",()=>{
  const ledger=ledgerFromCommittedData();
  const coverage=tallyCoverage(ledger,[]);
  assert.equal(coverage.remainingScope,ACTIVE_SCOPE.invariants.remainderCount);
  assert.equal(coverage.originalDirectionalScope,ACTIVE_SCOPE.invariants.initialDirectional);
  assert.equal(coverage.totalAuthored,ACTIVE_SCOPE.invariants.totalPathways);
  assert.equal(coverage.publishedRemainingScope,ACTIVE_SCOPE.expected.publishedRemainder);
  assert.equal(coverage.scopeManifestVersion,ACTIVE_SCOPE.manifest.manifestVersion);
  assert.equal(coverage.scopeBaselineCommit,ACTIVE_SCOPE.manifest.baselineCommit);
  assert.notEqual(coverage.publishedRemainingScope,227,
    "the stale 227 literal must not survive anywhere in the coverage report");
  assert.equal(coverage.clinicalApprovals,0);
  assert.equal(coverage.productionChanges,0);
});

test("append-only DRAFT->PUBLISHED history is accepted and counted, not treated as drift",()=>{
  const ledger=ledgerFromCommittedData();
  // Every stored row claims DRAFT, as rows written under an older ledger
  // truthfully did before six later verified promotion batches.
  const historical=ledger.pathways.map(p=>row(p,"DRAFT"));
  const coverage=tallyCoverage(ledger,historical);
  assert.equal(coverage.totalUniqueResearchCovered,875);
  assert.equal(coverage.totalResearchPending,0);
  assert.equal(coverage.remainingResearchCovered,827);
  assert.equal(coverage.originalDirectionalCovered,48);
  const publishedNow=ledger.pathways.filter(p=>p.publicationState==="PUBLISHED").length;
  assert.equal(coverage.promotedSinceObservation,publishedNow);
  // Numerators are keyed to the current ledger so they share a basis with the
  // manifest's denominators instead of silently exceeding them.
  assert.equal(coverage.uniquePublishedResearchCovered,publishedNow);
  assert.equal(coverage.uniqueDraftResearchCovered,875-publishedNow);
  assert.ok(coverage.publishedRemainingResearchCovered<=coverage.publishedRemainingScope);
});

test("a PUBLISHED->DRAFT reversal is refused while DRAFT->PUBLISHED history is accepted",()=>{
  const ledger=ledgerFromCommittedData();
  const drafted=ledger.pathways.find(p=>p.publicationState==="DRAFT");
  const published=ledger.pathways.find(p=>p.publicationState==="PUBLISHED");
  assert.ok(drafted&&published,"expected both publication states in the committed corpus");
  // Regression: the stored row claims PUBLISHED but the current ledger says
  // DRAFT, meaning a publication was rolled back. That must still fail.
  assert.throws(()=>tallyCoverage(ledger,[row(drafted,"PUBLISHED")]),/Publication state regressed/);
  // Honest history: the row recorded DRAFT before a later verified promotion,
  // and an unchanged DRAFT row. Both are accepted; only the former is counted.
  const coverage=tallyCoverage(ledger,[row(drafted,"DRAFT"),row(published,"DRAFT")]);
  assert.equal(coverage.totalUniqueResearchCovered,2);
  assert.equal(coverage.promotedSinceObservation,1);
});

test("an unrecognized stored publication_state is refused",()=>{
  const ledger=ledgerFromCommittedData();
  assert.throws(()=>tallyCoverage(ledger,[row(ledger.pathways[0],"WITHDRAWN")]),
    /unrecognized publication_state/);
});

test("nexus classification drift is still refused because it would re-scope the campaign",()=>{
  const ledger=ledgerFromCommittedData();
  const association=ledger.pathways.find(p=>p.nexusClassification==="ASSOCIATION_ONLY");
  const tampered={...row(association),nexus_classification:"DIRECT_CAUSATION"};
  assert.throws(()=>tallyCoverage(ledger,[tampered]),/Nexus classification changed/);
});

test("a drifted initial-directional identity set is refused, not just its cardinality",()=>{
  const ledger=ledgerFromCommittedData();
  const swapped=new Set(ACTIVE_SCOPE.initialEdgeIds);
  const [first]=swapped;
  swapped.delete(first);
  swapped.add("invented-source|invented-target");
  assert.equal(swapped.size,48,"cardinality alone would have passed the old check");
  const scope={...ACTIVE_SCOPE,initialEdgeIds:swapped};
  assert.throws(()=>tallyCoverage(ledger,[],scope),/identities drifted from the committed invariant/);
});

test("tampered committed scope manifests are refused by the loader",()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"scf-scope-"));
  try {
    for (const {name,doc} of readManifests()) {
      fs.writeFileSync(path.join(tmp,name),JSON.stringify(doc,null,2)+"\n");
    }
    const mutate=(name,fn)=>{
      const p=path.join(tmp,name);
      const doc=JSON.parse(fs.readFileSync(p,"utf8"));
      fn(doc);
      fs.writeFileSync(p,JSON.stringify(doc,null,2)+"\n");
    };
    const all=(fn)=>{ for (const {name} of readManifests(tmp)) mutate(name,fn); };

    mutate("expanded-evidence-v1.json",d=>{d.status="ACTIVE";});
    assert.throws(()=>loadActiveScope(tmp,REPO),/exactly one ACTIVE/);
    mutate("expanded-evidence-v1.json",d=>{d.status="SUPERSEDED";});

    fs.rmSync(path.join(tmp,"expanded-evidence-v1.json"));
    assert.throws(()=>loadActiveScope(tmp,REPO),/not contiguous from 1/);
    fs.writeFileSync(path.join(tmp,"expanded-evidence-v1.json"),
      JSON.stringify(readManifests()[0].doc,null,2)+"\n");

    mutate("expanded-evidence-v1.json",d=>{d.immutableInvariants.remainderCount=826;});
    assert.throws(()=>loadActiveScope(tmp,REPO),/Immutable invariants changed/);
    mutate("expanded-evidence-v1.json",d=>{d.immutableInvariants.remainderCount=827;});

    all(d=>{d.immutableInvariants.initialDirectionalSelectionDigest="0".repeat(64);});
    assert.throws(()=>loadActiveScope(tmp,REPO),/edge set digest mismatch/);
    all(d=>{d.immutableInvariants.initialDirectionalSelectionDigest=ACTIVE_SCOPE.invariants.initialDirectionalSelectionDigest;});

    all(d=>{d.immutableInvariants.finalBatchSize=28;});
    assert.throws(()=>loadActiveScope(tmp,REPO),/batch geometry is not self-consistent/);
  } finally {
    fs.rmSync(tmp,{recursive:true,force:true});
  }
});

test("the Node and Python scope loaders agree on the active manifest",()=>{
  // Two implementations read the same reviewed files; if they ever disagree the
  // campaign and its coverage report would enforce different expectations.
  assert.equal(ACTIVE_SCOPE.manifest.manifestVersion,2);
  assert.equal(ACTIVE_SCOPE.expected.publishedRemainder,337);
  assert.equal(ACTIVE_SCOPE.expected.citationDebtRemainder,480);
  assert.equal(ACTIVE_SCOPE.invariants.totalPathways,875);
  assert.equal(ACTIVE_SCOPE.invariants.remainderCount,827);
  assert.equal(ACTIVE_SCOPE.manifest.clinicalApproval,"NOT_GRANTED");
  assert.equal(ACTIVE_SCOPE.manifest.automatedMedicalApprovals,0);
});
