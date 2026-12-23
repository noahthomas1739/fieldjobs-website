// ==========================================
// FIELD JOBS - LEAD GENERATOR
// Uses Claude + Multiple Email Finding Services
// Run: node scripts/lead-generator.js
// ==========================================

const dns = require('dns').promises;
const config = require('./config');
const {
  PROVIDERS,
  ProviderError,
  getProviderStatuses,
  providerLimit,
  scoreEmail,
  getBaseDomain,
  sleep,
} = require('./email-finders');
const { createClient } = require('@supabase/supabase-js');
const Anthropic = require('@anthropic-ai/sdk');

// Initialize clients
const supabase = createClient(config.supabase.url, config.supabase.serviceKey);
const anthropic = new Anthropic({ apiKey: config.claude.apiKey });

async function createRunLog() {
  const { data, error } = await supabase
    .from('automation_runs')
    .insert({
      script_name: 'lead-generator',
      status: 'running',
      started_at: new Date().toISOString(),
    })
    .select('id')
    .single();

  if (error) {
    console.warn('⚠️ Failed to create automation run log:', error.message);
    return null;
  }

  return data?.id || null;
}

async function completeRunLog(runId, status, payload = {}) {
  if (!runId) return;

  const { error } = await supabase
    .from('automation_runs')
    .update({
      status,
      completed_at: new Date().toISOString(),
      results: payload.results || null,
      error_message: payload.error_message || null,
    })
    .eq('id', runId);

  if (error) {
    console.warn('⚠️ Failed to update automation run log:', error.message);
  }
}

// ==========================================
// EMAIL FINDING SERVICES (FREE TIERS)
// Total: ~100 verified emails/month for FREE
// ==========================================

// ==========================================
// WEBSITE SCRAPING (FREE — NO QUOTA)
// ==========================================

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

/**
 * Scrape company website for publicly listed contact emails.
 * Free, unlimited — tries common contact/about/team paths.
 * Falls back gracefully on any fetch error.
 */
async function scrapeEmailFromWebsite(companyDomain) {
  const baseDomain = getBaseDomain(companyDomain);
  const baseUrl = `https://${companyDomain}`;

  const paths = [
    '',           // homepage — often has email in footer
    '/contact',
    '/contact-us',
    '/about',
    '/about-us',
    '/team',
    '/our-team',
    '/leadership',
    '/company',
    '/careers',
    '/hiring',
  ];

  const candidates = new Map(); // email → score

  for (const path of paths) {
    try {
      const res = await fetch(`${baseUrl}${path}`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; business inquiry bot)' },
        signal: AbortSignal.timeout(7000),
        redirect: 'follow',
      });

      if (!res.ok) continue;

      let html = await res.text();
      // Decode JS unicode escapes (\u003E → >) and common HTML entities
      // so the email regex doesn't pick up artifact strings like "u003Euser@domain.com"
      html = html
        .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
        .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&amp;/gi, '&')
        .replace(/&#x3E;/gi, '>').replace(/&#60;/gi, '<').replace(/&#62;/gi, '>');
      const matches = html.match(EMAIL_REGEX) || [];

      for (const email of matches) {
        if (candidates.has(email)) continue;
        const [local, emailDomain] = email.toLowerCase().split('@');
        if (!emailDomain) continue;

        // Only keep emails that belong to this company's domain
        if (!emailDomain.endsWith(baseDomain)) continue;

        const score = scoreEmail(local);
        if (score < 0) continue; // skip no-reply etc.

        candidates.set(email, score);
      }

      // Stop early if we already have a high-quality email
      const best = [...candidates.values()].sort((a, b) => b - a)[0];
      if (best >= 10) break;

    } catch {
      // Timeout, DNS failure, SSL error — just move on to next path
    }
  }

  if (candidates.size === 0) return null;

  // Pick highest-scoring email
  const [bestEmail] = [...candidates.entries()].sort((a, b) => b[1] - a[1])[0];

  // Basic MX record check — confirms the domain can receive mail
  try {
    await dns.resolveMx(bestEmail.split('@')[1]);
  } catch {
    console.log(`    ⚠️ No MX records for ${bestEmail.split('@')[1]} — skipping`);
    return null;
  }

  const score = candidates.get(bestEmail);
  console.log(`    🌐 Scraped from website: ${bestEmail} (score ${score})`);

  return {
    email: bestEmail,
    name: '',
    title: null,
    source: 'website_scrape',
    // Treat hiring-pattern emails as verified; generic ones are "accept_all" quality
    verified: score >= 6,
    confidence: Math.min(score * 10, 90),
  };
}

