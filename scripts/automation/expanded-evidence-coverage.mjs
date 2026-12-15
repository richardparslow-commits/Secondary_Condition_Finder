#!/usr/bin/env node
/** Independent read-only Tiger DEV research-coverage report, never clinical approval. */
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { parseDevConnection, sha } from "./tiger-evidence-dev.mjs";

const SCHEMA="scf_autonomous_evidence_dev";
const BASE="/tmp/scf-clinical-review-batch1/clinical-review-ledger.json";
const OUTPUT="/tmp/scf-autonomous-expanded-evidence/coverage.json";
const REPO=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..","..");
const MANIFEST=path.join(REPO,"scripts","automation","manifests","expanded-evidence-campaign-v1.json");
const VALID_STATES=["DRAFT","PUBLISHED"];
/** coverage.json is appended verbatim to $GITHUB_STEP_SUMMARY, so bound the inline delta list. */
const MAX_INLINE_DELTAS=25;

/** Format a membership drift error the same way the Python campaign does. */
function membershipError(label,expected,actual) {
  const fmt=(items)=>[...items].sort().slice(0,8).map(id=>id.replace("|","->")).join(", ");
  const added=[...actual].filter(id=>!expected.has(id));
  const removed=[...expected].filter(id=>!actual.has(id));
  const detail=[];
  if (added.length) detail.push(`${added.length} added: ${fmt(added)}${added.length>8?" ...":""}`);
  if (removed.length) detail.push(`${removed.length} removed: ${fmt(removed)}${removed.length>8?" ...":""}`);
  return new Error(
    `Campaign scope membership drift in ${label} — ${detail.join("; ")}. `+
    `The committed manifest ${path.basename(MANIFEST)} pins these identities exactly. `+
    `Adding, removing or renaming a pathway needs a new manifest version (campaignVersion v2) `+
    `with recomputed digests and a recorded rationale — not a silent edit to this one.`);
}
function assertSameMembership(label,expected,actual) {
  if (expected.size!==actual.size || [...expected].some(id=>!actual.has(id))) {
    throw membershipError(label,expected,actual);
  }
}

/**
 * Load and self-validate the committed campaign scope manifest.
 *
 * Digests are recomputed rather than trusted, so a manifest whose ID lists were
 * edited without recomputing its digests is rejected instead of silently
 * narrowing the campaign. Mirrors `load_scope_manifest()` in
 * `expanded_evidence_campaign.py`; both read the same committed file.
 */
