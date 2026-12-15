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
 * The two ledger revisions the split-coverage tests compare. Both are 64-hex
 * digests, and the 8-character report keys mirror the real Tiger DEV situation:
 * historical `dcd66813` at 875/875 against active `5ec694f5` at 48/875.
 */
const ACTIVE_LEDGER="5ec694f5"+"0".repeat(56);
const HISTORICAL_LEDGER="dcd66813"+"0".repeat(56);

/**
 * Rebuild the runtime ledger shape from committed `data/` alone.
 *
 * `tallyCoverage()` is otherwise only exercisable when the ephemeral
 * `/tmp/scf-clinical-review-batch1/clinical-review-ledger.json` happens to
 * exist, which is never true on a plain pull-request checkout. Deriving the same
 * shape from the authored corpus makes these tests ledger-independent, so the
 * scope gate actually runs in the main CI workflow instead of silently skipping.
 */
function ledgerFromCommittedData(mutate,runId=ACTIVE_LEDGER) {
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
        // The attributes a DEV row stores, derived exactly the way
        // expanded_evidence_campaign.py derives them, so these tests exercise the
        // real carry-forward projection instead of a stub.
        reviewRules:[...new Set(findings.map(f=>f.rule))].sort(),
        citationPmids:[...pmids].sort(),
        pmidCount:pmids.size,
      });
    }
  }
  if (mutate) mutate(pathways);
  return {conditionCount:819,pathwayCount:pathways.length,clinicalApproval:"NOT_GRANTED",
    runId,pathways};
}
/**
 * Row shape returned by the DEV coverage query.
 *
 * `source_ledger_id` decides which integrity rule applies: a row stamped with the
 * active revision must match the ledger exactly, while a row from an older
 * revision may differ only by a monotonic DRAFT -> PUBLISHED promotion.
 */
