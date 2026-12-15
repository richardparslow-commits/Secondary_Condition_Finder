import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { sha, validate } from "../scripts/automation/tiger-evidence-dev.mjs";
import { SCOPE, loadScopeManifest, tallyCoverage } from "../scripts/automation/expanded-evidence-coverage.mjs";

const LEDGER="/tmp/scf-clinical-review-batch1/clinical-review-ledger.json";
const MANIFEST="scripts/automation/manifests/expanded-evidence-campaign-v1.json";
const CITATION_DEBT=["SOURCE_REGISTRY_REVIEW","CLINICAL_REFERENCE_STATUS_REVIEW"];

/**
 * Rebuild the runtime ledger shape from committed `data/` alone.
 *
 * `tallyCoverage()` is otherwise only exercisable when the ephemeral
 * `/tmp/scf-clinical-review-batch1/clinical-review-ledger.json` happens to
 * exist, which is never true on a plain pull-request checkout. Deriving the same
 * shape from the authored corpus makes these tests ledger-independent, so the
 * scope gate actually runs in the main CI workflow instead of silently skipping.
 */
function ledgerFromCommittedData(mutate) {
  const registry=JSON.parse(fs.readFileSync("data/evidence/master-sources.json","utf8"));
  const active=new Set(registry.sources.filter(s=>s.status==="active"&&s.pmid).map(s=>String(s.pmid)));
  const PMID=/(?:PMID[:\s]*|pubmed\.ncbi\.nlm\.nih\.gov\/)(\d{4,9})/gi;
  const pathways=[];
  for (const name of fs.readdirSync("data/knowledge-base").filter(n=>n.endsWith(".json")).sort()) {
    const mapping=JSON.parse(fs.readFileSync(path.join("data/knowledge-base",name),"utf8").replace(/^\uFEFF/,""));
    const publicationState=mapping.draft===true?"DRAFT":"PUBLISHED";
    for (const item of mapping.suggestions??[]) {
      const refs=item.sourceReferences??[];
      const findings=[];
      const clinical=refs.filter(r=>r.verificationScope==="clinical-evidence");
      if (clinical.length===0) findings.push({rule:"NO_CLINICAL_EVIDENCE_REFERENCE"});
      else if (clinical.some(r=>r.verified!==true)) findings.push({rule:"CLINICAL_REFERENCE_STATUS_REVIEW"});
      const pmids=new Set();
      for (const r of refs) for (const m of String(`${r.citation??""} ${r.sourceUrl??""}`).matchAll(PMID)) pmids.add(m[1]);
      if ([...pmids].some(p=>!active.has(p))) findings.push({rule:"SOURCE_REGISTRY_REVIEW"});
      pathways.push({
        sourceId:mapping.id,targetId:item.conditionId,rank:item.rank,publicationState,
        nexusClassification:item.nexusClaim?.nexusClassification??"",
        vaNexusProbabilityAlignment:String(item.evidentiaryProfile?.vaNexusProbabilityAlignment??"NOT_ASSERTED"),
        findings,
      });
    }
  }
  if (mutate) mutate(pathways);
  return {conditionCount:819,pathwayCount:pathways.length,clinicalApproval:"NOT_GRANTED",pathways};
}
/** Row shape returned by the DEV coverage query. */
function row(p,publicationState=p.publicationState) {
  return {source_id:p.sourceId,target_id:p.targetId,publication_state:publicationState,
    nexus_classification:p.nexusClassification};
}
/** A remainder pathway that stays in the remainder when promoted. */
function pickPromotable(ledger) {
  const found=ledger.pathways.find(p=>
    p.publicationState==="DRAFT" && p.nexusClassification==="ASSOCIATION_ONLY" &&
    p.vaNexusProbabilityAlignment!=="AT_LEAST_AS_LIKELY_AS_NOT" &&
    SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId) &&
    p.findings.some(f=>CITATION_DEBT.includes(f.rule)));
  assert.ok(found,"no promotable remainder pathway carrying citation debt was found");
  return found;
}
function cloneScope(mutate) {
  const scope={doc:structuredClone(SCOPE.doc),
    initialIds:new Set(SCOPE.initialIds),remainderIds:new Set(SCOPE.remainderIds),
    allIds:new Set(SCOPE.allIds)};
  mutate(scope);
  return scope;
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

/* ─── Committed scope manifest: membership is the invariant ──────────────────
 * Ledger-independent: no staged ontology and no /tmp ledger, so these run on a
 * plain pull-request checkout and can gate a promotion PR at review time.
 */

test("the committed manifest pins scope identity and never gates live tallies",()=>{
  const doc=SCOPE.doc;
  assert.equal(doc.schemaVersion,1);
  assert.equal(doc.campaignVersion,"v1");
  assert.equal(doc.baselineCommit,"c4eb0542");
  assert.equal(doc.totalPathways,875);
  assert.equal(doc.initialDirectionalCount,48);
  assert.equal(doc.remainderCount,827);
  assert.equal(doc.batchSize,100);
  assert.equal(doc.batchCount,9);
  assert.equal(doc.clinicalApproval,"NOT_GRANTED");
  assert.equal(doc.initialDirectionalPathwayIds.length,48);
  assert.equal(doc.remainderPathwayIds.length,827);
  assert.equal(SCOPE.allIds.size,875);
  // Historical provenance is recorded but explicitly not a failing guard.
  assert.equal(doc.baselinePublishedRemainder,227);
  assert.equal(doc.baselineCitationDebtRemainder,480);
  assert.equal(doc.historicalProvenance.enforcedAsGuard,false);
  assert.ok(doc.enforcementPolicy.notEnforcedInformationalOnly.includes("baselinePublishedRemainder"));
  assert.ok(doc.enforcementPolicy.notEnforcedInformationalOnly.includes("baselineCitationDebtRemainder"));
  assert.ok(doc.enforcementPolicy.enforcedAsFailingGuards.some(g=>g.includes("remainderPathwayIds")));
});

test("the committed corpus satisfies membership parity for all 875 / 48 / 827 IDs",()=>{
  const ledger=ledgerFromCommittedData();
  assert.equal(ledger.pathways.length,875);
  const coverage=tallyCoverage(ledger,[]);
  assert.equal(coverage.scopeMembershipParity,"VERIFIED");
  assert.equal(coverage.totalAuthored,875);
  assert.equal(coverage.originalDirectionalScope,48);
  assert.equal(coverage.remainingScope,827);
  assert.equal(coverage.totalResearchPending,875);
  assert.equal(coverage.remainingResearchPending,827);
  assert.equal(coverage.campaignVersion,"v1");
  assert.equal(coverage.scopeManifestBaselineCommit,"c4eb0542");
  assert.equal(coverage.publishedRemainingAtBaseline,227);
  assert.equal(coverage.citationDebtRemainingAtBaseline,480);
  assert.equal(coverage.clinicalApprovals,0);
  // publishedRemainingCurrent is ledger-wide over all 827 remainder pathways and
  // independent of how many DEV rows exist, so it stays comparable to the
  // manifest baseline even at zero coverage. Asserted self-consistently rather
  // than against a literal, so the next promotion does not break this test.
  const expected=ledger.pathways.filter(p=>p.publicationState==="PUBLISHED"
    &&SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)).length;
  assert.equal(coverage.publishedRemainingCurrent,expected);
  assert.equal(coverage.draftRemainingCurrent,827-expected);
  assert.equal(coverage.publishedRemainingDeltaSinceBaseline,expected-227);
  assert.equal(coverage.observedPublishedResearchCovered,0);
  assert.equal(coverage.promotedSinceObservation,0);
});

