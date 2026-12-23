// ==========================================
// FIELD JOBS - EMAIL FINDER PROVIDERS (FREE TIERS)
// Each provider looks up a contact for a company domain. The chain in
// lead-generator.js walks them in order, tracks free-credit usage per provider,
// and stops calling a provider once its quota or credentials fail.
// Provider keys stay in env vars (see config.js); nothing here logs a key.
// ==========================================

const dns = require('dns').promises;
const config = require('./config');

class ProviderError extends Error {
  /** @param {'auth'|'quota'|'rate'|'error'} kind */
  constructor(provider, kind, message) {
    super(message);
    this.provider = provider;
    this.kind = kind;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function statusToKind(status) {
  if (status === 401 || status === 403) return 'auth';
  if (status === 402 || status === 429) return 'quota';
  return 'error';
}

async function fetchJson(provider, url, options = {}) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000), ...options });
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    const detail =
      body?.errors?.[0]?.details ||
      body?.error_details?.message ||
      body?.error ||
      body?.message ||
      '';
    throw new ProviderError(
      provider,
      statusToKind(response.status),
      `${provider} HTTP ${response.status}${detail ? `: ${String(detail).slice(0, 160)}` : ''}`
    );
  }
  return body;
}

// ------------------------------------------
// Email scoring helpers (shared with website scraping)
// ------------------------------------------

const PREFERRED_DEPARTMENTS = ['hr', 'operations', 'management', 'executive'];
const SKIP_DEPARTMENTS = ['it', 'finance', 'legal', 'marketing', 'communication', 'design', 'education'];
const HIRING_PATTERNS = ['hr', 'recruit', 'hiring', 'talent', 'careers', 'people', 'workforce'];
const GENERIC_PATTERNS = ['info', 'contact', 'hello', 'office', 'admin', 'general', 'inquir'];
const SKIP_PATTERNS = ['noreply', 'no-reply', 'donotreply', 'bounce', 'unsubscribe', 'mailer', 'postmaster', 'abuse'];

function departmentRank(department) {
  const idx = PREFERRED_DEPARTMENTS.indexOf(department);
  return idx === -1 ? PREFERRED_DEPARTMENTS.length : idx;
}

function getBaseDomain(domain) {
  const cleaned = domain.replace(/^www\./, '').toLowerCase();
  const parts = cleaned.split('.');
  return parts.length > 2 ? parts.slice(-2).join('.') : cleaned;
}

function scoreEmail(localPart) {
  const local = localPart.toLowerCase();
  if (SKIP_PATTERNS.some((p) => local.includes(p))) return -1;
  if (HIRING_PATTERNS.some((p) => local.includes(p))) return 10;
  if (GENERIC_PATTERNS.every((p) => !local.includes(p))) return 6;
  return 2;
}

async function domainHasMx(domain) {
  try {
    const records = await dns.resolveMx(domain);
    return records.length > 0;
  } catch {
    return false;
  }
}

// Titles that can hire traveling crafts, best first.
const HIRING_TITLE_RANK = [
  /recruit|talent|staffing|hiring/i,
  /\bhr\b|human resources|people/i,
  /operations|project manager|site manager|general manager/i,
  /owner|president|ceo|coo|founder/i,
];

function titleRank(title) {
  if (!title) return HIRING_TITLE_RANK.length + 1;
  const idx = HIRING_TITLE_RANK.findIndex((re) => re.test(title));
  return idx === -1 ? HIRING_TITLE_RANK.length : idx;
}

// ------------------------------------------
// Apollo (paid keys only: the Free plan gets 403 API_INACCESSIBLE on both endpoints; off unless APOLLO_MONTHLY_LIMIT > 0)
// Docs: https://docs.apollo.io/reference/people-api-search
// People search costs 0 credits and returns no email. /people/match reveals it for 1 credit.
// The API key must allow mixed_people/api_search and people/match (or be a master key).
// ------------------------------------------

const APOLLO_BASE = 'https://api.apollo.io/api/v1';

function apolloHeaders() {
  return {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache',
    'x-api-key': config.emailServices.apollo.apiKey,
  };
}

