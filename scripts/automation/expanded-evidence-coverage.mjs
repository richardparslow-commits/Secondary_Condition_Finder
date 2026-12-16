#!/usr/bin/env node
/** Independent read-only Tiger DEV research-coverage report, never clinical approval. */
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import { execFileSync, spawnSync } from "node:child_process";
import { Client } from "pg";
import { createHash } from "node:crypto";
import { parseDevConnection, sha, canonical } from "./tiger-evidence-dev.mjs";

const SCHEMA="scf_autonomous_evidence_dev";
const BASE="/tmp/scf-clinical-review-batch1/clinical-review-ledger.json";
const OUTPUT="/tmp/scf-autonomous-expanded-evidence/coverage.json";
const REPO=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..","..");
const MANIFEST=path.join(REPO,"scripts","automation","manifests","expanded-evidence-campaign-v1.json");
const VALID_STATES=["DRAFT","PUBLISHED"];
/** Research currency never implies clinical approval; every pathway keeps this state. */
const CLINICAL_REVIEW_STATUS="CLINICAL_REVIEW_REQUIRED";
/** The five research-equivalence states, and the safeguards each one must carry. */
export const RESEARCH_EQUIVALENCE_STATUSES=["CURRENT_LEDGER_RESEARCHED","CARRY_FORWARD_ELIGIBLE",
  "PUBLICATION_STATUS_ONLY_CHANGE","RESEARCH_REFRESH_REQUIRED","RESEARCH_MISSING"];
const CLINICAL_SAFEGUARD_FIELDS=["clinicalReviewStatus","clinicalApproval","automatedMedicalApprovals"];
/**
 * The ONLY constructor allowed for a research-equivalence detail record.
 *
 * SCF-P1-RESEARCH-003 — why this exists: the `RESEARCH_MISSING` branch used to build its
 * record inline, and that inline shape omitted `clinicalReviewStatus`, `clinicalApproval` and
 * `automatedMedicalApprovals`. Any pathway never observed in DEV — which is every pathway in a
 * zero-observation run and every remainder pathway in a partial run — therefore carried
 * `undefined` clinical safeguards in the artifact, while observed pathways carried them. One
 * shape per classification means the safeguard trio cannot be forgotten by a new branch: it is
 * appended here, after the classification-specific fields, and `tallyCoverage` asserts the
 * trio on every record before anything is written.
 */
function researchEquivalenceRecord({sourceId,targetId,status,reasons,driftedLedgers,
  newestLedgerId,newestLedgerIdPrefix,observations}) {
  assert.ok(RESEARCH_EQUIVALENCE_STATUSES.includes(status),
    `Unknown researchEquivalenceStatus: ${JSON.stringify(status)}`);
  return {sourceId,targetId,status,
    reasons:[...reasons??[]].sort(),
    driftedLedgers:[...driftedLedgers??[]],
    newestLedgerId:newestLedgerId??null,
    newestLedgerIdPrefix:newestLedgerIdPrefix??null,
    // Observation data stays nested under `observations`: the classification fields above are
    // the record's identity, and every observed-vs-current comparison (including
    // `observations.historicalProof`) belongs to the observation side, not to the record.
    observations:{...observations??{}},
    clinicalReviewStatus:CLINICAL_REVIEW_STATUS,
    clinicalApproval:"NOT_GRANTED",
    automatedMedicalApprovals:0};
}
/** coverage.json is appended verbatim to $GITHUB_STEP_SUMMARY, so bound every inline list. */
const MAX_INLINE_DELTAS=25;
const MAX_INLINE_PATHWAYS=25;
/** `runs.source_ledger_id` is a 64-hex ledger digest; the report keys on its first 8 chars. */
const LEDGER_ID_PATTERN=/^[a-f0-9]{64}$/;
const LEDGER_KEY_LENGTH=8;
/** The exact citation-identifier regex the ledger and both research campaigns use. */
const PMID_PATTERN=/(?:PMID[:\s]*|pubmed\.ncbi\.nlm\.nih\.gov\/)(\d{4,9})/gi;
/** The authored-evidence basis both the stored row and the current ledger projection carry. */
const evidenceFingerprint=(sourceId,targetId,nexus,rules,pmids)=>{
  if(!Array.isArray(pmids)) return null;
  return sha({sourceId,targetId,nexusClassification:nexus,
    reviewRules:[...new Set(rules??[])].sort(),citedPmids:[...new Set(pmids.map(String))].sort()});
};
/** A digest over the authored ledger projection with publication state removed. */
const authoredContentDigest=(projection)=>{
  if(!projection||typeof projection!=="object") return null;
  const rest={...projection};
  delete rest.publicationState;
  delete rest.contentSha256;
  return sha(rest);
};
const fileSha=(file)=>createHash("sha256").update(fs.readFileSync(file)).digest("hex");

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
 * There is no causal-mechanism column and no authored `content_sha256` column,
 * so the stored authored-claim projection is the review-rule set plus the
 * identifier set plus the nexus classification. Both sides come from the same
 * authored corpus, so the rules line up exactly: `expanded_evidence_campaign.py`
 * builds `review_rules` as `sorted({f["rule"] for f in pathway.findings})` and
 * `cited_pmids` from the pathway's `sourceReferences`.
 *
 * `content_hash` is recomputed over the row's own columns when present so an
 * altered DEV row fails closed instead of being classified.
 */