test("promoting a remainder pathway passes, updates current counts, keeps observed DRAFT history",()=>{
  const before=tallyCoverage(ledgerFromCommittedData(),[]);
  const baselineLedger=ledgerFromCommittedData();
  const target=pickPromotable(baselineLedger);
  const key=target.sourceId+"|"+target.targetId;

  // Append-only DEV rows recorded before the promotion: everything still DRAFT.
  const historicalRows=baselineLedger.pathways.map(p=>row(p,"DRAFT"));

  const promoted=ledgerFromCommittedData(pathways=>{
    for (const p of pathways) {
      if (p.sourceId+"|"+p.targetId===key) {
        p.publicationState="PUBLISHED";
        p.findings=p.findings.filter(f=>!CITATION_DEBT.includes(f.rule));
      }
    }
  });

  // Promotion must not throw: scope identity is unchanged.
  const after=tallyCoverage(promoted,historicalRows);
  assert.equal(after.scopeMembershipParity,"VERIFIED");
  assert.equal(after.totalUniqueResearchCovered,875);

  // Current-basis counts move by exactly one.
  assert.equal(after.publishedRemainingCurrent,before.publishedRemainingCurrent+1);
  assert.equal(after.draftRemainingCurrent,before.draftRemainingCurrent-1);
  assert.equal(after.publishedRemainingDeltaSinceBaseline,
    before.publishedRemainingDeltaSinceBaseline+1);

  // Observed (DB) basis is untouched: the historical DRAFT rows are preserved as
  // recorded, never rewritten to match the current ledger.
  assert.equal(after.observedPublishedResearchCovered,0);
  assert.equal(after.observedDraftResearchCovered,875);
  assert.equal(after.observedPublishedRemainingCovered,0);
  assert.equal(after.currentPublishedRemainingCovered,after.publishedRemainingCurrent);
  assert.equal(after.promotedSinceObservation,
    promoted.pathways.filter(p=>p.publicationState==="PUBLISHED").length);
  assert.equal(after.revertedSinceObservation,0);
  assert.equal(after.publicationStateDeltaCount,after.promotedSinceObservation);
  const delta=after.publicationStateDeltas.find(d=>d.sourceId+"|"+d.targetId===key);
  assert.deepEqual(delta,{sourceId:target.sourceId,targetId:target.targetId,
    observedPublicationState:"DRAFT",currentPublicationState:"PUBLISHED"});

  // Baseline provenance never moves.
  assert.equal(after.publishedRemainingAtBaseline,227);
  assert.equal(after.citationDebtRemainingAtBaseline,480);
});

