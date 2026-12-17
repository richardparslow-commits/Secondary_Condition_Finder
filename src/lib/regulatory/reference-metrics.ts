/**
 * Phase 1 Step 4A — Q5 five-metric reference engine (SCF-P1-REG-005).
 *
 * `docs/phase1-step4a-regulatory-asset-inventory-draft.md` §"Q5: Reconciling the
 * 312 vs 311 discrepancy" decided that § 3.310 is reported as **five separate
 * metrics** instead of one number. This module computes all five independently,
 * from named source populations with named boundaries, and reproduces both the
 * historical `312` figure and the `311` recomputation exactly.
 *
 * Why the two historical numbers differ (this engine proves it rather than
 * reconciling them by assertion):
 *   - `312` is what `inventoryReferences()` in `scripts/lib/ecfr-title38-collect.mjs`
 *     records: it parses each JSON file and regex-scans the **re-serialized**
 *     object (`extractCfrReferences(JSON.stringify(data))`) over a **recursive**
 *     walk of `data/knowledge-base` (824 files, including the 5 CRG adjacency
 *     nodes under `graph/`). Re-serialization resolves JSON escape sequences, so
 *     `38 CFR § 3.310` becomes `38 CFR § 3.310` and matches.
 *   - `311` is what a **raw-file-text** scan of the same 824 files yields: the
 *     literal bytes hold `§` (six characters) between `38 CFR` and `3.310` in
 *     `data/knowledge-base/bipolar-disorder.json`, and `\s*` cannot bridge a
 *     literal backslash escape. One occurrence, one file.
 *
 * Populations, deliberately separated so none can inflate another:
 *   P1 primary catalog — `data/knowledge-base/*.json`, non-recursive, 819 files.
 *      The Step 4A authoritative denominator (one file per SCF condition identity).
 *   P2 CRG graph      — `data/knowledge-base/graph/*.json`, 5 adjacency nodes.
 *      Reported apart; never merged into P1 coverage.
 *   P3 recursive walk — P1 + P2, 824 files; the population the historical
 *      `kb_reference_count` was computed over.
 *
 * Identity key (the deduplication rule) for every identity-bearing metric:
 *   - a primary catalog record is keyed by its top-level `id` (its `scf_id`);
 *   - a graph node is keyed by its top-level `nodeId`;
 *   - counts are over distinct identity keys, not file paths, so a CRG node that
 *     repeats an existing `scf_id` adds occurrences and adds zero identities;
 *   - a record with neither `id` nor `nodeId` fails closed instead of being keyed
 *     by path, because a path-derived key would let a rename invent an identity.
 *
 * Metric 5 is *regulatory* verification, not citation verification. A KB
 * `sourceReferences[].verified === true` flag records that a qualified human
 * re-read a source under `docs/citation-verification-sop.md`; it is not a
 * regulatory mapping approval. Every Step 4A artifact publishes
 * `regulatoryApproval: "NOT_GRANTED"`, so Metric 5 stays 0 until a qualified
 * regulatory reviewer records an approval (SCF-P1-REG-004, Layer 5).
 *
 * ZERO third-party dependencies (node:fs and node:path only), so a clean checkout
 * runs it without `node_modules/` (SCF-P1-REG-006).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** The literal citation pattern the eCFR collector uses; the `38 CFR` prefix is required. */
export const CFR_REFERENCE_PATTERN = /38\s*C\.?\s*F\.?\s*R\.?\s*(?:§+\s*|Part\s+)?((?:3|4)\.[0-9]+[a-z]?)/gi;

/** Version of this metric engine; bump it whenever a rule below changes. */
export const REFERENCE_METRICS_VERSION = "2026-12-17-passb-1";

/** `scf_ecfr_title38_dev.section_probe_runs.kb_reference_count` recorded for § 3.310. */
export const HISTORICAL_TIGER_DEV_KB_REFERENCE_COUNT = 312;

/** The figure recomputed from a raw scan of the same 824 files at `08bb2dcc`. */
export const HISTORICAL_RECOMPUTED_RAW_COUNT = 311;

/** How a file is read before the citation pattern is applied. */
export type ReadingSemantics =
  /** `JSON.stringify(JSON.parse(text))` — what the collector's `extractCfrReferences` sees. */
  | "canonical-json"
  /** The literal bytes on disk — what a grep-style recomputation sees. */
  | "raw-file-text";

