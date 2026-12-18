import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DOCS_DIR = join(process.cwd(), 'docs');
const EUTILS_ESUMMARY = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi';
const EUTILS_EFETCH = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi';

const PACKET_KEYS = [
  'secondaryCondition',
  'secondaryDiagnosticCode',
  'primaryCondition',
  'primaryDiagnosticCode',
  'nexusTheory',
  'etiologicalMechanism',
  'medicalEvidence',
  'cfrCitations',
] as const;

const EVIDENCE_KEYS = ['title', 'authors', 'summary', 'url'] as const;

const NEXUS_THEORIES = ['Causation', 'Aggravation', 'Medication Side Effect'] as const;

type NexusTheory = (typeof NEXUS_THEORIES)[number];

function extractPmid(url: string): string | null {
  const m = url.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d{4,9})\/$/);
  return m ? m[1] : null;
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// NCBI esummary intermittently answers HTTP 500 even for a valid PMID. Only
// the transient failure classes are retried, the retry count and the backoff
// are both bounded, and the whole thing fails closed once the attempts are
// spent: a persistent NCBI outage must surface as a verification failure,
// never as a skipped check. Permanent client errors (400, 401, 403, 404) and
// a non-JSON body on an HTTP 200 fail fast on the first attempt.
const ESUMMARY_MAX_RETRIES = 3; // 4 attempts in total
const ESUMMARY_RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const ESUMMARY_BACKOFF_MS = [500, 1500, 3000]; // bounded exponential, after attempts 1-3
const RETRY_AFTER_CAP_MS = 5000;

type FetchImpl = (url: string, init?: RequestInit) => Promise<Response>;
type SleepImpl = (ms: number) => Promise<void>;

class NcbiEsummaryFetchError extends Error {
  readonly attempts: number;
  readonly status: number | null;

  constructor(message: string, attempts: number, status: number | null) {
    super(message);
    this.name = 'NcbiEsummaryFetchError';
    this.attempts = attempts;
    this.status = status;
  }
}

// `Retry-After` is seconds (or an HTTP date) per RFC 9110. Both forms are
// clamped so a hostile or malformed header cannot push the suite past its
// timeout; an unreadable value returns null and the caller falls back to the
// bounded exponential backoff.
function parseRetryAfterMs(raw: string | null, capMs: number): number | null {
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    if (seconds <= 0) return 0;
    return Math.min(seconds * 1000, capMs);
  }
  const httpDate = Date.parse(trimmed);
  if (Number.isNaN(httpDate)) return null;
  return Math.max(0, Math.min(httpDate - Date.now(), capMs));
}

interface EsummaryFetchOptions {
  fetchImpl?: FetchImpl;
  sleep?: SleepImpl;
  timeoutMs?: number;
}

interface EsummaryFetchResult {
  response: Response;
  attempts: number;
}

async function fetchEsummaryWithBoundedRetry(
  url: string,
  options: EsummaryFetchOptions = {}
): Promise<EsummaryFetchResult> {
  const fetchImpl: FetchImpl = options.fetchImpl ?? fetch;
  const sleep: SleepImpl = options.sleep ?? delay;
  const timeoutMs = options.timeoutMs ?? 30_000;
  const totalAttempts = ESUMMARY_MAX_RETRIES + 1;
  let lastStatus: number | null = null;
  let lastFailure = 'unknown failure';

  for (let attempt = 1; attempt <= totalAttempts; attempt++) {
    const backoffMs = ESUMMARY_BACKOFF_MS[Math.min(attempt - 1, ESUMMARY_BACKOFF_MS.length - 1)];
    let response: Response;
    try {
      response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
    } catch (e) {
      // Anything fetch itself throws is a transient network or timeout error.
      lastStatus = null;
      lastFailure = `fetch threw ${e instanceof Error ? e.message : String(e)}`;
      if (attempt < totalAttempts) {
        await sleep(backoffMs);
        continue;
      }
      throw new NcbiEsummaryFetchError(
        `esummary failed after ${attempt} attempts — ${lastFailure}`,
        attempt,
        null
      );
    }
    if (response.ok) return { response, attempts: attempt };
    lastStatus = response.status;
    lastFailure = `HTTP ${response.status}`;
    if (!ESUMMARY_RETRYABLE_STATUSES.has(response.status)) {
      throw new NcbiEsummaryFetchError(
        `esummary HTTP ${response.status} (permanent client error, not retried) after ${attempt} attempt(s)`,
        attempt,
        response.status
      );
    }
    if (attempt < totalAttempts) {
      const retryAfterMs = parseRetryAfterMs(response.headers.get('retry-after'), RETRY_AFTER_CAP_MS);
      await sleep(retryAfterMs ?? backoffMs);
    }
  }

  // Unreachable: every iteration either returns, throws, or continues, and the
  // final iteration does not continue. Kept so exhaustion is always an error.
  throw new NcbiEsummaryFetchError(
    `esummary failed after ${totalAttempts} attempts — ${lastFailure}`,
    totalAttempts,
    lastStatus
  );
}