test("replacing a single pathway identity fails with a scope-membership error",()=>{
  const victim=ledgerFromCommittedData().pathways.find(p=>
    p.nexusClassification==="ASSOCIATION_ONLY"&&SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId));
  const ledger=ledgerFromCommittedData(pathways=>{
    for (const p of pathways) {
      if (p.sourceId===victim.sourceId&&p.targetId===victim.targetId) p.targetId="invented-target-identity";
    }
  });
  assert.throws(()=>tallyCoverage(ledger,[]),/Campaign scope membership drift/);
});

test("adding a single pathway fails with a scope-membership error",()=>{
  const ledger=ledgerFromCommittedData(pathways=>{
    pathways.push({sourceId:"invented-source",targetId:"invented-target",rank:1,
      publicationState:"DRAFT",nexusClassification:"ASSOCIATION_ONLY",
      vaNexusProbabilityAlignment:"NOT_ASSERTED",findings:[]});
  });
  assert.throws(()=>tallyCoverage(ledger,[]),/Campaign scope membership drift|totalPathways/);
});

test("removing a single pathway fails with a scope-membership error",()=>{
  const ledger=ledgerFromCommittedData(pathways=>{ pathways.pop(); });
  assert.throws(()=>tallyCoverage(ledger,[]),/Campaign scope membership drift|totalPathways/);
});

test("a stored DEV row outside the committed 875-pathway scope is refused",()=>{
  const ledger=ledgerFromCommittedData();
  const outside={source_id:"invented-source",target_id:"invented-target",
    publication_state:"DRAFT",nexus_classification:"ASSOCIATION_ONLY"};
  assert.throws(()=>tallyCoverage(ledger,[outside]),
    /outside the committed campaign scope manifest/);
});

test("an invalid stored publication_state is refused",()=>{
  const ledger=ledgerFromCommittedData();
  assert.throws(()=>tallyCoverage(ledger,[{...row(ledger.pathways[0]),publication_state:"WITHDRAWN"}]),
    /invalid publication_state/);
});

test("nexus classification drift is refused because it would re-scope the campaign",()=>{
  const ledger=ledgerFromCommittedData();
  const association=ledger.pathways.find(p=>p.nexusClassification==="ASSOCIATION_ONLY");
  assert.throws(()=>tallyCoverage(ledger,[{...row(association),nexus_classification:"DIRECT_CAUSATION"}]),
    /Nexus classification changed/);
});

test("a duplicate stored pathway is still refused",()=>{
  const ledger=ledgerFromCommittedData();
  const r=row(ledger.pathways[0]);
  assert.throws(()=>tallyCoverage(ledger,[r,r]),/Duplicate pathway returned/);
});

