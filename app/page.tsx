'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { Briefcase, ChevronDown, Gift, Mail, MapPin, Search, SlidersHorizontal, Star, X, Zap } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useJobViewTracking } from '@/hooks/useJobViewTracking'
import { JobDescription, cleanJobDescriptionText } from '@/lib/formatJobDescription'

type Job = {
  id: string | number
  title: string
  company?: string
  description?: string
  requirements?: string
  benefits?: string
  region?: string
  location?: string
  hourly_rate?: string | number
  hourlyRate?: string | number
  salary_range?: string
  created_at?: string
  createdAt?: string
  status?: string
  postedDays?: number
  industry?: string
  jobType?: string
  job_type?: string
  classification?: string
  experience_level?: string
  duration?: string
  badges?: string[]
  isFeatured?: boolean
  isUrgent?: boolean
  is_featured?: boolean
  is_urgent?: boolean
  featured_until?: string
  urgent_until?: string
  is_free_job?: boolean
  free_job_expires_at?: string
  isExternal?: boolean
  externalUrl?: string
  source?: string
}

const industries = [
  ['nuclear', 'Nuclear Power'], ['power-generation', 'Power Gen (Fossil)'], ['ogc', 'OG&C'],
  ['offshore', 'Offshore'], ['renewable', 'Renewable'], ['construction', 'Construction'],
  ['aerospace', 'Aerospace'], ['defense', 'Defense'], ['electric-td', 'Electric T&D'],
  ['ai-data-centers', 'AI Data Centers'], ['pulp-paper', 'Pulp & Paper'],
  ['manufacturing', 'Manufacturing'], ['mining', 'Mining'],
] as const

const jobTypes = [
  ['in-house', 'In-house'], ['project-hire', 'Project Hire'], ['1099', '1099 Contract'],
  ['temp-perm', 'Temp-to-Perm'], ['full-time', 'Full Time'], ['part-time', 'Part Time'], ['freelance', 'Freelance'],
] as const

const experienceLevels = [
  ['0-5', '0–5 years'], ['5-10', '5–10 years'], ['10-15', '10–15 years'],
  ['15-20', '15–20 years'], ['20+', '20+ years'],
] as const

// Employer jobs store a years range, aggregated jobs and alerts use named levels.
const experienceRanges: Record<string, string[]> = {
  junior: ['0-5'], intermediate: ['5-10'], senior: ['10-15'], expert: ['15-20', '20+'],
}
const experienceNames = ['junior', 'intermediate', 'senior', 'expert'] as const

function experienceMatches(jobLevel: string | undefined, selected: string) {
  const normalize = (value: string) => experienceRanges[value.toLowerCase()] || [value]
  return !!jobLevel && normalize(jobLevel).some((range) => normalize(selected).includes(range))
}

function experienceName(level: string) {
  return experienceNames.find((name) => name === level || experienceRanges[name].includes(level)) || ''
}

const experienceNameLabels: Record<string, string> = {
  junior: 'Junior (0–5 years)', intermediate: 'Intermediate (5–10 years)',
  senior: 'Senior (10–15 years)', expert: 'Expert (15+ years)',
}

function experienceLabel(level: string | undefined) {
  if (!level) return undefined
  return experienceLevels.find(([value]) => value === level)?.[1] || experienceNameLabels[level.toLowerCase()] || level
}

const industryAliases: Record<string, string> = {
  industrial: 'manufacturing', technical: 'manufacturing', computer: 'manufacturing',
  'power generation': 'power-generation', 'power-gen': 'power-generation',
  'oil & gas': 'ogc', 'oil and gas': 'ogc', petrochem: 'ogc',
  alternative: 'renewable', 'alt energy': 'renewable', 'alt-energy': 'renewable',
}

const pageSize = 10
const primaryButton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-accent-600 px-4 py-2 text-sm font-semibold text-white hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60'
const secondaryButton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-gray-400 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-60'
const field = 'min-h-11 w-full min-w-0 rounded-md border border-gray-400 bg-white px-3 py-2 text-base text-ink'
const label = 'grid min-w-0 gap-1.5 text-sm font-medium text-body'

type JobDialog = 'details' | 'application' | 'alerts' | 'sign-in' | 'alerts-sign-in'
type Feedback = { text: string; error?: boolean }

function getJobType(job: Job) {
  return (job.jobType || job.job_type || '').toLowerCase().replaceAll('_', '-')
}

function getIndustry(job: Job) {
  const industry = (job.industry || '').toLowerCase()
  return industryAliases[industry] || industry
}

function industryLabel(industry: string) {
  return industries.find(([key]) => key === industry)?.[1] || industry
}

