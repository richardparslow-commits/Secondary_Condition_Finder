import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const ELEMENT_KEY = "element-6066-11e4-a52e-4f735466cecf";
const APP_PORT = Number(process.env.E2E_APP_PORT ?? 3100);
const DRIVER_PORT = Number(process.env.E2E_DRIVER_PORT ?? 9515);
const APP_BASE_URL = `http://127.0.0.1:${APP_PORT}`;
const DRIVER_BASE_URL = `http://127.0.0.1:${DRIVER_PORT}`;
const WAIT_TIMEOUT_MS = 30_000;
const WEBDRIVER_COMMAND_TIMEOUT_MS = 15_000;
const WEBDRIVER_SESSION_TIMEOUT_MS = 30_000;
const WEBDRIVER_SESSION_ATTEMPTS = 2;
const WEBDRIVER_SESSION_RETRY_DELAY_MS = 1_000;
const USE_PROCESS_GROUPS = process.platform !== "win32";
const WORKFLOW_SESSION_SECRET =
  process.env.WORKFLOW_SESSION_SECRET ??
  "browser-e2e-workflow-secret-only-for-local-ci-2026";

const PRIMARY_CONDITION = "Post-Traumatic Stress Disorder (PTSD)";
const DIAGNOSED_SECONDARY_IDS = [
  "Sleep Apnea (Obstructive, Central, Mixed)",
  "Erectile Dysfunction",
];
// Synthetic clinician-authored note: aggravation language and the physician
// credential make the excerpts nexus-relevant. The exact PTSD → ED runtime
// pathway is restricted to scope-limited research; both that row and the
// existing association-only OSA row must preserve the text as related language,
// not elevate it to theory-matched support. Positive mapping coverage remains
// in the isolated synthetic direct-support unit tests.
const EVIDENCE_NOTE_TEXT = [
  "Physician note: patient reports sleep disturbance worsened beyond what would be expected from the natural course of the condition.",
  "Clinician impression: erectile dysfunction aggravated by service-connected PTSD.",
].join("\n");
const PATHWAY_CHECKLIST_STORAGE_KEY = "secondary-condition-finder:pathway-record-checklist:v1";
const PATHWAY_CHECKBOX_XPATH =
  "//input[@type='checkbox'][contains(@aria-label, 'Post-Traumatic Stress Disorder (PTSD)') and contains(@aria-label, 'Sleep Apnea (Obstructive, Central, Mixed)')]";
const VA_GOV_WALKTHROUGH_STORAGE_KEY =
  "secondary-condition-finder:va-gov-record-walkthrough:v1";
const VA_GOV_WALKTHROUGH_FIRST_CHECKBOX_XPATH =
  "//input[@type='checkbox'][contains(@aria-label, 'Step 1: Sign in on VA.gov')]";
const LOCATOR_ZIP = "22101";
const children = [];
let sessionId;

function checkpoint(message) {
  console.log(`[journey] ${message}`);
}

function logProcess(label, child) {
  child.stdout?.on("data", (chunk) => process.stdout.write(`[${label}] ${chunk}`));
  child.stderr?.on("data", (chunk) => process.stderr.write(`[${label}] ${chunk}`));
  child.on("error", (error) => {
    console.error(`[${label}] failed to start: ${error.message}`);
  });
  children.push(child);
  return child;
}

function sendProcessTreeSignal(child, signal) {
  if (!child.pid) return;

  try {
    if (USE_PROCESS_GROUPS) {
      process.kill(-child.pid, signal);
      return;
    }
    if (!child.killed) child.kill(signal);
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === "ESRCH")) {
      throw error;
    }
  }
}

async function terminateProcessTree(child) {
  sendProcessTreeSignal(child, "SIGTERM");
  await delay(250);
  // A timed-out ChromeDriver session request can leave a Chrome grandchild alive.
  // Kill the full detached process group so inherited stdio cannot keep this
  // harness open after the browser journey itself has already completed.
  sendProcessTreeSignal(child, "SIGKILL");
}

