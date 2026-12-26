// Only the observed GitHub Apps may satisfy the governance guard.
// This recognizes the two reviewed ruleset configurations during cutover/rollback;
// it never creates a GitHub status or changes the ruleset itself.
export function requiredPrimaryProvider(checks) {
  if (!Array.isArray(checks)) return null;
  const has = (context, integrationId) => checks.some(
    (check) => check?.context === context && check?.integration_id === integrationId,
  );
  if (has("ci/semaphoreci/pr: SCF primary verification", 4187)) return "Semaphore CI/CD";
  if (has("verify", 15368) && has("verify-doc-lint", 15368)) return "GitHub Actions";
  return null;
}
