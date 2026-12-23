'use client'

import { CopyPlus, EllipsisVertical, ExternalLink, Link2, PencilLine, Plus, RotateCw, Search, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { SectionHeader } from '@/components/dashboard/Shell'
import { copyJobLink } from '@/components/jobs/share'
import { Button, buttonClass } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Badge, EmptyState, Meter, Panel, Skeleton } from '@/components/ui/Display'
import { controlClass } from '@/components/ui/Field'
import { useConfirm } from '@/components/ui/Confirm'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/Menu'
import { toast } from '@/components/ui/Toast'
import { daysLeft, endsAt, endsText, hasEnded } from '@/lib/employer'
import { errorText, request } from '@/lib/http'
import { draftFrom, isStarted, readDraft, writeDraft, type JobDraft } from '@/lib/job-draft'
import { agoText, isUrgent, jobPath, payText, placeText, postedDays, type Job } from '@/lib/listings'
import { toIndustryId } from '@/lib/options'
import { FREE_POST_DAYS, jobFeatures } from '@/lib/plans'
import { dotted, longDate, plural } from '@/lib/text'

export type JobCounts = Map<string, { views: number; applicants: number; fresh: number }>

const Stat = ({ value, label, className }: { value: string; label: string; className?: string }) => (
  <span className={cn('block', className)}><span className="type-figure block text-lg leading-6 text-ink">{value}</span><span className="type-label block text-[0.8125rem] text-mute">{label}</span></span>
)

/** How much of a post's run is left, which reads faster as a bar than as a date. */
function TimeLeft({ job }: { job: Job }) {
  const days = daysLeft(job)
  const started = Date.parse(job.created_at ?? '')
  const total = days === null || Number.isNaN(started) ? null : Math.max(1, Math.round((Date.parse(endsAt(job) ?? '') - started) / 86_400_000))
  const soon = days !== null && days <= 7
  return (
    <span className="block" title={endsAt(job) ? `Ends ${longDate(endsAt(job))}` : undefined}>
      <span className={cn('block text-sm font-medium whitespace-nowrap', soon ? 'text-accent-700' : 'text-ink')}>{endsText(job)}</span>
      {total && days !== null && <Meter label="Time left" value={Math.max(days, 0)} max={total} tone={soon ? 'accent' : 'brand'} className="mt-1.5 h-1.5" />}
    </span>
  )
}

function DraftRow({ draft, onOpen, onDiscard }: { draft: JobDraft; onOpen: () => void; onDiscard: () => void }) {
  return (
    <div className="flex animate-rise flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-dashed border-control bg-white px-5 py-4">
      <div className="min-w-0 flex-1 basis-56">
        <p className="flex flex-wrap items-center gap-2"><span className="type-heading text-[1.0625rem] text-ink wrap-anywhere">{draft.title || 'Untitled post'}</span><Badge>Draft</Badge></p>
        <p className="mt-0.5 text-[0.9375rem] text-mute">Only you can see this. It’s saved in this browser.</p>
      </div>
      <div className="flex gap-2 max-sm:w-full">
        <Button variant="quiet" onClick={onDiscard}>Discard</Button>
        <Button onClick={onOpen} className="max-sm:flex-1">Finish it</Button>
      </div>
    </div>
  )
}

