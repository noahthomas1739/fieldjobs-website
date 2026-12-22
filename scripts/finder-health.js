/**
 * Live checks for the email finders. These calls do not run a paid search.
 * Hunter: GET /v2/account (free; remaining quota)
 * Snov: OAuth token, then GET /v1/get-balance
 */

function hunterRemaining(data) {
  const requests = data && data.requests;
  if (!requests) return null;
  if (requests.credits && requests.credits.remaining != null) {
    return Number(requests.credits.remaining);
  }
  if (requests.searches && requests.searches.remaining != null) {
    return Number(requests.searches.remaining);
  }
  if (requests.searches && requests.searches.available != null && requests.searches.used != null) {
    return Number(requests.searches.available) - Number(requests.searches.used);
  }
  return null;
}

async function probeHunter(apiKey, fetchImpl = fetch) {
  if (!apiKey) return { service: 'hunter', ok: true, skipped: true };
  try {
    const response = await fetchImpl('https://api.hunter.io/v2/account', {
      headers: { 'X-API-KEY': apiKey },
    });
    if (response.status === 401 || response.status === 403) {
      return { service: 'hunter', ok: false, issue: `Hunter auth failed (HTTP ${response.status})` };
    }
    if (response.status === 429) {
      return { service: 'hunter', ok: false, issue: 'Hunter quota exhausted (HTTP 429)' };
    }
    if (!response.ok) {
      return { service: 'hunter', ok: false, issue: `Hunter account check failed (HTTP ${response.status})` };
    }
    const body = await response.json();
    const remaining = hunterRemaining(body.data || body);
    if (remaining == null) {
      return { service: 'hunter', ok: false, issue: 'Hunter account check did not return remaining quota' };
    }
    if (remaining < 1) {
      return { service: 'hunter', ok: false, issue: 'Hunter quota exhausted (0 searches remaining)' };
    }
    return { service: 'hunter', ok: true, remaining };
  } catch (error) {
    return { service: 'hunter', ok: false, issue: `Hunter health check error: ${error.message}` };
  }
}

async function probeSnov(clientId, clientSecret, fetchImpl = fetch) {
  if (!clientId || !clientSecret) return { service: 'snov', ok: true, skipped: true };
  try {
    const tokenResponse = await fetchImpl('https://api.snov.io/v1/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });
    const tokenData = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok || !tokenData.access_token) {
      return { service: 'snov', ok: false, issue: `Snov auth failed (HTTP ${tokenResponse.status})` };
    }
    const balanceResponse = await fetchImpl(
      `https://api.snov.io/v1/get-balance?access_token=${encodeURIComponent(tokenData.access_token)}`
    );
    const balanceData = await balanceResponse.json().catch(() => ({}));
    if (!balanceResponse.ok || balanceData.success === false) {
      return { service: 'snov', ok: false, issue: `Snov balance check failed (HTTP ${balanceResponse.status})` };
    }
    const balance = Number(balanceData.data && balanceData.data.balance);
    if (!Number.isFinite(balance)) {
      return { service: 'snov', ok: false, issue: 'Snov balance check did not return a credit balance' };
    }
    if (balance <= 0) {
      return { service: 'snov', ok: false, issue: 'Snov quota exhausted (0 credits remaining)' };
    }
    return { service: 'snov', ok: true, remaining: balance };
  } catch (error) {
    return { service: 'snov', ok: false, issue: `Snov health check error: ${error.message}` };
  }
}

async function probeFinders(config, fetchImpl = fetch) {
  const results = await Promise.all([
    probeHunter(config.emailServices.hunter && config.emailServices.hunter.apiKey, fetchImpl),
    probeSnov(
      config.emailServices.snov && config.emailServices.snov.clientId,
      config.emailServices.snov && config.emailServices.snov.clientSecret,
      fetchImpl
    ),
  ]);
  return {
    results,
    issues: results.filter((result) => !result.ok).map((result) => result.issue),
  };
}

module.exports = { hunterRemaining, probeHunter, probeSnov, probeFinders };
