import { payParts, type Job } from './listings'
import { toIndustryId, toRegionId } from './options'

/** A job post in progress. Kept in this browser so it survives sign-up, a reload or a closed tab. */
export type JobDraft = {
  title: string
  company: string
  industry: string
  jobType: string
  region: string
  hourlyRate: string
  duration: string
  startDate: string
  classification: string
  description: string
  requirements: string
  benefits: string
}

export const emptyDraft: JobDraft = {
  title: '', company: '', industry: '', jobType: 'project-hire', region: '', hourlyRate: '', duration: '',
  startDate: '', classification: '', description: '', requirements: '', benefits: '',
}

const KEY = 'fieldjobs:job-draft'

export function readDraft(): JobDraft | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<JobDraft> | null
    return saved && typeof saved === 'object' ? { ...emptyDraft, ...saved } : null
  } catch {
    return null
  }
}

/** The job type and company fill themselves in, so on their own they are not worth keeping. */
export const isStarted = (draft: Partial<JobDraft>) =>
  Object.entries(draft).some(([key, value]) => key !== 'jobType' && key !== 'company' && value.trim())

export function writeDraft(draft: Partial<JobDraft>) {
  try {
    if (isStarted(draft)) localStorage.setItem(KEY, JSON.stringify(draft))
    else localStorage.removeItem(KEY)
  } catch {
    // Storage is full or off. The form still works, it just won't be remembered.
  }
}

export function clearDraft() {
  try { localStorage.removeItem(KEY) } catch {}
}

/** An existing post, ready to edit or to start a new one from. */
export function draftFrom(job: Job): JobDraft {
  const pay = payParts(job.hourly_rate)
  return {
    title: job.title,
    company: job.company ?? '',
    industry: toIndustryId(job.industry) ?? job.industry ?? '',
    jobType: job.jobType || 'project-hire',
    region: toRegionId(job.region) ?? job.region ?? '',
    // The form draws its own dollar sign and "an hour", so plain hourly pay is shown without them.
    hourlyRate: pay?.unit ? pay.amount.replace(/^\$/, '') : String(job.hourly_rate ?? ''),
    duration: job.duration ?? '',
    startDate: job.start_date?.slice(0, 10) ?? '',
    classification: job.classification ?? '',
    description: job.description ?? '',
    requirements: job.requirements ?? '',
    benefits: job.benefits ?? '',
  }
}

/** What the server stores. Hourly pay is written one way, so every listing reads alike. */
export function toJobData(draft: JobDraft) {
  const pay = payParts(draft.hourlyRate)
  return { ...draft, title: draft.title.trim(), company: draft.company.trim(), hourlyRate: pay?.unit ? `${pay.amount}/hr` : draft.hourlyRate.trim() }
}

/** The draft as a listing, for previews. */
export function listingFrom(draft: JobDraft): Job {
  return {
    ...draft,
    id: 'draft',
    hourly_rate: draft.hourlyRate,
    start_date: draft.startDate || null,
    created_at: new Date().toISOString(),
    status: 'active',
  }
}