test("a tampered scope with a drifted identity set is refused even at equal cardinality",()=>{
  const ledger=ledgerFromCommittedData();
  const scope=cloneScope(s=>{
    const [first]=[...s.remainderIds];
    s.remainderIds.delete(first);
    s.remainderIds.add("invented-source|invented-target");
    s.allIds.delete(first);
    s.allIds.add("invented-source|invented-target");
  });
  assert.equal(scope.remainderIds.size,827,"cardinality alone would have passed the old check");
  // The 875-inventory guard is the superset check and fires first; both are
  // scope-membership failures and both name the offending identities.
  let message="";
  try { tallyCoverage(ledger,[],scope); } catch (error) { message=String(error.message); }
  assert.match(message,/Campaign scope membership drift/);
  assert.match(message,/1 added/);
  assert.match(message,/1 removed/);
  assert.match(message,/invented-source->invented-target/);
  // Isolating the remainder-level guard proves it names its own scope too.
  const remainderOnly=cloneScope(s=>{
    const [first]=[...s.remainderIds];
    s.remainderIds.delete(first);
    s.remainderIds.add("invented-source|invented-target");
  });
  assert.throws(()=>tallyCoverage(ledger,[],remainderOnly),
    /membership drift in remainderPathwayIds/);
});

test("a publication rollback is reported separately, not merged into promotions",()=>{
  const ledger=ledgerFromCommittedData();
  const published=ledger.pathways.find(p=>p.publicationState==="PUBLISHED");
  const drafted=ledger.pathways.find(p=>p.publicationState==="DRAFT");
  const coverage=tallyCoverage(ledger,[row(published,"PUBLISHED"),row(drafted,"PUBLISHED")]);
  assert.equal(coverage.promotedSinceObservation,0);
  assert.equal(coverage.revertedSinceObservation,1);
  assert.equal(coverage.publicationStateDeltaCount,1);
  assert.equal(coverage.publicationStateDeltas[0].observedPublicationState,"PUBLISHED");
  assert.equal(coverage.publicationStateDeltas[0].currentPublicationState,"DRAFT");
  assert.equal(coverage.clinicalApprovals,0);
});

test("the manifest loader refuses tampering the digests would otherwise hide",()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"scf-scope-"));
  const file=path.join(tmp,"m.json");
  try {
    const original=fs.readFileSync(MANIFEST,"utf8");
    const attempt=(mutate,pattern)=>{
      const doc=JSON.parse(original);
      mutate(doc);
      fs.writeFileSync(file,JSON.stringify(doc));
      assert.throws(()=>loadScopeManifest(file),pattern);
    };
    fs.writeFileSync(file,original);
    assert.equal(loadScopeManifest(file).doc.campaignVersion,"v1");
    attempt(d=>{d.remainderPathwayIds.pop();},/digest mismatch/);
    attempt(d=>{d.remainderPathwayIds.reverse();d.remainderPathwayIdsSha256=sha(d.remainderPathwayIds);},/must be sorted/);
    attempt(d=>{d.remainderCount=826;},/remainderCount disagrees/);
    attempt(d=>{d.finalBatchSize=28;},/batch geometry is not self-consistent/);
    attempt(d=>{d.totalPathways=874;},/does not equal totalPathways/);
    attempt(d=>{d.clinicalApproval="GRANTED";},/must not grant clinical approval/);
    attempt(d=>{delete d.campaignVersion;},/missing required field/);
    attempt(d=>{d.schemaVersion=2;},/Unsupported campaign scope manifest/);
    attempt(d=>{
      d.remainderPathwayIds.push(["zzzz-malformed-single-element"]);
      d.remainderPathwayIdsSha256=sha(d.remainderPathwayIds);
    },/Malformed remainderPathwayIds entry/);
    attempt(d=>{
      d.remainderPathwayIds.push([...d.remainderPathwayIds[0]]);
      d.remainderPathwayIds.sort((x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:(x[1]<y[1]?-1:x[1]>y[1]?1:0));
      d.remainderPathwayIdsSha256=sha(d.remainderPathwayIds);
      d.remainderCount=d.remainderPathwayIds.length;
      d.totalPathways=d.remainderCount+d.initialDirectionalCount;
    },/Duplicate identity/);
  } finally {
    fs.rmSync(tmp,{recursive:true,force:true});
  }
});

test("the Node and Python loaders agree on the committed digests",()=>{
  const doc=JSON.parse(fs.readFileSync(MANIFEST,"utf8"));
  assert.equal(sha(doc.initialDirectionalPathwayIds),doc.initialDirectionalPathwayIdsSha256);
  assert.equal(sha(doc.remainderPathwayIds),doc.remainderPathwayIdsSha256);
  // Pinned so a regeneration that silently changes canonicalisation is caught.
  assert.equal(doc.initialDirectionalPathwayIdsSha256,
    "eec59701223d449a5aeb5a34d3b462e371a504813aab8979b49f17bc71014e40");
  assert.equal(doc.remainderPathwayIdsSha256,
    "0bf6f4bb6459a590452851ab1a58c944038d3eac7090c5c69cfcb1620bdbb53b");
});
