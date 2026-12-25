#!/usr/bin/env node
/** Collect public DailyMed SPL currency & openFDA Drug Label section digests for the surveillance cohort. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { stripSaltSuffix } from "./rxnorm-taxonomy-collect.mjs";

const ROOT = process.cwd();
const COHORT_PATH = join(ROOT, "scripts", "lib", "openfda-faers-cohort.json");
const DAILYMED_API = "https://dailymed.nlm.nih.gov/dailymed/services/v2";
const OPENFDA_LABEL_API = "https://api.fda.gov/drug/label.json";
const HUMAN_PRESCRIPTION_PRODUCT_TYPE = "HUMAN PRESCRIPTION DRUG";
const USER_AGENT = "SecondaryConditionFinder-FDALabels/1.0 (public DailyMed & openFDA Drug Label monitor)";

const CONDITION_LABEL_PATTERNS = {
  "peptic-ulcer-disease": /\b(?:peptic|gastric|duodenal)\s+ulcer|\bgastrointestinal\s+(?:bleeding|haemorrhage|hemorrhage|ulceration|perforation)\b|\bgi\s+(?:bleeding|ulcer)\b/i,
  "chronic-kidney-disease": /\bchronic\s+kidney|\brenal\s+(?:impairment|failure|insufficiency|injury|toxicity)\b|\bnephrotoxicity\b|\b(?:tubulo)?interstitial\s+nephritis\b/i,
  "osteoporosis": /\bosteoporosis\b|\bbone\s+mineral\s+density\b|\b(?:hip|wrist|spine|vertebral|osteoporotic)\s+fracture/i,
  "diabetes-mellitus-type-2": /\bdiabetes\s+mellitus\b|\bhyperglycemia\b|\bblood\s+glucose\s+increased\b|\bdiabetic\b/i,
  "cataracts": /\bcataract/i,
  "erectile-dysfunction": /\berectile\s+dysfunction\b|\bimpotence\b|\bsexual\s+dysfunction\b/i,
  "hypertension": /\bhypertension\b|\bblood\s+pressure\s+increased\b|\belevated\s+blood\s+pressure\b/i,
  "peripheral-neuropathy": /\bperipheral\s+neuropathy\b|\bneuropathy\s+peripheral\b|\bparesthesia\b|\bpolyneuropathy\b/i,
};

export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export const sha256 = (value) => createHash("sha256").update(String(value)).digest("hex");
export const hashObject = (value) => sha256(canonical(value));

function stableRunId(seed) {
  const bytes = createHash("sha256").update(seed).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function inventoryCohortTargets({ cohortPath = COHORT_PATH } = {}) {
  const cohortRaw = await readFile(cohortPath, "utf8");
  const cohort = JSON.parse(cohortRaw);
  assert.ok(Array.isArray(cohort.pairs) && cohort.pairs.length > 0, "Cohort file must contain pairs");

  const byDrug = new Map();
  for (const pair of cohort.pairs) {
    const drugGenericName = String(pair?.drugGenericName ?? "").trim().toUpperCase();
    const cohortDrugClass = String(pair?.drugClass ?? "").trim().toUpperCase();
    const meddraPt = String(pair?.meddraPt ?? "").trim().toUpperCase();
    const slug = String(pair?.secondaryConditionSlug ?? "").trim().toLowerCase();
    assert.ok(drugGenericName && cohortDrugClass && meddraPt && slug, "Cohort pair missing required fields");

    if (!byDrug.has(drugGenericName)) {
      byDrug.set(drugGenericName, {
        drugGenericName,
        baseIngredientName: stripSaltSuffix(drugGenericName),
        cohortDrugClass,
        targets: new Map(),
      });
    }
    const entry = byDrug.get(drugGenericName);
    entry.targets.set(`${slug}|${meddraPt}`, { secondaryConditionSlug: slug, meddraPt });
  }

  const drugs = [...byDrug.values()]
    .map((entry) => ({
      drugGenericName: entry.drugGenericName,
      baseIngredientName: entry.baseIngredientName,
      cohortDrugClass: entry.cohortDrugClass,
      targets: [...entry.targets.values()].sort((a, b) =>
        a.secondaryConditionSlug.localeCompare(b.secondaryConditionSlug, "en") ||
        a.meddraPt.localeCompare(b.meddraPt, "en")
      ),
    }))
    .sort((a, b) => a.drugGenericName.localeCompare(b.drugGenericName, "en"));

  return {
    cohortSha256: sha256(cohortRaw),
    distinctDrugCount: drugs.length,
    totalPairCount: cohort.pairs.length,
    drugs,
    inventorySha256: hashObject({ cohortSha256: sha256(cohortRaw), drugs }),
  };
}

function isRetryableStatus(status) {
  return status === 429 || status >= 500;
}

function retryAfterMs(value) {
  if (!value) return 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed - Date.now()) : 0;
}

export async function fetchJson(url, { apiKey = "", allowNotFound = false, fetchImpl = fetch, wait = delay } = {}) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    let response;
    try {
      const headers = {
        "user-agent": USER_AGENT,
        accept: "application/json",
      };
      // Basic auth avoids placing an API key in URLs, logs, proxies, or error strings.
      if (apiKey) {
        headers.authorization = `Basic ${Buffer.from(`${apiKey}:`).toString("base64")}`;
      }
      response = await fetchImpl(url, {
        headers,
        signal: AbortSignal.timeout(30_000),
      });
      if (response.ok) return await response.json();
      if (allowNotFound && response.status === 404) return null;
      if (!isRetryableStatus(response.status) || attempt === 4) {
        throw new Error(`FDA/DailyMed endpoint returned HTTP ${response.status}`);
      }
      const retryMs = Math.max(retryAfterMs(response.headers.get("retry-after")), 500 * (2 ** (attempt - 1)));
      await wait(Math.min(retryMs, 30_000));
    } catch (error) {
      if (error?.message?.startsWith("FDA/DailyMed endpoint returned HTTP")) throw error;
      if (attempt === 4) {
        throw new Error("FDA/DailyMed request timed out or failed; request details withheld");
      }
      await wait(500 * (2 ** (attempt - 1)));
    }
  }
  throw new Error("FDA/DailyMed request exhausted retries");
}

export function normalizeDateIso(value) {
  const raw = String(value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  if (/^\d{8}$/.test(raw)) return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
  const parsed = Date.parse(raw);
  if (Number.isFinite(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  return null;
}

export function daysBetweenIso(laterDate, earlierDate) {
  if (!laterDate || !earlierDate) return null;
  const a = Date.parse(`${laterDate}T00:00:00Z`);
  const b = Date.parse(`${earlierDate}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((a - b) / 86_400_000);
}

export function normalizeSectionText(value) {
  const joined = Array.isArray(value) ? value.join("\n") : String(value ?? "");
  return joined.replace(/\s+/g, " ").trim();
}

export function digestSection(value) {
  const normalized = normalizeSectionText(value);
  return normalized ? sha256(normalized) : null;
}

/** #727: systemic safety review uses only representative oral prescription
 * monotherapy labels for these four ingredients, not ophthalmic/otic/OTC
 * products. Other surveillance cohort query behavior remains unchanged.
 */
