// ==========================================
// FIELD JOBS AUTOMATION - CONFIGURATION
// ==========================================

// Load environment variables from .env.local
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env.local') });

function envLimit(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

const config = {
  // Supabase (from your existing .env.local)
  supabase: {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY, // Need service key for backend scripts
  },

  // Email Finding Services (FREE TIERS) — tried in order snov, hunter after website scraping.
  // Limits are the free allowances checked December 2026; override per provider with
  // SNOV_MONTHLY_LIMIT / HUNTER_MONTHLY_LIMIT if a plan changes (0 turns a provider off).
  emailServices: {
    // Snov.io Trial — 50 credits/month, renews every 30 days.
    // Keys: Account settings > API (API User ID = client id, API Secret = client secret)
    snov: {
      clientId: process.env.SNOV_CLIENT_ID,
      clientSecret: process.env.SNOV_CLIENT_SECRET,
      monthlyLimit: envLimit('SNOV_MONTHLY_LIMIT', 50),
    },
    // Hunter.io Free — 50 credits/month (was 25). Key: https://hunter.io/api_keys
    hunter: {
      apiKey: process.env.HUNTER_API_KEY,
      monthlyLimit: envLimit('HUNTER_MONTHLY_LIMIT', 50),
    },
  },

  // Job Aggregation APIs (FREE TIERS)
  jobApis: {
    adzuna: {
      appId: process.env.ADZUNA_APP_ID,
      apiKey: process.env.ADZUNA_API_KEY,
    },
    jsearch: {
      apiKey: process.env.JSEARCH_API_KEY, // RapidAPI key
    },
  },

  // Board ingest (scripts/job-aggregator.js) — Gulf / Southeast crafts.
  // Lead gen still uses `industries` below; do not reuse those engineer queries here.
  jobAggregator: {
    // Adzuna TOS: keep listings fresh; drop ads past expires_at.
    maxDaysOld: 45,
    whatExclude: 'aircraft software salesperson recruiter',
    crafts: [
      {
        key: 'millwright',
        name: 'Millwright',
        keywords: ['millwright'],
        titleOnly: true,
      },
      {
        key: 'pipe',
        name: 'Pipe / 6G / pipefitter',
        keywords: ['pipefitter', 'pipe welder', '6G welder'],
        titleOnly: true,
      },
      {
        key: 'boilermaker',
        name: 'Boilermaker',
        keywords: ['boilermaker'],
        titleOnly: true,
      },
      {
        key: 'cwi',
        name: 'CWI',
        keywords: ['CWI'],
        titleOnly: false,
      },
      {
        key: 'electrician',
        name: 'Industrial electrician',
        keywords: ['industrial electrician'],
        titleOnly: true,
      },
    ],
    // TX–GA Gulf belt plus the Southeast states the résumé pool actually lists.
    locations: [
      'Texas',
      'Louisiana',
      'Mississippi',
      'Alabama',
      'Georgia',
      'Florida',
      'South Carolina',
      'North Carolina',
      'Tennessee',
    ],
  },

  // Claude API
  claude: {
    apiKey: process.env.CLAUDE_API_KEY,
  },

  // Resend (for email sending)
  resend: {
    apiKey: process.env.RESEND_API_KEY,
  },

  // Target industries for lead generation (not the public job board ingest).
  industries: [
    {
      key: 'nuclear-outage',
      name: 'Nuclear & outage',
      keywords: [
        'nuclear outage engineer',
        'nuclear welding engineer',
        'radiation protection technician nuclear',
        'nuclear refueling outage',
        'nuclear construction QA',
      ],
    },
    {
      key: 'civil-structural',
      name: 'Civil & structural (industrial)',
      keywords: [
        'structural engineer power plant',
        'civil engineer industrial construction',
        'seismic structural engineer',
        'structural design engineer energy',
        'CADD structural designer nuclear',
      ],
    },
    {
      key: 'welding-qa-ndt',
      name: 'Welding, QA & NDT',
      keywords: [
        'welding engineer',
        'CWI welding inspector',
        'NDT technician ASNT',
        'QA QC inspector construction',
        'welding program engineer',
      ],
    },
    {
      key: 'ie-electrical',
      name: 'Instrumentation & electrical',
      keywords: [
        'instrumentation electrical technician power plant',
        'I&E technician',
        'electrical instrumentation technician',
        'control systems technician power generation',
        'industrial electrician power plant',
      ],
    },
    {
      key: 'field-pm',
      name: 'Field engineer & project management',
      keywords: [
        'field engineer industrial construction',
        'construction project manager energy',
        'site superintendent power plant',
        'construction manager nuclear',
        'EPC project engineer',
      ],
    },
    {
      key: 'oil-gas',
      name: 'Oil & gas',
      keywords: [
        'pipeline construction engineer',
        'oil gas field engineer',
        'petrochemical turnaround planner',
        'refinery maintenance engineer',
      ],
    },
    {
      key: 'renewable',
      name: 'Renewable energy',
      keywords: [
        'wind turbine technician field',
        'solar construction superintendent',
        'utility scale solar EPC',
        'battery storage construction engineer',
      ],
    },
    {
      key: 'utilities-td',
      name: 'Utilities T&D',
      keywords: [
        'transmission line construction',
        'substation technician',
        'traveling lineman utility',
        'utility substation construction',
      ],
    },
    {
      key: 'manufacturing',
      name: 'Industrial manufacturing',
      keywords: [
        'plant maintenance engineer',
        'industrial millwright',
        'factory shutdown manager',
        'process engineer manufacturing',
      ],
    },
    {
      key: 'aerospace-mro',
      name: 'Aerospace & MRO',
      keywords: [
        'aircraft maintenance technician',
        'aviation MRO engineer',
        'aerospace manufacturing engineer',
        'airframe powerplant technician',
      ],
    },
  ],

  // Email Settings — links/images in outreach must use linkBase (same root as Resend sending domain)
  email: {
    fromEmail: process.env.OUTREACH_FROM_EMAIL || 'noah.thomas@field-jobs.co',
    fromName: 'Noah Thomas',
    replyTo: 'noah.thomas@field-jobs.co',
    /** Public site URL for CTA, logo, footer links (field-jobs.co, not field-job.com). */
    linkBase: process.env.OUTREACH_LINK_BASE || 'https://field-jobs.co',
    dailyLimit: 100, // Start conservative, increase as domain warms up
  },

  // Job seeker digest (scripts/job-seeker-digest.js) — pilot caps via CLI --limit
  jobSeekerDigest: {
    defaultLimit: 50,
  },

  // Rate Limits
  rateLimits: {
    emailsPerDay: 100,
    leadsPerWeek: 275, // Combined free tier limits
    jobsPerDay: 50,
  },
};

module.exports = config;

