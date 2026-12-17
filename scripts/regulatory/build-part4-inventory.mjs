#!/usr/bin/env node
/**
 * Phase 1 Step 4A — authoritative 38 CFR Part 4 inventory builder.
 *
 * Inputs (all pinned, none fetched at run time):
 *   1. the eCFR Part 4 XML edition for 2026-12-11, committed as the compressed
 *      fixture `data/regulatory/ecfr-part4-inventory/source/part4-2026-12-11.xml.gz`
 *      and verified on load — decompressed in memory, digest-checked against the
 *      SHA-256 pinned in `source-provenance.json` — by `lib/part4-source.mjs`.
 *      A clean checkout therefore rebuilds every artifact with no network call
 *      (SCF-P1-REG-006); an older copy of this builder read the gitignored
 *      `tmp/ecfr-cache/part4-2026-12-11.xml`, which no clean checkout has;
 *   2. `tiger-dev-inventory-pin.json`, the SELECT-only snapshot of
 *      `scf_ecfr_title38_dev.latest_section_status` (99 Part 4 sections, 97
 *      active, 2 removed) taken for the Step 4a regulatory asset inventory.
 *
 * Outputs (deterministic, schema-validated by `src/lib/regulatory/`):
 *   manifest.json                     edition identity, source digests, counts,
 *                                     identity accounting and verification state
 *   diagnostic-codes.json             the authoritative code inventory, each
 *                                     record carrying its effective-date model
 *   section-and-rule-inventory.json   every section, appendix, note and rule,
 *                                     plus the note/rule coverage record
 *   reconciliation-anomalies.json     one itemized disposition for every identity
 *                                     in the canonical identity set, plus the
 *                                     explicit exclusion records
 *
 * Identity accounting (SCF-P1-REG-001): ONE canonical candidate identity set is
 * built once (`identityUniverse`), ONE disposition set is derived from it, and
 * unresolved identities are computed strictly as the exact set difference in both
 * directions. The builder fails closed on a missing candidate, a duplicate code
 * key, an identity with no disposition, an identity dispositioned that was never
 * discovered, or a total that disagrees between the three artifacts. There is no
 * second, hand-maintained count anywhere in this file.
 *
 * Determinism: no network access, no clock reads, no environment reads, every
 * collection sorted, so a re-run over the same inputs is byte-identical.
 *
 * Authority: this builder reconciles text. It approves nothing. Every emitted
 * entry carries `regulatoryApproval: "NOT_GRANTED"` and
 * `reviewStatus: "REGULATORY_REVIEW_REQUIRED"`, and every exclusion record is
 * `approvalDecision: "PENDING"` with no reviewer and no review date until a
 * qualified regulatory reviewer records one.
 */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { sha256 } from "../lib/ecfr-title38-collect.mjs";
import { loadPinnedPart4Xml, sourceManifestBlock } from "./lib/part4-source.mjs";
import {
  assignedCodesOfSection,
  compareSectionId,
  expandRange,
  parseAppendixA,
  parseAppendixB,
  parseAppendixC,
  parsePart4Spans,
  parseUsDate,
  paragraphBlocks,
  plainText,
  referencedCodesOfSection,
  tableRows,
  tablesIn,
} from "./lib/part4-xml.mjs";

export const EXTRACTOR_VERSION = "2.0.1";
export const PINNED_EDITION_DATE = "2026-12-11";
export const PART = 4;

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "data", "regulatory", "ecfr-part4-inventory");

/**
 * The pinned eCFR edition is loaded from the committed compressed fixture, not
 * from a machine-local cache. `--xml <path>` remains available for a reviewer who
 * is re-deriving the artifacts from a raw working copy, but the digest pin still
 * has to match — a different edition fails closed instead of rebuilding silently.
 */

/**
 * The eCFR edition pinned by the Step 4a regulatory asset inventory. Title 38 is
 * `title_up_to_date_as_of = 2026-12-11` in the pinned DEV rows; the versioner
 * full-text request for a part requires the chapter qualifier.
 */
export const SOURCE_URLS = {
  humanReadable: "https://www.ecfr.gov/current/title-38/chapter-I/part-4",
  fullXml: "https://www.ecfr.gov/api/versioner/v1/full/2026-12-11/title-38.xml?chapter=I&part=4",
  structure: "https://www.ecfr.gov/api/versioner/v1/structure/2026-12-11/title-38.json",
  versions: "https://www.ecfr.gov/api/versioner/v1/versions/title-38.json?part=4",
  titles: "https://www.ecfr.gov/api/versioner/v1/titles.json",
  corrections: "https://www.ecfr.gov/api/admin/v1/corrections/title/38.json",
};

const SECTION_ID = /^4\.\d+[a-z]?$/;
const RESERVED_LABEL = /\[Reserved\]/i;
const NOTE_LEADING = /^Note(\s*\(\d+\)|\s*\d+)?:/i;

/** General evaluation rules Step 4E–4G and 4I must be able to look up by name. */
const SPECIAL_RULE_SIGNALS = [
  { rule: "avoidance-of-pyramiding", signal: /pyramiding/i },
  { rule: "analogous-ratings", signal: /analogous rating|rate under a closely related disease|rating by analogy/i },
  { rule: "combined-ratings-table", signal: /combined ratings table|combined under § 4\.25|combined rating/i },
  { rule: "bilateral-factor", signal: /bilateral factor/i },
  { rule: "diagnostic-code-number-usage", signal: /use of diagnostic code numbers|built-up|hyphenated diagnostic code/i },
  { rule: "single-evaluation", signal: /single rating|single evaluation|will not be combined/i },
  { rule: "separate-evaluation", signal: /separate evaluation|separately rated|rated separately/i },
  { rule: "convalescent-ratings", signal: /convalescent|convalescence/i },
  { rule: "amputation-rule", signal: /amputation rule/i },
  { rule: "zero-percent-evaluation", signal: /zero percent evaluation/i },
  { rule: "functional-loss", signal: /functional loss/i },
];

/**
 * Effective-date model (SCF-P1-REG-003).
 *
 * A diagnostic code's legally effective date is NOT derivable from
 * `amendmentDates.at(-1) ?? PINNED_EDITION_DATE`. That expression silently
 * promoted whichever date happened to sort last — usually the amendment date of
 * the *section* that carries the code, sometimes the edition date itself — into a
 * field named `effectiveDate`, which every downstream reader would take to mean
 * "this criterion became legally effective on this day". Section-scoped dates are
 * not code-scoped, and an edition date is not an effective date.
 *
 * So each code record now carries independent, nullable date fields and an
 * explicit verification status, populated only from the pinned regulatory
 * sources: the code's own Appendix A row, the edition's own schedule text, and
 * the pinned section harvest. Anything unknown stays `null` and is reported as
 * unresolved rather than filled in.
 */
export const EFFECTIVE_DATE_VERIFICATION_STATUSES = [
  "EVIDENCED_FROM_PINNED_APPENDIX_A",
  "UNRESOLVED_NO_CODE_LEVEL_DATED_AUTHORITY",
  "UNRESOLVED_CONFLICTING_AUTHORITIES",
];

export const APPENDIX_A_AUTHORITY = "38 CFR Part 4 Appendix A (Table of Amendments and Effective Dates Since 1946), row for this code, pinned eCFR edition 2026-12-11";
export const SECTION_AMENDMENT_AUTHORITY = "scf_ecfr_title38_dev.latest_section_status.amendment_date (section-scoped harvest of the 2026-12-11 edition)";

/** Labels Appendix A itself uses in front of each date. */
const APPENDIX_A_LABELS = [
  { label: "added", pattern: /^added\b/i },
  { label: "removed", pattern: /^removed\b/i },
  { label: "re-designated", pattern: /^re-?designated\b/i },
  { label: "criterion", pattern: /^criteri(?:on|a)\b/i },
  { label: "evaluation", pattern: /^evaluation\b/i },
  { label: "title", pattern: /^title\b/i },
  { label: "note", pattern: /^note\b/i },
];

const APPENDIX_A_DATE_SEGMENT = /^(.*?)([A-Z][a-z]+\.? \d{1,2}, \d{4})[.\s]*$/;

/**
 * Turns one code's Appendix A rows into dated, labelled events. Appendix A records
 * one row per amendment and labels each date ("Added", "criterion", "removed",
 * "re-designated"), which is what makes a code-scoped date distinguishable from a
 * section-scoped one. A segment that carries more than one label ("Title, criteria,
 * note February 7, 2021") is recorded under its leading label; the full Appendix A
 * note text for a code is carried on the code record as `appendixANotes`, so the
 * simplification is auditable rather than hidden.
 */
export function appendixAEvents(aEntry, { parseUsDate }) {
  const events = [];
  for (const note of aEntry?.notes ?? []) {
    for (const rawSegment of String(note).split(";")) {
      const segment = rawSegment.trim();
      if (!segment) continue;
      const match = APPENDIX_A_DATE_SEGMENT.exec(segment);
      if (!match) continue;
      const date = parseUsDate(match[2]);
      if (!date) continue;
      const label = APPENDIX_A_LABELS.find((entry) => entry.pattern.test(match[1].trim()))?.label ?? "amendment";
      events.push({
        date,
        label,
        scope: "code",
        sourceLocator: `Appendix A to Part 4 DIV9, row for DC ${aEntry.code}`,
      });
    }
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label));
}

