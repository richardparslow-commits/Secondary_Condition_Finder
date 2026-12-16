import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { sha, validate } from "../scripts/automation/tiger-evidence-dev.mjs";
import { SCOPE, loadScopeManifest, loadAuthoredEvidence, tallyCoverage,
  createHistoricalBasisResolver, reconcileHistoricalBases, EQUIVALENCE_REASON_CODES,
  HISTORICAL_CLAIMS, gitHistoryDepth, loadCommitRevision } from "../scripts/automation/expanded-evidence-coverage.mjs";

const LEDGER="/tmp/scf-clinical-review-batch1/clinical-review-ledger.json";
const MANIFEST="scripts/automation/manifests/expanded-evidence-campaign-v1.json";
const CITATION_DEBT=["SOURCE_REGISTRY_REVIEW","CLINICAL_REFERENCE_STATUS_REVIEW"];
/**
 * The two ledger revisions the split-coverage tests compare. Both are 64-hex
 * digests, and the 8-character report keys mirror the real Tiger DEV situation:
 * historical `dcd66813` at 875/875 against active `5ec694f5` at 48/875.
 */
const ACTIVE_LEDGER="5ec694f5"+"0".repeat(56);
const HISTORICAL_LEDGER="dcd6681315b0b36c4a0a8270405f5446f0bd75d01465fefae1114f2206bcd7aa";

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
      const citationPmids=[...pmids].sort();
      const citationCount=refs.length;
      const declaredVerified=refs.filter(r=>r.verified===true).length;
      const clinicalDeclaredVerified=clinical.filter(r=>r.verified===true).length;
      const p=({
        sourceId:mapping.id,targetId:item.conditionId,rank:item.rank,publicationState,
        nexusClassification:item.nexusClaim?.nexusClassification??"",
        vaNexusProbabilityAlignment:String(item.evidentiaryProfile?.vaNexusProbabilityAlignment??"NOT_ASSERTED"),
        citationCount,declaredVerified,clinicalRefCount:clinical.length,clinicalDeclaredVerified,
        pmidCount:pmids.size,
        findings,
        reviewState:"HUMAN_CLINICAL_REVIEW_REQUIRED",
        clinicalApproval:"NOT_GRANTED",
        citationPmids,
      });
      // Compute contentSha256 matching the production ledger projection (all fields except contentSha256 itself)
      p.contentSha256=sha(p);
      pathways.push(p);
    }
  }
  if (mutate) mutate(pathways);
  // Compute corpus-level digests
  const createFileSha=(file)=>createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  const kbFiles=fs.readdirSync("data/knowledge-base").filter(n=>n.endsWith(".json")).sort();
  const kbDigest=sha(kbFiles.map(n=>["data/knowledge-base/"+n,
    createFileSha(path.join("data/knowledge-base",n))]));
  const condFiles=fs.readdirSync("data/conditions").filter(n=>n.endsWith(".json")).sort();
  const catalogDigest=sha(condFiles.map(n=>["data/conditions/"+n,
    createFileSha(path.join("data/conditions",n))]));
  const sourcesDigest=createFileSha("data/evidence/master-sources.json");
  return {conditionCount:819,pathwayCount:pathways.length,clinicalApproval:"NOT_GRANTED",
    runId,pathways,
    knowledgeBaseDigest:kbDigest,catalogDigest,sourcesDigest,sourceRegistryDigest:sourcesDigest,
    sourceReferenceCount:1704};
}
/**
 * Row shape returned by the DEV coverage query.
 *
 * `source_ledger_id` decides which integrity rule applies: a row stamped with the
 * active revision must match the ledger exactly, while a row from an older
 * revision may differ only by a monotonic DRAFT -> PUBLISHED promotion.
 * `inserted_at` (ISO-8601) orders observations for recency: newest wins.
 *
 * Production-shaped: `review_rules` derived from `findings` (matching
 * `expanded_evidence_campaign.py`), optional `content_hash`/`content_sha256`,
 * and discovery fields omitted (they are campaign-collected, not authored).
 */
function row(p,publicationState=p.publicationState,sourceLedgerId=ACTIVE_LEDGER,insertedAt=null,overrides={}) {
  const reviewRules=[...new Set((p.findings??[]).map(f=>f.rule))].sort();
  const citedPmids=overrides.citedPmids??p.citationPmids??[];
  return {source_ledger_id:sourceLedgerId,source_id:p.sourceId,target_id:p.targetId,
    publication_state:publicationState,nexus_classification:p.nexusClassification,
    review_rules:reviewRules,cited_pmids:citedPmids,
    discovery_pmids:[],discovery_status:"NO_TEXT_MATCH",review_state:"HUMAN_REVIEW_REQUIRED",
    content_hash:sha({source_id:p.sourceId,target_id:p.targetId,
      publication_state:publicationState,nexus_classification:p.nexusClassification,
      cited_pmids:citedPmids,review_rules:reviewRules,
      discovery_pmids:[],discovery_status:"NO_TEXT_MATCH",review_state:"HUMAN_REVIEW_REQUIRED"}),

    ...(insertedAt?{inserted_at:insertedAt}:{})};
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
  // Use the production-shaped row helper so review_rules/cited_pmids match the ledger.
  // Pass the real ledger's runId so the row is recognized as same-ledger.
  // Supply KB-derived citation PMIDs for this specific pathway (abdominal-hernia|depressive-disorder).
  // PMID 30407234 is the known citation for this pathway in the committed KB.
  const r=row(p,p.publicationState,ledger.runId,null,{citedPmids:["30407234"]});
  const one=tallyCoverage(ledger,[r]);
  assert.equal(one.totalUniqueResearchCovered,1);
  assert.equal(one.totalResearchPending,874);
  assert.equal(one.clinicalApprovals,0);
  assert.throws(()=>tallyCoverage(ledger,[r,r]),/Duplicate/);
  assert.throws(()=>tallyCoverage(ledger,[{...r,source_id:"invented"}]));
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
    "currentLedgerCoverage",
    "historicalLedgerCoverage",
    "qualifiedClinicalApprovalStatus",
    "researchEquivalenceStatus",
  ]);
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

  // (3) research-equivalence five-way classification.
  assert.equal(coverage.researchEquivalenceStatus.counts.CURRENT_LEDGER_RESEARCHED,48);
  assert.equal(coverage.researchEquivalenceStatus.counts.CARRY_FORWARD_ELIGIBLE,827);
  assert.equal(coverage.researchEquivalenceStatus.counts.PUBLICATION_STATUS_ONLY_CHANGE,0);
  assert.equal(coverage.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,0);
  assert.equal(coverage.researchEquivalenceStatus.counts.RESEARCH_MISSING,0);
  assert.equal(coverage.researchEquivalenceStatus.pathways.length,25);
  assert.equal(coverage.researchEquivalenceStatus.truncated,true);
  assert.equal(coverage.researchEquivalenceDetailAll.length,875);
  assert.deepEqual(coverage.changedReasonCounts,
    {REVIEW_RULES:0,CITATION_IDENTIFIERS:0,MEDICAL_CLAIM:0,MEDICAL_MECHANISM:0,
     EVIDENCE_CONTENT_DIGEST:0,HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT:0,
     HISTORICAL_EQUIVALENCE_UNVERIFIABLE:0});
  // The contract carries every EQUIVALENCE_REASON_CODES code, reported even at zero, so a renamed
  // or dropped code fails here instead of vanishing from the artifact. The medical-attribution
  // codes and the manifest-vs-reconstruction conflict code are each driven to a nonzero count in
  // their own regression tests (Task 3.1, Task 3.2, Task 4.5) rather than assumed from this one.
  assert.deepEqual(Object.keys(coverage.changedReasonCounts).sort(),[...EQUIVALENCE_REASON_CODES].sort());
  assert.equal(coverage.promotedSinceObservation,0);

  // (4) approval status is its own measure, not a coverage side-effect.
  assert.equal(coverage.qualifiedClinicalApprovalStatus.status,"NOT_GRANTED");
  assert.equal(coverage.qualifiedClinicalApprovalStatus.automatedMedicalApprovals,0);
  assert.equal(coverage.qualifiedClinicalApprovalStatus.clinicalApprovals,0);
  assert.equal(coverage.qualifiedClinicalApprovalStatus.productionChanges,0);
  assert.equal(coverage.clinicalApprovals,0);

  // (5) clinical review status is orthogonal and always required.
  assert.equal(coverage.clinicalReviewStatus.status,"CLINICAL_REVIEW_REQUIRED");
  assert.ok(coverage.clinicalReviewStatus.basis.includes("never implies clinical approval"));
});