function getPostedDays(job: Job) {
  if (typeof job.postedDays === 'number') return Math.max(0, job.postedDays)
  const date = new Date(job.created_at || job.createdAt || '').getTime()
  return Number.isNaN(date) ? null : Math.max(0, Math.floor((Date.now() - date) / 86_400_000))
}

function getPostedText(job: Job) {
  const days = getPostedDays(job)
  if (days === null) return ''
  if (days === 0) return 'Posted today'
  if (days === 1) return 'Posted yesterday'
  if (days < 7) return `Posted ${days} days ago`
  if (days < 30) return `Posted ${Math.floor(days / 7)} wk ago`
  return 'Posted over a month ago'
}

function getPay(job: Job) {
  return job.hourly_rate || job.hourlyRate || job.salary_range
}

function payLabel(job: Job) {
  const pay = getPay(job)
  return typeof pay === 'number' ? `$${pay}/hr` : pay
}

function maxHourlyPay(job: Job) {
  const pay = getPay(job)
  if (typeof pay === 'number') return pay || null
  if (!pay) return null
  const matches = [...pay.replaceAll(',', '').matchAll(/\$?\s*(\d+(?:\.\d+)?)(k)?/gi)]
  if (!matches.length) return null
  const amount = Math.max(...matches.map(([, value, thousands]) => Number(value) * (thousands ? 1000 : 1)))
  const isAnnual = /year|annual|\/yr/i.test(pay) || (!/hour|\/hr/i.test(pay) && amount >= 1000)
  return isAnnual ? amount / 2080 : amount
}

function getFeatureStatus(job: Job) {
  const featured = job.featured_until ? !!job.is_featured && new Date(job.featured_until) > new Date() : job.is_featured
  const urgent = job.urgent_until ? !!job.is_urgent && new Date(job.urgent_until) > new Date() : job.is_urgent
  return {
    featured: !!(featured || job.isFeatured || job.badges?.includes('featured')),
    urgent: !!(urgent || job.isUrgent || job.badges?.includes('urgent')),
    newEmployer: !!(job.is_free_job && job.free_job_expires_at),
  }
}

function ResultsLoading() {
  return <p className="py-8 text-center text-muted" role="status">Loading jobs…</p>
}

function ReadSearchParams({ onChange }: { onChange: (query: string) => void }) {
  const query = useSearchParams().toString()
  useEffect(() => onChange(query), [onChange, query])
  return null
}