/**
 * Per-run state for the provider fallback chain.
 *   usage    — credits spent this month per provider (seeded from email_service_usage)
 *   disabled — providers switched off for the rest of the run, with the reason
 *   live     — remaining credits reported by the provider's own account endpoint, when it has one
 */
let finderState = null;
let finderStatePromise = null;
let lastLookupAskedProvider = false;

function providerRemaining(provider) {
  const limit = providerLimit(provider);
  const localRemaining = limit - (finderState.usage[provider.name] || 0);
  const live = finderState.live[provider.name];
  return live === undefined || live === null ? localRemaining : Math.min(localRemaining, live);
}

async function prepareFinderChain({ force = false } = {}) {
  if (finderState && !force) return finderState;
  if (finderStatePromise && !force) return finderStatePromise;

  finderStatePromise = (async () => {
    const usage = await getServiceUsage();
    const statuses = await getProviderStatuses();
    const state = { usage, disabled: {}, live: {}, statuses };

    for (const provider of PROVIDERS) {
      const status = statuses[provider.name];
      if (!status.configured) continue;
      if (status.state === 'auth_failed') {
        state.disabled[provider.name] = `credentials rejected (${status.message})`;
      } else if (status.state === 'quota_exhausted') {
        state.disabled[provider.name] = 'free quota exhausted';
      } else if (status.remaining !== null && status.remaining !== undefined) {
        state.live[provider.name] = status.remaining;
      }
    }

    finderState = state;
    return state;
  })();

  try {
    return await finderStatePromise;
  } finally {
    finderStatePromise = null;
  }
}

function activeProviders() {
  return PROVIDERS.filter(
    (p) => p.isConfigured() && !finderState.disabled[p.name] && providerRemaining(p) > 0
  );
}

function recordProviderSpend(provider, credits) {
  if (!credits) return;
  finderState.usage[provider.name] = (finderState.usage[provider.name] || 0) + credits;
  if (typeof finderState.live[provider.name] === 'number') finderState.live[provider.name] -= credits;
  return logServiceUsage(provider.name, credits);
}

function summarizeProviders() {
  const summary = {};
  for (const provider of PROVIDERS) {
    const limit = providerLimit(provider);
    const used = finderState?.usage?.[provider.name] || 0;
    let state = 'ok';
    if (!provider.isConfigured()) state = 'not_configured';
    else if (finderState?.disabled?.[provider.name]) state = finderState.disabled[provider.name];
    else if (providerRemaining(provider) <= 0) state = 'quota_exhausted';
    summary[provider.name] = { state, used, limit };
  }
  return summary;
}

/**
 * Try all email finding methods in order:
 *   1. Website scraping (FREE, unlimited) — tries contact/about/team pages
 *   2. Apollo, Snov, Hunter — free-tier fallback chain, one credit pool each
 *
 * A provider is skipped once its free credits are used, or for the rest of the run
 * if its credentials are rejected or it reports a quota/rate limit.
 */
