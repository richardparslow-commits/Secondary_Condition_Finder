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
/** Research currency never implies clinical approval; every pathway keeps this state. */
const CLINICAL_REVIEW_STATUS="CLINICAL_REVIEW_REQUIRED";
/** coverage.json is appended verbatim to $GITHUB_STEP_SUMMARY, so bound every inline list. */
const MAX_INLINE_DELTAS=25;
const MAX_INLINE_PATHWAYS=25;
/** `runs.source_ledger_id` is a 64-hex ledger digest; the report keys on its first 8 chars. */
const LEDGER_ID_PATTERN=/^[a-f0-9]{64}$/;
const LEDGER_KEY_LENGTH=8;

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

/** Short, human-readable label for a 64-hex `runs.source_ledger_id`. */
export function ledgerKey(sourceLedgerId) {
  return String(sourceLedgerId).slice(0,LEDGER_KEY_LENGTH);
}

/**
 * The evidence fields Tiger DEV actually stores per pathway review row
 * (`scf_autonomous_evidence_dev.pathway_reviews`, written by
 * `tiger-evidence-dev.mjs rows()/compare()`):
 *
 * - `publication_state`    DRAFT | PUBLISHED, CHECK-constrained
 * - `nexus_classification` ASSOCIATION_ONLY | DIRECT_CAUSATION | AGGRAVATION
 * - `review_rules`         the authored review rules that fired, JSONB array
 * - `cited_pmids`          the ACTUAL citation identifiers (sorted PMID array),
 *                          not a count
 * - `discovery_pmids`, `discovery_status`  campaign-collected, not authored
 * - `review_state`         pinned to HUMAN_REVIEW_REQUIRED by a CHECK constraint
 * - `content_hash`         sha256 over the stored row INCLUDING the discovery
 *                          fields, so it is NOT a digest of authored evidence
 *
 * There is no causal-mechanism column, no authored claim text and no authored
 * `content_sha256` column, so mechanisms and claim prose can never be compared
 * against history; the stored authored-claim projection that does exist is the
 * review-rule set. Every gap below fails closed instead of being guessed.
 *
 * Both sides come from the same authored corpus, so the rules line up exactly:
 * `expanded_evidence_campaign.py` builds `review_rules` as
 * `sorted({f["rule"] for f in pathway.findings})` and `cited_pmids` from the
 * pathway's `sourceReferences`.
 *
 * `review_state` is deliberately excluded. The DEV column is pinned to
 * HUMAN_REVIEW_REQUIRED by a CHECK constraint while the ledger records
 * HUMAN_CLINICAL_REVIEW_REQUIRED, so including it would flag all 875 pathways as
 * changed. Discovery output (`discovery_pmids`, `discovery_status`, and therefore
 * `content_hash`) is excluded for the same reason in reverse: it is collected by
 * the campaign rather than authored, so it moves without the pathway changing.
 */
function storedProjection(row) {
  return {
    publicationState:row.publication_state??null,
    nexusClassification:row.nexus_classification??null,
    reviewRules:[...new Set(row.review_rules??[])].sort(),
    /** Actual sorted citation identifiers. Equal counts prove nothing about these. */
    citedPmids:Array.isArray(row.cited_pmids)
      ?[...new Set(row.cited_pmids.map(String))].sort():null,
    /**
     * A stored digest is comparable only if it digests the SAME authored basis
     * the ledger's `contentSha256` digests. The DEV `content_hash` does not
     * (it includes campaign-collected discovery fields), so it is never used.
     */
    evidenceContentDigest:typeof row.content_sha256==="string"?row.content_sha256:null,
  };
}
function ledgerProjection(pathway) {
  /**
   * Citation identifiers only when the ledger record itself carries them
   * (`citationPmids`/`citedPmids`). The committed ledger record exposes only a
   * `pmidCount` plus a whole-record `contentSha256`, so a count-only record
   * cannot prove WHICH citations research was collected against and fails
   * closed instead of trusting equal counts.
   */
  const identifiers=pathway.citationPmids??pathway.citedPmids??null;
  return {
    publicationState:pathway.publicationState??null,
    nexusClassification:pathway.nexusClassification??null,
    reviewRules:[...new Set((pathway.findings??[]).map(f=>f.rule))].sort(),
    citedPmids:Array.isArray(identifiers)
      ?[...new Set(identifiers.map(String))].sort():null,
    evidenceContentDigest:typeof pathway.contentSha256==="string"?pathway.contentSha256:null,
  };
}
/**
 * Which authored attributes of one stored observation cannot be PROVEN equal to
 * the current ledger. Every reason forces RESEARCH_REFRESH_REQUIRED:
 * - REVIEW_RULES: the stored rules differ from the ledger's current findings.
 * - CITATION_IDENTIFIERS: both sides carry identifiers and they differ. Equal
 *   counts with different identifiers are a refresh, never a carry-forward.
 * - EVIDENCE_CONTENT_DIGEST: both sides carry a digest of the same authored
 *   basis and the digests differ.
 * - HISTORICAL_EQUIVALENCE_UNVERIFIABLE: a stored field exists whose content
 *   cannot be proven equivalent from what history kept - identifier-bearing
 *   rows against a count-only ledger record, or a ledger digest with no
 *   comparable stored digest. Fail closed rather than guess equivalence.
 *
 * Nexus classification never reaches here (it hard-fails first), and
 * publication state is decided by the status logic because the tolerated
 * cross-ledger DRAFT -> PUBLISHED promotion is its own classification.
 */
