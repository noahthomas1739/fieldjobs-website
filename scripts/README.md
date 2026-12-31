# Field Jobs Automation Scripts

## Overview

This folder contains automation scripts for:
1. **Job Aggregation** - Pulls jobs from external APIs to populate the platform
2. **Lead Generation** - Uses Claude + email verification services to find verified leads
3. **Email Outreach** - Sends cadence emails to verified leads
4. **Site Smoke Check** - Hits the live site, job API, health endpoint, and TLS certificates

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Set Up Database
Run `database-setup.sql` in your Supabase SQL Editor.

### 3. Configure Environment Variables
Add these to your `.env.local`:

```env
# Required (you should already have these)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
RESEND_API_KEY=your_resend_key
CLAUDE_API_KEY=your_claude_key

# Email Finding Services (100 lookups/month FREE: Snov 50 + Hunter 50, tried in this order after website scraping)
SNOV_CLIENT_ID=           # Snov Account settings > API: API User ID (50 free credits/month)
SNOV_CLIENT_SECRET=       # Snov API Secret
HUNTER_API_KEY=           # https://hunter.io/api_keys (50 free credits/month)
# Optional overrides if a free plan changes (0 turns a provider off):
# SNOV_MONTHLY_LIMIT=50  HUNTER_MONTHLY_LIMIT=50

# Job APIs (get free API keys)
ADZUNA_APP_ID=            # https://developer.adzuna.com (250 free/month)
ADZUNA_API_KEY=
JSEARCH_API_KEY=          # https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch (200 free/month)
USAJOBS_API_KEY=          # https://developer.usajobs.gov/APIRequest/ (free)
USAJOBS_EMAIL=            # email used when requesting the USAJOBS key

# Admin dashboard (/admin/leads) — comma-separated emails allowed to view ops stats
LEAD_GEN_ADMIN_EMAILS=noah.thomas@field-jobs.co
```

Also add `SNOV_CLIENT_ID`, `SNOV_CLIENT_SECRET`, `HUNTER_API_KEY`, and `LEAD_GEN_ADMIN_EMAILS` to **GitHub Actions secrets** and **Vercel** environment variables.

### 4. Run Scripts Manually

```bash
# Aggregate jobs from external APIs
npm run jobs:aggregate

# Generate leads with verified emails
npm run leads:generate

# Send outreach emails
npm run emails:send

# Check lead gen pipeline health
npm run leads:health

# Check the live site, jobs API, and certificates
npm run site:smoke

# Run all scripts
npm run automation:all
```

## Script Details

### Job Aggregator (`job-aggregator.js`)
- Pulls millwright, pipe/6G/pipefitter, boilermaker, CWI, and industrial electrician jobs from **Adzuna**, **JSearch** (daily only), **USAJOBS** (official API), and **Remote OK** (public API)
- Searches TX–GA Gulf / Southeast states (`where` / `in Texas, USA`, not nationwide engineer queries)
- Deactivates `aggregated_jobs` past `expires_at` at the start of each run
- Stores in `aggregated_jobs` with `source`; listings link out to the original board (Adzuna ToS: no emailing advertisers)
- **Not used for listings:** RoadDogJobs / RoadTechs scrapers — those terms forbid copying job postings
- **Schedule**: Daily at 6 AM EST (2 crafts × 2 states). Catch-up: `node scripts/job-aggregator.js --all` (`--all` skips JSearch to stay inside RapidAPI quota). Optional: `--sources=usajobs,remoteok`
- Logs each run in `automation_runs` with quality metrics (`filtered_out_off_target`, `filtered_out_rate`, `saved_by_source`)

### Lead Generator (`lead-generator.js`)
- Uses Claude to find relevant companies (excludes existing domains in prompt)
- Rotates 2 industries per week to conserve API quota
- Finds contacts by scraping the company site, then falling back through Snov, then Hunter (`email-finders.js`)
- Tracks free credits per provider in `email_service_usage` and, where the provider has an account endpoint (Hunter, Snov), the live balance; a provider is skipped once its credits are used
- A provider whose credentials are rejected or that reports a quota/rate limit is switched off for the rest of the run; website scraping still runs. Domains are not marked as tried while no paid provider was available
- Only saves leads with **verified** emails
- **Schedule**: Mondays at 8 AM EST

### Lead Gen Health (`lead-gen-health.js`)
- Reports quota usage, lead counts, and recent `automation_runs`
- **Schedule**: Tuesdays at 9 AM EST (after Monday lead gen)
- Fails scheduled runs when the pipeline is unhealthy (opens a GitHub issue)
- **Admin UI**: `/admin/leads` (requires `LEAD_GEN_ADMIN_EMAILS` env var)

