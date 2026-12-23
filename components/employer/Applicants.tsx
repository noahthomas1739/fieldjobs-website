'use client'

import { Copy, Mail, Phone } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { SectionHeader } from '@/components/dashboard/Shell'
import { OpenResume, ResumePreview } from '@/components/employer/ResumePreview'
import { Button, buttonClass } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Badge, EmptyState, Initials, Panel, Skeleton } from '@/components/ui/Display'
import { Segmented, SelectField } from '@/components/ui/Field'
import { Sheet } from '@/components/ui/Overlay'
import { toast } from '@/components/ui/Toast'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { appliedAt, nameOf, type Applicant } from '@/lib/employer'
import { agoText, postedDays } from '@/lib/listings'
import { experienceLabel, experienceShort } from '@/lib/options'
import { stage, stageOf, STAGES, type StageId } from '@/lib/stages'
import { dotted, plural } from '@/lib/text'
import { closeLayer, writeUrl } from '@/lib/url'

const ago = (applicant: Applicant) => agoText(postedDays({ created_at: appliedAt(applicant) }))
const firstName = (applicant: Applicant) => applicant.first_name || nameOf(applicant)

function mail(applicant: Applicant, body = '') {
  const subject = applicant.jobs?.title ? `Your application: ${applicant.jobs.title}` : 'Your application'
  return `mailto:${applicant.email ?? ''}?${new URLSearchParams({ subject, body: body || `Hi ${firstName(applicant)},\n\n` }).toString().replaceAll('+', '%20')}`
}

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast(`${what} copied`)
  } catch {
    toast(`Couldn’t copy the ${what.toLowerCase()}`, { tone: 'error', detail: text })
  }
}

/** One way to reach someone: tap to use it, or copy it into something else. */
function Reach({ href, value, what, Icon }: { href: string; value: string; what: 'Phone number' | 'Email'; Icon: typeof Mail }) {
  return (
    <div className="flex min-w-0 items-center rounded-lg border border-line bg-white transition-colors focus-within:border-brand-400 hover:border-brand-300">
      <a href={href} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-l-lg pl-3.5 font-medium text-ink transition-colors hover:text-brand-700">
        <Icon size={17} aria-hidden="true" className="shrink-0 text-mute" /><span className="truncate">{value}</span>
      </a>
      <button type="button" aria-label={`Copy ${what.toLowerCase()}`} onClick={() => void copy(value, what)} className="grid size-11 shrink-0 place-items-center rounded-r-lg text-faint transition-colors hover:text-brand-700"><Copy size={16} aria-hidden="true" /></button>
    </div>
  )
}

function Person({ applicant, onStage, heading = true }: { applicant: Applicant; onStage: (stage: StageId) => void; heading?: boolean }) {
  const name = nameOf(applicant)
  const current = stageOf(applicant.status)
  return (
    <div>
      {heading && <h2 className="type-title text-[1.625rem] wrap-anywhere">{name}</h2>}
      <p className={cn('text-[0.9375rem] leading-relaxed text-mute wrap-anywhere', heading && 'mt-0.5')}>
        Applied {ago(applicant).toLowerCase()} for <span className="font-medium text-body">{applicant.jobs?.title ?? 'a post you’ve taken down'}</span>{applicant.classification && <>  ·  {experienceLabel(applicant.classification)}</>}
      </p>
      <div className="mt-4 grid gap-2 @lg:grid-cols-2">
        {applicant.phone && <Reach href={`tel:${applicant.phone.replace(/[^\d+]/g, '')}`} value={applicant.phone} what="Phone number" Icon={Phone} />}
        {applicant.email && <Reach href={mail(applicant)} value={applicant.email} what="Email" Icon={Mail} />}
      </div>
      <div className="mt-4">
        <Segmented label={`Stage for ${name}`} options={STAGES} value={current} onChange={onStage} className="max-w-md" />
        <p className="mt-2 text-sm text-mute">
          {current === 'rejected' ? `${firstName(applicant)} sees “Not selected”.` : <>{firstName(applicant)} sees “{stage(current).seeker}” on their dashboard. Choosing Pass also emails them.</>}
        </p>
      </div>
    </div>
  )
}

function PersonRow({ applicant, selected, showJob, onOpen }: { applicant: Applicant; selected: boolean; showJob: boolean; onOpen: () => void }) {
  const at = stage(applicant.status)
  const fresh = at.value === 'submitted'
  return (
    <button
      type="button"
      data-applicant={applicant.id}
      aria-current={selected ? 'true' : undefined}
      onClick={onOpen}
      className={cn('group relative flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors duration-200 focus-visible:-outline-offset-2 sm:px-5', selected ? 'bg-brand-50' : 'bg-white hover:bg-brand-50/50')}
    >
      <span aria-hidden="true" className={cn('absolute inset-y-0 left-0 w-1 origin-center bg-brand-600 transition-transform duration-300 ease-out', selected ? 'scale-y-100' : 'scale-y-0')} />
      <Initials name={nameOf(applicant)} className={cn('transition-colors', selected && 'bg-white')} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className={cn('type-heading truncate text-ink group-hover:text-brand-800', !fresh && at.value === 'rejected' && 'text-mute')}>{nameOf(applicant)}</span>
          <span suppressHydrationWarning className="type-label shrink-0 text-sm text-mute">{ago(applicant)}</span>
        </span>
        <span className="type-label mt-0.5 block truncate text-[0.9375rem] text-mute">{dotted([showJob && applicant.jobs?.title, experienceShort(applicant.classification)]) || 'Experience not given'}</span>
        <Badge tone={at.tone} dot={fresh} className="mt-2">{at.label}</Badge>
      </span>
    </button>
  )
}

