'use client'

import { ArrowRight, Bell, Check, ChevronRight, FileText, UserRound, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Horizon } from '@/components/brand/Horizon'
import { SectionHeader } from '@/components/dashboard/Shell'
import { JobRow } from '@/components/jobs/JobRow'
import { ResumeField, useResumeUpload } from '@/components/jobs/ResumeField'
import { Button, ButtonLink, textLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { EmptyState, Meter, Notice, Panel, Skeleton } from '@/components/ui/Display'
import type { Job } from '@/lib/listings'
import { headline, type Application, type jobsForYou, type profileSteps, type SavedJob } from '@/lib/seeker'
import { closingText } from './Saved'
import { Standing } from './Standing'

type Steps = ReturnType<typeof profileSteps>
export type JobHandlers = { saved: ReadonlySet<string>; applied: ReadonlySet<string>; onOpenJob: (job: Job) => void; onApply: (job: Job) => void; onToggleSave: (job: Job) => void }

function Picks({ picks, total, loading, error, title, alerts, onAlert, onRetry, saved, applied, onOpenJob, onToggleSave }: {
  picks: ReturnType<typeof jobsForYou>
  total: number
  loading: boolean
  error: string | null
  title: string
  /** Whether anything is already watching for new jobs. */
  alerts: boolean
  onAlert: () => void
  onRetry: () => void
} & JobHandlers) {
  return (
    <Panel aria-labelledby="picks-title" className="overflow-hidden">
      <div className="flex min-h-11 items-center justify-between gap-4 px-5 py-3.5">
        <h2 id="picks-title" className="type-heading text-lg">{title}</h2>
        {total > 0 && <ButtonLink href="/" variant="quiet" size="sm" className="-mr-3">See all {total}</ButtonLink>}
      </div>
      {loading ? (
        <div role="status" aria-label="Loading jobs" className="divide-y divide-hair border-t border-hair">{[0, 1, 2].map((row) => <div key={row} className="px-5 py-4"><Skeleton className="h-5 w-3/5" /><Skeleton className="mt-2 h-4 w-2/5" /><Skeleton className="mt-3 h-4 w-4/5" /></div>)}</div>
      ) : picks.length ? (
        <ul className="divide-y divide-hair border-t border-hair">
          {picks.map(({ job, reason }) => (
            <li key={job.id} data-job={job.id}>
              <JobRow job={job} href={`/?job=${job.id}`} saved={saved.has(String(job.id))} applied={applied.has(String(job.id))} note={reason} onOpen={onOpenJob} onToggleSave={onToggleSave} />
            </li>
          ))}
        </ul>
      ) : error ? (
        <EmptyState as="h3" compact industry="electric-td" title="We couldn’t load the jobs" action={<Button onClick={onRetry}>Try again</Button>}>{error}</EmptyState>
      ) : (
        <EmptyState as="h3" compact title="You’ve seen everything that’s open" action={!alerts && <Button variant="outline" onClick={onAlert}>Email me new jobs</Button>}>{alerts ? 'Your alerts are watching for more.' : 'We can email you when something new is posted.'}</EmptyState>
      )}
      {!alerts && picks.length > 0 && (
        <button type="button" onClick={onAlert} className="group flex w-full items-center gap-3 border-t border-line bg-paper px-5 py-3 text-left text-[0.9375rem] transition-colors hover:bg-brand-50/60 focus-visible:-outline-offset-2">
          <Bell size={17} aria-hidden="true" className="shrink-0 text-brand-700" />
          <span className="flex-1"><span className="font-medium text-ink">Get new ones by email.</span> <span className="text-mute">Say what to watch for, once.</span></span>
          <ChevronRight size={17} aria-hidden="true" className="shrink-0 text-control transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-brand-700" />
        </button>
      )}
    </Panel>
  )
}

function Readiness({ steps, userId, onResume, onProfile }: { steps: Steps; userId: string; onResume: (url: string) => void; onProfile: (field?: string) => void }) {
  const missing = steps.filter(({ done }) => !done)
  const resume = steps.some(({ field, done }) => field === 'resume' && done)
  if (!missing.length) {
    return (
      <Panel aria-labelledby="ready-title" className="px-5 pt-5 pb-2.5">
        <h2 id="ready-title" className="type-heading flex items-center gap-2 text-lg"><Check size={19} aria-hidden="true" className="text-go-600" />Your profile is ready</h2>
        <p className="mt-1 text-[0.9375rem] leading-relaxed text-mute">Employers can find you in résumé search, and applying takes a minute.</p>
        <button type="button" onClick={() => onProfile()} className={cn(textLink, 'mt-1 min-h-11 text-[0.9375rem]')}>See what employers see</button>
      </Panel>
    )
  }
  return (
    <Panel aria-labelledby="ready-title" className="overflow-hidden">
      <div className="px-5 pt-5">
        <h2 id="ready-title" className="type-heading text-lg">Finish your profile</h2>
        <p className="mt-1 text-[0.9375rem] leading-relaxed text-mute">{resume ? 'Employers see this in résumé search, and it fills in your applications.' : 'Employers can’t find you in résumé search until there’s a résumé here.'}</p>
        <Meter label="Profile finished" value={steps.length - missing.length} max={steps.length} className="mt-4" />
        {!resume && <ResumeField userId={userId} url={null} onUploaded={onResume} className="mt-4" />}
      </div>
      <ul className="mt-3 divide-y divide-hair border-t border-hair">
        {missing.filter(({ field }) => field !== 'resume').map(({ field, label }) => (
          <li key={field}><button type="button" onClick={() => onProfile(field)} className="group flex min-h-12 w-full items-center justify-between gap-3 px-5 text-left text-[0.9375rem] font-medium text-ink transition-colors hover:bg-brand-50/50 focus-visible:-outline-offset-2">{label}<ChevronRight size={17} aria-hidden="true" className="text-control transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-brand-700" /></button></li>
        ))}
      </ul>
    </Panel>
  )
}

function SavedPanel({ rows, total, onOpenJob, onApply, onAll }: { rows: Job[]; total: number; onAll: () => void } & Pick<JobHandlers, 'onOpenJob' | 'onApply'>) {
  return (
    <Panel aria-labelledby="saved-title" className="overflow-hidden">
      <div className="flex min-h-11 items-center justify-between gap-4 px-5 pt-3">
        <h2 id="saved-title" className="type-heading text-lg">Saved jobs</h2>
        <button type="button" onClick={onAll} className={cn(textLink, 'min-h-11 text-[0.9375rem]')}>See all {total}</button>
      </div>
      <ul className="mt-1 divide-y divide-hair border-t border-hair">
        {rows.map((job) => {
          const closing = closingText(job)
          return (
            <li key={job.id} className="flex items-center gap-3 py-2.5 pr-4 pl-5">
              <button type="button" onClick={() => onOpenJob(job)} className="group min-w-0 flex-1 rounded-md py-1 text-left">
                <span className="line-clamp-2 leading-snug font-medium text-ink group-hover:text-brand-800">{job.title}</span>
                <span className={cn('type-label block truncate text-[0.9375rem]', closing ? 'text-accent-700' : 'text-mute')}>{closing || job.company}</span>
              </button>
              <Button size="sm" variant="outline" aria-label={`Apply to ${job.title}`} onClick={() => onApply(job)}>Apply</Button>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

/** One line of the setup list: what it is, why it helps, and the way to do it. */
function Step({ Icon, title, detail, done, children }: { Icon: LucideIcon; title: string; detail: ReactNode; done: boolean; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2 py-3.5 min-[23.5rem]:grid-cols-[auto_minmax(0,1fr)_auto]">
      <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-lg transition-colors duration-500', done ? 'bg-go-50 text-go-700' : 'bg-brand-50 text-brand-700')}>{done ? <Check key="done" size={19} strokeWidth={2.5} className="animate-pop" /> : <Icon size={19} />}</span>
      <div className="min-w-0">
        <p className="font-medium text-ink">{title}{done && <span className="sr-only">, done</span>}</p>
        <p className="text-sm leading-snug text-mute">{detail}</p>
      </div>
      <div className="max-[23.49rem]:col-start-2">{children}</div>
    </li>
  )
}

/** A new account's first screen. */
function Welcome({ first, steps, alerts, userId, onResume, onProfile, onAlert }: {
  first: string
  steps: Steps
  alerts: boolean
  userId: string
  onResume: (url: string) => void
  onProfile: (field?: string) => void
  onAlert: () => void
}) {
  const resume = useResumeUpload(userId, onResume)
  const details = steps.filter(({ field }) => field !== 'resume')
  const nextDetail = details.find(({ done }) => !done)
  const hasResume = steps.some(({ field, done }) => field === 'resume' && done)
  return (
    <section aria-labelledby="section-title" className="on-dark relative isolate flex min-h-[34rem] flex-col overflow-hidden rounded-2xl bg-night text-white">
      <div className="grid items-start gap-8 px-5 pt-8 sm:px-10 sm:pt-12 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div>
          <h1 id="section-title" tabIndex={-1} className="type-display text-[clamp(2rem,4.2vw,3.25rem)] text-white">{first ? `Welcome, ${first}.` : 'Welcome.'}</h1>
          <p className="mt-3 max-w-md text-lg leading-relaxed text-slate-300">Set this up once and applying takes a minute. Employers can find you here too.</p>
          <ButtonLink href="/" variant="on-dark-outline" size="lg" className="mt-6">Look at jobs first<ArrowRight size={19} aria-hidden="true" /></ButtonLink>
        </div>
        <div className="rounded-xl bg-white px-5 py-1.5 text-body shadow-sheet [--ring:var(--color-brand-700)]">
          <ul className="divide-y divide-hair">
            <Step Icon={FileText} title="Your résumé" done={hasResume} detail={resume.error ? <span role="alert" className="text-stop-700">{resume.error}</span> : hasResume ? 'It goes with every application.' : 'PDF or Word, up to 5 MB.'}>
              <Button size="sm" variant={hasResume ? 'outline' : 'accent'} loading={resume.uploading} onClick={resume.choose}>{hasResume ? 'Replace' : 'Upload'}</Button>
              {resume.input}
            </Step>
            <Step Icon={UserRound} title="Your details" done={!nextDetail} detail="Trade, experience, location and phone.">
              <Button size="sm" variant="outline" onClick={() => onProfile(nextDetail?.field)}>{nextDetail ? 'Add' : 'Edit'}</Button>
            </Step>
            <Step Icon={Bell} title="A job alert" done={alerts} detail="We email you when something fits.">
              <Button size="sm" variant="outline" onClick={onAlert}>{alerts ? 'Add another' : 'Set up'}</Button>
            </Step>
          </ul>
        </div>
      </div>
      <Horizon industry={null} scale={1.15} className="-z-1 mt-auto pt-6 [--focus:44vw] lg:[--focus:52rem]" />
    </section>
  )
}

export function Overview({ first, userId, employer, applications, moved, saves, steps, picks, jobs, alerts, onResume, onProfile, onAlert, onOpenApplication, onApplications, onSaved, ...handlers }: {
  first: string
  userId: string
  /** Signed in with an employer account, whose own dashboard is somewhere else. */
  employer: boolean
  applications: Application[]
  moved: Application[]
  saves: SavedJob[]
  steps: Steps
  picks: ReturnType<typeof jobsForYou>
  jobs: { total: number; loading: boolean; error: string | null; reload: () => void }
  alerts: boolean
  onResume: (url: string) => void
  onProfile: (field?: string) => void
  onAlert: () => void
  onOpenApplication: (application: Application) => void
  onApplications: () => void
  onSaved: () => void
} & JobHandlers) {
  const board = <Picks picks={picks} {...jobs} title={picks.some(({ reason }) => reason) ? 'Jobs for you' : 'Latest jobs'} alerts={alerts} onAlert={onAlert} onRetry={jobs.reload} {...handlers} />
  const fresh = !applications.length && !saves.length && steps.some(({ done }) => !done)
  if (fresh && !employer) {
    return (
      <>
        <Welcome first={first} steps={steps} alerts={alerts} userId={userId} onResume={onResume} onProfile={onProfile} onAlert={onAlert} />
        <div className="mt-5">{board}</div>
      </>
    )
  }

  const tracked = applications.filter(({ job }) => !job?.isExternal)
  const elsewhere = applications.length - tracked.length
  const ready = saves.flatMap(({ job }) => (job && job.status === 'active' && !handlers.applied.has(String(job.id)) ? [job] : []))
  const [news] = moved
  return (
    <>
      {employer && <Notice className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">You’re signed in as an employer. This page is for your own job search.<ButtonLink href="/employer" variant="outline" size="sm">Go to your posts</ButtonLink></Notice>}
      <SectionHeader
        title={headline({ applications, moved, saves })}
        action={news ? <Button onClick={() => onOpenApplication(news)}>See the application</Button> : <ButtonLink href="/">Find jobs</ButtonLink>}
      >
        {news ? `For ${news.job?.title ?? 'a job you applied to'}. They have your phone number and email.`
          : tracked.length ? 'Employers call or email you directly when they want to talk.'
          : elsewhere ? 'Your applications to jobs on other sites are under Applications.' : 'Save jobs to compare them, and apply with the details already here.'}
      </SectionHeader>

      {tracked.length > 0 && <div className="mt-6"><Standing applications={tracked} moved={moved} onOpen={onOpenApplication} onAll={onApplications} /></div>}

      <div className={cn('mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5', (ready.length > 0 || !employer) && 'xl:grid-cols-[minmax(0,1fr)_21rem]')}>
        <div className="max-xl:order-last">{board}</div>
        {(ready.length > 0 || !employer) && (
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 md:max-xl:grid-cols-2">
            {ready.length > 0 && <SavedPanel rows={ready.slice(0, 3)} total={saves.length} onAll={onSaved} {...handlers} />}
            {!employer && <Readiness steps={steps} userId={userId} onResume={onResume} onProfile={onProfile} />}
          </div>
        )}
      </div>
    </>
  )
}
