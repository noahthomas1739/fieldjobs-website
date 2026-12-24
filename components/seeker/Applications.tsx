'use client'

import { ArrowUpRight, ChevronRight, FileCheck2 } from 'lucide-react'
import type { MouseEvent, ReactNode } from 'react'
import { SectionHeader } from '@/components/dashboard/Shell'
import { JobDetail } from '@/components/jobs/JobDetail'
import { Button, buttonClass, ButtonLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Badge, EmptyState, Panel, Skeleton } from '@/components/ui/Display'
import { Sheet } from '@/components/ui/Overlay'
import { useLast } from '@/hooks/useLast'
import { agoText, filtersToParams, isOpen, noFilters, placeText, postedDays, type Job } from '@/lib/listings'
import { experienceLabel, toIndustryId, toRegionId } from '@/lib/options'
import type { Application } from '@/lib/seeker'
import { stage, stageOf } from '@/lib/stages'
import { dotted, plural } from '@/lib/text'
import { steps, Track } from './Track'

const titleOf = ({ job }: Application) => job?.title ?? 'A job that’s no longer listed'
const companyOf = ({ job }: Application) => job?.company || 'The employer'
const applied = ({ applied_at }: Application) => `Applied ${agoText(postedDays({ created_at: applied_at })).toLowerCase()}`
const progress = ({ status }: Application) => steps.findIndex(({ value }) => value === stageOf(status))

/** A search for more like it. */
function similar(job: Job | null) {
  const industry = toIndustryId(job?.industry)
  const region = toRegionId(job?.region)
  return `/?${filtersToParams({ ...noFilters, industries: industry ? [industry] : [], regions: region ? [region] : [] })}`
}

function Row({ application, moved, onOpen }: { application: Application; moved: boolean; onOpen: (application: Application) => void }) {
  const { job, status } = application
  const external = !!job?.isExternal
  const rejected = !external && stageOf(status) === 'rejected'
  return (
    <a
      data-application={application.id}
      href={`?tab=applied&application=${application.id}`}
      onClick={(event: MouseEvent) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
        event.preventDefault()
        onOpen(application)
      }}
      className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-3.5 px-5 py-4 transition-colors hover:bg-brand-50/50 focus-visible:-outline-offset-2 md:grid-cols-[minmax(0,1fr)_21rem_auto]"
    >
      <span className="min-w-0">
        <span className={cn('type-heading block text-[1.0625rem] wrap-anywhere group-hover:text-brand-800', rejected ? 'text-body' : 'text-ink')}>{titleOf(application)}{moved && <Badge after tone="accent" dot className="align-[0.125rem]">New</Badge>}</span>
        <span className="mt-0.5 block text-[0.9375rem] wrap-anywhere">{job?.company}</span>
        <span className="type-label mt-1 block text-[0.9375rem] text-mute">{dotted([applied(application), job && placeText(job)])}</span>
      </span>
      {!external && !rejected && <Track status={status} className="max-md:order-last max-md:col-span-2" />}
      <ChevronRight size={18} aria-hidden="true" className="col-start-2 text-control md:col-start-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-brand-700" />
    </a>
  )
}

function Group({ title, children, detail }: { title: string; detail?: string; children: ReactNode }) {
  const id = `group-${title.toLowerCase().replaceAll(' ', '-')}`
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="type-heading text-lg">{title}</h2>
      {detail && <p className="mt-0.5 max-w-[62ch] text-[0.9375rem] leading-relaxed text-mute">{detail}</p>}
      <Panel as="div" className="mt-3 divide-y divide-hair overflow-hidden">{children}</Panel>
    </section>
  )
}

/** What a stage means for the person waiting, and what to do about it. */
function meaning(application: Application) {
  const who = companyOf(application)
  if (application.job?.isExternal) return 'This job is listed on another site, so we can’t see what happens next. Check the original listing, or contact the employer.'
  switch (stageOf(application.status)) {
    case 'shortlisted': return `${who} put you on their shortlist. They have the details below, so keep an eye on your phone and email.`
    case 'interviewed': return `${who} moved you to interviews. If you haven’t heard from them yet, check your voicemail and spam folder.`
    case 'rejected': return `${who} went with someone else for this one.`
    default: return `${who} has your details. They’ll call or email you if they want to talk.`
  }
}