test("citation and claim drift moves a pathway out of carry-forward eligibility",()=>{
  const baseline=ledgerFromCommittedData();
  const target=baseline.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length>0&&p.findings.length>0);
  assert.ok(target,"expected a remainder pathway with a cited PMID and a review rule");
  const key=target.sourceId+"|"+target.targetId;
  const historical=[row(target,target.publicationState,HISTORICAL_LEDGER)];

  // Vary the stored observation without corrupting the current ledger.
  const citations=tallyCoverage(baseline,[row(target,target.publicationState,HISTORICAL_LEDGER,
    null,{citedPmids:[...target.citationPmids,"99999999"]})]);
  assert.equal(citations.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,1);
  const refresh=citations.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(refresh);
  // Stored has original IDs, ledger has different IDs -> CITATION_IDENTIFIERS (both have identifiers)
  assert.deepEqual(refresh.reasons.sort(),["CITATION_IDENTIFIERS"]);
  assert.equal(citations.researchEquivalenceStatus.counts.CARRY_FORWARD_ELIGIBLE,0);

  // Claims changed: the review rules cleared with no citation movement.
  const fewerClaims=ledgerFromCommittedData(pathways=>{
    for (const p of pathways) {
      if (p.sourceId+"|"+p.targetId===key) { p.findings=[]; p.reviewRules=[]; }
    }
  });
  const claims=tallyCoverage(fewerClaims,historical);
  assert.equal(claims.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,1);
  const refresh2=claims.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(refresh2);
  assert.deepEqual(refresh2.reasons.sort(),["REVIEW_RULES"]);
  assert.equal(claims.changedReasonCounts.REVIEW_RULES,1);

  // Nothing changed: the research carries forward.
  const unchanged=tallyCoverage(ledgerFromCommittedData(),historical);
  assert.equal(unchanged.researchEquivalenceStatus.counts.CARRY_FORWARD_ELIGIBLE,1);
  assert.equal(unchanged.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,0);
});

test("cross-ledger DRAFT -> PUBLISHED promotion passes, updates dynamic counts, keeps history separate",()=>{
  const before=tallyCoverage(ledgerFromCommittedData(),[]);
  const baselineLedger=ledgerFromCommittedData();
  const target=pickPromotable(baselineLedger);
  const key=target.sourceId+"|"+target.targetId;

  // Realistic historical rows: already-PUBLISHED pathways were PUBLISHED in history too,
  // only the target pathway was DRAFT historically (and gets promoted now).
  const historicalRows=baselineLedger.pathways.map(p=>row(p,
    p.sourceId+"|"+p.targetId===key ? "DRAFT" : p.publicationState,
    HISTORICAL_LEDGER));

  const promoted=ledgerFromCommittedData(pathways=>{
    for (const p of pathways) {
      if (p.sourceId+"|"+p.targetId===key) {
        p.publicationState="PUBLISHED";
        p.findings=p.findings.filter(f=>!CITATION_DEBT.includes(f.rule));
        p.reviewRules=[...new Set(p.findings.map(f=>f.rule))].sort();
      }
    }
  });
  // Only the target pathway is newly promoted
  const newlyPromoted=1;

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
  assert.equal(after.promotedSinceObservation,newlyPromoted);
  assert.equal(after.revertedSinceObservation,0);
  assert.equal(after.publicationStateDeltaCount,newlyPromoted);
  const delta=after.publicationStateDeltas.find(d=>d.sourceId+"|"+d.targetId===key);
  assert.deepEqual(delta,{sourceLedgerId:HISTORICAL_LEDGER,sourceLedgerIdPrefix:"dcd66813",
    sourceId:target.sourceId,targetId:target.targetId,
    observedPublicationState:"DRAFT",currentPublicationState:"PUBLISHED"});

  // Carry-forward: only the target pathway whose review rules changed needs renewal.
  // Already-PUBLISHED pathways had matching historical observations, so they carry forward.
  assert.equal(after.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,newlyPromoted);
  assert.equal(after.researchEquivalenceStatus.counts.PUBLICATION_STATUS_ONLY_CHANGE,0);
  assert.equal(after.researchEquivalenceStatus.counts.CARRY_FORWARD_ELIGIBLE,875-newlyPromoted);
  assert.equal(after.changedReasonCounts.REVIEW_RULES,1);
  assert.equal(after.changedReasonCounts.CITATION_IDENTIFIERS,0);
  const changed=after.researchEquivalenceDetailAll
    .find(c=>c.sourceId+"|"+c.targetId===key);
  assert.ok(changed);
  assert.deepEqual(changed.reasons.sort(),["REVIEW_RULES"]);
  assert.deepEqual(changed.driftedLedgers,["dcd66813"]);
  assert.ok(after.researchEquivalenceStatus.pathways.length<=25);
  // The full classification list has 875 entries, so it's always truncated
  assert.equal(after.researchEquivalenceStatus.truncated,true);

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
  assert.equal(coverage.researchEquivalenceStatus.counts.CARRY_FORWARD_ELIGIBLE,1);
  assert.equal(coverage.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,0);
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

/* ─── New five-way research-equivalence classification tests ─────────────────── */

test("(a) same citation count with DIFFERENT citation IDs -> RESEARCH_REFRESH_REQUIRED",()=>{
  const ledger=ledgerFromCommittedData();
  const target=ledger.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length>0);
  assert.ok(target,"need a remainder pathway with at least one cited PMID");
  const key=target.sourceId+"|"+target.targetId;
  const changed=[...target.citationPmids];
  changed[0]="99999999";
  const cov=tallyCoverage(ledger,[row(target,target.publicationState,HISTORICAL_LEDGER,
    null,{citedPmids:changed})]);
  const unavailable=tallyCoverage(ledger,[row(target,target.publicationState,"a".repeat(64))]);
  assert.deepEqual(unavailable.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key).reasons,
    ["HISTORICAL_EQUIVALENCE_UNVERIFIABLE"]);
  assert.equal(cov.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,1);
  const r=cov.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(r);
  assert.deepEqual(r.reasons.sort(),["CITATION_IDENTIFIERS"]);
  assert.equal(r.status,"RESEARCH_REFRESH_REQUIRED");
  // clinicalReviewStatus remains CLINICAL_REVIEW_REQUIRED
  assert.equal(cov.clinicalReviewStatus.status,"CLINICAL_REVIEW_REQUIRED");
});