export function loadScopeManifest(file=MANIFEST) {
  const doc=JSON.parse(fs.readFileSync(file,"utf8"));
  assert.equal(doc.schemaVersion,1,"Unsupported campaign scope manifest schemaVersion");
  for (const field of ["campaignVersion","baselineCommit","totalPathways","initialDirectionalCount",
    "remainderCount","batchSize","batchCount","finalBatchSize","catalogIdentities",
    "initialDirectionalPathwayIds","initialDirectionalPathwayIdsSha256",
    "remainderPathwayIds","remainderPathwayIdsSha256"]) {
    assert.ok(field in doc,`Campaign scope manifest missing required field: ${field}`);
  }
  assert.equal(doc.clinicalApproval,"NOT_GRANTED",
    "Campaign scope manifest must not grant clinical approval");
  const initialPairs=doc.initialDirectionalPathwayIds;
  const remainderPairs=doc.remainderPathwayIds;
  // Element-wise comparator, matching Python's `sorted()` on a list of lists.
  // The default Array#sort stringifies, which happens to agree here but is not
  // guaranteed, and the digests depend on the exact ordering.
  const cmpPair=(x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:(x[1]<y[1]?-1:x[1]>y[1]?1:0);
  for (const [label,pairs] of [["initialDirectionalPathwayIds",initialPairs],
                               ["remainderPathwayIds",remainderPairs]]) {
    assert.ok(Array.isArray(pairs),`Campaign scope manifest ${label} must be an array`);
    for (const pair of pairs) {
      assert.ok(Array.isArray(pair)&&pair.length===2&&pair.every(x=>typeof x==="string"&&x),
        `Malformed ${label} entry in the campaign scope manifest: ${JSON.stringify(pair)}`);
    }
    const seen=new Set();
    for (const pair of pairs) {
      const id=pair.join("|");
      assert.ok(!seen.has(id),
        `Duplicate identity in ${label} of the campaign scope manifest: ${id}`);
      seen.add(id);
    }
    assert.deepEqual(pairs,[...pairs].sort(cmpPair),`Campaign scope manifest ${label} must be sorted`);
    assert.equal(sha(pairs),doc[`${label}Sha256`],`${label} digest mismatch`);
  }
  const initialIds=new Set(initialPairs.map(p=>p.join("|")));
  const remainderIds=new Set(remainderPairs.map(p=>p.join("|")));
  assert.equal(initialIds.size,doc.initialDirectionalCount,
    "initialDirectionalCount disagrees with initialDirectionalPathwayIds");
  assert.equal(remainderIds.size,doc.remainderCount,
    "remainderCount disagrees with remainderPathwayIds");
  assert.equal([...initialIds].filter(id=>remainderIds.has(id)).length,0,
    "Initial directional and remainder scopes overlap");
  const allIds=new Set([...initialIds,...remainderIds]);
  assert.equal(allIds.size,doc.totalPathways,"Initial plus remainder does not equal totalPathways");
  assert.equal((doc.batchCount-1)*doc.batchSize+doc.finalBatchSize,doc.remainderCount,
    "Campaign batch geometry is not self-consistent");
  return {doc,initialIds,remainderIds,allIds};
}

export const SCOPE=loadScopeManifest();

export function tallyCoverage(ledger, stored, scope=SCOPE) {
  const doc=scope.doc;
  assert.equal(ledger.conditionCount,doc.catalogIdentities,
    `Ledger conditionCount ${ledger.conditionCount} differs from the committed catalogIdentities ${doc.catalogIdentities}`);
  assert.equal(ledger.pathwayCount,doc.totalPathways,
    `Campaign scope membership drift: ledger pathwayCount ${ledger.pathwayCount} differs from the committed totalPathways ${doc.totalPathways} — a pathway was added or removed`);
  assert.equal(ledger.clinicalApproval,"NOT_GRANTED");
  assert.equal(ledger.pathways.length,doc.totalPathways,
    `Campaign scope membership drift: ledger carries ${ledger.pathways.length} pathways, the committed manifest pins ${doc.totalPathways}`);
  const known=new Map(ledger.pathways.map(p=>[p.sourceId+"|"+p.targetId,p]));
  assert.equal(known.size,doc.totalPathways,"Duplicate pathway in the committed source ledger");

  // Membership parity against the committed manifest. The current Git ledger has
  // to contain exactly the pinned identities in all three scopes; identity is the
  // invariant, publication status is not.
  assertSameMembership("the full authored pathway inventory",scope.allIds,new Set(known.keys()));
  const initial=new Set(ledger.pathways.filter(p=>
    ["DIRECT_CAUSATION","AGGRAVATION"].includes(p.nexusClassification) ||
    (p.publicationState==="PUBLISHED" &&
     p.vaNexusProbabilityAlignment==="AT_LEAST_AS_LIKELY_AS_NOT")
  ).map(p=>p.sourceId+"|"+p.targetId));
  assert.equal(initial.size,doc.initialDirectionalCount);
  assertSameMembership("initialDirectionalPathwayIds",scope.initialIds,initial);
  const remainder=new Set([...known.keys()].filter((id)=>!initial.has(id)));
  assert.equal(remainder.size,doc.remainderCount);
  assertSameMembership("remainderPathwayIds",scope.remainderIds,remainder);

  // Ledger-wide current tally over the whole 827-pathway remainder. This is the
  // number comparable to the manifest's baselinePublishedRemainder, so it must be
  // derived from the ledger and not from however many DEV rows happen to exist.
  let publishedRemainingCurrent=0;
  for (const p of ledger.pathways) {
    if (!initial.has(p.sourceId+"|"+p.targetId) && p.publicationState==="PUBLISHED") {
      publishedRemainingCurrent++;
    }
  }

  const covered=new Set();
  const deltas=[];
  let inInitial=0,inRemainder=0,promoted=0,reverted=0;
  let observedPublished=0,observedDraft=0,currentPublished=0,currentDraft=0;
  let observedPublishedRemainder=0,currentPublishedRemainder=0,currentDraftRemainder=0;
  for (const row of stored) {
    const id=row.source_id+"|"+row.target_id;
    // Every stored row must sit inside the committed 875-pathway scope. A row
    // outside it means research was recorded for a pathway the manifest does not
    // cover, which is a scope violation rather than a stale publication state.
    assert.ok(scope.allIds.has(id),
      `DB pathway ${id} is outside the committed campaign scope manifest (${doc.campaignVersion})`);
    const original=known.get(id);
    assert.ok(original,"DB pathway absent from committed source ledger");
    assert.ok(VALID_STATES.includes(row.publication_state),
      `DB pathway ${id} has an invalid publication_state: ${JSON.stringify(row.publication_state)}`);
    assert.equal(row.nexus_classification,original.nexusClassification,
      `Nexus classification changed for ${id}, which would silently re-scope the campaign`);
    assert.ok(!covered.has(id),"Duplicate pathway returned by distinct coverage query");
    covered.add(id);

    // Append-only history. The stored row keeps the state observed when its batch
    // ran and is never expected to mutate retroactively, so a difference against
    // the current ledger is reported rather than treated as a failure. Both
    // directions are surfaced: promotion is the campaign working, and a revert is
    // legitimate authoring (a published mapping must return to draft if it becomes
    // incomplete) but is worth a human look, so it is counted separately.
    const observed=row.publication_state;
    const current=original.publicationState;
    if(observed==="PUBLISHED") observedPublished++; else observedDraft++;
    if(current==="PUBLISHED") currentPublished++; else currentDraft++;
    if(observed!==current) {
      if(observed==="DRAFT") promoted++; else reverted++;
      deltas.push({sourceId:row.source_id,targetId:row.target_id,
        observedPublicationState:observed,currentPublicationState:current});
    }
    if(initial.has(id)) inInitial++;
    else {
      inRemainder++;
      if(observed==="PUBLISHED") observedPublishedRemainder++;
      if(current==="PUBLISHED") currentPublishedRemainder++; else currentDraftRemainder++;
    }
  }
  return {
    researchCoverageState:"RESEARCH_METADATA_COLLECTED_NOT_CLINICALLY_VERIFIED",
    campaignVersion:doc.campaignVersion,
    scopeManifestBaselineCommit:doc.baselineCommit,
    scopeMembershipParity:"VERIFIED",
    totalAuthored:doc.totalPathways,totalUniqueResearchCovered:covered.size,
    totalResearchPending:doc.totalPathways-covered.size,
    originalDirectionalScope:doc.initialDirectionalCount,originalDirectionalCovered:inInitial,
    remainingScope:doc.remainderCount,remainingResearchCovered:inRemainder,
    remainingResearchPending:doc.remainderCount-inRemainder,

    observedPublishedResearchCovered:observedPublished,
    observedDraftResearchCovered:observedDraft,
    observedPublishedRemainingCovered:observedPublishedRemainder,
    currentPublishedResearchCovered:currentPublished,
    currentDraftResearchCovered:currentDraft,
    currentPublishedRemainingCovered:currentPublishedRemainder,
    currentDraftRemainingCovered:currentDraftRemainder,

    // Ledger-wide, over the whole remainder, so these are directly comparable to
    // the manifest baseline regardless of how much DEV coverage exists.
    publishedRemainingCurrent,
    draftRemainingCurrent:doc.remainderCount-publishedRemainingCurrent,
    publishedRemainingAtBaseline:doc.baselinePublishedRemainder,
    citationDebtRemainingAtBaseline:doc.baselineCitationDebtRemainder,
    publishedRemainingDeltaSinceBaseline:publishedRemainingCurrent-doc.baselinePublishedRemainder,
    promotedSinceObservation:promoted,
    revertedSinceObservation:reverted,
    publicationStateDeltaCount:deltas.length,
    publicationStateDeltas:deltas,

    clinicalApprovals:0,productionChanges:0,
  };
}
export async function run(out=OUTPUT) {
  const ledger=JSON.parse(fs.readFileSync(BASE,"utf8"));
  const client=new Client(parseDevConnection(process.env.TIGER_AUTOMATION_DEV_URL));
  await client.connect();
  try {
    await client.query("BEGIN READ ONLY");
    await client.query("SET LOCAL statement_timeout='12000ms'");
    const query=`SELECT DISTINCT p.source_id,p.target_id,p.publication_state,p.nexus_classification
      FROM ${SCHEMA}.pathway_reviews p JOIN ${SCHEMA}.runs r ON r.run_id=p.run_id
      WHERE r.source_ledger_id=$1
      ORDER BY p.source_id,p.target_id,p.publication_state,p.nexus_classification`;
    const times=[];
    let result;
    for (let i=0;i<3;i++) {
      const start=performance.now();
      result=await client.query(query,[ledger.runId]);
      times.push(Number((performance.now()-start).toFixed(2)));
    }
    times.sort((a,b)=>a-b);
    const coverage=tallyCoverage(ledger,result.rows);
    const aggregate=await client.query(
      `SELECT COUNT(DISTINCT r.run_id)::int AS runs, COUNT(*)::int AS pathway_rows,
      (SELECT COUNT(*)::int FROM ${SCHEMA}.pubmed_articles pa
       JOIN ${SCHEMA}.runs rr ON rr.run_id=pa.run_id
       WHERE rr.source_ledger_id=$1) AS article_rows
       FROM ${SCHEMA}.runs r JOIN ${SCHEMA}.pathway_reviews p ON p.run_id=r.run_id
       WHERE r.source_ledger_id=$1`,[ledger.runId]);
    // coverage.json is appended verbatim to $GITHUB_STEP_SUMMARY by the workflow,
    // so keep it readable: the complete observed-versus-current delta list goes to
    // its own sibling artifact and only a bounded sample is inlined here.
    const fullDeltas=coverage.publicationStateDeltas;
    const inlineDeltas=fullDeltas.slice(0,MAX_INLINE_DELTAS);
    const deltasFile=path.join(path.dirname(out),"publication-state-deltas.json");
    fs.writeFileSync(deltasFile,JSON.stringify({
      campaignVersion:SCOPE.doc.campaignVersion,
      scopeManifestBaselineCommit:SCOPE.doc.baselineCommit,
      sourceLedgerId:ledger.runId,
      note:"Append-only observation-time state from scf_autonomous_evidence_dev.pathway_reviews "+
        "versus the current Git ledger. Neither side is wrong: the DEV rows are historical "+
        "truth as of their own observed_at, and the ledger is current truth. Rows are never "+
        "expected to mutate retroactively.",
      promotedSinceObservation:coverage.promotedSinceObservation,
      revertedSinceObservation:coverage.revertedSinceObservation,
      deltaCount:fullDeltas.length,
      deltas:fullDeltas,
      clinicalApproval:"NOT_GRANTED",
    },null,2)+"\n",{mode:0o600});
    const report={...coverage,
      publicationStateDeltas:inlineDeltas,
      publicationStateDeltasTruncated:fullDeltas.length>inlineDeltas.length,
      publicationStateDeltasFullArtifact:path.basename(deltasFile),
      runs:aggregate.rows[0].runs,
      totalStoredPathwayObservations:aggregate.rows[0].pathway_rows,
      totalStoredPubMedObservations:aggregate.rows[0].article_rows,
      devQueryRoundTripMedianMs:times[1],devQueryRoundTripMaxMs:times[2],
      environment:"DEV",sourceLedgerId:ledger.runId,
      caveat:"Research-collection coverage, not verified support, causation or VA nexus"};
    await client.query("ROLLBACK");
    fs.writeFileSync(out,JSON.stringify(report,null,2)+"\n",{mode:0o600});
    return report;
  } finally {
    await client.query("ROLLBACK").catch(()=>undefined);
    await client.end().catch(()=>undefined);
  }
}
if(process.argv[1]?.endsWith("expanded-evidence-coverage.mjs")) {
  run().then(result=>console.log(JSON.stringify(result))).catch(()=>{
    console.error("DEV research coverage failed; no credentials disclosed");
    process.exitCode=1;
  });
}
