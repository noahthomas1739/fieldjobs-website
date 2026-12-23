'use client'

import type { User } from '@supabase/supabase-js'
import { BarChart3, BriefcaseBusiness, Building2, CreditCard, FileSearch, LayoutDashboard, UsersRound } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { DashboardSkeleton, SectionHeader, SectionSkeleton, Shell, type Section } from '@/components/dashboard/Shell'
import { Button, ButtonLink } from '@/components/ui/Button'
import { useConfirm } from '@/components/ui/Confirm'
import { EmptyState, Initials, Panel, Skeleton } from '@/components/ui/Display'
import { onDemand, Opening, usePreload } from '@/components/ui/onDemand'
import { toast } from '@/components/ui/Toast'
import { useArrival } from '@/hooks/useArrival'
import { useAuth } from '@/hooks/useAuth'
import { useBillingPortal } from '@/hooks/useBillingPortal'
import { useCheckout } from '@/hooks/useCheckout'
import { useResource } from '@/hooks/useResource'
import { accountTypeOf } from '@/lib/account'
import { hasEnded, isOverdue, isUnlimited, type Account, type Analytics as Numbers, type Applicant, type Company } from '@/lib/employer'
import { errorText, request } from '@/lib/http'
import { draftFrom, isStarted, readDraft, writeDraft } from '@/lib/job-draft'
import type { Job } from '@/lib/listings'
import { planName, POST_DAYS, type JobFeature } from '@/lib/plans'
import { stageOf } from '@/lib/stages'
import { longDate } from '@/lib/text'
import { goToTab } from '@/lib/url'
import type { Allowance } from './JobComposer'
import type { JobCounts } from './Jobs'
import { Overview } from './Overview'
import { useApplicants } from './useApplicants'

// Only the overview comes with the page. The rest follows as soon as it's up.
const Jobs = onDemand(() => import('./Jobs').then((module) => module.Jobs), SectionSkeleton)
const JobComposer = onDemand(() => import('./JobComposer').then((module) => module.JobComposer), SectionSkeleton)
const Published = onDemand(() => import('./JobComposer').then((module) => module.Published), SectionSkeleton)
const Applicants = onDemand(() => import('./Applicants').then((module) => module.Applicants), SectionSkeleton)
const ResumeSearch = onDemand(() => import('./ResumeSearch').then((module) => module.ResumeSearch), SectionSkeleton)
const Analytics = onDemand(() => import('./Analytics').then((module) => module.Analytics), SectionSkeleton)
const Billing = onDemand(() => import('./Billing').then((module) => module.Billing), SectionSkeleton)
const CompanyProfile = onDemand(() => import('./CompanyProfile').then((module) => module.CompanyProfile), SectionSkeleton)
const laterSections = [Jobs, JobComposer, Published, Applicants, ResumeSearch, Analytics, Billing, CompanyProfile]

const BoostDialog = onDemand(() => import('./PurchaseDialogs').then((module) => module.BoostDialog), ({ boost }) => boost && <Opening />)
const CreditsDialog = onDemand(() => import('./PurchaseDialogs').then((module) => module.CreditsDialog), ({ open }) => open && <Opening />)
const PublishDialog = onDemand(() => import('./PurchaseDialogs').then((module) => module.PublishDialog), ({ open }) => open && <Opening />)

type SectionId = 'overview' | 'jobs' | 'applications' | 'resume-search' | 'analytics' | 'billing' | 'profile'
const sectionIds: readonly SectionId[] = ['overview', 'jobs', 'applications', 'resume-search', 'analytics', 'billing', 'profile']

function sectionFrom(tab: string | null): SectionId {
  // Stripe's billing page sends people back to "subscription".
  if (tab === 'subscription') return 'billing'
  return sectionIds.find((id) => id === tab) ?? 'overview'
}

