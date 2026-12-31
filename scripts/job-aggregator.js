// ==========================================
// FIELD JOBS - JOB AGGREGATOR
// Pulls jobs from free APIs and adds to platform
// Run: node scripts/job-aggregator.js
//      node scripts/job-aggregator.js --all   (every craft × Gulf/SE state)
// ==========================================

const config = require('./config');
const { createClient } = require('@supabase/supabase-js');
const { cleanJobDescriptionText } = require('../lib/sanitizeJobText');

let supabase;
function getSupabase() {
  if (!supabase) supabase = createClient(config.supabase.url, config.supabase.serviceKey);
  return supabase;
}

const GULF_SE_STATES = {
  texas: 'TX',
  louisiana: 'LA',
  mississippi: 'MS',
  alabama: 'AL',
  georgia: 'GA',
  florida: 'FL',
  'south carolina': 'SC',
  'north carolina': 'NC',
  tennessee: 'TN',
};
const GULF_SE_ABBR = new Set(Object.values(GULF_SE_STATES));

const CRAFT_RULES = [
  { key: 'millwright', re: /\bmillwrights?\b/i },
  { key: 'pipe', re: /\b(pipefitters?|pipe\s*fitters?|pipe\s*welders?|6\s*g|combo\s*welders?)\b/i },
  { key: 'boilermaker', re: /\bboilermakers?\b|\bboiler\s*makers?\b/i },
  { key: 'cwi', re: /\bcwi\b|certified welding inspector/i },
  { key: 'electrician', re: /\b((industrial|maintenance|plant|construction)\s+)?electricians?\b/i },
];

const NEGATIVE_ROLE_REGEX = /\b(sales|account\s+executive|inside\s+sales|business\s+development|marketing|customer\s+success|product\s+manager|scrum|proposal\s+writer|technical\s+writer|trader|recruiter|aircraft|airframe|aerospace|A&P)\b/i;
const ENGINEER_TITLE_REGEX = /\bengineers?\b/i;

function hasArg(flag) {
  return process.argv.includes(flag);
}

function optionValue(name, fallback = '') {
  const hit = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}

const KNOWN_SOURCES = ['adzuna', 'jsearch', 'usajobs', 'remoteok'];

function parseSources() {
  const raw = optionValue('sources');
  if (!raw) return new Set(KNOWN_SOURCES);
  const picked = raw.split(',').map((value) => value.trim().toLowerCase()).filter((value) => KNOWN_SOURCES.includes(value));
  return new Set(picked.length ? picked : KNOWN_SOURCES);
}

/** Unicode-safe clip so varchar(n) inserts cannot overflow. */
function clip(value, max) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  return [...text].slice(0, max).join('');
}

function normalizeEmploymentType(value) {
  const raw = Array.isArray(value) ? value.filter(Boolean).join('_') : value;
  const text = String(raw || 'full_time').toLowerCase().replace(/[\s-]+/g, '_');
  if (text === 'contractor') return 'contract';
  if (text === 'internship') return 'intern';
  if (text === 'fulltime') return 'full_time';
  if (text === 'parttime') return 'part_time';
  return clip(text, 100) || 'full_time';
}

function listingKey(title, company) {
  return `${String(title || '').toLowerCase().trim()}|${String(company || '').toLowerCase().trim()}`;
}

function isJSearchQuota(status, data) {
  if (status === 429 || status === 403) return true;
  const message = `${data?.message || ''} ${data?.error || ''}`;
  return /quota|exceeded|rate limit|too many requests/i.test(message);
}

function parseRemoteOKPayload(data) {
  if (!Array.isArray(data) || data.length < 2) return [];
  return data.slice(1).filter((job) => job && job.id && (job.position || job.title));
}

function classifyCraft(title, description = '') {
  const titleText = title || '';
  for (const { key, re } of CRAFT_RULES) {
    if (re.test(titleText)) return key;
  }
  const blob = `${titleText} ${description || ''}`;
  for (const { key, re } of CRAFT_RULES) {
    if (re.test(blob)) return key;
  }
  return null;
}