test("(b) older discrepant observation superseded by newer valid review -> resolved (not stuck in RESEARCH_REFRESH_REQUIRED)",()=>{
  const ledger=ledgerFromCommittedData();
  const target=ledger.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length>0);
  assert.ok(target);
  const key=target.sourceId+"|"+target.targetId;

  // Historical observation from OLDER ledger with WRONG citations
  const olderLedger="aabbccdd"+"0".repeat(56);
  const older=[row(target,target.publicationState,olderLedger,"2026-01-01T00:00:00Z",{citedPmids:["99999999"]})];

  // Current ledger has correct citations; DEV has a NEWER row from active ledger that matches
  const matchingActive=row(target,target.publicationState,ACTIVE_LEDGER,"2026-12-01T00:00:00Z");

  const cov=tallyCoverage(ledger,[...older,matchingActive]);
  // The NEWER active-ledger review wins (recency), so equivalence is proven
  assert.equal(cov.researchEquivalenceStatus.counts.CURRENT_LEDGER_RESEARCHED,1);
  assert.equal(cov.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,0);
  const r=cov.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(r);
  assert.equal(r.status,"CURRENT_LEDGER_RESEARCHED");
  assert.equal(r.newestLedgerId,ACTIVE_LEDGER);
});

test("(c) publication status DRAFT -> PUBLISHED with identical evidence identifiers/digest -> PUBLICATION_STATUS_ONLY_CHANGE",()=>{
  const ledger=ledgerFromCommittedData();
  // Find a published pathway that has a DRAFT observation in history
  const target=ledger.pathways.find(p=>p.publicationState==="PUBLISHED"
    &&SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId));
  assert.ok(target);
  const key=target.sourceId+"|"+target.targetId;

  // Historical row observed DRAFT, current ledger is PUBLISHED, but authored fields match
  const historical=[row(target,"DRAFT",HISTORICAL_LEDGER)];
  const cov=tallyCoverage(ledger,historical);
  assert.equal(cov.researchEquivalenceStatus.counts.PUBLICATION_STATUS_ONLY_CHANGE,1);
  assert.equal(cov.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,0);
  const r=cov.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(r);
  assert.equal(r.status,"PUBLICATION_STATUS_ONLY_CHANGE");
});

test("(f) clinicalReviewStatus remains CLINICAL_REVIEW_REQUIRED across all research states",()=>{
  const ledger=ledgerFromCommittedData();
  const historical=ledger.pathways.slice(0,10).map(p=>row(p,p.publicationState,HISTORICAL_LEDGER));
  const cov=tallyCoverage(ledger,historical);
  assert.equal(cov.clinicalReviewStatus.status,"CLINICAL_REVIEW_REQUIRED");
  const validStatuses=["CURRENT_LEDGER_RESEARCHED","CARRY_FORWARD_ELIGIBLE",
    "PUBLICATION_STATUS_ONLY_CHANGE","RESEARCH_REFRESH_REQUIRED","RESEARCH_MISSING"];
  for(const p of cov.researchEquivalenceDetailAll) {
    assert.ok(validStatuses.includes(p.status),`unexpected status: ${p.status}`);
  }
  // Every pathway classification should have clinicalReviewStatus orthogonal
  const states=new Set(cov.researchEquivalenceDetailAll.map(p=>p.status));
  for(const s of states) {
    assert.ok(validStatuses.includes(s));
  }
});

test("unchanged identifiers cannot conceal a changed medical fingerprint",()=>{
  const ledger=ledgerFromCommittedData();
  const p=ledger.pathways[0];
  const evidence=loadAuthoredEvidence();
  evidence.authored.get(p.sourceId+"|"+p.targetId).claimDigest=sha("changed mechanism");
  const result=tallyCoverage(ledger,[row(p,p.publicationState,HISTORICAL_LEDGER)],SCOPE,evidence);
  assert.equal(result.changedReasonCounts.EVIDENCE_CONTENT_DIGEST,1);
  assert.equal(result.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,1);
});

/* ─── Task 3: explicit regression tests for historical-equivalence edge cases ─── */