const ORAL_RX_REVIEW_INGREDIENTS = new Set(["CIPROFLOXACIN", "LEVOFLOXACIN", "MELOXICAM", "NAPROXEN"]);
function requiresOralRxLabel(baseIngredientName) {
  return ORAL_RX_REVIEW_INGREDIENTS.has(String(baseIngredientName ?? "").trim().toUpperCase());
}
function eligibleOralRxLabel(item, drugGenericName, baseIngredientName) {
  const strings = (field) => Array.isArray(field) ? field.map((v) => String(v).trim().toUpperCase()) : [];
  const generics = strings(item?.openfda?.generic_name);
  const substances = strings(item?.openfda?.substance_name);
  const wanted = new Set([drugGenericName.toUpperCase(), baseIngredientName.toUpperCase()]);
  if (baseIngredientName.toUpperCase() === "NAPROXEN") wanted.add("NAPROXEN SODIUM");
  const ingredient = (values) => values.length === 0 || (values.length === 1 && wanted.has(values[0]));
  return strings(item?.openfda?.product_type).includes(HUMAN_PRESCRIPTION_PRODUCT_TYPE)
    && strings(item?.openfda?.route).length === 1 && strings(item?.openfda?.route)[0] === "ORAL"
    && generics.length + substances.length > 0 && ingredient(generics) && ingredient(substances)
    && Boolean(item?.set_id && normalizeSectionText(item?.boxed_warning));
}