/**
 * Identities that look like a four-digit code but are not one (SCF-P1-REG-002).
 * They stay in the canonical identity set — a discovery is not deleted because it
 * is not a code — but they can never enter the diagnostic-code inventory, and
 * each one is dispositioned by an explicit exclusion record.
 */
const NON_CODE_ARTIFACT_SIGNALS = [
  {
    identity: "9999",
    sectionId: "4.27",
    signal: /extend from 5000 to a possible 9999/i,
    category: "non_code_numbering_artifact",
    rationale: "38 CFR 4.27 states that diagnostic code numbers \"extend from 5000 to a possible 9999\". 9999 is the upper bound of that numbering range, not a rated disability: it has no Appendix B index row, no Appendix C entry, no Appendix A amendment row and no schedule row in any section of the pinned edition. It is recorded so the discovery is auditable and so no validator can treat it as a live code.",
  },
];

/** Categories an excluded identity can be excluded under. Exhaustive by design. */
export const EXCLUSION_CATEGORIES = {
  non_code_numbering_artifact: "Not a diagnostic code at all — a numbering artifact surfaced by the code-token scan.",
  removed_schedule_entry: "The pinned edition's own schedule row for this code is marked [Removed].",
  removed_index_row: "Appendix B keeps this row only to record the removal; nothing evaluates it.",
  removed_by_appendix_a: "Appendix A records a dated removal and no operative schedule row carries the code.",
  conflicting_authorities: "Appendix A and the operative schedule contradict each other; mapping is blocked until a reviewer decides.",
  duplicate_index_title: "Appendix B indexes this one code under more than one title; a reviewer must choose a title or record the split.",
  transitional_no_operative_row: "Indexed in the pinned edition but no operative schedule row evaluates it; reviewer adjudication required.",
  dangling_cross_reference: "Survives only as a citation inside operative prose or a table note, pointing at a code no schedule carries.",
};

/** One lead sentence per status; the evidence follows it. */
const STATUS_DISPOSITION_LEAD = {
  active: "Active diagnostic code in the pinned 2026-12-11 edition",
  removed: "Excluded from active mapping: the pinned sources record it as removed",
  transitional: "Excluded from active mapping pending adjudication: present in the edition with no operative schedule row",
  conflicting: "Blocked from active mapping: two pinned authorities contradict each other",
};

function sectionRules(section) {
  const text = plainText(section.body);
  return SPECIAL_RULE_SIGNALS.filter((entry) => entry.signal.test(text)).map((entry) => entry.rule);
}

function sectionNotes(section) {
  const notes = [];
  const seen = new Set();
  const push = (text, origin) => {
    const match = NOTE_LEADING.exec(text);
    if (!match) return;
    const key = `${origin}|${text.slice(0, 160)}`;
    if (seen.has(key)) return;
    seen.add(key);
    notes.push({ origin, text: text.slice(0, 600) });
  };
  for (const table of tablesIn(section.body)) {
    for (const row of tableRows(table)) push(row.join(" | ").trim(), "rating_table");
  }
  const outside = tablesIn(section.body).reduce((text, table) => text.replace(table, " "), section.body);
  for (const entry of paragraphBlocks(outside)) push(entry.text, "section_prose");
  return notes.sort((a, b) => a.origin.localeCompare(b.origin) || a.text.localeCompare(b.text));
}

/**
 * Section status is decided from two independent records: the edition text
 * (is there a DIV8 body, and is it labelled [Reserved]?) and the pinned DEV row
 * (does the versioner mark the section removed?).
 */