export function ApplicationSheet({ application, onClose }: { application: Application | null; onClose: () => void }) {
  const shown = useLast(application)
  if (!shown) return null
  const { job, status } = shown
  const external = !!job?.isExternal
  const rejected = !external && stageOf(status) === 'rejected'
  const sent = [
    ['Name', [shown.first_name, shown.last_name].filter(Boolean).join(' ')],
    ['Phone', shown.phone],
    ['Email', shown.email],
    ['Experience', experienceLabel(shown.classification)],
    ['Résumé', external ? '' : shown.hasResume ? 'Attached' : 'Not attached'],
  ].filter(([, value]) => value)
  return (
    <Sheet
      open={!!application}
      onClose={onClose}
      title={titleOf(shown)}
      description={applied(shown)}
      returnFocus={() => document.querySelector<HTMLElement>(`[data-application="${CSS.escape(String(shown.id))}"]`)}
      footer={external && job.externalUrl ? <a href={job.externalUrl} target="_blank" rel="noopener noreferrer" className={buttonClass({ className: 'w-full' })}>Open the original listing<ArrowUpRight size={17} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
        : rejected && <ButtonLink href={similar(job)} className="w-full">See similar jobs</ButtonLink>}
    >
      {!external && (rejected ? <Badge className="mb-3">{stage(status).seeker}</Badge> : <Track status={status} className="mb-4" />)}
      <p className="leading-relaxed">{meaning(shown)}</p>

      {sent.length > 0 && (
        <section aria-labelledby="sent-title" className="mt-6 rounded-lg border border-line">
          <h3 id="sent-title" className="flex items-center gap-2 border-b border-line px-4 py-3 text-[0.9375rem] font-semibold text-ink"><FileCheck2 size={17} aria-hidden="true" className="text-mute" />What you sent</h3>
          <dl className="grid gap-x-6 gap-y-3 px-4 py-3.5 sm:grid-cols-2">
            {sent.map(([label, value]) => <div key={label} className="min-w-0"><dt className="type-label text-sm text-mute">{label}</dt><dd className="font-medium text-ink wrap-anywhere">{value}</dd></div>)}
          </dl>
        </section>
      )}

      {job && (
        <section aria-labelledby="job-title" className="mt-7">
          <h3 id="job-title" className="type-heading text-lg">The job</h3>
          {isOpen(job) ? null : <p className="mt-0.5 text-[0.9375rem] text-mute">It’s closed to new applicants{job.description ? ', but you can still read it here' : ''}.</p>}
          {job.description ? <div className="mt-3"><JobDetail job={job} heading={false} sent /></div> : <p className="mt-1">{[job.company, placeText(job)].filter(Boolean).join(', ')}</p>}
        </section>
      )}
    </Sheet>
  )
}

export function Applications({ applications, moved, loading, error, onOpen, onRetry }: {
  applications: Application[]
  moved: Application[]
  loading: boolean
  error: string | null
  onOpen: (application: Application) => void
  onRetry: () => void
}) {
  const tracked = applications.filter(({ job }) => !job?.isExternal)
  const elsewhere = applications.filter(({ job }) => job?.isExternal)
  // Whoever is furthest along matters most.
  const open = tracked.filter(({ status }) => stageOf(status) !== 'rejected').sort((a, b) => progress(b) - progress(a))
  const closed = tracked.filter(({ status }) => stageOf(status) === 'rejected')
  const row = (application: Application) => <Row key={application.id} application={application} moved={moved.includes(application)} onOpen={onOpen} />

  return (
    <>
      <SectionHeader title="Applications" action={applications.length > 0 && <ButtonLink href="/" variant="outline">Find more jobs</ButtonLink>}>
        {loading ? ' ' : open.length ? `${plural(open.length, 'application')} in progress. This page updates when an employer moves you forward.` : applications.length ? 'Nothing is under review right now.' : null}
      </SectionHeader>
      {loading ? (
        <Panel as="div" className="mt-6 divide-y divide-hair"><div role="status" aria-label="Loading applications" className="hidden" />{[0, 1, 2].map((key) => <div key={key} className="px-5 py-4"><Skeleton className="h-5 w-2/5" /><Skeleton className="mt-2 h-4 w-1/4" /><Skeleton className="mt-3 h-4 w-1/3" /></div>)}</Panel>
      ) : applications.length ? (
        <div className="mt-6 space-y-8">
          {open.length > 0 && <Group title="In progress">{open.map(row)}</Group>}
          {elsewhere.length > 0 && <Group title="On other sites" detail="These jobs came from other job boards, so their employers can’t update you here.">{elsewhere.map(row)}</Group>}
          {closed.length > 0 && <Group title="Not selected">{closed.map(row)}</Group>}
        </div>
      ) : (
        <Panel as="div" className="mt-6">
          {error ? <EmptyState industry="electric-td" title="We couldn’t load your applications" action={<Button onClick={onRetry}>Try again</Button>}>{error}</EmptyState>
            : <EmptyState industry="nuclear" title="No applications yet" action={<ButtonLink href="/">Find jobs</ButtonLink>}>When you apply, you’ll see here whether an employer has shortlisted you or wants to interview you.</EmptyState>}
        </Panel>
      )}
    </>
  )
}