const goTo: (section: SectionId, extra?: Record<string, string>, mode?: 'push' | 'replace') => void = goToTab
const compose = (edit?: Job['id'], mode?: 'replace') => goTo('jobs', edit === undefined ? { new: '1' } : { edit: String(edit) }, mode)
const openApplicant = (applicant: Applicant) => goTo('applications', { applicant: String(applicant.id) })

const startedDraft = () => {
  const draft = readDraft()
  return draft && isStarted(draft) ? draft : null
}

/** Everything Stripe, an email or an older link can put in the address bar on the way here. */
const ARRIVALS = [
  'action', 'free_job', 'payment_success', 'payment_canceled', 'success', 'plan', 'canceled', 'credits_purchased', 'type',
  'addon_canceled', 'session_id', 'feature_success', 'feature_cancelled', 'featured_added', 'urgent_added', 'job_id',
]

function Desk({ user }: { user: User }) {
  const params = useSearchParams()
  const userId = user.id
  const section = sectionFrom(params.get('tab'))

  const posts = useResource<{ jobs: Job[] }>(`/api/jobs?userId=${userId}&limit=500`)
  const plan = useResource<Account>(`/api/subscription-status?userId=${userId}`)
  const offer = useResource<{ eligible: boolean }>(`/api/free-job/check-eligibility?userId=${userId}`)
  const numbers = useResource<{ analytics: Numbers }>(`/api/job-analytics?userId=${userId}`)
  const profile = useResource<{ profile: Company | null }>(`/api/profile?userId=${userId}`)
  const prompts = useResource<{ prompts: { id: string | number; prompt_type: string; jobs?: { title?: string } | null }[] }>(`/api/free-job/upgrade-prompts?userId=${userId}`, { every: 60_000 })
  const people = useApplicants(userId, openApplicant)
  const confirm = useConfirm()
  const checkout = useCheckout(userId)
  const portal = useBillingPortal(userId)

  const [published, setPublished] = useState<{ job: Job; free: boolean } | null>(null)
  const [boost, setBoost] = useState<{ job: Job; feature: JobFeature } | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [buyingCredits, setBuyingCredits] = useState(false)
  const [upgrading, setUpgrading] = useState(false)

  const jobs = useMemo(() => posts.data?.jobs ?? [], [posts.data])
  const account = plan.data
  const companyName = profile.data?.profile?.company_name || user.user_metadata?.signup_profile?.company_name || user.user_metadata?.company_name || ''

  const refresh = useCallback(async () => {
    await Promise.all([posts.reload(), plan.reload(), numbers.reload()])
  }, [posts.reload, plan.reload, numbers.reload])

  const counts = useMemo<JobCounts | null>(() => {
    if (people.loading || numbers.loading) return null
    const totals: JobCounts = new Map(jobs.map((job) => [String(job.id), { views: job.views ?? 0, applicants: 0, fresh: 0 }]))
    for (const { jobId, views } of numbers.data?.analytics.jobDetails ?? []) {
      const entry = totals.get(String(jobId))
      if (entry) entry.views = views
    }
    for (const applicant of people.applicants) {
      const entry = totals.get(String(applicant.job_id))
      if (!entry) continue
      entry.applicants += 1
      if (stageOf(applicant.status) === 'submitted') entry.fresh += 1
    }
    return totals
  }, [jobs, numbers.data, numbers.loading, people.applicants, people.loading])

  // The server has the last word on publishing. This only shapes what the page says beforehand.
  const used = jobs.filter((job) => !job.isFreeJob && !hasEnded(job)).length
  const limit = account?.active_jobs_limit ?? 0
  const overdue = isOverdue(account?.subscription)
  const planned = !!account?.subscription && !overdue
  // Follows the post, so a renewal made in the dialog shows there.
  const boosting = useMemo(() => boost && { ...boost, job: jobs.find(({ id }) => id === boost.job.id) ?? boost.job }, [boost, jobs])
  const allowance: Allowance = offer.data?.eligible ? { kind: 'free' }
    : !account || isUnlimited(limit) ? { kind: 'open', left: Infinity }
    : limit > used ? { kind: 'open', left: limit - used }
    : overdue ? { kind: 'overdue' }
    : limit > 0 ? { kind: 'full', limit } : { kind: 'none' }

  const editId = params.get('edit')
  const composing = section === 'jobs' && (!!editId || params.has('new'))
  const editing = editId ? jobs.find((job) => String(job.id) === editId) : undefined
  const celebrating = section === 'jobs' && !composing ? published : null
  useEffect(() => { if (section !== 'jobs' || composing) setPublished(null) }, [section, composing])
  useEffect(() => { if (section !== 'billing') setUpgrading(false) }, [section])

  useArrival(ARRIVALS, (found) => {
    if (found.action === 'post-free-job' || found.free_job === 'true') return compose(undefined, 'replace')
    const draft = startedDraft()
    const resume = () => { if (draft) compose(undefined, 'replace') }

    if ('payment_canceled' in found || 'canceled' in found || 'addon_canceled' in found || 'feature_cancelled' in found) {
      toast('Checkout closed', { tone: 'info', detail: 'Nothing was charged.' })
      if ('payment_canceled' in found || 'canceled' in found) resume()
      return
    }
    if ('payment_success' in found) {
      toast('Payment received', { detail: draft ? 'Your draft is ready to publish.' : 'You have a post to publish.' })
      if (draft) resume()
      else compose(undefined, 'replace')
    } else if ('success' in found) {
      toast(found.plan ? `You’re on ${planName(found.plan)}` : 'Your plan is ready', { detail: draft ? 'Your draft is ready to publish.' : 'Your posts and credits are ready to use.' })
      resume()
    } else if ('credits_purchased' in found) {
      toast('Credits added', { detail: 'Use one to see someone’s contact details.' })
      goTo('resume-search', {}, 'replace')
    } else if ('feature_success' in found || 'featured_added' in found || 'urgent_added' in found) {
      toast('Your post stands out now', { detail: 'It can take a minute to show in search.' })
      goTo('jobs', {}, 'replace')
    } else return
    // Stripe tells our server separately, so give that a few seconds to land.
    for (const wait of [1500, 4000, 9000]) setTimeout(() => void refresh(), wait)
  })

  /** Renewing starts a post's 60 days again. Resuming lifts a pause from the old site. */
  async function putBack(job: Job, action: 'renew' | 'resume') {
    try {
      await request('/api/jobs/edit', { method: 'PATCH', body: { jobId: job.id, userId, action } })
      toast(action === 'renew' ? `Renewed for ${POST_DAYS} days` : 'Back in search', { detail: job.title })
      await refresh()
    } catch (error) {
      toast(action === 'renew' ? 'Couldn’t renew that post' : 'Couldn’t put that post back', { tone: 'error', detail: errorText(error) })
    }
  }

  /** Starts a new post from an earlier one. */
  async function repost(job: Job) {
    const draft = startedDraft()
    if (draft && !await confirm({
      title: 'Replace your draft?',
      body: `You have an unfinished post${draft.title ? `, “${draft.title}”` : ''}. Starting from “${job.title}” replaces it.`,
      action: 'Replace it',
    })) return
    writeDraft({ ...draftFrom(job), startDate: '' })
    compose()
  }

  const prompt = prompts.data?.prompts.find(({ prompt_type }) => prompt_type === 'first_application')
  function dismissPrompt(id: string | number) {
    prompts.change((current) => ({ ...current, prompts: current.prompts.filter((item) => item.id !== id) }))
    request('/api/free-job/upgrade-prompts', { body: { promptId: id, action: 'dismiss' } }).catch(() => {})
  }

  const fresh = people.applicants.filter(({ status }) => stageOf(status) === 'submitted').length
  const sections: Section<SectionId>[] = [
    { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
    { id: 'jobs', label: 'Job posts', Icon: BriefcaseBusiness, count: jobs.filter((job) => !hasEnded(job)).length },
    { id: 'applications', label: 'Applicants', Icon: UsersRound, count: fresh || people.applicants.length, waiting: fresh > 0 },
    { id: 'resume-search', label: 'Résumé search', Icon: FileSearch },
    { id: 'analytics', label: 'Analytics', Icon: BarChart3 },
    { id: 'billing', label: 'Billing', Icon: CreditCard },
    { id: 'profile', label: 'Company', Icon: Building2 },
  ]

  function content() {
    if (section === 'applications') {
      return <Applicants applicants={people.applicants} loading={people.loading} error={people.error} params={params} hasPosts={jobs.length > 0} onStage={people.setStage} onRetry={() => void people.reload()} onCompose={() => compose()} />
    }
    if (section === 'resume-search') {
      return <ResumeSearch userId={userId} params={params} credits={account?.credits ?? null} creditsFailed={!!plan.error} onCredits={(credits) => plan.change((current) => ({ ...current, credits }))} onBuy={() => setBuyingCredits(true)} />
    }
    if (section === 'analytics') {
      return <Analytics data={numbers.data?.analytics ?? null} loading={numbers.loading} error={numbers.error} onRetry={() => void numbers.reload()} onApplicants={(job) => goTo('applications', { job: String(job) })} onCompose={() => compose()} />
    }
    if (section === 'billing') {
      return <Billing userId={userId} account={account} error={plan.error} livePosts={used} checkout={checkout} onReload={plan.reload} onJobs={() => goTo('jobs')} upgradeOpen={upgrading} />
    }
    if (section === 'profile') {
      return <CompanyProfile userId={userId} email={user.email} company={profile.data?.profile ?? null} fallbackName={companyName} loading={!profile.fresh && !profile.error} error={profile.error} onRetry={() => void profile.reload()} onSaved={(company) => profile.change(() => ({ profile: company }))} />
    }

    // The rest of the sections are about posts, so they wait for them.
    if (posts.loading || (editId ? !posts.fresh && !posts.error : composing && (profile.loading || offer.loading))) return <SectionSkeleton />
    if (!posts.data) {
      return <Panel as="div"><h1 id="section-title" tabIndex={-1} className="sr-only">Dashboard</h1><EmptyState industry="electric-td" title="We couldn’t load your posts" action={<Button onClick={() => void posts.reload()}>Try again</Button>}>{posts.error}</EmptyState></Panel>
    }
    if (section === 'overview') {
      return (
        <Overview
          companyName={companyName} jobs={jobs} counts={counts} people={people} analytics={numbers.data?.analytics ?? null} account={account} used={used} allowance={allowance} draft={startedDraft()}
          prompt={prompt ? { id: prompt.id, title: prompt.jobs?.title ?? 'Your free post' } : null}
          onSection={goTo} onCompose={(edit) => compose(edit)} onApplicants={(job) => goTo('applications', { job: String(job.id) })} onApplicant={openApplicant}
          onBoost={(job) => setBoost({ job, feature: 'featured' })} onRenew={(job) => putBack(job, 'renew')} onResume={(job) => putBack(job, 'resume')} onRepost={(job) => void repost(job)} onDismissPrompt={dismissPrompt}
        />
      )
    }
    if (composing && editing && hasEnded(editing)) {
      return <><SectionHeader title="Edit post" /><Panel as="div" className="mt-6"><EmptyState title={`${editing.title} has ended`} action={<><Button onClick={() => void repost(editing)}>Post it again</Button><Button variant="outline" onClick={() => goTo('jobs')}>Go to your job posts</Button></>}>It left search on {longDate(editing.expiresAt)}. You can start a new post from it, with everything filled in.</EmptyState></Panel></>
    }
    if (composing && editId && !editing) {
      return <><SectionHeader title="Edit post" /><Panel as="div" className="mt-6"><EmptyState title="That post isn’t here anymore" action={<Button onClick={() => goTo('jobs')}>Go to your job posts</Button>}>It may have been taken down.</EmptyState></Panel></>
    }
    if (composing) {
      return (
        <JobComposer
          key={editId ?? 'new'}
          userId={userId} job={editing} companyName={companyName} allowance={allowance}
          onClose={() => goTo('jobs')}
          onSaved={() => { goTo('jobs'); void refresh() }}
          onNeedsPlan={() => setPublishing(true)}
          onPublished={(job, free) => {
            if (free) offer.change(() => ({ eligible: false }))
            goTo('jobs', {}, 'replace')
            setPublished({ job, free })
            void refresh()
          }}
        />
      )
    }
    if (celebrating) {
      return <Published job={celebrating.job} free={celebrating.free} onBoost={(feature) => setBoost({ job: celebrating.job, feature })} onAnother={() => compose()} onClose={() => { setPublished(null); goTo('jobs') }} />
    }
    return <Jobs jobs={jobs} counts={counts} planned={planned} free={allowance.kind === 'free'} onCompose={(edit) => compose(edit)} onApplicants={(job) => goTo('applications', { job: String(job.id) })} onBoost={(job) => setBoost({ job, feature: job.isFeatured ? 'urgent' : 'featured' })} onRenew={(job) => putBack(job, 'renew')} onResume={(job) => putBack(job, 'resume')} onRepost={(job) => void repost(job)} onChanged={() => void refresh()} />
  }

  return (
    <>
      <Shell<SectionId>
        label="Employer dashboard"
        sections={sections}
        current={section}
        view={composing ? `compose-${editId ?? 'new'}` : celebrating ? 'published' : section}
        onSelect={(next) => goTo(next)}
        identity={(
          <div className="flex items-center gap-3 px-1">
            <Initials name={companyName || user.email || ''} />
            <div className="min-w-0">
              {profile.loading && !companyName ? <Skeleton className="h-5 w-28" /> : <p className="line-clamp-2 leading-snug font-semibold text-ink wrap-anywhere">{companyName || 'Your company'}</p>}
              <p className="type-label truncate text-sm text-mute">{account ? (account.subscription ? planName(account.plan_type) : 'Employer') : ' '}</p>
            </div>
          </div>
        )}
      >
        {content()}
      </Shell>

      <BoostDialog boost={boosting} planned={planned} onRenew={(job) => putBack(job, 'renew')} onClose={() => setBoost(null)} checkout={checkout} />
      <CreditsDialog open={buyingCredits} onClose={() => setBuyingCredits(false)} checkout={checkout} />
      <PublishDialog open={publishing} onClose={() => setPublishing(false)} checkout={checkout} plan={account?.subscription ? account.plan_type : null} overdue={overdue} onUpgrade={() => { setPublishing(false); setUpgrading(true); goTo('billing') }} onFix={() => void portal.open()} fixing={portal.opening} />
    </>
  )
}

export function EmployerDashboard() {
  const { user, loading } = useAuth()
  const router = useRouter()
  usePreload(laterSections)

  useEffect(() => {
    if (!loading && !user) router.replace(`/auth/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`)
  }, [loading, user, router])

  if (!user) return <DashboardSkeleton />
  if (accountTypeOf(user) === 'job_seeker') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:py-20">
        <Panel as="div">
          <h1 className="sr-only">Employer dashboard</h1>
          <EmptyState title="This side is for employers" action={<><ButtonLink href="/dashboard">Go to your dashboard</ButtonLink><ButtonLink href="/" variant="outline">Find jobs</ButtonLink></>}>
            You’re signed in as a job seeker. To post jobs, set up a separate employer account with a different email.
          </EmptyState>
        </Panel>
      </div>
    )
  }
  return <Desk key={user.id} user={user} />
}