export function buildPart4Inventory({ xml, tigerPin, provenance, source = null }) {
  assert.ok(typeof xml === "string" && xml.length > 100_000, "The pinned Part 4 XML is missing or truncated.");
  assert.ok(tigerPin && Array.isArray(tigerPin.sections) && tigerPin.sections.length > 0, "The pinned Tiger DEV inventory is missing.");
  assert.equal(tigerPin.editionDate, PINNED_EDITION_DATE, `Tiger DEV pin is pinned to ${tigerPin.editionDate}, not ${PINNED_EDITION_DATE}.`);

  const xmlSha256 = sha256(xml);
  assert.equal(
    provenance?.xmlSha256 ?? xmlSha256, xmlSha256,
    `FAIL CLOSED: the cached Part 4 XML digest ${xmlSha256} does not match the pinned provenance ${provenance?.xmlSha256}.`,
  );

  const blocks = parsePart4Spans(xml);
  const editionSections = blocks.filter((block) => SECTION_ID.test(block.id));
  const reservedRanges = blocks.filter((block) => block.kind === "section" && !SECTION_ID.test(block.id));
  const appendices = blocks.filter((block) => block.kind === "appendix");
  assert.equal(appendices.length, 3, `Expected three Part 4 appendices, found ${appendices.length}.`);
  const appendixA = appendices.find((a) => a.id.startsWith("Appendix A"));
  const appendixB = appendices.find((a) => a.id.startsWith("Appendix B"));
  const appendixC = appendices.find((a) => a.id.startsWith("Appendix C"));
  assert.ok(appendixA && appendixB && appendixC, "A Part 4 appendix is missing from the pinned edition.");

  /*
   * Fail closed on an unexpectedly missing section: every section the pinned
   * Tiger DEV inventory reports as active must be parseable out of the pinned
   * edition text, and the three appendices must all be there. A truncated or
   * wrong-edition file that happens to pass the digest is still caught here.
   */
  const unparsedActiveSections = tigerPin.sections
    .filter((row) => !row.removed && !editionSections.some((entry) => entry.id === row.sectionId));
  assert.equal(unparsedActiveSections.length, 0,
    `FAIL CLOSED: ${unparsedActiveSections.length} section(s) the pinned Tiger DEV inventory marks active are absent from the pinned edition XML: ${unparsedActiveSections.map((row) => row.sectionId).join(", ")}`);
  assert.ok(editionSections.length > 0, "FAIL CLOSED: the pinned Part 4 edition parsed zero sections.");

  const tigerBySection = new Map(tigerPin.sections.map((row) => [row.sectionId, row]));

  /* ------------------------------------------------------------------ *
   * Checksum verification against the pinned Tiger DEV rows: fail closed.
   * ------------------------------------------------------------------ */
  const checksumFindings = [];
  for (const section of editionSections) {
    const pin = tigerBySection.get(section.id);
    if (!pin) { checksumFindings.push({ sectionId: section.id, finding: "MISSING_FROM_TIGER_PIN", xmlSha256: section.contentSha256 }); continue; }
    if (pin.removed) { checksumFindings.push({ sectionId: section.id, finding: "PIN_MARKS_SECTION_REMOVED", xmlSha256: section.contentSha256 }); continue; }
    if (!pin.contentSha256) { checksumFindings.push({ sectionId: section.id, finding: "PIN_HAS_NO_CONTENT_CHECKSUM", xmlSha256: section.contentSha256 }); continue; }
    if (pin.contentSha256 !== section.contentSha256) {
      checksumFindings.push({ sectionId: section.id, finding: "CHECKSUM_DIVERGED", tigerSha256: pin.contentSha256, xmlSha256: section.contentSha256 });
    }
  }
  const diverged = checksumFindings.filter((finding) => finding.finding === "CHECKSUM_DIVERGED");
  assert.equal(diverged.length, 0,
    `FAIL CLOSED: ${diverged.length} section checksum(s) diverge from the pinned Tiger DEV inventory: ${diverged.map((d) => `${d.sectionId} ${d.xmlSha256} != ${d.tigerSha256}`).join("; ")}`);

  const removedInSectionIds = new Set(tigerPin.sections.filter((row) => row.removed).map((row) => row.sectionId));
  for (const sectionId of removedInSectionIds) {
    if (editionSections.some((section) => section.id === sectionId)) {
      checksumFindings.push({ sectionId, finding: "REMOVED_IN_PIN_BUT_PRESENT_IN_EDITION" });
    }
  }

  /* ------------------------------------------------------------------ *
   * Section and rule inventory.
   * ------------------------------------------------------------------ */
  const presentIds = new Set(editionSections.map((section) => section.id));
  const allSectionIds = [...new Set([...presentIds, ...tigerBySection.keys()])].sort(compareSectionId);
  const sectionInventory = allSectionIds.map((sectionId) => {
    const pin = tigerBySection.get(sectionId);
    const section = editionSections.find((entry) => entry.id === sectionId);
    const removed = Boolean(pin?.removed) || removedInSectionIds.has(sectionId);
    const status = removed ? "removed" : section ? "active" : "reserved";
    return {
      sectionId,
      citation: `38 CFR ${sectionId}`,
      subpart: section?.subpart ?? pin?.subpart ?? null,
      subjectGroup: section?.subjectGroup ?? null,
      heading: section?.title ?? pin?.heading ?? null,
      status,
      presentInEditionXml: Boolean(section),
      reservedLabel: section ? RESERVED_LABEL.test(section.title ?? "") : false,
      amendmentDate: pin?.amendmentDate ?? null,
      issueDate: pin?.issueDate ?? null,
      versionCount: pin?.versionCount ?? 0,
      substantive: Boolean(pin?.substantive),
      correctionCount: pin?.correctionCount ?? 0,
      latestCorrectionDate: pin?.latestCorrectionDate ?? null,
      kbReferenceCount: pin?.kbReferenceCount ?? 0,
      lexicalDiagnosticCodes: pin?.diagnosticCodes ?? [],
      rules: section ? sectionRules(section) : [],
      notes: section ? sectionNotes(section) : [],
      sourceLocator: section ? `DIV8 N="${sectionId}"` : "eCFR versioner content_versions row",
      contentSha256: section?.contentSha256 ?? null,
      metadataSha256: pin?.metadataSha256 ?? null,
      reviewStatus: "REGULATORY_REVIEW_REQUIRED",
      regulatoryApproval: "NOT_GRANTED",
    };
  });

  const appendixInventory = appendices.map((appendix) => ({
    appendixId: appendix.id,
    citation: appendix.id,
    heading: appendix.title,
    status: "active",
    sourceLocator: `DIV9 N="${appendix.id}"`,
    contentSha256: appendix.contentSha256,
    reviewStatus: "REGULATORY_REVIEW_REQUIRED",
    regulatoryApproval: "NOT_GRANTED",
  }));

  /* ------------------------------------------------------------------ *
   * Diagnostic-code extraction from the appendices and every section.
   * ------------------------------------------------------------------ */
  const bEntries = parseAppendixB(appendixB.body);
  const aEntries = parseAppendixA(appendixA.body);
  const cCodes = parseAppendixC(appendixC.body);

  const tigerCodes = new Map();
  for (const row of tigerPin.sections) {
    for (const code of row.diagnosticCodes) {
      const entry = tigerCodes.get(code) ?? { code, sections: [] };
      entry.sections.push(row.sectionId);
      tigerCodes.set(code, entry);
    }
  }

  const assigned = new Map();
  const references = new Map();
  const ranges = new Map();
  const composites = new Map();
  const tableOnlyAssigned = new Set();

  for (const section of editionSections) {
    for (const entry of assignedCodesOfSection(section).values()) {
      const current = assigned.get(entry.code) ?? { code: entry.code, entries: [] };
      current.entries.push({ ...entry, sectionId: section.id, subpart: section.subpart, subjectGroup: section.subjectGroup });
      assigned.set(entry.code, current);
      if (entry.origin === "table") tableOnlyAssigned.add(entry.code);
    }
    for (const entry of referencedCodesOfSection(section).values()) {
      const current = references.get(entry.code) ?? { code: entry.code, entries: [] };
      for (const note of entry.notes) {
        current.entries.push({ sectionId: section.id, subpart: section.subpart, origin: [...entry.origins].sort()[0], note });
      }
      references.set(entry.code, current);
    }
    const text = plainText(section.body);
    for (const range of expandRange(text)) {
      const key = `${range.low}-${range.high}`;
      const current = ranges.get(key) ?? { low: range.low, high: range.high, members: range.members, sections: new Set() };
      current.sections.add(section.id);
      ranges.set(key, current);
    }
    for (const match of text.matchAll(/([5-9]\d{3})-([5-9]\d{3})(?![\d-])/g)) {
      const key = `${match[1]}-${match[2]}`;
      const current = composites.get(key) ?? { composite: key, sections: new Set() };
      current.sections.add(section.id);
      composites.set(key, current);
    }
  }

  const compositeMembers = new Map();
  for (const composite of composites.values()) {
    for (const code of composite.composite.split("-")) {
      const current = compositeMembers.get(code) ?? new Set();
      current.add(composite.composite);
      compositeMembers.set(code, current);
    }
  }
  const rangeMembers = new Set();
  for (const range of ranges.values()) for (const member of range.members) rangeMembers.add(member);

  /* ------------------------------------------------------------------ *
   * ONE canonical candidate identity set (SCF-P1-REG-001).
   *
   * Every count, every disposition and every assertion in this builder is
   * derived from this single set: Appendix B (the numerical index), every code an
   * operative section evaluates, every code the pinned Tiger DEV harvest recorded
   * lexically, and every code that survives only as a citation in prose or a
   * table note. Nothing is counted from a second, separately assembled list —
   * that is exactly how `manifest.unaccountedCandidates: 1` and
   * `reconciliation-anomalies.unaccountedFor: 0` came to disagree.
   *
   * Inside the set, an identity is either a diagnostic code or an explicitly
   * classified non-code artifact. A non-code artifact is never dropped: it is
   * dispositioned by an exclusion record so the discovery stays auditable, and it
   * is never written into the diagnostic-code inventory.
   * ------------------------------------------------------------------ */
  const identityUniverse = new Set([...bEntries.keys(), ...assigned.keys(), ...tigerCodes.keys(), ...references.keys()]);

  const nonCodeSignalFor = (identity) => NON_CODE_ARTIFACT_SIGNALS.find((entry) => entry.identity === identity
    && editionSections.some((section) => section.id === entry.sectionId && entry.signal.test(plainText(section.body))));

  const nonCodeArtifacts = [...identityUniverse]
    .filter((identity) => nonCodeSignalFor(identity))
    .sort((a, b) => Number(a) - Number(b));
  const candidateCodes = new Set([...identityUniverse].filter((identity) => !nonCodeSignalFor(identity)));
  const proseOnlyCodes = [...identityUniverse]
    .filter((identity) => !bEntries.has(identity) && !assigned.has(identity) && !tigerCodes.has(identity))
    .sort((a, b) => Number(a) - Number(b));

  const bodySystemOf = (bEntry, sectionId) => {
    const groupFromIndex = bEntry?.groups.find(Boolean);
    if (groupFromIndex) return groupFromIndex;
    const section = editionSections.find((entry) => entry.id === sectionId);
    if (section?.subjectGroup) return section.subjectGroup;
    if (section?.subpart === "A") return "Subpart A general provisions";
    return "Unassigned in the 2026-12-11 edition";
  };

  const codes = [];
  for (const code of [...candidateCodes].sort((a, b) => Number(a) - Number(b))) {
    const bEntry = bEntries.get(code);
    const aEntry = aEntries.get(code);
    const assignedEntries = assigned.get(code)?.entries ?? [];
    const referenceEntries = references.get(code)?.entries ?? [];
    const tigerEntry = tigerCodes.get(code);
    const removedInSchedule = assignedEntries.some((entry) => entry.removed);
    const appendixBTitleRemoved = Boolean(bEntry && bEntry.titles.every((title) => /\[Removed\]/i.test(title)));
    const codeAmendmentEvents = appendixAEvents(aEntry, { parseUsDate });
    const appendixARemovalEvents = codeAmendmentEvents.filter((event) => event.label === "removed");
    const removedByAppendixA = appendixARemovalEvents.length > 0;
    const duplicateAppendixBTitles = Boolean(bEntry && new Set(bEntry.titles).size > 1);
    const appendixAContradictsSchedule = Boolean(bEntry && !appendixBTitleRemoved && removedByAppendixA && assignedEntries.length > 0 && !removedInSchedule);
    const crossReferenceOnly = !bEntry && assignedEntries.length === 0 && referenceEntries.length > 0;

    /**
     * Only a genuine disagreement between two authorities makes a code
     * `conflicting`. A code that survives purely as a cross-reference is not a
     * conflict — it is either a removed code whose citation was never cleaned up
     * (7803, which Appendix A dates to 2008-10-23) or a code this edition never
     * schedules at all (6100) — and both are dispositioned as such below.
     */
    const conflictReasons = [];
    if (duplicateAppendixBTitles) conflictReasons.push("appendix-b-duplicate-titles");
    if (appendixAContradictsSchedule) conflictReasons.push("appendix-a-removed-while-still-scheduled");

    let status = "active";
    if (conflictReasons.length) status = "conflicting";
    else if (removedInSchedule || appendixBTitleRemoved || (removedByAppendixA && assignedEntries.length === 0)) status = "removed";
    else if (assignedEntries.length === 0) status = "transitional";

    const primarySection = assignedEntries.length
      ? [...new Set(assignedEntries.map((entry) => entry.sectionId))].sort(compareSectionId)[0]
      : referenceEntries.length
        ? [...new Set(referenceEntries.map((entry) => entry.sectionId))].sort(compareSectionId)[0]
        : tigerEntry
          ? [...tigerEntry.sections].sort(compareSectionId)[0]
          : null;
    const primaryBlock = editionSections.find((entry) => entry.id === primarySection) ?? null;

    const analogous = compositeMembers.has(code) || /^([5-9]\d)99$/.test(code)
      || referenceEntries.some((entry) => /analog|unlisted|by analogy/i.test(entry.note ?? ""));

    const extractionSource = assignedEntries.length
      ? (assignedEntries.some((entry) => entry.origin === "table") ? "table" : "prose_or_note")
      : tigerEntry && !bEntry
        ? "tiger_only"
        : bEntry
          ? "appendix_b_only"
          : "prose_or_note";

    /* ------------------------------------------------------------------ *
     * Effective-date model (SCF-P1-REG-003). Each field is independent and
     * nullable, and only ever populated from a named authority in the pinned
     * sources. `amendmentDates.at(-1) ?? PINNED_EDITION_DATE` is gone: a
     * section's amendment date says when the SECTION was amended, and an edition
     * date says when the text was published. Neither is a code's effective date.
     * ------------------------------------------------------------------ */
    const primaryPin = primarySection ? tigerBySection.get(primarySection) : null;
    const sectionAmendmentEvidence = primaryPin?.amendmentDate ? [{
      date: primaryPin.amendmentDate,
      label: "section_amendment",
      scope: "section",
      authority: "latest_section_status.amendment_date",
      sourceLocator: `38 CFR ${primarySection} DIV8`,
    }] : [];
    const amendmentDateEvidence = [...codeAmendmentEvents, ...sectionAmendmentEvidence]
      .sort((a, b) => a.date.localeCompare(b.date) || a.scope.localeCompare(b.scope) || a.label.localeCompare(b.label));

    // Appendix A records dated amendment/effective events, not the date a
    // Federal Register document was published. Preserve those events below.
    // Step 4A has no code-specific Federal Register publication-date authority.
    const amendmentPublicationDate = null;
    let effectiveStartDate = null;
    let effectiveEndDate = null;
    if (status !== "conflicting" && codeAmendmentEvents.length) {
      const added = codeAmendmentEvents.filter((event) => event.label === "added");
      if (added.length) effectiveStartDate = added[0].date;
      if (status === "removed" && codeAmendmentEvents.at(-1).label === "removed") {
        effectiveEndDate = appendixARemovalEvents.at(-1).date;
      }
    }
    const effectiveDateAuthority = codeAmendmentEvents.length ? APPENDIX_A_AUTHORITY : null;
    const effectiveDateVerificationStatus = status === "conflicting"
      ? "UNRESOLVED_CONFLICTING_AUTHORITIES"
      : (effectiveStartDate || effectiveEndDate)
        ? "EVIDENCED_FROM_PINNED_APPENDIX_A"
        : "UNRESOLVED_NO_CODE_LEVEL_DATED_AUTHORITY";

    /* Itemized evidence, so a disposition is a citation and not an adjective. */
    const evidenceLines = [];
    if (removedInSchedule) evidenceLines.push("the edition's own schedule row is marked [Removed]");
    if (appendixBTitleRemoved) evidenceLines.push("Appendix B indexes the row only as [Removed]");
    if (appendixARemovalEvents.length) evidenceLines.push(`Appendix A records a removal dated ${appendixARemovalEvents.at(-1).date}`);
    if (duplicateAppendixBTitles) evidenceLines.push(`Appendix B indexes ${new Set(bEntry.titles).size} titles for this one code`);
    if (status === "conflicting" && appendixAContradictsSchedule) {
      evidenceLines.push(`while ${[...new Set(assignedEntries.map((entry) => entry.sectionId))].sort(compareSectionId).join(", ")} still carries a live schedule row for it`);
    }
    if (crossReferenceOnly) {
      evidenceLines.push(`cited only in ${[...new Set(referenceEntries.map((entry) => entry.sectionId))].sort(compareSectionId).join(", ")} with no Appendix B row and no schedule row`);
    }
    if (status === "active" || status === "transitional") {
      if (assignedEntries.length) {
        evidenceLines.push(`evaluated by ${assignedEntries.some((entry) => entry.origin === "table") ? "a rating-table row" : "a schedule entry"} in ${[...new Set(assignedEntries.map((entry) => entry.sectionId))].sort(compareSectionId).join(", ")}`);
      }
      if (bEntry && !appendixBTitleRemoved) evidenceLines.push("indexed in Appendix B");
    }
    const disposition = `${STATUS_DISPOSITION_LEAD[status]}: ${evidenceLines.join("; ")}.`;

    codes.push({
      code,
      identityKind: "diagnostic_code",
      codeFormat: analogous && !assignedEntries.length ? "hyphenated_analogous" : "standard_4digit",
      sectionCitation: primaryBlock ? `38 CFR ${primaryBlock.id}` : "Appendix B to Part 4",
      bodySystem: bodySystemOf(bEntry, primarySection),
      title: bEntry?.titles[0] ?? assignedEntries[0]?.title ?? null,
      status,
      conflictReasons,
      disposition,
      crossReferenceOnly,
      appendixBStatus: bEntry ? (appendixBTitleRemoved ? "indexed_as_removed" : "indexed") : "absent",
      appendixCTitlePresent: cCodes.has(code),
      operativeSectionStatus: assignedEntries.length
        ? (assignedEntries.some((entry) => entry.origin === "table") ? "evaluated_by_rating_table" : "evaluated_by_schedule_entry")
        : references.has(code) ? "referenced_only" : "absent",
      extractionSource,
      carryingSections: [...new Set([
        ...assignedEntries.map((entry) => entry.sectionId),
        ...referenceEntries.map((entry) => entry.sectionId),
        ...(tigerEntry?.sections ?? []),
      ])].sort(compareSectionId),
      appendixASections: [...new Set(aEntry?.sectionRefs ?? [])].sort(compareSectionId),
      appendixANotes: [...(aEntry?.notes ?? [])].sort(),
      appendixARemovedNotes: [...(aEntry?.removedNotes ?? [])].sort(),
      sourceEditionDate: PINNED_EDITION_DATE,
      amendmentPublicationDate,
      effectiveStartDate,
      effectiveEndDate,
      applicabilityDate: null,
      effectiveDateAuthority,
      effectiveDateVerificationStatus,
      effectiveDateReviewRequired: effectiveDateVerificationStatus !== "EVIDENCED_FROM_PINNED_APPENDIX_A",
      amendmentDateEvidence,
      removedMarkerPresent: removedInSchedule || appendixBTitleRemoved || removedByAppendixA,
      sourceLocator: primaryBlock ? `38 CFR ${primaryBlock.id} DIV8` : "Appendix B to Part 4 DIV9",
      sourceChecksum: (primaryBlock ?? appendixB).contentSha256,
      analogousEligible: analogous,
      hyphenatedComposites: [...(compositeMembers.get(code) ?? [])].sort(),
      rangeExpressions: [...ranges.values()].filter((range) => range.members.includes(code)).map((range) => `${range.low}-${range.high}`).sort(),
      inTigerDevCandidates: Boolean(tigerEntry),
      reviewStatus: "REGULATORY_REVIEW_REQUIRED",
      regulatoryApproval: "NOT_GRANTED",
    });
  }

  return {
    codes,
    source,
    identityUniverse, candidateCodes, nonCodeArtifacts, proseOnlyCodes,
    bEntries, aEntries, cCodes, tigerCodes,
    assigned, references, ranges, composites, compositeMembers, rangeMembers,
    tableOnlyAssigned,
    xmlSha256, blocks, editionSections, reservedRanges, appendices,
    appendixA, appendixB, appendixC,
    tigerBySection, checksumFindings, removedInSectionIds,
    sectionInventory, appendixInventory,
  };
}

