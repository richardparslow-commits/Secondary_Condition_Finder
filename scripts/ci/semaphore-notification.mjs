import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { requiredPrimaryProvider } from "./primary-required-check.mjs";

const CONTEXT = "ci/semaphoreci/pr: SCF primary verification";
const BOT_ID = 30660198;
const BOT = "semaphore-ci-cd[bot]";

// Status events are untrusted data; only the exact App's latest status for the
// current open same-repository PR head is eligible. Never run PR code here.
export function semaphoreNotification({ event, statuses, pulls, rulesByBase }) {
  if (event?.context !== CONTEXT || event?.sender?.id !== BOT_ID ||
      event?.sender?.login !== BOT || !["failure", "error"].includes(event?.state) ||
      !/^[0-9a-f]{40}$/.test(event?.sha ?? "")) return null;
  const latest = statuses.find((status) => status.context === CONTEXT);
  if (!latest || latest.id !== event.id || latest.state !== event.state ||
      latest.creator?.id !== BOT_ID || latest.creator?.login !== BOT) return null;
  let url;
  try { url = new URL(latest.target_url); } catch { return null; }
  if (url.origin !== "https://lifepolicypilot.semaphoreci.com" ||
      !/^\/workflows\/[0-9a-f-]+$/.test(url.pathname)) return null;
  const pr = pulls.find((pull) => pull.state === "open" &&
    pull.head?.sha === event.sha && pull.head?.repo?.id === event.repository?.id &&
    ["main", "research-dev"].includes(pull.base?.ref) &&
    requiredPrimaryProvider((rulesByBase[pull.base.ref] ?? [])
      .filter((rule) => rule?.type === "required_status_checks")
      .flatMap((rule) => rule?.parameters?.required_status_checks ?? [])) === "Semaphore CI/CD");
  if (!pr) return null;
  return {
    run: { conclusion: "failure", head_sha: event.sha, head_branch: pr.head.ref, html_url: url.href },
    jobs: { jobs: [{ name: "SCF primary verification", conclusion: "failure" }] },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [eventPath, statusesPath, pullsPath, mainRulesPath, devRulesPath] = process.argv.slice(2);
  const read = (path) => JSON.parse(readFileSync(path, "utf8"));
  const input = semaphoreNotification({
    event: read(eventPath), statuses: read(statusesPath).flat(), pulls: read(pullsPath).flat(),
    rulesByBase: { main: read(mainRulesPath), "research-dev": read(devRulesPath) },
  });
  if (input) {
    writeFileSync("run.json", JSON.stringify(input.run));
    writeFileSync("jobs.json", JSON.stringify(input.jobs));
  } else {
    console.log("Semaphore notice suppressed: not a current authenticated mandatory PR failure.");
  }
}
