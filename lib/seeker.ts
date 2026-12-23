import type { User } from '@supabase/supabase-js'
import { filterJobs, isOpen, noFilters, type Filters, type Job } from './listings'
import { ALERT_FREQUENCIES, experienceShort, industryLabel, industryShort, rangesFor, regionLabel, regionShort, toIndustryId, toRegionId, UNSTATED } from './options'
import { stageOf } from './stages'
import { dotted, plural } from './text'

export type Profile = {
  first_name?: string | null
  last_name?: string | null
  phone?: string | null
  location?: string | null
  classification?: string | null
  specialization?: string | null
  skills?: string[] | string | null
  bio?: string | null
  industries?: string[] | null
  resume_url?: string | null
  updated_at?: string | null
}

export type SavedJob = { id: number | string; job_id: Job['id']; created_at: string; job: Job | null }

export type Application = {
  id: number | string
  job_id: Job['id']
  applied_at: string
  /** Null for listings on other sites, which nobody can update here. */
  status: string | null
  first_name?: string | null
  last_name?: string | null
  email?: string | null
  phone?: string | null
  classification?: string | null
  hasResume?: boolean
  job: Job | null
}

export type JobAlert = {
  id: string | number
  name: string
  keywords?: string | null
  region?: string | null
  industry?: string | null
  classification?: string | null
  frequency?: string | null
  active?: boolean
  matches_count?: number | null
  total_sent?: number | null
}

/** Someone's name, looking past the "Job Seeker" that sign-up fills in when it has nothing to go on. */
export function nameFor(profile: Profile | null | undefined, user: Pick<User, 'user_metadata'>) {
  const known = profile && !(profile.first_name === 'Job' && profile.last_name === 'Seeker') ? profile : {}
  const meta = user.user_metadata ?? {}
  const [given = '', ...family] = String(meta.full_name ?? meta.name ?? '').split(' ')
  return {
    first: String(known.first_name || meta.first_name || meta.given_name || given),
    last: String(known.last_name || meta.last_name || meta.family_name || family.join(' ')),
  }
}

/** Older profiles hold skills as one line of text. */
export const skillList = (skills: Profile['skills']) => (Array.isArray(skills) ? skills : (skills ?? '').split(',')).map((skill) => skill.trim()).filter(Boolean)

/** What an employer looks for first, and whether it's there. */
export function profileSteps(profile: Profile | null, name: { first: string; last: string }) {
  return [
    { field: 'resume', label: 'Add your résumé', done: !!profile?.resume_url },
    { field: 'firstName', label: 'Add your full name', done: !!(name.first && name.last) },
    { field: 'phone', label: 'Add a phone number', done: !!profile?.phone },
    { field: 'location', label: 'Say where you’re based', done: !!profile?.location },
    { field: 'specialization', label: 'Name your trade', done: !!profile?.specialization },
    { field: 'classification', label: 'Set your experience', done: !!profile?.classification },
  ]
}

/** An alert as the same search on the home page. */
export function alertFilters(alert: JobAlert): Filters {
  const industry = toIndustryId(alert.industry)
  const region = toRegionId(alert.region)
  return {
    ...noFilters,
    q: alert.keywords?.trim() ?? '',
    industries: industry ? [industry] : [],
    regions: region ? [region] : [],
    // Most listings don't state a level, and someone waiting for work would rather hear about those than miss them.
    experience: alert.classification ? [...rangesFor(alert.classification), UNSTATED.value] : [],
  }
}