function resolveChromeDriver() {
  const configured = process.env.CHROMEDRIVER_PATH;
  if (configured) return configured;

  const runnerDirectory = process.env.CHROMEWEBDRIVER;
  if (runnerDirectory) {
    const candidate = path.join(runnerDirectory, "chromedriver");
    if (fs.existsSync(candidate)) return candidate;
  }

  return "chromedriver";
}

async function waitForHttp(url, label) {
  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(2_000),
      });
      if (response.status >= 200 && response.status < 500) return;
      lastError = new Error(`${label} returned HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await delay(250);
  }
  throw new Error(`${label} did not become ready: ${lastError?.message ?? "timeout"}`);
}

async function webdriver(method, endpoint, body, timeoutMs = WEBDRIVER_COMMAND_TIMEOUT_MS) {
  let response;
  try {
    response = await fetch(`${DRIVER_BASE_URL}${endpoint}`, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new Error(
      `WebDriver ${method} ${endpoint} request failed or timed out: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const payload = await response.json();
  if (!response.ok || payload.value?.error) {
    const error = payload.value?.message ?? JSON.stringify(payload.value ?? payload);
    throw new Error(`WebDriver ${method} ${endpoint} failed: ${error}`);
  }
  return payload.value;
}

function isTransientSessionTransportError(error) {
  return (
    error instanceof Error &&
    error.message.startsWith("WebDriver POST /session request failed or timed out:")
  );
}

async function createWebDriverSession() {
  const request = {
    capabilities: {
      alwaysMatch: {
        browserName: "chrome",
        "goog:chromeOptions": {
          args: [
            "--headless=new",
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--window-size=1440,1200",
          ],
        },
      },
    },
  };

  let lastError;
  for (let attempt = 1; attempt <= WEBDRIVER_SESSION_ATTEMPTS; attempt += 1) {
    try {
      return await webdriver(
        "POST",
        "/session",
        request,
        WEBDRIVER_SESSION_TIMEOUT_MS,
      );
    } catch (error) {
      lastError = error;
      if (!isTransientSessionTransportError(error) || attempt === WEBDRIVER_SESSION_ATTEMPTS) {
        throw error;
      }

      checkpoint(
        `Chrome session startup transport failed on attempt ${attempt}/${WEBDRIVER_SESSION_ATTEMPTS}; retrying once`,
      );
      await delay(WEBDRIVER_SESSION_RETRY_DELAY_MS);
      await waitForHttp(`${DRIVER_BASE_URL}/status`, "ChromeDriver after session-start retry");
    }
  }

  throw lastError ?? new Error("ChromeDriver session creation failed without an error.");
}

async function findByXpath(xpath, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const element = await webdriver("POST", `/session/${sessionId}/element`, {
        using: "xpath",
        value: xpath,
      });
      if (element?.[ELEMENT_KEY]) return element[ELEMENT_KEY];
    } catch (error) {
      lastError = error;
    }
    await delay(200);
  }
  throw new Error(`Element not found for XPath ${xpath}: ${lastError?.message ?? "timeout"}`);
}

async function clickXpath(xpath) {
  const elementId = await findByXpath(xpath);
  await webdriver("POST", `/session/${sessionId}/element/${elementId}/click`, {});
}

async function setSelected(xpath, desired) {
  const elementId = await findByXpath(xpath);
  const selected = await webdriver(
    "GET",
    `/session/${sessionId}/element/${elementId}/selected`,
  );
  if (Boolean(selected) !== desired) {
    await webdriver("POST", `/session/${sessionId}/element/${elementId}/click`, {});
  }
}

async function waitForPath(pathname) {
  const deadline = Date.now() + 15_000;
  let lastUrl = "";
  while (Date.now() < deadline) {
    lastUrl = await webdriver("GET", `/session/${sessionId}/url`);
    if (new URL(lastUrl).pathname === pathname) return;
    await delay(200);
  }
  throw new Error(`Expected browser path ${pathname}, received ${lastUrl}`);
}

