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
const SCOPE_DIR=path.join(REPO,"docs","campaign-scope");
const CAMPAIGN="expanded-evidence-remainder";

/**
 * Load the committed, versioned campaign scope expectation.
 *
 * Mirrors `load_active_scope()` in `expanded_evidence_campaign.py`; the two must
 * stay in step because they read the same reviewed files. Scope expectations
 * live in Git, never in the ephemeral ledger this workflow also generates, so
 * the check compares a runtime observation against a reviewed expectation
 * rather than circularly against itself. See
 * `docs/campaign-scope/DECISION-RECORD.md`.
 */
export function loadActiveScope(scopeDir=SCOPE_DIR,repo=REPO) {
  const files=fs.readdirSync(scopeDir).filter(n=>/^expanded-evidence-v\d+\.json$/.test(n)).sort();
  assert.ok(files.length>0,`No committed campaign scope manifest under ${path.relative(repo,scopeDir)}`);
  const manifests=files.map(name=>{
    const doc=JSON.parse(fs.readFileSync(path.join(scopeDir,name),"utf8"));
    assert.equal(doc.formatVersion,1,`Unrecognized campaign scope manifest: ${name}`);
    assert.equal(doc.campaign,CAMPAIGN,`Unrecognized campaign scope manifest: ${name}`);
    for (const required of ["manifestVersion","status","immutableInvariants","expectedTallies","baselineCommit"]) {
      assert.ok(required in doc,`Campaign scope manifest missing ${required}: ${name}`);
    }
    doc._path=path.relative(repo,path.join(scopeDir,name));
    return doc;
  });
  const versions=manifests.map(m=>m.manifestVersion).sort((a,b)=>a-b);
  assert.deepEqual(versions,versions.map((_,i)=>i+1),"Campaign scope manifest versions are not contiguous from 1");
  const active=manifests.filter(m=>m.status==="ACTIVE");
  assert.equal(active.length,1,`Expected exactly one ACTIVE campaign scope manifest, found ${active.length}`);
  const current=active[0];
  assert.equal(current.manifestVersion,Math.max(...versions),"ACTIVE campaign scope manifest is not the highest version");
  for (const m of manifests) {
    if (m===current) continue;
    assert.equal(m.status,"SUPERSEDED",`Superseded manifest lacks status: ${m._path}`);
    assert.ok(Number.isInteger(m.supersededBy),`Superseded manifest lacks supersededBy: ${m._path}`);
    assert.deepEqual(m.immutableInvariants,current.immutableInvariants,
      `Immutable invariants changed between manifest versions: ${m._path}`);
  }
  const inv=current.immutableInvariants;
  assert.equal((inv.batchCount-1)*inv.batchSize+inv.finalBatchSize,inv.remainderCount,
    "Campaign batch geometry is not self-consistent");
  assert.equal(inv.initialDirectional+inv.remainderCount,inv.totalPathways,
    "Initial scope plus remainder does not equal the authored inventory");
  const edgeDoc=JSON.parse(fs.readFileSync(path.join(repo,inv.initialDirectionalEdgeSet),"utf8"));
  const pairs=edgeDoc.edges.map(e=>[e.sourceId,e.targetId]).sort();
  assert.equal(pairs.length,inv.initialDirectional,
    "Committed initial-directional edge set disagrees with its own count");
  assert.equal(new Set(pairs.map(p=>p.join("|"))).size,pairs.length,
    "Duplicate identity in the committed initial-directional edge set");
  assert.equal(sha(pairs),inv.initialDirectionalSelectionDigest,
    "Committed initial-directional edge set digest mismatch");
  return {manifest:current,invariants:inv,expected:current.expectedTallies,
    initialEdgeIds:new Set(pairs.map(p=>p.join("|")))};
}

export const ACTIVE_SCOPE=loadActiveScope();