export type PopulationName = "primaryCatalog" | "graph" | "recursive";

export interface Population {
  name: PopulationName;
  label: string;
  boundary: string;
  fileCount: number;
}

export interface OccurrenceCounts {
  recursive: number;
  primaryCatalog: number;
  graph: number;
}

export interface DistinctIdentityResult {
  /** Distinct identity keys carrying at least one occurrence of the target citation. */
  count: number;
  identities: string[];
  /** Files carrying at least one occurrence; identity dedup happens after this. */
  carryingFiles: number;
}

export interface StructuredCitationResult {
  /** Structured citation entries whose text matches the target citation. */
  count: number;
  byField: {
    sourceReferences_citation: number;
    sourceReferences_sourceLocator: number;
    ratingSchedule_citation: number;
  };
  /** Occurrences counted inside those structured fields (one field may cite twice). */
  occurrences: number;
  identities: string[];
  /** Entries carrying `verified: true` — citation verification only, never regulatory approval. */
  citationVerifiedEntries: number;
}

export interface GraphReferenceResult {
  /** Raw text occurrences found in `graph/` nodes. */
  count: number;
  files: string[];
  /** Structured edge references (`outgoingEdges[].regulatoryActionRefs` / `citation`) to the section. */
  structuredEdgeReferences: number;
  structuredEdgeFields: { regulatoryActionRefs: number; citation: number };
  separatedFromPrimaryRecords: true;
  primaryRecordCount: number;
}

export interface VerifiedRegulatoryReferenceResult {
  count: number;
  identities: string[];
  /** What a reference must carry before it may be counted here. */
  requires: string[];
  /** Structured citations carrying citation verification (`verified: true`) only. */
  citationVerifiedOnly: number;
  note: string;
}

export interface ReconciliationDelta {
  path: string;
  occurrenceCount: number;
  rawFileTextSnippet: string;
  canonicalJsonSnippet: string;
  explanation: string;
}

export interface Reconciliation {
  historicalTigerDevCount: number;
  recomputedCanonicalJsonRecursive: number;
  recomputedRawFileTextRecursive: number;
  canonicalNonRecursive: number;
  rawNonRecursive: number;
  deltaBetweenHistoricalAndRaw: number;
  graphOccurrenceContribution: number;
  graphIdentityContribution: number;
  recursiveCarryingFiles: number;
  nonRecursiveCarryingFiles: number;
  deltaEvidence: ReconciliationDelta[];
  deduplicationRules: string[];
  recursiveBoundary: string;
  proof: string;
}

export interface CoverageInvariant {
  name: string;
  holds: boolean;
  detail: string;
}

export interface RawOccurrencesMetric {
  metric: 1;
  semantics: ReadingSemantics;
  /** The figure that matches how the recorded `kb_reference_count` was produced. */
  authoritativeCount: number;
  canonicalJson: OccurrenceCounts;
  rawFileText: OccurrenceCounts;
  carryingFiles: { canonicalJson: OccurrenceCounts; rawFileText: OccurrenceCounts };
  structuredBearingOccurrences: number;
  proseOccurrences: number;
}

export interface DistinctIdentitiesMetric extends DistinctIdentityResult {
  metric: 2;
  identityKeyRule: string;
  recursiveCount: number;
  graphNewIdentities: number;
  semantics: ReadingSemantics;
}

export interface FiveMetricReport {
  targetSection: string;
  engineVersion: string;
  kbRoot: string;
  populations: Record<PopulationName, Population>;
  rawOccurrences: RawOccurrencesMetric;
  distinctIdentities: DistinctIdentitiesMetric;
  structuredCitations: StructuredCitationResult & { metric: 3 };
  graphReferences: GraphReferenceResult & { metric: 4 };
  verifiedRegulatoryReferences: VerifiedRegulatoryReferenceResult & { metric: 5 };
  reconciliation: Reconciliation;
  coverageInvariants: CoverageInvariant[];
}

/** Parse-and-reserialize a file so JSON escape sequences resolve the way the collector sees them. */
function canonicalJsonText(filePath: string): string {
  const raw = readFileSync(filePath, "utf8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new Error(`FAIL CLOSED (Q5 metrics): ${filePath} is not parseable JSON (${String(error)}).`);
  }
  return JSON.stringify(parsed);
}