async function bodyText() {
  const body = await findByXpath("//body");
  return webdriver("GET", `/session/${sessionId}/element/${body}/text`);
}

async function isSelected(xpath) {
  const elementId = await findByXpath(xpath);
  return webdriver("GET", `/session/${sessionId}/element/${elementId}/selected`);
}

async function readSessionStorage(key) {
  return webdriver("POST", `/session/${sessionId}/execute/sync`, {
    script: "return window.sessionStorage.getItem(arguments[0]);",
    args: [key],
  });
}

async function waitForText(needle, label, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const text = await bodyText();
    if (text.includes(needle)) return;
    await delay(300);
  }
  throw new Error(`Timed out waiting for ${label} to render text: ${needle}`);
}

async function readHistoryLength() {
  return webdriver("POST", `/session/${sessionId}/execute/sync`, {
    script: "return window.history.length;",
    args: [],
  });
}

async function readReferrer() {
  return webdriver("POST", `/session/${sessionId}/execute/sync`, {
    script: "return document.referrer;",
    args: [],
  });
}

/**
 * Audit A01: the accredited-representative lookup must leave the page URL
 * untouched.
 *
 * Asserting only `!url.includes("zip=")` would pass on a redirect that carried
 * `radiusMiles=`/`type=` instead — the same exposure with a different key — so
 * this proves the full URL is byte-identical after the search, that no lookup
 * value (nor the ZIP a visitor typed) appears in it, and that no navigation put
 * the lookup into the referrer of the next document.
 */
async function assertLocatorUrlUnchanged(before, after, surface) {
  if (after !== before) {
    throw new Error(
      `Locator search on ${surface} changed the page URL: "${before}" -> "${after}"`,
    );
  }
  for (const needle of ["zip=", "radiusMiles=", "type=", LOCATOR_ZIP]) {
    if (after.includes(needle)) {
      throw new Error(
        `Locator search on ${surface} put the lookup in the URL (matched \`${needle}\`): ${after}`,
      );
    }
  }
  const referrer = await readReferrer();
  if (referrer.includes("zip=") || referrer.includes(LOCATOR_ZIP)) {
    throw new Error(
      `Locator search on ${surface} leaked the lookup into the next document's referrer: ${referrer}`,
    );
  }
}

/**
 * Polls for the locator's results state and returns the body text once it is
 * rendered. The provenance line (source label plus live/local-fallback mode)
 * only exists in the results state, so a generic string like `Source:` cannot
 * satisfy this before the search has returned.
 */
async function waitForLocatorResults(label, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  let text = "";
  while (Date.now() < deadline) {
    text = await bodyText();
    if (text.includes("Source:") && /·\s*(?:live|local fallback)/.test(text)) return text;
    await delay(400);
  }
  throw new Error(`${label} locator results never rendered their provenance line.`);
}

async function setInputValue(xpath, value) {
  const elementId = await findByXpath(xpath);
  const applied = await webdriver(
    "POST",
    `/session/${sessionId}/execute/sync`,
    {
      script: `
        const element = arguments[0];
        const proto = element.tagName === 'TEXTAREA'
          ? window.HTMLTextAreaElement.prototype
          : window.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
        setter.call(element, arguments[1]);
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
        return element.value;
      `,
      args: [{ [ELEMENT_KEY]: elementId }, value],
    },
  );
  if (applied !== value) {
    throw new Error(`Unable to set input value; browser reported ${applied}`);
  }
}

async function selectOptionByValue(optionValue, label) {
  const applied = await webdriver(
    "POST",
    `/session/${sessionId}/execute/sync`,
    {
      script: `
        const selects = [...document.querySelectorAll('select')];
        const target = selects.find((el) => [...el.options].some((option) => option.value === arguments[0]));
        if (!target) return null;
        target.value = arguments[0];
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
        return target.value;
      `,
      args: [optionValue],
    },
  );
  if (applied !== optionValue) {
    throw new Error(`Unable to select ${label} option ${optionValue}; browser reported ${applied}`);
  }
}