async function findVerifiedEmail(companyDomain, companyName) {
  console.log(`  🔍 Finding email for ${companyDomain}...`);
  lastLookupAskedProvider = false;

  const scraped = await scrapeEmailFromWebsite(companyDomain);
  if (scraped?.email && scraped.verified) {
    console.log(`    ✅ Found via website scrape: ${scraped.email}`);
    return scraped;
  }
  const scrapedFallback = scraped?.email ? scraped : null;

  await prepareFinderChain();
  const providers = activeProviders();

  if (providers.length === 0) {
    console.log(`    ⚠️ No finder provider available — ${describeChain()}`);
    if (scrapedFallback) {
      console.log(`    🌐 Using scraped fallback: ${scrapedFallback.email}`);
      scrapedFallback.verified = true;
      return scrapedFallback;
    }
    return null;
  }

  for (const provider of providers) {
    if (finderState.disabled[provider.name] || providerRemaining(provider) <= 0) continue;

    try {
      lastLookupAskedProvider = true;
      const { contact, credits } = await provider.find(companyDomain, companyName);
      await recordProviderSpend(provider, credits);

      if (contact?.email) {
        if (contact.verified) {
          console.log(`    ✅ Found verified via ${provider.name}: ${contact.email}`);
          return contact;
        }

        if (contact.confidence && contact.confidence > 80) {
          console.log(`    ✅ High-confidence (${contact.confidence}%) via ${provider.name}: ${contact.email}`);
          contact.verified = true;
          return contact;
        }

        if (provider.verify && providerRemaining(provider) > 0) {
          console.log(`    🔄 Verifying ${contact.email}...`);
          const verification = await provider.verify(contact.email);
          await recordProviderSpend(provider, verification?.credits || 0);

          if (verification?.verified) {
            console.log(`    ✅ Verified: ${contact.email}`);
            contact.verified = true;
            return contact;
          } else if (verification?.status === 'accept_all') {
            contact.verified = true;
            contact.note = 'accept_all';
            return contact;
          }
          console.log(`    ⚠️ Verification: ${verification?.status || 'unknown'}`);
        }
      }

      await sleep(1000);
    } catch (error) {
      if (error instanceof ProviderError && error.kind !== 'error') {
        finderState.disabled[provider.name] =
          error.kind === 'auth' ? `credentials rejected (${error.message})` : `quota or rate limit (${error.message})`;
        console.error(`    ⛔ ${provider.name} disabled for this run: ${error.message}`);
      } else {
        console.error(`    Error with ${provider.name}:`, error.message);
      }
    }
  }

  if (scrapedFallback) {
    console.log(`    🌐 Finder providers found nothing — using scraped fallback: ${scrapedFallback.email}`);
    scrapedFallback.verified = true;
    return scrapedFallback;
  }

  console.log(`    ❌ No email found via scraping or finder providers`);
  return null;
}

function describeChain() {
  return PROVIDERS.map((p) => {
    const sum = summarizeProviders()[p.name];
    return `${p.name} ${sum.state === 'ok' ? `${sum.used}/${sum.limit}` : sum.state}`;
  }).join(', ');
}

// ==========================================
// CLAUDE COMPANY RESEARCH
// ==========================================

/**
 * Use Claude to find relevant companies in an industry
 * Claude returns company info, we find real emails separately
 * @param {object} industry
 * @param {string[]} excludeDomains — domains already in leads (lowercase)
 */
async function findCompaniesWithClaude(industry, excludeDomains = []) {
  console.log(`\n🤖 Asking Claude for ${industry.name} companies...`);

  const excludeSample = excludeDomains.slice(0, 120);
  const excludeBlock =
    excludeSample.length > 0
      ? `\nDO NOT include any company whose domain appears in this list (we already have them):\n${excludeSample.join(', ')}\n`
      : '';

  const prompt = `You are a B2B researcher helping Field-Jobs find companies that hire traveling technical workers (welders, pipefitters, electricians, mechanics).

TASK: List 20 real companies in this industry that likely hire traveling/contract workers:
"${industry.name} - ${industry.keywords.join(', ')}"
${excludeBlock}
For each company, provide:
1. Company name (must be a REAL company)
2. Website domain (just the domain, e.g., "bechtel.com")
3. Location (headquarters city/state)
4. Why they're a good target (1 sentence)

FORMAT: Return as JSON array:
[
  {
    "company": "Bechtel Corporation",
    "domain": "bechtel.com",
    "location": "Reston, VA",
    "reason": "Major EPC contractor hiring traveling workers for large industrial projects"
  }
]

IMPORTANT: 
- Only include REAL companies you're confident exist
- Domain must be their actual website
- Focus on companies known to hire contract/traveling workers
- Include mix of large and mid-size companies

Return ONLY the JSON array.`;

  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }],
    });
    
    const content = response.content[0].text;
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    
    if (jsonMatch) {
      const companies = JSON.parse(jsonMatch[0]);
      console.log(`  Found ${companies.length} companies`);
      return companies;
    }
  } catch (error) {
    console.error('Claude error:', error.message);
  }
  
  return [];
}

// ==========================================
// DATABASE OPERATIONS
// ==========================================

async function getExistingLeads() {
  // Fetch both successful leads AND previously-tried domains in parallel
  const [leadsRes, triedRes] = await Promise.all([
    supabase.from('leads').select('company_domain'),
    supabase.from('tried_domains').select('domain'),
  ]);

  const domains = new Set();
  for (const row of leadsRes.data || []) domains.add(row.company_domain);
  for (const row of triedRes.data || [])  domains.add(row.domain);
  return domains;
}

async function saveTriedDomain(domain, reason = 'no_email_found') {
  await supabase
    .from('tried_domains')
    .upsert({ domain, reason }, { onConflict: 'domain', ignoreDuplicates: true });
}