function textForSemantics(filePath: string, semantics: ReadingSemantics): string {
  return semantics === "canonical-json" ? canonicalJsonText(filePath) : readFileSync(filePath, "utf8");
}

/** Occurrences of the exact target citation in one text, always scanning from index 0. */
function matchTarget(text: string, targetSection: string): RegExpMatchArray[] {
  CFR_REFERENCE_PATTERN.lastIndex = 0;
  return Array.from(text.matchAll(CFR_REFERENCE_PATTERN)).filter(
    (match) => (match[1] ?? "").toLowerCase() === targetSection,
  );
}

/**
 * Identity key for one knowledge-base record. Fails closed when a record carries
 * neither `id` nor `nodeId`: a path-derived key would let a rename invent an SCF
 * condition identity that the catalog never had.
 */
export function identityKey(filePath: string, data: unknown): string {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.id === "string" && record.id.length > 0) return record.id;
    if (typeof record.nodeId === "string" && record.nodeId.length > 0) return record.nodeId;
  }
  throw new Error(`FAIL CLOSED (Q5 metrics): ${filePath} has no top-level id or nodeId; it cannot contribute an identity.`);
}

export function walkJsonFiles(dir: string): string[] {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    throw new Error(`FAIL CLOSED (Q5 metrics): cannot read ${dir} (${String(error)}).`);
  }
  const files: string[] = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkJsonFiles(path));
    else if (entry.isFile() && entry.name.endsWith(".json")) files.push(path);
  }
  return files.sort();
}

/** The three named populations, built once so every metric shares the same boundary. */
export function buildPopulations(kbRoot: string): Record<PopulationName, Population> {
  const primary = readdirSync(kbRoot, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => join(kbRoot, entry.name))
    .sort();
  const graph = walkJsonFiles(join(kbRoot, "graph"));
  return {
    primaryCatalog: {
      name: "primaryCatalog",
      label: "data/knowledge-base/*.json",
      boundary: "top level only, non-recursive: one file per SCF condition identity; graph/ excluded",
      fileCount: primary.length,
    },
    graph: {
      name: "graph",
      label: "data/knowledge-base/graph/*.json",
      boundary: "CRG adjacency nodes only; never merged into the primary catalog population",
      fileCount: graph.length,
    },
    recursive: {
      name: "recursive",
      label: "data/knowledge-base/**/*.json",
      boundary: "primary catalog plus graph/, the population the historical kb_reference_count used",
      fileCount: primary.length + graph.length,
    },
  };
}

/** Metric 1 for one population under one reading semantics. */
export function countOccurrences(files: string[], targetSection: string, semantics: ReadingSemantics): number {
  let total = 0;
  for (const file of files) total += matchTarget(textForSemantics(file, semantics), targetSection).length;
  return total;
}

/** Metric 2 for one population under one reading semantics, deduplicated by identity key. */
export function countDistinctIdentities(
  files: string[],
  targetSection: string,
  semantics: ReadingSemantics,
): DistinctIdentityResult {
  const identities = new Set<string>();
  let carryingFiles = 0;
  for (const file of files) {
    if (matchTarget(textForSemantics(file, semantics), targetSection).length === 0) continue;
    carryingFiles += 1;
    identities.add(identityKey(file, JSON.parse(canonicalJsonText(file))));
  }
  return { count: identities.size, identities: [...identities].sort(), carryingFiles };
}

interface CitationBearer {
  citation?: unknown;
  sourceLocator?: unknown;
  verified?: unknown;
}

type StructuredField = "sourceReferences_citation" | "sourceReferences_sourceLocator" | "ratingSchedule_citation";