/** Helper: build a FAITHFUL injected historical basis for a given ledgerId. */
function injectedHistoricalBasis(ledgerId,faithfulAuthored) {
  const map=new Map();
  const authoredCopy=new Map([...faithfulAuthored.entries()].map(([id,entry])=>[id,{...entry}]));
  // proofMethod must be a valid HISTORICAL_PROOF_METHODS value; GIT_RECONSTRUCTED is the
  // appropriate one for an injected reconstruction that is not the pinned manifest.
  map.set(ledgerId,{status:"PROVEN",proofMethod:"GIT_RECONSTRUCTED",reason:null,
    sourceCommits:["c4eb0542"],authored:authoredCopy,gitHistory:"FULL"});
  return map;
}

/** Helper: a fresh copy of the authored evidence from KB for current-side mutation. */
function authoredCopyForCurrent() {
  const evidence=loadAuthoredEvidence();
  const copy=new Map();
  for(const [id,entry] of evidence.authored.entries()) {
    copy.set(id,{...entry,
      claimTextDigest:entry.claimTextDigest,mechanismDigest:entry.mechanismDigest});
  }
  return {authored:copy,kbDigest:evidence.kbDigest,files:evidence.files};
}

test("Task 3.1: identical PMID sets with changed medical claim -> RESEARCH_REFRESH_REQUIRED",()=>{
  const ledger=ledgerFromCommittedData();
  const target=ledger.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length>0);
  assert.ok(target);
  const key=target.sourceId+"|"+target.targetId;
  // Faithful historical basis (agrees with pinned manifest). Drift is on the CURRENT side.
  const faithfulAuthored=loadAuthoredEvidence().authored;
  const currentEvidence=authoredCopyForCurrent();
  currentEvidence.authored.get(key).claimTextDigest=sha("changed claim text");
  currentEvidence.authored.get(key).claimDigest=sha({...JSON.parse(JSON.stringify(
    currentEvidence.authored.get(key))),claimTextDigest:currentEvidence.authored.get(key).claimTextDigest});
  const historicalBasis=injectedHistoricalBasis(HISTORICAL_LEDGER,faithfulAuthored);
  const cov=tallyCoverage(ledger,[row(target,target.publicationState,HISTORICAL_LEDGER)],
    SCOPE,currentEvidence,historicalBasis);
  assert.equal(cov.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,1);
  const r=cov.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(r);
  assert.ok(r.reasons.includes("MEDICAL_CLAIM"),`expected MEDICAL_CLAIM in ${r.reasons}`);
  assert.equal(cov.changedReasonCounts.MEDICAL_CLAIM,1);
  assert.equal(r.status,"RESEARCH_REFRESH_REQUIRED");
  assert.equal(r.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
  assert.equal(r.clinicalApproval,"NOT_GRANTED");
  assert.equal(r.automatedMedicalApprovals,0);
});

test("Task 3.2: identical PMID sets with changed mechanism -> RESEARCH_REFRESH_REQUIRED",()=>{
  const ledger=ledgerFromCommittedData();
  const target=ledger.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length>0);
  assert.ok(target);
  const key=target.sourceId+"|"+target.targetId;
  const faithfulAuthored=loadAuthoredEvidence().authored;
  const currentEvidence=authoredCopyForCurrent();
  currentEvidence.authored.get(key).mechanismDigest=sha("changed mechanism");
  currentEvidence.authored.get(key).claimDigest=sha({claimTextDigest:currentEvidence.authored.get(key).claimTextDigest,
    mechanismDigest:currentEvidence.authored.get(key).mechanismDigest});
  const historicalBasis=injectedHistoricalBasis(HISTORICAL_LEDGER,faithfulAuthored);
  const cov=tallyCoverage(ledger,[row(target,target.publicationState,HISTORICAL_LEDGER)],
    SCOPE,currentEvidence,historicalBasis);
  assert.equal(cov.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,1);
  const r=cov.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(r);
  assert.ok(r.reasons.includes("MEDICAL_MECHANISM"),`expected MEDICAL_MECHANISM in ${r.reasons}`);
  assert.equal(cov.changedReasonCounts.MEDICAL_MECHANISM,1);
  assert.equal(r.status,"RESEARCH_REFRESH_REQUIRED");
  assert.equal(r.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
  assert.equal(r.clinicalApproval,"NOT_GRANTED");
  assert.equal(r.automatedMedicalApprovals,0);
});

test("Task 3.3: missing historical evidence digest -> fails closed (HISTORICAL_EQUIVALENCE_UNVERIFIABLE)",()=>{
  const ledger=ledgerFromCommittedData();
  const target=ledger.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length>0);
  assert.ok(target);
  const key=target.sourceId+"|"+target.targetId;
  const NO_BASIS_LEDGER="b00b1e5b"+"0".repeat(56);
  const historical=[row(target,target.publicationState,NO_BASIS_LEDGER)];
  const cov=tallyCoverage(ledger,historical);
  assert.equal(cov.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,1);
  const r=cov.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(r);
  assert.ok(r.reasons.includes("HISTORICAL_EQUIVALENCE_UNVERIFIABLE"));
  assert.equal(r.observations.historicalProof.provenanceStatus,"UNVERIFIABLE");
  assert.equal(r.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
  assert.equal(r.clinicalApproval,"NOT_GRANTED");
  assert.equal(r.automatedMedicalApprovals,0);
});

test("Task 3.4: missing/unreachable historical source revision -> fails closed (HISTORICAL_EQUIVALENCE_UNVERIFIABLE)",()=>{
  const ledger=ledgerFromCommittedData();
  const target=ledger.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length>0);
  assert.ok(target);
  const key=target.sourceId+"|"+target.targetId;
  const FAKE_LEDGER="c0ffee01"+"0".repeat(56);
  // A well-formed (valid hex) but nonexistent commit: the resolver records it and attempts
  // re-derivation, which must fail closed. `tallyCoverage` expects the resolver ITSELF as the
  // dependency (ledgerId -> basis), so `createHistoricalBasisResolver` is passed directly rather
  // than wrapped in a lambda that would inject the resolver function as if it were a basis.
  const historical=[{...row(target,target.publicationState,FAKE_LEDGER),
    source_commit:"deadbeefcafebabe"}];
  const basisResolver=createHistoricalBasisResolver(historical,{allowGitReconstruction:true});
  const cov=tallyCoverage(ledger,historical,SCOPE,loadAuthoredEvidence(),basisResolver);
  assert.equal(cov.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,1);
  const r=cov.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(r);
  assert.ok(r.reasons.includes("HISTORICAL_EQUIVALENCE_UNVERIFIABLE"));
  const proof=r.observations.historicalProof;
  assert.equal(proof.provenanceStatus,"UNVERIFIABLE");
  assert.equal(proof.proofMethod,null,
    "an unreachable revision must never be reported as proven by manifest fallback");
  // A full checkout can prove the recorded commit does not exist (SOURCE_COMMIT_UNREACHABLE); a
  // shallow checkout refuses re-derivation outright and names that as the reason. Both fail
  // closed for a revision the pinned manifest does not cover.
  assert.equal(proof.reason,basisResolver.gitHistory==="FULL"
    ?"SOURCE_COMMIT_UNREACHABLE":"GIT_HISTORY_"+basisResolver.gitHistory);
  assert.equal(r.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
  assert.equal(r.clinicalApproval,"NOT_GRANTED");
  assert.equal(r.automatedMedicalApprovals,0);
});