function Row({ job, counts, planned, onEdit, onApplicants, onBoost, onDuplicate, onRenew, onTakeDown }: {
  job: Job
  counts?: { views: number; applicants: number; fresh: number }
  /** Plan subscribers can restart a post's clock. */
  planned: boolean
  onEdit: () => void
  onApplicants: () => void
  onBoost: () => void
  onDuplicate: () => void
  onRenew: () => void
  onTakeDown: () => void
}) {
  const ended = hasEnded(job)
  const days = daysLeft(job)
  const renewable = planned && !job.isFreeJob && days !== null && days <= 14
  return (
    <div className="group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-5 py-4 transition-colors duration-200 hover:bg-brand-50/50 md:grid-cols-[minmax(0,1fr)_3.5rem_8.5rem_8rem_2.75rem] md:gap-x-6">
      <div className="min-w-0">
        <h2 className="type-heading text-[1.0625rem] wrap-anywhere">
          <a href={`?tab=jobs&edit=${job.id}`} onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); onEdit() }} className="text-ink transition-colors group-hover:text-brand-800 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-(--ring)">{job.title}</a>
        </h2>
        <p className="type-label mt-1 text-[0.9375rem] text-mute wrap-anywhere">{dotted([placeText(job), payText(job.hourly_rate), `Posted ${agoText(postedDays(job)).toLowerCase()}`])}</p>
        {(ended || job.isFreeJob || job.isFeatured || isUrgent(job)) && (
          <p className="mt-2 flex flex-wrap gap-1.5">
            {ended && <Badge tone="stop" dot>Not in search</Badge>}
            {job.isFreeJob && <Badge tone="go">Free post</Badge>}
            {job.isFeatured && <Badge tone="accent">Featured</Badge>}
            {isUrgent(job) && <Badge tone="accent">Urgent</Badge>}
          </p>
        )}
      </div>

      <div className="col-span-2 row-start-2 flex items-center gap-4 min-[24rem]:gap-6 md:contents">
        {counts ? <Stat value={counts.views.toLocaleString('en-US')} label={counts.views === 1 ? 'view' : 'views'} /> : <Skeleton className="h-9 w-12" />}
        {counts?.applicants ? (
          <button type="button" onClick={onApplicants} className="group/count relative -mx-2 -my-1 flex items-center gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-brand-50">
            <Stat value={String(counts.applicants)} label={counts.applicants === 1 ? 'applicant' : 'applicants'} className="group-hover/count:[&_span]:text-brand-700" />
            {counts.fresh > 0 && <span className="type-label rounded-full bg-accent-500 px-2 text-[0.8125rem] leading-5.5 whitespace-nowrap text-ink">{counts.fresh} new</span>}
          </button>
        ) : <Stat value="0" label="applicants" />}
        <div className="ml-auto w-22 min-[24rem]:w-28 md:ml-0 md:w-auto"><TimeLeft job={job} /></div>
      </div>

      <div className="col-start-2 row-start-1 md:col-start-5">
        <Menu>
          <MenuTrigger aria-label={`Actions for ${job.title}`} className={buttonClass({ variant: 'quiet', square: true, className: '-mr-2 text-mute data-[state=open]:bg-brand-50 data-[state=open]:text-brand-700' })}><EllipsisVertical size={19} aria-hidden="true" /></MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={onEdit}><PencilLine aria-hidden="true" />Edit</MenuItem>
            <MenuItem onSelect={() => window.open(jobPath(job), '_blank', 'noopener')}><ExternalLink aria-hidden="true" />View listing</MenuItem>
            <MenuItem onSelect={() => void copyJobLink(job)}><Link2 aria-hidden="true" />Copy link</MenuItem>
            <MenuItem onSelect={onDuplicate}><CopyPlus aria-hidden="true" />Duplicate</MenuItem>
            <MenuSeparator />
            {!(job.isFeatured && isUrgent(job)) && !ended && <MenuItem onSelect={onBoost}><Sparkles aria-hidden="true" />Make it stand out</MenuItem>}
            {renewable && <MenuItem onSelect={onRenew}><RotateCw aria-hidden="true" />Renew for 30 days</MenuItem>}
            <MenuItem danger onSelect={onTakeDown}><Trash2 aria-hidden="true" />Take down</MenuItem>
          </MenuContent>
        </Menu>
      </div>
    </div>
  )
}

