#!/usr/bin/env node
/**
 * Daily production smoke check for FieldJobs.
 *
 *   node scripts/site-smoke.js
 *
 * Exits 1 when the public site, job data, or TLS certificates fail.
 * No secrets required.
 */

const tls = require('tls');

const SITE = 'https://field-jobs.co';
const WWW = 'https://www.field-jobs.co';
const LEGACY = 'https://field-job.com';
const CERT_WARN_DAYS = 14;
const REQUEST_TIMEOUT_MS = 20000;

const failures = [];

function fail(message) {
  failures.push(message);
  console.error(`FAIL  ${message}`);
}

function pass(message) {
  console.log(`PASS  ${message}`);
}

async function fetchText(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      redirect: options.redirect || 'follow',
      signal: controller.signal,
      headers: { 'user-agent': 'fieldjobs-site-smoke' },
    });
    const text = await response.text();
    return { response, text };
  } finally {
    clearTimeout(timer);
  }
}

function snippet(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .slice(0, 180);
}

async function checkPage(path, expectedText) {
  const url = `${SITE}${path}`;
  try {
    const { response, text } = await fetchText(url);
    if (response.status !== 200) {
      fail(`${path} returned ${response.status}: ${snippet(text)}`);
      return;
    }
    if (expectedText && !text.includes(expectedText)) {
      fail(`${path} returned 200 but did not include "${expectedText}"`);
      return;
    }
    pass(`${path} returned 200`);
  } catch (error) {
    fail(`${path} request failed: ${error.message}`);
  }
}

async function checkHealth() {
  try {
    const { response, text } = await fetchText(`${SITE}/api/health`);
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      fail(`/api/health returned ${response.status} with non-JSON body: ${snippet(text)}`);
      return;
    }
    if (response.status !== 200 || body.status !== 'healthy') {
      fail(`/api/health returned ${response.status}: ${snippet(text)}`);
      return;
    }
    if (body.checks?.database?.status !== 'up') {
      fail(`/api/health database check is ${body.checks?.database?.status || 'missing'}`);
      return;
    }
    pass('/api/health is healthy and the database is up');
  } catch (error) {
    fail(`/api/health request failed: ${error.message}`);
  }
}

async function checkJobs() {
  try {
    const { response, text } = await fetchText(`${SITE}/api/jobs?limit=5`);
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      fail(`/api/jobs returned ${response.status} with non-JSON body: ${snippet(text)}`);
      return;
    }
    if (response.status !== 200 || body.success !== true || !Array.isArray(body.jobs)) {
      fail(`/api/jobs returned ${response.status}: ${snippet(text)}`);
      return;
    }
    if (body.jobs.length === 0) {
      fail('/api/jobs returned 200 with no job listings');
      return;
    }
    pass(`/api/jobs returned ${body.jobs.length} listings`);
  } catch (error) {
    fail(`/api/jobs request failed: ${error.message}`);
  }
}

function readCertificate(hostname) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      {
        host: hostname,
        port: 443,
        servername: hostname,
        timeout: REQUEST_TIMEOUT_MS,
      },
      () => {
        const cert = socket.getPeerCertificate();
        const authorized = socket.authorized;
        const authorizationError = socket.authorizationError;
        socket.end();
        resolve({ cert, authorized, authorizationError });
      }
    );
    socket.on('timeout', () => {
      socket.destroy();
      reject(new Error(`TLS timeout for ${hostname}`));
    });
    socket.on('error', (error) => reject(error));
  });
}

async function checkCertificate(hostname) {
  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const { cert, authorized, authorizationError } = await readCertificate(hostname);
      if (!authorized) {
        lastError = `${hostname} TLS certificate is not trusted: ${authorizationError || 'unauthorized'}`;
      } else {
        const expiresAt = new Date(cert.valid_to);
        if (Number.isNaN(expiresAt.getTime())) {
          fail(`${hostname} TLS certificate has an unreadable expiry`);
          return;
        }
        const daysLeft = (expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
        if (daysLeft < 0) {
          lastError = `${hostname} TLS certificate expired on ${cert.valid_to}`;
        } else if (daysLeft < CERT_WARN_DAYS) {
          fail(`${hostname} TLS certificate expires in ${Math.floor(daysLeft)} days (${cert.valid_to})`);
          return;
        } else {
          pass(`${hostname} TLS certificate is valid until ${cert.valid_to}`);
          return;
        }
      }
    } catch (error) {
      lastError = `${hostname} TLS check failed: ${error.message}`;
    }
    if (attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  fail(lastError);
}

async function checkRedirect(fromUrl, expectedPrefix) {
  try {
    const { response } = await fetchText(fromUrl, { redirect: 'manual' });
    const location = response.headers.get('location') || '';
    if (![301, 302, 307, 308].includes(response.status)) {
      fail(`${fromUrl} returned ${response.status} instead of a redirect`);
      return;
    }
    if (!location.startsWith(expectedPrefix)) {
      fail(`${fromUrl} redirected to ${location || '(missing location)'}, expected ${expectedPrefix}`);
      return;
    }
    pass(`${fromUrl} redirects to ${location}`);
  } catch (error) {
    fail(`${fromUrl} redirect check failed: ${error.message}`);
  }
}

async function main() {
  console.log(`FieldJobs site smoke check against ${SITE}`);
  console.log(`Started ${new Date().toISOString()}`);

  await checkPage('/', 'FieldJobs');
  await checkPage('/employers', 'Choose Your Plan');
  await checkPage('/auth/signup', null);
  await checkPage('/auth/login', null);
  await checkPage('/contact', null);
  await checkHealth();
  await checkJobs();
  await checkCertificate('field-jobs.co');
  await checkCertificate('www.field-jobs.co');
  await checkCertificate('field-job.com');
  await checkRedirect(`${WWW}/`, SITE);
  await checkRedirect(`${LEGACY}/`, SITE);

  if (failures.length > 0) {
    console.error(`\n${failures.length} check(s) failed`);
    process.exit(1);
  }

  console.log('\nAll site smoke checks passed');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