async function saveLead(lead) {
  const { error } = await supabase
    .from('leads')
    .insert({
      company_name: lead.company,
      company_domain: lead.domain,
      contact_name: lead.contactName || null,
      contact_email: lead.email,
      contact_title: lead.title || null,
      location: lead.location,
      industry: lead.industry,
      email_source: lead.emailSource,
      email_verified: lead.verified || false,
      status: 'new',
      created_at: new Date().toISOString(),
    });
  
  if (error) {
    console.error('Error saving lead:', error.message);
    return false;
  }
  return true;
}

function monthStartIso() {
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  return startOfMonth.toISOString();
}

async function getServiceUsage() {
  const { data } = await supabase
    .from('email_service_usage')
    .select('service, count')
    .gte('month', monthStartIso());

  const usage = {};
  (data || []).forEach((row) => {
    usage[row.service] = (usage[row.service] || 0) + row.count;
  });

  return usage;
}

async function logServiceUsage(service, credits = 1) {
  const month = monthStartIso();

  const { data: existing } = await supabase
    .from('email_service_usage')
    .select('id, count')
    .eq('service', service)
    .eq('month', month)
    .maybeSingle();

  // email_service_usage.count is an integer column; a 0.5-credit Hunter verification rounds up so quota is never under-counted.
  const amount = Math.ceil(credits);

  if (existing) {
    await supabase
      .from('email_service_usage')
      .update({ count: existing.count + amount })
      .eq('id', existing.id);
  } else {
    await supabase.from('email_service_usage').insert({
      service,
      month,
      count: amount,
    });
  }
}

function validateEmailServices() {
  console.log('\n🔑 Env vars present:',
    [...PROVIDERS.flatMap((p) => p.envVars), 'CLAUDE_API_KEY']
      .map((name) => `${name}=${process.env[name] ? '✅' : '❌'}`)
      .join(' ')
  );

  console.log('\n📡 Email finder configuration:');
  console.log(`  Website scraping: ✅ always active (free, unlimited)`);

  const configured = {};
  let totalCapacity = 0;
  let totalLimit = 0;
  for (const provider of PROVIDERS) {
    const limit = providerLimit(provider);
    totalLimit += limit;
    configured[provider.name] = provider.isConfigured() && limit > 0;
    if (configured[provider.name]) totalCapacity += limit;
    console.log(
      `  ${provider.label.padEnd(7)} ${configured[provider.name] ? `✅ configured (${limit}/month)` : limit <= 0 ? `⏸️ off (monthly limit 0)` : `❌ MISSING — set ${provider.envVars.join(' + ')}`}`
    );
  }
  console.log(`  Free finder capacity: ${totalCapacity}/${totalLimit} lookups/month (scraping is on top of this)`);

  if (totalCapacity === 0) {
    throw new Error(
      `No email finder APIs configured. Set ${PROVIDERS.flatMap((p) => p.envVars).join(', ')}.`
    );
  }

  for (const provider of PROVIDERS) {
    if (!configured[provider.name] && providerLimit(provider) > 0) {
      console.warn(`⚠️  WARNING: ${provider.label} not configured — missing ${providerLimit(provider)} free lookups/month. Set ${provider.envVars.join(' + ')} in GitHub secrets.`);
    }
  }

  return { apolloOk: configured.apollo, snovOk: configured.snov, hunterOk: configured.hunter };
}

/**
 * Rotate industries weekly so each run focuses quota on fresh verticals.
 */
function getIndustriesForThisRun(allIndustries) {
  // Run 4 industries per execution — enough to use the larger Skrapp quota
  // while still rotating so every industry gets attention over time.
  const perRun = 4;
  if (allIndustries.length <= perRun) return allIndustries;

  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  const weekNum = Math.floor((now - start) / (7 * 24 * 60 * 60 * 1000));
  // Offset by day-of-week so Mon/Thu runs cover different industries
  const dayOffset = now.getDay() >= 4 ? Math.ceil(allIndustries.length / 2) : 0;
  const startIdx = ((weekNum * perRun) + dayOffset) % allIndustries.length;

  const selected = [];
  for (let i = 0; i < perRun; i++) {
    selected.push(allIndustries[(startIdx + i) % allIndustries.length]);
  }
  return selected;
}

// ==========================================
// MAIN EXECUTION
// ==========================================