const apollo = {
  name: 'apollo',
  label: 'Apollo',
  isConfigured: () => !!config.emailServices.apollo?.apiKey,
  envVars: ['APOLLO_API_KEY'],

  async checkAccount() {
    await fetchJson('apollo', `${APOLLO_BASE}/usage_stats/api_usage_stats`, {
      method: 'POST',
      headers: apolloHeaders(),
      body: '{}',
    });
    // Apollo does not expose a credit balance over the API; the local counter is the source of truth.
    return {};
  },

  async find(domain) {
    const params = new URLSearchParams();
    params.append('q_organization_domains_list[]', domain);
    params.set('per_page', '10');
    [
      'HR Manager', 'Human Resources', 'Recruiter', 'Talent Acquisition', 'Director of HR',
      'People Operations', 'Owner', 'President', 'COO', 'General Manager',
      'Operations Manager', 'Project Manager', 'Site Manager',
    ].forEach((t) => params.append('person_titles[]', t));

    const search = await fetchJson('apollo', `${APOLLO_BASE}/mixed_people/api_search?${params}`, {
      method: 'POST',
      headers: apolloHeaders(),
    });

    const candidates = (search?.people || [])
      .filter((p) => p.id && p.has_email !== false)
      .sort((a, b) => titleRank(a.title) - titleRank(b.title));
    const pick = candidates[0];
    if (!pick) return { contact: null, credits: 0 };

    const match = await fetchJson('apollo', `${APOLLO_BASE}/people/match`, {
      method: 'POST',
      headers: apolloHeaders(),
      body: JSON.stringify({ id: pick.id, domain }),
    });

    const person = match?.person;
    if (!person?.email || /not_unlocked|email_not_unlocked/i.test(person.email)) {
      return { contact: null, credits: 0 };
    }

    const verified = person.email_status === 'verified';
    return {
      credits: 1,
      contact: {
        email: person.email,
        name: person.name || `${person.first_name || ''} ${person.last_name || ''}`.trim(),
        title: person.title || pick.title || null,
        source: 'apollo',
        verified,
        confidence: verified ? 100 : 70,
      },
    };
  },
};

// ------------------------------------------
// Snov.io (free Trial plan: 50 credits/month; API availability on Trial is inconsistent in
// Snov's own docs, so an auth failure disables Snov for the run instead of failing the job)
// Docs: https://snov.io/api (v2 domain search is asynchronous: start, then poll)
// ------------------------------------------

const SNOV_BASE = 'https://api.snov.io';
let snovTokenCache = null;

async function snovToken() {
  const { clientId, clientSecret } = config.emailServices.snov;
  if (snovTokenCache && snovTokenCache.expiresAt > Date.now() + 60000) return snovTokenCache.token;

  const response = await fetch(`${SNOV_BASE}/v1/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    throw new ProviderError('snov', 'auth', `snov token request failed (HTTP ${response.status})`);
  }
  snovTokenCache = { token: data.access_token, expiresAt: Date.now() + (data.expires_in || 3600) * 1000 };
  return snovTokenCache.token;
}

async function snovRequest(path, options = {}) {
  const token = await snovToken();
  return fetchJson('snov', `${SNOV_BASE}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) },
  });
}

const snov = {
  name: 'snov',
  label: 'Snov',
  isConfigured: () => !!(config.emailServices.snov.clientId && config.emailServices.snov.clientSecret),
  envVars: ['SNOV_CLIENT_ID', 'SNOV_CLIENT_SECRET'],

  async checkAccount() {
    const data = await snovRequest('/v1/get-balance');
    const remaining = Number.parseFloat(data?.data?.balance);
    return Number.isFinite(remaining) ? { remaining } : {};
  },

  async find(domain) {
    const start = await snovRequest(`/v2/domain-search/domain-emails/start?domain=${encodeURIComponent(domain)}`, {
      method: 'POST',
    });
    const resultUrl = start?.links?.result;
    if (!resultUrl) return { contact: null, credits: 0 };

    let result = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      await sleep(1500);
      result = await snovRequest(resultUrl.replace(SNOV_BASE, ''));
      if (result?.status === 'completed') break;
    }
    if (result?.status !== 'completed') return { contact: null, credits: 0 };

    const baseDomain = getBaseDomain(domain);
    const scored = (result.data || [])
      .map((row) => row.email)
      .filter(Boolean)
      .map((email) => {
        const [local, emailDomain] = email.toLowerCase().split('@');
        return { email, emailDomain, score: emailDomain ? scoreEmail(local) : -1 };
      })
      .filter((e) => e.score >= 0 && e.emailDomain.endsWith(baseDomain))
      .sort((a, b) => b.score - a.score);

    const credits = (result.data || []).length > 0 ? 1 : 0;
    const best = scored[0];
    if (!best || !(await domainHasMx(best.emailDomain))) return { contact: null, credits };

    // Snov domain emails are unverified; only a hiring-style mailbox is trusted without a verifier call.
    return {
      credits,
      contact: {
        email: best.email,
        name: '',
        title: null,
        source: 'snov',
        verified: false,
        confidence: best.score * 10,
      },
    };
  },
};