function row(p,publicationState=p.publicationState,sourceLedgerId=ACTIVE_LEDGER) {
  return {source_ledger_id:sourceLedgerId,source_id:p.sourceId,target_id:p.targetId,
    publication_state:publicationState,nexus_classification:p.nexusClassification,
    review_rules:p.reviewRules??[],cited_pmids:p.citationPmids??[]};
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
  // The step summary must not present coverage as one cumulative pool: the
  // historical and the active ledger revision are reported separately.
  assert.match(yaml,/## Research coverage by source ledger \(historical and current kept separate\)/);
  assert.doesNotMatch(yaml,/Cumulative distinct-pathway/);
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

test("the report separates all five ledger-scoped measures instead of pooling them",()=>{
  const ledger=ledgerFromCommittedData();
  // Reproduce the real Tiger DEV split: the full 875 researched under a historical
  // revision, only the 48 initial-directional pathways re-researched under the
  // active one. Nothing has drifted, so every pathway carries forward.
  const initial=ledger.pathways.filter(p=>SCOPE.initialIds.has(p.sourceId+"|"+p.targetId));
  const activeRows=initial.map(p=>row(p,p.publicationState,ACTIVE_LEDGER));
  const historicalRows=ledger.pathways.map(p=>row(p,p.publicationState,HISTORICAL_LEDGER));
  const coverage=tallyCoverage(ledger,[...historicalRows,...activeRows]);

  assert.deepEqual(Object.keys(coverage.measureDefinitions).sort(),[
    "changedPathwaysRequiringRenewedResearch","currentLedgerCoverage",
    "eligibleCarriedForwardResearch","historicalLedgerCoverage",
    "qualifiedClinicalApprovalStatus"]);
  assert.equal(coverage.activeSourceLedgerId,ACTIVE_LEDGER);
  assert.equal(coverage.activeSourceLedgerIdPrefix,"5ec694f5");
  assert.equal(coverage.historicalSourceLedgerCount,1);

  // (1) historical coverage, keyed by its own ledger id.
  assert.deepEqual(Object.keys(coverage.historicalLedgerCoverage),["dcd66813"]);
  const historical=coverage.historicalLedgerCoverage.dcd66813;
  assert.equal(historical.sourceLedgerId,HISTORICAL_LEDGER);
  assert.equal(historical.ledgerRole,"HISTORICAL");
  assert.equal(historical.distinctPathwaysCovered,875);
  assert.equal(historical.coverageRatio,"875/875");
  assert.equal(historical.remainderCovered,827);
  assert.equal(historical.remainingResearchPending,0);

  // (2) current coverage, keyed by the active runId and never inflated by history.
  assert.deepEqual(Object.keys(coverage.currentLedgerCoverage),["5ec694f5"]);
  const current=coverage.currentLedgerCoverage["5ec694f5"];
  assert.equal(current.sourceLedgerId,ACTIVE_LEDGER);
  assert.equal(current.ledgerRole,"ACTIVE");
  assert.equal(current.distinctPathwaysCovered,48);
  assert.equal(current.coverageRatio,"48/875");
  assert.equal(current.initialDirectionalCovered,48);
  assert.equal(current.remainderCovered,0);
  assert.equal(current.remainingResearchPending,827);
  assert.notEqual(historical.distinctPathwaysCovered,current.distinctPathwaysCovered,
    "the two measures must never collapse into one number");
  // The legacy flat counters stay scoped to the active revision.
  assert.equal(coverage.totalUniqueResearchCovered,48);
  assert.equal(coverage.totalResearchPending,827);
  assert.equal(coverage.remainingResearchCovered,0);
  assert.equal(coverage.remainingResearchPending,827);
  assert.equal(coverage.originalDirectionalCovered,48);
  assert.equal(coverage.pathwaysWithAnyStoredResearch,875);

  // (3)+(4) every observed pathway is classified exactly once.
  assert.equal(coverage.eligibleCarriedForwardResearch.count,875);
  assert.equal(coverage.changedPathwaysRequiringRenewedResearch.count,0);
  assert.equal(coverage.eligibleCarriedForwardResearch.count+
    coverage.changedPathwaysRequiringRenewedResearch.count,
  coverage.pathwaysWithAnyStoredResearch);
  assert.deepEqual(coverage.changedPathwaysRequiringRenewedResearch.changedReasonCounts,
    {PUBLICATION_STATE:0,NEXUS_CLASSIFICATION:0,REVIEW_RULES:0,CITATION_PMID_COUNT:0});
  assert.equal(coverage.eligibleCarriedForwardResearch.truncated,true);
  assert.equal(coverage.eligibleCarriedForwardResearch.pathways.length,25);
  assert.equal(coverage.eligibleCarriedForwardResearchAll.length,875);
  assert.equal(coverage.promotedSinceObservation,0);

  // (5) approval status is its own measure, not a coverage side-effect.
  assert.equal(coverage.qualifiedClinicalApprovalStatus.status,"NOT_GRANTED");
  assert.equal(coverage.qualifiedClinicalApprovalStatus.automatedMedicalApprovals,0);
  assert.equal(coverage.qualifiedClinicalApprovalStatus.clinicalApprovals,0);
  assert.equal(coverage.qualifiedClinicalApprovalStatus.productionChanges,0);
  assert.equal(coverage.clinicalApprovals,0);
});

test("citation and claim drift moves a pathway out of carry-forward eligibility",()=>{
  const baseline=ledgerFromCommittedData();
  const target=baseline.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length>0&&p.reviewRules.length>0);
  assert.ok(target,"expected a remainder pathway with a cited PMID and a review rule");
  const key=target.sourceId+"|"+target.targetId;
  const historical=[row(target,target.publicationState,HISTORICAL_LEDGER)];

  // Citations changed: one more PMID is cited now than the DEV row recorded.
  const moreCitations=ledgerFromCommittedData(pathways=>{
    for (const p of pathways) {
      if (p.sourceId+"|"+p.targetId===key) { p.pmidCount+=1; p.citationPmids.push("99999999"); }
    }
  });
  const citations=tallyCoverage(moreCitations,historical);
  assert.equal(citations.changedPathwaysRequiringRenewedResearch.count,1);
  assert.deepEqual(citations.changedPathwaysRequiringRenewedResearchAll[0].changedReasons,
    ["CITATION_PMID_COUNT"]);
  assert.equal(citations.eligibleCarriedForwardResearch.count,0);

  // Claims changed: the review rules cleared with no citation movement.
  const fewerClaims=ledgerFromCommittedData(pathways=>{
    for (const p of pathways) {
      if (p.sourceId+"|"+p.targetId===key) { p.findings=[]; p.reviewRules=[]; }
    }
  });
  const claims=tallyCoverage(fewerClaims,historical);
  assert.deepEqual(claims.changedPathwaysRequiringRenewedResearchAll[0].changedReasons,
    ["REVIEW_RULES"]);
  assert.equal(claims.changedPathwaysRequiringRenewedResearch.changedReasonCounts.REVIEW_RULES,1);

  // Nothing changed: the research carries forward.
  const unchanged=tallyCoverage(ledgerFromCommittedData(),historical);
  assert.equal(unchanged.eligibleCarriedForwardResearch.count,1);
  assert.equal(unchanged.changedPathwaysRequiringRenewedResearch.count,0);
});

test("cross-ledger DRAFT -> PUBLISHED promotion passes, updates dynamic counts, keeps history separate",()=>{
  const before=tallyCoverage(ledgerFromCommittedData(),[]);
  const baselineLedger=ledgerFromCommittedData();
  const target=pickPromotable(baselineLedger);
  const key=target.sourceId+"|"+target.targetId;

  // Append-only DEV rows written under an OLDER ledger revision: all still DRAFT.
  const historicalRows=baselineLedger.pathways.map(p=>row(p,"DRAFT",HISTORICAL_LEDGER));

  const promoted=ledgerFromCommittedData(pathways=>{
    for (const p of pathways) {
      if (p.sourceId+"|"+p.targetId===key) {
        p.publicationState="PUBLISHED";
        p.findings=p.findings.filter(f=>!CITATION_DEBT.includes(f.rule));
        p.reviewRules=[...new Set(p.findings.map(f=>f.rule))].sort();
      }
    }
  });
  const publishedNow=promoted.pathways.filter(p=>p.publicationState==="PUBLISHED").length;

  // A monotonic promotion across DISTINCT ledger revisions must not throw: scope
  // identity is unchanged and the historical rows are never rewritten.
  const after=tallyCoverage(promoted,historicalRows);
  assert.equal(after.scopeMembershipParity,"VERIFIED");

  // Historical coverage is not current progress.
  assert.equal(after.totalUniqueResearchCovered,0);
  assert.equal(after.totalResearchPending,875);
  assert.equal(after.remainingResearchPending,827);
  assert.equal(after.pathwaysWithAnyStoredResearch,875);
  assert.equal(after.observedPublishedResearchCovered,0);
  assert.equal(after.observedDraftResearchCovered,0);

  // Ledger-wide current-basis counts move by exactly one.
  assert.equal(after.publishedRemainingCurrent,before.publishedRemainingCurrent+1);
  assert.equal(after.draftRemainingCurrent,before.draftRemainingCurrent-1);
  assert.equal(after.publishedRemainingDeltaSinceBaseline,
    before.publishedRemainingDeltaSinceBaseline+1);

  // Every promoted pathway is counted once, and nothing is a revert.
  assert.equal(after.promotedSinceObservation,publishedNow);
  assert.equal(after.revertedSinceObservation,0);
  assert.equal(after.publicationStateDeltaCount,publishedNow);
  const delta=after.publicationStateDeltas.find(d=>d.sourceId+"|"+d.targetId===key);
  assert.deepEqual(delta,{sourceLedgerId:HISTORICAL_LEDGER,sourceLedgerIdPrefix:"dcd66813",
    sourceId:target.sourceId,targetId:target.targetId,
    observedPublicationState:"DRAFT",currentPublicationState:"PUBLISHED"});

  // Carry-forward: only the pathways whose authored attributes moved need renewal.
  // The promoted one changed on both publication state and review rules; every
  // other already-published pathway changed on publication state alone.
  assert.equal(after.changedPathwaysRequiringRenewedResearch.count,publishedNow);
  assert.equal(after.eligibleCarriedForwardResearch.count,875-publishedNow);
  assert.equal(after.changedPathwaysRequiringRenewedResearch
    .changedReasonCounts.PUBLICATION_STATE,publishedNow);
  assert.equal(after.changedPathwaysRequiringRenewedResearch.changedReasonCounts.REVIEW_RULES,1);
  assert.equal(after.changedPathwaysRequiringRenewedResearch
    .changedReasonCounts.CITATION_PMID_COUNT,0);
  const changed=after.changedPathwaysRequiringRenewedResearchAll
    .find(c=>c.sourceId+"|"+c.targetId===key);
  assert.deepEqual(changed.changedReasons,["PUBLICATION_STATE","REVIEW_RULES"]);
  assert.deepEqual(changed.driftedLedgers,["dcd66813"]);
  assert.ok(after.changedPathwaysRequiringRenewedResearch.pathways.length<=25);
  assert.equal(after.changedPathwaysRequiringRenewedResearch.truncated,publishedNow>25);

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

test("swapping one pathway for another fails even at unchanged cardinality",()=>{
  const victim=ledgerFromCommittedData().pathways.find(p=>
    p.nexusClassification==="ASSOCIATION_ONLY"&&SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId));
  const ledger=ledgerFromCommittedData(pathways=>{
    for (const p of pathways) {
      if (p.sourceId===victim.sourceId&&p.targetId===victim.targetId) {
        p.sourceId="invented-source";
        p.targetId="invented-target";
      }
    }
  });
  assert.equal(ledger.pathways.length,875,"cardinality is unchanged, so only identity catches this");
  let message="";
  try { tallyCoverage(ledger,[]); } catch (error) { message=String(error.message); }
  assert.match(message,/Campaign scope membership drift/);
  assert.match(message,/1 added/);
  assert.match(message,/1 removed/);
  assert.match(message,/invented-source->invented-target/);
});

test("a DEV row for a pathway the current ledger no longer carries is refused",()=>{
  const ledger=ledgerFromCommittedData();
  // Same 875 identities, but one DEV row points at a pathway that was renamed out
  // of the ledger: membership drift must surface rather than be counted as coverage.
  const stale={...row(ledger.pathways[0]),target_id:"retired-target-identity"};
  assert.throws(()=>tallyCoverage(ledger,[stale]),
    /outside the committed campaign scope manifest/);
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

test("a same-ledger publication_state mismatch hard-fails",()=>{
  const ledger=ledgerFromCommittedData();
  const drafted=ledger.pathways.find(p=>p.publicationState==="DRAFT");
  const published=ledger.pathways.find(p=>p.publicationState==="PUBLISHED");

  // A row stamped with the ACTIVE revision is a same-snapshot fact in both
  // directions, so neither an inflated nor a withdrawn state is tolerated.
  assert.throws(()=>tallyCoverage(ledger,[row(drafted,"PUBLISHED",ACTIVE_LEDGER)]),
    /Same-ledger publication_state divergence/);
  assert.throws(()=>tallyCoverage(ledger,[row(published,"DRAFT",ACTIVE_LEDGER)]),
    /Same-ledger publication_state divergence/);

  // A row naming no revision is attributed to the active one, so it fails too.
  const unstamped={source_id:drafted.sourceId,target_id:drafted.targetId,
    publication_state:"PUBLISHED",nexus_classification:drafted.nexusClassification,
    review_rules:drafted.reviewRules,cited_pmids:drafted.citationPmids};
  assert.throws(()=>tallyCoverage(ledger,[unstamped]),/Same-ledger publication_state divergence/);

  // The same divergence IS tolerated when the row belongs to an older ledger
  // revision and moves monotonically: observed DRAFT there, PUBLISHED now.
  assert.doesNotThrow(()=>tallyCoverage(ledger,[row(published,"DRAFT",HISTORICAL_LEDGER)]));
  let message="";
  try { tallyCoverage(ledger,[row(drafted,"PUBLISHED",ACTIVE_LEDGER)]); }
  catch (error) { message=String(error.message); }
  assert.ok(message.includes(drafted.sourceId)&&message.includes(drafted.targetId),
    "the failure must name the offending pathway");
});

test("a cross-ledger PUBLISHED -> DRAFT revert fails instead of being recounted",()=>{
  const ledger=ledgerFromCommittedData();
  const drafted=ledger.pathways.find(p=>p.publicationState==="DRAFT");
  // An older revision published this pathway and the current ledger has it back in
  // draft. That withdraws published research, so it needs a human, not a recount.
  assert.throws(()=>tallyCoverage(ledger,[row(drafted,"PUBLISHED",HISTORICAL_LEDGER)]),
    /Publication regression/);
  // An unchanged historical observation is neither a promotion nor a revert, and
  // its research is still eligible to carry forward.
  const coverage=tallyCoverage(ledger,[row(drafted,"DRAFT",HISTORICAL_LEDGER)]);
  assert.equal(coverage.promotedSinceObservation,0);
  assert.equal(coverage.revertedSinceObservation,0);
  assert.equal(coverage.publicationStateDeltaCount,0);
  assert.equal(coverage.eligibleCarriedForwardResearch.count,1);
  assert.equal(coverage.changedPathwaysRequiringRenewedResearch.count,0);
  assert.equal(coverage.clinicalApprovals,0);
});

test("a malformed source_ledger_id, or a ledger with no runId, is refused",()=>{
  const ledger=ledgerFromCommittedData();
  assert.throws(()=>tallyCoverage(ledger,
    [{...row(ledger.pathways[0]),source_ledger_id:"not-a-ledger-digest"}]),
  /malformed source_ledger_id/);
  const anonymous=ledgerFromCommittedData();
  delete anonymous.runId;
  assert.throws(()=>tallyCoverage(anonymous,[]),/64-hex runId/);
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