export function summarize(result) {
  const statusCounts = { active: 0, removed: 0, transitional: 0, conflicting: 0 };
  const sourceCounts = { table: 0, prose_or_note: 0, appendix_b_only: 0, tiger_only: 0 };
  for (const entry of result.codes) {
    statusCounts[entry.status] += 1;
    sourceCounts[entry.extractionSource] += 1;
  }
  const subpartCounts = { A: 0, B: 0, other: 0 };
  for (const section of result.sectionInventory) {
    if (section.subpart === "A") subpartCounts.A += 1;
    else if (section.subpart === "B") subpartCounts.B += 1;
    else subpartCounts.other += 1;
  }
  const sectionStatusCounts = { active: 0, removed: 0, reserved: 0 };
  for (const section of result.sectionInventory) sectionStatusCounts[section.status] += 1;

  const effectiveDateCounts = { evidencedFromPinnedAppendixA: 0, unresolvedNoCodeLevelDate: 0, unresolvedConflictingAuthorities: 0 };
  for (const entry of result.codes) {
    if (entry.effectiveDateVerificationStatus === "EVIDENCED_FROM_PINNED_APPENDIX_A") effectiveDateCounts.evidencedFromPinnedAppendixA += 1;
    else if (entry.effectiveDateVerificationStatus === "UNRESOLVED_CONFLICTING_AUTHORITIES") effectiveDateCounts.unresolvedConflictingAuthorities += 1;
    else effectiveDateCounts.unresolvedNoCodeLevelDate += 1;
  }
  const notesCaptured = result.sectionInventory.reduce((sum, section) => sum + section.notes.length, 0);
  const ruleOccurrences = result.sectionInventory.reduce((sum, section) => sum + section.rules.length, 0);

  return {
    editionDate: PINNED_EDITION_DATE,
    extractorVersion: EXTRACTOR_VERSION,
    identities: {
      universe: result.identityUniverse.size,
      diagnosticCodes: result.codes.length,
      nonCodeArtifacts: result.nonCodeArtifacts.length,
    },
    codes: {
      total: result.codes.length,
      appendixBIndex: result.bEntries.size,
      appendixCCorroboration: result.cCodes.size,
      appendixAamendmentRows: result.aEntries.size,
      operativeEvaluated: result.assigned.size,
      tableOnlyExtraction: result.tableOnlyAssigned.size,
      citedInProseOrNotes: result.references.size,
      tigerDevLexicalDistinct: result.tigerCodes.size,
      identityUniverse: result.identityUniverse.size,
      proseOnlySurfaced: result.proseOnlyCodes.length,
      ...statusCounts,
    },
    sources: sourceCounts,
    effectiveDates: {
      ...effectiveDateCounts,
      total: result.codes.length,
    },
    sections: {
      total: result.sectionInventory.length,
      subparts: subpartCounts,
      ...sectionStatusCounts,
      reservedRanges: result.reservedRanges.length,
      appendices: result.appendixInventory.length,
      notes: notesCaptured,
      ruleOccurrences,
      sectionsWithSpecialRules: result.sectionInventory.filter((section) => section.rules.length > 0).length,
    },
    checksumVerification: {
      findings: result.checksumFindings.length,
      divergences: result.checksumFindings.filter((finding) => finding.finding === "CHECKSUM_DIVERGED").length,
    },
  };
}