const EQUIVALENCE_REASON_CODES=["REVIEW_RULES","CITATION_IDENTIFIERS",
  "EVIDENCE_CONTENT_DIGEST","HISTORICAL_EQUIVALENCE_UNVERIFIABLE"];
function equivalenceReasons(stored,current) {
  const reasons=[];
  if(stored.reviewRules.join("\u0000")!==current.reviewRules.join("\u0000"))
    reasons.push("REVIEW_RULES");
  if(stored.citedPmids===null||current.citedPmids===null)
    reasons.push("HISTORICAL_EQUIVALENCE_UNVERIFIABLE");
  else if(stored.citedPmids.join("\u0000")!==current.citedPmids.join("\u0000"))
    reasons.push("CITATION_IDENTIFIERS");
  if(current.evidenceContentDigest!==null&&stored.evidenceContentDigest===null)
    reasons.push("HISTORICAL_EQUIVALENCE_UNVERIFIABLE");
  else if(stored.evidenceContentDigest!==null&&current.evidenceContentDigest!==null&&
    stored.evidenceContentDigest!==current.evidenceContentDigest)
    reasons.push("EVIDENCE_CONTENT_DIGEST");
  return [...new Set(reasons)];
}
/**
 * Observation recency. `inserted_at` arrives from the runs row the observation
 * was inserted under; ISO-8601 strings sort chronologically. Rows with no
 * timestamp tie, and the tie is broken in favour of the observation written
 * against the ACTIVE ledger revision, because same-ledger rows are held to the
 * strictest integrity standard.
 */