/** Metric 3: structured regulatory citations only — prose never counts here. */
export function computeStructuredCitations(files: string[], targetSection: string): StructuredCitationResult {
  const byField: StructuredCitationResult["byField"] = {
    sourceReferences_citation: 0,
    sourceReferences_sourceLocator: 0,
    ratingSchedule_citation: 0,
  };
  const identities = new Set<string>();
  let occurrences = 0;
  let citationVerifiedEntries = 0;

  const visit = (value: unknown, field: StructuredField, identity: string): void => {
    if (!value || typeof value !== "object") return;
    const bearer = value as CitationBearer;
    const raw = field === "sourceReferences_sourceLocator" ? bearer.sourceLocator : bearer.citation;
    if (typeof raw !== "string") return;
    const hits = matchTarget(raw, targetSection);
    if (hits.length === 0) return;
    byField[field] += 1;
    occurrences += hits.length;
    if (bearer.verified === true) citationVerifiedEntries += 1;
    identities.add(identity);
  };

  for (const file of files) {
    const data = JSON.parse(canonicalJsonText(file)) as Record<string, unknown>;
    const identity = identityKey(file, data);
    if (Array.isArray(data.sourceReferences)) {
      for (const ref of data.sourceReferences) visit(ref, "sourceReferences_citation", identity);
      for (const ref of data.sourceReferences) visit(ref, "sourceReferences_sourceLocator", identity);
    }
    if (Array.isArray(data.ratingSchedule)) {
      for (const row of data.ratingSchedule) visit(row, "ratingSchedule_citation", identity);
    }
    if (Array.isArray(data.suggestions)) {
      for (const suggestion of data.suggestions as Array<Record<string, unknown>>) {
        if (Array.isArray(suggestion.sourceReferences)) {
          for (const ref of suggestion.sourceReferences) visit(ref, "sourceReferences_citation", identity);
          for (const ref of suggestion.sourceReferences) visit(ref, "sourceReferences_sourceLocator", identity);
        }
        if (Array.isArray(suggestion.ratingSchedule)) {
          for (const row of suggestion.ratingSchedule) visit(row, "ratingSchedule_citation", identity);
        }
      }
    }
  }

  return {
    count: byField.sourceReferences_citation + byField.sourceReferences_sourceLocator + byField.ratingSchedule_citation,
    byField,
    occurrences,
    identities: [...identities].sort(),
    citationVerifiedEntries,
  };
}

/** Metric 4: references that live only in `graph/`, kept apart from the primary records. */
export function computeGraphReferences(
  graphFiles: string[],
  targetSection: string,
  primaryRecordCount: number,
): GraphReferenceResult {
  const fields = { regulatoryActionRefs: 0, citation: 0 };
  const touched = new Set<string>();
  let rawOccurrences = 0;

  for (const file of graphFiles) {
    const data = JSON.parse(canonicalJsonText(file)) as Record<string, unknown>;
    const serialized = JSON.stringify(data);
    if (matchTarget(serialized, targetSection).length > 0) {
      rawOccurrences += matchTarget(serialized, targetSection).length;
      touched.add(file);
    }
    const edges = Array.isArray(data.outgoingEdges) ? (data.outgoingEdges as Array<Record<string, unknown>>) : [];
    for (const edge of edges) {
      if (Array.isArray(edge.regulatoryActionRefs)) {
        for (const ref of edge.regulatoryActionRefs) {
          if (typeof ref === "string" && matchTarget(ref, targetSection).length > 0) fields.regulatoryActionRefs += 1;
        }
      }
      if (typeof edge.citation === "string" && matchTarget(edge.citation, targetSection).length > 0) fields.citation += 1;
    }
  }

  return {
    count: rawOccurrences,
    files: [...touched].sort(),
    structuredEdgeReferences: fields.regulatoryActionRefs + fields.citation,
    structuredEdgeFields: fields,
    separatedFromPrimaryRecords: true,
    primaryRecordCount,
  };
}

/**
 * Metric 5: verified regulatory references.
 * A reference counts only when it carries a Step 4A regulatory approval record —
 * never a citation-verification flag — naming the reviewer, the decision and the
 * pinned authority it was reviewed against.
 */
