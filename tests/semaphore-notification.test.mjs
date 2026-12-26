import { test } from "node:test";
import assert from "node:assert/strict";
import { semaphoreNotification } from "../scripts/ci/semaphore-notification.mjs";
const sha = "a".repeat(40);
const context = "ci/semaphoreci/pr: SCF primary verification";
const bot = { id: 30660198, login: "semaphore-ci-cd[bot]" };
const event = { sha, context, state: "failure", id: 123, sender: bot, repository: { id: 7 } };
const status = { context, id: 123, state: "failure", creator: bot, target_url: "https://lifepolicypilot.semaphoreci.com/workflows/abcdef" };
const pull = { state: "open", head: { sha, ref: "ci/synthetic", repo: { id: 7 } }, base: { ref: "main" } };
const rule = { type: "required_status_checks", parameters: { required_status_checks: [{ context, integration_id: 4187 }] } };
const fixture = { event, statuses: [status], pulls: [pull], rulesByBase: { main: [rule] } };
test("converts authenticated current failure to existing reporter inputs", () => {
  assert.deepEqual(semaphoreNotification(fixture), { run: { conclusion: "failure", head_sha: sha, head_branch: "ci/synthetic", html_url: status.target_url }, jobs: { jobs: [{ name: "SCF primary verification", conclusion: "failure" }] } });
});
test("ignores spoofed, non-failing, superseded, fork, closed, and not-yet-required statuses", () => {
  for (const change of [
    { event: { ...event, sender: { ...bot, id: 99 } } },
    { event: { ...event, state: "success" } },
    { statuses: [{ ...status, id: 124 }, status] },
    { statuses: [{ ...status, creator: { ...bot, id: 99 } }] },
    { statuses: [{ ...status, target_url: "https://example.org/workflows/abcdef" }] },
    { pulls: [{ ...pull, head: { ...pull.head, sha: "b".repeat(40) } }] },
    { pulls: [{ ...pull, state: "closed" }] },
    { pulls: [{ ...pull, head: { ...pull.head, repo: { id: 8 } } }] },
    { rulesByBase: { main: [] } },
  ]) assert.equal(semaphoreNotification({ ...fixture, ...change }), null);
});