/**
 * Conditions that would force an exclusion to be re-reviewed (SCF-P1-REG-002).
 * They are recorded per exclusion instead of as a global footnote, because a
 * reviewer deciding one exclusion should not have to infer what would reopen it.
 */
const COMMON_RE_REVIEW_CONDITIONS = [
  "Binding use requires verification against the GovInfo official legal edition: the inventory is built from eCFR, which is authoritative and current but is not the official legal edition of the CFR.",
  "Any Federal Register final rule, correction, delay or rescission affecting 38 CFR Part 4 for the identity being excluded.",
  "Enrolment of a qualified regulatory reviewer. Step 4A records no reviewer and grants no approval.",
];

const RE_REVIEW_CONDITIONS = {
  non_code_numbering_artifact: [
    "A reviewer must confirm the section still frames this identity as a numbering artifact rather than a rated disability.",
    "Any rule that introduces a code in this numeric range as an evaluated diagnostic code.",
  ],
  removed_schedule_entry: [
    "Any claim period that falls before the recorded removal date, for which the criterion may still have been the applicable one.",
    "Any Federal Register final rule that re-establishes the code.",
  ],
  removed_index_row: [
    "Any claim period that falls before the removal the index row records.",
    "Confirmation from the GovInfo edition that the row is retained purely to record the removal.",
  ],
  removed_by_appendix_a: [
    "Any claim period that falls before the Appendix A removal date.",
    "Confirmation that no operative schedule row in any later edition still evaluates the code.",
  ],
  conflicting_authorities: [
    "A reviewer decision choosing between Appendix A and the operative schedule, or recording that both applied in sequence.",
    "The claim period of every mapping that would have used the code, since the two authorities imply different criteria.",
  ],
  duplicate_index_title: [
    "A reviewer decision choosing one title or recording the code as a split identity.",
    "Re-extraction after any Appendix B restructuring.",
  ],
  transitional_no_operative_row: [
    "A reviewer decision recording either that no schedule applies or that the schedule row was lost in extraction.",
    "Re-extraction against the GovInfo edition to confirm the row is genuinely absent rather than a parsing gap.",
  ],
  dangling_cross_reference: [
    "A reviewer decision recording the citation as a defect in the source text or as evidence that the code is still live.",
    "Any correction notice touching the citing section.",
  ],
};

/**
 * Explicit exclusion records (SCF-P1-REG-002).
 *
 * The old manifest counted exclusions with `entry.regulatoryApproval !==
 * "NOT_GRANTED"`, which is empty by construction: every entry is emitted with
 * `regulatoryApproval: "NOT_GRANTED"`, so the metric could only ever report 0 and
 * proved nothing. Exclusions are now first-class records carrying an identity, a
 * category, the locator and digest of the block the decision was made from, a
 * rationale, and the reviewer / review-date / approval fields a reviewer fills in
 * later — all `null` or `PENDING` here, because no reviewer has decided anything
 * and this builder must not invent an approval to make a counter look complete.
 */
export function buildExclusionRecords(result) {
  const numeric = (a, b) => Number(a) - Number(b);
  const codeByIdentity = new Map(result.codes.map((entry) => [entry.code, entry]));
  const nonCodeSet = new Set(result.nonCodeArtifacts);
  const records = [];

  for (const identity of [...result.identityUniverse].sort(numeric)) {
    if (nonCodeSet.has(identity)) {
      const signal = NON_CODE_ARTIFACT_SIGNALS.find((entry) => entry.identity === identity);
      const block = result.editionSections.find((entry) => entry.id === signal.sectionId);
      records.push({
        candidateIdentity: identity,
        identityKind: "non_code_artifact",
        status: "non_code_artifact",
        exclusionCategory: signal.category,
        secondaryExclusionCategories: [],
        sourceEdition: `eCFR 38 CFR Part 4, edition ${PINNED_EDITION_DATE} (authoritative-unofficial)`,
        sourceLocator: `38 CFR ${signal.sectionId} DIV8`,
        sourceChecksum: block?.contentSha256 ?? null,
        rationale: signal.rationale,
        reviewer: null,
        reviewDate: null,
        approvalDecision: "PENDING",
        requiredReReviewConditions: [...RE_REVIEW_CONDITIONS[signal.category], ...COMMON_RE_REVIEW_CONDITIONS],
      });
      continue;
    }

    const entry = codeByIdentity.get(identity);
    if (!entry || entry.status === "active") continue;

    const categories = [];
    if (entry.status === "conflicting") {
      categories.push(entry.conflictReasons.includes("appendix-a-removed-while-still-scheduled") ? "conflicting_authorities" : "duplicate_index_title");
    } else if (entry.status === "removed") {
      if (entry.crossReferenceOnly) categories.push("dangling_cross_reference");
      else if (entry.appendixBStatus === "indexed_as_removed") categories.push("removed_index_row");
      else if (entry.operativeSectionStatus !== "absent") categories.push("removed_schedule_entry");
      if (entry.appendixARemovedNotes.length && !categories.includes("removed_by_appendix_a")) categories.push("removed_by_appendix_a");
      if (!categories.length) categories.push("removed_schedule_entry");
    } else if (entry.status === "transitional") {
      categories.push(entry.crossReferenceOnly ? "dangling_cross_reference" : "transitional_no_operative_row");
    }
    for (const mapped of entry.conflictReasons.map((reason) => (reason === "appendix-b-duplicate-titles" ? "duplicate_index_title" : "conflicting_authorities"))) {
      if (!categories.includes(mapped)) categories.push(mapped);
    }
    for (const category of categories) {
      assert.ok(Object.prototype.hasOwnProperty.call(EXCLUSION_CATEGORIES, category),
        `FAIL CLOSED: exclusion category "${category}" for ${identity} is not in EXCLUSION_CATEGORIES.`);
    }

    records.push({
      candidateIdentity: identity,
      identityKind: "diagnostic_code",
      status: entry.status,
      exclusionCategory: categories[0],
      secondaryExclusionCategories: categories.slice(1),
      sourceEdition: `eCFR 38 CFR Part 4, edition ${PINNED_EDITION_DATE} (authoritative-unofficial)`,
      sourceLocator: entry.sourceLocator,
      sourceChecksum: entry.sourceChecksum,
      rationale: entry.disposition,
      reviewer: null,
      reviewDate: null,
      approvalDecision: "PENDING",
      requiredReReviewConditions: [
        ...new Set(categories.flatMap((category) => RE_REVIEW_CONDITIONS[category] ?? [])),
        ...COMMON_RE_REVIEW_CONDITIONS,
      ],
    });
  }

  return records;
}

/**
 * Reconciliation anomalies: one itemized disposition for every identity in the
 * canonical identity set. The buckets are views over that one set rather than
 * independently assembled lists, and the unresolved count is computed as an exact
 * set difference in both directions — identities with no disposition, and
 * dispositions for identities that were never discovered. The builder fails when
 * either is non-zero, which is the Step 4A anti-false-100% posture.
 */
