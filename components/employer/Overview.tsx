'use client'

import { ArrowRight, CalendarClock, CalendarX2, ChevronRight, CirclePause, CreditCard, FilePenLine, MessageSquareOff, PartyPopper, Plus, X, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Horizon } from '@/components/brand/Horizon'
import { SectionHeader } from '@/components/dashboard/Shell'
import { JobSummary } from '@/components/jobs/JobRow'
import { copyJobLink } from '@/components/jobs/share'
import { ActionButton } from '@/components/ui/ActionButton'
import { Button, buttonClass, textLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Badge, EmptyState, Initials, Meter, Panel, Skeleton } from '@/components/ui/Display'
import { appliedAt, daysLeft, hasEnded, isOverdue, isPaused, isUnlimited, nameOf, type Account, type Analytics, type Applicant } from '@/lib/employer'
import { listingFrom, type JobDraft } from '@/lib/job-draft'
import { agoText, isOpen, isUrgent, postedDays, type Job } from '@/lib/listings'
import { toIndustryId } from '@/lib/options'
import { FREE_POST_DAYS, planName, POST_DAYS } from '@/lib/plans'
import { stage, stageOf } from '@/lib/stages'
import { longDate, plural } from '@/lib/text'
import type { Allowance } from './JobComposer'
import type { JobCounts } from './Jobs'
import { Site } from './Site'

type Task = { id: string; Icon: LucideIcon; title: ReactNode; detail: ReactNode; action: string; onAction: () => void | Promise<void>; onDismiss?: () => void }

