import { isUrgent, jobFacts, jobPath, payText, placeText, type Job } from '@/lib/listings'
import { industryLabel } from '@/lib/options'
import { dotted } from '@/lib/text'
import { Action, Copy, EmailLayout, Facts, Listings, SITE, SmallLink } from './Layout'

/** The rest are one tap away, and Gmail cuts long emails short. */
const SHOWN = 10

/** Imported pay is a yearly figure turned into an hourly one. */
const pay = (job: Job) => {
  const amount = payText(job.hourly_rate)
  return amount && job.salaryMin ? `~${amount}` : amount
}
const withCompany = (job: Job) => [job.title, job.company].filter(Boolean).join(' at ')
/** A date, because "today" is wrong by the time some people open this. */
const posted = (job: Job) => (job.created_at ? new Date(job.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' }) : '')

/** A single job is its own subject. More than one goes by the alert's name. */
export function jobAlertSubject(name: string, jobs: Job[]) {
  const subject = jobs.length === 1 ? withCompany(jobs[0]) : `${name}: ${jobs.length} new${/\bjobs?\b/i.test(name) ? '' : ' jobs'}`
  return subject.replace(/\s+/g, ' ')
}

export function JobAlertEmail({ name, jobs, searchUrl, stopUrl }: {
  name: string
  jobs: Job[]
  /** The same search on the site. */
  searchUrl: string
  stopUrl: string
}) {
  const [first] = jobs
  const one = jobs.length === 1
  const more = jobs.length - SHOWN
  return (
    <EmailLayout
      preview={one ? dotted([pay(first), placeText(first), industryLabel(first.industry)]) : jobs.slice(0, 3).map(withCompany).join(', ')}
      title={one ? first.title : `${jobs.length} new jobs`}
      reason={(
        <>
          You’re getting this because your job alert “{name}” is on.
          <br />
          <SmallLink href={stopUrl}>Unsubscribe</SmallLink>{'  ·  '}<SmallLink href={`${SITE}/dashboard?tab=alerts`}>Change your alerts</SmallLink>
        </>
      )}
    >
      <Copy>From your alert “{name}”.</Copy>
      {one ? (
        <Facts rows={[{ label: 'Company', value: first.company }, { label: 'Pay', value: pay(first) }, ...jobFacts(first)].filter(({ value }) => value).map(({ label, value }) => [label, value] as const)} />
      ) : (
        <Listings rows={jobs.slice(0, SHOWN).map((job) => ({
          href: SITE + jobPath(job),
          title: job.title,
          company: job.company,
          pay: pay(job),
          facts: dotted([placeText(job), posted(job), job.isFeatured && 'Featured', isUrgent(job) && 'Urgent']),
        }))} />
      )}
      {more > 0 && <Copy>And {more} more.</Copy>}
      <Action href={one ? SITE + jobPath(first) : searchUrl}>{one ? 'See the job' : 'See them on FieldJobs'}</Action>
    </EmailLayout>
  )
}
