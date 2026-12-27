// ==========================================
// Lead-generator run policy
// Website scraping is free and unlimited. Paid Snov/Hunter remaining
// credits must not abort a run or fail the post-run yield check.
// ==========================================

function shouldAbortLeadRun(_paidRemaining) {
  return false;
}

function paidProvidersWarning(paidRemaining) {
  if (paidRemaining > 0) return null;
  return 'No paid finder provider is usable (quota used or credentials rejected) — continuing with website scraping only.';
}

const YIELD_ISSUE_PATTERNS = [
  /Last lead-generator run saved 0 leads/,
  /Last lead-generator run failed/,
  /No lead-generator runs found/,
];

function yieldCheckIssues(issues) {
  return (issues || []).filter((msg) => YIELD_ISSUE_PATTERNS.some((re) => re.test(msg)));
}

/**
 * `--check-last-run --strict` (Monday/Thursday after lead-generator) fails only
 * on yield. Provider 401/quota issues stay in the report but must not skip scraping
 * or mark a scrape-only successful run as a failed workflow.
 * `--weekly --strict` (Tuesday health) still fails on provider problems.
 */
function shouldFailStrict({ strict, checkLastRun, weekly, issues }) {
  if (!strict) return false;
  if (checkLastRun && !weekly) return yieldCheckIssues(issues).length > 0;
  return (issues || []).length > 0;
}

module.exports = {
  shouldAbortLeadRun,
  paidProvidersWarning,
  yieldCheckIssues,
  shouldFailStrict,
};