export function buildOpenFdaLabelQueries({ drugGenericName, baseIngredientName, dailymedSetId = null }) {
  const rxFilter = `openfda.product_type:"${HUMAN_PRESCRIPTION_PRODUCT_TYPE}"`;
  const primaryExpr = `openfda.generic_name:"${drugGenericName}" OR openfda.substance_name:"${baseIngredientName}"`;
  const baseExpr = `openfda.generic_name:"${baseIngredientName}" OR openfda.substance_name:"${baseIngredientName}"`;

  if (requiresOralRxLabel(baseIngredientName)) {
    const oralRxFilter = `${rxFilter} AND openfda.route:"ORAL"`;
    const queries = [`${oralRxFilter} AND (${primaryExpr})`];
    if (baseIngredientName !== drugGenericName) queries.push(`${oralRxFilter} AND (${baseExpr})`);
    return queries;
  }
  const queries = [`${rxFilter} AND (${primaryExpr})`];
  if (baseIngredientName !== drugGenericName) {
    queries.push(`${rxFilter} AND (${baseExpr})`);
  }
  queries.push(primaryExpr);
  if (baseIngredientName !== drugGenericName) {
    queries.push(baseExpr);
  }
  if (dailymedSetId) {
    queries.push(`set_id:"${dailymedSetId}"`);
  }
  return queries;
}

export function selectLatestDailyMedSpl(payload) {
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  const totalCount = Number.isInteger(payload?.metadata?.total_elements)
    ? payload.metadata.total_elements
    : rows.length;
  if (rows.length === 0) {
    return {
      dailymedSetId: null,
      dailymedTitle: null,
      dailymedPublishedDate: null,
      dailymedSplVersion: null,
      dailymedSplCount: totalCount,
    };
  }
  const normalized = rows
    .map((row) => ({
      setid: String(row?.setid ?? "").trim() || null,
      title: String(row?.title ?? "").trim() || null,
      publishedDate: normalizeDateIso(row?.published_date),
      splVersion: Number.isFinite(Number(row?.spl_version)) ? Number(row.spl_version) : null,
    }))
    .filter((row) => row.setid)
    .sort((a, b) =>
      String(b.publishedDate ?? "").localeCompare(String(a.publishedDate ?? ""), "en") ||
      (b.splVersion ?? 0) - (a.splVersion ?? 0) ||
      a.setid.localeCompare(b.setid, "en")
    );

  const top = normalized[0] ?? null;
  return {
    dailymedSetId: top?.setid ?? null,
    dailymedTitle: top?.title ?? null,
    dailymedPublishedDate: top?.publishedDate ?? null,
    dailymedSplVersion: top?.splVersion ?? null,
    dailymedSplCount: totalCount,
  };
}