function validatePacketShape(row: unknown, index: number): string[] {
  const errors: string[] = [];
  const obj = row as Record<string, unknown> | null;
  if (!obj || typeof obj !== 'object') {
    errors.push(`row[${index}]: not an object`);
    return errors;
  }
  const keys = Object.keys(obj);
  for (let i = 0; i < PACKET_KEYS.length; i++) {
    const expected = PACKET_KEYS[i];
    if (i >= keys.length) {
      errors.push(`row[${index}]: missing key "${expected}"`);
      continue;
    }
    if (keys[i] !== expected) {
      errors.push(`row[${index}]: key order wrong at position ${i} — expected "${expected}", got "${keys[i]}"`);
    }
  }
  if (keys.length > PACKET_KEYS.length) {
    errors.push(`row[${index}]: ${keys.length - PACKET_KEYS.length} extra key(s): ${keys.slice(PACKET_KEYS.length)}`);
  }
  const sc = obj.secondaryCondition;
  if (typeof sc !== 'string' || sc.trim().length < 5) {
    errors.push(`row[${index}]: secondaryCondition must be a non-trivial string, got ${JSON.stringify(sc)}`);
  }
  const sdc = obj.secondaryDiagnosticCode;
  if (typeof sdc !== 'string' || sdc.trim().length < 5) {
    errors.push(`row[${index}]: secondaryDiagnosticCode must be a non-trivial string, got ${JSON.stringify(sdc)}`);
  }
  const pc = obj.primaryCondition;
  if (typeof pc !== 'string' || pc.trim().length < 5) {
    errors.push(`row[${index}]: primaryCondition must be a non-trivial string, got ${JSON.stringify(pc)}`);
  }
  const pdc = obj.primaryDiagnosticCode;
  if (typeof pdc !== 'string' || pdc.trim().length < 5) {
    errors.push(`row[${index}]: primaryDiagnosticCode must be a non-trivial string, got ${JSON.stringify(pdc)}`);
  }
  const nt = obj.nexusTheory;
  if (typeof nt !== 'string' || !NEXUS_THEORIES.includes(nt as NexusTheory)) {
    errors.push(`row[${index}]: nexusTheory must be one of ${NEXUS_THEORIES.join(', ')}, got ${JSON.stringify(nt)}`);
  }
  const em = obj.etiologicalMechanism;
  if (typeof em !== 'string' || em.trim().length < 1500) {
    errors.push(`row[${index}]: etiologicalMechanism must be >= 1500 chars, got ${typeof em === 'string' ? em.trim().length : typeof em}`);
  }
  const me = obj.medicalEvidence;
  if (!Array.isArray(me)) {
    errors.push(`row[${index}]: medicalEvidence must be an array, got ${typeof me}`);
  } else {
    if (me.length < 1 || me.length > 3) {
      errors.push(`row[${index}]: medicalEvidence must have 1-3 entries, got ${me.length}`);
    }
    for (let j = 0; j < me.length; j++) {
      const entry = me[j] as Record<string, unknown> | null;
      if (!entry || typeof entry !== 'object') {
        errors.push(`row[${index}].medicalEvidence[${j}]: not an object`);
        continue;
      }
      const eKeys = Object.keys(entry);
      for (let k = 0; k < EVIDENCE_KEYS.length; k++) {
        const ek = EVIDENCE_KEYS[k];
        if (k >= eKeys.length) {
          errors.push(`row[${index}].medicalEvidence[${j}]: missing key "${ek}"`);
          continue;
        }
        if (eKeys[k] !== ek) {
          errors.push(`row[${index}].medicalEvidence[${j}]: key order wrong at ${k} — expected "${ek}", got "${eKeys[k]}"`);
        }
      }
      if (eKeys.length > EVIDENCE_KEYS.length) {
        errors.push(`row[${index}].medicalEvidence[${j}]: extra key(s): ${eKeys.slice(EVIDENCE_KEYS.length)}`);
      }
      const title = entry.title;
      if (typeof title !== 'string' || title.trim().length < 5) {
        errors.push(`row[${index}].medicalEvidence[${j}]: title must be a non-trivial string, got ${JSON.stringify(title)}`);
      }
      const authors = entry.authors;
      if (typeof authors !== 'string' || authors.trim().length < 3) {
        errors.push(`row[${index}].medicalEvidence[${j}]: authors must be a non-trivial string, got ${JSON.stringify(authors)}`);
      }
      const summary = entry.summary;
      if (typeof summary !== 'string' || summary.trim().length < 20) {
        errors.push(`row[${index}].medicalEvidence[${j}]: summary must be >= 20 chars, got ${typeof summary === 'string' ? summary.trim().length : typeof summary}`);
      }
      const url = entry.url;
      if (typeof url !== 'string' || !url.startsWith('https://pubmed.ncbi.nlm.nih.gov/')) {
        errors.push(`row[${index}].medicalEvidence[${j}]: url must be https://pubmed.ncbi.nlm.nih.gov/<PMID>/, got ${JSON.stringify(url)}`);
      }
      const pmid = extractPmid(url as string);
      if (!pmid) {
        errors.push(`row[${index}].medicalEvidence[${j}]: url does not contain a parseable PMID: ${url}`);
      }
    }
  }
  const cc = obj.cfrCitations;
  if (!Array.isArray(cc)) {
    errors.push(`row[${index}]: cfrCitations must be an array, got ${typeof cc}`);
  } else if (cc.length < 1) {
    errors.push(`row[${index}]: cfrCitations must have >= 1 entry, got 0`);
  } else {
    for (let j = 0; j < cc.length; j++) {
      if (typeof cc[j] !== 'string' || cc[j].trim().length < 5) {
        errors.push(`row[${index}].cfrCitations[${j}]: must be a non-trivial string, got ${JSON.stringify(cc[j])}`);
      }
    }
  }
  return errors;
}

