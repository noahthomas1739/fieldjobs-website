const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  shouldAbortLeadRun,
  paidProvidersWarning,
  yieldCheckIssues,
  shouldFailStrict,
} = require('./lead-run-policy');

describe('lead run policy', () => {
  it('never aborts a run when paid finders have 0 remaining credits', () => {
    assert.equal(shouldAbortLeadRun(0), false);
    assert.equal(shouldAbortLeadRun(50), false);
  });

  it('warns when paid finders are down so scraping can still run', () => {
    assert.match(paidProvidersWarning(0), /website scraping only/);
    assert.equal(paidProvidersWarning(12), null);
  });

  it('treats last-run yield as the only strict failure after a scheduled lead-gen job', () => {
    const providerIssues = [
      'snov credentials rejected: snov token request failed (HTTP 401)',
      'hunter free credits exhausted at the provider',
      'No email finder provider is currently usable (all unconfigured, rejected, or out of credits)',
    ];
    assert.equal(
      shouldFailStrict({ strict: true, checkLastRun: true, weekly: false, issues: providerIssues }),
      false
    );
    assert.equal(
      shouldFailStrict({
        strict: true,
        checkLastRun: true,
        weekly: false,
        issues: [...providerIssues, 'Last lead-generator run saved 0 leads'],
      }),
      true
    );
    assert.deepEqual(yieldCheckIssues(providerIssues), []);
  });

  it('still fails the weekly health job when paid providers are down', () => {
    const issues = ['snov credentials rejected: snov token request failed (HTTP 401)'];
    assert.equal(
      shouldFailStrict({ strict: true, checkLastRun: false, weekly: true, issues }),
      true
    );
  });
});