export function selectBestOpenFdaLabel(payload, { drugGenericName, baseIngredientName }) {
  const rawResults = Array.isArray(payload?.results) ? payload.results : [];
  const results = requiresOralRxLabel(baseIngredientName)
    ? rawResults.filter((item) => eligibleOralRxLabel(item, drugGenericName, baseIngredientName)) : rawResults;
  const totalCount = Number.isInteger(payload?.meta?.results?.total)
    ? payload.meta.results.total
    : rawResults.length;
  const lastUpdated = normalizeDateIso(payload?.meta?.last_updated);
  if (results.length === 0) {
    return {
      openfdaLastUpdated: lastUpdated,
      openfdaLabelCount: totalCount,
      openfdaSetId: null,
      openfdaEffectiveTime: null,
      openfdaSplVersion: null,
      boxedWarningText: "",
      warningsText: "",
      adverseReactionsText: "",
      interactionsText: "",
    };
  }

  const wantedGeneric = drugGenericName.toUpperCase();
  const wantedBase = baseIngredientName.toUpperCase();

  const scored = results.map((item) => {
    const productTypes = (Array.isArray(item?.openfda?.product_type) ? item.openfda.product_type : [])
      .map((p) => String(p).trim().toUpperCase());
    const isPrescription = productTypes.includes(HUMAN_PRESCRIPTION_PRODUCT_TYPE);
    const isOtc = !isPrescription && productTypes.some((p) => p.includes("OTC"));
    const productTypeRank = isPrescription ? 2 : (isOtc ? 0 : 1);

    const generics = (Array.isArray(item?.openfda?.generic_name) ? item.openfda.generic_name : [])
      .map((g) => String(g).trim().toUpperCase());
    const substances = (Array.isArray(item?.openfda?.substance_name) ? item.openfda.substance_name : [])
      .map((s) => String(s).trim().toUpperCase());
    const exactSingleIngredient =
      (generics.length === 1 && (generics[0] === wantedGeneric || generics[0] === wantedBase)) ||
      (substances.length === 1 && (substances[0] === wantedGeneric || substances[0] === wantedBase));
    const singleIngredient = generics.length <= 1 && substances.length <= 1;
    const hasClinicalSafetySections = Boolean(
      (item?.warnings_and_cautions || item?.warnings) && item?.adverse_reactions
    );
    const effectiveTime = normalizeDateIso(item?.effective_time) ?? "";
    const richness =
      (item?.boxed_warning ? 4 : 0) +
      (item?.warnings_and_cautions || item?.warnings ? 2 : 0) +
      (item?.adverse_reactions ? 2 : 0) +
      (item?.drug_interactions ? 1 : 0);
    return {
      item,
      productTypeRank,
      exactSingleIngredient,
      singleIngredient,
      hasClinicalSafetySections,
      effectiveTime,
      richness,
    };
  }).sort((a, b) =>
    b.productTypeRank - a.productTypeRank ||
    Number(b.exactSingleIngredient) - Number(a.exactSingleIngredient) ||
    Number(b.singleIngredient) - Number(a.singleIngredient) ||
    Number(b.hasClinicalSafetySections) - Number(a.hasClinicalSafetySections) ||
    b.effectiveTime.localeCompare(a.effectiveTime, "en") ||
    b.richness - a.richness
  );

  const chosen = scored[0].item;
  return {
    openfdaLastUpdated: lastUpdated,
    openfdaLabelCount: totalCount,
    openfdaSetId: String(chosen?.set_id ?? "").trim() || null,
    openfdaEffectiveTime: normalizeDateIso(chosen?.effective_time),
    openfdaSplVersion: Number.isFinite(Number(chosen?.version)) ? Number(chosen.version) : null,
    boxedWarningText: normalizeSectionText(chosen?.boxed_warning),
    warningsText: normalizeSectionText(chosen?.warnings_and_cautions ?? chosen?.warnings),
    adverseReactionsText: normalizeSectionText(chosen?.adverse_reactions),
    interactionsText: normalizeSectionText(chosen?.drug_interactions),
  };
}