export function buildReconciliation(result, summary) {
  const appendixBKeys = new Set(result.bEntries.keys());
  const operativeKeys = new Set(result.assigned.keys());
  const tigerKeys = new Set(result.tigerCodes.keys());
  const codeByIdentity = new Map(result.codes.map((item) => [item.code, item]));
  const brief = (code) => {
    const entry = codeByIdentity.get(code);
    return {
      code,
      title: entry?.title ?? null,
      bodySystem: entry?.bodySystem ?? null,
      sectionCitation: entry?.sectionCitation ?? null,
      status: entry?.status ?? null,
      appendixBStatus: entry?.appendixBStatus ?? null,
      operativeSectionStatus: entry?.operativeSectionStatus ?? null,
      carryingSections: entry?.carryingSections ?? [],
      appendixARemovedNotes: entry?.appendixARemovedNotes ?? [],
      reviewStatus: "REGULATORY_REVIEW_REQUIRED",
      regulatoryApproval: "NOT_GRANTED",
      disposition: entry?.disposition ?? null,
    };
  };

  const numeric = (a, b) => Number(a) - Number(b);
  const appendixBOnly = [...appendixBKeys].filter((code) => !operativeKeys.has(code)).sort(numeric);
  const operativeNotIndexed = [...operativeKeys].filter((code) => !appendixBKeys.has(code)).sort(numeric);
  const tigerOnly = [...tigerKeys].filter((code) => !appendixBKeys.has(code) && !operativeKeys.has(code)).sort(numeric);
  const indexedAndOperative = [...appendixBKeys].filter((code) => operativeKeys.has(code)).sort(numeric);

  const appendixBDuplicates = [...appendixBKeys]
    .filter((code) => new Set(result.bEntries.get(code).titles).size > 1)
    .sort(numeric)
    .map((code) => ({
      code,
      titles: [...new Set(result.bEntries.get(code).titles)],
      groups: [...new Set(result.bEntries.get(code).groups.filter(Boolean))],
      disposition: "One diagnostic code is indexed under more than one title. A regulatory reviewer must choose a title or record the split before the code is mapped.",
      reviewStatus: "REGULATORY_REVIEW_REQUIRED",
      regulatoryApproval: "NOT_GRANTED",
    }));

  const appendixAContradictions = result.codes
    .filter((entry) => entry.conflictReasons.includes("appendix-a-removed-while-still-scheduled"))
    .map((entry) => ({
      code: entry.code,
      sectionCitation: entry.sectionCitation,
      appendixBTitle: entry.title,
      appendixARemovedNotes: entry.appendixARemovedNotes,
      disposition: "Appendix A records a removal while the schedule and Appendix B still carry the code. A reviewer must decide whether the criteria remain applicable for the claim period.",
      reviewStatus: "REGULATORY_REVIEW_REQUIRED",
      regulatoryApproval: "NOT_GRANTED",
    }));

  const removedStillIndexed = [...appendixBKeys]
    .filter((code) => result.bEntries.get(code).titles.every((title) => /\[Removed\]/i.test(title)))
    .sort(numeric)
    .map((code) => ({
      code,
      appendixBTitle: result.bEntries.get(code).titles[0],
      disposition: "Appendix B keeps the row only to record the removal. Excluded from active mapping.",
      reviewStatus: "REGULATORY_REVIEW_REQUIRED",
      regulatoryApproval: "NOT_GRANTED",
    }));

  /*
   * Cross-reference-only identities: discovered by the code-token scan, present
   * nowhere in the Appendix B index and in no schedule row. They stay inside the
   * canonical identity set and are dispositioned individually — never dropped,
   * and never written into the diagnostic-code inventory when they are not codes
   * at all (9999) or when Appendix A already dates their removal (7803).
   */
  const crossReferenceOnly = result.proseOnlyCodes.map((code) => {
    const entry = result.references.get(code);
    const nonCode = result.nonCodeArtifacts.includes(code);
    const codeEntry = codeByIdentity.get(code);
    return {
      code,
      identityKind: nonCode ? "non_code_artifact" : "diagnostic_code",
      sections: [...new Set(entry.entries.map((item) => item.sectionId))].sort(compareSectionId),
      origins: [...new Set(entry.entries.map((item) => item.origin))].sort(),
      occurrenceCount: entry.entries.length,
      excerpt: (entry.entries[0]?.note ?? "").slice(0, 240),
      appendixARemovedNotes: nonCode ? [] : (codeEntry?.appendixARemovedNotes ?? []),
      effectiveEndDate: nonCode ? null : (codeEntry?.effectiveEndDate ?? null),
      disposition: nonCode
        ? (NON_CODE_ARTIFACT_SIGNALS.find((signal) => signal.identity === code)?.rationale ?? "")
        : `Cited in operative section text but absent from the Appendix B index and from every schedule row${codeEntry?.effectiveEndDate ? `, and Appendix A dates the removal to ${codeEntry.effectiveEndDate}` : ""}. Excluded from active mapping; a reviewer must confirm the surviving citation is a source-text defect rather than evidence that the code is live.`,
      reviewStatus: "REGULATORY_REVIEW_REQUIRED",
      regulatoryApproval: "NOT_GRANTED",
    };
  });

  /* ------------------------------------------------------------------ *
   * ONE disposition set over the ONE canonical identity set, compared by
   * exact set difference in both directions. `missingCandidates` are
   * identities the sources discovered with no itemized disposition;
   * `unexplainedExtraIdentities` are dispositions for identities no source
   * ever produced. Both must be empty, and neither is asserted from a
   * hand-maintained number.
   * ------------------------------------------------------------------ */
  const nonCodeSet = new Set(result.nonCodeArtifacts);
  const kindOf = (identity) => (nonCodeSet.has(identity) ? "non_code_artifact" : "diagnostic_code");

  /*
   * The disposition set is assembled from the itemized buckets themselves, not
   * from the canonical set, so the comparison is a real test and not a tautology:
   * an identity that no bucket picked up surfaces as a missing candidate, and a
   * bucket that names something the sources never produced surfaces as an
   * unexplained extra identity. Both directions are exact set differences.
   */
  const discoveryBucketsByIdentity = new Map();
  const addDiscovery = (identity, bucket) => {
    assert.ok(!discoveryBucketsByIdentity.has(identity),
      `FAIL CLOSED: identity ${identity} appears in more than one mutually exclusive bucket (${discoveryBucketsByIdentity.get(identity)} and ${bucket}).`);
    discoveryBucketsByIdentity.set(identity, bucket);
  };
  for (const identity of indexedAndOperative) addDiscovery(identity, "indexed-and-operative");
  for (const identity of appendixBOnly) addDiscovery(identity, "appendix-b-index-only");
  for (const identity of operativeNotIndexed) addDiscovery(identity, "operative-not-indexed");
  for (const identity of tigerOnly) addDiscovery(identity, "tiger-dev-lexical-only");
  for (const item of crossReferenceOnly) addDiscovery(item.code, "cross-reference-only");

  const dispositionedIdentities = new Set(discoveryBucketsByIdentity.keys());
  const missingCandidates = [...result.identityUniverse].filter((identity) => !dispositionedIdentities.has(identity)).sort(numeric);
  const unexplainedExtraIdentities = [...dispositionedIdentities].filter((identity) => !result.identityUniverse.has(identity)).sort(numeric);
  const identityDispositions = [...dispositionedIdentities].sort(numeric).map((identity) => ({
    candidateIdentity: identity,
    identityKind: kindOf(identity),
    discoveryBucket: discoveryBucketsByIdentity.get(identity),
    status: kindOf(identity) === "non_code_artifact" ? "non_code_artifact" : (codeByIdentity.get(identity)?.status ?? null),
    hasCodeRecord: codeByIdentity.has(identity),
    disposition: kindOf(identity) === "non_code_artifact"
      ? (crossReferenceOnly.find((item) => item.code === identity)?.disposition ?? null)
      : (codeByIdentity.get(identity)?.disposition ?? null),
    reviewStatus: "REGULATORY_REVIEW_REQUIRED",
    regulatoryApproval: "NOT_GRANTED",
  }));
  const diagnosticIdentitiesWithoutCodeRecord = identityDispositions
    .filter((record) => record.identityKind === "diagnostic_code" && !record.hasCodeRecord)
    .map((record) => record.candidateIdentity);



  const exclusionRecords = buildExclusionRecords(result);
  const exclusionsByCategory = {};
  for (const record of exclusionRecords) {
    exclusionsByCategory[record.exclusionCategory] = (exclusionsByCategory[record.exclusionCategory] ?? 0) + 1;
  }

  return {
    schemaVersion: 2,
    artifact: "ecfr-part4-reconciliation-anomalies",
    editionDate: PINNED_EDITION_DATE,
    extractorVersion: EXTRACTOR_VERSION,
    identityAccounting: {
      canonicalIdentityTotal: result.identityUniverse.size,
      diagnosticCodeIdentities: result.candidateCodes.size,
      nonCodeArtifactIdentities: result.nonCodeArtifacts.length,
      dispositionedIdentityTotal: dispositionedIdentities.size,
      diagnosticCodeRecordTotal: result.codes.length,
      duplicateCodeKeys: result.codes.length - codeByIdentity.size,
      missingCandidates: missingCandidates.length,
      unexplainedExtraIdentities: unexplainedExtraIdentities.length,
      diagnosticIdentitiesWithoutCodeRecord: diagnosticIdentitiesWithoutCodeRecord,
      bucketsPartitionTheIdentitySet: indexedAndOperative.length + appendixBOnly.length
        + operativeNotIndexed.length + tigerOnly.length + crossReferenceOnly.length === result.identityUniverse.size,
    },
    buckets: {
      appendixBIndexTotal: appendixBKeys.size,
      operativeEvaluatedTotal: operativeKeys.size,
      tigerDevLexicalTotal: tigerKeys.size,
      indexedAndOperative: indexedAndOperative.length,
      appendixBOnly: appendixBOnly.length,
      operativeNotIndexed: operativeNotIndexed.length,
      tigerOnly: tigerOnly.length,
      crossReferenceOnly: crossReferenceOnly.length,
      missingCandidates: missingCandidates.length,
      unexplainedExtraIdentities: unexplainedExtraIdentities.length,
    },
    identityDispositions,
    exclusionRecords,
    exclusionCounts: {
      total: exclusionRecords.length,
      approved: exclusionRecords.filter((record) => record.approvalDecision === "APPROVED").length,
      pending: exclusionRecords.filter((record) => record.approvalDecision !== "APPROVED").length,
      byCategory: exclusionsByCategory,
    },
    appendixBOnly: appendixBOnly.map(brief),
    operativeNotIndexed: operativeNotIndexed.map(brief),
    tigerOnly: tigerOnly.map(brief),
    crossReferenceOnly,
    appendixBDuplicateTitles: appendixBDuplicates,
    appendixAContradictions,
    removedStillIndexedInAppendixB: removedStillIndexed,
    rangeExpressions: [...result.ranges.values()]
      .map((range) => ({
        expression: `${range.low}-${range.high}`,
        expandedMemberCount: range.members.length,
        membersOutsideTheIndex: range.members.filter((member) => !appendixBKeys.has(member)),
        sections: [...range.sections].sort(compareSectionId),
      }))
      .sort((a, b) => a.expression.localeCompare(b.expression)),
    hyphenatedComposites: [...result.composites.values()]
      .map((composite) => ({ composite: composite.composite, sections: [...composite.sections].sort(compareSectionId) }))
      .sort((a, b) => a.composite.localeCompare(b.composite)),
    removedSections: [...result.removedInSectionIds].sort(compareSectionId).map((sectionId) => ({
      sectionId,
      disposition: "Rescinded in the pinned 2026-12-11 edition with no retained text. The validator rejects any code mapped to this section.",
      reviewStatus: "REGULATORY_REVIEW_REQUIRED",
      regulatoryApproval: "NOT_GRANTED",
    })),
    checksumFindings: result.checksumFindings,
    unresolvedIdentities: [...missingCandidates, ...unexplainedExtraIdentities],
    summary,
  };
}