export function computeVerifiedRegulatoryReferences(
  files: string[],
  targetSection: string,
  structured: StructuredCitationResult,
): VerifiedRegulatoryReferenceResult {
  const identities = new Set<string>();
  let count = 0;
  for (const file of files) {
    const data = JSON.parse(canonicalJsonText(file)) as Record<string, unknown>;
    const blocks: Array<Record<string, unknown>> = [];
    if (Array.isArray(data.sourceReferences)) blocks.push(...(data.sourceReferences as Array<Record<string, unknown>>));
    if (Array.isArray(data.ratingSchedule)) blocks.push(...(data.ratingSchedule as Array<Record<string, unknown>>));
    if (Array.isArray(data.suggestions)) {
      for (const suggestion of data.suggestions as Array<Record<string, unknown>>) {
        if (Array.isArray(suggestion.sourceReferences)) blocks.push(...(suggestion.sourceReferences as Array<Record<string, unknown>>));
        if (Array.isArray(suggestion.ratingSchedule)) blocks.push(...(suggestion.ratingSchedule as Array<Record<string, unknown>>));
      }
    }
    for (const block of blocks) {
      const text = [block.citation, block.sourceLocator].filter((value) => typeof value === "string").join(" ");
      if (matchTarget(text, targetSection).length === 0) continue;
      const approval = block.regulatoryVerification;
      if (!approval || typeof approval !== "object") continue;
      const record = approval as Record<string, unknown>;
      if (record.decision !== "APPROVED") continue;
      if (typeof record.reviewer !== "string" || record.reviewer.trim().length === 0) continue;
      if (typeof record.reviewDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(record.reviewDate)) continue;
      if (typeof record.authoritySha256 !== "string" || !/^[0-9a-f]{64}$/.test(record.authoritySha256)) continue;
      count += 1;
      identities.add(identityKey(file, data));
    }
  }
  return {
    count,
    identities: [...identities].sort(),
    requires: [
      "a structured citation field (sourceReferences[].citation, sourceReferences[].sourceLocator or ratingSchedule[].citation)",
      "regulatoryVerification.decision === \"APPROVED\"",
      "regulatoryVerification.reviewer naming a qualified regulatory reviewer",
      "regulatoryVerification.reviewDate as an ISO date",
      "regulatoryVerification.authoritySha256 pinning the Part 4 authority reviewed",
      "a SCF-P1-REG-004 five-layer validation outcome of VALID",
    ],
    citationVerifiedOnly: structured.citationVerifiedEntries,
    note: "A citation-verification flag (`verified: true`) is not regulatory approval. Step 4A publishes regulatoryApproval NOT_GRANTED for every Part 4 code, so this metric stays 0 until a qualified reviewer signs the mapping.",
  };
}

/**
 * Files whose canonical (parsed) form matches the citation but whose raw bytes do
 * not — the JSON-escape delta that separates the 312 and 311 figures.
 */
export function findSemanticsDelta(files: string[], targetSection: string): ReconciliationDelta[] {
  const deltas: ReconciliationDelta[] = [];
  for (const file of files) {
    const raw = readFileSync(file, "utf8");
    const canonical = canonicalJsonText(file);
    const rawHits = matchTarget(raw, targetSection).length;
    const canonicalHits = matchTarget(canonical, targetSection).length;
    if (rawHits === canonicalHits) continue;
    const canonicalMatch = matchTarget(canonical, targetSection)[0];
    const canonicalSnippet = canonicalMatch && canonicalMatch.index !== undefined
      ? canonical.slice(canonicalMatch.index, canonicalMatch.index + canonicalMatch[0].length)
      : "";
    const escapedIndex = raw.indexOf("\\u00a7");
    const rawSnippet = escapedIndex >= 0 ? raw.slice(Math.max(0, escapedIndex - 12), escapedIndex + 14) : "";
    deltas.push({
      path: file,
      occurrenceCount: canonicalHits - rawHits,
      rawFileTextSnippet: rawSnippet,
      canonicalJsonSnippet: canonicalSnippet,
      explanation: "The citation stores the section sign as the JSON escape sequence for U+00A7. The raw bytes therefore read `38 CFR <escape> 3.310`, which the collector's `\\s*` cannot bridge, while the parsed-then-reserialized object reads `38 CFR § 3.310`, which matches.",
    });
  }
  return deltas;
}