export function Applicants({ applicants, loading, error, params, hasPosts, onStage, onRetry, onCompose }: {
  applicants: Applicant[]
  loading: boolean
  error: string | null
  params: URLSearchParams
  hasPosts: boolean
  onStage: (applicant: Applicant, stage: StageId) => void
  onRetry: () => void
  onCompose: () => void
}) {
  const wide = useMediaQuery('(width >= 80rem)')
  const jobId = params.get('job') ?? ''
  const at = STAGES.find(({ value }) => value === params.get('stage'))?.value ?? null
  const chosenId = params.get('applicant')
  const list = useRef<HTMLDivElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  const place = useRef(0)

  const forJob = useMemo(() => (jobId ? applicants.filter((applicant) => String(applicant.job_id) === jobId) : applicants), [applicants, jobId])
  const counts = useMemo(() => {
    const totals = { submitted: 0, shortlisted: 0, interviewed: 0, rejected: 0 }
    for (const applicant of forJob) totals[stageOf(applicant.status)] += 1
    return totals
  }, [forJob])
  const posts = useMemo(() => {
    const seen = new Map<string, { value: string; title: string; count: number }>()
    for (const applicant of applicants) {
      const value = String(applicant.job_id)
      const post = seen.get(value) ?? { value, title: applicant.jobs?.title ?? 'A post you’ve taken down', count: 0 }
      post.count += 1
      seen.set(value, post)
    }
    return [...seen.values()].map(({ value, title, count }) => ({ value, label: `${title} (${count})` }))
  }, [applicants])

  // Whoever is open stays in the list until you move on, even if their new stage no longer matches.
  const shown = forJob.filter((applicant) => !at || stageOf(applicant.status) === at || String(applicant.id) === chosenId)
  const chosen = applicants.find((applicant) => String(applicant.id) === chosenId) ?? null
  const open = chosen ?? (wide ? shown[0] ?? null : null)
  const index = shown.findIndex((applicant) => applicant === open)
  if (index >= 0) place.current = index

  useEffect(() => { pane.current?.scrollTo({ top: 0 }) }, [open?.id])

  const filter = (changes: Record<string, string | null>) => writeUrl((next) => {
    next.delete('applicant')
    for (const [key, value] of Object.entries(changes)) if (value) next.set(key, value); else next.delete(key)
  })
  const openPerson = (applicant: Applicant) => writeUrl((next) => next.set('applicant', String(applicant.id)), wide ? 'replace' : 'layer')

  useEffect(() => {
    if (!wide) return
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || (event.key !== 'j' && event.key !== 'k')) return
      if ((event.target as HTMLElement).closest('input:not([type="radio"]), textarea, select, [role="dialog"], [contenteditable]')) return
      // The URL is ahead of the last render when a key is held down.
      const id = new URLSearchParams(window.location.search).get('applicant') ?? String(open?.id)
      const from = shown.findIndex((applicant) => String(applicant.id) === id)
      const next = shown[(from < 0 ? place.current : from) + (event.key === 'j' ? 1 : -1)]
      if (!next) return
      event.preventDefault()
      openPerson(next)
      const row = list.current?.querySelector<HTMLElement>(`[data-applicant="${CSS.escape(String(next.id))}"]`)
      row?.scrollIntoView({ block: 'nearest' })
      row?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [wide, shown, open])

  const askFor = (applicant: Applicant) => mail(applicant, `Hi ${firstName(applicant)},\n\nThanks for applying${applicant.jobs?.title ? ` for ${applicant.jobs.title}` : ''}. Could you reply with your résumé?\n\n`)

  if (loading) {
    return (
      <>
        <SectionHeader title="Applicants" />
        <Panel as="div" className="mt-6 divide-y divide-hair xl:max-w-[24rem]">
          <div role="status" aria-label="Loading applicants" />
          {[0, 1, 2, 3, 4].map((row) => <div key={row} className="flex gap-3 px-5 py-4"><Skeleton className="size-10" /><div className="flex-1"><Skeleton className="h-5 w-1/2" /><Skeleton className="mt-2 h-4 w-3/4" /></div></div>)}
        </Panel>
      </>
    )
  }

  if (!applicants.length) {
    return (
      <>
        <SectionHeader title="Applicants" />
        <Panel as="div" className="mt-6">
          {error ? <EmptyState industry="electric-td" title="We couldn’t load your applicants" action={<Button onClick={onRetry}>Try again</Button>}>{error}</EmptyState> : (
            <EmptyState industry="nuclear" title="Nobody has applied yet" action={!hasPosts && <Button variant="accent" onClick={onCompose}>Post a job</Button>}>
              {hasPosts ? 'We’ll email you when someone does. Their phone number, email and résumé will be here.' : 'Post a job and the people who apply will show up here.'}
            </EmptyState>
          )}
        </Panel>
      </>
    )
  }

  return (
    <>
      <SectionHeader
        title="Applicants"
        action={posts.length > 1 && <SelectField label="Show applicants for" hideLabel value={jobId} onChange={(event) => filter({ job: event.target.value })} placeholder={`All posts (${applicants.length})`} options={posts} className="w-full sm:w-72" />}
      >
        {counts.submitted ? `${plural(counts.submitted, 'person is', 'people are')} waiting to hear from you.` : 'Everyone here has heard from you.'}
      </SectionHeader>

      <div role="group" aria-label="Filter by stage" className="mt-5 grid grid-cols-5 overflow-hidden rounded-xl border border-line bg-white">
        {[{ value: null, label: 'All', count: forJob.length }, ...STAGES.map(({ value, label }) => ({ value, label, count: counts[value] }))].map(({ value, label, count }) => (
          <button key={label} type="button" aria-pressed={at === value} onClick={() => filter({ stage: value })} className={cn('relative px-2 pt-3 pb-3.5 text-center transition-colors duration-200 not-first:border-l not-first:border-hair focus-visible:-outline-offset-2 sm:px-5 sm:text-left', at === value ? 'bg-brand-50' : 'hover:bg-brand-50/50')}>
            <span className={cn('type-figure block text-2xl', count ? 'text-ink' : 'text-faint')}>{count}</span>
            <span className={cn('type-label block text-sm', at === value ? 'text-brand-800' : 'text-mute')}>{label}</span>
            <span aria-hidden="true" className={cn('absolute inset-x-3 bottom-0 h-0.75 origin-center rounded-t-full bg-brand-600 transition-transform duration-300 ease-out sm:inset-x-5', at === value ? 'scale-x-100' : 'scale-x-0')} />
          </button>
        ))}
      </div>

      <div className="mt-4 grid items-start gap-5 xl:grid-cols-[23rem_minmax(0,1fr)]">
        <Panel as="div" className="overflow-hidden max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0">
          <div ref={list} className="divide-y divide-hair">
            {shown.length ? shown.map((applicant) => (
              <PersonRow key={applicant.id} applicant={applicant} selected={!!wide && applicant === open} showJob={!jobId} onOpen={() => openPerson(applicant)} />
            )) : <p className="px-5 py-12 text-center text-mute">Nobody at this stage{jobId ? ' for this post' : ''}.</p>}
          </div>
        </Panel>

        <section aria-label="Applicant" className="sticky top-6 hidden h-[calc(100dvh-3rem)] min-h-[34rem] flex-col overflow-hidden rounded-xl border border-line bg-white xl:flex">
          {open ? (
            <div ref={pane} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
              <div key={open.id} className="@container animate-rise px-6 pt-5 pb-5"><Person applicant={open} onStage={(next) => onStage(open, next)} /></div>
              <section aria-label="Résumé" className="flex min-h-[26rem] flex-1 flex-col border-t border-line bg-paper">
                <div className="flex min-h-12 items-center justify-between gap-4 px-6 py-2">
                  <h3 className="text-sm font-semibold text-ink">Résumé</h3>
                  <span className="flex items-center gap-3">
                    <span className="type-label text-sm text-mute"><kbd className="rounded border border-line bg-white px-1.5 py-0.5 font-sans">J</kbd> <kbd className="rounded border border-line bg-white px-1.5 py-0.5 font-sans">K</kbd> next and previous</span>
                    <OpenResume applicant={open} className="min-h-9 px-3 text-sm">Open</OpenResume>
                  </span>
                </div>
                <div className="min-h-0 flex-1"><ResumePreview key={open.id} applicant={open} name={firstName(open)} askHref={askFor(open)} /></div>
              </section>
            </div>
          ) : <p className="m-auto px-6 text-center text-mute">Choose someone to see their details.</p>}
        </section>
      </div>

      <Sheet
        open={wide === false && !!chosen}
        onClose={() => closeLayer((next) => next.delete('applicant'))}
        title={chosen ? nameOf(chosen) : 'Applicant'}
        returnFocus={() => list.current?.querySelector<HTMLElement>(`[data-applicant="${CSS.escape(chosenId ?? '')}"]`)}
        footer={chosen && (
          <div className="flex gap-2">
            {chosen.phone && <a href={`tel:${chosen.phone.replace(/[^\d+]/g, '')}`} className={buttonClass({ className: 'flex-1' })}><Phone size={18} aria-hidden="true" />Call</a>}
            {chosen.resume_url ? <OpenResume applicant={chosen} className="flex-1" /> : <a href={askFor(chosen)} className={buttonClass({ variant: 'outline', className: 'flex-1' })}>Ask for a résumé</a>}
          </div>
        )}
      >
        {chosen && <div className="@container"><Person applicant={chosen} heading={false} onStage={(next) => onStage(chosen, next)} /></div>}
      </Sheet>
    </>
  )
}