async function verifyPmidTitle(pmid: string, expectedTitle: string, label: string): Promise<string[]> {
  const errors: string[] = [];
  const esummaryUrl = `${EUTILS_ESUMMARY}?db=pubmed&id=${pmid}&retmode=json`;
  let esummaryResp: Response;
  try {
    esummaryResp = (await fetchEsummaryWithBoundedRetry(esummaryUrl)).response;
  } catch (e) {
    // Fail closed: the helper's message already carries the final HTTP status
    // (or the thrown network error) and the number of attempts spent.
    return [`${label} (PMID ${pmid}): esummary ${e instanceof Error ? e.message : String(e)}`];
  }
  let esummaryJson: unknown;
  try {
    esummaryJson = await esummaryResp.json();
  } catch {
    return [`${label} (PMID ${pmid}): esummary response not valid JSON`];
  }
  const result = esummaryJson as Record<string, unknown> | null;
  const resultObj = result?.result as Record<string, unknown> | null;
  const pmidEntry = resultObj?.[pmid] as Record<string, unknown> | null;
  const liveTitle = (pmidEntry?.title as string | undefined) ?? '';
  const normalize = (s: string) => s.replace(/\.$/, '').replace(/\s*-\s*/g, '-').trim().toLowerCase();
  if (normalize(liveTitle) !== normalize(expectedTitle)) {
    // Try a looser match: the live title may have a non-breaking space or missing space around a hyphen
    const looseNormalize = (s: string) => s.replace(/\.$/, '').replace(/\s*[-\u2010-\u2015]\s*/g, '-').trim().toLowerCase();
    if (looseNormalize(liveTitle) !== looseNormalize(expectedTitle)) {
      errors.push(`${label} (PMID ${pmid}): title mismatch — expected "${expectedTitle}", NCBI esummary returns "${liveTitle}"`);
    }
  }
  const efetchUrl = `${EUTILS_EFETCH}?db=pubmed&id=${pmid}&rettype=abstract&retmode=text`;
  let efetchResp: Response;
  try {
    efetchResp = await fetch(efetchUrl, { signal: AbortSignal.timeout(30_000) });
  } catch {
    return errors;
  }
  if (!efetchResp.ok) return errors;
  const efetchText = await efetchResp.text();
  if (!efetchText.includes(pmid)) {
    errors.push(`${label} (PMID ${pmid}): efetch response does not contain the PMID`);
  }
  return errors;
}

function discoverPacketFiles(): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(DOCS_DIR)) {
    if (entry.startsWith('crg-secondary-nexus-expansion-') && entry.endsWith('.json')) {
      files.push(join(DOCS_DIR, entry));
    }
  }
  return files.sort();
}