test("Task 3.5: successfully reconstructed & provenance-validated historical evidence -> CARRY_FORWARD_ELIGIBLE",()=>{
  const ledger=ledgerFromCommittedData();
  const target=ledger.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length>0);
  assert.ok(target);
  const key=target.sourceId+"|"+target.targetId;
  const RECONSTRUCTED_LEDGER="d0d0d0d0"+"0".repeat(56);
  const historicalBasis=injectedHistoricalBasis(RECONSTRUCTED_LEDGER,loadAuthoredEvidence().authored);
  const cov=tallyCoverage(ledger,[row(target,target.publicationState,RECONSTRUCTED_LEDGER)],
    SCOPE,loadAuthoredEvidence(),historicalBasis);
  assert.equal(cov.researchEquivalenceStatus.counts.CARRY_FORWARD_ELIGIBLE,1);
  assert.equal(cov.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,0);
  const r=cov.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(r);
  assert.equal(r.status,"CARRY_FORWARD_ELIGIBLE");
  assert.equal(r.observations.historicalProof.provenanceStatus,"PROVEN");
  assert.equal(r.observations.historicalProof.proofMethod,"GIT_RECONSTRUCTED");
  assert.equal(r.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
  assert.equal(r.clinicalApproval,"NOT_GRANTED");
  assert.equal(r.automatedMedicalApprovals,0);
});

test("Task 3.6: reconstructed historical evidence with actual content drift -> RESEARCH_REFRESH_REQUIRED",()=>{
  const ledger=ledgerFromCommittedData();
  const target=ledger.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length>0);
  assert.ok(target);
  const key=target.sourceId+"|"+target.targetId;
  const RECONSTRUCTED_LEDGER="e1e1e1e1"+"0".repeat(56);
  const faithfulAuthored=loadAuthoredEvidence().authored;
  const currentEvidence=authoredCopyForCurrent();
  currentEvidence.authored.get(key).claimTextDigest=sha("historical claim different");
  currentEvidence.authored.get(key).claimDigest=sha({...JSON.parse(JSON.stringify(
    currentEvidence.authored.get(key))),claimTextDigest:currentEvidence.authored.get(key).claimTextDigest});
  const historicalBasis=injectedHistoricalBasis(RECONSTRUCTED_LEDGER,faithfulAuthored);
  const cov=tallyCoverage(ledger,[row(target,target.publicationState,RECONSTRUCTED_LEDGER)],
    SCOPE,currentEvidence,historicalBasis);
  assert.equal(cov.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,1);
  const r=cov.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(r);
  assert.ok(r.reasons.includes("MEDICAL_CLAIM"),`expected MEDICAL_CLAIM in ${r.reasons}`);
  assert.equal(r.status,"RESEARCH_REFRESH_REQUIRED");
  assert.equal(r.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
  assert.equal(r.clinicalApproval,"NOT_GRANTED");
  assert.equal(r.automatedMedicalApprovals,0);
});

test("Task 3.7: genuine empty citation sets versus unavailable identifiers",()=>{
  const ledger=ledgerFromCommittedData();
  const empty=ledger.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length===0);
  assert.ok(empty,"need a remainder pathway with zero PMIDs");
  const key=empty.sourceId+"|"+empty.targetId;
  const historicalBasis=injectedHistoricalBasis(HISTORICAL_LEDGER,loadAuthoredEvidence().authored);
  const cov=tallyCoverage(ledger,[row(empty,empty.publicationState,HISTORICAL_LEDGER)],
    SCOPE,loadAuthoredEvidence(),historicalBasis);
  const r=cov.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(r);
  assert.ok(!r.reasons.includes("HISTORICAL_EQUIVALENCE_UNVERIFIABLE"),
    `empty citation sets should be comparable, got ${r.reasons}`);
  assert.equal(r.status,"CARRY_FORWARD_ELIGIBLE");
  assert.equal(r.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
  assert.equal(r.clinicalApproval,"NOT_GRANTED");
  assert.equal(r.automatedMedicalApprovals,0);
});

test("Task 3.8: cross-ledger publication-only promotion (independently proven equivalent evidence) -> PUBLICATION_STATUS_ONLY_CHANGE",()=>{
  const ledger=ledgerFromCommittedData();
  const target=ledger.pathways.find(p=>p.publicationState==="PUBLISHED"
    &&SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId));
  assert.ok(target);
  const key=target.sourceId+"|"+target.targetId;
  const historicalBasis=injectedHistoricalBasis(HISTORICAL_LEDGER,loadAuthoredEvidence().authored);
  const cov=tallyCoverage(ledger,[row(target,"DRAFT",HISTORICAL_LEDGER)],
    SCOPE,loadAuthoredEvidence(),historicalBasis);
  assert.equal(cov.researchEquivalenceStatus.counts.PUBLICATION_STATUS_ONLY_CHANGE,1);
  assert.equal(cov.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,0);
  const r=cov.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(r);
  assert.equal(r.status,"PUBLICATION_STATUS_ONLY_CHANGE");
  assert.equal(r.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
  assert.equal(r.clinicalApproval,"NOT_GRANTED");
  assert.equal(r.automatedMedicalApprovals,0);
});

test("Task 3.9: same-ledger integrity mismatch -> hard FAIL",()=>{
  const ledger=ledgerFromCommittedData();
  const drafted=ledger.pathways.find(p=>p.publicationState==="DRAFT");
  const mismatched=ledgerFromCommittedData(pathways=>{
    for(const p of pathways) if(p.sourceId===drafted.sourceId&&p.targetId===drafted.targetId)
      p.publicationState="PUBLISHED";
  });
  assert.throws(()=>tallyCoverage(mismatched,
    [row(drafted,"DRAFT",ACTIVE_LEDGER)]),
    /Same-ledger publication_state divergence/);
});