function isRelevantAggregatedJob(job) {
  const title = job.title || '';
  const description = job.description || '';
  if (NEGATIVE_ROLE_REGEX.test(`${title} ${description}`)) return false;
  const craft = classifyCraft(title, description);
  if (!craft) return false;
  if (ENGINEER_TITLE_REGEX.test(title) && !classifyCraft(title, '')) return false;
  if (craft === 'electrician' && /\belectrical\s+engineers?\b/i.test(title)) return false;
  return true;
}

function normalizeState(value) {
  const key = String(value || '').trim().toLowerCase();
  if (!key) return null;
  if (GULF_SE_ABBR.has(key.toUpperCase()) && key.length === 2) return key.toUpperCase();
  return GULF_SE_STATES[key] || null;
}

function isGulfSoutheastLocation(text, knownState) {
  if (normalizeState(knownState)) return true;
  const blob = ` ${String(text || '')} `;
  if (/\b(TX|LA|MS|AL|GA|FL|SC|NC|TN)\b/.test(blob)) return true;
  return Object.keys(GULF_SE_STATES).some((name) => new RegExp(`\\b${name}\\b`, 'i').test(blob));
}

function formatAdzunaLocation(job, fallbackState) {
  const area = job.location?.area || [];
  const state = area[1] || fallbackState || '';
  const city = area[3] || area[2] || '';
  if (city && state && !String(city).toLowerCase().includes(String(state).toLowerCase())) {
    return `${city}, ${state}`;
  }
  return job.location?.display_name || state || 'United States';
}

function getSearchPlan({ all = false, now = Date.now() } = {}) {
  const crafts = config.jobAggregator.crafts;
  const locations = config.jobAggregator.locations;
  if (all) {
    const pairs = [];
    for (const craft of crafts) {
      for (const location of locations) {
        for (const keyword of craft.keywords) {
          pairs.push({ craft, location, keyword });
        }
      }
    }
    return pairs;
  }

  // Daily: 2 crafts × 2 states, first keyword only (4 Adzuna calls).
  const dayIndex = Math.floor(now / 86400000);
  const craftStart = (dayIndex * 2) % crafts.length;
  const locStart = (dayIndex * 2) % locations.length;
  const selected = [];
  for (let c = 0; c < 2; c++) {
    const craft = crafts[(craftStart + c) % crafts.length];
    for (let l = 0; l < 2; l++) {
      selected.push({
        craft,
        location: locations[(locStart + l) % locations.length],
        keyword: craft.keywords[0],
      });
    }
  }
  return selected;
}