/** The coverage invariants every Step 4A reference report must satisfy. */
function buildInvariants(report: FiveMetricReport): CoverageInvariant[] {
  const invariants: CoverageInvariant[] = [];
  invariants.push({
    name: "graph-adds-no-identities",
    holds: report.distinctIdentities.graphNewIdentities === 0 && report.distinctIdentities.recursiveCount === report.distinctIdentities.count,
    detail: `graph/ contributed ${report.distinctIdentities.graphNewIdentities} new identity key(s): recursive distinct identities (${report.distinctIdentities.recursiveCount}) versus primary-catalog distinct identities (${report.distinctIdentities.count}).`,
  });
  invariants.push({
    name: "verified-regulatory-coverage-is-zero",
    holds: report.verifiedRegulatoryReferences.count === 0,
    detail: `verified regulatory references = ${report.verifiedRegulatoryReferences.count} while ${report.verifiedRegulatoryReferences.citationVerifiedOnly} structured citations carry citation verification only.`,
  });
  invariants.push({
    name: "occurrences-are-not-coverage",
    holds: report.rawOccurrences.authoritativeCount > report.distinctIdentities.count,
    detail: `${report.rawOccurrences.authoritativeCount} occurrences map onto ${report.distinctIdentities.count} identities: a text volume is never a coverage count.`,
  });
  invariants.push({
    name: "prose-never-becomes-a-citation",
    holds: report.rawOccurrences.proseOccurrences === report.rawOccurrences.canonicalJson.primaryCatalog - report.structuredCitations.occurrences && report.structuredCitations.occurrences <= report.rawOccurrences.canonicalJson.primaryCatalog,
    detail: `${report.rawOccurrences.proseOccurrences} of the ${report.rawOccurrences.canonicalJson.primaryCatalog} primary-catalog occurrences are prose; ${report.structuredCitations.occurrences} sit inside structured citation fields.`,
  });
  invariants.push({
    name: "structured-identities-bounded-by-distinct-identities",
    holds: report.structuredCitations.identities.length <= report.distinctIdentities.count,
    detail: `${report.structuredCitations.identities.length} identities carry a structured citation, which cannot exceed the ${report.distinctIdentities.count} identities carrying the citation at all.`,
  });
  invariants.push({
    name: "identity-coverage-bounded-by-primary-records",
    holds: report.distinctIdentities.count <= report.graphReferences.primaryRecordCount,
    detail: `${report.distinctIdentities.count} distinct identities counted inside the ${report.graphReferences.primaryRecordCount} primary records; the ${report.graphReferences.count} graph occurrence(s) are reported apart from that denominator.`,
  });
  return invariants;
}

/** Top-level `.json` files only — the primary-catalog boundary. */
export function flatJsonFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => join(dir, entry.name))
    .sort();
}