describe('nexus-expansion artifact validation', () => {
  const artifactFiles = discoverPacketFiles();

  it('discovers nexus-expansion artifacts in docs/', () => {
    expect(artifactFiles.length).toBeGreaterThan(0);
    for (const f of artifactFiles) {
      console.log(`  artifact: ${f.replace(process.cwd() + '/', '')}`);
    }
  });

  for (const filePath of artifactFiles) {
    const fileName = filePath.replace(DOCS_DIR + '/', '');

    it(`${fileName}: parses as JSON with trailing newline`, async () => {
      const raw = readFileSync(filePath, 'utf8');
      expect(raw).toMatch(/\n$/);
      const parsed = JSON.parse(raw);
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed.length).toBeGreaterThan(0);
    });

    it(`${fileName}: every row matches the 8-key packet shape`, async () => {
      const raw = readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as unknown[];
      const allErrors: string[] = [];
      for (let i = 0; i < parsed.length; i++) {
        allErrors.push(...validatePacketShape(parsed[i], i));
      }
      expect(allErrors).toEqual([]);
    });

    it(`${fileName}: every PMID resolves live against NCBI esummary with matching title`, async () => {
      const raw = readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Array<Record<string, unknown>>;
      const expectations: Array<{ pmid: string; expectedTitle: string; label: string }> = [];
      for (let i = 0; i < parsed.length; i++) {
        const me = (parsed[i].medicalEvidence as Array<Record<string, unknown>>) ?? [];
        for (let j = 0; j < me.length; j++) {
          const url = me[j].url as string | undefined;
          const title = me[j].title as string | undefined;
          const pmid = extractPmid(url ?? '');
          if (!pmid) continue;
          if (expectations.some(e => e.pmid === pmid)) continue;
          expectations.push({ pmid, expectedTitle: title ?? '', label: `row${i + 1} evidence[${j + 1}]` });
        }
      }
      expect(expectations.length).toBeGreaterThan(0);
      const CONCURRENCY = 3;
      let idx = 0;
      const allErrors: string[] = [];
      while (idx < expectations.length) {
        const batch = expectations.slice(idx, idx + CONCURRENCY);
        const results = await Promise.all(batch.map(e => verifyPmidTitle(e.pmid, e.expectedTitle, e.label)));
        for (const r of results) allErrors.push(...r);
        idx += CONCURRENCY;
        if (idx < expectations.length) await delay(2500);
      }
      if (allErrors.length > 0) {
        console.log(`PMID verification failures for ${fileName}:`);
        for (const e of allErrors) console.log(`  - ${e}`);
      }
      expect(allErrors).toEqual([]);
    }, 120_000);

    it(`${fileName}: no duplicate PMIDs across all evidence`, async () => {
      const raw = readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Array<Record<string, unknown>>;
      const seen = new Set<string>();
      const dupes: string[] = [];
      for (let i = 0; i < parsed.length; i++) {
        const me = (parsed[i].medicalEvidence as Array<Record<string, unknown>>) ?? [];
        for (let j = 0; j < me.length; j++) {
          const pmid = extractPmid((me[j].url as string) ?? '');
          if (!pmid) continue;
          if (seen.has(pmid)) dupes.push(`PMID ${pmid} duplicate in row ${i + 1} evidence[${j + 1}]`);
          seen.add(pmid);
        }
      }
      expect(dupes).toEqual([]);
    });

    it(`${fileName}: etiologicalMechanism is >= 1500 chars in every row`, async () => {
      const raw = readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Array<Record<string, unknown>>;
      for (let i = 0; i < parsed.length; i++) {
        const em = parsed[i].etiologicalMechanism as string;
        expect(typeof em).toBe('string');
        expect(em.trim().length).toBeGreaterThanOrEqual(1500);
      }
    });
  }
});