function storedProjection(row) {
  const hasDiscovery=Array.isArray(row.discovery_pmids)&&typeof row.discovery_status==="string"&&
    typeof row.review_state==="string";
  let contentHashIntegrity="NOT_STORED";
  if(typeof row.content_hash==="string"){
    contentHashIntegrity=hasDiscovery&&sha({
      source_id:row.source_id,target_id:row.target_id,
      publication_state:row.publication_state,nexus_classification:row.nexus_classification,
      cited_pmids:row.cited_pmids,review_rules:row.review_rules,
      discovery_pmids:row.discovery_pmids,discovery_status:row.discovery_status,
      review_state:row.review_state,
    })===row.content_hash?"VERIFIED":"MISMATCH";
  }
  const pmids=Array.isArray(row.cited_pmids)?[...new Set(row.cited_pmids.map(String))].sort():null;
  return {
    publicationState:row.publication_state??null,
    nexusClassification:row.nexus_classification??null,
    reviewRules:[...new Set(row.review_rules??[])].sort(),
    citedPmids:pmids,
    contentHashIntegrity,
    hasStoredDigest:typeof row.content_sha256==="string",
    authoredEvidenceDigest:evidenceFingerprint(row.source_id,row.target_id,
      row.nexus_classification,row.review_rules,pmids),
  };
}
/** Reconstruct the ledger-projection shape (camelCase) a staged row digests. */
function storedLedgerProjection(row) {
  if(typeof row.content_sha256!=="string") return null;
  return {
    sourceId:row.source_id,targetId:row.target_id,rank:row.rank,
    publicationState:row.publication_state,nexusClassification:row.nexus_classification,
    vaNexusProbabilityAlignment:row.probability,citationCount:row.citation_count,
    declaredVerified:row.declared_verified,clinicalRefCount:row.clinical_ref_count,
    clinicalDeclaredVerified:row.clinical_declared_verified,pmidCount:row.pmid_count,
    findings:row.findings,reviewState:row.review_state,clinicalApproval:row.clinical_approval,
    contentSha256:row.content_sha256,
  };
}
/** The current-side ledger projection, with identifiers and claim digest supplied from the KB. */
function ledgerProjection(pathway, authored) {
  const identifiers=Array.isArray(authored?.citationPmids)?authored.citationPmids:null;
  const projection={
    sourceId:pathway.sourceId,targetId:pathway.targetId,rank:pathway.rank,
    publicationState:pathway.publicationState??null,
    nexusClassification:pathway.nexusClassification??null,
    vaNexusProbabilityAlignment:pathway.vaNexusProbabilityAlignment,
    citationCount:pathway.citationCount,declaredVerified:pathway.declaredVerified,
    clinicalRefCount:pathway.clinicalRefCount,clinicalDeclaredVerified:pathway.clinicalDeclaredVerified,
    pmidCount:pathway.pmidCount,findings:pathway.findings,reviewState:pathway.reviewState,
    clinicalApproval:pathway.clinicalApproval,
  };
  return {
    publicationState:projection.publicationState,
    nexusClassification:projection.nexusClassification,
    reviewRules:[...new Set((pathway.findings??[]).map((f)=>f.rule))].sort(),
    citedPmids:identifiers,
    authoredClaimDigest:authored?.claimDigest??null,
    authoredClaimTextDigest:authored?.claimTextDigest??null,
    authoredMechanismDigest:authored?.mechanismDigest??null,
    contentSha256:typeof pathway.contentSha256==="string"?pathway.contentSha256:null,
    projection,
    authoredEvidenceDigest:evidenceFingerprint(pathway.sourceId,pathway.targetId,
      projection.nexusClassification,projection.reviewRules,identifiers),
  };
}
/**
 * Which authored attributes of one stored observation cannot be PROVEN equal to
 * the current ledger. Every reason forces RESEARCH_REFRESH_REQUIRED:
 * - REVIEW_RULES: the stored rules differ from the ledger's current findings.
 * - CITATION_IDENTIFIERS: both sides carry identifiers and they differ. Equal
 *   counts with different identifiers are a refresh, never a carry-forward.
 * - EVIDENCE_CONTENT_DIGEST: both sides carry a comparable authored digest
 *   (a `content_sha256` on the row plus the ledger's `contentSha256`) and the
 *   publication-state-stripped digests differ. The DEV
 *   `pathway_reviews.content_hash` is deliberately NOT used: it digests the
 *   row including campaign-collected discovery fields, and the staged
 *   `scf_clinical_review_dev.pathways.content_sha256` — while joinable on
 *   `scf_autonomous_evidence_dev.runs.source_ledger_id = runs.run_id` and
 *   verifiably derived from the ledger projection — INCLUDES
 *   `publication_state` in its digest basis and is not readable by the
 *   least-privilege `scf_evidence_ci_writer` role this report runs as, so it
 *   can never be the comparison basis here.
 * - HISTORICAL_EQUIVALENCE_UNVERIFIABLE: one side carries identifiers and the
 *   other carries none, or a stored digest exists with no comparable current
 *   basis, or no historical basis for that source-ledger revision could be
 *   PROVEN at all. Fail closed rather than guess equivalence.
 * - MEDICAL_CLAIM / MEDICAL_MECHANISM: a PROVEN historical corpus (reconstructed
 *   from the recorded `source_commit`, or supplied as an equivalent reconstruction)
 *   carries a different claim text, or a different causal mechanism, for this
 *   pathway than the current KB does. Identical citation identifiers with a moved
 *   claim or a moved mechanism are still a refresh.
 * - HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT: the pinned historical claim
 *   manifest and an independently reconstructed revision BOTH describe this
 *   ledger revision and disagree. That is not a research finding, it is a
 *   provenance failure, so it fails closed too.
 *
 * Nexus classification never reaches here (it hard-fails first), and
 * publication state is decided by the status logic because the tolerated
 * cross-ledger DRAFT -> PUBLISHED promotion is its own classification.
 */
export const EQUIVALENCE_REASON_CODES=["REVIEW_RULES","CITATION_IDENTIFIERS",
  "MEDICAL_CLAIM","MEDICAL_MECHANISM","EVIDENCE_CONTENT_DIGEST",
  "HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT","HISTORICAL_EQUIVALENCE_UNVERIFIABLE"];