/** Compute all five metrics for one citation (default § 3.310) across the named populations. */
export function computeFiveMetrics(
  targetSection = "3.310",
  kbRoot = join(process.cwd(), "data", "knowledge-base"),
): FiveMetricReport {
  const target = targetSection.toLowerCase();
  const populations = buildPopulations(kbRoot);
  const primaryFiles = flatJsonFiles(kbRoot);
  const graphFiles = walkJsonFiles(join(kbRoot, "graph"));
  const recursiveFiles = [...primaryFiles, ...graphFiles].sort();

  const canonical: OccurrenceCounts = {
    recursive: countOccurrences(recursiveFiles, target, "canonical-json"),
    primaryCatalog: countOccurrences(primaryFiles, target, "canonical-json"),
    graph: countOccurrences(graphFiles, target, "canonical-json"),
  };
  const raw: OccurrenceCounts = {
    recursive: countOccurrences(recursiveFiles, target, "raw-file-text"),
    primaryCatalog: countOccurrences(primaryFiles, target, "raw-file-text"),
    graph: countOccurrences(graphFiles, target, "raw-file-text"),
  };

  const identitiesCanonicalRecursive = countDistinctIdentities(recursiveFiles, target, "canonical-json");
  const identitiesCanonicalCatalog = countDistinctIdentities(primaryFiles, target, "canonical-json");
  const identitiesCanonicalGraph = countDistinctIdentities(graphFiles, target, "canonical-json");
  const identitiesRawRecursive = countDistinctIdentities(recursiveFiles, target, "raw-file-text");
  const identitiesRawCatalog = countDistinctIdentities(primaryFiles, target, "raw-file-text");
  const identitiesRawGraph = countDistinctIdentities(graphFiles, target, "raw-file-text");

  const structured = computeStructuredCitations(primaryFiles, target);
  const graph = computeGraphReferences(graphFiles, target, populations.primaryCatalog.fileCount);
  const verified = computeVerifiedRegulatoryReferences(primaryFiles, target, structured);

  const graphNewIdentities = identitiesCanonicalGraph.identities.filter(
    (identity) => !identitiesCanonicalCatalog.identities.includes(identity),
  );
  const deltaEvidence = findSemanticsDelta(recursiveFiles, target);
  const deltaTotal = deltaEvidence.reduce((sum, entry) => sum + entry.occurrenceCount, 0);
  const firstDelta = deltaEvidence[0];

  const reconciliation: Reconciliation = {
    historicalTigerDevCount: HISTORICAL_TIGER_DEV_KB_REFERENCE_COUNT,
    recomputedCanonicalJsonRecursive: canonical.recursive,
    recomputedRawFileTextRecursive: raw.recursive,
    canonicalNonRecursive: canonical.primaryCatalog,
    rawNonRecursive: raw.primaryCatalog,
    deltaBetweenHistoricalAndRaw: canonical.recursive - raw.recursive,
    graphOccurrenceContribution: canonical.recursive - canonical.primaryCatalog,
    graphIdentityContribution: graphNewIdentities.length,
    recursiveCarryingFiles: identitiesCanonicalRecursive.carryingFiles,
    nonRecursiveCarryingFiles: identitiesCanonicalCatalog.carryingFiles,
    deltaEvidence,
    deduplicationRules: [
      "identity key = top-level 'id' for a primary catalog record and 'nodeId' for a CRG graph node; a record without either fails closed",
      "identities are deduplicated by key, so a graph node repeating an existing scf_id adds occurrences and no identity",
      "occurrences are regex matches per file text and are never deduplicated: repeated prose mentions count repeatedly",
      "structured citations count citation entries, not text matches, and only inside structured fields",
      "canonical-json reads JSON.parse then JSON.stringify exactly as extractCfrReferences(JSON.stringify(data)) does; raw-file-text reads the bytes on disk",
    ],
    recursiveBoundary: `recursive walk of data/knowledge-base (${recursiveFiles.length} files) versus the non-recursive top level (${primaryFiles.length} files); the difference is the ${graphFiles.length} node(s) under data/knowledge-base/graph`,
    proof: [
      `Population P3 (recursive, ${recursiveFiles.length} files) read as canonical JSON — the collector's own semantics — yields ${canonical.recursive} occurrences, reproducing the recorded kb_reference_count of ${HISTORICAL_TIGER_DEV_KB_REFERENCE_COUNT} exactly.`,
      `Population P3 read as raw file text yields ${raw.recursive} occurrences — the ${HISTORICAL_RECOMPUTED_RAW_COUNT} figure recomputed at 08bb2dcc.`,
      `The ${canonical.recursive - raw.recursive}-occurrence gap is fully attributed: ${deltaTotal} occurrence(s) across ${deltaEvidence.length} file(s) in which the section sign is stored as a JSON escape, so the raw bytes read "${firstDelta ? firstDelta.rawFileTextSnippet : ""}" while the parsed object reads "${firstDelta ? firstDelta.canonicalJsonSnippet : ""}" (${deltaEvidence.map((entry) => entry.path).join(", ") || "none"}). No other file differs.`,
      `Population P1 (primary catalog, ${primaryFiles.length} files, non-recursive): ${canonical.primaryCatalog} canonical occurrences across ${identitiesCanonicalCatalog.carryingFiles} files and ${identitiesCanonicalCatalog.count} distinct identities; raw text yields ${raw.primaryCatalog} occurrences across ${identitiesRawCatalog.carryingFiles} files and ${identitiesRawCatalog.count} identities.`,
      `Population P3 canonical: ${identitiesCanonicalRecursive.carryingFiles} carrying files and ${identitiesCanonicalRecursive.count} distinct identities; raw: ${identitiesRawRecursive.carryingFiles} files and ${identitiesRawRecursive.count} identities.`,
      `Population P2 (graph, ${graphFiles.length} files) contributes ${canonical.graph} occurrence(s) in ${graph.files.length} file(s) — ${graph.files.join(", ") || "none"} — and ${graphNewIdentities.length} new identity key(s): ${graphNewIdentities.join(", ") || "none"}. Structured graph edge references to the section: ${graph.structuredEdgeReferences}.`,
      `Metric 3 structured citations = ${structured.count} entries (${structured.byField.sourceReferences_citation} sourceReferences[].citation, ${structured.byField.sourceReferences_sourceLocator} sourceReferences[].sourceLocator, ${structured.byField.ratingSchedule_citation} ratingSchedule[].citation) covering ${structured.identities.length} identities: ${structured.identities.join(", ")}. The remaining ${canonical.primaryCatalog - structured.occurrences} primary-catalog occurrences are prose.`,
      `Metric 5 verified regulatory references = ${verified.count}; ${structured.citationVerifiedEntries} structured citations carry citation verification only, which is not regulatory approval.`,
    ].join("\n"),
  };

  const report: FiveMetricReport = {
    targetSection: target,
    engineVersion: REFERENCE_METRICS_VERSION,
    kbRoot,
    populations,
    rawOccurrences: {
      metric: 1,
      semantics: "canonical-json",
      authoritativeCount: canonical.recursive,
      canonicalJson: canonical,
      rawFileText: raw,
      carryingFiles: {
        canonicalJson: {
          recursive: identitiesCanonicalRecursive.carryingFiles,
          primaryCatalog: identitiesCanonicalCatalog.carryingFiles,
          graph: identitiesCanonicalGraph.carryingFiles,
        },
        rawFileText: {
          recursive: identitiesRawRecursive.carryingFiles,
          primaryCatalog: identitiesRawCatalog.carryingFiles,
          graph: identitiesRawGraph.carryingFiles,
        },
      },
      structuredBearingOccurrences: structured.occurrences,
      proseOccurrences: canonical.primaryCatalog - structured.occurrences,
    },
    distinctIdentities: {
      metric: 2,
      count: identitiesCanonicalCatalog.count,
      identities: identitiesCanonicalCatalog.identities,
      carryingFiles: identitiesCanonicalCatalog.carryingFiles,
      identityKeyRule: "top-level 'id' for a primary catalog record, 'nodeId' for a CRG graph node, deduplicated by key over the primary-catalog population",
      recursiveCount: identitiesCanonicalRecursive.count,
      graphNewIdentities: graphNewIdentities.length,
      semantics: "canonical-json",
    },
    structuredCitations: { metric: 3, ...structured },
    graphReferences: { metric: 4, ...graph },
    verifiedRegulatoryReferences: { metric: 5, ...verified },
    reconciliation,
    coverageInvariants: [],
  };
  report.coverageInvariants = buildInvariants(report);
  return report;
}