test("Task 3.10: historical research never implies clinical approval (CLINICAL_REVIEW_REQUIRED orthogonal across all 5 states)",()=>{
  const ledger=ledgerFromCommittedData();
  const faithfulAuthored=loadAuthoredEvidence().authored;
  const historicalBasis=injectedHistoricalBasis(HISTORICAL_LEDGER,faithfulAuthored);
  const activeTarget=ledger.pathways.find(p=>SCOPE.initialIds.has(p.sourceId+"|"+p.targetId));
  const activeRow=row(activeTarget,activeTarget.publicationState,ACTIVE_LEDGER);
  const carryTarget=ledger.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId));
  const carryRow=row(carryTarget,carryTarget.publicationState,HISTORICAL_LEDGER);
  const pubTarget=ledger.pathways.find(p=>p.publicationState==="PUBLISHED"
    &&SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.sourceId+"|"+p.targetId!==carryTarget.sourceId+"|"+carryTarget.targetId);
  const pubRow=row(pubTarget,"DRAFT",HISTORICAL_LEDGER);
  const FAKE_LEDGER="f00df00d"+"0".repeat(56);
  const refreshTarget=ledger.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length>0
    &&p.sourceId+"|"+p.targetId!==carryTarget.sourceId+"|"+carryTarget.targetId
    &&p.sourceId+"|"+p.targetId!==pubTarget.sourceId+"|"+pubTarget.targetId);
  const refreshRow=row(refreshTarget,refreshTarget.publicationState,FAKE_LEDGER);
  const allRows=[activeRow,carryRow,pubRow,refreshRow];
  const cov=tallyCoverage(ledger,allRows,SCOPE,loadAuthoredEvidence(),historicalBasis);
  const statesPresent=new Set(cov.researchEquivalenceDetailAll.map(p=>p.status));
  assert.ok(statesPresent.has("CURRENT_LEDGER_RESEARCHED"));
  assert.ok(statesPresent.has("CARRY_FORWARD_ELIGIBLE"));
  assert.ok(statesPresent.has("PUBLICATION_STATUS_ONLY_CHANGE"));
  assert.ok(statesPresent.has("RESEARCH_REFRESH_REQUIRED"));
  assert.ok(statesPresent.has("RESEARCH_MISSING"));
  for(const p of cov.researchEquivalenceDetailAll) {
    assert.equal(p.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
    assert.equal(p.clinicalApproval,"NOT_GRANTED");
    assert.equal(p.automatedMedicalApprovals,0);
  }
  assert.equal(cov.clinicalReviewStatus.status,"CLINICAL_REVIEW_REQUIRED");
  assert.equal(cov.qualifiedClinicalApprovalStatus.status,"NOT_GRANTED");
});