async function waitForSelected(xpath, desired, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await isSelected(xpath);
    if (last === desired) return;
    await delay(200);
  }
  throw new Error(`Element ${xpath} selection never became ${desired}; last=${last}`);
}

async function selectPrimaryRating(value) {
  const selectId = await findByXpath(
    `//label[contains(normalize-space(.), 'Rating for ${PRIMARY_CONDITION}')]/following-sibling::select`,
  );
  const selectedValue = await webdriver(
    "POST",
    `/session/${sessionId}/execute/sync`,
    {
      script: `
        const select = arguments[0];
        select.value = arguments[1];
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
        return select.value;
      `,
      args: [{ [ELEMENT_KEY]: selectId }, value],
    },
  );
  if (selectedValue !== value) {
    throw new Error(`Unable to select rating ${value}; browser reported ${selectedValue}`);
  }
}

async function runJourney() {
  checkpoint("open home");
  await webdriver("POST", `/session/${sessionId}/url`, { url: APP_BASE_URL });
  await clickXpath("//a[contains(normalize-space(.), 'Proceed to Wizard Step 1')]");
  await waitForPath("/secondary");
  checkpoint("reached secondary landing");

  await clickXpath("//a[@href='/secondary/diagnosed']");
  await waitForPath("/secondary/diagnosed");
  checkpoint("reached diagnosed conditions");

  await setSelected(
    `//label[contains(normalize-space(.), '${PRIMARY_CONDITION}')]//input[@type='checkbox']`,
    true,
  );
  for (const conditionName of DIAGNOSED_SECONDARY_IDS) {
    await setSelected(
      `//label[contains(normalize-space(.), '${conditionName}')]//input[@type='checkbox']`,
      true,
    );
  }
  checkpoint("selected diagnosed fixture conditions");
  await clickXpath("//button[contains(normalize-space(.), 'Continue to Step 2')]");
  await waitForPath("/secondary/service-connected");
  checkpoint("reached service-connected status");

  await setSelected(
    `//fieldset[.//legend[contains(normalize-space(.), '${PRIMARY_CONDITION}')]]//input[@value='yes']`,
    true,
  );
  for (const conditionName of DIAGNOSED_SECONDARY_IDS) {
    await setSelected(
      `//fieldset[.//legend[contains(normalize-space(.), '${conditionName}')]]//input[@value='no']`,
      true,
    );
  }
  checkpoint("set service-connected fixture status");
  await clickXpath("//button[contains(normalize-space(.), 'Continue to Step 3')]");
  await waitForPath("/secondary/ratings");
  checkpoint("reached ratings");

  await selectPrimaryRating("70");
  await clickXpath("//button[contains(normalize-space(.), 'Continue to Step 4')]");
  await waitForPath("/secondary/upload");
  checkpoint("reached document choice");

  // Step 4 aid: the guided VA.gov medical-records download walkthrough. The
  // card must render above the local evidence analyzer with all 14 steps, its
  // eight VA.gov deep links, and a working tab-scoped progress store.
  // Dev-server compile of the upload route can lag on cold start; the pathway
  // mapper waits below use the same allowance.
  await waitForText("Need your full VA medical record? Guided VA.gov download", "VA.gov walkthrough card", 30_000);
  await waitForText("of 14 steps marked complete", "walkthrough progress counter");
  const walkthroughText = await bodyText();
  if (!walkthroughText.includes("Sign-in happens on VA.gov — not here.")) {
    throw new Error("VA.gov walkthrough is missing the sign-in boundary callout.");
  }
  if (!walkthroughText.includes("ID.me — email address")) {
    throw new Error("VA.gov walkthrough is missing the ID.me email step.");
  }
  if (!walkthroughText.includes("authenticator app")) {
    throw new Error("VA.gov walkthrough is missing the alternate-MFA note.");
  }
  const walkthroughLinkCount = await webdriver("POST", `/session/${sessionId}/execute/sync`, {
    script: `return [...document.querySelectorAll('a[target="_blank"][rel="noreferrer"]')].filter((a) => a.href.startsWith('https://www.va.gov')).length;`,
    args: [],
  });
  if (typeof walkthroughLinkCount !== "number" || walkthroughLinkCount < 8) {
    throw new Error(`VA.gov walkthrough rendered ${walkthroughLinkCount} VA.gov deep links; expected at least 8.`);
  }
  // The write happens inside the hydrated onChange handler; retry the
  // (idempotent) click until sessionStorage proves the handler ran.
  let walkthroughStored = null;
  const walkthroughDeadline = Date.now() + 30_000;
  while (Date.now() < walkthroughDeadline) {
    await setSelected(VA_GOV_WALKTHROUGH_FIRST_CHECKBOX_XPATH, true);
    await delay(500);
    const candidate = await readSessionStorage(VA_GOV_WALKTHROUGH_STORAGE_KEY);
    if (typeof candidate === "string" && candidate.includes("sign-in-start")) {
      walkthroughStored = candidate;
      break;
    }
  }
  if (!walkthroughStored) {
    throw new Error(`VA.gov walkthrough progress never reached sessionStorage; last=${walkthroughStored}`);
  }
  checkpoint("VA.gov walkthrough rendered above the analyzer; step 1 progress persisted in its tab-scoped store");

  // Step 4: paste a realistic clinician note and analyze it browser-locally so
  // Step 6 has real excerpts for the pathway mapper to project.
  await selectOptionByValue("physician", "credential");
  await setInputValue(
    "//textarea[contains(@placeholder, 'Paste text exactly as it appears')]",
    EVIDENCE_NOTE_TEXT,
  );
  await clickXpath("//button[contains(normalize-space(.), 'Analyze pasted text locally')]");
  await waitForText("nexus-relevant", "browser-local pasted-text analysis");
  checkpoint("analyzed pasted clinician note locally");

  await setSelected("//input[@name='documentsShared' and @value='no']", true);
  // Idea #6 fixture: select one controlled symptom (sleep-apnea entry) so the
  // vetted provider-discussion prompts render on Steps 5/6.
  const symptomCheckbox = "//input[@name='symptomIds' and @value='daytime-sleepiness-snoring']";
  await setSelected(symptomCheckbox, true);
  await waitForSelected(symptomCheckbox, true);
  await clickXpath("//button[contains(normalize-space(.), 'Review Possible Connections')]");
  await waitForPath("/secondary/suggestions");
  checkpoint("reached diagnosis-centered connection review");

  const text = await bodyText();
  const expected = [
    "Review Your Non-Service-Connected Diagnoses",
    "Possible Connections to Review",
    "Diagnosed, not service connected",
    "Already service connected",
    PRIMARY_CONDITION,
    ...DIAGNOSED_SECONDARY_IDS,
  ];
  for (const phrase of expected) {
    if (!text.includes(phrase)) {
      throw new Error(`Connection review page is missing expected browser-visible text: ${phrase}`);
    }
  }
  if (text.includes("Published Secondary Pathways")) {
    throw new Error("Connection review regressed to service-connected-primary suggestion grouping.");
  }
  // Idea #4 evidence-strength signal: both fixture pathways (PTSD → Sleep Apnea,
  // PTSD → Erectile Dysfunction) are authored NOT_ESTABLISHED, so the header
  // badge label and the per-primary literature sentence are deterministic.
  if (!text.includes("Not established")) {
    throw new Error("Connection review is missing the consensus strength badge for the NOT_ESTABLISHED fixture pathways.");
  }
  if (!text.includes("is not established as causal")) {
    throw new Error("Connection review is missing the condition-specific consensus literature sentence.");
  }

  for (const phrase of ["Population-level medical evidence:", "Treatment-specific research", "Unapproved supplementary research leads:", "PMID 34257051", "Individual nexus: Not established."]) {
    if (!text.includes(phrase)) {
      throw new Error(`Connection review is missing the distinct population-evidence and individual-nexus display: ${phrase}`);
    }
  }

  checkpoint("verify Prepare Evidence pathway checklist on Step 5");
  if (!text.includes("Prepare Evidence — Pathway-Specific Record Checklist")) {
    throw new Error("Step 5 is missing the Prepare Evidence pathway-specific record checklist.");
  }
  // The storage write happens inside the hydrated onChange handler. A click
  // that lands before React hydrates does not persist anything, so retry the
  // (idempotent) click until sessionStorage proves the handler ran.
  let storedSelections = null;
  const storageDeadline = Date.now() + 30_000;
  while (Date.now() < storageDeadline) {
    await setSelected(PATHWAY_CHECKBOX_XPATH, true);
    await delay(500);
    const candidate = await readSessionStorage(PATHWAY_CHECKLIST_STORAGE_KEY);
    if (typeof candidate === "string" && candidate.includes("sleep-apnea:ptsd:")) {
      storedSelections = candidate;
      break;
    }
  }
  if (!storedSelections) {
    throw new Error(`Pathway checklist storage never recorded the fixture pathway selection; last=${storedSelections}`);
  }

  checkpoint("verify pathway checklist selection survives a page reload");
  const suggestionsUrl = await webdriver("GET", `/session/${sessionId}/url`);
  // Step 5 server-renders the full aid stack (preflight + recommend + research
  // aids + locator); give the reload navigation a longer command timeout than
  // the 15s default so a cold render cannot flake the journey.
  await webdriver("POST", `/session/${sessionId}/url`, { url: suggestionsUrl }, 60_000);
  await waitForPath("/secondary/suggestions");
  await waitForSelected(PATHWAY_CHECKBOX_XPATH, true);

  checkpoint("verify Find Help accredited-representative locator on Step 5");
  // Audit A01: the lookup is a Server Action that returns the directory view as
  // state, so the results appear in place. The URL and the history entry count
  // are captured BEFORE the search so the assertions prove the URL did not
  // change at all — not merely that it lacks `zip=`. A redirect carrying
  // `radiusMiles=`/`type=` instead would satisfy a substring check while
  // reintroducing exactly the exposure this finding closed.
  const locatorUrlBefore = await webdriver("GET", `/session/${sessionId}/url`);
  const locatorHistoryBefore = await readHistoryLength();
  await setInputValue("//input[@name='zip']", LOCATOR_ZIP);
  await clickXpath("//button[contains(normalize-space(.), 'Search directory')]");
  const locatorText = await waitForLocatorResults("Step 5");
  const locatorUrl = await webdriver("GET", `/session/${sessionId}/url`);
  await assertLocatorUrlUnchanged(locatorUrlBefore, locatorUrl, "Step 5");
  const locatorHistoryAfter = await readHistoryLength();
  if (locatorHistoryAfter !== locatorHistoryBefore) {
    throw new Error(
      `Locator search on Step 5 added a browser history entry (${locatorHistoryBefore} → ${locatorHistoryAfter}); the lookup must not navigate.`,
    );
  }
  if (!locatorUrl.includes("/secondary/suggestions")) {
    throw new Error(`Locator search navigated away from Step 5: ${locatorUrl}`);
  }
  if (!locatorText.includes("Find an accredited representative near you")) {
    throw new Error("Locator card is missing its heading after the directory search.");
  }
  if (!locatorText.includes("Accredited representatives may help prepare and submit a claim at no upfront cost")) {
    throw new Error("Locator is missing the 38 U.S.C. § 5904 fee note.");
  }
  if (!locatorText.includes("va.gov/ogc/apps/accreditation")) {
    throw new Error("Locator is missing the OGC directory reference (fallback guidance or notice).");
  }
  checkpoint("locator search returned results in place with the Step 5 URL byte-identical and no history entry; fee note + provenance + OGC guidance rendered");

  // Idea #6 compliant surface: the fixture selects the sleep-apnea symptom at
  // Step 4, so the vetted provider-discussion prompt must render on Step 5.
  // Poll on the symptom label (the panel heading is CSS-uppercased, and
  // WebDriver innerText returns transformed text).
  await waitForText("Loud snoring or daytime sleepiness", "Step 5 symptom discussion panel");
  const symptomText = await bodyText();
  if (!symptomText.includes("sleep-disordered breathing")) {
    throw new Error("Symptom discussion panel is missing the vetted provider-discussion prompt.");
  }
  checkpoint("symptom discussion prompts rendered on Step 5 from the Step 4 selection");

  checkpoint("verify pathway checklist selection follows Steps 5 → 6 alongside pathway evidence mapping");
  await clickXpath("//a[contains(normalize-space(.), 'Review Evidence for These Connections')]");
  await waitForPath("/secondary/evidence");

  // Both fixture paths are association/scope-limited at runtime. A real local
  // quote must still appear, but must not be escalated to individual nexus
  // support. Assert each pathway's own article so another row cannot satisfy it.
  await waitForText("Pathway Evidence Mapping", "pathway mapper section");
  for (const target of DIAGNOSED_SECONDARY_IDS) {
    const label = `Pathway: ${PRIMARY_CONDITION} → ${target}`;
    await waitForText(label, "mapped research pathway");
    const xpath = `//article[.//h4[normalize-space(.)='${label}']]`;
    const deadline = Date.now() + 20_000;
    let rowText = "";
    while (Date.now() < deadline) {
      const row = await findByXpath(xpath);
      rowText = await webdriver("GET", `/session/${sessionId}/element/${row}/text`);
      if (rowText.includes("Related causal language only")) break;
      await delay(300);
    }
    if (!rowText.includes("Related causal language only") ||
        !rowText.includes("Association only — no nexus claim asserted") ||
        rowText.includes("Theory-matched nexus excerpts found") ||
        !rowText.includes("erectile dysfunction aggravated by service-connected PTSD")) {
      throw new Error(`Restricted research pathway did not retain related evidence without a theory-match: ${label}
${rowText}`);
    }
  }
  const step6Text = await bodyText();
  if (!step6Text.includes("worsened beyond what would be expected")) {
    throw new Error("Pathway mapper is missing the stored excerpt quote.");
  }
  if (!step6Text.includes("Research cues, not determinations")) {
    throw new Error("Pathway mapper is missing the research-cue boundary copy.");
  }
  if (!step6Text.includes("Download mapping + consultation summary")) {
    throw new Error("Pathway mapper is missing the combined export button.");
  }
  if (!step6Text.includes("Download consultation summary")) {
    throw new Error("Standalone consultation summary is missing from the mapper card.");
  }
  if (!step6Text.includes("Prepare Evidence — Pathway-Specific Record Checklist")) {
    throw new Error("Step 6 is missing the Prepare Evidence pathway-specific record checklist.");
  }
  if (!/symptoms to discuss with a provider/i.test(step6Text)) {
    throw new Error("Step 6 is missing the symptom discussion panel (prompts follow 5 → 6).");
  }
  await waitForSelected(PATHWAY_CHECKBOX_XPATH, true);
  checkpoint("both restricted research pathways retained related clinician language without theory-match; checklist followed 5 → 6");

  // Audit A01, second hosting surface: the same locator renders on Step 6
  // (`/secondary/evidence`), and the no-URL guarantee has to hold there too.
  // This page's URL already carries `?regSnapshot=…`, so the equality assertion
  // additionally proves the search leaves an existing query string untouched
  // rather than rebuilding it from the lookup.
  checkpoint("verify the locator on Step 6 keeps the lookup out of the URL too");
  const step6LocatorUrlBefore = await webdriver("GET", `/session/${sessionId}/url`);
  await setInputValue("//input[@name='zip']", LOCATOR_ZIP);
  await clickXpath("//button[contains(normalize-space(.), 'Search directory')]");
  const step6LocatorText = await waitForLocatorResults("Step 6");
  const step6LocatorUrl = await webdriver("GET", `/session/${sessionId}/url`);
  await assertLocatorUrlUnchanged(step6LocatorUrlBefore, step6LocatorUrl, "Step 6");
  if (!step6LocatorText.includes("Find an accredited representative near you")) {
    throw new Error("Locator card is missing its heading on Step 6 after the directory search.");
  }
  checkpoint("Step 6 locator returned results in place with the existing query string untouched");

  checkpoint("verify the Clear checkmarks control resets the pathway checklist store");
  await clickXpath("//button[contains(normalize-space(.), 'Clear checkmarks')]");
  const clearDeadline = Date.now() + 10_000;
  let clearedByButton = null;
  while (Date.now() < clearDeadline) {
    clearedByButton = await readSessionStorage(PATHWAY_CHECKLIST_STORAGE_KEY);
    if (clearedByButton === null) break;
    await delay(200);
  }
  if (clearedByButton !== null) {
    throw new Error(`Clear checkmarks did not remove the pathway checklist store: ${clearedByButton}`);
  }
  await waitForSelected(PATHWAY_CHECKBOX_XPATH, false);

  checkpoint("re-check a pathway record so completion clearing has state to purge");
  let restocked = false;
  const restockDeadline = Date.now() + 30_000;
  while (Date.now() < restockDeadline) {
    await setSelected(PATHWAY_CHECKBOX_XPATH, true);
    await delay(500);
    const candidate = await readSessionStorage(PATHWAY_CHECKLIST_STORAGE_KEY);
    if (typeof candidate === "string" && candidate.includes("sleep-apnea:ptsd:")) {
      restocked = true;
      break;
    }
  }
  if (!restocked) {
    throw new Error("Pathway checklist selection could not be restored after Clear checkmarks.");
  }

  checkpoint("verify Start a new review clears the pathway checklist and VA.gov walkthrough stores");
  await clickXpath("//button[contains(normalize-space(.), 'Start a new review')]");
  await waitForPath("/secondary/diagnosed");
  const clearedValue = await readSessionStorage(PATHWAY_CHECKLIST_STORAGE_KEY);
  if (clearedValue !== null) {
    throw new Error(`Pathway checklist selections survived Start a new review: ${clearedValue}`);
  }
  const clearedWalkthroughValue = await readSessionStorage(VA_GOV_WALKTHROUGH_STORAGE_KEY);
  if (clearedWalkthroughValue !== null) {
    throw new Error(`VA.gov walkthrough progress survived Start a new review: ${clearedWalkthroughValue}`);
  }

  console.log("Real-browser E2E passed: home → diagnosed → service-connected → ratings → documents (with VA.gov walkthrough aid) → diagnosis-centered connections → pathway checklist persistence → evidence review with pathway evidence mapping → completion clearing.");
}

