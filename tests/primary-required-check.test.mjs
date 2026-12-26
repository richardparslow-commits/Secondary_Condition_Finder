import { test } from "node:test";
import assert from "node:assert/strict";
import { requiredPrimaryProvider } from "../scripts/ci/primary-required-check.mjs";

const check = (context, integration_id) => ({ context, integration_id });
const legacy = [check("verify", 15368), check("verify-doc-lint", 15368)];
const semaphore = check("ci/semaphoreci/pr: SCF primary verification", 4187);

test("accepts exactly the existing authenticated legacy configuration", () => {
  assert.equal(requiredPrimaryProvider(legacy), "GitHub Actions");
  assert.equal(requiredPrimaryProvider([legacy[0]]), null);
  assert.equal(requiredPrimaryProvider([legacy[0], check("verify-doc-lint", -1)]), null);
});
test("accepts the proposed authenticated aggregate and overlap configuration", () => {
  assert.equal(requiredPrimaryProvider([semaphore]), "Semaphore CI/CD");
  assert.equal(requiredPrimaryProvider([...legacy, semaphore]), "Semaphore CI/CD");
});
test("rejects missing, wrong-source and any-source contexts", () => {
  for (const input of [null, [], [check(semaphore.context, -1)], [check(semaphore.context, 15368)], [{context: semaphore.context}], [check("verify", 4187), legacy[1]]]) {
    assert.equal(requiredPrimaryProvider(input), null);
  }
});