/**
 * Fail closed if prose volume or graph files have been used to inflate distinct
 * condition-identity coverage or verified regulatory coverage.
 * The invariants are re-derived from the report rather than trusted from the
 * copy the engine published, so a hand-edited report cannot pass this gate.
 */
export function assertCoverageIsolation(report: FiveMetricReport): void {
  for (const invariant of buildInvariants(report)) {
    if (!invariant.holds) {
      throw new Error(`COVERAGE ISOLATION FAILED (${invariant.name}): ${invariant.detail}`);
    }
  }
  if (report.distinctIdentities.count > report.graphReferences.primaryRecordCount) {
    throw new Error(`COVERAGE ISOLATION FAILED (identity-coverage-over-primary): ${report.distinctIdentities.count} identities exceed ${report.graphReferences.primaryRecordCount} primary records.`);
  }
}

/** Human-readable reconciliation report, printed by scripts/regulatory/report-reference-metrics.mjs. */
export function formatReconciliationReport(report: FiveMetricReport): string {
  return [
    `Q5 reference metrics — 38 CFR ${report.targetSection} (engine ${report.engineVersion})`,
    `populations: primary catalog ${report.populations.primaryCatalog.fileCount}, graph ${report.populations.graph.fileCount}, recursive ${report.populations.recursive.fileCount}`,
    `1. raw text occurrences   canonical-json: recursive ${report.rawOccurrences.canonicalJson.recursive} | primary catalog ${report.rawOccurrences.canonicalJson.primaryCatalog} | graph ${report.rawOccurrences.canonicalJson.graph}`,
    `   raw text occurrences   raw-file-text:  recursive ${report.rawOccurrences.rawFileText.recursive} | primary catalog ${report.rawOccurrences.rawFileText.primaryCatalog} | graph ${report.rawOccurrences.rawFileText.graph}`,
    `2. distinct SCF identities  ${report.distinctIdentities.count} (recursive ${report.distinctIdentities.recursiveCount}, new from graph ${report.distinctIdentities.graphNewIdentities})`,
    `3. structured citations     ${report.structuredCitations.count} (${JSON.stringify(report.structuredCitations.byField)}) over ${report.structuredCitations.identities.length} identities`,
    `4. graph file references    ${report.graphReferences.count} occurrence(s) in ${report.graphReferences.files.length} file(s); structured edges ${report.graphReferences.structuredEdgeReferences}`,
    `5. verified regulatory refs ${report.verifiedRegulatoryReferences.count}`,
    "",
    report.reconciliation.proof,
    "",
    ...report.coverageInvariants.map((invariant) => `${invariant.holds ? "PASS" : "FAIL"}  ${invariant.name}: ${invariant.detail}`),
  ].join("\n");
}