function observationTimestamp(row) {
  const raw=row.inserted_at;
  if(raw instanceof Date) return raw.toISOString();
  if(typeof raw==="string"&&raw.trim()) return raw;
  return null;
}
function observationIsNewer(candidate,incumbent) {
  const tc=observationTimestamp(candidate.row),ti=observationTimestamp(incumbent.row);
  if(tc!==ti) {
    if(tc===null) return false;      // an untimestamped observation never beats one
    if(ti===null) return true;
    return tc>ti;
  }
  if(candidate.sameLedger!==incumbent.sameLedger) return candidate.sameLedger;
  return String(candidate.ledgerId)>String(incumbent.ledgerId);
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

  /**
   * ADJUSTMENT 1 — same-ledger integrity.
   *
   * Coverage is reported per source-ledger revision, so every DEV row has to be
   * attributed to the revision it was written against. A row belonging to the
   * ledger this report compares against is a same-snapshot fact and must agree
   * with that ledger exactly. Only a row from a DIFFERENT (older) revision may
   * disagree, and then only monotonically: DRAFT -> PUBLISHED.
   */
  const activeLedgerId=String(ledger.runId??"");
  assert.match(activeLedgerId,LEDGER_ID_PATTERN,
    "Coverage is reported per source ledger, so the ledger must carry a 64-hex runId");

  /** source_ledger_id -> per-revision coverage accumulator. The active one always exists. */
  const buckets=new Map();
  const bucketFor=(ledgerId)=>{
    let bucket=buckets.get(ledgerId);
    if(!bucket) {
      bucket={sourceLedgerId:ledgerId,
        ledgerRole:ledgerId===activeLedgerId?"ACTIVE":"HISTORICAL",
        distinct:new Set(),initialDirectionalCovered:0,remainderCovered:0,
        observedPublished:0,observedDraft:0};
      buckets.set(ledgerId,bucket);
    }
    return bucket;
  };
  const activeBucket=bucketFor(activeLedgerId);
  /** pathwayId -> list of {row, ledgerId, sameLedger, projection}. */
  const observedReviews=new Map();
  const seen=new Set();
  const deltas=[];
  let promoted=0;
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

    // A row that does not name its revision is attributed to the active one, so
    // the strict same-snapshot rule stays the default rather than the exception.
    let ledgerId=activeLedgerId;
    if(row.source_ledger_id!==undefined&&row.source_ledger_id!==null) {
      ledgerId=String(row.source_ledger_id);
      assert.match(ledgerId,LEDGER_ID_PATTERN,
        `DB row for ${id} carries a malformed source_ledger_id: ${JSON.stringify(row.source_ledger_id)}`);
    }
    const sameLedger=ledgerId===activeLedgerId;
    const unique=`${ledgerId}|${id}`;
    assert.ok(!seen.has(unique),"Duplicate pathway returned by distinct coverage query");
    seen.add(unique);

    const observed=row.publication_state;
    const current=original.publicationState;
    if(sameLedger) {
      assert.equal(observed,current,
        `Same-ledger publication_state divergence for ${id}: the DEV row written against `+
        `source_ledger_id ${ledgerId} records ${observed}, and that is the exact ledger `+
        `revision this report compares against, yet the ledger itself says ${current}. `+
        `Rows from the active revision must agree with it exactly; only a monotonic `+
        `DRAFT -> PUBLISHED promotion across DISTINCT ledger revisions is tolerated.`);
    } else if(observed!==current) {
      // Append-only history across ledger revisions. A promotion is the campaign
      // working. A revert withdraws published research and is a human decision,
      // so it fails instead of being quietly recounted.
      assert.ok(observed==="DRAFT"&&current==="PUBLISHED",
        `Publication regression for ${id}: ledger ${ledgerKey(ledgerId)} observed ${observed}, `+
        `the current ledger ${ledgerKey(activeLedgerId)} reports ${current}. Only a monotonic `+
        `DRAFT -> PUBLISHED promotion is tolerated across distinct ledger revisions; a `+
        `PUBLISHED -> DRAFT revert withdraws published research and needs a human decision, `+
        `not a silent recount.`);
      promoted++;
      deltas.push({sourceLedgerId:ledgerId,sourceLedgerIdPrefix:ledgerKey(ledgerId),
        sourceId:row.source_id,targetId:row.target_id,
        observedPublicationState:observed,currentPublicationState:current});
    }

    const bucket=bucketFor(ledgerId);
    bucket.distinct.add(id);
    if(initial.has(id)) bucket.initialDirectionalCovered++; else bucket.remainderCovered++;
    if(observed==="PUBLISHED") bucket.observedPublished++; else bucket.observedDraft++;

    // Collect every observation for the final equivalence check.
    let reviews=observedReviews.get(id);
    if(!reviews) { reviews=[]; observedReviews.set(id,reviews); }
    reviews.push({row,ledgerId,sameLedger,projection:storedProjection(row)});
  }
  // ── CORRECTION 3: carry-forward eligibility, decided per pathway ───────────
  // ── CORRECTION 3: carry-forward eligibility, decided per pathway ───────────
  // A pathway may be observed under several ledger revisions. It is eligible to
  // carry its research forward only when the MOST RECENT VALID REVIEW (by
  // inserted_at, tie→active-ledger) proves the authored evidence matches the
  // current ledger. An older discrepant observation is superseded; a newer
  // discrepant observation requires renewal. Where history cannot PROVE
  // equivalence, fail closed to RESEARCH_REFRESH_REQUIRED.
  const researchEquivalenceStatusCounts={
    CURRENT_LEDGER_RESEARCHED:0,
    CARRY_FORWARD_ELIGIBLE:0,
    PUBLICATION_STATUS_ONLY_CHANGE:0,
    RESEARCH_REFRESH_REQUIRED:0,
    RESEARCH_MISSING:0,
  };
  const changedReasonCounts={REVIEW_RULES:0,CITATION_IDENTIFIERS:0,
    EVIDENCE_CONTENT_DIGEST:0,HISTORICAL_EQUIVALENCE_UNVERIFIABLE:0};
  const pathwayResearchEquivalenceStatus=new Map();
  for(const id of [...observedReviews.keys()].sort()) {
    const reviews=observedReviews.get(id);
    const current=ledgerProjection(known.get(id));
    const separator=id.indexOf("|");
    const sourceId=id.slice(0,separator);
    const targetId=id.slice(separator+1);

    // Pick the most recent valid review by timestamp, tie→active ledger.
    let best=reviews[0];
    for(const r of reviews.slice(1)) if(observationIsNewer(r,best)) best=r;

    const reasons=equivalenceReasons(best.projection,current);
    let status;
    if(reasons.length===0) {
      // The most recent review matches on all comparable authored fields.
      if(best.sameLedger) {
        status="CURRENT_LEDGER_RESEARCHED";
      } else if(best.row.publication_state!==current.publicationState) {
        status="PUBLICATION_STATUS_ONLY_CHANGE";
      } else {
        status="CARRY_FORWARD_ELIGIBLE";
      }
    } else {
      status="RESEARCH_REFRESH_REQUIRED";
      for(const reason of reasons) changedReasonCounts[reason]++;
    }
    researchEquivalenceStatusCounts[status]++;
    pathwayResearchEquivalenceStatus.set(id,{sourceId,targetId,status,
      reasons:[...reasons].sort(),driftedLedgers:[...new Set(reviews.map(r=>r.ledgerId))].sort().map(ledgerKey),
      newestLedgerId:best.ledgerId,newestLedgerIdPrefix:ledgerKey(best.ledgerId)});
  }
  // Pathways in the manifest but never observed at all.
  const allManifestIds=new Set([...scope.initialIds,...scope.remainderIds]);
  for(const id of allManifestIds) {
    if(!observedReviews.has(id)) {
      researchEquivalenceStatusCounts.RESEARCH_MISSING++;
      pathwayResearchEquivalenceStatus.set(id,{sourceId:id.split("|")[0],targetId:id.split("|")[1],
        status:"RESEARCH_MISSING",reasons:[],driftedLedgers:[],newestLedgerId:null,newestLedgerIdPrefix:null});
    }
  }
  assert.equal(
    [...pathwayResearchEquivalenceStatus.values()].filter(p=>p.status!==undefined).length,
    allManifestIds.size,
    "Research-equivalence classification must account for every manifest pathway exactly once");

  // Per-revision coverage, keyed by ledger so a historical 875/875 can never be
  // read as progress against the active revision's 48/875.
  const currentLedgerCoverage={};
  const historicalLedgerCoverage={};
  for(const bucket of [...buckets.values()].sort((a,b)=>
    a.sourceLedgerId<b.sourceLedgerId?-1:a.sourceLedgerId>b.sourceLedgerId?1:0)) {
    const entry={
      sourceLedgerId:bucket.sourceLedgerId,
      sourceLedgerIdPrefix:ledgerKey(bucket.sourceLedgerId),
      ledgerRole:bucket.ledgerRole,
      distinctPathwaysCovered:bucket.distinct.size,
      totalAuthored:doc.totalPathways,
      coverageRatio:`${bucket.distinct.size}/${doc.totalPathways}`,
      initialDirectionalCovered:bucket.initialDirectionalCovered,
      initialDirectionalScope:doc.initialDirectionalCount,
      remainderCovered:bucket.remainderCovered,
      remainderScope:doc.remainderCount,
      remainingResearchPending:doc.remainderCount-bucket.remainderCovered,
      observedPublished:bucket.observedPublished,
      observedDraft:bucket.observedDraft,
    };
    const group=bucket.ledgerRole==="ACTIVE"?currentLedgerCoverage:historicalLedgerCoverage;
    const key=entry.sourceLedgerIdPrefix;
    assert.ok(!(key in group)||group[key].sourceLedgerId===entry.sourceLedgerId,
      `Two distinct source ledgers collide on the ${LEDGER_KEY_LENGTH}-character report key ${key}`);
    group[key]=entry;
  }

  // The flat counters below stay scoped to the ACTIVE ledger, exactly as they were
  // when the query filtered on it. Same-ledger integrity forces observed to equal
  // current there, so both bases are derived from the ledger and agree.
  let inInitial=0,inRemainder=0,activePublished=0,activePublishedRemainder=0;
  for(const id of activeBucket.distinct) {
    const isInitial=initial.has(id);
    if(isInitial) inInitial++; else inRemainder++;
    if(known.get(id).publicationState==="PUBLISHED") {
      activePublished++;
      if(!isInitial) activePublishedRemainder++;
    }
  }

  return {
    researchCoverageState:"RESEARCH_METADATA_COLLECTED_NOT_CLINICALLY_VERIFIED",
    campaignVersion:doc.campaignVersion,
    scopeManifestBaselineCommit:doc.baselineCommit,
    scopeMembershipParity:"VERIFIED",
    // ── The five measures, deliberately never merged into a single number ────
    activeSourceLedgerId:activeLedgerId,
    activeSourceLedgerIdPrefix:ledgerKey(activeLedgerId),
    historicalSourceLedgerCount:Object.keys(historicalLedgerCoverage).length,
    measureDefinitions:{
      historicalLedgerCoverage:"Distinct pathways researched under each PRIOR source-ledger "+
        "revision. Provenance only - never add it to currentLedgerCoverage.",
      currentLedgerCoverage:"Distinct pathways researched under the ACTIVE source-ledger "+
        "revision. This is the only live campaign-progress number.",
      researchEquivalenceStatus:"Five-way classification of research currency vs current ledger. "+
        "CURRENT_LEDGER_RESEARCHED: newest review written against the active ledger and matches. "+
        "CARRY_FORWARD_ELIGIBLE: newest review from an older ledger matches on all comparable authored fields. "+
        "PUBLICATION_STATUS_ONLY_CHANGE: matches on all authored fields but publication state moved DRAFT->PUBLISHED across ledger revisions. "+
        "RESEARCH_REFRESH_REQUIRED: the most recent review cannot be PROVEN equivalent on review rules, citation identifiers, or evidence digest. "+
        "RESEARCH_MISSING: pathway in manifest but never observed in DEV.",
      qualifiedClinicalApprovalStatus:"Clinical approval state, kept distinct from "+
        "research-metadata coverage. Coverage never grants approval.",
    },
    historicalLedgerCoverage,
    currentLedgerCoverage,
    researchEquivalenceStatus:{
      counts:researchEquivalenceStatusCounts,
      basis:"Decided by the most recent valid review per pathway (inserted_at, tie→active-ledger). "+
        "Equal citation counts with DIFFERENT identifiers -> RESEARCH_REFRESH_REQUIRED. "+
        "Older discrepant observation superseded by newer valid review -> resolved. "+
        "Publication status DRAFT->PUBLISHED with identical evidence identifiers/digest -> PUBLICATION_STATUS_ONLY_CHANGE. "+
        "Same-ledger publication_state conflict -> hard FAIL before classification. "+
        "Unexpected pathway membership add/remove/swap -> hard FAIL before classification. "+
        "Where stored historical fields cannot prove content equivalence -> RESEARCH_REFRESH_REQUIRED with HISTORICAL_EQUIVALENCE_UNVERIFIABLE.",
      pathways:[...pathwayResearchEquivalenceStatus.values()].slice(0,MAX_INLINE_PATHWAYS),
      truncated:pathwayResearchEquivalenceStatus.size>MAX_INLINE_PATHWAYS,
    },
    researchEquivalenceDetailAll:[...pathwayResearchEquivalenceStatus.values()],
    changedReasonCounts,
    qualifiedClinicalApprovalStatus:{
      status:"NOT_GRANTED",
      automatedMedicalApprovals:0,
      clinicalApprovals:0,
      productionChanges:0,
      basis:"No automated step in this campaign may grant clinical approval, assert a VA "+
        "nexus or publish to Production. Everything above is research-metadata coverage.",
    },
    clinicalReviewStatus:{
      status:CLINICAL_REVIEW_STATUS,
      basis:"Research metadata status never implies clinical approval. Every pathway remains CLINICAL_REVIEW_REQUIRED regardless of researchEquivalenceStatus.",
    },
    pathwaysWithAnyStoredResearch:observedReviews.size,

    // ── Active-ledger flat counters, retained for the existing artifact schema ─
    totalAuthored:doc.totalPathways,totalUniqueResearchCovered:activeBucket.distinct.size,
    totalResearchPending:doc.totalPathways-activeBucket.distinct.size,
    originalDirectionalScope:doc.initialDirectionalCount,originalDirectionalCovered:inInitial,
    remainingScope:doc.remainderCount,remainingResearchCovered:inRemainder,
    remainingResearchPending:doc.remainderCount-inRemainder,

    observedPublishedResearchCovered:activePublished,
    observedDraftResearchCovered:activeBucket.distinct.size-activePublished,
    observedPublishedRemainingCovered:activePublishedRemainder,
    currentPublishedResearchCovered:activePublished,
    currentDraftResearchCovered:activeBucket.distinct.size-activePublished,
    currentPublishedRemainingCovered:activePublishedRemainder,
    currentDraftRemainingCovered:inRemainder-activePublishedRemainder,

    // Ledger-wide, over the whole remainder, so these are directly comparable to
    // the manifest baseline regardless of how much DEV coverage exists.
    publishedRemainingCurrent,
    draftRemainingCurrent:doc.remainderCount-publishedRemainingCurrent,
    publishedRemainingAtBaseline:doc.baselinePublishedRemainder,
    citationDebtRemainingAtBaseline:doc.baselineCitationDebtRemainder,
    publishedRemainingDeltaSinceBaseline:publishedRemainingCurrent-doc.baselinePublishedRemainder,
    // Cross-ledger DRAFT -> PUBLISHED promotions only. A same-ledger mismatch and a
    // PUBLISHED -> DRAFT revert are both hard failures now, so the revert counter
    // can never advance; the key is retained for artifact-schema stability.
    promotedSinceObservation:promoted,
    revertedSinceObservation:0,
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
    // Every ledger revision, not just the active one. The report has to separate
    // historical coverage from current coverage instead of conflating them, and
    // same-ledger integrity can only be enforced if each row names the revision it
    // was written against. DISTINCT ON keeps one observation per (ledger, pathway) -
    // the most recently inserted - so a replayed batch cannot masquerade as a
    // duplicate pathway. Still read-only and still bounded by the statement timeout.
    const query=`SELECT DISTINCT ON (r.source_ledger_id,p.source_id,p.target_id)
        r.source_ledger_id,r.inserted_at,p.source_id,p.target_id,p.publication_state,
        p.nexus_classification,p.review_rules,p.cited_pmids
      FROM ${SCHEMA}.pathway_reviews p JOIN ${SCHEMA}.runs r ON r.run_id=p.run_id
      ORDER BY r.source_ledger_id,p.source_id,p.target_id,r.inserted_at DESC,p.run_id DESC`;
    const times=[];
    let result;
    for (let i=0;i<3;i++) {
      const start=performance.now();
      result=await client.query(query);
      times.push(Number((performance.now()-start).toFixed(2)));
    }
    times.sort((a,b)=>a-b);
    const coverage=tallyCoverage(ledger,result.rows);
    // Per-revision DEV volume, so each ledger's coverage entry can show how many
    // runs and rows stand behind it instead of implying one pooled total.
    const perLedger=await client.query(
      `SELECT r.source_ledger_id,COUNT(DISTINCT r.run_id)::int AS runs,
              COUNT(*)::int AS pathway_rows
         FROM ${SCHEMA}.runs r JOIN ${SCHEMA}.pathway_reviews p ON p.run_id=r.run_id
        GROUP BY r.source_ledger_id`);
    const perLedgerArticles=await client.query(
      `SELECT r.source_ledger_id,COUNT(*)::int AS article_rows
         FROM ${SCHEMA}.pubmed_articles pa JOIN ${SCHEMA}.runs r ON r.run_id=pa.run_id
        GROUP BY r.source_ledger_id`);
    const dbStats=new Map();
    for(const row of perLedger.rows) {
      dbStats.set(row.source_ledger_id,{runs:row.runs,pathwayRows:row.pathway_rows,articleRows:0});
    }
    for(const row of perLedgerArticles.rows) {
      const entry=dbStats.get(row.source_ledger_id)??{runs:0,pathwayRows:0,articleRows:0};
      entry.articleRows=row.article_rows;
      dbStats.set(row.source_ledger_id,entry);
    }
    for(const group of [coverage.historicalLedgerCoverage,coverage.currentLedgerCoverage]) {
      for(const entry of Object.values(group)) {
        const stats=dbStats.get(entry.sourceLedgerId)??{runs:0,pathwayRows:0,articleRows:0};
        entry.devRuns=stats.runs;
        entry.storedPathwayRows=stats.pathwayRows;
        entry.storedPubMedRows=stats.articleRows;
      }
    }
    const activeStats=dbStats.get(ledger.runId)??{runs:0,pathwayRows:0,articleRows:0};
    // coverage.json is appended verbatim to $GITHUB_STEP_SUMMARY by the workflow,
    // so keep it readable: the complete promotion and carry-forward lists go to
    // their own sibling artifacts and only bounded samples are inlined here.
    const fullDeltas=coverage.publicationStateDeltas;
    const inlineDeltas=fullDeltas.slice(0,MAX_INLINE_DELTAS);
    const deltasFile=path.join(path.dirname(out),"publication-state-deltas.json");
    const historicalLedgerIds=Object.values(coverage.historicalLedgerCoverage)
      .map(entry=>entry.sourceLedgerId).sort();
    fs.writeFileSync(deltasFile,JSON.stringify({
      campaignVersion:SCOPE.doc.campaignVersion,
      scopeManifestBaselineCommit:SCOPE.doc.baselineCommit,
      activeSourceLedgerId:ledger.runId,
      historicalSourceLedgerIds:historicalLedgerIds,
      note:"Cross-ledger DRAFT -> PUBLISHED promotions only. A row written against the active "+
        "source_ledger_id must match that ledger exactly and fails the run if it does not, and a "+
        "PUBLISHED -> DRAFT revert fails the run too, so neither can appear here. Historical rows "+
        "stay append-only truth as of their own observed_at.",
      promotedSinceObservation:coverage.promotedSinceObservation,
      revertedSinceObservation:coverage.revertedSinceObservation,
      deltaCount:fullDeltas.length,
      deltas:fullDeltas,
      clinicalApproval:"NOT_GRANTED",
    },null,2)+"\n",{mode:0o600});
    const carryFile=path.join(path.dirname(out),"research-equivalence-classification.json");
    fs.writeFileSync(carryFile,JSON.stringify({
      campaignVersion:SCOPE.doc.campaignVersion,
      scopeManifestBaselineCommit:SCOPE.doc.baselineCommit,
      activeSourceLedgerId:ledger.runId,
      historicalSourceLedgerIds:historicalLedgerIds,
      note:"Complete five-way research-equivalence classification. coverage.json and the step summary inline "+
        "only a bounded sample of each list, so this artifact is the authoritative copy.",
      researchEquivalenceStatusCounts:coverage.researchEquivalenceStatus.counts,
      researchEquivalenceDetail:coverage.researchEquivalenceDetailAll,
      changedReasonCounts:coverage.changedReasonCounts,
      clinicalApproval:"NOT_GRANTED",
    },null,2)+"\n",{mode:0o600});
    const report={...coverage,
      publicationStateDeltas:inlineDeltas,
      publicationStateDeltasTruncated:fullDeltas.length>inlineDeltas.length,
      publicationStateDeltasFullArtifact:path.basename(deltasFile),
      researchEquivalenceClassificationFullArtifact:path.basename(carryFile),
      runs:activeStats.runs,
      totalStoredPathwayObservations:activeStats.pathwayRows,
      totalStoredPubMedObservations:activeStats.articleRows,
      devQueryRoundTripMedianMs:times[1],devQueryRoundTripMaxMs:times[2],
      environment:"DEV",sourceLedgerId:ledger.runId,
      caveat:"Research-collection coverage, not verified support, causation or VA nexus"};
    // The five measures stay at the top of coverage.json; the unbounded lists do not.
    delete report.researchEquivalenceDetailAll;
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