// ------------------------------------------
// Hunter.io (free: 50 credits/month, 1 credit per domain search that returns emails)
// Docs: https://hunter.io/api-documentation/v2
// ------------------------------------------

const hunter = {
  name: 'hunter',
  label: 'Hunter',
  isConfigured: () => !!config.emailServices.hunter.apiKey,
  envVars: ['HUNTER_API_KEY'],

  async checkAccount() {
    const data = await fetchJson('hunter', 'https://api.hunter.io/v2/account', {
      headers: { 'X-API-KEY': config.emailServices.hunter.apiKey },
    });
    const credits = data?.data?.requests?.credits;
    if (credits && Number.isFinite(Number(credits.remaining))) {
      return {
        remaining: Number(credits.remaining),
        limit: Number(credits.available),
        used: Number(credits.used),
        resetDate: data.data.reset_date || null,
      };
    }
    return {};
  },

  async find(domain) {
    const url = `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(domain)}&type=personal&limit=10`;
    const data = await fetchJson('hunter', url, {
      headers: { 'X-API-KEY': config.emailServices.hunter.apiKey },
    });

    const emails = (data?.data?.emails || [])
      .filter((e) => !SKIP_DEPARTMENTS.includes(e.department))
      .sort((a, b) => departmentRank(a.department) - departmentRank(b.department));
    const credits = (data?.data?.emails || []).length > 0 ? 1 : 0;
    const best =
      emails.find((e) => e.verification?.status === 'valid') ||
      emails.find((e) => e.confidence > 80) ||
      emails[0];

    if (!best) return { contact: null, credits };

    return {
      credits,
      contact: {
        email: best.value,
        name: `${best.first_name || ''} ${best.last_name || ''}`.trim(),
        title: best.position,
        department: best.department,
        source: 'hunter',
        verified: best.verification?.status === 'valid',
        confidence: best.confidence,
      },
    };
  },

  /** Hunter verification costs 0.5 credit, so it only runs on unverified candidates. */
  async verify(email) {
    const data = await fetchJson(
      'hunter',
      `https://api.hunter.io/v2/email-verifier?email=${encodeURIComponent(email)}`,
      { headers: { 'X-API-KEY': config.emailServices.hunter.apiKey } }
    );
    if (!data?.data) return null;
    return { verified: data.data.status === 'valid', status: data.data.status, credits: 0.5 };
  },
};

// Chain order: biggest free allowance first, so the smallest budgets are last to be touched.
const PROVIDERS = [apollo, snov, hunter];

function providerLimit(provider) {
  return config.emailServices[provider.name]?.monthlyLimit ?? 0;
}

/**
 * Free, live account check for every configured provider. Never throws.
 * Returns per-provider { configured, state, remaining, limit, message }.
 *   state: 'ok' | 'auth_failed' | 'quota_exhausted' | 'not_configured' | 'disabled' | 'unreachable'
 */
async function getProviderStatuses() {
  const statuses = {};
  for (const provider of PROVIDERS) {
    const limit = providerLimit(provider);
    if (!provider.isConfigured()) {
      statuses[provider.name] = { configured: false, state: 'not_configured', limit, envVars: provider.envVars };
      continue;
    }
    if (limit <= 0) {
      statuses[provider.name] = { configured: true, state: 'disabled', limit };
      continue;
    }
    try {
      const account = await provider.checkAccount();
      const remaining = account.remaining ?? null;
      statuses[provider.name] = {
        configured: true,
        state: remaining !== null && remaining <= 0 ? 'quota_exhausted' : 'ok',
        remaining,
        limit: account.limit ?? limit,
        resetDate: account.resetDate || null,
      };
    } catch (error) {
      const kind = error instanceof ProviderError ? error.kind : 'error';
      statuses[provider.name] = {
        configured: true,
        state: kind === 'auth' ? 'auth_failed' : kind === 'quota' ? 'quota_exhausted' : 'unreachable',
        limit,
        message: error.message,
      };
    }
  }
  return statuses;
}

module.exports = {
  PROVIDERS,
  ProviderError,
  getProviderStatuses,
  providerLimit,
  scoreEmail,
  getBaseDomain,
  sleep,
};