async function runLeadGenerator() {
  const runId = await createRunLog();
  console.log('🚀 Starting Lead Generator...\n');
  console.log('='.repeat(50));

  try {
    validateEmailServices();

    // Get existing leads to avoid duplicates
    const existingDomains = await getExistingLeads();
    const excludeDomains = [...existingDomains];
    console.log(`📋 Existing leads: ${existingDomains.size}`);

    const industriesThisRun = getIndustriesForThisRun(config.industries);
    console.log(
      `\n📅 Industries this run (${industriesThisRun.length}/${config.industries.length}): ${industriesThisRun.map((i) => i.key).join(', ')}`
    );
    
    // Seed per-provider quota and live account status for the fallback chain
    await prepareFinderChain({ force: true });
    console.log('\n📊 Email finder status (this month):');
    for (const provider of PROVIDERS) {
      const status = finderState.statuses[provider.name];
      const used = finderState.usage[provider.name] || 0;
      const live = status.remaining !== undefined && status.remaining !== null ? `, provider reports ${status.remaining} left` : '';
      const note = finderState.disabled[provider.name] ? ` ⛔ ${finderState.disabled[provider.name]}` : '';
      console.log(`  ${provider.label.padEnd(7)} ${used}/${providerLimit(provider)} used locally${live}${note}`);
    }

    const totalRemaining = activeProviders().reduce((sum, p) => sum + Math.max(0, providerRemaining(p)), 0);
    console.log(`  Combined lookups remaining: ${totalRemaining}`);

    if (totalRemaining <= 0) {
      console.log('\n⚠️ No finder provider is usable (quota used or credentials rejected) — no new leads until it is fixed or resets.');
      const results = { saved: 0, skipped: 0, total_remaining: totalRemaining, providers: summarizeProviders() };
      await completeRunLog(runId, 'completed', { results });
      return results;
    }

    let totalSaved = 0;
    let totalSkipped = 0;
    
    // Process rotated industries (per-company finder re-checks Snov/Hunter quotas)
    for (const industry of industriesThisRun) {
      console.log('\n' + '='.repeat(50));
      console.log(`📂 Processing: ${industry.name}`);
      
      // Get companies from Claude (exclude known domains in prompt)
      const companies = await findCompaniesWithClaude(industry, excludeDomains);
      
      for (const company of companies) {
        // Skip if we already have this domain
        if (existingDomains.has(company.domain)) {
          console.log(`  ⏭️ Skipping ${company.domain} (already exists)`);
          totalSkipped++;
          continue;
        }
        
        // Find verified email
        const emailResult = await findVerifiedEmail(company.domain, company.company);
        
        if (emailResult?.email && emailResult.verified) {
          const saved = await saveLead({
            company: company.company,
            domain: company.domain,
            location: company.location,
            industry: industry.key,
            email: emailResult.email,
            contactName: emailResult.name,
            title: emailResult.title,
            emailSource: emailResult.source,
            verified: emailResult.verified,
          });
          
          if (saved) {
            totalSaved++;
            existingDomains.add(company.domain);
            console.log(`  💾 Saved lead: ${company.company}`);
          }
        } else if (!lastLookupAskedProvider) {
          console.log(`  ⏸️ ${company.domain} not marked as tried — no finder provider was available`);
        } else {
          // Mark domain as tried so we don't re-process it next run
          await saveTriedDomain(company.domain, 'no_email_found');
          existingDomains.add(company.domain);
          console.log(`  📝 Marked ${company.domain} as tried (no verified email found)`);
        }
        
        // Rate limiting
        await sleep(1000);
      }
    }
    
    console.log('\n' + '='.repeat(50));
    console.log('🏁 Lead Generator Complete!');
    console.log(`✅ New leads saved: ${totalSaved}`);
    console.log(`⏭️ Skipped (duplicates): ${totalSkipped}`);
    
    const results = { saved: totalSaved, skipped: totalSkipped, providers: summarizeProviders() };
    console.log(`📡 Providers: ${describeChain()}`);
    await completeRunLog(runId, 'completed', { results });
    return results;
  } catch (error) {
    await completeRunLog(runId, 'failed', { error_message: error.message });
    throw error;
  }
}

// Run if called directly
if (require.main === module) {
  runLeadGenerator()
    .then(() => process.exit(0))
    .catch(error => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

module.exports = {
  runLeadGenerator,
  findVerifiedEmail,
  getExistingLeads,
  saveTriedDomain,
  validateEmailServices,
};

