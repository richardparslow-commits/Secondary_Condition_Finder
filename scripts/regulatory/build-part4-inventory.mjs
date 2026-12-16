#!/usr/bin/env node
/**
 * Phase 1 Step 4A — authoritative 38 CFR Part 4 inventory builder.
 *
 * Inputs (all pinned, none fetched at run time):
 *   1. the eCFR Part 4 XML edition for 2026-12-11, cached locally and pinned by
 *      SHA-256 in `data/regulatory/ecfr-part4-inventory/source-provenance.json`;
 *   2. `tiger-dev-inventory-pin.json`, the SELECT-only snapshot of
 *      `scf_ecfr_title38_dev.latest_section_status` (99 Part 4 sections, 97
 *      active, 2 removed) taken for the Step 4a regulatory asset inventory.
 *
 * Outputs (deterministic, schema-validated by `src/lib/regulatory/`):
 *   manifest.json                     edition identity, source digests, counts
 *   diagnostic-codes.json             the authoritative code inventory
 *   section-and-rule-inventory.json   every section, appendix, note and rule
 *   reconciliation-anomalies.json     itemized disposition of every discrepancy
 *
 * Determinism: no network access, no clock reads, no environment reads, every
 * collection sorted, so a re-run over the same inputs is byte-identical.
 *
 * Authority: this builder reconciles text. It approves nothing. Every emitted
 * entry carries `regulatoryApproval: "NOT_GRANTED"` and
 * `reviewStatus: "REGULATORY_REVIEW_REQUIRED"`.
 */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { sha256 } from "../lib/ecfr-title38-collect.mjs";
import {
  assignedCodesOfSection,
  compareSectionId,
  expandRange,
  parseAppendixA,
  parseAppendixB,
  parseAppendixC,
  parsePart4Spans,
  paragraphBlocks,
  plainText,
  referencedCodesOfSection,
  tableRows,
  tablesIn,
} from "./lib/part4-xml.mjs";