async function cleanup() {
  if (sessionId) {
    try {
      await webdriver("DELETE", `/session/${sessionId}`);
    } catch {
      // Best-effort browser cleanup only.
    }
  }
  for (const child of children.reverse()) {
    await terminateProcessTree(child);
  }
  await delay(250);
}

async function main() {
  const nextExecutable = path.join(process.cwd(), "node_modules", ".bin", "next");
  const nextServer = logProcess(
    "next",
    spawn(nextExecutable, ["dev", "-H", "127.0.0.1", "-p", String(APP_PORT)], {
      env: {
        ...process.env,
        WORKFLOW_SESSION_SECRET,
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: ["ignore", "pipe", "pipe"],
      detached: USE_PROCESS_GROUPS,
    }),
  );

  const chromeDriver = logProcess(
    "chromedriver",
    spawn(resolveChromeDriver(), [`--port=${DRIVER_PORT}`], {
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
      detached: USE_PROCESS_GROUPS,
    }),
  );

  if (!nextServer.pid || !chromeDriver.pid) {
    throw new Error("Unable to start the Next.js server or ChromeDriver.");
  }

  await Promise.all([
    waitForHttp(APP_BASE_URL, "Next.js E2E server"),
    waitForHttp(`${DRIVER_BASE_URL}/status`, "ChromeDriver"),
  ]);

  const session = await createWebDriverSession();
  sessionId = session.sessionId;
  if (!sessionId) throw new Error("ChromeDriver did not return a WebDriver session id.");

  await runJourney();
}

try {
  await main();
} finally {
  await cleanup();
}