export function Jobs({ jobs, counts, planned, free, onCompose, onApplicants, onBoost, onRenew, onChanged }: {
  jobs: Job[]
  counts: JobCounts | null
  planned: boolean
  /** The first post is still free. */
  free: boolean
  onCompose: (edit?: Job['id']) => void
  onApplicants: (job: Job) => void
  onBoost: (job: Job) => void
  onRenew: (job: Job) => void
  onChanged: () => void
}) {
  const confirm = useConfirm()
  const [draft, setDraft] = useState(readDraft)
  const [query, setQuery] = useState('')
  const [leaving, setLeaving] = useState<Set<string>>(new Set())
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const listed = jobs.filter((job) => !leaving.has(String(job.id)))
  const shown = listed.filter((job) => words.every((word) => `${job.title} ${placeText(job)} ${job.company}`.toLowerCase().includes(word)))
  const live = listed.filter((job) => !hasEnded(job)).length

  async function duplicate(job: Job) {
    if (draft && isStarted(draft) && !await confirm({
      title: 'Replace your draft?',
      body: `You have an unfinished post${draft.title ? `, “${draft.title}”` : ''}. Duplicating this one replaces it.`,
      action: 'Replace it',
    })) return
    writeDraft({ ...draftFrom(job), startDate: '' })
    onCompose()
  }

  async function takeDown(job: Job) {
    const applicants = counts?.get(String(job.id))?.applicants ?? 0
    if (!await confirm({
      title: 'Take this post down?',
      body: <><p><strong className="font-semibold text-ink">{job.title}</strong> will leave search right away, and you can’t put the same post back up.</p>{applicants > 0 && <p>You’ll keep {applicants === 1 ? 'its applicant' : `all ${applicants} applicants`}.</p>}</>,
      action: 'Take it down',
      cancel: 'Keep it up',
      danger: true,
    })) return
    const id = String(job.id)
    setLeaving((current) => new Set(current).add(id))
    try {
      await request(`/api/jobs/${encodeURIComponent(id)}`, { method: 'DELETE' })
      toast('Post taken down', { detail: job.title })
      onChanged()
    } catch (error) {
      setLeaving((current) => { const next = new Set(current); next.delete(id); return next })
      toast('Couldn’t take that post down', { tone: 'error', detail: errorText(error) })
    }
  }

  const started = draft && isStarted(draft) ? draft : null
  return (
    <>
      <SectionHeader title="Job posts" action={(listed.length > 0 || started) && <Button variant="accent" onClick={() => onCompose()}><Plus size={18} aria-hidden="true" />Post a job</Button>}>
        {listed.length > 0 && `${plural(live, 'post')} live${listed.length > live ? `, ${listed.length - live} ended` : ''}`}
      </SectionHeader>

      <div className="mt-6 space-y-4">
        {started && <DraftRow draft={started} onOpen={() => onCompose()} onDiscard={() => {
          writeDraft({})
          setDraft(null)
          toast('Draft discarded', { tone: 'info', action: { label: 'Undo', onClick: () => { writeDraft(started); setDraft(started) } } })
        }} />}

        {listed.length > 7 && (
          <label className="relative block sm:max-w-sm">
            <span className="sr-only">Find a post</span>
            <Search size={17} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mute" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a post" className={cn(controlClass, 'pl-9')} />
          </label>
        )}

        {listed.length > 0 ? (
          <Panel as="div">
            {shown.length ? (
              <ul className="divide-y divide-hair [&>li:first-child>div]:rounded-t-xl [&>li:last-child>div]:rounded-b-xl">
                {shown.map((job) => (
                  <li key={job.id}>
                    <Row
                      job={job}
                      counts={counts?.get(String(job.id)) ?? (counts ? { views: job.views ?? 0, applicants: 0, fresh: 0 } : undefined)}
                      planned={planned}
                      onEdit={() => onCompose(job.id)}
                      onApplicants={() => onApplicants(job)}
                      onBoost={() => onBoost(job)}
                      onDuplicate={() => void duplicate(job)}
                      onRenew={() => onRenew(job)}
                      onTakeDown={() => void takeDown(job)}
                    />
                  </li>
                ))}
              </ul>
            ) : <p className="px-5 py-10 text-center text-mute">No posts match “{query}”.</p>}
          </Panel>
        ) : !started && (
          <Panel as="div">
            <EmptyState industry={toIndustryId(jobs[0]?.industry) ?? 'construction'} title="No posts up right now" action={<Button variant="accent" onClick={() => onCompose()}><Plus size={18} aria-hidden="true" />{free ? 'Post your first job free' : 'Post a job'}</Button>}>
              {free ? `It takes a few minutes, runs for ${FREE_POST_DAYS} days, and doesn’t need a credit card.` : 'When you post a job, its views and applicants show up here.'}
            </EmptyState>
          </Panel>
        )}

        {listed.length > 0 && !listed.some((job) => job.isFeatured) && (
          <p className="text-[0.9375rem] text-mute">Need more eyes on one? Open its menu and choose <strong className="font-medium text-body">Make it stand out</strong>, from ${jobFeatures.urgent.price}.</p>
        )}
      </div>
    </>
  )
}