async function createRunLog() {
  const { data, error } = await getSupabase()
    .from('automation_runs')
    .insert({
      script_name: 'job-aggregator',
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

  const { error } = await getSupabase()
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

async function deactivateExpiredJobs() {
  const now = new Date().toISOString();
  const { data, error } = await getSupabase()
    .from('aggregated_jobs')
    .update({ is_active: false }, { count: 'exact' })
    .eq('is_active', true)
    .lt('expires_at', now)
    .select('id');

  if (error) {
    console.warn('⚠️ Failed to deactivate expired jobs:', error.message);
    return { expired: 0 };
  }

  const expired = data?.length || 0;
  console.log(`🧹 Deactivated ${expired} aggregated jobs past expires_at`);
  return { expired };
}

async function auditActiveAlignment(limit = 500) {
  const { data, error } = await getSupabase()
    .from('aggregated_jobs')
    .select('title, description')
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.warn('⚠️ Alignment audit failed:', error.message);
    return { checked: 0, negative_matches: 0, rate: 0 };
  }

  const checked = data?.length || 0;
  const negativeMatches = (data || []).filter((job) =>
    NEGATIVE_ROLE_REGEX.test(`${job.title || ''} ${job.description || ''}`)
  ).length;

  return {
    checked,
    negative_matches: negativeMatches,
    rate: checked ? Number((negativeMatches / checked).toFixed(4)) : 0,
  };
}

function adzunaSearchUrl({ keyword, location, titleOnly }) {
  const params = new URLSearchParams({
    app_id: config.jobApis.adzuna.appId,
    app_key: config.jobApis.adzuna.apiKey,
    what: keyword,
    where: location,
    results_per_page: '50',
    max_days_old: String(config.jobAggregator.maxDaysOld),
    sort_by: 'date',
    what_exclude: config.jobAggregator.whatExclude,
    'content-type': 'application/json',
  });
  if (titleOnly) params.set('title_only', keyword);
  return `https://api.adzuna.com/v1/api/jobs/us/search/1?${params}`;
}

/**
 * Fetch jobs from Adzuna API (Free: 250 calls/month)
 * https://developer.adzuna.com/
 */
async function fetchAdzunaJobs(plan) {
  if (!config.jobApis.adzuna.appId || !config.jobApis.adzuna.apiKey) {
    console.log('⚠️ Adzuna API not configured, skipping...');
    return [];
  }

  const jobs = [];
  for (const { craft, location, keyword } of plan) {
    try {
      const url = adzunaSearchUrl({
        keyword,
        location,
        titleOnly: craft.titleOnly,
      });
      const response = await fetch(url);
      const data = await response.json();

      if (data.exception) {
        console.error(`Adzuna error for ${keyword} / ${location}:`, data.exception, data.doc || data.display);
        continue;
      }

      if (data.results) {
        for (const job of data.results) {
          const place = formatAdzunaLocation(job, location);
          if (!isGulfSoutheastLocation(place, location)) continue;
          jobs.push({
            source: 'adzuna',
            external_id: `adzuna_${job.id}`,
            title: job.title,
            company: job.company?.display_name || 'Company',
            location: place,
            description: job.description,
            salary_min: job.salary_min,
            salary_max: job.salary_max,
            url: job.redirect_url,
            industry: craft.key,
            posted_date: job.created,
          });
        }
      }

      await sleep(500);
    } catch (error) {
      console.error(`Error fetching Adzuna jobs for ${keyword} in ${location}:`, error.message);
    }
  }

  return jobs;
}

/**
 * Fetch jobs from USAJOBS.gov official Search API.
 * ToS (developer.usajobs.gov/guides/terms-of-service): Public Data may be
 * republished; credit USAJOBS, link the official announcement, do not use
 * federal seals, do not pretend FieldJobs submitted the application.
 * Do not scrape usajobs.gov — circumventing API auth is forbidden.
 * Register at https://developer.usajobs.gov/APIRequest/
 */
async function fetchUSAJobsJobs(plan) {
  const apiKey = process.env.USAJOBS_API_KEY;
  const userEmail = process.env.USAJOBS_EMAIL;

  if (!apiKey || !userEmail) {
    return [];
  }

  const jobs = [];
  const seen = new Set();
  for (const { craft, location, keyword } of plan) {
    const pairKey = `${keyword}|${location}`;
    if (seen.has(pairKey)) continue;
    seen.add(pairKey);
    try {
      const params = new URLSearchParams({
        Keyword: keyword,
        LocationName: location,
        ResultsPerPage: '50',
      });
      const response = await fetch(`https://data.usajobs.gov/api/search?${params}`, {
        headers: {
          Host: 'data.usajobs.gov',
          'User-Agent': userEmail,
          'Authorization-Key': apiKey,
        },
        signal: AbortSignal.timeout(10000),
      });
      const data = await response.json();
      const items = data?.SearchResult?.SearchResultItems || [];

      for (const item of items) {
        const pos = item.MatchedObjectDescriptor;
        if (!pos) continue;
        const place = pos.PositionLocationDisplay || location;
        if (!isGulfSoutheastLocation(place, location)) continue;
        jobs.push({
          source: 'usajobs',
          external_id: `usajobs_${pos.PositionID || pos.PositionControlNumber || item.MatchedObjectId}`,
          title: pos.PositionTitle,
          company: pos.OrganizationName || 'U.S. Government',
          location: place,
          description: pos.UserArea?.Details?.JobSummary || pos.QualificationSummary || '',
          salary_min: pos.PositionRemuneration?.[0]?.MinimumRange
            ? Math.round(Number(pos.PositionRemuneration[0].MinimumRange))
            : null,
          salary_max: pos.PositionRemuneration?.[0]?.MaximumRange
            ? Math.round(Number(pos.PositionRemuneration[0].MaximumRange))
            : null,
          url: pos.PositionURI,
          industry: craft.key,
          posted_date: pos.PublicationStartDate,
          employment_type: 'full_time',
        });
      }
      await sleep(300);
    } catch (error) {
      console.error(`Error fetching USAJOBS for ${keyword} in ${location}:`, error.message);
    }
  }
  return jobs;
}

/**
 * Fetch jobs from JSearch API (RapidAPI - Free: 200 calls/month)
 * https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch
 * OpenWeb Ninja ToS (15 Dec 2026): commercial use of API Data is allowed in a
 * broader product; we must still honor original listing terms — link out to
 * apply, do not email advertisers, do not resell the feed.
 */
async function fetchJSearchJobs(plan, { all = false } = {}) {
  if (all) {
    console.log('⚪ JSearch skipped on --all (protects RapidAPI monthly quota; daily rotation still uses it)');
    return [];
  }
  if (!config.jobApis.jsearch.apiKey) {
    console.log('⚠️ JSearch API not configured, skipping...');
    return [];
  }

  const jobs = [];
  for (const { craft, location, keyword } of plan) {
    try {
      const query = `${keyword} in ${location}, USA`;
      const url = `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(query)}&num_pages=1&date_posted=month`;

      const response = await fetch(url, {
        headers: {
          'X-RapidAPI-Key': config.jobApis.jsearch.apiKey,
          'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
        },
      });

      const data = await response.json().catch(() => ({}));
      if (isJSearchQuota(response.status, data)) {
        console.log('⚠️ JSearch quota reached — stopping further JSearch calls this run (do not buy credits)');
        break;
      }

      if (data.data) {
        for (const job of data.data) {
          const place = `${job.job_city || ''}, ${job.job_state || location}, ${job.job_country || 'US'}`.replace(/^,\s*/, '').trim();
          if (!isGulfSoutheastLocation(place, job.job_state || location)) continue;
          jobs.push({
            source: 'jsearch',
            external_id: `jsearch_${job.job_id}`,
            title: job.job_title,
            company: job.employer_name,
            location: place,
            description: job.job_description,
            salary_min: job.job_min_salary,
            salary_max: job.job_max_salary,
            url: job.job_apply_link,
            industry: craft.key,
            posted_date: job.job_posted_at_datetime_utc,
            employment_type: job.job_employment_type,
          });
        }
      }

      await sleep(1000);
    } catch (error) {
      console.error(`Error fetching JSearch jobs for ${keyword} in ${location}:`, error.message);
    }
  }

  return jobs;
}

/**
 * Remote OK public API. Terms in every payload: name "Remote OK", link each
 * job to its Remote OK URL with a followed link, do not use the logo.
 * https://remoteok.com/api  robots.txt Crawl-delay: 1
 */
async function fetchRemoteOKJobs() {
  try {
    const response = await fetch('https://remoteok.com/api', {
      headers: {
        'User-Agent': 'FieldJobs/1.0 (+https://field-jobs.co)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      console.error(`Remote OK API HTTP ${response.status}`);
      return [];
    }
    const data = await response.json();
    const jobs = [];
    for (const job of parseRemoteOKPayload(data)) {
      const title = job.position || job.title;
      const place = job.location || 'Remote';
      const blob = `${title} ${place} ${job.description || ''} ${(job.tags || []).join(' ')}`;
      if (!isGulfSoutheastLocation(blob, place) && !/\b(TX|LA|MS|AL|GA|FL|SC|NC|TN|Texas|Louisiana|Mississippi|Alabama|Georgia|Florida|Tennessee)\b/i.test(blob)) {
        continue;
      }
      jobs.push({
        source: 'remoteok',
        external_id: `remoteok_${job.id}`,
        title,
        company: job.company,
        location: place,
        description: job.description,
        salary_min: job.salary_min,
        salary_max: job.salary_max,
        url: job.url,
        industry: classifyCraft(title, job.description) || 'general',
        posted_date: job.date,
      });
    }
    return jobs;
  } catch (error) {
    console.error('Error fetching Remote OK jobs:', error.message);
    return [];
  }
}

async function saveJobsToDatabase(jobs) {
  console.log(`\n💾 Saving ${jobs.length} jobs to database...`);

  let saved = 0;
  let duplicates = 0;
  let errors = 0;
  let filteredOut = 0;
  const seenThisRun = new Set();
  const savedBySource = {};

  for (const job of jobs) {
    try {
      if (!isRelevantAggregatedJob(job)) {
        filteredOut++;
        continue;
      }

      const externalId = clip(job.external_id, 255);
      const title = clip(job.title, 200) || 'Untitled';
      const company = clip(job.company, 255) || 'Unknown Company';
      const dupeKey = listingKey(title, company);
      if (!externalId || seenThisRun.has(externalId) || seenThisRun.has(dupeKey)) {
        duplicates++;
        continue;
      }
      seenThisRun.add(externalId);
      seenThisRun.add(dupeKey);

      const { data: existing } = await getSupabase()
        .from('aggregated_jobs')
        .select('id')
        .eq('external_id', externalId)
        .maybeSingle();

      if (existing) {
        duplicates++;
        continue;
      }

      const { data: sameListing } = await getSupabase()
        .from('aggregated_jobs')
        .select('id')
        .eq('is_active', true)
        .ilike('title', title.replace(/[%_]/g, '\\$&'))
        .ilike('company_name', company.replace(/[%_]/g, '\\$&'))
        .limit(1);

      if (sameListing?.[0]) {
        duplicates++;
        continue;
      }

      const salaryMin = job.salary_min ? Math.round(Number(job.salary_min)) : null;
      const salaryMax = job.salary_max ? Math.round(Number(job.salary_max)) : null;
      const cleanedDescription = cleanJobDescriptionText(job.description);
      const craft = classifyCraft(title, job.description) || clip(job.industry, 50);

      // Adzuna / JSearch / USAJOBS / Remote OK: apply on the source listing.
      // Do not store scraped advertiser emails (Adzuna forbids contacting them).
      const jobRecord = {
        title,
        company_name: company,
        location: clip(job.location, 200) || 'United States',
        description: clip(cleanedDescription, 5000) || '',
        contact_email: null,
        salary_min: Number.isFinite(salaryMin) ? salaryMin : null,
        salary_max: Number.isFinite(salaryMax) ? salaryMax : null,
        external_url: job.url || null,
        external_id: externalId,
        source: clip(job.source, 50),
        industry: craft,
        employment_type: normalizeEmploymentType(job.employment_type),
        is_active: true,
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
      };

      const { error } = await getSupabase().from('aggregated_jobs').insert(jobRecord);

      if (error) {
        if (error.code === '23505') {
          duplicates++;
        } else {
          console.error(`Error saving job: ${error.message}`);
          errors++;
        }
      } else {
        saved++;
        savedBySource[job.source] = (savedBySource[job.source] || 0) + 1;
      }
    } catch (error) {
      console.error(`Error processing job: ${error.message}`);
      errors++;
    }
  }

  console.log(`✅ Saved: ${saved}`);
  console.log(`⏭️ Duplicates skipped: ${duplicates}`);
  console.log(`🧹 Filtered out (off-target): ${filteredOut}`);
  if (errors > 0) console.log(`❌ Errors: ${errors}`);
  if (Object.keys(savedBySource).length) {
    console.log(`📦 Saved by source: ${Object.entries(savedBySource).map(([source, n]) => `${source}=${n}`).join(', ')}`);
  }

  return { saved, duplicates, errors, filteredOut, savedBySource };
}

async function runJobAggregator({ all = hasArg('--all') } = {}) {
  console.log('🚀 Starting Job Aggregator...\n');
  console.log('='.repeat(50));

  const runId = await createRunLog();
  const expired = await deactivateExpiredJobs();

  const allJobs = [];
  const plan = getSearchPlan({ all });
  const sources = parseSources();
  const usajobsEnabled = !!(process.env.USAJOBS_API_KEY && process.env.USAJOBS_EMAIL);
  const fetchedBySource = {};

  console.log(`📅 Mode: ${all ? 'all crafts × Gulf/SE states' : 'daily rotation'}`);
  console.log(`📅 Queries this run: ${plan.length} (${[...new Set(plan.map((p) => p.craft.key))].join(', ')})`);
  console.log(`📍 Locations: ${[...new Set(plan.map((p) => p.location))].join(', ')}`);
  console.log(`🔌 Sources: ${[...sources].join(', ')}`);
  console.log(`🏛️ USAJOBS: ${usajobsEnabled ? '✅ official API' : '⚪ not configured (set USAJOBS_API_KEY + USAJOBS_EMAIL; do not scrape)'}`);

  try {
    if (sources.has('adzuna')) {
      const adzunaJobs = await fetchAdzunaJobs(plan);
      console.log(`  Adzuna: ${adzunaJobs.length} jobs`);
      fetchedBySource.adzuna = adzunaJobs.length;
      allJobs.push(...adzunaJobs);
    }

    if (sources.has('jsearch')) {
      const jsearchJobs = await fetchJSearchJobs(plan, { all });
      console.log(`  JSearch: ${jsearchJobs.length} jobs`);
      fetchedBySource.jsearch = jsearchJobs.length;
      allJobs.push(...jsearchJobs);
    }

    if (sources.has('usajobs')) {
      if (usajobsEnabled) {
        const usaJobs = await fetchUSAJobsJobs(plan);
        console.log(`  USAJOBS: ${usaJobs.length} jobs`);
        fetchedBySource.usajobs = usaJobs.length;
        allJobs.push(...usaJobs);
      } else {
        fetchedBySource.usajobs = 0;
        console.log('  USAJOBS: skipped (no API key — official API only, no scrape)');
      }
    }

    if (sources.has('remoteok')) {
      const remoteJobs = await fetchRemoteOKJobs();
      console.log(`  Remote OK: ${remoteJobs.length} jobs (craft + Gulf/SE filter still applied on save)`);
      fetchedBySource.remoteok = remoteJobs.length;
      allJobs.push(...remoteJobs);
    }

    console.log('\n' + '='.repeat(50));
    console.log(`📊 Total jobs fetched: ${allJobs.length}`);

    const results = await saveJobsToDatabase(allJobs);

    const quality = {
      fetched: allJobs.length,
      saved: results.saved,
      duplicates: results.duplicates,
      filtered_out_off_target: results.filteredOut || 0,
      filtered_out_rate: allJobs.length ? Number(((results.filteredOut || 0) / allJobs.length).toFixed(4)) : 0,
    };
    const activeAlignment = await auditActiveAlignment(500);
    console.log(`📈 Quality check: filtered ${quality.filtered_out_off_target}/${quality.fetched} (${(quality.filtered_out_rate * 100).toFixed(1)}%)`);
    console.log(`🛡️ Active alignment audit: ${activeAlignment.negative_matches}/${activeAlignment.checked} negative-pattern matches`);

    await completeRunLog(runId, 'completed', {
      results: {
        ...results,
        expired_deactivated: expired.expired,
        quality,
        active_alignment_audit: activeAlignment,
        query_count: plan.length,
        all_mode: all,
        fetched_by_source: fetchedBySource,
        saved_by_source: results.savedBySource || {},
      },
    });

    console.log('\n' + '='.repeat(50));
    console.log('🏁 Job Aggregator Complete!');
    console.log(`Total new jobs added: ${results.saved}`);

    return { ...results, expired: expired.expired };
  } catch (error) {
    await completeRunLog(runId, 'failed', { error_message: error.message });
    throw error;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

if (require.main === module) {
  runJobAggregator()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

module.exports = {
  runJobAggregator,
  classifyCraft,
  isRelevantAggregatedJob,
  isGulfSoutheastLocation,
  formatAdzunaLocation,
  getSearchPlan,
  adzunaSearchUrl,
  clip,
  normalizeEmploymentType,
  parseRemoteOKPayload,
  isJSearchQuota,
  parseSources,
  GULF_SE_STATES,
};