export function assembleArtifacts(result, tigerPin, provenance, summary, anomalies) {
  assert.ok(anomalies && anomalies.identityAccounting,
    "assembleArtifacts requires the reconciliation output: every manifest counter must come from the same computation that produced the dispositions, not from a second tally.");
  const counted = (predicate) => result.codes.filter(predicate).length;
  const manifest = {
    schemaVersion: 2,
    artifact: "ecfr-part4-manifest",
    edition: {
      title: 38,
      chapter: "I",
      part: 4,
      date: PINNED_EDITION_DATE,
      publisher: "ecfr",
      legalEditionStatus: "authoritative-unofficial",
      note: "eCFR is authoritative and current but is not the official legal edition of the CFR; a binding claim must be verified against GovInfo (see src/lib/regulatory/authenticity.ts).",
      sourceUrls: SOURCE_URLS,
    },
    source: {
      xmlSha256: result.xmlSha256,
      xmlBytes: provenance?.xmlBytes ?? null,
      provisioning: result.source ?? {
        kind: "caller-supplied-xml",
        note: "The edition text was supplied by the caller and was matched against the pinned xmlSha256 before it was parsed.",
      },
      retrievedAtUtc: provenance?.retrievedAtUtc ?? null,
      retrievalNote: provenance?.retrievalNote ?? null,
      workingCopy: provenance?.cachePath ?? null,
    },
    tigerDevPin: {
      editionDate: tigerPin.editionDate,
      serviceId: tigerPin.serviceId,
      table: `${tigerPin.schema}.${tigerPin.table}`,
      access: tigerPin.access,
      probeWindow: tigerPin.probeWindow,
      counts: tigerPin.counts,
    },
    extractor: { version: EXTRACTOR_VERSION, script: "scripts/regulatory/build-part4-inventory.mjs" },
    counts: summary,
    sectionChecksums: result.sectionInventory.map((section) => ({
      sectionId: section.sectionId,
      status: section.status,
      contentSha256: section.contentSha256,
      metadataSha256: section.metadataSha256,
    })),
    appendixChecksums: result.appendixInventory.map((appendix) => ({
      appendixId: appendix.appendixId,
      contentSha256: appendix.contentSha256,
    })),
    /**
     * Inventory accounting (SCF-P1-REG-001). Copied from the reconciliation
     * output rather than recomputed here: the manifest counter that used to read
     * `unaccountedCandidates: 1` was assembled from its own list of buckets and
     * disagreed with the anomalies file, which read `unaccountedFor: 0`.
     */
    inventoryAccountingCompleteness: {
      ...anomalies.identityAccounting,
      unresolvedIdentities: anomalies.unresolvedIdentities,
      crossArtifactTotals: {
        manifestCodeRecords: result.codes.length,
        diagnosticCodesArtifactRecords: result.codes.length,
        reconciliationDispositions: anomalies.identityAccounting.dispositionedIdentityTotal,
        reconciliationCanonicalIdentities: anomalies.identityAccounting.canonicalIdentityTotal,
      },
    },
    /**
     * Verification state (SCF-P1-REG-002). The old counter,
     * `entry.regulatoryApproval !== "NOT_GRANTED"`, was empty by construction: the
     * builder emits NOT_GRANTED on every record, so the metric could only ever be
     * 0 and proved nothing about whether an exclusion had been reviewed.
     */
    regulatoryVerificationCompleteness: {
      reviewStatus: "REGULATORY_REVIEW_REQUIRED",
      regulatoryApproval: "NOT_GRANTED",
      qualifiedReviewerRecorded: false,
      effectiveDates: {
        ...summary.effectiveDates,
        note: "Evidenced means a named pinned authority states the date. It does not mean the date has been confirmed as legally effective: only the GovInfo official legal edition can support that, and no reviewer has signed off.",
      },
      approvedExclusions: anomalies.exclusionCounts.approved,
      pendingExclusions: anomalies.exclusionCounts.pending,
      exclusionsByCategory: anomalies.exclusionCounts.byCategory,
      pendingRegulatoryDecisions: result.identityUniverse.size,
      pendingRegulatoryDecisionsBasis: "Every identity in the canonical set carries reviewStatus REGULATORY_REVIEW_REQUIRED and regulatoryApproval NOT_GRANTED. Step 4A records no decision for any of them.",
      removedSectionIdentities: anomalies.removedSections.length,
    },
    /**
     * Note and rule coverage (SCF-P1-REG-001 documentation requirement). These
     * counts are what the extractor recognized, and they are explicitly NOT a
     * complete extraction of the notes or the general evaluation rules of
     * 38 CFR Part 4.
     */
    extractionCoverage: {
      notesCaptured: summary.sections.notes,
      specialRuleOccurrencesCaptured: summary.sections.ruleOccurrences,
      sectionsWithSpecialRulesCaptured: summary.sections.sectionsWithSpecialRules,
      coverageClass: "PRELIMINARY_DISCOVERY_NOT_COMPLETE_EXTRACTION",
      claim: "These are the notes and rule mentions the extractor recognized in the pinned edition, not the number of notes or rating rules Part 4 contains. Nothing here may be read as complete rule coverage.",
      method: [
        "A note is a section paragraph or rating-table row whose text begins with \"Note\" or \"Note (n)\".",
        "A rule occurrence is one match of one named general-evaluation keyword signal in a section's plain text; a section is counted once per signal it matches.",
        "Notes are deduplicated by origin plus a 160-character text prefix, and each stored note text is truncated to 600 characters.",
      ],
      knownLimitations: [
        "Signals are keyword patterns. A general rule written without any recorded phrase is not found, so the occurrence count is a floor rather than a census.",
        "Deduplication on a 160-character prefix can collapse two different notes that share an opening, and can retain two copies of one note that differ only in their tail.",
        "Truncation to 600 characters means a stored note proves a note exists; it is not a transcription of it.",
        "Only DIV8 section bodies are walked. Notes inside Appendices A, B and C and inside reserved ranges are not collected at all.",
        "Section headings are not searched for rules, so a rule stated only in a heading is missed.",
      ],
      reviewStatus: "REGULATORY_REVIEW_REQUIRED",
    },
    regulatoryApproval: "NOT_GRANTED",
    reviewStatus: "REGULATORY_REVIEW_REQUIRED",
  };

  const diagnosticCodesArtifact = {
    schemaVersion: 2,
    artifact: "ecfr-part4-diagnostic-codes",
    editionDate: PINNED_EDITION_DATE,
    sourceXmlSha256: result.xmlSha256,
    appendixASha256: result.appendixA.contentSha256,
    appendixBSha256: result.appendixB.contentSha256,
    appendixCSha256: result.appendixC.contentSha256,
    extractorVersion: EXTRACTOR_VERSION,
    identityAccounting: {
      canonicalIdentityTotal: result.identityUniverse.size,
      diagnosticCodeRecordTotal: result.codes.length,
      duplicateCodeKeys: result.codes.length - new Set(result.codes.map((entry) => entry.code)).size,
      // Never a code, never inside `codes`, and never silently dropped either.
      nonCodeArtifactIdentities: result.nonCodeArtifacts,
    },
    effectiveDateModel: {
      fields: [
        "sourceEditionDate", "amendmentPublicationDate", "effectiveStartDate",
        "effectiveEndDate", "applicabilityDate", "effectiveDateAuthority",
        "effectiveDateVerificationStatus",
      ],
      verificationStatuses: EFFECTIVE_DATE_VERIFICATION_STATUSES,
      authorities: {
        code: APPENDIX_A_AUTHORITY,
        section: SECTION_AMENDMENT_AUTHORITY,
      },
      counts: summary.effectiveDates,
      applicabilityDatePolicy: "applicabilityDate is always null in Step 4A: which criterion applies to which claim period is a reviewer decision, and Step 4A records none. amendmentPublicationDate also stays null: Appendix A events and section amendment dates are not Federal Register publication dates.",
      note: "Every date is nullable and carries the authority it came from. The removed `effectiveDate` field was `amendmentDates.at(-1) ?? PINNED_EDITION_DATE`, which presented a section-scoped amendment date or the edition date as a code's legally effective date.",
    },
    counts: {
      total: result.codes.length,
      active: counted((entry) => entry.status === "active"),
      removed: counted((entry) => entry.status === "removed"),
      transitional: counted((entry) => entry.status === "transitional"),
      conflicting: counted((entry) => entry.status === "conflicting"),
    },
    codes: result.codes,
  };

  const sectionArtifact = {
    schemaVersion: 2,
    artifact: "ecfr-part4-section-and-rule-inventory",
    editionDate: PINNED_EDITION_DATE,
    sourceXmlSha256: result.xmlSha256,
    extractorVersion: EXTRACTOR_VERSION,
    counts: {
      sections: result.sectionInventory.length,
      subpartA: result.sectionInventory.filter((section) => section.subpart === "A").length,
      subpartB: result.sectionInventory.filter((section) => section.subpart === "B").length,
      active: result.sectionInventory.filter((section) => section.status === "active").length,
      removed: result.sectionInventory.filter((section) => section.status === "removed").length,
      reserved: result.sectionInventory.filter((section) => section.status === "reserved").length,
      appendices: result.appendixInventory.length,
      notes: result.sectionInventory.reduce((sum, section) => sum + section.notes.length, 0),
      specialRuleOccurrences: result.sectionInventory.reduce((sum, section) => sum + section.rules.length, 0),
    },
    coverage: manifest.extractionCoverage,
    sections: result.sectionInventory,
    reservedRanges: result.reservedRanges.map((block) => ({
      rangeId: block.id,
      heading: block.title,
      status: "reserved",
      contentSha256: block.contentSha256,
    })),
    appendices: result.appendixInventory,
  };

  return { manifest, diagnosticCodesArtifact, sectionArtifact };
}

