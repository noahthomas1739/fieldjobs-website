import { isOpen, type Job } from './listings'
import type { PlanId } from './plans'

export type Applicant = {
  id: number | string
  job_id: number | string
  first_name?: string | null
  last_name?: string | null
  email?: string | null
  phone?: string | null
  classification?: string | null
  resume_url?: string | null
  status?: string | null
  applied_at?: string | null
  created_at?: string | null
  jobs?: { id: number | string; title: string; company?: string; status?: string } | null
}

export type Subscription = {
  plan_type: string
  status: string
  cancelled_at?: string | null
  current_period_start?: string | null
  current_period_end?: string | null
}

/** The last payment failed and Stripe is still retrying it. The plan can't publish until it goes through. */
export const isOverdue = (subscription: { status?: string | null } | null | undefined) => subscription?.status === 'past_due' || subscription?.status === 'unpaid'

export type Account = {
  subscription: Subscription | null
  /** Résumé credits: this month's plus any bought. */
  credits: number
  plan_type: string
  /** Includes single posts that have been paid for. */
  active_jobs_limit: number
}

export type Analytics = {
  totalViews: number
  totalApplications: number
  jobDetails: { jobId: number | string; jobTitle: string; ended: boolean; views: number; applications: number }[]
  daily: { date: string; views: number; applications: number }[]
}

/** The parts of an employer's profile that describe their company. */
export type Company = {
  company_name?: string | null
  website?: string | null
  location?: string | null
  industries?: string[] | null
  first_name?: string | null
  last_name?: string | null
  phone?: string | null
  linkedin_url?: string | null
}

const UNLIMITED = 999_999
export const isUnlimited = (limit: number) => limit >= UNLIMITED

const DAY = 86_400_000

const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0)

/** Calendar days until a post ends: 0 if that is today, negative once it has ended, null when it has no end date. */
export function daysLeft(job: Job, now = Date.now()) {
  if (job.status === 'expired') return -1
  const time = job.expiresAt ? new Date(job.expiresAt).getTime() : NaN
  if (Number.isNaN(time)) return null
  // Rounded, because a day is 23 or 25 hours long when the clocks change.
  return time < now ? -1 : Math.round((midnight(time) - midnight(now)) / DAY)
}

export function endsText(job: Job) {
  const days = daysLeft(job)
  if (days === null) return 'No end date'
  if (days < 0) return 'Ended'
  return days === 0 ? 'Ends today' : days === 1 ? '1 day left' : `${days} days left`
}

export const hasEnded = (job: Job) => (daysLeft(job) ?? 0) < 0

/** Out of search with time still left. The old site had a pause button, and these can be put back. */
export const isPaused = (job: Job) => !isOpen(job) && !hasEnded(job)

export const nameOf = (person: Pick<Applicant, 'first_name' | 'last_name' | 'email'>) =>
  [person.first_name, person.last_name].filter(Boolean).join(' ').trim() || person.email || 'Applicant'

export const appliedAt = (applicant: Applicant) => applicant.applied_at || applicant.created_at || ''

/** Plans still on sale can be switched between. Older ones are changed by support. */
export const isCurrentPlan = (type: string | null | undefined): type is PlanId => type === 'enterprise' || type === 'unlimited'