export default function HomePage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const [routeQuery, setRouteQuery] = useState('')
  const params = new URLSearchParams(routeQuery)
  const query = params.get('q') || ''
  const alertsRequested = params.get('alerts') === 'true'
  const requestedJobId = params.get('job')
  const userId = user?.id
  const isEmployer = user?.user_metadata?.account_type === 'employer' ||
    user?.app_metadata?.account_type === 'employer' || user?.user_metadata?.accountType === 'employer'
  const [jobs, setJobs] = useState<Job[]>([])
  const [loadingJobs, setLoadingJobs] = useState(true)
  const [jobsFailed, setJobsFailed] = useState(false)
  const [searchInput, setSearchInput] = useState(query)
  const [searchQuery, setSearchQuery] = useState(query)
  const [jobType, setJobType] = useState('')
  const [experience, setExperience] = useState('')
  const [postedDate, setPostedDate] = useState('')
  const [activeIndustries, setActiveIndustries] = useState<string[]>([])
  const [sortBy, setSortBy] = useState('recent')
  const [currentPage, setCurrentPage] = useState(1)
  const [bannerVisible, setBannerVisible] = useState(true)
  const [eligibleUserId, setEligibleUserId] = useState<string>()
  const [savedJobs, setSavedJobs] = useState<string[]>([])
  const [appliedJobs, setAppliedJobs] = useState<string[]>([])
  const [savingJobs, setSavingJobs] = useState<string[]>([])
  const [dialog, setDialog] = useState<JobDialog | null>(null)
  const [selectedJob, setSelectedJob] = useState<Job | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const resultsHeading = useRef<HTMLHeadingElement>(null)
  const alertsButton = useRef<HTMLButtonElement>(null)
  const dialogTitle = useRef<HTMLHeadingElement>(null)
  const dialogOpener = useRef<HTMLElement | null>(null)
  const submittingRef = useRef(false)
  const savesInFlight = useRef(new Set<string>())

  useJobViewTracking(dialog === 'details' ? selectedJob?.id : null, userId)

  async function loadJobs(signal?: AbortSignal) {
    setJobsFailed(false)
    setLoadingJobs(true)
    try {
      const response = await fetch('/api/jobs?limit=100', { signal })
      if (!response.ok) throw new Error('Jobs request failed')
      const data = await response.json()
      const listings: Job[] = data.jobs || data
      setJobs(listings.filter((job) => job.status === 'active' &&
        (!job.is_free_job || !job.free_job_expires_at || new Date(job.free_job_expires_at) > new Date())))
    } catch {
      if (!signal?.aborted) setJobsFailed(true)
    } finally {
      if (!signal?.aborted) setLoadingJobs(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    void loadJobs(controller.signal)
    return () => controller.abort()
  }, [])

  useEffect(() => {
    setSearchInput(query)
    setSearchQuery(query)
    setCurrentPage(1)
  }, [query])

  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()

    async function loadAccountJobs() {
      const [saved, applied] = await Promise.allSettled([
        fetch(`/api/saved-jobs?userId=${userId}`, { signal: controller.signal }),
        fetch(`/api/applied-jobs?userId=${userId}`, { signal: controller.signal }),
      ])
      if (saved.status === 'fulfilled' && saved.value.ok) {
        const data = await saved.value.json()
        if (!controller.signal.aborted) setSavedJobs(data.savedJobs.map((row: { job_id: Job['id'] }) => String(row.job_id)))
      }
      if (applied.status === 'fulfilled' && applied.value.ok) {
        const data = await applied.value.json()
        if (!controller.signal.aborted) setAppliedJobs(data.appliedJobs
          .map((row: { jobs?: { id: Job['id'] } }) => row.jobs?.id)
          .filter((id: Job['id'] | undefined) => id !== undefined).map(String))
      }
    }

    void loadAccountJobs().catch(() => {})
    return () => {
      controller.abort()
      setSavedJobs([])
      setAppliedJobs([])
    }
  }, [userId])

  useEffect(() => {
    if (!userId || !isEmployer) return
    const controller = new AbortController()
    void fetch(`/api/free-job/check-eligibility?userId=${userId}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        if (!controller.signal.aborted && data.success && data.eligible) setEligibleUserId(userId)
      })
      .catch(() => {})
    return () => { controller.abort(); setEligibleUserId(undefined) }
  }, [userId, isEmployer])

  useEffect(() => {
    if (alertsRequested && !authLoading) {
      setDialog(userId ? 'alerts' : 'alerts-sign-in')
    }
  }, [alertsRequested, authLoading, userId])

  useEffect(() => {
    if (!requestedJobId || loadingJobs || jobsFailed) return
    const job = jobs.find(({ id }) => String(id) === requestedJobId)
    if (job) {
      setSelectedJob(job)
      setDialog('details')
    } else {
      setFeedback({ text: 'This job is no longer listed. You can browse other openings below.' })
    }
  }, [requestedJobId, loadingJobs, jobsFailed, jobs])

  useEffect(() => {
    if (dialog) dialogTitle.current?.focus()
  }, [dialog])

  const keywords = searchQuery.trim().toLowerCase()
  const filteredJobs = jobs.filter((job) => {
    const industry = getIndustry(job)
    const dates = getPostedDays(job)
    return (!keywords || [job.title, job.company, job.description].some((part) => part?.toLowerCase().includes(keywords))) &&
      (!jobType || getJobType(job) === jobType) &&
      (!experience || experienceMatches(job.classification || job.experience_level, experience)) &&
      (!postedDate || (dates !== null && dates < Number(postedDate))) &&
      (!activeIndustries.length || activeIndustries.some((key) => key === industry || industry.includes(key)))
  }).sort((first, second) => {
    const a = getFeatureStatus(first)
    const b = getFeatureStatus(second)
    const priority = Number(b.featured) - Number(a.featured) || Number(b.urgent) - Number(a.urgent)
    if (priority) return priority
    if (sortBy === 'salary-high' || sortBy === 'salary-low') {
      const aPay = maxHourlyPay(first)
      const bPay = maxHourlyPay(second)
      if (aPay === null || bPay === null) return Number(aPay === null) - Number(bPay === null)
      return sortBy === 'salary-high' ? bPay - aPay : aPay - bPay
    }
    if (sortBy === 'company') return (first.company || '').localeCompare(second.company || '')
    if (sortBy === 'title') return first.title.localeCompare(second.title)
    return Date.parse(second.created_at || second.createdAt || '') - Date.parse(first.created_at || first.createdAt || '')
  })

  const totalPages = Math.ceil(filteredJobs.length / pageSize)
  const page = Math.min(currentPage, Math.max(totalPages, 1))
  const firstIndex = (page - 1) * pageSize
  const currentJobs = filteredJobs.slice(firstIndex, firstIndex + pageSize)
  const numberedPages = Array.from({ length: Math.min(5, totalPages) }, (_, i) =>
    Math.min(Math.max(page - 2, 1), Math.max(totalPages - 4, 1)) + i)
  const filterCount = activeIndustries.length + [jobType, experience, postedDate].filter(Boolean).length

  function showResults() {
    const heading = resultsHeading.current
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
  }

  function updateQuery(value: string) {
    setSearchQuery(value)
    setCurrentPage(1)
    const url = new URL(window.location.href)
    if (value) url.searchParams.set('q', value)
    else url.searchParams.delete('q')
    window.history.replaceState(null, '', url)
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    updateQuery(searchInput.trim())
    requestAnimationFrame(showResults)
  }

  function clearFilters() {
    setSearchInput('')
    updateQuery('')
    setJobType('')
    setExperience('')
    setPostedDate('')
    setActiveIndustries([])
  }

  function toggleIndustry(industry: string) {
    setActiveIndustries((current) => current.includes(industry)
      ? current.filter((value) => value !== industry) : [...current, industry])
    setCurrentPage(1)
  }

  function openDialog(next: JobDialog, job?: Job) {
    if (!dialog) dialogOpener.current = document.activeElement as HTMLElement | null
    if (job) setSelectedJob(job)
    setDialogError('')
    setFeedback(null)
    setDialog(next)
  }

  function closeDialog() {
    if (submittingRef.current) return
    setDialog(null)
    if (alertsRequested || requestedJobId) {
      const url = new URL(window.location.href)
      url.searchParams.delete('alerts')
      url.searchParams.delete('job')
      window.history.replaceState(null, '', url)
    }
  }

  function moveToPage(next: number) {
    setCurrentPage(next)
    requestAnimationFrame(showResults)
  }

  function postFreeJob() {
    if (!userId) router.push('/auth/signup?redirect=free_job&type=employer')
    else if (isEmployer) router.push('/employer?free_job=true')
  }

  async function toggleSave(job: Job) {
    if (!userId) {
      openDialog('sign-in', job)
      return
    }
    const key = String(job.id)
    if (savesInFlight.current.has(key)) return
    const saved = savedJobs.includes(key)
    const wasInDialog = dialog === 'details'
    savesInFlight.current.add(key)
    setSavingJobs((current) => [...current, key])
    setFeedback(null)
    setDialogError('')
    try {
      const response = saved
        ? await fetch(`/api/saved-jobs?${new URLSearchParams({ userId, jobId: key })}`, { method: 'DELETE' })
        : await fetch('/api/saved-jobs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, jobId: job.id }),
        })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        if (saved || data.error !== 'Job already saved') throw new Error('Could not update saved job')
      }
      setSavedJobs((current) => saved ? current.filter((id) => id !== key) : [...current, key])
      setFeedback({ text: saved ? 'Job removed from saved jobs.' : 'Job saved to your profile.' })
    } catch {
      const message = 'Could not update saved jobs. Please try again.'
      if (wasInDialog) setDialogError(message)
      setFeedback({ text: message, error: true })
    } finally {
      savesInFlight.current.delete(key)
      setSavingJobs((current) => current.filter((id) => id !== key))
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!userId || submittingRef.current) return
    const form = Object.fromEntries(new FormData(event.currentTarget))
    const isApplication = dialog === 'application'
    if (isApplication && !selectedJob) return

    const payload = isApplication && selectedJob ? {
      ...form,
      userId,
      jobId: selectedJob.id,
      isExternal: selectedJob.isExternal || false,
    } : { ...form, userId }

    submittingRef.current = true
    setSubmitting(true)
    setDialogError('')
    try {
      const response = await fetch(isApplication ? '/api/applications' : '/api/job-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json().catch(() => ({}))
      const duplicate = isApplication && response.status === 409
      if (!response.ok && !duplicate) {
        setDialogError(isApplication ? 'Could not submit your application. Please try again.' : 'Could not create your alert. Please try again.')
        return
      }
      if (isApplication && selectedJob) setAppliedJobs((current) => [...current, String(selectedJob.id)])
      setFeedback({ text: duplicate
        ? 'You have already applied. Check your dashboard for updates.'
        : data.message || (isApplication ? 'Application submitted.' : 'Job alert created.') })
      submittingRef.current = false
      closeDialog()
    } catch {
      setDialogError('Could not connect. Please try again.')
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const openAlerts = () => openDialog(userId ? 'alerts' : 'alerts-sign-in')
  const dialogHeading = dialog === 'details' ? selectedJob?.title
    : dialog === 'application' ? 'Apply for this job'
      : dialog === 'alerts' ? 'Create a job alert'
        : dialog === 'alerts-sign-in' ? 'Sign in for job alerts' : 'Sign in to continue'
  const isSignIn = dialog === 'sign-in' || dialog === 'alerts-sign-in'
  const returnParams = new URLSearchParams()
  if (searchQuery) returnParams.set('q', searchQuery)
  if (dialog === 'alerts-sign-in') returnParams.set('alerts', 'true')
  else if (selectedJob) returnParams.set('job', String(selectedJob.id))
  const continuation = returnParams.size ? `?returnTo=${encodeURIComponent(`/?${returnParams}`)}` : ''

  return (
    <div className="bg-surface">
      <Suspense fallback={null}><ReadSearchParams onChange={setRouteQuery} /></Suspense>
      <section className="bg-gray-900 px-4 py-7 text-center text-white sm:px-6 sm:py-14">
        <h1 className="mx-auto max-w-3xl text-3xl text-white sm:text-5xl">Find your next technical opportunity</h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-gray-200 sm:text-base">Explore jobs in energy, construction, aerospace, data centers, and other technical industries.</p>
        <form role="search" aria-label="Job search" onSubmit={search} className="mx-auto mt-5 flex max-w-2xl flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor="job-keywords">Job title, company, or keyword</label>
          <input id="job-keywords" type="search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Job title, company, or keyword" className={`${field} sm:flex-1`} />
          <button type="submit" className={`${primaryButton} shrink-0`}>
            <Search size={17} aria-hidden="true" /> Search jobs
          </button>
        </form>
        <button ref={alertsButton} type="button" disabled={authLoading} onClick={openAlerts} className="mt-2 inline-flex min-h-11 items-center gap-2 rounded px-3 text-sm font-medium text-white underline underline-offset-4 hover:text-brand-200 disabled:opacity-70">
          <Mail size={17} aria-hidden="true" /> Set up job alerts
        </button>
      </section>

      <section aria-labelledby="job-results-title" className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-8">
        <div className="rounded-xl border border-border bg-white p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
            <div>
              <h2 id="job-results-title" ref={resultsHeading} tabIndex={-1} className="scroll-mt-20 rounded text-xl sm:text-2xl">
                <span aria-live="polite">
                  {loadingJobs ? 'Job openings' : jobsFailed ? 'Jobs temporarily unavailable' : `${filteredJobs.length} ${filteredJobs.length === 1 ? 'job' : 'jobs'} found`}
                </span>
              </h2>
              {!loadingJobs && !jobsFailed && filteredJobs.length > 0 && (
                <p className="mt-1 text-sm text-muted">Showing {firstIndex + 1}–{Math.min(firstIndex + pageSize, filteredJobs.length)} of {filteredJobs.length}</p>
              )}
            </div>
            {!loadingJobs && !jobsFailed && filteredJobs.length > 0 && (
              <label className="flex w-full items-center gap-2 text-sm font-medium text-body sm:w-auto">
                <span className="shrink-0">Sort by</span>
                <select className={`${field} sm:w-auto`} value={sortBy} onChange={(event) => { setSortBy(event.target.value); setCurrentPage(1) }}>
                  <option value="recent">Most recent</option>
                  <option value="salary-high">Compensation: high to low</option>
                  <option value="salary-low">Compensation: low to high</option>
                  <option value="company">Company A–Z</option>
                  <option value="title">Job title A–Z</option>
                </select>
              </label>
            )}
          </div>

          <details className="group mt-3 border-t border-border pt-2">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
              <SlidersHorizontal size={17} aria-hidden="true" /> Filters {filterCount > 0 && <span>({filterCount} active)</span>}
              <ChevronDown size={17} aria-hidden="true" className="ml-auto group-open:rotate-180" />
            </summary>
            <div className="grid gap-4 pt-2 sm:grid-cols-3">
              <label className={label}>
                Job type
                <select className={field} value={jobType} onChange={(event) => { setJobType(event.target.value); setCurrentPage(1) }}>
                  <option value="">All types</option>
                  {jobTypes.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </select>
              </label>
              <label className={label}>
                Experience level
                <select className={field} value={experience} onChange={(event) => { setExperience(event.target.value); setCurrentPage(1) }}>
                  <option value="">All experience levels</option>
                  {experienceLevels.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                  <option value="junior">Junior</option><option value="intermediate">Intermediate</option>
                  <option value="senior">Senior</option><option value="expert">Expert</option>
                </select>
              </label>
              <label className={label}>
                Posted date
                <select className={field} value={postedDate} onChange={(event) => { setPostedDate(event.target.value); setCurrentPage(1) }}>
                  <option value="">Any time</option>
                  <option value="1">Last 24 hours</option>
                  <option value="7">Last 7 days</option>
                  <option value="30">Last 30 days</option>
                </select>
              </label>
              <fieldset className="min-w-0 sm:col-span-3">
                <legend className="mb-2 text-sm font-medium">Industry</legend>
                <div className="flex flex-wrap gap-2">
                  {industries.map(([value, name]) => (
                    <button key={value} type="button" aria-pressed={activeIndustries.includes(value)} onClick={() => toggleIndustry(value)} className="min-h-11 rounded-full border border-gray-400 px-3 py-1 text-sm hover:bg-surface-alt aria-pressed:border-brand-700 aria-pressed:bg-brand-50 aria-pressed:font-semibold aria-pressed:text-brand-800">
                      {name}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          </details>

          {(searchQuery || filterCount > 0) && (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-2 text-sm">
              {searchQuery && <span className="min-w-0 [overflow-wrap:anywhere]">Search: <strong>{searchQuery}</strong></span>}
              <button type="button" onClick={clearFilters} className="min-h-11 rounded px-1 font-medium text-brand-700 underline underline-offset-4">Clear search and filters</button>
            </div>
          )}
        </div>

        <div aria-live="polite" aria-atomic="true">
          {feedback && <p className={`mt-4 rounded-md px-4 py-3 text-sm ${feedback.error ? 'bg-red-50 text-red-800' : 'bg-brand-50 text-brand-800'}`}>{feedback.text}</p>}
        </div>

        {loadingJobs ? <ResultsLoading /> : jobsFailed ? (
          <div className="mt-4 rounded-xl border border-border bg-white p-5" role="status">
            <p className="mb-3">We couldn’t load the job listings. Try again in a moment.</p>
            <button type="button" className={secondaryButton} onClick={() => void loadJobs()}>Try again</button>
          </div>
        ) : !filteredJobs.length ? (
          <div className="mt-4 rounded-xl border border-border bg-white p-5">
            <p className="mb-3">{filterCount || searchQuery ? 'Try a different keyword or clear your filters to see more jobs.' : 'There are no active listings right now. Set up an alert for new jobs.'}</p>
            {!authLoading && <button type="button" className={secondaryButton} onClick={openAlerts}>Set up job alerts</button>}
          </div>
        ) : (
          <div className="mt-4 grid gap-4">
            {currentJobs.map((job) => {
              const id = String(job.id)
              const { featured, urgent, newEmployer } = getFeatureStatus(job)
              const saved = savedJobs.includes(id)
              const applied = appliedJobs.includes(id)
              const pay = payLabel(job)
              const location = job.region || job.location
              const type = getJobType(job)
              const description = cleanJobDescriptionText(job.description)
              const posted = getPostedText(job)
              return (
                <article key={id} className={`min-w-0 rounded-xl border p-4 [overflow-wrap:anywhere] sm:p-6 ${featured ? 'border-accent-200 bg-accent-50' : 'border-border bg-white'}`}>
                  {(featured || urgent || newEmployer || !!job.badges?.length) && <div className="mb-2 flex flex-wrap gap-2 text-xs font-semibold">
                    {featured && <span className="inline-flex items-center gap-1 rounded-full bg-accent-200 px-2.5 py-1 text-accent-700"><Star size={12} aria-hidden="true" /> Featured</span>}
                    {urgent && <span className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-2.5 py-1 text-accent-700"><Zap size={12} aria-hidden="true" /> Urgent</span>}
                    {newEmployer && <span className="rounded-full bg-green-50 px-2.5 py-1 text-green-800">New employer</span>}
                    {job.badges?.filter((badge) => badge !== 'featured' && badge !== 'urgent').map((badge) => (
                      <span key={badge} className="rounded-full bg-brand-50 px-2.5 py-1 text-brand-800 capitalize">{badge.replaceAll('-', ' ')}</span>
                    ))}
                  </div>}
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                    <div className="min-w-0">
                      <h3 className="text-lg sm:text-xl"><button type="button" onClick={() => openDialog('details', job)} className="min-h-11 rounded text-left text-brand-800 underline-offset-4 hover:underline">{job.title}</button></h3>
                      <p className="text-sm font-medium text-body">{job.company}{job.isExternal && job.source ? <span className="font-normal text-muted"> · via {job.source}</span> : null}</p>
                    </div>
                    {posted && <p className="text-sm text-muted sm:pt-3">{posted}</p>}
                  </div>
                  <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-body">
                    {pay && <li className="font-semibold">{pay}</li>}
                    {location && <li className="inline-flex items-start gap-1.5"><MapPin size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{location}</li>}
                    {type && <li className="inline-flex items-start gap-1.5"><Briefcase size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{jobTypes.find(([value]) => value === type)?.[1] || type}</li>}
                    {getIndustry(job) && <li>{industryLabel(getIndustry(job))}</li>}
                  </ul>
                  {description && <p className="mt-3 text-sm text-body">{description.length > 200 ? `${description.slice(0, 200).trimEnd()}…` : description}</p>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" className={primaryButton} disabled={applied || authLoading} onClick={() => openDialog(userId ? 'application' : 'sign-in', job)}>{applied ? 'Applied' : 'Apply now'}</button>
                    {!job.isExternal && <button type="button" className={secondaryButton} aria-pressed={saved} disabled={savingJobs.includes(id) || authLoading} onClick={() => void toggleSave(job)}>{saved ? 'Saved' : 'Save job'}</button>}
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {totalPages > 1 && (
          <nav aria-label="Job results pages" className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button type="button" className={secondaryButton} disabled={page === 1} onClick={() => moveToPage(page - 1)}>Previous</button>
            <span className="text-sm text-muted sm:hidden">Page {page} of {totalPages}</span>
            <div className="hidden gap-2 sm:flex">
              {numberedPages.map((number) => <button key={number} type="button" aria-label={`Page ${number}`} aria-current={number === page ? 'page' : undefined} className={number === page ? primaryButton : secondaryButton} onClick={() => moveToPage(number)}>{number}</button>)}
            </div>
            <button type="button" className={secondaryButton} disabled={page === totalPages} onClick={() => moveToPage(page + 1)}>Next</button>
          </nav>
        )}
      </section>

      {bannerVisible && !authLoading && (!userId || eligibleUserId === userId) && (
        <aside aria-label="Employer offer" className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 pb-5 sm:px-6">
          <div className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-brand-200 bg-brand-50 p-3 text-sm text-brand-900">
            <Gift size={17} aria-hidden="true" />
            <p className="min-w-0 flex-[1_1_12rem]">Employers can post their first job free for 90 days. No credit card required.</p>
            <button type="button" className="min-h-11 rounded px-2 font-semibold underline underline-offset-4" onClick={postFreeJob}>Post a free job</button>
            <button type="button" className="grid size-11 place-items-center rounded hover:bg-brand-100" onClick={() => setBannerVisible(false)} aria-label="Dismiss employer offer"><X size={20} aria-hidden="true" /></button>
          </div>
        </aside>
      )}

      <Dialog.Root open={dialog !== null} onOpenChange={(open) => { if (!open) closeDialog() }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-gray-950/55" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed top-1/2 left-1/2 z-[61] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl -translate-1/2 overflow-y-auto overscroll-contain rounded-xl bg-white shadow-xl"
            onOpenAutoFocus={(event) => { event.preventDefault(); dialogTitle.current?.focus() }}
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              const opener = dialogOpener.current
              if (opener?.isConnected && !opener.matches(':disabled')) opener.focus({ preventScroll: true })
              else (alertsButton.current || resultsHeading.current)?.focus({ preventScroll: true })
              dialogOpener.current = null
            }}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-white p-4 sm:px-6">
              <Dialog.Title ref={dialogTitle} tabIndex={-1} className="self-center text-xl [overflow-wrap:anywhere]">{dialogHeading}</Dialog.Title>
              <Dialog.Close className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-surface-alt disabled:opacity-50" disabled={submitting} aria-label="Close dialog"><X size={21} aria-hidden="true" /></Dialog.Close>
            </div>
            <div className="p-4 [overflow-wrap:anywhere] sm:p-6">
              {isSignIn && (
                <>
                  <p className="mb-4 text-body">{dialog === 'alerts-sign-in' ? 'Sign in or create an account to receive email alerts for matching jobs.' : 'Sign in or create an account to save jobs and apply.'}</p>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/auth/login${continuation}`} className={primaryButton}>Log in</Link>
                    <Link href={`/auth/signup${continuation}`} className={secondaryButton}>Create account</Link>
                  </div>
                </>
              )}

              {dialog === 'details' && selectedJob && (
                <>
                  <dl className="grid gap-3 rounded-md bg-surface p-4 text-sm sm:grid-cols-2">
                    {[
                      ['Company', selectedJob.company], ['Location', selectedJob.region || selectedJob.location],
                      ['Industry', industryLabel(getIndustry(selectedJob))], ['Compensation', payLabel(selectedJob)],
                      ['Duration', selectedJob.duration],
                      ['Job type', jobTypes.find(([value]) => value === getJobType(selectedJob))?.[1] || getJobType(selectedJob)],
                      ['Experience', experienceLabel(selectedJob.classification || selectedJob.experience_level)],
                      ['Date posted', getPostedText(selectedJob).replace(/^Posted /, '')],
                    ].filter(([, value]) => value).map(([name, value]) => (
                      <div key={name}><dt className="font-semibold">{name}</dt><dd className="text-body">{value}</dd></div>
                    ))}
                  </dl>
                  {[[ 'Job description', selectedJob.description ], [ 'Requirements', selectedJob.requirements ], [ 'Benefits', selectedJob.benefits ]].map(([name, value]) => value && (
                    <section key={name} className="mt-5"><h3 className="mb-2 text-lg">{name}</h3><JobDescription text={value} className="text-body" /></section>
                  ))}
                  <div aria-live="polite" className="mt-3 text-sm text-brand-800">{feedback && !feedback.error ? feedback.text : ''}</div>
                  {dialogError && <p role="alert" className="mt-2 rounded-md bg-red-50 p-3 text-sm text-red-800">{dialogError}</p>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" className={primaryButton} disabled={appliedJobs.includes(String(selectedJob.id)) || authLoading} onClick={() => openDialog(userId ? 'application' : 'sign-in')}>{appliedJobs.includes(String(selectedJob.id)) ? 'Applied' : 'Apply now'}</button>
                    {!selectedJob.isExternal && <button type="button" className={secondaryButton} disabled={savingJobs.includes(String(selectedJob.id)) || authLoading} aria-pressed={savedJobs.includes(String(selectedJob.id))} onClick={() => void toggleSave(selectedJob)}>{savedJobs.includes(String(selectedJob.id)) ? 'Saved' : 'Save job'}</button>}
                  </div>
                </>
              )}

              {dialog === 'application' && selectedJob && (
                <form onSubmit={submit} className="grid gap-4">
                  <p className="rounded-md bg-surface p-3"><strong>{selectedJob.title}</strong><br />{selectedJob.company}</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={label}>First name<input className={field} name="firstName" autoComplete="given-name" required /></label>
                    <label className={label}>Last name<input className={field} name="lastName" autoComplete="family-name" required /></label>
                  </div>
                  <label className={label}>Email<input className={field} type="email" name="email" autoComplete="email" defaultValue={user?.email || ''} required /></label>
                  <label className={label}>Phone<input className={field} type="tel" name="phone" autoComplete="tel" required /></label>
                  <label className={label}>Experience level
                    <select className={field} name="classification" required defaultValue="">
                      <option value="">Select an experience level</option>
                      {experienceLevels.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                    </select>
                  </label>
                  <p className="rounded-md bg-surface p-3 text-sm">If your profile has a résumé, it will be attached. <Link href="/dashboard?tab=profile" className="text-brand-700 underline">Manage your résumé</Link>.</p>
                  {dialogError && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{dialogError}</p>}
                  <button type="submit" disabled={submitting} className={`${primaryButton} justify-self-start`}>{submitting ? 'Submitting…' : 'Submit application'}</button>
                </form>
              )}

              {dialog === 'alerts' && (
                <form onSubmit={submit} className="grid gap-4">
                  <p className="text-sm text-body">Receive email updates when new jobs match your preferences.</p>
                  <label className={label}>Alert name<input className={field} name="name" placeholder="e.g. Field technician jobs" required /></label>
                  <label className={label}>Keywords<input className={field} name="keywords" defaultValue={searchQuery} placeholder="e.g. technician" /></label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={label}>Region
                      <select className={field} name="region"><option value="">Any region</option><option value="northeast">Northeast US</option><option value="southeast">Southeast US</option><option value="midwest">Midwest US</option><option value="southwest">Southwest US</option><option value="west">West US</option></select>
                    </label>
                    <label className={label}>Industry
                      <select className={field} name="industry" defaultValue={activeIndustries.length === 1 ? activeIndustries[0] : ''}>
                        <option value="">Any industry</option>
                        {industries.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                      </select>
                    </label>
                    <label className={label}>Experience level
                      <select className={field} name="classification" defaultValue={experienceName(experience)}>
                        <option value="">Any level</option><option value="junior">Junior</option><option value="intermediate">Intermediate</option><option value="senior">Senior</option><option value="expert">Expert</option>
                      </select>
                    </label>
                    <label className={label}>Frequency
                      <select className={field} name="frequency" required><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="immediate">Immediately</option></select>
                    </label>
                  </div>
                  {dialogError && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{dialogError}</p>}
                  <button type="submit" disabled={submitting} className={`${primaryButton} justify-self-start`}>{submitting ? 'Creating…' : 'Create alert'}</button>
                </form>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