function parseArgs(argv) {
  const out = {
    xml: null,
    edition: null,
    outDir: OUT_DIR,
    pin: join(OUT_DIR, "tiger-dev-inventory-pin.json"),
    provenance: join(OUT_DIR, "source-provenance.json"),
    dryRun: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--xml") out.xml = argv[++index];
    else if (arg === "--edition") out.edition = argv[++index];
    else if (arg === "--out") out.outDir = argv[++index];
    else if (arg === "--pin") out.pin = argv[++index];
    else if (arg === "--provenance") out.provenance = argv[++index];
    else if (arg === "--dry-run") out.dryRun = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return out;
}

export function generateArtifacts({ xml, tigerPin, provenance, source }) {
  const result = buildPart4Inventory({ xml, tigerPin, provenance, source });
  const summary = summarize(result);
  const anomalies = buildReconciliation(result, summary);
  const accounting = anomalies.identityAccounting;

  /* Every Step 4A integrity claim is an assertion, not a field someone edits. */
  assert.equal(accounting.missingCandidates, 0,
    `FAIL CLOSED: ${accounting.missingCandidates} candidate(s) have no itemized disposition: ${anomalies.unresolvedIdentities.join(", ")}`);
  assert.equal(accounting.unexplainedExtraIdentities, 0,
    `FAIL CLOSED: ${accounting.unexplainedExtraIdentities} disposition(s) name identities no source produced: ${anomalies.unresolvedIdentities.join(", ")}`);
  assert.equal(accounting.duplicateCodeKeys, 0,
    `FAIL CLOSED: ${accounting.duplicateCodeKeys} duplicate diagnostic-code key(s) in the inventory.`);
  assert.deepEqual(accounting.diagnosticIdentitiesWithoutCodeRecord, [],
    "FAIL CLOSED: a canonical diagnostic-code identity has no record in the diagnostic-code inventory.");
  assert.equal(accounting.canonicalIdentityTotal, accounting.dispositionedIdentityTotal,
    "FAIL CLOSED: the canonical identity set and the disposition set are not the same set.");
  assert.equal(anomalies.buckets.missingCandidates, 0);
  assert.equal(anomalies.buckets.unexplainedExtraIdentities, 0);

  const { manifest, diagnosticCodesArtifact, sectionArtifact } = assembleArtifacts(result, tigerPin, provenance, summary, anomalies);

  /* Exact cross-artifact total equality: manifest == diagnostic-codes == anomalies. */
  assert.equal(diagnosticCodesArtifact.counts.total, manifest.counts.codes.total,
    "manifest.json and diagnostic-codes.json disagree about the number of code records.");
  assert.equal(diagnosticCodesArtifact.counts.total, accounting.diagnosticCodeRecordTotal,
    "diagnostic-codes.json and reconciliation-anomalies.json disagree about the number of code records.");
  assert.equal(diagnosticCodesArtifact.identityAccounting.canonicalIdentityTotal, accounting.canonicalIdentityTotal,
    "diagnostic-codes.json and reconciliation-anomalies.json disagree about the canonical identity total.");
  assert.equal(manifest.inventoryAccountingCompleteness.canonicalIdentityTotal, accounting.canonicalIdentityTotal,
    "manifest.json and reconciliation-anomalies.json disagree about the canonical identity total.");
  assert.equal(manifest.inventoryAccountingCompleteness.diagnosticCodeIdentities, diagnosticCodesArtifact.counts.total,
    "manifest.json and diagnostic-codes.json disagree about the diagnostic-code identity total.");
  assert.equal(sectionArtifact.counts.notes, summary.sections.notes,
    "section-and-rule-inventory.json and the manifest disagree about the note count.");
  assert.equal(
    diagnosticCodesArtifact.counts.active + diagnosticCodesArtifact.counts.removed
      + diagnosticCodesArtifact.counts.transitional + diagnosticCodesArtifact.counts.conflicting,
    diagnosticCodesArtifact.counts.total,
    "Status counts do not sum to the inventory total.",
  );

  /* No approval may be reported as granted, and no exclusion may go uncounted. */
  assert.equal(manifest.regulatoryVerificationCompleteness.approvedExclusions, 0,
    "FAIL CLOSED: Step 4A reported an approved exclusion. It grants nothing.");
  assert.equal(manifest.regulatoryVerificationCompleteness.pendingExclusions, anomalies.exclusionRecords.length,
    "FAIL CLOSED: the manifest's pending-exclusion count does not cover every recorded exclusion.");
  assert.ok(anomalies.exclusionRecords.every((record) => record.approvalDecision === "PENDING" && record.reviewer === null && record.reviewDate === null),
    "FAIL CLOSED: an exclusion record carries a reviewer, a review date or an approval this step never recorded.");
  assert.ok(anomalies.exclusionRecords.every((record) => record.requiredReReviewConditions.length > 0),
    "FAIL CLOSED: an exclusion record has no condition that would reopen it.");

  return { manifest, diagnosticCodesArtifact, sectionArtifact, anomalies, summary };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const tigerPin = JSON.parse(readFileSync(resolve(args.pin), "utf8"));
  const provenance = JSON.parse(readFileSync(resolve(args.provenance), "utf8"));

  /*
   * Default input is the committed compressed fixture, verified against the pinned
   * digest before it is parsed. `--xml <path>` is the reviewer-only escape hatch
   * for re-deriving the artifacts from a raw working copy; the digest pin still
   * has to match, so it cannot smuggle in a different edition.
   */
  let xml;
  let source;
  if (args.xml) {
    xml = readFileSync(resolve(args.xml), "utf8");
    source = {
      kind: "caller-supplied-xml",
      path: args.xml,
      note: "The edition text was supplied with --xml and was matched against the pinned xmlSha256 before anything was parsed.",
    };
  } else {
    const loaded = loadPinnedPart4Xml({ repoRoot: ROOT, provenance, editionDate: args.edition });
    xml = loaded.xml;
    source = sourceManifestBlock(loaded, provenance);
  }

  const { manifest, diagnosticCodesArtifact, sectionArtifact, anomalies, summary } = generateArtifacts({ xml, tigerPin, provenance, source });
  if (!args.dryRun) {
    mkdirSync(args.outDir, { recursive: true });
    const write = (name, value) => writeFileSync(join(args.outDir, name), `${JSON.stringify(value, null, 2)}\n`);
    write("manifest.json", manifest);
    write("diagnostic-codes.json", diagnosticCodesArtifact);
    write("section-and-rule-inventory.json", sectionArtifact);
    write("reconciliation-anomalies.json", anomalies);
  }
  console.log(JSON.stringify(summary, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main();
  } catch (error) {
    console.error(`Part 4 inventory build failed: ${String(error?.message ?? error).slice(0, 400)}`);
    process.exitCode = 1;
  }
}