function equivalenceReasons(stored,current,storedLedger,basis,pathwayId) {
  const reasons=[];
  if(canonical(stored.reviewRules)!==canonical(current.reviewRules))
    reasons.push("REVIEW_RULES");
  if(stored.citedPmids===null||current.citedPmids===null){
    reasons.push("HISTORICAL_EQUIVALENCE_UNVERIFIABLE");
  } else if(canonical(stored.citedPmids)!==canonical(current.citedPmids)){
    reasons.push("CITATION_IDENTIFIERS");
  }
  // The historical authored comparison runs whenever a historical basis was PROVEN, and only
  // then. No basis -> unverifiable; nothing here is ever filled in from current content.
  if(basis.status==="PROVEN") {
    const past=basis.authored?.get(pathwayId)??null;
    if(past) {
      if(past.claimTextDigest!==undefined&&past.claimTextDigest!==current.authoredClaimTextDigest)
        reasons.push("MEDICAL_CLAIM");
      if(past.mechanismDigest!==undefined&&past.mechanismDigest!==current.authoredMechanismDigest)
        reasons.push("MEDICAL_MECHANISM");
    }
    // The pinned manifest carries the combined historical fingerprint. A fingerprint that moves
    // with no attribution available is still a changed medical fingerprint.
    const pinned=basis.claims?.get(pathwayId)??null;
    if(pinned!==null&&pinned!==current.authoredClaimDigest)
      reasons.push("EVIDENCE_CONTENT_DIGEST");
  } else {
    if(basis.status!=="PROVEN"&&basis.reason==="HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT")
      reasons.push("HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT");
    reasons.push("HISTORICAL_EQUIVALENCE_UNVERIFIABLE");
  }
  // Comparable evidence digests only where actually available on both sides.
  if(stored.hasStoredDigest){
    const storedDigest=storedLedger?authoredContentDigest(storedLedger):null;
    if(storedDigest===null||current.contentSha256===null){
      reasons.push("HISTORICAL_EQUIVALENCE_UNVERIFIABLE");
    } else if(storedDigest!==authoredContentDigest(current.projection)){
      reasons.push("EVIDENCE_CONTENT_DIGEST");
    }
  }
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

/**
 * Current-side authored evidence, derived from the canonical committed KB.
 *
 * SCF-P1-RESEARCH-001: the committed clinical-review ledger carries only a
 * `pmidCount` per pathway (never the identifiers), and the DEV
 * `pathway_reviews` table carries the ACTUAL `cited_pmids`. Comparing a count
 * against identifiers used to fail every historical pathway closed as
 * HISTORICAL_EQUIVALENCE_UNVERIFIABLE, so the five-way classification was
 * driven by a missing field instead of by data. This resolver supplies the
 * normalized current-side identifier set (and an authored claim/mechanism
 * fingerprint) from the same canonical, non-recursive
 * `data/knowledge-base/*.json` corpus the ledger was built from, so both sides
 * of the comparison carry identifiers and the digest gate is enforceable
 * without mutating the ledger's own `runId` digest contract.
 *
 * `graph/` is deliberately excluded: `data/knowledge-base` holds 819 authored
 * mapping files plus a `graph/` directory, and the ledger/`public_content()`
 * projection reads only the non-recursive `*.json` files.
 */
export function loadAuthoredEvidence(repo=REPO) {
  const kbDir=path.join(repo,"data","knowledge-base");
  const files=fs.readdirSync(kbDir).filter((n)=>n.endsWith(".json")).sort();
  const authored=new Map();
  for(const name of files){
    const node=JSON.parse(fs.readFileSync(path.join(kbDir,name),"utf8").replace(/^\uFEFF/,""));
    for(const s of node.suggestions??[]){
      const id=node.id+"|"+s.conditionId;
      if(authored.has(id)) throw new Error(`Duplicate authored pathway identity: ${id}`);
      const refs=s.sourceReferences??[];
      const pmids=new Set();
      for(const r of refs){
        for(const m of String(`${r.citation??""} ${r.sourceUrl??""}`).matchAll(PMID_PATTERN)) pmids.add(m[1]);
      }
      // `canonical()` sorts object keys, so this is byte-identical to the single fingerprint the
      // committed historical-claims manifest stores. The claim text and the causal mechanism are
      // ALSO digested separately, purely additively, so that a proven historical reconstruction
      // can attribute a drift to the claim or to the mechanism instead of collapsing both into one
      // flag. The manifest contract itself is unchanged: it stays the pinned combined digest.
      const claimBody={
        rationale:String(s.rationale??""),
        nexusClaim:s.nexusClaim??null,
        evidentiaryProfile:s.evidentiaryProfile??null,
        evidenceGaps:s.evidenceGaps??null,
        sourceReferences:refs.map((r)=>({
          citation:String(r.citation??""),sourceUrl:String(r.sourceUrl??""),
          note:String(r.note??""),sourceLocator:String(r.sourceLocator??""),
          verificationScope:String(r.verificationScope??""),
          authorityCategory:String(r.authorityCategory??""),
          verified:r.verified===true,
        })),
      };
      const mechanismBody={causalMechanism:s.causalMechanism??null};
      const claimDigest=sha({...claimBody,...mechanismBody});
      authored.set(id,{sourceId:node.id,targetId:s.conditionId,
        citationPmids:[...pmids].sort(),citationCount:refs.length,claimDigest,
        claimTextDigest:sha(claimBody),mechanismDigest:sha(mechanismBody)});
    }
  }
  const kbDigest=sha(files.map((n)=>["data/knowledge-base/"+n,fileSha(path.join(kbDir,n))]));
  return {authored,files,kbDigest};
}

/**
 * Fail closed unless the ledger is literally the digest of the committed KB.
 * A stale /tmp ledger (or a KB edit after the ledger was built) must not be
 * classified against the wrong current-side identifiers.
 */
export function assertLedgerDerivesFromAuthored(ledger,derived=loadAuthoredEvidence()) {
  assert.equal(derived.authored.size,ledger.pathways.length,
    `Committed knowledge base (${derived.authored.size} pathways) does not match the ledger pathway count (${ledger.pathways.length}) — rebuild the ledger at the current commit`);
  assert.equal(ledger.knowledgeBaseDigest,derived.kbDigest,
    "Coverage ledger is not the digest of the committed knowledge base; rebuild the ledger before classifying");
  for(const p of ledger.pathways){
    const a=derived.authored.get(p.sourceId+"|"+p.targetId);
    assert.ok(a,`Ledger pathway ${p.sourceId}->${p.targetId} is absent from the committed knowledge base`);
    assert.equal(a.citationCount,p.citationCount,
      `Ledger/KB citation-count drift for ${p.sourceId}->${p.targetId}`);
    assert.equal(a.citationPmids.length,p.pmidCount,
      `Ledger/KB PMID-count drift for ${p.sourceId}->${p.targetId}`);
  }
}

/* ─── Historical provenance: two methods, with explicit precedence ─────────────
 *
 * The historical authored corpus for a prior source-ledger revision can be established two
 * independent ways, and this report treats them as a precedence ladder rather than a choice:
 *
 * 1. The committed, membership-pinned claim-fingerprint manifest
 *    (`manifests/historical-claims-dcd66813.json`) pins the revision's `runId`, `sourceCommit`,
 *    `knowledgeBaseDigest` and the authored fingerprint of all 875 pathways, and its own digest
 *    is pinned in this source file. It is verified byte-for-byte and identity-checked against the
 *    campaign scope manifest before a single pathway is trusted.
 * 2. Reconstruction from Git: `runs.source_commit` names the immutable revision the research was
 *    recorded against. `git archive` of `data/` from that commit, rebuilt with the CURRENT
 *    committed tooling (pinned ontology + `build-clinical-review-ledger.py`) inside an isolated
 *    temporary directory, reproduces that revision's authored corpus. No historical code is ever
 *    executed, and no current ledger or ontology staging directory is touched: the rebuild writes
 *    only into its own `mkdtemp` tree via `SCF_MONDO_STAGING_DIR` / `SCF_CLINICAL_REVIEW_OUT`.
 *
 * Precedence, enforced in `reconcileHistoricalBases`:
 * - Both available -> they MUST agree on the KB digest, the pathway identity set and every
 *   pathway fingerprint. Any disagreement fails closed to RESEARCH_REFRESH_REQUIRED with
 *   HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT; it is never averaged, reconciled by hand, or
 *   reported as a carry-forward.
 * - Manifest available, Git history shallow or unreachable -> the checksum-verified pinned
 *   manifest alone establishes claim equivalence for that revision. `fetch-depth: 0` is therefore
 *   NOT required in `.github/workflows/tiger-dev-expanded-evidence.yml`: a shallow hosted CI
 *   checkout keeps its historical gate, and the report says explicitly that Git re-derivation was
 *   not attempted (gitHistory / proofMethod), instead of silently losing it.
 * - Git reconstruction available with no manifest entry for that revision -> the reconstruction
 *   alone proves equivalence, but only if it reproduces the recorded `source_ledger_id` exactly.
 * - Neither available -> HISTORICAL_EQUIVALENCE_UNVERIFIABLE, and nothing is inferred from the
 *   current corpus.
 */
const HISTORICAL_MANIFEST=path.join(path.dirname(MANIFEST),"historical-claims-dcd66813.json");
const HISTORICAL_MANIFEST_SHA="04b5e7e9136d8ba6d9c47bd38bf4ac5c79f3ffa3e7a28ffc90e6d2b7f640b3b1";
const HEX64_PATTERN=/^[a-f0-9]{64}$/;
const SOURCE_COMMIT_PATTERN=/^[a-f0-9]{7,40}$/;
export const HISTORICAL_PROOF_METHODS=["PINNED_MANIFEST_VERIFIED","PINNED_MANIFEST_AND_GIT_AGREED",
  "GIT_RECONSTRUCTED"];
export const HISTORICAL_UNVERIFIABLE_REASONS=["NO_HISTORICAL_BASIS_AVAILABLE","NO_SOURCE_COMMIT_RECORDED",
  "GIT_HISTORY_SHALLOW","GIT_HISTORY_UNAVAILABLE","SOURCE_COMMIT_UNREACHABLE",
  "LEDGER_DIGEST_NOT_REPRODUCIBLE","HISTORICAL_KB_DIGEST_MISMATCH",
  "SOURCE_COMMIT_RECONSTRUCTION_CONFLICT","HISTORICAL_PROVENANCE_BUILD_FAILED",
  "HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT"];

/**
 * Load and self-validate the pinned historical claim snapshot. Digests are verified, not trusted,
 * and the identity set must be exactly the committed campaign scope: a manifest edited to drop or
 * rename a pathway is rejected here rather than becoming a silent RESEARCH_MISSING.
 */
export function loadHistoricalClaimsManifest(file=HISTORICAL_MANIFEST,scope=SCOPE) {
  const doc=JSON.parse(fs.readFileSync(file,"utf8"));
  assert.equal(sha(doc),HISTORICAL_MANIFEST_SHA,"Historical claim snapshot integrity failure");
  assert.match(String(doc.runId),HEX64_PATTERN,"Historical claim manifest carries a malformed runId");
  assert.match(String(doc.sourceCommit),SOURCE_COMMIT_PATTERN,
    "Historical claim manifest carries a malformed sourceCommit");
  assert.match(String(doc.knowledgeBaseDigest),HEX64_PATTERN,
    "Historical claim manifest carries a malformed knowledgeBaseDigest");
  assert.ok(doc.claims&&typeof doc.claims==="object"&&!Array.isArray(doc.claims),
    "Historical claim manifest claims must be an object of pathway identity to fingerprint");
  for(const [id,digest] of Object.entries(doc.claims))
    assert.match(String(digest),HEX64_PATTERN,
      `Malformed historical claim fingerprint for ${id}`);
  const ids=Object.keys(doc.claims);
  assert.equal(new Set(ids).size,ids.length,"Duplicate identity in the historical claim manifest");
  assert.equal(ids.length,scope.doc.totalPathways,
    `Historical claim manifest pins ${ids.length} fingerprints, the campaign scope pins `+
    `${scope.doc.totalPathways} pathways — historical equivalence cannot be decided for the rest`);
  assert.deepEqual([...ids].sort(),[...scope.allIds].sort(),
    "Historical claim manifest identity drift against the committed campaign scope manifest");
  return {runId:String(doc.runId),sourceCommit:String(doc.sourceCommit),
    knowledgeBaseDigest:String(doc.knowledgeBaseDigest),claims:new Map(Object.entries(doc.claims)),
    manifestSha:HISTORICAL_MANIFEST_SHA,file:path.basename(file)};
}
export const HISTORICAL_CLAIMS=loadHistoricalClaimsManifest();

function gitRun(args,repo=REPO) {
  try {
    return {ok:true,output:execFileSync("git",args,
      {cwd:repo,encoding:"utf8",maxBuffer:64*1024*1024,stdio:["pipe","pipe","ignore"]})};
  } catch { return {ok:false,output:""}; }
}
/** FULL only when every ancestor commit is present; a shallow CI checkout reports SHALLOW. */
export function gitHistoryDepth(repo=REPO) {
  const probed=gitRun(["rev-parse","--is-shallow-repository"],repo);
  if(!probed.ok) return "UNAVAILABLE";
  return String(probed.output).trim()==="true"?"SHALLOW":"FULL";
}
function commitReachable(commit,repo=REPO) {
  if(typeof commit!=="string"||!SOURCE_COMMIT_PATTERN.test(commit.trim())) return false;
  return gitRun(["cat-file","-e",`${commit.trim()}^{commit}`],repo).ok;
}
/** A digest over the reconstructed corpus: identity, citations and the pinned fingerprint. */
function authoredCorpusFingerprint(authored) {
  return sha([...authored.entries()].sort().map(([id,entry])=>
    [id,entry.citationPmids,entry.claimDigest]));
}
/**
 * Reconstruct one revision from Git inside an isolated temporary directory. `data/` comes from the
 * recorded commit; the tooling that digests it is the CURRENT committed tooling, because a
 * `source_ledger_id` is only meaningful as the digest the campaign computes today. Historical code
 * is never executed, and the rebuild never writes into the repo, the live ledger directory or the
 * ontology staging directory — only into its own `mkdtemp` tree.
 */
export function loadCommitRevision(commit,{repo=REPO}={}) {
  const tree=fs.mkdtempSync(path.join(os.tmpdir(),"scf-historical-revision-"));
  try {
    const archive=execFileSync("git",["archive",commit.trim(),"data"],
      {cwd:repo,maxBuffer:256*1024*1024});
    const extracted=spawnSync("tar",["-x","-C",tree],{input:archive,maxBuffer:32*1024*1024});
    if(extracted.status!==0) return {ok:false,reason:"HISTORICAL_PROVENANCE_BUILD_FAILED",commit};
    fs.cpSync(path.join(repo,"scripts"),path.join(tree,"scripts"),{recursive:true});
    const env={...process.env,SCF_MONDO_STAGING_DIR:path.join(tree,".scf-mondo-staged"),
      SCF_CLINICAL_REVIEW_OUT:path.join(tree,".scf-review-out"),PYTHONDONTWRITEBYTECODE:"1"};
    for(const script of ["scripts/automation/stage_pinned_ontology.py",
                         "scripts/lib/build-clinical-review-ledger.py"]) {
      const built=spawnSync("python3",[script],{cwd:tree,env,encoding:"utf8",timeout:180000});
      if(built.status!==0) return {ok:false,reason:"HISTORICAL_PROVENANCE_BUILD_FAILED",commit};
    }
    const ledger=JSON.parse(fs.readFileSync(
      path.join(env.SCF_CLINICAL_REVIEW_OUT,"clinical-review-ledger.json"),"utf8"));
    const derived=loadAuthoredEvidence(tree);
    return {ok:true,commit,runId:ledger.runId,knowledgeBaseDigest:ledger.knowledgeBaseDigest,
      pathwayCount:ledger.pathwayCount,conditionCount:ledger.conditionCount,
      kbDigest:derived.kbDigest,authored:derived.authored,
      authoredFingerprint:authoredCorpusFingerprint(derived.authored)};
  } catch {
    return {ok:false,reason:"HISTORICAL_PROVENANCE_BUILD_FAILED",commit};
  } finally {
    fs.rmSync(tree,{recursive:true,force:true});
  }
}
/**
 * Apply the precedence ladder to one source-ledger revision. `reconstruction` is either a proven
 * Git reconstruction of that revision, an injected equivalent reconstruction, or an explicit
 * blocked-attempt marker `{status:"UNVERIFIABLE", authored:null, reason}` recording that Git
 * re-derivation was attempted and could not produce a verified corpus. A blocked marker is NEVER
 * treated as a reconstruction: only GIT_HISTORY_SHALLOW / GIT_HISTORY_UNAVAILABLE let the
 * checksum-verified pinned manifest stand alone, while a reconstruction that was attempted and
 * FAILED (build failure, ledger digest not reproduced, KB digest mismatch, cross-commit conflict,
 * unreachable commit in full history) fails closed even when a valid pinned manifest exists.
 * Nothing is ever inferred from the current corpus: a revision with no verified basis returns
 * UNVERIFIABLE carrying an explicit reason.
 */
const GIT_HISTORY_ALONE_REASONS=new Set(["GIT_HISTORY_SHALLOW","GIT_HISTORY_UNAVAILABLE"]);
const RECONSTRUCTION_HARD_FAILURE_REASONS=new Set(["SOURCE_COMMIT_UNREACHABLE",
  "LEDGER_DIGEST_NOT_REPRODUCIBLE","HISTORICAL_KB_DIGEST_MISMATCH",
  "SOURCE_COMMIT_RECONSTRUCTION_CONFLICT","HISTORICAL_PROVENANCE_BUILD_FAILED"]);
export function reconcileHistoricalBases(ledgerId,reconstruction,claims=HISTORICAL_CLAIMS,
  {gitHistory="NOT_APPLICATED",sourceCommits=[]}={}) {
  const id=String(ledgerId);
  const pinned=claims.runId===id?claims:null;
  const blocked=reconstruction&&reconstruction.status==="UNVERIFIABLE"?reconstruction:null;
  const verified=reconstruction&&reconstruction.status!=="UNVERIFIABLE"?reconstruction:null;
  const basis={sourceLedgerId:id,gitHistory,sourceCommits:[...sourceCommits],
    status:"UNVERIFIABLE",proofMethod:null,reason:null,
    pinnedManifestVerified:Boolean(pinned),reconstructionVerified:Boolean(verified),
    kbDigest:pinned?pinned.knowledgeBaseDigest:null,authored:null,
    claims:pinned?pinned.claims:null,conflicts:[]};
  if(blocked&&RECONSTRUCTION_HARD_FAILURE_REASONS.has(blocked.reason)) {
    // An attempted reconstruction that failed is a provenance failure, not an absence of history.
    // Falling back to the pinned manifest here would let the manifest certify a revision whose
    // own rebuild contradicts it, so this fails closed with the failure reason preserved.
    basis.reason=blocked.reason;
    basis.conflictCount=1;
    return basis;
  }
  if(pinned&&verified) {
    const conflicts=[];
    if(pinned.knowledgeBaseDigest&&verified.kbDigest
      &&pinned.knowledgeBaseDigest!==verified.kbDigest) conflicts.push("knowledgeBaseDigest");
    if(verified.authored&&verified.authored.size!==pinned.claims.size)
      conflicts.push(`pathwayIdentityCount:${verified.authored.size}!=${pinned.claims.size}`);
    for(const [entryId,entry] of verified.authored??[]) {
      const expected=pinned.claims.get(entryId);
      if(expected===undefined) { conflicts.push(`identityAbsentFromManifest:${entryId}`); continue; }
      if(expected!==entry.claimDigest) conflicts.push(`claimFingerprint:${entryId}`);
    }
    if(conflicts.length) {
      basis.status="UNVERIFIABLE";basis.reason="HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT";
      basis.conflicts=conflicts.slice(0,8);basis.conflictCount=conflicts.length;
      return basis;
    }
    basis.status="PROVEN";basis.proofMethod="PINNED_MANIFEST_AND_GIT_AGREED";
    basis.kbDigest=verified.kbDigest;basis.authored=verified.authored;
    return basis;
  }
  if(pinned) {
    basis.status="PROVEN";basis.proofMethod="PINNED_MANIFEST_VERIFIED";
    if(blocked&&GIT_HISTORY_ALONE_REASONS.has(blocked.reason)) basis.gitAttemptBlocked=blocked.reason;
    return basis;
  }
  if(verified&&verified.authored) {
    basis.status="PROVEN";basis.proofMethod="GIT_RECONSTRUCTED";
    basis.kbDigest=verified.kbDigest??null;basis.authored=verified.authored;
    return basis;
  }
  basis.reason=blocked?.reason
    ??(sourceCommits.length===0?"NO_SOURCE_COMMIT_RECORDED":"NO_HISTORICAL_BASIS_AVAILABLE");
  return basis;
}
/**
 * Per-revision basis resolver driven by the DEV rows themselves. Git re-derivation is attempted
 * only when it was asked for AND the checkout actually has the history; every failure mode yields
 * an explicit UNVERIFIABLE reason instead of a guess.
 */
export function createHistoricalBasisResolver(rows,{repo=REPO,claims=HISTORICAL_CLAIMS,
  revisionLoader=loadCommitRevision,allowGitReconstruction=false}={}) {
  const commitsByLedger=new Map();
  for(const row of rows??[]) {
    const ledgerId=String(row.source_ledger_id??"");
    if(!ledgerId) continue;
    let recorded=commitsByLedger.get(ledgerId);
    if(!recorded) { recorded=new Set(); commitsByLedger.set(ledgerId,recorded); }
    if(typeof row.source_commit==="string"&&SOURCE_COMMIT_PATTERN.test(row.source_commit.trim()))
      recorded.add(row.source_commit.trim());
  }
  const gitHistory=allowGitReconstruction?gitHistoryDepth(repo):"NOT_REQUESTED";
  const cache=new Map();
  const resolve=(ledgerId)=>{
    const id=String(ledgerId);
    if(cache.has(id)) return cache.get(id);
    const pinned=claims.runId===id?claims:null;
    const sourceCommits=[...(commitsByLedger.get(id)??[])].sort();
    let reconstruction=null;
    if(allowGitReconstruction&&(sourceCommits.length>0||pinned)) {
      if(gitHistory==="SHALLOW"||gitHistory==="UNAVAILABLE") {
        reconstruction={status:"UNVERIFIABLE",authored:null,
          reason:gitHistory==="SHALLOW"?"GIT_HISTORY_SHALLOW":"GIT_HISTORY_UNAVAILABLE"};
      } else {
        // No commit recorded for a manifest-pinned revision: reconstruct the commit the manifest
        // itself names, so the cross-check still runs against the revision it pins.
        const commits=sourceCommits.length>0?sourceCommits:[pinned.sourceCommit];
        const built=commits.map((commit)=>commitReachable(commit,repo)
          ?revisionLoader(commit,{repo}):null);
        if(built.some((entry)=>entry===null))
          reconstruction={status:"UNVERIFIABLE",authored:null,reason:"SOURCE_COMMIT_UNREACHABLE"};
        else if(built.some((entry)=>!entry.ok))
          reconstruction={status:"UNVERIFIABLE",authored:null,reason:"HISTORICAL_PROVENANCE_BUILD_FAILED"};
        else if(built.some((entry)=>entry.runId!==id))
          reconstruction={status:"UNVERIFIABLE",authored:null,reason:"LEDGER_DIGEST_NOT_REPRODUCIBLE"};
        else if(built.some((entry)=>entry.kbDigest!==entry.knowledgeBaseDigest))
          reconstruction={status:"UNVERIFIABLE",authored:null,reason:"HISTORICAL_KB_DIGEST_MISMATCH"};
        else if(new Set(built.map((entry)=>entry.authoredFingerprint)).size!==1)
          reconstruction={status:"UNVERIFIABLE",authored:null,reason:"SOURCE_COMMIT_RECONSTRUCTION_CONFLICT"};
        else reconstruction=built[0];
      }
    }
    const basis=reconcileHistoricalBases(id,reconstruction,claims,{gitHistory,sourceCommits});
    cache.set(id,basis);
    return basis;
  };
  resolve.gitHistory=gitHistory;
  return resolve;
}

export function tallyCoverage(ledger, stored, scope=SCOPE, authoredEvidence=loadAuthoredEvidence(),
  historicalBasis=null) {
  const doc=scope.doc;
  /**
   * Historical basis for each source-ledger revision (see the precedence ladder above). By default
   * the pinned manifest is the baseline and Git re-derivation is attempted only when the caller
   * asks for it. A caller may supply reconstructions as a Map or a function keyed by source-ledger
   * id; those go through the exact same ladder, so an injected reconstruction is cross-checked
   * against the pinned manifest rather than replacing it.
   */
  const usedBases=new Map();
  const basisFor=typeof historicalBasis==="function"
    ? ((ledgerId)=>{const b=historicalBasis(String(ledgerId));return rememberBasis(b);})
    : (historicalBasis instanceof Map
      ? ((ledgerId)=>rememberBasis(reconcileHistoricalBases(ledgerId,
          historicalBasis.get(String(ledgerId))??null,HISTORICAL_CLAIMS,
          {gitHistory:"INJECTED_RECONSTRUCTION"})))
      : createHistoricalBasisResolver(stored))
  function rememberBasis(basis) {
    assert.ok(basis&&typeof basis==="object",
      `Historical basis resolver returned no basis for ${String(basis)}`);
    assert.ok(["PROVEN","UNVERIFIABLE"].includes(basis.status),
      `Historical basis for ${basis.sourceLedgerId} has an unknown status: ${basis.status}`);
    if(basis.status==="PROVEN") assert.ok(HISTORICAL_PROOF_METHODS.includes(basis.proofMethod),
      `Historical basis for ${basis.sourceLedgerId} claims PROVEN with no valid proofMethod`);
    else assert.ok(HISTORICAL_UNVERIFIABLE_REASONS.includes(basis.reason),
      `Historical basis for ${basis.sourceLedgerId} is UNVERIFIABLE with no recorded reason`);
    usedBases.set(String(basis.sourceLedgerId),basis);
    return basis;
  }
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
  assertLedgerDerivesFromAuthored(ledger,authoredEvidence);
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

    const projection=storedProjection(row);
    assert.notEqual(projection.contentHashIntegrity,"MISMATCH",
      `Stored DEV row for ${id} does not match its own content_hash; the DEV observation `+
      `was altered after ingestion, so it cannot be classified`);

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
      assert.equal(canonical(projection.reviewRules),canonical([...new Set((original.findings??[]).map(f=>f.rule))].sort()),
        `Same-ledger review-rule divergence for ${id}: the DEV row written against `+
        `source_ledger_id ${ledgerId} records rules that differ from the current ledger findings. `+
        `Rows from the active revision must agree exactly.`);
      const currentIdentifiers=authoredEvidence.authored.get(id)?.citationPmids??null;
      assert.equal(canonical(projection.citedPmids),canonical(currentIdentifiers),
        `Same-ledger citation-identifier divergence for ${id}: the DEV row written against `+
        `source_ledger_id ${ledgerId} records PMIDs that differ from the current KB. `+
        `Rows from the active revision must agree exactly.`);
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
    reviews.push({row,ledgerId,sameLedger,projection});
  }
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
  const changedReasonCounts=Object.fromEntries(EQUIVALENCE_REASON_CODES.map((code)=>[code,0]));
  const historicalProofCounts={PROVEN:0,UNVERIFIABLE:0};
  const historicalProofMethodCounts=Object.fromEntries(HISTORICAL_PROOF_METHODS.map((m)=>[m,0]));
  const historicalUnverifiableReasonCounts=Object.fromEntries(
    HISTORICAL_UNVERIFIABLE_REASONS.map((r)=>[r,0]));
  const pathwayResearchEquivalenceStatus=new Map();
  // The active revision needs no historical basis: its own rows were already forced to agree with
  // the current ledger exactly (publication state, review rules and citation identifiers) above.
  const activeRevisionBasis={sourceLedgerId:activeLedgerId,status:"PROVEN",
    proofMethod:"ACTIVE_REVISION_MATCHES_CURRENT_LEDGER",reason:null,
    authored:authoredEvidence.authored,claims:null,gitHistory:"NOT_APPLICATED",sourceCommits:[]};
  for(const id of [...observedReviews.keys()].sort()) {
    const reviews=observedReviews.get(id);
    const current=ledgerProjection(known.get(id),authoredEvidence.authored.get(id));
    const separator=id.indexOf("|");
    const sourceId=id.slice(0,separator);
    const targetId=id.slice(separator+1);

    // Pick the most recent valid review by timestamp, tie→active ledger.
    let best=reviews[0];
    for(const r of reviews.slice(1)) if(observationIsNewer(r,best)) best=r;

    const basis=best.sameLedger?activeRevisionBasis:basisFor(best.ledgerId);
    if(!best.sameLedger) {
      historicalProofCounts[basis.status]++;
      if(basis.status==="PROVEN") historicalProofMethodCounts[basis.proofMethod]++;
      else historicalUnverifiableReasonCounts[basis.reason]++;
    }
    const reasons=equivalenceReasons(best.projection,current,
      storedLedgerProjection(best.row),basis,id);
    const historicalClaimDigest=basis.claims?.get(id)
      ??basis.authored?.get(id)?.claimDigest??null;
    let status;
    if(reasons.length===0) {
      // The most recent review matches on all comparable authored fields.
      if(best.sameLedger) {
        // Same-ledger rows have already passed strict integrity checks above.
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
    pathwayResearchEquivalenceStatus.set(id,researchEquivalenceRecord({sourceId,targetId,status,
      reasons,driftedLedgers:[...new Set(reviews.map(r=>r.ledgerId))].sort().map(ledgerKey),
      newestLedgerId:best.ledgerId,newestLedgerIdPrefix:ledgerKey(best.ledgerId),
      observations:{
        // Enriched fields for the artifact; bounded in the inline summary.
        publicationState:{observed:best.row.publication_state,current:current.publicationState},
        nexusClassification:{observed:best.projection.nexusClassification,current:current.nexusClassification},
        reviewRules:{observed:best.projection.reviewRules,current:current.reviewRules},
        citedPmids:{observed:best.projection.citedPmids,current:current.citedPmids},
        authoredEvidenceDigest:{observed:best.projection.authoredEvidenceDigest,current:current.authoredEvidenceDigest},
        historicalClaimDigest,currentClaimDigest:current.authoredClaimDigest,
        historicalProof:{provenanceStatus:basis.status,proofMethod:basis.proofMethod,
          reason:basis.reason,pinnedManifestVerified:basis.pinnedManifestVerified===true,
          gitAttemptBlocked:basis.gitAttemptBlocked??null,
          gitHistory:basis.gitHistory,sourceCommits:basis.sourceCommits.slice(0,4),
          conflicts:basis.conflicts??[]},
      },
    }));
  }
  // Pathways in the manifest but never observed at all. These records go through the SAME
  // constructor as every observed record, so the clinical safeguards are present here too.
  const allManifestIds=new Set([...scope.initialIds,...scope.remainderIds]);
  for(const id of allManifestIds) {
    if(!observedReviews.has(id)) {
      researchEquivalenceStatusCounts.RESEARCH_MISSING++;
      const separator=id.indexOf("|");
      pathwayResearchEquivalenceStatus.set(id,researchEquivalenceRecord({
        sourceId:id.slice(0,separator),targetId:id.slice(separator+1),
        status:"RESEARCH_MISSING",reasons:[],driftedLedgers:[],
        newestLedgerId:null,newestLedgerIdPrefix:null,
        observations:{publicationState:{observed:null,current:known.get(id).publicationState},
          nexusClassification:{observed:null,current:known.get(id).nexusClassification},
          reviewRules:{observed:null,current:[...new Set((known.get(id).findings??[]).map(f=>f.rule))].sort()},
          citedPmids:{observed:null,current:authoredEvidence.authored.get(id)?.citationPmids??null},
          authoredEvidenceDigest:{observed:null,
            current:evidenceFingerprint(id.slice(0,separator),id.slice(separator+1),
              known.get(id).nexusClassification,
              [...new Set((known.get(id).findings??[]).map(f=>f.rule))].sort(),
              authoredEvidence.authored.get(id)?.citationPmids??null)},
          historicalClaimDigest:null,currentClaimDigest:authoredEvidence.authored.get(id)?.claimDigest??null,
          historicalProof:{provenanceStatus:"NO_OBSERVATION",proofMethod:null,reason:null,
            pinnedManifestVerified:false,gitHistory:"NOT_APPLICATED",sourceCommits:[],conflicts:[]}},
      }));
    }
  }
  assert.equal(
    [...pathwayResearchEquivalenceStatus.values()].filter(p=>p.status!==undefined).length,
    allManifestIds.size,
    "Research-equivalence classification must account for every manifest pathway exactly once");
  // ── Clinical safeguard invariant, asserted before anything is reported ────────
  // Every detail record — in every one of the five research states, with zero, partial or
  // complete DEV observations — carries all three clinical safeguard fields with exactly these
  // values. A record that loses one is a defect, not a data point.
  const safeguardDefects=[];
  for(const [id,record] of pathwayResearchEquivalenceStatus) {
    if(record.clinicalReviewStatus!==CLINICAL_REVIEW_STATUS)
      safeguardDefects.push(`clinicalReviewStatus:${id}:${JSON.stringify(record.clinicalReviewStatus)}`);
    if(record.clinicalApproval!=="NOT_GRANTED")
      safeguardDefects.push(`clinicalApproval:${id}:${JSON.stringify(record.clinicalApproval)}`);
    if(record.automatedMedicalApprovals!==0)
      safeguardDefects.push(`automatedMedicalApprovals:${id}:${JSON.stringify(record.automatedMedicalApprovals)}`);
  }
  assert.equal(safeguardDefects.length,0,
    `Clinical review safeguard fields missing or wrong on ${safeguardDefects.length} of `+
    `${pathwayResearchEquivalenceStatus.size} research-equivalence records: ${safeguardDefects.slice(0,8).join(", ")}. `+
    `${CLINICAL_SAFEGUARD_FIELDS.join(", ")} must be explicit on EVERY record, in every `+
    `researchEquivalenceStatus, including RESEARCH_MISSING.`);
  assert.equal(pathwayResearchEquivalenceStatus.size,doc.totalPathways,
    `Research-equivalence records ${pathwayResearchEquivalenceStatus.size} do not equal the pinned totalPathways ${doc.totalPathways}`);
  assert.equal(Object.values(researchEquivalenceStatusCounts).reduce((sum,n)=>sum+n,0),doc.totalPathways,
    "The five research-equivalence counts must sum to exactly the pinned totalPathways");
  assert.ok(Object.values(researchEquivalenceStatusCounts).every((n)=>Number.isInteger(n)&&n>=0),
    "researchEquivalenceStatus counts must be non-negative integers");

  /** A JSON-safe view of one historical basis — the Maps behind it never reach the artifact. */
  const proofOf=(basis)=>basis?{
    provenanceStatus:basis.status,proofMethod:basis.proofMethod,reason:basis.reason,
    pinnedManifestVerified:basis.pinnedManifestVerified===true,gitHistory:basis.gitHistory,
    gitAttemptBlocked:basis.gitAttemptBlocked??null,
    sourceCommits:basis.sourceCommits.slice(0,4),conflicts:basis.conflicts??[],
    conflictCount:basis.conflictCount??0}:
    {provenanceStatus:"NO_OBSERVATION",proofMethod:null,reason:null,
      pinnedManifestVerified:false,gitHistory:"NOT_APPLICATED",gitAttemptBlocked:null,
      sourceCommits:[],conflicts:[],conflictCount:0};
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
      // Which method proves (or fails to prove) the authored evidence behind this revision.
      historicalProvenance:bucket.ledgerRole==="ACTIVE"
        ?{provenanceStatus:"CURRENT_REVISION",proofMethod:"ACTIVE_REVISION_MATCHES_CURRENT_LEDGER",
          reason:null,pinnedManifestVerified:false,gitHistory:"NOT_APPLICATED",sourceCommits:[],conflicts:[]}
        :proofOf(usedBases.get(bucket.sourceLedgerId)),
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
    // ── Clinical safeguards are part of the report contract, not decoration ────
    clinicalSafeguardIntegrity:{
      detailRecords:pathwayResearchEquivalenceStatus.size,
      requiredFields:[...CLINICAL_SAFEGUARD_FIELDS],
      recordsMissingClinicalSafeguardFields:0,
      clinicalReviewStatus:CLINICAL_REVIEW_STATUS,
      clinicalApproval:"NOT_GRANTED",
      automatedMedicalApprovals:0,
      verifiedInResearchStates:[...RESEARCH_EQUIVALENCE_STATUSES],
      basis:`All ${pathwayResearchEquivalenceStatus.size} researchEquivalenceDetail records were `+
        "built by one shared constructor, and the trio was re-asserted over every record, in every "+
        "research state, before this report was returned. Zero observations, partial observations, "+
        "complete observations and mixed classifications all carry the same trio.",
    },
    historicalProvenance:{
      pinnedManifest:{file:HISTORICAL_CLAIMS.file,manifestSha:HISTORICAL_CLAIMS.manifestSha,
        runId:HISTORICAL_CLAIMS.runId,runIdPrefix:ledgerKey(HISTORICAL_CLAIMS.runId),
        sourceCommit:HISTORICAL_CLAIMS.sourceCommit,
        knowledgeBaseDigest:HISTORICAL_CLAIMS.knowledgeBaseDigest,
        pinnedFingerprints:HISTORICAL_CLAIMS.claims.size,integrity:"VERIFIED"},
      gitHistory:[...usedBases.values()].map((b)=>b.gitHistory)
        .find((value)=>value&&value!=="NOT_APPLICATED"&&value!=="NOT_REQUESTED")??"NOT_REQUESTED",
      proofMethods:historicalProofMethodCounts,
      unverifiableReasons:historicalUnverifiableReasonCounts,
      conflicts:[...usedBases.values()].filter((b)=>b.conflicts?.length)
        .map((b)=>({sourceLedgerIdPrefix:ledgerKey(b.sourceLedgerId),
          conflictCount:b.conflictCount??b.conflicts.length,conflicts:b.conflicts.slice(0,8)})),
      policy:"Precedence: pinned manifest AND Git reconstruction, when both are available, must agree "+
        "or the run fails closed (HISTORICAL_MANIFEST_RECONSTRUCTION_CONFLICT). With shallow or "+
        "unavailable Git history the checksum-verified pinned manifest alone establishes claim "+
        "equivalence, so fetch-depth: 0 is not required to keep this gate alive, and the report says "+
        "explicitly that Git re-derivation was blocked (gitAttemptBlocked) instead of silently "+
        "skipping it. A reconstruction that was attempted and FAILED (HISTORICAL_PROVENANCE_BUILD_"+
        "FAILED, LEDGER_DIGEST_NOT_REPRODUCIBLE, HISTORICAL_KB_DIGEST_MISMATCH, "+
        "SOURCE_COMMIT_RECONSTRUCTION_CONFLICT, SOURCE_COMMIT_UNREACHABLE) fails closed with that "+
        "reason and is NEVER replaced by the pinned manifest. With no manifest and no reconstruction "+
        "the pathway fails closed to RESEARCH_REFRESH_REQUIRED (HISTORICAL_EQUIVALENCE_UNVERIFIABLE). "+
        "Historical revisions are reconstructed with current committed tooling inside isolated "+
        "temporary directories; no historical code is executed and no live ledger or ontology "+
        "staging directory is touched.",
    },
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
        r.source_ledger_id,r.source_commit,r.inserted_at,p.source_id,p.target_id,p.publication_state,
        p.nexus_classification,p.review_rules,p.cited_pmids,p.discovery_pmids,p.discovery_status,
        p.review_state,p.content_hash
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
    const allowGitReconstruction=process.env.SCF_HISTORICAL_GIT_CROSSCHECK!=="0";
    const historicalBasis=createHistoricalBasisResolver(result.rows,{allowGitReconstruction});
    const coverage=tallyCoverage(ledger,result.rows,SCOPE,loadAuthoredEvidence(),historicalBasis);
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