### Board Employers (`board-employers.js`)
- Finds companies advertising on RoadDogJobs (open postings) and RoadTechs (paid "Shops" directories)
- Stores **company names only** in `board_employers` — no job titles, descriptions, pay or poster contacts
- Respects robots.txt, one request every 3 seconds, never logs in; RoadTechs shop contact pages (reCAPTCHA-gated) are never touched
- Finds each company's domain (Claude, DNS-checked) and a contact via the lead generator's email finders, then saves it to `leads` with `lead_source`
- Skips companies already in `leads`; companies with no email are retried after 30 days
- `--dry-run` writes `scripts/exports/board-employers-YYYY-MM-DD.csv` without touching the database; `--collect-only` skips enrichment; `--enrich-limit=15` caps lookups per run
- **Setup**: run `add-board-employers.sql` once in Supabase
- **Schedule**: Wednesdays at 8 AM EST

### Email Outreach (`email-outreach.js`)
- Sends a 5-email cadence to verified leads (day 0, 3, 7, 14, 21)
- Copy lives in `outreach-employer-templates.js`. Four cadences: `current` (original pitch), `josh_braun` (short questions), `pas` (problem–agitate–solve), `trigger_event` (new-hire / outage season)
- `OUTREACH_CADENCE=rotate` (default) hashes each lead onto one cadence and keeps it. Pin with `current`, `josh_braun`, `pas`, or `trigger_event`
- Respects daily limits (100/day default)
- Random delays to avoid spam detection
- Does not send unless you run the script. Does not change unsubscribe or bounce handling
- **Schedule**: 3x daily (9am, 1pm, 5pm EST)

### Site Smoke Check (`site-smoke.js`)
- Checks `field-jobs.co` pages, `/api/health`, and `/api/jobs`
- Fails if job listings are empty or the database health check is down
- Checks TLS certificates for `field-jobs.co`, `www.field-jobs.co`, and `field-job.com`, and fails when a certificate expires within 14 days
- Confirms `www.field-jobs.co` and `field-job.com` redirect to `https://field-jobs.co`
- **Schedule**: Daily at 7 AM Central (standard time)
- On failure, opens a GitHub issue labeled `site-smoke`; a later passing run closes it

## Free Tier Limits

| Service | Monthly Limit | Used For |
|---------|---------------|----------|
| Snov.io | 50 | Domain email search (Trial plan) |
| Hunter.io | 50 | Domain search + verification |
| Adzuna | 250 calls | Job listings |
| JSearch | 200 calls | Job listings |
| **Total finder lookups** | **100/month** | Plus unlimited website scraping |

## Automation (GitHub Actions)

The `.github/workflows/automation.yml` file runs these scripts on a schedule:

| Script | Schedule |
|--------|----------|
| Job Aggregator | Every 6 hours |
| Lead Generator | Mondays 8 AM EST |
| Board Employers | Wednesdays 8 AM EST |
| Email Outreach | 9 AM, 1 PM, 5 PM EST |
| Site Smoke Check | Daily 7 AM Central (standard time) |

### Manual Trigger
You can also trigger scripts manually from GitHub Actions → Field Jobs Automation → Run workflow.
The site smoke check has its own workflow: GitHub Actions → Field Jobs Site Smoke Check → Run workflow.

## Database Tables

| Table | Purpose |
|-------|---------|
| `aggregated_jobs` | Jobs from external APIs |
| `leads` | Companies/contacts for outreach |
| `board_employers` | Companies seen on RoadDogJobs / RoadTechs |
| `email_log` | Tracks all sent emails |
| `email_service_usage` | Tracks API usage |
| `automation_runs` | Script execution logs |

## Troubleshooting

### "No leads generated"
- The scheduled lead generator runs on **GitHub Actions**, not Vercel. Snov/Hunter keys must be in GitHub Actions secrets even if they are already set in Vercel.
- Website scraping still runs when Snov or Hunter keys are rejected or out of credits. A 0-lead run with `credentials rejected` in `automation_runs` usually means GitHub's Snov secrets do not match the working keys.
- Check if Hunter's live search quota is exhausted (the local `email_service_usage` table can still show 0)
- Make sure each provider is configured (`SNOV_CLIENT_ID`/`SNOV_CLIENT_SECRET`, `HUNTER_API_KEY`); `npm run leads:health` checks each key against the provider
- Run `npm run leads:health` or visit `/admin/leads` (set `LEAD_GEN_ADMIN_EMAILS` in Vercel)
- Check GitHub Issues labeled `lead-gen` for automated alerts

### "Emails bouncing"
- Only verified emails should be in the `leads` table
- Check `email_verified = true` filter is working

### "Script failing"
- Check GitHub Actions logs
- Verify Supabase service role key has correct permissions
- Run locally first: `npm run leads:generate`