/** Names an alert after its search, so most people can accept it as is. */
export function suggestName({ q, industries, regions }: Filters) {
  const subject = q.trim() || (industries.length === 1 ? industryShort(industries[0]) : '')
  const region = regions.length === 1 ? regions[0] : null
  if (!subject && !region) return ''
  const place = !region ? '' : region === 'nationwide' ? ' nationwide' : region === 'international' ? ' abroad'
    : region === 'canada' || region === 'mexico' ? ` in ${regionShort(region)}` : ` in the ${regionShort(region)}`
  const text = `${subject || 'New'} jobs${place}`
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** The alert someone asks for by ticking the box at sign-up. */
export function tradeAlert(trade: string, home: string | null) {
  const region = toRegionId(home)
  return {
    name: suggestName({ ...noFilters, q: trade, regions: region ? [region] : [] }),
    // "Fitter/Welder (6G)" is three things to look for, not one.
    keywords: trade.split(/[/;|(),]+/).map((part) => part.trim()).filter(Boolean).join(', '),
    region: region ?? '',
    frequency: 'daily',
  }
}

/** What an alert watches for, in the order people would say it. */
export function alertFacts(alert: JobAlert) {
  const facts = [
    alert.keywords?.trim() && `“${alert.keywords.trim()}”`,
    industryLabel(alert.industry),
    regionLabel(alert.region),
    experienceShort(alert.classification),
  ]
  return dotted(facts) || 'Every new job'
}

export const howOften = (alert: Pick<JobAlert, 'frequency'>) => ALERT_FREQUENCIES.find(({ value }) => value === alert.frequency)?.label ?? 'Once a day'

/**
 * Open jobs worth a look, each with why. Alerts say most plainly what someone
 * wants, then what they've saved or applied to, then their profile and home region.
 */
export function jobsForYou({ jobs, alerts, applications, saves, profile }: {
  jobs: Job[]
  alerts: JobAlert[]
  applications: Application[]
  saves: SavedJob[]
  profile: Profile | null
}, count = 5) {
  const known = new Set([...applications, ...saves].map((row) => String(row.job_id)))
  const open = jobs.filter((job) => isOpen(job) && !known.has(String(job.id)))
  const watching = alerts.filter((alert) => alert.active !== false).map((alert) => ({ name: alert.name, ids: new Set(filterJobs(open, alertFilters(alert)).map((job) => job.id)) }))
  const liked = new Set([...applications, ...saves].map((row) => toIndustryId(row.job?.industry)))
  const field = new Set((profile?.industries ?? []).map(toIndustryId))
  const home = toRegionId(profile?.location)

  return open.map((job) => {
    const industry = toIndustryId(job.industry)
    const alert = watching.find(({ ids }) => ids.has(job.id))
    const reasons = [
      { points: 8, text: alert && `Matches “${alert.name}”` },
      { points: 4, text: industry && liked.has(industry) && `${industryShort(industry)}, like others you’ve picked` },
      { points: 2, text: industry && field.has(industry) && `${industryShort(industry)}, from your profile` },
      { points: 1, text: home && toRegionId(job.region) === home && `${regionShort(home)}, near you` },
    ].filter(({ text }) => text)
    return { job, reason: reasons[0]?.text || '', score: reasons.reduce((sum, { points }) => sum + points, 0) }
  }).sort((a, b) => b.score - a.score || Date.parse(b.job.created_at ?? '') - Date.parse(a.job.created_at ?? '')).slice(0, count)
}

/** The most useful thing to say first, from the best news down to a nudge. */
export function headline({ applications, moved, saves }: { applications: Application[]; moved: Application[]; saves: SavedJob[] }) {
  if (moved.length) {
    const who = moved[0].job?.company || 'An employer'
    return stageOf(moved[0].status) === 'interviewed' ? `${who} moved you to interviews` : `${who} shortlisted you`
  }
  const at = (stage: string) => applications.filter(({ job, status }) => !job?.isExternal && stageOf(status) === stage).length
  if (at('interviewed')) return `You’re up for ${plural(at('interviewed'), 'interview')}`
  if (at('shortlisted')) return at('shortlisted') === 1 ? 'You’re on a shortlist' : `You’re on ${at('shortlisted')} shortlists`
  if (at('submitted')) return `${plural(at('submitted'), 'application')} under review`
  return saves.length ? `${plural(saves.length, 'saved job')} to look at` : 'Find your next job'
}