export function tallyCoverage(ledger, stored, scope=ACTIVE_SCOPE) {
  const inv=scope.invariants;
  const expected=scope.expected;
  assert.equal(ledger.conditionCount,inv.catalogIdentities);
  assert.equal(ledger.pathwayCount,inv.totalPathways);
  assert.equal(ledger.clinicalApproval,"NOT_GRANTED");
  assert.equal(ledger.pathways.length,inv.totalPathways);
  const known=new Map(ledger.pathways.map(p=>[p.sourceId+"|"+p.targetId,p]));
  assert.equal(known.size,inv.totalPathways);
  const initial=new Set(ledger.pathways.filter(p=>
    ["DIRECT_CAUSATION","AGGRAVATION"].includes(p.nexusClassification) ||
    (p.publicationState==="PUBLISHED" &&
     p.vaNexusProbabilityAlignment==="AT_LEAST_AS_LIKELY_AS_NOT")
  ).map(p=>p.sourceId+"|"+p.targetId));
  assert.equal(initial.size,inv.initialDirectional);
  // Cardinality alone is not the invariant: the identities are.
  assert.deepEqual([...initial].sort(),[...scope.initialEdgeIds].sort(),
    `Initial directional edge identities drifted from the committed invariant ${inv.initialDirectionalEdgeSet}`);
  const covered=new Set();
  let inInitial=0,inRemainder=0,published=0,draft=0,publishedRemainder=0,promotedSinceObservation=0;
  for (const row of stored) {
    const id=row.source_id+"|"+row.target_id;
    const original=known.get(id);
    assert.ok(original,"DB pathway absent from committed source ledger");
    assert.ok(["DRAFT","PUBLISHED"].includes(row.publication_state),
      `Stored pathway row has an unrecognized publication_state for ${id}`);
    // `pathway_reviews` is append-only and retains observation-time state. A row
    // that recorded DRAFT before a later verified promotion was truthful as of
    // its own `observed_at`, so DRAFT -> PUBLISHED is expected history, not a
    // contradiction. Publication is monotonic in this project, so only a
    // PUBLISHED -> DRAFT reversal is a real regression worth failing on.
    assert.ok(
      row.publication_state===original.publicationState ||
        (row.publication_state==="DRAFT" && original.publicationState==="PUBLISHED"),
      `Publication state regressed for ${id}: stored ${row.publication_state}, ledger ${original.publicationState}`,
    );
    if(row.publication_state==="DRAFT"&&original.publicationState==="PUBLISHED") promotedSinceObservation++;
    assert.equal(row.nexus_classification,original.nexusClassification,
      `Nexus classification changed for ${id}, which would silently re-scope the campaign`);
    assert.ok(!covered.has(id),"Duplicate pathway returned by distinct coverage query");
    covered.add(id);
    // Counters are keyed to the current ledger so numerators and the manifest's
    // denominators share one basis; the historical delta is reported, not hidden.
    if(original.publicationState==="PUBLISHED") published++;
    else draft++;
    if(initial.has(id)) inInitial++;
    else {
      inRemainder++;
      if(original.publicationState==="PUBLISHED") publishedRemainder++;
    }
  }
  return {
    researchCoverageState:"RESEARCH_METADATA_COLLECTED_NOT_CLINICALLY_VERIFIED",
    scopeManifest:scope.manifest._path,
    scopeManifestVersion:scope.manifest.manifestVersion,
    scopeBaselineCommit:scope.manifest.baselineCommit,
    totalAuthored:inv.totalPathways,totalUniqueResearchCovered:covered.size,
    totalResearchPending:inv.totalPathways-covered.size,
    originalDirectionalScope:inv.initialDirectional,originalDirectionalCovered:inInitial,
    remainingScope:inv.remainderCount,remainingResearchCovered:inRemainder,
    remainingResearchPending:inv.remainderCount-inRemainder,
    publishedRemainingScope:expected.publishedRemainder,
    publishedRemainingResearchCovered:publishedRemainder,
    uniquePublishedResearchCovered:published,uniqueDraftResearchCovered:draft,
    promotedSinceObservation,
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
    const report={...coverage,runs:aggregate.rows[0].runs,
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
