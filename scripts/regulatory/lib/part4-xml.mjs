#!/usr/bin/env node
/**
 * Phase 1 Step 4A — parsing layer for the pinned 38 CFR Part 4 eCFR edition.
 *
 * Shared by the inventory builder and its tests. Deliberately free of network
 * access, clocks and environment reads so every caller is deterministic.
 *
 * Checksum parity note: section digests are produced with `normalizeXmlSection`
 * and `sha256` from `scripts/lib/ecfr-title38-collect.mjs` — the same functions
 * that produced the `content_sha256` values stored in
 * `scf_ecfr_title38_dev.latest_section_status` — so a checksum comparison against
 * the pinned Tiger DEV inventory is a like-for-like comparison.
 */
import { normalizeXmlSection, sha256 } from "../../lib/ecfr-title38-collect.mjs";

export const PART = 4;
export const PINNED_EDITION_DATE = "2026-12-11";

const BLOCK_TAG = /<(DIV[5-9])\b([^>]*)>|<\/(DIV[5-9])>/gi;
const TABLE = /<TABLE\b[^>]*>[\s\S]*?<\/TABLE>/gi;
const ROW = /<TR\b[^>]*>([\s\S]*?)<\/TR>/gi;
const CELL = /<T[DH]\b[^>]*>([\s\S]*?)<\/T[DH]>/gi;
const BLOCK_TEXT = /<(FP-2|P|HEAD4|SUBJECTA|SUBJECT)\b[^>]*>([\s\S]*?)<\/\1>/gi;

const CODE_TOKEN = /(?<![\d-])([5-9]\d{3})(?![\d-])/g;
const LEADING_CODE = /^([5-9]\d{3})[):.\s]+([\s\S]*)$/;
const RANGE_EXPRESSION = /([5-9]\d{3})\s*(?:-|–|through|to)\s*([5-9]\d{3})/g;
const HYPHENATED_COMPOSITE = /([5-9]\d{3})-([5-9]\d{3})(?![\d-])/g;
const REMOVED_MARKER = /\[\s*Removed\s*\]/i;
const NOTE_MARKER = /^Note(\s*\(\d+\)|\s*\d+)?:/i;
const AMENDMENT_DATE = /([A-Z][a-z]+\.? \d{1,2}, \d{4})/g;

const MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9,
  september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

