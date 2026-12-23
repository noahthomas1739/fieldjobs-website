import { render } from '@react-email/render'
import { randomUUID } from 'node:crypto'
import { JobAlertEmail, jobAlertSubject } from '@/emails/JobAlert'
import { SITE } from '@/emails/Layout'
import { BATCH, canSendEmail, sendBatch } from './email'
import { filterJobs, filtersToParams, isOpen, type Job } from './listings'
import { toEmployerListing, toExternalListing } from './public-jobs'
import { inGroups, readAll, readFor } from './read-all'
import { alertToken } from './secrets'
import { alertFilters, type JobAlert } from './seeker'
import { createSupabaseAdminClient } from './supabase-server'

type Alert = JobAlert & { user_id: string; created_at: string; last_sent: string | null }
type Due = { alert: Alert; jobs: Job[]; to: string }

const MINUTE = 60_000
/** An alert that was off for months picks up from here, not from where it stopped. */
const CATCH_UP = 14 * 24 * 60 * MINUTE
/** Leaves time to finish a batch before Vercel stops the run. What's left goes out in the next one. */
const TIME = 40_000

const timeOf = (date: string | null | undefined) => Date.parse(date ?? '') || 0

/** Jobs that went up since then and are still open, oldest first. */
async function jobsSince(database: ReturnType<typeof createSupabaseAdminClient>, since: number): Promise<Job[]> {
  const from = new Date(since).toISOString()
  const [posts, listings] = await Promise.all([
    readAll(() => database.from('jobs').select('*').eq('active', true).gte('created_at', from).order('id')),
    readAll(() => database.from('aggregated_jobs').select('*').eq('is_active', true).gte('created_at', from).order('id')),
  ])
  const jobs: Job[] = [...posts.map(toEmployerListing), ...listings.map(toExternalListing)]
  return jobs.filter(isOpen).sort((a, b) => timeOf(a.created_at) - timeOf(b.created_at))
}

/** Feeds can carry one job several times over. */
function withoutRepeats(jobs: Job[]) {
  const seen = new Map<string, Job>()
  for (const job of jobs) {
    const key = [job.title, job.company, job.region].join('|').toLowerCase()
    if (!seen.has(key)) seen.set(key, job)
  }
  return [...seen.values()]
}

async function write({ alert, jobs, to }: Due) {
  const token = encodeURIComponent(alertToken(alert.id))
  const search = filtersToParams(alertFilters(alert)).toString()
  return {
    to,
    subject: jobAlertSubject(alert.name, jobs),
    html: await render(JobAlertEmail({ name: alert.name, jobs, searchUrl: `${SITE}/${search && `?${search}`}`, stopUrl: `${SITE}/unsubscribe?token=${token}` })),
    // Mail apps show an Unsubscribe button of their own for these.
    headers: {
      'List-Unsubscribe': `<${SITE}/api/job-alerts/unsubscribe?token=${token}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  }
}

/**
 * Emails everyone whose alert has something new.
 *
 * `last_sent` is how far each alert has looked. It moves on with every run that
 * has new jobs, so a late run misses nothing and a repeated one sends nothing.
 */
export async function sendJobAlerts(frequency: string) {
  if (!canSendEmail) throw new Error('RESEND_API_KEY is not set')
  const started = Date.now()
  const database = createSupabaseAdminClient()
  const table = () => database.from('job_alerts')

  // A minute ago, so a job that is being saved right now waits for the next run instead of falling between two.
  const until = started - MINUTE
  const looked = new Date(until).toISOString()
  const since = (alert: Alert) => Math.max(timeOf(alert.last_sent ?? alert.created_at), until - CATCH_UP)

  const alerts: Alert[] = await readAll(() => {
    const on = table().select('*').not('active', 'is', false).order('id')
    return frequency === 'daily' ? on.or('frequency.eq.daily,frequency.is.null') : on.eq('frequency', frequency)
  })
  if (!alerts.length) return { sent: 0, left: 0 }
  const jobs = (await jobsSince(database, Math.min(...alerts.map(since)))).filter((job) => timeOf(job.created_at) <= until)
  if (!jobs.length) return { sent: 0, left: 0 }

  const matched = alerts
    .map((alert) => ({ alert, jobs: filterJobs(withoutRepeats(jobs.filter((job) => timeOf(job.created_at) > since(alert))), alertFilters(alert)) }))
    .filter(({ jobs }) => jobs.length)
  const people = await readFor(matched.map(({ alert }) => alert.user_id), (ids: string[]) => database.from('profiles').select('id, email').in('id', ids).order('id'))
  const addresses = new Map<string, string>(people.map((person) => [person.id, person.email]))
  const due: Due[] = matched
    .map((match) => ({ ...match, to: addresses.get(match.alert.user_id) ?? '' }))
    .filter(({ to }) => to)
    // Whoever has waited longest goes first, so a daily limit at Resend never leaves out the same people every time.
    .sort((a, b) => since(a.alert) - since(b.alert))

  /** Moves an alert on just before its email goes, unless another run got to it first or it was turned off a moment ago. */
  async function claim({ alert, jobs }: Due) {
    const mine = table()
      .update({ last_sent: looked, total_sent: (alert.total_sent ?? 0) + 1, matches_count: (alert.matches_count ?? 0) + jobs.length })
      .eq('id', alert.id)
      .not('active', 'is', false)
    const { data, error } = await (alert.last_sent ? mine.eq('last_sent', alert.last_sent) : mine.is('last_sent', null)).select('id')
    if (error) console.error('A job alert could not be claimed:', error.message)
    return !!data?.length
  }

  /** Undoes a claim. An address that Resend refuses isn't tried again until there's something newer. */
  const giveBack = ({ alert }: Due, refused: boolean) => table()
    .update({ total_sent: alert.total_sent ?? 0, matches_count: alert.matches_count ?? 0, ...(!refused && { last_sent: alert.last_sent }) })
    .eq('id', alert.id)
    .eq('last_sent', looked)

  let sent = 0
  let left = due.length
  for (const batch of inGroups(due, BATCH)) {
    if (Date.now() - started > TIME) break
    const claimed: Due[] = []
    for (const group of inGroups(batch, 20)) {
      const mine = await Promise.all(group.map(claim))
      claimed.push(...group.filter((_, index) => mine[index]))
    }
    const outcomes = await sendBatch(await Promise.all(claimed.map(write)), `job-alerts/${randomUUID()}`)
    await Promise.all(claimed.map((item, index) => outcomes[index] !== 'sent' && giveBack(item, outcomes[index] === 'refused')))

    const failed = outcomes.filter((outcome) => outcome === 'failed').length
    sent += outcomes.filter((outcome) => outcome === 'sent').length
    left -= batch.length - failed
    // Nothing is getting through, so the rest wouldn't either.
    if (failed && failed === claimed.length) break
  }

  // The others have looked at these jobs too.
  const waiting = new Set(due.map(({ alert }) => alert.id))
  await Promise.all(inGroups(alerts.filter(({ id }) => !waiting.has(id)), 100).map((group) => table()
    .update({ last_sent: looked })
    .in('id', group.map(({ id }) => id))
    .or(`last_sent.is.null,last_sent.lt.${looked}`)))

  return { sent, left }
}
