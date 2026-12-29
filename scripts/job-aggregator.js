// ==========================================
// FIELD JOBS - JOB AGGREGATOR
// Pulls jobs from free APIs and adds to platform
// Run: node scripts/job-aggregator.js
//      node scripts/job-aggregator.js --all   (every craft × Gulf/SE state)
// ==========================================

const config = require('./config');
const { createClient } = require('@supabase/supabase-js');
const { extractRecruiterEmail } = require('../lib/extractRecruiterEmail');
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
 * Fetch jobs from USAJOBS.gov API (Free, no meaningful rate limit)
 * Register for a free key at https://developer.usajobs.gov/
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
        Fields: 'Min',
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
          external_id: `usajobs_${pos.PositionID}`,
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
 */
async function fetchJSearchJobs(plan) {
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

      const data = await response.json();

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

async function saveJobsToDatabase(jobs) {
  console.log(`\n💾 Saving ${jobs.length} jobs to database...`);

  let saved = 0;
  let duplicates = 0;
  let errors = 0;
  let filteredOut = 0;

  for (const job of jobs) {
    try {
      if (!isRelevantAggregatedJob(job)) {
        filteredOut++;
        continue;
      }

      const { data: existing } = await getSupabase()
        .from('aggregated_jobs')
        .select('id')
        .eq('external_id', job.external_id)
        .single();

      if (existing) {
        duplicates++;
        continue;
      }

      const salaryMin = job.salary_min ? Math.round(Number(job.salary_min)) : null;
      const salaryMax = job.salary_max ? Math.round(Number(job.salary_max)) : null;

      const contactEmail = extractRecruiterEmail(job.description) || null;
      const cleanedDescription = cleanJobDescriptionText(job.description);
      const craft = classifyCraft(job.title, job.description) || job.industry;

      const jobRecord = {
        title: job.title?.substring(0, 200) || 'Untitled',
        company_name: job.company?.substring(0, 100) || 'Unknown Company',
        location: job.location?.substring(0, 200) || 'United States',
        description: cleanedDescription.substring(0, 5000) || '',
        contact_email: contactEmail ? contactEmail.substring(0, 200) : null,
        salary_min: salaryMin,
        salary_max: salaryMax,
        external_url: job.url,
        external_id: job.external_id,
        source: job.source,
        industry: craft,
        employment_type: job.employment_type || 'full_time',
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

  return { saved, duplicates, errors, filteredOut };
}

async function runJobAggregator({ all = hasArg('--all') } = {}) {
  console.log('🚀 Starting Job Aggregator...\n');
  console.log('='.repeat(50));

  const runId = await createRunLog();
  const expired = await deactivateExpiredJobs();

  const allJobs = [];
  const plan = getSearchPlan({ all });
  const usajobsEnabled = !!(process.env.USAJOBS_API_KEY && process.env.USAJOBS_EMAIL);

  console.log(`📅 Mode: ${all ? 'all crafts × Gulf/SE states' : 'daily rotation'}`);
  console.log(`📅 Queries this run: ${plan.length} (${[...new Set(plan.map((p) => p.craft.key))].join(', ')})`);
  console.log(`📍 Locations: ${[...new Set(plan.map((p) => p.location))].join(', ')}`);
  console.log(`🏛️ USAJOBS: ${usajobsEnabled ? '✅ active' : '⚪ not configured (set USAJOBS_API_KEY + USAJOBS_EMAIL for free gov jobs)'}`);

  try {
    const adzunaJobs = await fetchAdzunaJobs(plan);
    console.log(`  Adzuna: ${adzunaJobs.length} jobs`);
    allJobs.push(...adzunaJobs);

    const jsearchJobs = await fetchJSearchJobs(plan);
    console.log(`  JSearch: ${jsearchJobs.length} jobs`);
    allJobs.push(...jsearchJobs);

    if (usajobsEnabled) {
      const usaJobs = await fetchUSAJobsJobs(plan);
      console.log(`  USAJOBS: ${usaJobs.length} jobs`);
      allJobs.push(...usaJobs);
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
  GULF_SE_STATES,
};
