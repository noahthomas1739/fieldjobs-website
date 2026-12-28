#!/usr/bin/env node
// Minimal Snov Actions-secret check: OAuth + get-balance.
// Prints HTTP status and credit balance only. Never prints tokens or secrets.
'use strict';

async function main() {
  const clientId = process.env.SNOV_CLIENT_ID || '';
  const clientSecret = process.env.SNOV_CLIENT_SECRET || '';
  console.log(`SNOV_CLIENT_ID present: ${clientId ? 'yes' : 'no'}`);
  console.log(`SNOV_CLIENT_SECRET present: ${clientSecret ? 'yes' : 'no'}`);
  if (!clientId || !clientSecret) {
    console.log('oauth_http: skipped (missing env)');
    process.exit(1);
  }

  const tokenResponse = await fetch('https://api.snov.io/v1/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
    }),
    signal: AbortSignal.timeout(20000),
  });
  const tokenData = await tokenResponse.json().catch(() => ({}));
  console.log(`oauth_http: ${tokenResponse.status}`);
  console.log(`has_access_token: ${Boolean(tokenData.access_token)}`);
  if (!tokenResponse.ok || !tokenData.access_token) {
    process.exit(1);
  }

  const balanceResponse = await fetch(
    `https://api.snov.io/v1/get-balance?access_token=${encodeURIComponent(tokenData.access_token)}`
  );
  const balanceData = await balanceResponse.json().catch(() => ({}));
  const balance = balanceData.data && balanceData.data.balance;
  console.log(`balance_http: ${balanceResponse.status}`);
  console.log(`credits: ${balance ?? 'n/a'}`);
  process.exit(tokenResponse.status === 200 && balanceResponse.ok ? 0 : 1);
}

main().catch((err) => {
  console.error('snov-auth-check error:', err.message);
  process.exit(1);
});