/** "March 11, 1969" and "Feb. 7, 2021" both become ISO dates; anything else is null. */
export function parseUsDate(value) {
  const match = /^([A-Z][a-z]+)\.? (\d{1,2}), (\d{4})$/.exec(String(value ?? "").trim());
  if (!match) return null;
  const month = MONTHS[match[1].toLowerCase()];
  if (!month) return null;
  const day = Number(match[2]);
  if (day < 1 || day > 31) return null;
  const iso = `${match[3]}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return Number.isNaN(Date.parse(`${iso}T00:00:00Z`)) ? null : iso;
}

export function decodeEntities(value) {
  return String(value ?? "")
    .replace(/&#x2014;|&#8212;/g, "—")
    .replace(/&#x2013;|&#8211;/g, "–")
    .replace(/&#x2019;|&#8217;|&#39;/g, "'")
    .replace(/&#x201C;|&#x201D;|&#34;/g, '"')
    .replace(/&#xA7;|&#167;/g, "§")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#xA0;|&nbsp;/g, " ");
}

/** Tag-free, whitespace-normalized text of an XML fragment. */
export function plainText(fragment) {
  return decodeEntities(String(fragment ?? "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

export function tableRows(fragment) {
  return [...String(fragment ?? "").matchAll(ROW)].map((match) =>
    [...match[1].matchAll(CELL)].map((cell) => plainText(cell[1])),
  );
}

export function tablesIn(fragment) {
  return [...String(fragment ?? "").matchAll(TABLE)].map((match) => match[0]);
}

export function paragraphBlocks(fragment) {
  return [...String(fragment ?? "").matchAll(BLOCK_TEXT)]
    .map((match) => ({ tag: match[1].toUpperCase(), text: plainText(match[2]) }));
}

/** Range expressions such as "6600 through 6817" or "6825-6833". */
export function expandRange(text, { maxSpan = 60 } = {}) {
  const found = [];
  for (const match of String(text ?? "").matchAll(RANGE_EXPRESSION)) {
    const low = Number(match[1]);
    const high = Number(match[2]);
    if (high < low || high - low > maxSpan) continue;
    const members = [];
    for (let value = low; value <= high; value += 1) members.push(String(value));
    found.push({ low: match[1], high: match[2], members });
  }
  return found;
}

/**
 * Split the part into every DIV8 section and DIV9 appendix, carrying the subpart
 * and subject-group each block sits in. Spans are closed by tag depth rather than
 * by "the next opening tag", because a schedule section nests DIV wrappers around
 * its rating tables and the two must not be conflated.
 */
export function parsePart4Spans(xml) {
  const source = String(xml);
  const stack = [];
  const closed = [];
  for (const match of source.matchAll(BLOCK_TAG)) {
    const closing = Boolean(match[3]);
    const tag = (closing ? match[3] : match[1]).toUpperCase();
    if (!closing) {
      const attrs = match[2];
      const n = /\bN\s*=\s*"([^"]*)"/i.exec(attrs)?.[1] ?? /\bN\s*=\s*'([^']*)'/i.exec(attrs)?.[1];
      const type = /\bTYPE\s*=\s*"([^"]*)"/i.exec(attrs)?.[1] ?? /\bTYPE\s*=\s*'([^']*)'/i.exec(attrs)?.[1];
      stack.push({ tag, n: n ? decodeEntities(n).trim() : null, type: type ? type.trim().toUpperCase() : null, at: match.index, contentStart: match.index + match[0].length });
      continue;
    }
    let index = stack.length - 1;
    while (index >= 0 && stack[index].tag !== tag) index -= 1;
    if (index < 0) continue;
    const open = stack[index];
    stack.length = index;
    open.body = source.slice(open.contentStart, match.index);
    if (open.tag === "DIV8" || open.tag === "DIV9") closed.push(open);
  }

  const subparts = [...source.matchAll(/<DIV6 N="([^"]+)" TYPE="SUBPART"[^>]*>/gi)]
    .map((m) => ({ n: decodeEntities(m[1]).trim(), at: m.index }));
  const groups = [...source.matchAll(/<DIV7 N="([^"]+)" TYPE="SUBJGRP"[^>]*>(?:\s*<HEAD>([\s\S]*?)<\/HEAD>)?/gi)]
    .map((m) => ({ n: decodeEntities(m[1]).trim(), title: m[2] ? plainText(m[2]) : decodeEntities(m[1]).trim(), at: m.index }));
  const before = (list, at) => {
    let found = null;
    for (const entry of list) { if (entry.at < at) found = entry; else break; }
    return found;
  };

  return closed.map((block) => {
    const head = /<HEAD>([\s\S]*?)<\/HEAD>/i.exec(block.body);
    return {
      id: block.n,
      kind: block.tag === "DIV9" ? "appendix" : "section",
      ecfrType: block.type ?? (block.tag === "DIV9" ? "APPENDIX" : "SECTION"),
      subpart: before(subparts, block.at)?.n ?? null,
      subjectGroup: before(groups, block.at)?.title ?? null,
      title: head ? plainText(head[1]) : null,
      body: block.body,
      normalized: normalizeXmlSection(block.body),
      contentSha256: sha256(normalizeXmlSection(block.body)),
    };
  });
}

/**
 * The codes a section actually evaluates: the code that opens a schedule table
 * row or a schedule-entry paragraph. A code that only appears inside a note or a
 * parenthetical cross-reference belongs to `referencedCodesOfSection`, not here.
 */
export function assignedCodesOfSection(block) {
  const assigned = new Map();
  for (const table of tablesIn(block.body)) {
    for (const row of tableRows(table)) {
      for (const cell of row) {
        const match = LEADING_CODE.exec(cell);
        if (!match) continue;
        if (!assigned.has(match[1])) {
          assigned.set(match[1], { code: match[1], title: match[2].trim(), origin: "table", removed: REMOVED_MARKER.test(match[2]) });
        }
      }
    }
  }
  const outside = tablesIn(block.body).reduce((text, table) => text.replace(table, " "), block.body);
  for (const entry of paragraphBlocks(outside)) {
    const match = LEADING_CODE.exec(entry.text);
    if (!match) continue;
    if (!assigned.has(match[1])) {
      assigned.set(match[1], { code: match[1], title: match[2].trim(), origin: "schedule_entry", removed: REMOVED_MARKER.test(match[2]) });
    }
  }
  return assigned;
}


/**
 * Codes a section cites without evaluating: parenthetical cross-references
 * ("DC's 7801, 7802 …"), notes, and prose that points at another schedule.
 * Distinguishing these from evaluated codes is what keeps a § 4.14-style overlap
 * instruction from being mistaken for a rating criterion.
 */
export function referencedCodesOfSection(block) {
  const refs = new Map();
  const record = (code, origin, note) => {
    const entry = refs.get(code) ?? { code, occurrences: 0, origins: new Set(), notes: [] };
    entry.occurrences += 1;
    entry.origins.add(origin);
    if (entry.notes.length < 2) entry.notes.push(note.slice(0, 240));
    refs.set(code, entry);
  };
  for (const table of tablesIn(block.body)) {
    for (const row of tableRows(table)) {
      const joined = row.join(" | ");
      const leading = LEADING_CODE.exec(row[0] ?? "");
      const tail = leading ? joined.slice(leading[0].length) : joined;
      if (!tail.trim()) continue;
      for (const match of tail.matchAll(CODE_TOKEN)) {
        const before = tail.slice(Math.max(0, match.index - 12), match.index);
        if (/[5-9]\d{3}-$/.test(before) || /^-\d{3}/.test(tail.slice(match.index + 4, match.index + 8))) continue;
        const origin = NOTE_MARKER.test(tail.trim()) ? "table_note"
          : leading ? "table_cross_reference"
          : "table_cell";
        record(match[1], origin, tail.slice(Math.max(0, match.index - 120), match.index + 120).trim());
      }
    }
  }
  const outside = tablesIn(block.body).reduce((text, table) => text.replace(table, " "), block.body);
  for (const entry of paragraphBlocks(outside)) {
    const match = LEADING_CODE.exec(entry.text);
    const tail = match ? entry.text.slice(match[0].length) : entry.text;
    for (const code of tail.matchAll(CODE_TOKEN)) {
      const before = tail.slice(Math.max(0, code.index - 12), code.index);
      if (/[5-9]\d{3}-$/.test(before)) continue;
      record(code[1], "section_prose", tail.slice(Math.max(0, code.index - 120), code.index + 120).trim());
    }
  }
  return refs;
}

/** Appendix B — Numerical Index of Disabilities: code, title, body-system group. */
export function parseAppendixB(body) {
  const entries = new Map();
  let group = null;
  let rowIndex = 0;
  for (const row of tableRows(body)) {
    rowIndex += 1;
    if (row.length === 1) { if (row[0]) group = row[0]; continue; }
    if (row.length < 2) continue;
    const code = row[0].trim();
    if (!/^[5-9]\d{3}$/.test(code)) continue;
    const entry = entries.get(code) ?? { code, titles: [], groups: [], rows: [] };
    entry.titles.push(row[1]);
    entry.groups.push(group);
    entry.rows.push(rowIndex);
    entries.set(code, entry);
  }
  return entries;
}

/** Appendix A — Table of Amendments and Effective Dates Since 1946. */
export function parseAppendixA(body) {
  const amendments = new Map();
  let section = null;
  for (const row of tableRows(body)) {
    const cells = row.map((cell) => cell.trim());
    if (cells.length < 3) continue;
    if (cells[0]) section = cells[0];
    const code = cells[1];
    if (!/^[5-9]\d{3}$/.test(code)) continue;
    const note = cells.slice(2).join(" ");
    const entry = amendments.get(code) ?? { code, sectionRefs: new Set(), notes: [], removedNotes: [], dates: [] };
    if (section) entry.sectionRefs.add(section);
    entry.notes.push(note);
    if (/\bRemoved\b/i.test(note)) entry.removedNotes.push(note);
    for (const date of note.matchAll(AMENDMENT_DATE)) {
      const iso = parseUsDate(date[1]);
      if (iso) entry.dates.push(iso);
    }
    amendments.set(code, entry);
  }
  return amendments;
}

/** Appendix C — Alphabetical Index of Disabilities: corroborating code presence. */
export function parseAppendixC(body) {
  const codes = new Set();
  for (const row of tableRows(body)) {
    for (const cell of row) for (const match of cell.matchAll(CODE_TOKEN)) codes.add(match[1]);
  }
  return codes;
}

/** CFR section order: 4.9 before 4.71a before 4.114. */
export function compareSectionId(a, b) {
  const left = /^4\.(\d+)([a-z]?)$/.exec(a);
  const right = /^4\.(\d+)([a-z]?)$/.exec(b);
  if (!left || !right) return String(a).localeCompare(String(b));
  return Number(left[1]) - Number(right[1]) || left[2].localeCompare(right[2]);
}