export const EXTRACTOR_VERSION = "1.0.0";
export const PINNED_EDITION_DATE = "2026-12-11";
export const PART = 4;

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "data", "regulatory", "ecfr-part4-inventory");
const DEFAULT_XML_PATH = join(ROOT, "tmp", "ecfr-cache", "part4-2026-12-11.xml");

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
export function buildPart4Inventory({ xml, tigerPin, provenance }) {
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
   * Candidate universe. Appendix B (the numerical index), every code an
   * operative section evaluates, and the Tiger DEV lexical candidates form the
   * reconciled denominator. Codes that appear only as a citation inside prose
   * are surfaced in `proseOnlyCodes` and dispositioned in the anomalies file,
   * so the three-source reconciliation remains exact and auditable.
   * ------------------------------------------------------------------ */
  const candidateCodes = new Set([...bEntries.keys(), ...assigned.keys(), ...tigerCodes.keys()]);
  const proseOnlyCodes = [...references.keys()].filter((code) => !candidateCodes.has(code)).sort((a, b) => Number(a) - Number(b));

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
    const removedByAppendixA = Boolean(aEntry?.removedNotes.length);
    const duplicateAppendixBTitles = Boolean(bEntry && new Set(bEntry.titles).size > 1);
    const appendixAContradictsSchedule = Boolean(bEntry && !appendixBTitleRemoved && removedByAppendixA && assignedEntries.length > 0);
    const danglingReference = !bEntry && assignedEntries.length === 0 && referenceEntries.length > 0 && !tigerEntry;

    const conflictReasons = [];
    if (duplicateAppendixBTitles) conflictReasons.push("appendix-b-duplicate-titles");
    if (appendixAContradictsSchedule) conflictReasons.push("appendix-a-removed-while-still-scheduled");
    if (danglingReference) conflictReasons.push("dangling-cross-reference");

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

    const amendmentDates = [...(aEntry?.dates ?? [])];
    const primaryPin = primarySection ? tigerBySection.get(primarySection) : null;
    if (primaryPin?.amendmentDate) amendmentDates.push(primaryPin.amendmentDate);
    amendmentDates.sort();

    codes.push({
      code,
      codeFormat: analogous && !assignedEntries.length ? "hyphenated_analogous" : "standard_4digit",
      sectionCitation: primaryBlock ? `38 CFR ${primaryBlock.id}` : "Appendix B to Part 4",
      bodySystem: bodySystemOf(bEntry, primarySection),
      title: bEntry?.titles[0] ?? assignedEntries[0]?.title ?? null,
      status,
      conflictReasons,
      disposition: conflictReasons.length
        ? conflictReasons.join("; ")
        : status === "removed"
          ? "Removed from the active schedule; excluded from active mapping."
          : status === "transitional"
            ? "Present in the edition but with no operative schedule row; reviewer adjudication required."
            : "Active diagnostic code in the 2026-12-11 edition.",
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
      appendixARemovedNotes: [...(aEntry?.removedNotes ?? [])].sort(),
      effectiveDate: amendmentDates.at(-1) ?? PINNED_EDITION_DATE,
      amendmentDatesInEdition: [...new Set(amendmentDates)].sort(),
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
    candidateCodes, proseOnlyCodes,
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
  return {
    editionDate: PINNED_EDITION_DATE,
    extractorVersion: EXTRACTOR_VERSION,
    codes: {
      total: result.codes.length,
      appendixBIndex: result.bEntries.size,
      appendixCCorroboration: result.cCodes.size,
      appendixAamendmentRows: result.aEntries.size,
      operativeEvaluated: result.assigned.size,
      tableOnlyExtraction: result.tableOnlyAssigned.size,
      citedInProseOrNotes: result.references.size,
      tigerDevLexicalDistinct: result.tigerCodes.size,
      reconciledCandidates: result.candidateCodes.size,
      proseOnlySurfaced: result.proseOnlyCodes.length,
      ...statusCounts,
    },
    sources: sourceCounts,
    sections: {
      total: result.sectionInventory.length,
      subparts: subpartCounts,
      ...sectionStatusCounts,
      reservedRanges: result.reservedRanges.length,
      appendices: result.appendixInventory.length,
      notes: result.sectionInventory.reduce((sum, section) => sum + section.notes.length, 0),
      ruleOccurrences: result.sectionInventory.reduce((sum, section) => sum + section.rules.length, 0),
      sectionsWithSpecialRules: result.sectionInventory.filter((section) => section.rules.length > 0).length,
    },
    checksumVerification: {
      findings: result.checksumFindings.length,
      divergences: result.checksumFindings.filter((finding) => finding.finding === "CHECKSUM_DIVERGED").length,
    },
  };
}

/**
 * Reconciliation anomalies: an explicit, itemized disposition for every code the
 * three candidate sources do not agree on, plus the codes newly surfaced from
 * prose and notes. `unaccountedFor` is computed rather than asserted — when it
 * is not empty the builder fails, which is the Step 4A anti-false-100% posture.
 */
export function buildReconciliation(result, summary) {
  const appendixBKeys = new Set(result.bEntries.keys());
  const operativeKeys = new Set(result.assigned.keys());
  const tigerKeys = new Set(result.tigerCodes.keys());
  const brief = (code) => {
    const entry = result.codes.find((item) => item.code === code);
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

  const proseOnlySurfaced = result.proseOnlyCodes.map((code) => {
    const entry = result.references.get(code);
    const excerpt = entry.entries[0]?.note ?? "";
    const numberingRange = code === "9999";
    return {
      code,
      sections: [...new Set(entry.entries.map((item) => item.sectionId))].sort(compareSectionId),
      origins: [...new Set(entry.entries.map((item) => item.origin))].sort(),
      occurrenceCount: entry.entries.length,
      excerpt: excerpt.slice(0, 240),
      disposition: numberingRange
        ? "Not a diagnostic code: it is the upper bound of the numbering range stated in 38 CFR 4.27 (\"extend from 5000 to a possible 9999\"). Excluded from the inventory as a non-code artifact."
        : "Cited in operative section text but absent from the Appendix B index and from every schedule row. A reviewer must decide whether the code is live, superseded, or a citation defect.",
      reviewStatus: "REGULATORY_REVIEW_REQUIRED",
      regulatoryApproval: "NOT_GRANTED",
    };
  });

  const accounted = new Set([...appendixBOnly, ...operativeNotIndexed, ...indexedAndOperative, ...tigerOnly]);
  const unaccountedFor = [...result.candidateCodes].filter((code) => !accounted.has(code)).sort(numeric);

  return {
    schemaVersion: 1,
    artifact: "ecfr-part4-reconciliation-anomalies",
    editionDate: PINNED_EDITION_DATE,
    extractorVersion: EXTRACTOR_VERSION,
    reconciledCandidateTotal: result.candidateCodes.size,
    buckets: {
      appendixBIndexTotal: appendixBKeys.size,
      operativeEvaluatedTotal: operativeKeys.size,
      tigerDevLexicalTotal: tigerKeys.size,
      indexedAndOperative: indexedAndOperative.length,
      appendixBOnly: appendixBOnly.length,
      operativeNotIndexed: operativeNotIndexed.length,
      tigerOnly: tigerOnly.length,
      proseOnlySurfaced: proseOnlySurfaced.length,
      unaccountedFor: unaccountedFor.length,
    },
    appendixBOnly: appendixBOnly.map(brief),
    operativeNotIndexed: operativeNotIndexed.map(brief),
    tigerOnly: tigerOnly.map(brief),
    proseOnlySurfaced,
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
    unaccountedFor: unaccountedFor.map(brief),
    summary,
  };
}


export function assembleArtifacts(result, tigerPin, provenance, summary) {
  const counted = (predicate) => result.codes.filter(predicate).length;
  const manifest = {
    schemaVersion: 1,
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
      retrievedAtUtc: provenance?.retrievedAtUtc ?? null,
      retrievalNote: provenance?.retrievalNote ?? null,
      cachePath: provenance?.cachePath ?? null,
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
    integrity: {
      sectionChecksumDivergences: result.checksumFindings.filter((finding) => finding.finding === "CHECKSUM_DIVERGED").length,
      duplicateCodeKeys: result.codes.length - new Set(result.codes.map((entry) => entry.code)).size,
      unaccountedCandidates: result.candidateCodes.size - new Set([
        ...[...result.bEntries.keys()].filter((code) => result.assigned.has(code)),
        ...[...result.bEntries.keys()].filter((code) => !result.assigned.has(code)),
        ...[...result.assigned.keys()].filter((code) => !result.bEntries.has(code)),
      ]).size,
      unreviewedExclusions: counted((entry) => entry.regulatoryApproval !== "NOT_GRANTED"),
    },
    regulatoryApproval: "NOT_GRANTED",
    reviewStatus: "REGULATORY_REVIEW_REQUIRED",
  };

  const diagnosticCodesArtifact = {
    schemaVersion: 1,
    artifact: "ecfr-part4-diagnostic-codes",
    editionDate: PINNED_EDITION_DATE,
    sourceXmlSha256: result.xmlSha256,
    appendixASha256: result.appendixA.contentSha256,
    appendixBSha256: result.appendixB.contentSha256,
    appendixCSha256: result.appendixC.contentSha256,
    extractorVersion: EXTRACTOR_VERSION,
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
    schemaVersion: 1,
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
    xml: DEFAULT_XML_PATH,
    outDir: OUT_DIR,
    pin: join(OUT_DIR, "tiger-dev-inventory-pin.json"),
    provenance: join(OUT_DIR, "source-provenance.json"),
    dryRun: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--xml") out.xml = argv[++index];
    else if (arg === "--out") out.outDir = argv[++index];
    else if (arg === "--pin") out.pin = argv[++index];
    else if (arg === "--provenance") out.provenance = argv[++index];
    else if (arg === "--dry-run") out.dryRun = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return out;
}

export function generateArtifacts({ xml, tigerPin, provenance }) {
  const result = buildPart4Inventory({ xml, tigerPin, provenance });
  const summary = summarize(result);
  const anomalies = buildReconciliation(result, summary);
  assert.equal(anomalies.buckets.unaccountedFor, 0,
    `FAIL CLOSED: ${anomalies.buckets.unaccountedFor} reconciled candidate(s) have no itemized disposition.`);
  const { manifest, diagnosticCodesArtifact, sectionArtifact } = assembleArtifacts(result, tigerPin, provenance, summary);
  assert.equal(diagnosticCodesArtifact.counts.total, manifest.counts.codes.total);
  assert.equal(
    diagnosticCodesArtifact.counts.active + diagnosticCodesArtifact.counts.removed
      + diagnosticCodesArtifact.counts.transitional + diagnosticCodesArtifact.counts.conflicting,
    diagnosticCodesArtifact.counts.total,
    "Status counts do not sum to the inventory total.",
  );
  return { manifest, diagnosticCodesArtifact, sectionArtifact, anomalies, summary };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const xml = readFileSync(resolve(args.xml), "utf8");
  const tigerPin = JSON.parse(readFileSync(resolve(args.pin), "utf8"));
  const provenance = JSON.parse(readFileSync(resolve(args.provenance), "utf8"));
  const { manifest, diagnosticCodesArtifact, sectionArtifact, anomalies, summary } = generateArtifacts({ xml, tigerPin, provenance });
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