function Tasks({ tasks }: { tasks: Task[] }) {
  return (
    <Panel aria-labelledby="tasks-title">
      <h2 id="tasks-title" className="type-heading px-5 pt-5 text-lg sm:px-6">Worth a look</h2>
      <ul className="mt-2 divide-y divide-hair">
        {tasks.map(({ id, Icon, title, detail, action, onAction, onDismiss }) => (
          <li key={id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 px-5 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-6">
            <span aria-hidden="true" className="grid size-10 place-items-center self-start rounded-lg bg-brand-50 text-brand-700"><Icon size={19} /></span>
            <div className="min-w-0">
              <p className="font-medium text-ink wrap-anywhere">{title}</p>
              <p className="text-[0.9375rem] leading-relaxed text-mute">{detail}</p>
            </div>
            <div className="flex items-center gap-1 max-sm:col-start-2">
              <ActionButton variant="outline" size="sm" onAction={onAction}>{action}</ActionButton>
              {onDismiss && <button type="button" aria-label="Dismiss" onClick={onDismiss} className={buttonClass({ variant: 'quiet', size: 'sm', square: true, className: 'text-mute' })}><X size={17} aria-hidden="true" /></button>}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function People({ applicants, loading, error, live, onOpen, onAll, onRetry }: {
  applicants: Applicant[]
  loading: boolean
  error: string | null
  live: Job | undefined
  onOpen: (applicant: Applicant) => void
  onAll: () => void
  onRetry: () => void
}) {
  const fresh = applicants.filter(({ status }) => stageOf(status) === 'submitted')
  const shown = (fresh.length ? fresh : applicants).slice(0, 5)
  return (
    <Panel aria-labelledby="people-title">
      <div className="flex min-h-11 items-center justify-between gap-4 px-5 pt-3.5 sm:px-6">
        <h2 id="people-title" className="type-heading text-lg">{fresh.length || !applicants.length ? 'New applicants' : 'Latest applicants'}</h2>
        {applicants.length > 0 && <button type="button" onClick={onAll} className={`${textLink} min-h-11 text-[0.9375rem]`}>See all {applicants.length}</button>}
      </div>
      {loading ? (
        <div role="status" aria-label="Loading applicants" className="divide-y divide-hair pb-2">
          {[0, 1, 2].map((row) => <div key={row} className="flex gap-3 px-5 py-3.5 sm:px-6"><Skeleton className="size-10" /><div className="flex-1"><Skeleton className="h-5 w-40" /><Skeleton className="mt-1.5 h-4 w-56" /></div></div>)}
        </div>
      ) : shown.length ? (
        <ul className="mt-1 divide-y divide-hair pb-1.5">
          {shown.map((applicant) => {
            const at = stage(applicant.status)
            return (
              <li key={applicant.id}>
                <button type="button" onClick={() => onOpen(applicant)} className="group flex w-full items-center gap-3.5 px-5 py-3 text-left transition-colors hover:bg-brand-50/50 focus-visible:-outline-offset-2 sm:px-6">
                  <Initials name={nameOf(applicant)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink group-hover:text-brand-800">{nameOf(applicant)}</span>
                    <span className="type-label block truncate text-[0.9375rem] text-mute">{applicant.jobs?.title ?? 'A post you’ve taken down'}</span>
                  </span>
                  {at.value !== 'submitted' && <Badge tone={at.tone} className="max-sm:hidden">{at.label}</Badge>}
                  <span className="type-label shrink-0 text-sm text-mute">{agoText(postedDays({ created_at: appliedAt(applicant) }))}</span>
                  <ChevronRight size={17} aria-hidden="true" className="shrink-0 text-control max-[22.5rem]:hidden transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-brand-700" />
                </button>
              </li>
            )
          })}
        </ul>
      ) : error ? (
        <EmptyState as="h3" compact industry="electric-td" title="We couldn’t load your applicants" action={<Button onClick={onRetry}>Try again</Button>}>{error}</EmptyState>
      ) : (
        <EmptyState as="h3" compact industry={toIndustryId(live?.industry) ?? 'construction'} title="Nobody has applied yet" action={live && <Button variant="outline" onClick={() => void copyJobLink(live)}>Copy a link to share</Button>}>
          We’ll email you when someone does.
        </EmptyState>
      )}
    </Panel>
  )
}

function Plan({ account, used, onManage, onSearch }: { account: Account | null; used: number; onManage: () => void; onSearch: () => void }) {
  if (!account) return <Panel as="div" className="px-5 py-5 sm:px-6"><Skeleton className="h-6 w-28" /><Skeleton className="mt-5 h-4" /><Skeleton className="mt-5 h-4 w-2/3" /></Panel>
  const { subscription, credits, active_jobs_limit: limit } = account
  const ends = longDate(subscription?.current_period_end)
  const overdue = isOverdue(subscription)
  return (
    <Panel aria-labelledby="your-plan" className="px-5 pt-5 pb-3 sm:px-6">
      <h2 id="your-plan" className="type-heading text-lg">{subscription ? planName(account.plan_type) : limit ? 'Single posts' : 'No plan yet'}</h2>
      <p className={cn('mt-0.5 text-[0.9375rem] leading-relaxed', overdue ? 'text-stop-700' : 'text-mute')}>
        {overdue ? 'Your last payment didn’t go through.' : subscription ? ends && `${subscription.cancelled_at ? 'Yours until' : 'Renews'} ${ends}` : limit ? 'Pay for each one as you need it.' : 'Keep several posts live and search résumés with a plan.'}
      </p>
      <dl className="mt-4 space-y-4">
        {limit > 0 && (
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5">
            <dt className="text-[0.9375rem]">Posts in use</dt>
            <dd className="font-medium text-ink"><span className="type-figure text-lg">{used}</span>{isUnlimited(limit) ? '' : ` of ${limit}`}</dd>
            {!isUnlimited(limit) && <dd className="basis-full"><Meter label="Posts in use" value={used} max={limit} tone={used >= limit ? 'accent' : 'brand'} /></dd>}
          </div>
        )}
        {(subscription || credits > 0) && <div className="flex items-baseline justify-between gap-4"><dt className="text-[0.9375rem]">Résumé credits</dt><dd className="type-figure text-lg text-ink">{credits.toLocaleString('en-US')}</dd></div>}
      </dl>
      <div className="mt-3 flex flex-wrap gap-x-6 border-t border-hair pt-1.5">
        <button type="button" onClick={onManage} className={`${textLink} min-h-11 text-[0.9375rem]`}>{overdue ? 'Fix your payment' : subscription ? 'Manage plan' : 'See plans'}</button>
        <button type="button" onClick={onSearch} className={`${textLink} min-h-11 text-[0.9375rem]`}>Search résumés</button>
      </div>
    </Panel>
  )
}

/** A new account's first screen, which picks up a listing started before sign-up. */
function FirstPost({ companyName, draft, free, onCompose, onSearch }: { companyName: string; draft: JobDraft | null; free: boolean; onCompose: () => void; onSearch: () => void }) {
  return (
    <>
      <section aria-labelledby="section-title" className="on-dark relative isolate flex min-h-[34rem] flex-col overflow-hidden rounded-2xl bg-night text-white">
        <div className="grid items-start gap-8 px-5 pt-8 sm:px-10 sm:pt-12 xl:grid-cols-[minmax(0,1fr)_25rem]">
          <div>
            <h1 id="section-title" tabIndex={-1} className="type-display text-[clamp(2rem,4.2vw,3.25rem)] text-white">{draft ? 'Pick up where you left off.' : 'Post your first job.'}</h1>
            <p className="mt-3 max-w-xl text-lg leading-relaxed text-slate-300">
              {draft ? 'Your listing is saved. Add the rest and it goes live.' : 'It takes a few minutes. Applicants show up here with a phone number, an email and a résumé.'}
              {free && ` It’s free for ${FREE_POST_DAYS} days, with no credit card.`}
            </p>
            <Button variant="accent" size="lg" className="mt-6" onClick={onCompose}>{draft ? 'Finish your post' : 'Start your post'}<ArrowRight size={19} aria-hidden="true" /></Button>
          </div>
          {draft && (
            <div className="rounded-xl bg-white p-1.5 text-body shadow-sheet">
              <p className="type-label px-2.5 pt-1 pb-1.5 text-[0.8125rem] text-mute">Your draft</p>
              <JobSummary as="h2" className="rounded-lg border border-line px-4 py-3.5" job={{ ...listingFrom(draft), created_at: undefined, company: draft.company || companyName || 'Your company' }} title={draft.title || 'Your job title'} />
            </div>
          )}
        </div>
        <Horizon industry={toIndustryId(draft?.industry)} scale={1.15} className="-z-1 mt-auto pt-6 [--focus:44vw] lg:[--focus:52rem]" />
      </section>
      <p className="mt-5 text-[1.0625rem] text-mute">Would you rather look for people yourself? <button type="button" onClick={onSearch} className={`${textLink} min-h-11`}>Search résumés</button></p>
    </>
  )
}

export function Overview({ companyName, jobs, counts, people, analytics, account, used, allowance, draft, prompt, onSection, onCompose, onApplicants, onApplicant, onBoost, onRenew, onResume, onRepost, onDismissPrompt }: {
  companyName: string
  jobs: Job[]
  counts: JobCounts | null
  people: { applicants: Applicant[]; loading: boolean; error: string | null; reload: () => Promise<void> }
  analytics: Analytics | null
  account: Account | null
  /** Posts counting toward the plan. The free post never does. */
  used: number
  allowance: Allowance
  draft: JobDraft | null
  prompt: { id: string | number; title: string } | null
  onSection: (section: 'jobs' | 'applications' | 'billing' | 'resume-search') => void
  onCompose: (edit?: Job['id']) => void
  onApplicants: (job: Job) => void
  onApplicant: (applicant: Applicant) => void
  onBoost: (job: Job) => void
  onRenew: (job: Job) => Promise<void>
  onResume: (job: Job) => Promise<void>
  onRepost: (job: Job) => void
  onDismissPrompt: (id: string | number) => void
}) {
  const live = jobs.filter(isOpen)
  const { applicants } = people
  const free = allowance.kind === 'free'
  if (!jobs.length && !applicants.length && !people.loading && !people.error) return <FirstPost companyName={companyName} draft={draft} free={free} onCompose={() => onCompose()} onSearch={() => onSection('resume-search')} />

  const fresh = applicants.filter(({ status }) => stageOf(status) === 'submitted').length
  const overdue = isOverdue(account?.subscription)
  const planned = !!account?.subscription && !overdue
  const month = analytics?.daily.reduce((sum, day) => ({ views: sum.views + day.views, applications: sum.applications + day.applications }), { views: 0, applications: 0 })
  const ends = account?.subscription?.cancelled_at ? longDate(account.subscription.current_period_end) : ''

  const tasks: Task[] = []
  if (overdue) tasks.push({ id: 'overdue', Icon: CreditCard, title: 'Your last payment didn’t go through', detail: 'Your posts are still live. Update your card to publish new ones.', action: 'Fix it', onAction: () => onSection('billing') })
  if (draft) tasks.push({ id: 'draft', Icon: FilePenLine, title: draft.title ? `Finish “${draft.title}”` : 'Finish your post', detail: 'Your draft is saved in this browser.', action: 'Finish it', onAction: () => onCompose() })
  if (ends) tasks.push({ id: 'plan', Icon: CreditCard, title: `Your ${planName(account?.plan_type)} plan ends ${ends}`, detail: 'After that you’ll need a plan or a single post to publish.', action: 'Keep my plan', onAction: () => onSection('billing') })
  for (const job of live) {
    const days = daysLeft(job)
    if (days === null || days > 7) continue
    const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`
    tasks.push({
      id: `ends-${job.id}`, Icon: CalendarClock, title: <>{job.title} ends {when}</>,
      ...(planned && !job.isFreeJob
        ? { detail: `Renew it to stay up for another ${POST_DAYS} days.`, action: 'Renew', onAction: () => onRenew(job) }
        : { detail: 'After that you can post it again on a plan or as a single post.', action: planned ? 'See post' : 'See plans', onAction: () => onSection(planned ? 'jobs' : 'billing') }),
    })
  }
  for (const job of jobs.filter(isPaused)) tasks.push({ id: `paused-${job.id}`, Icon: CirclePause, title: <>{job.title} is paused</>, detail: 'It’s out of search, and its time is still running down.', action: 'Put it back', onAction: () => onResume(job) })
  const justEnded = jobs.filter((job) => hasEnded(job) && Date.now() - Date.parse(job.expiresAt ?? '') < 7 * 86_400_000)
  if (justEnded.length > 2) tasks.push({ id: 'ended', Icon: CalendarX2, title: `${justEnded.length} of your posts have ended`, detail: 'They’re out of search. You can put up the ones you’re still hiring for again.', action: 'See them', onAction: () => onSection('jobs') })
  else for (const job of justEnded) {
    const renewable = planned && !job.isFreeJob
    tasks.push({
      id: `ended-${job.id}`, Icon: CalendarX2, title: <>{job.title} has ended</>,
      detail: `It left search on ${longDate(job.expiresAt)}. ${renewable ? `Renew it for another ${POST_DAYS} days if you’re still hiring.` : 'If you’re still hiring, start a new post from it.'}`,
      action: renewable ? 'Renew' : 'Post again', onAction: () => (renewable ? onRenew(job) : onRepost(job)),
    })
  }
  if (prompt) tasks.push({ id: 'first', Icon: PartyPopper, title: <>{prompt.title} got its first applicant</>, detail: 'Ready to hire for more roles? A plan keeps several posts live at once.', action: 'See plans', onAction: () => { onDismissPrompt(prompt.id); onSection('billing') }, onDismiss: () => onDismissPrompt(prompt.id) })
  for (const job of live) {
    const up = postedDays(job) ?? 0
    const count = counts?.get(String(job.id))
    if (up < 7 || !count || count.applicants || people.loading) continue
    // Plenty of readers and no takers points at the listing. Few readers points at being found.
    const seen = count.views >= 50 || (job.isFeatured && isUrgent(job))
    tasks.push({ id: `quiet-${job.id}`, Icon: MessageSquareOff, title: <>No one has applied to {job.title}</>, detail: `It’s been up ${up} days and has ${plural(count.views, 'view')}.`, action: seen ? 'Review the post' : 'Make it stand out', onAction: () => (seen ? onCompose(job.id) : onBoost(job)) })
  }

  const lot = allowance.kind === 'free' ? 'Your first is free' : allowance.kind === 'open' ? (!Number.isFinite(allowance.left) ? 'As many as you like' : planned ? `${allowance.left} open in your plan` : `${plural(allowance.left, 'post')} paid for`) : overdue ? 'On hold for now' : 'From $199'
  return (
    <>
      <SectionHeader
        title={fresh ? `${plural(fresh, 'new applicant')} to review` : live.length ? 'You’re all caught up' : 'Ready for the next job?'}
        action={<Button variant="accent" onClick={() => onCompose()}><Plus size={18} aria-hidden="true" />Post a job</Button>}
      >
        {month ? (month.views || month.applications ? `${plural(month.views, 'view')} and ${plural(month.applications, 'applicant')} in the last 30 days.` : 'Views and applicants show up here as they come in.') : ' '}
      </SectionHeader>

      <div className="mt-6"><Site jobs={live} counts={counts} lot={lot} onOpen={(job) => (counts?.get(String(job.id))?.applicants ? onApplicants(job) : onCompose(job.id))} onPost={() => onCompose()} onAll={() => onSection('jobs')} /></div>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          <People applicants={applicants} loading={people.loading} error={people.error} live={live[0]} onOpen={onApplicant} onAll={() => onSection('applications')} onRetry={() => void people.reload()} />
          {tasks.length > 0 && <Tasks tasks={tasks.slice(0, 5)} />}
        </div>
        <Plan account={account} used={used} onManage={() => onSection('billing')} onSearch={() => onSection('resume-search')} />
      </div>
    </>
  )
}