test("Task 3.11: clinical safeguard invariant across zero, partial, complete and mixed observations",()=>{
  const ledger=ledgerFromCommittedData();
  const zero=tallyCoverage(ledger,[],SCOPE,loadAuthoredEvidence());
  assert.equal(zero.researchEquivalenceStatus.counts.RESEARCH_MISSING,875);
  for(const p of zero.researchEquivalenceDetailAll) {
    assert.equal(p.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
    assert.equal(p.clinicalApproval,"NOT_GRANTED");
    assert.equal(p.automatedMedicalApprovals,0);
  }
  const initial=ledger.pathways.filter(p=>SCOPE.initialIds.has(p.sourceId+"|"+p.targetId));
  const activeRows=initial.map(p=>row(p,p.publicationState,ACTIVE_LEDGER));
  const partial=tallyCoverage(ledger,activeRows,SCOPE,loadAuthoredEvidence());
  assert.equal(partial.researchEquivalenceStatus.counts.CURRENT_LEDGER_RESEARCHED,48);
  assert.equal(partial.researchEquivalenceStatus.counts.RESEARCH_MISSING,827);
  for(const p of partial.researchEquivalenceDetailAll) {
    assert.equal(p.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
    assert.equal(p.clinicalApproval,"NOT_GRANTED");
    assert.equal(p.automatedMedicalApprovals,0);
  }
  const historicalRows=ledger.pathways.map(p=>row(p,p.publicationState,HISTORICAL_LEDGER));
  const faithfulAuthored=loadAuthoredEvidence().authored;
  const historicalBasis=injectedHistoricalBasis(HISTORICAL_LEDGER,faithfulAuthored);
  const complete=tallyCoverage(ledger,[...historicalRows,...activeRows],SCOPE,loadAuthoredEvidence(),historicalBasis);
  assert.equal(complete.researchEquivalenceStatus.counts.CARRY_FORWARD_ELIGIBLE,827);
  assert.equal(complete.researchEquivalenceStatus.counts.CURRENT_LEDGER_RESEARCHED,48);
  for(const p of complete.researchEquivalenceDetailAll) {
    assert.equal(p.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
    assert.equal(p.clinicalApproval,"NOT_GRANTED");
    assert.equal(p.automatedMedicalApprovals,0);
  }
  assert.equal(complete.clinicalSafeguardIntegrity.detailRecords,875);
  assert.equal(complete.clinicalSafeguardIntegrity.recordsMissingClinicalSafeguardFields,0);
  assert.equal(zero.clinicalSafeguardIntegrity.detailRecords,875);
  assert.equal(zero.clinicalSafeguardIntegrity.recordsMissingClinicalSafeguardFields,0);
});
/* ─── Task 4: no fallback may conceal a failed, contradicted or impossible reconstruction ─── */

test("Task 4.1: shallow or unavailable Git history -> checksum-verified pinned manifest stands alone, never claimed as GIT_AGREED",()=>{
  assert.equal(HISTORICAL_CLAIMS.runId,HISTORICAL_LEDGER);
  assert.equal(HISTORICAL_CLAIMS.sourceCommit,"4c08c23c1464971ac2e1c79e00e01a8428ab102a");
  assert.equal(HISTORICAL_CLAIMS.claims.size,875);
  for(const gitReason of ["GIT_HISTORY_SHALLOW","GIT_HISTORY_UNAVAILABLE"]) {
    const basis=reconcileHistoricalBases(HISTORICAL_LEDGER,
      {status:"UNVERIFIABLE",authored:null,reason:gitReason},HISTORICAL_CLAIMS,
      {gitHistory:gitReason.slice(12),sourceCommits:[HISTORICAL_CLAIMS.sourceCommit]});
    assert.equal(basis.status,"PROVEN",`${gitReason} must let the verified manifest carry equivalence`);
    assert.equal(basis.proofMethod,"PINNED_MANIFEST_VERIFIED",
      "a blocked Git attempt must never upgrade the manifest to PINNED_MANIFEST_AND_GIT_AGREED");
    assert.equal(basis.gitAttemptBlocked,gitReason);
    assert.equal(basis.reconstructionVerified,false,
      "a blocked Git attempt must never be counted as a verified reconstruction");
  }
});

test("Task 4.2: every attempted-reconstruction failure fails closed even beside a valid pinned manifest",()=>{
  for(const reason of ["HISTORICAL_PROVENANCE_BUILD_FAILED","LEDGER_DIGEST_NOT_REPRODUCIBLE",
    "HISTORICAL_KB_DIGEST_MISMATCH","SOURCE_COMMIT_RECONSTRUCTION_CONFLICT",
    "SOURCE_COMMIT_UNREACHABLE"]) {
    const basis=reconcileHistoricalBases(HISTORICAL_LEDGER,
      {status:"UNVERIFIABLE",authored:null,reason},HISTORICAL_CLAIMS,
      {gitHistory:"FULL",sourceCommits:[HISTORICAL_CLAIMS.sourceCommit]});
    assert.equal(basis.status,"UNVERIFIABLE",`${reason} must fail closed`);
    assert.equal(basis.reason,reason,`${reason} must be preserved, never replaced`);
    assert.equal(basis.proofMethod,null,`${reason} must never fall back to the pinned manifest`);
  }
});

test("Task 4.3: provenance BUILD failure (tooling exit != 0 / missing ledger output) fails closed end-to-end",()=>{
  const ledger=ledgerFromCommittedData();
  const target=ledger.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length>0);
  assert.ok(target);
  const key=target.sourceId+"|"+target.targetId;
  const rows=[{...row(target,target.publicationState,HISTORICAL_LEDGER),
    source_commit:HISTORICAL_CLAIMS.sourceCommit}];
  const resolver=createHistoricalBasisResolver(rows,{allowGitReconstruction:true,
    revisionLoader:()=>({ok:false,reason:"HISTORICAL_PROVENANCE_BUILD_FAILED"})});
  const cov=tallyCoverage(ledger,rows,SCOPE,loadAuthoredEvidence(),resolver);
  const r=cov.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(r);
  if(resolver.gitHistory==="FULL") {
    assert.equal(r.status,"RESEARCH_REFRESH_REQUIRED");
    assert.equal(r.observations.historicalProof.provenanceStatus,"UNVERIFIABLE");
    assert.equal(r.observations.historicalProof.reason,"HISTORICAL_PROVENANCE_BUILD_FAILED");
    assert.equal(cov.historicalProvenance.unverifiableReasons.HISTORICAL_PROVENANCE_BUILD_FAILED,1);
    assert.equal(cov.researchEquivalenceStatus.counts.CARRY_FORWARD_ELIGIBLE,0,
      "a failed reconstruction must never be papered over by falling back to the pinned manifest");
  } else {
    // A shallow checkout legitimately does not attempt reconstruction at all; the checksum-
    // verified manifest alone carries the pathway, and the report names the block explicitly.
    assert.equal(r.status,"CARRY_FORWARD_ELIGIBLE");
    assert.equal(r.observations.historicalProof.provenanceStatus,"PROVEN");
    assert.equal(r.observations.historicalProof.proofMethod,"PINNED_MANIFEST_VERIFIED");
    assert.equal(r.observations.historicalProof.gitAttemptBlocked,"GIT_HISTORY_"+resolver.gitHistory);
  }
  assert.equal(r.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
  assert.equal(r.clinicalApproval,"NOT_GRANTED");
  assert.equal(r.automatedMedicalApprovals,0);
});

test("Task 4.4: reconstruction that fails to reproduce the recorded ledger digest fails closed (no manifest fallback)",()=>{
  const rows=[{source_ledger_id:HISTORICAL_LEDGER,source_commit:HISTORICAL_CLAIMS.sourceCommit}];
  const resolver=createHistoricalBasisResolver(rows,{allowGitReconstruction:true,
    revisionLoader:()=>({ok:true,commit:HISTORICAL_CLAIMS.sourceCommit,
      runId:"f".repeat(64),knowledgeBaseDigest:HISTORICAL_CLAIMS.knowledgeBaseDigest,
      kbDigest:HISTORICAL_CLAIMS.knowledgeBaseDigest,pathwayCount:875,conditionCount:819,
      authored:new Map(),authoredFingerprint:"0".repeat(64)})});
  const basis=resolver(HISTORICAL_LEDGER);
  if(resolver.gitHistory==="FULL") {
    assert.equal(basis.status,"UNVERIFIABLE",
      "a rebuild that produces a different source_ledger_id is a digest failure, not a research result");
    assert.equal(basis.reason,"LEDGER_DIGEST_NOT_REPRODUCIBLE");
    assert.equal(basis.proofMethod,null);
  } else {
    assert.equal(basis.status,"PROVEN");
    assert.equal(basis.proofMethod,"PINNED_MANIFEST_VERIFIED");
    assert.equal(basis.gitAttemptBlocked,"GIT_HISTORY_"+resolver.gitHistory);
  }
});

test("Task 4.5: historical claim fingerprint conflict between pinned manifest and reconstruction fails closed (HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT)",()=>{
  const ledger=ledgerFromCommittedData();
  const target=ledger.pathways.find(p=>SCOPE.remainderIds.has(p.sourceId+"|"+p.targetId)
    &&p.citationPmids.length>0);
  assert.ok(target);
  const key=target.sourceId+"|"+target.targetId;
  const conflictAuthored=new Map([...loadAuthoredEvidence().authored.entries()].map(([id,e])=>[id,{...e}]));
  conflictAuthored.get(key).claimDigest=sha("a historical fingerprint the pinned manifest does not carry");
  const map=new Map();
  map.set(HISTORICAL_LEDGER,{status:"PROVEN",proofMethod:"GIT_RECONSTRUCTED",reason:null,
    sourceCommits:[HISTORICAL_CLAIMS.sourceCommit],authored:conflictAuthored,gitHistory:"FULL"});
  const cov=tallyCoverage(ledger,[row(target,target.publicationState,HISTORICAL_LEDGER)],
    SCOPE,loadAuthoredEvidence(),map);
  assert.equal(cov.researchEquivalenceStatus.counts.RESEARCH_REFRESH_REQUIRED,1);
  assert.equal(cov.researchEquivalenceStatus.counts.CARRY_FORWARD_ELIGIBLE,0,
    "manifest/reconstruction disagreement must never be averaged into a carry-forward");
  const r=cov.researchEquivalenceDetailAll.find(p=>p.sourceId+"|"+p.targetId===key);
  assert.ok(r);
  assert.ok(r.reasons.includes("HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT"),
    `expected conflict reason in ${r.reasons}`);
  assert.equal(r.observations.historicalProof.provenanceStatus,"UNVERIFIABLE");
  assert.equal(r.observations.historicalProof.reason,"HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT");
  assert.equal(cov.changedReasonCounts.HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT,1);
  assert.equal(cov.historicalProvenance.unverifiableReasons.HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT,1);
  assert.equal(cov.historicalProvenance.conflicts.length,1);
  assert.ok(cov.historicalProvenance.conflicts[0].conflicts.some((c)=>c.startsWith("claimFingerprint:")));
  assert.equal(r.clinicalReviewStatus,"CLINICAL_REVIEW_REQUIRED");
  assert.equal(r.clinicalApproval,"NOT_GRANTED");
  assert.equal(r.automatedMedicalApprovals,0);
});

test("Task 4.6: no recorded source commit and no pinned manifest fails closed (NO_SOURCE_COMMIT_RECORDED)",()=>{
  const NO_BASIS_LEDGER="b00b1e5b"+"0".repeat(56);
  const resolver=createHistoricalBasisResolver([{source_ledger_id:NO_BASIS_LEDGER}],
    {allowGitReconstruction:true});
  const basis=resolver(NO_BASIS_LEDGER);
  assert.equal(basis.status,"UNVERIFIABLE");
  assert.equal(basis.reason,"NO_SOURCE_COMMIT_RECORDED");
  assert.equal(basis.pinnedManifestVerified,false);
  assert.equal(basis.proofMethod,null);
});

/* ─── Task 3 (integration): the real historical corpus, reconstructed for real ─── */

const HISTORICAL_COMMIT="4c08c23c1464971ac2e1c79e00e01a8428ab102a";
/** A stable digest over every file below a directory (ABSENT when the directory does not exist). */
function digestTree(root) {
  if(!fs.existsSync(root)) return "ABSENT";
  const walk=(dir)=>fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)
    .flatMap((e)=>e.isDirectory()?walk(path.join(dir,e.name)):
      [path.relative(root,path.join(dir,e.name))+" "+
        createHash("sha256").update(fs.readFileSync(path.join(dir,e.name))).digest("hex")]);
  return sha(walk(root));
}

test("Task 3.12: real reconstruction of 4c08c23c reproduces ledger dcd66813, the historical KB digest, and all 875 pinned claim fingerprints — isolated from the current ledger and staging artifacts",()=>{
  const depth=gitHistoryDepth();
  if(depth==="FULL") {
    const liveArtifacts=()=>({ledger:digestTree("/tmp/scf-clinical-review-batch1"),
      staging:digestTree("/tmp/scf-mondo-20261006")});
    const before=liveArtifacts();
    const built=loadCommitRevision(HISTORICAL_COMMIT);
    assert.ok(built.ok,`historical reconstruction failed closed: ${built.reason}`);
    assert.equal(built.commit,HISTORICAL_COMMIT);
    assert.equal(built.runId,HISTORICAL_LEDGER,
      "the current tooling must reproduce the historical ledger digest from the historical data alone");
    assert.equal(built.knowledgeBaseDigest,HISTORICAL_CLAIMS.knowledgeBaseDigest,
      "the reconstructed ledger's KB digest must equal the pinned historical KB digest");
    assert.equal(built.kbDigest,HISTORICAL_CLAIMS.knowledgeBaseDigest,
      "the independently re-derived historical KB digest must equal the pinned one");
    assert.equal(built.pathwayCount,875);
    assert.equal(built.authored.size,875);
    assert.deepEqual([...built.authored.keys()].sort(),[...SCOPE.allIds].sort(),
      "reconstructed pathway membership must equal the committed campaign scope identities exactly");
    for(const [id,fingerprint] of HISTORICAL_CLAIMS.claims)
      assert.equal(built.authored.get(id).claimDigest,fingerprint,
        `historical claim fingerprint disagrees with the pinned manifest for ${id}`);
    const basis=reconcileHistoricalBases(HISTORICAL_LEDGER,built,HISTORICAL_CLAIMS,
      {gitHistory:"FULL",sourceCommits:[HISTORICAL_COMMIT]});
    assert.equal(basis.status,"PROVEN");
    assert.equal(basis.proofMethod,"PINNED_MANIFEST_AND_GIT_AGREED");
    assert.equal(basis.conflicts.length,0,
      "the reconstructed corpus must agree with the pinned historical manifest on all 875 fingerprints");
    assert.deepEqual(liveArtifacts(),before,
      "historical reconstruction modified the live current ledger or current ontology staging artifacts");
    assert.deepEqual(fs.readdirSync(os.tmpdir()).filter((n)=>n.startsWith("scf-historical-revision-")),[],
      "isolated reconstruction temporary directories must be cleaned up");
  } else {
    // Hosted CI (actions/checkout default fetch-depth: 1) must stay deterministic: full Git
    // re-derivation is not attempted, SHALLOW is detected cleanly, and the checksum-verified
    // pinned manifest carries the historical gate instead of breaking it.
    assert.equal(depth,"SHALLOW");
    const resolver=createHistoricalBasisResolver(
      [{source_ledger_id:HISTORICAL_LEDGER,source_commit:HISTORICAL_COMMIT}],
      {allowGitReconstruction:true});
    assert.equal(resolver.gitHistory,"SHALLOW");
    const basis=resolver(HISTORICAL_LEDGER);
    assert.equal(basis.status,"PROVEN");
    assert.equal(basis.proofMethod,"PINNED_MANIFEST_VERIFIED");
    assert.equal(basis.gitAttemptBlocked,"GIT_HISTORY_SHALLOW");
    assert.equal(basis.kbDigest,HISTORICAL_CLAIMS.knowledgeBaseDigest);
    assert.deepEqual(fs.readdirSync(os.tmpdir()).filter((n)=>n.startsWith("scf-historical-revision-")),[],
      "no reconstruction temporary directory may exist when Git history is shallow");
  }
});