describe('NCBI esummary bounded retry helper', () => {
  const probeUrl = `${EUTILS_ESUMMARY}?db=pubmed&id=12345678&retmode=json`;

  // Offline stand-in for fetch: replays a scripted response sequence and
  // records every URL requested, so the retry policy is asserted with no
  // network. The final entry repeats, so exhaustion never runs out of script.
  function scriptedFetch(responses: Array<Response | Error>): { fetchImpl: FetchImpl; urls: string[] } {
    const urls: string[] = [];
    let index = 0;
    const fetchImpl: FetchImpl = async url => {
      urls.push(url);
      const next = responses[Math.min(index, responses.length - 1)];
      index += 1;
      if (next instanceof Error) throw next;
      return next;
    };
    return { fetchImpl, urls };
  }

  function http(status: number, body = '', headers: Record<string, string> = {}): Response {
    return new Response(body, { status, headers });
  }

  // Zero-delay sleep that records the requested wait instead of spending it,
  // which keeps the retry timing assertions deterministic and instant.
  function recordingSleep(): { sleep: SleepImpl; waits: number[] } {
    const waits: number[] = [];
    const sleep: SleepImpl = async ms => { waits.push(ms); };
    return { sleep, waits };
  }

  async function expectRejection(
    fetchImpl: FetchImpl,
    sleep: SleepImpl
  ): Promise<NcbiEsummaryFetchError> {
    let failure: unknown = null;
    await fetchEsummaryWithBoundedRetry(probeUrl, { fetchImpl, sleep }).catch((e: unknown) => { failure = e; });
    expect(failure).toBeInstanceOf(NcbiEsummaryFetchError);
    return failure as NcbiEsummaryFetchError;
  }

  it('recovers when esummary returns HTTP 500 twice and then HTTP 200', async () => {
    const { fetchImpl, urls } = scriptedFetch([http(500), http(500), http(200, '{"result":{}}')]);
    const { sleep, waits } = recordingSleep();
    const result = await fetchEsummaryWithBoundedRetry(probeUrl, { fetchImpl, sleep });
    expect(urls).toEqual([probeUrl, probeUrl, probeUrl]);
    expect(result.attempts).toBe(3);
    expect(result.response.status).toBe(200);
    expect(waits).toEqual([500, 1500]);
  });

  it('fails closed after all four attempts on a persistent HTTP 500', async () => {
    const { fetchImpl, urls } = scriptedFetch([http(500), http(500), http(500), http(500)]);
    const { sleep, waits } = recordingSleep();
    const error = await expectRejection(fetchImpl, sleep);
    expect(error.attempts).toBe(4);
    expect(error.status).toBe(500);
    expect(error.message).toContain('HTTP 500');
    expect(error.message).toContain('after 4 attempts');
    expect(urls.length).toBe(4);
    expect(waits).toEqual([500, 1500, 3000]);
  });

  it('fails fast on attempt 1 without retrying on HTTP 404', async () => {
    const { fetchImpl, urls } = scriptedFetch([http(404, 'not found')]);
    const { sleep, waits } = recordingSleep();
    const error = await expectRejection(fetchImpl, sleep);
    expect(error.attempts).toBe(1);
    expect(error.status).toBe(404);
    expect(error.message).toContain('HTTP 404');
    expect(urls).toEqual([probeUrl]);
    expect(waits).toEqual([]);
  });

  it('honors a bounded Retry-After on HTTP 429', async () => {
    const clamped = scriptedFetch([http(429, 'slow down', { 'Retry-After': '99999' }), http(200, '{"result":{}}')]);
    const clampedSleep = recordingSleep();
    const clampedResult = await fetchEsummaryWithBoundedRetry(probeUrl, {
      fetchImpl: clamped.fetchImpl,
      sleep: clampedSleep.sleep,
    });
    expect(clampedResult.attempts).toBe(2);
    expect(clampedResult.response.status).toBe(200);
    expect(clampedSleep.waits).toEqual([RETRY_AFTER_CAP_MS]);

    const honoured = scriptedFetch([http(429, 'slow down', { 'Retry-After': '2' }), http(200, '{"result":{}}')]);
    const honouredSleep = recordingSleep();
    const honouredResult = await fetchEsummaryWithBoundedRetry(probeUrl, {
      fetchImpl: honoured.fetchImpl,
      sleep: honouredSleep.sleep,
    });
    expect(honouredResult.attempts).toBe(2);
    expect(honouredSleep.waits).toEqual([2000]);
  });

  it('retries a thrown network error, and fails closed when every attempt throws', async () => {
    const recovered = scriptedFetch([new Error('socket hang up'), http(200, '{"result":{}}')]);
    const recoveredSleep = recordingSleep();
    const recoveredResult = await fetchEsummaryWithBoundedRetry(probeUrl, {
      fetchImpl: recovered.fetchImpl,
      sleep: recoveredSleep.sleep,
    });
    expect(recoveredResult.attempts).toBe(2);
    expect(recoveredSleep.waits).toEqual([500]);

    const exhausted = scriptedFetch([new Error('socket hang up')]);
    const exhaustedSleep = recordingSleep();
    const error = await expectRejection(exhausted.fetchImpl, exhaustedSleep.sleep);
    expect(error.attempts).toBe(4);
    expect(error.status).toBeNull();
    expect(error.message).toContain('socket hang up');
    expect(exhausted.urls.length).toBe(4);
  });
});