export function evaluateCohortLabelCoverage(targets, { boxedWarningText, warningsText, adverseReactionsText }) {
  const combinedSafetyText = [boxedWarningText, warningsText, adverseReactionsText].filter(Boolean).join("\n");
  const labeled = new Set();
  const unlabeled = new Set();
  let boxedWarningCohortMatch = false;

  for (const target of targets) {
    const slug = target.secondaryConditionSlug;
    const pattern = CONDITION_LABEL_PATTERNS[slug];
    const meddraLiteral = new RegExp(`\\b${target.meddraPt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    const inSafetyText = Boolean(
      combinedSafetyText && ((pattern && pattern.test(combinedSafetyText)) || meddraLiteral.test(combinedSafetyText))
    );
    const inBoxed = Boolean(
      boxedWarningText && ((pattern && pattern.test(boxedWarningText)) || meddraLiteral.test(boxedWarningText))
    );
    if (inBoxed) boxedWarningCohortMatch = true;
    if (inSafetyText) labeled.add(slug);
    else unlabeled.add(slug);
  }

  return {
    labeledCohortPairs: [...labeled].sort((a, b) => a.localeCompare(b, "en")),
    unlabeledCohortPairs: [...unlabeled].sort((a, b) => a.localeCompare(b, "en")),
    boxedWarningCohortMatch,
  };
}

/** Resolve currency only within one SPL set and compare version first.
 * Published date and effective date differ even for the same SPL version.
 * The existing DEV integer column uses zero as a sentinel if not comparable;
 * an explicit review reason prevents an unknown comparison from appearing clean.
 */
export function compareLabelCurrency(dm, fda) {
  const reasons = [];
  const sameSet = Boolean(dm.dailymedSetId && fda.openfdaSetId && dm.dailymedSetId === fda.openfdaSetId);
  const dmVersion = dm.dailymedSplVersion;
  const fdaVersion = fda.openfdaSplVersion;
  if (!sameSet || !Number.isInteger(dmVersion) || dmVersion <= 0
      || !Number.isInteger(fdaVersion) || fdaVersion <= 0) {
    reasons.push("label-currency-not-comparable");
    return { labelCurrencyLagDays: 0, reviewReasons: reasons };
  }
  if (dmVersion === fdaVersion) return { labelCurrencyLagDays: 0, reviewReasons: reasons };
  if (fdaVersion > dmVersion) {
    reasons.push("openfda-spl-version-ahead");
    return { labelCurrencyLagDays: 0, reviewReasons: reasons };
  }
  reasons.push("openfda-spl-version-behind");
  const lag = daysBetweenIso(dm.dailymedPublishedDate, fda.openfdaEffectiveTime);
  if (lag == null || lag < 0) reasons.push("label-currency-not-comparable");
  const labelCurrencyLagDays = lag != null && lag > 0 ? lag : 0;
  if (labelCurrencyLagDays > 30) reasons.push("openfda-label-lag");
  return { labelCurrencyLagDays, reviewReasons: reasons };
}

/** A product-specific DailyMed history response must identify the FDA SPL set. */
export function selectExactDailyMedHistory(payload, setId, dailymedSplCount) {
  const spl = payload?.data?.spl;
  if (!setId || spl?.setid !== setId || !spl.title) return null;
  const history = Array.isArray(payload?.data?.history) ? payload.data.history : [];
  const current = history.map((row) => ({
    publishedDate: normalizeDateIso(row.published_date),
    splVersion: Number(row.spl_version),
  })).filter((row) => Number.isInteger(row.splVersion) && row.splVersion > 0 && row.publishedDate)
    .sort((a, b) => b.splVersion - a.splVersion || b.publishedDate.localeCompare(a.publishedDate))[0];
  if (!current) return null;
  return {
    dailymedSetId: setId,
    dailymedTitle: String(spl.title),
    dailymedPublishedDate: current.publishedDate,
    dailymedSplVersion: current.splVersion,
    dailymedSplCount,
    dailymedHistoryVersions: history.length,
  };
}

export async function collectDrugLabelStatus(
  drugEntry,
  { apiKey = "", fetchImpl = fetch, pace = async () => {}, wait = delay } = {},
) {
  await pace();
  const dmUrl = `${DAILYMED_API}/spls.json?drug_name=${encodeURIComponent(drugEntry.baseIngredientName)}&pagesize=25&page=1`;
  const dmPayload = await fetchJson(dmUrl, { fetchImpl, wait });
  let dm = selectLatestDailyMedSpl(dmPayload);

  let dailymedHistoryVersions = 0;
  if (dm.dailymedSetId) {
    await pace();
    const histPayload = await fetchJson(
      `${DAILYMED_API}/spls/${encodeURIComponent(dm.dailymedSetId)}/history.json`,
      { allowNotFound: true, fetchImpl, wait },
    );
    const historyRows = Array.isArray(histPayload?.data?.history) ? histPayload.data.history : [];
    dailymedHistoryVersions = historyRows.length;
  }

  const labelQueries = buildOpenFdaLabelQueries({
    drugGenericName: drugEntry.drugGenericName,
    baseIngredientName: drugEntry.baseIngredientName,
    dailymedSetId: dm.dailymedSetId,
  });

  let openfdaPayload = null;
  for (const searchExpr of labelQueries) {
    await pace();
    const url = `${OPENFDA_LABEL_API}?search=${encodeURIComponent(searchExpr)}&sort=effective_time:desc&limit=15`;
    const candidate = await fetchJson(url, { apiKey, allowNotFound: true, fetchImpl, wait });
    if (Array.isArray(candidate?.results) && candidate.results.length > 0) {
      if (requiresOralRxLabel(drugEntry.baseIngredientName) &&
          !candidate.results.some((item) => eligibleOralRxLabel(item, drugEntry.drugGenericName, drugEntry.baseIngredientName))) {
        continue;
      }
      openfdaPayload = candidate;
      break;
    }
  }

  const fda = selectBestOpenFdaLabel(openfdaPayload, {
    drugGenericName: drugEntry.drugGenericName,
    baseIngredientName: drugEntry.baseIngredientName,
  });

  // Earlier generic-name searches independently selected the most recent
  // DailyMed listing and an oral/Rx FDA product. These may be different SPLs
  // (including OTC or topical formulations). Match the selected FDA set ID
  // against the authoritative DailyMed history before comparing versions.
  if (fda.openfdaSetId && fda.openfdaSetId !== dm.dailymedSetId) {
    await pace();
    const exactHistory = await fetchJson(
      `${DAILYMED_API}/spls/${encodeURIComponent(fda.openfdaSetId)}/history.json`,
      { allowNotFound: true, fetchImpl, wait },
    );
    const exact = selectExactDailyMedHistory(exactHistory, fda.openfdaSetId, dm.dailymedSplCount);
    if (exact) {
      dm = exact;
      dailymedHistoryVersions = exact.dailymedHistoryVersions;
    }
  }

  const hasBoxedWarning = fda.boxedWarningText.length > 0;
  const boxedWarningSha256 = digestSection(fda.boxedWarningText);
  const warningsSha256 = digestSection(fda.warningsText);
  const adverseReactionsSha256 = digestSection(fda.adverseReactionsText);
  const drugInteractionsSha256 = digestSection(fda.interactionsText);

  const coverage = evaluateCohortLabelCoverage(drugEntry.targets, fda);
  const currency = compareLabelCurrency(dm, fda);
  const { labelCurrencyLagDays } = currency;

  const reasons = [...currency.reviewReasons];
  if (!dm.dailymedSetId) reasons.push("missing-dailymed-spl");
  if (!fda.openfdaSetId) {
    reasons.push("missing-openfda-label");
    if (requiresOralRxLabel(drugEntry.baseIngredientName)) reasons.push("oral-rx-monotherapy-label-unverified");
  }
  if (coverage.boxedWarningCohortMatch) reasons.push("boxed-warning-cohort-hit");

  const reviewReasons = reasons.sort((a, b) => a.localeCompare(b, "en"));
  const needsReview = reviewReasons.length > 0;

  const metadata = {
    drugGenericName: drugEntry.drugGenericName,
    baseIngredientName: drugEntry.baseIngredientName,
    cohortDrugClass: drugEntry.cohortDrugClass,
    dailymedSetId: dm.dailymedSetId,
    dailymedTitle: dm.dailymedTitle,
    dailymedPublishedDate: dm.dailymedPublishedDate,
    dailymedSplVersion: dm.dailymedSplVersion,
    dailymedSplCount: dm.dailymedSplCount,
    dailymedHistoryVersions,
    openfdaSetId: fda.openfdaSetId,
    openfdaEffectiveTime: fda.openfdaEffectiveTime,
    openfdaSplVersion: fda.openfdaSplVersion,
    openfdaLastUpdated: fda.openfdaLastUpdated,
    openfdaLabelCount: fda.openfdaLabelCount,
    labelCurrencyLagDays,
    hasBoxedWarning,
    boxedWarningCohortMatch: coverage.boxedWarningCohortMatch,
    boxedWarningSha256,
    warningsSha256,
    adverseReactionsSha256,
    drugInteractionsSha256,
    labeledCohortPairs: coverage.labeledCohortPairs,
    unlabeledCohortPairs: coverage.unlabeledCohortPairs,
    needsReview,
    reviewReasons,
  };

  return { ...metadata, metadataSha256: hashObject(metadata) };
}

export async function collect({
  checkedAt = new Date().toISOString(),
  paceMs = 150,
  apiKey = process.env.OPENFDA_API_KEY ?? "",
  cohortPath = COHORT_PATH,
  fetchImpl = fetch,
  wait = delay,
} = {}) {
  const normalizedCheckedAt = new Date(checkedAt).toISOString();
  const inventory = await inventoryCohortTargets({ cohortPath });

  let lastCall = 0;
  const pace = async () => {
    if (paceMs <= 0) return;
    const elapsed = Date.now() - lastCall;
    if (lastCall > 0 && elapsed < paceMs) await wait(paceMs - elapsed);
    lastCall = Date.now();
  };

  const records = [];
  for (const drugEntry of inventory.drugs) {
    records.push(await collectDrugLabelStatus(drugEntry, {
      apiKey,
      fetchImpl,
      pace,
      wait,
    }));
  }
  records.sort((a, b) => a.drugGenericName.localeCompare(b.drugGenericName, "en"));

  const base = {
    schemaVersion: 1,
    checkedAt: normalizedCheckedAt,
    openfdaAuthenticated: Boolean(apiKey),
    source: "DailyMed Web Services v2 + openFDA Drug Label API (cohort SPL currency & safety section digests)",
    inventory: {
      cohortSha256: inventory.cohortSha256,
      distinctDrugCount: inventory.distinctDrugCount,
      totalPairCount: inventory.totalPairCount,
      inventorySha256: inventory.inventorySha256,
    },
    records,
  };

  return { ...base, runId: stableRunId(`${inventory.inventorySha256}|${normalizedCheckedAt}`) };
}

function parseArgs(argv) {
  const out = {
    out: process.env.FDA_LABELS_MANIFEST ?? join(ROOT, "fda-labels-manifest.json"),
    paceMs: 150,
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--out") out.out = argv[++i];
    else if (argv[i] === "--pace-ms") out.paceMs = Number(argv[++i]);
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const manifest = await collect({ paceMs: args.paceMs });
  await writeFile(args.out, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  const flagged = manifest.records.filter((r) => r.needsReview);
  console.log(JSON.stringify({
    out: args.out,
    runId: manifest.runId,
    openfdaAuthenticated: manifest.openfdaAuthenticated,
    drugs: manifest.records.length,
    dailymedMatched: manifest.records.filter((r) => r.dailymedSetId).length,
    openfdaMatched: manifest.records.filter((r) => r.openfdaSetId).length,
    boxedWarnings: manifest.records.filter((r) => r.hasBoxedWarning).length,
    boxedCohortHits: manifest.records.filter((r) => r.boxedWarningCohortMatch).length,
    labeledPairCount: manifest.records.reduce((sum, r) => sum + r.labeledCohortPairs.length, 0),
    unlabeledPairCount: manifest.records.reduce((sum, r) => sum + r.unlabeledCohortPairs.length, 0),
    needsReview: flagged.length,
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`FDA labels collection failed: ${error.message}`);
    process.exitCode = 1;
  });
}
