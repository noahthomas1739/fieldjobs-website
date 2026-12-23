'use client'

import { CopyPlus, EllipsisVertical, ExternalLink, Link2, PencilLine, Play, Plus, RotateCw, Search, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { SectionHeader } from '@/components/dashboard/Shell'
import { copyJobLink } from '@/components/jobs/share'
import { ActionButton } from '@/components/ui/ActionButton'
import { Button, buttonClass, textLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Badge, EmptyState, Meter, Panel, Skeleton } from '@/components/ui/Display'
import { controlClass } from '@/components/ui/Field'
import { useConfirm } from '@/components/ui/Confirm'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/Menu'
import { toast } from '@/components/ui/Toast'
import { daysLeft, endsText, hasEnded, isPaused } from '@/lib/employer'
import { errorText, request } from '@/lib/http'
import { isStarted, readDraft, writeDraft, type JobDraft } from '@/lib/job-draft'
import { agoText, isUrgent, jobPath, payText, placeText, postedDays, type Job } from '@/lib/listings'
import { toIndustryId } from '@/lib/options'
import { FREE_POST_DAYS, jobFeatures, POST_DAYS } from '@/lib/plans'
import { dotted, longDate, plural } from '@/lib/text'

type Count = { views: number; applicants: number; fresh: number }
export type JobCounts = Map<string, Count>

/** How many ended posts to show before asking. */
const FEW = 5

const Stat = ({ value, label, className }: { value: string; label: string; className?: string }) => (
  <span className={cn('block', className)}><span className="type-figure block text-lg leading-6 text-ink">{value}</span><span className="type-label block text-[0.8125rem] text-mute">{label}</span></span>
)

/** How much of a post's run is left, which reads faster as a bar than as a date. */
function TimeLeft({ job }: { job: Job }) {
  const days = daysLeft(job)
  if (days === null) return <span className="block text-sm font-medium text-ink">{endsText(job)}</span>
  const soon = days <= 7
  return (
    <span className="block" title={`Ends ${longDate(job.expiresAt)}`}>
      <span className={cn('block text-sm font-medium whitespace-nowrap', soon ? 'text-accent-700' : 'text-ink')}>{endsText(job)}</span>
      <Meter label="Time left" value={days} max={job.isFreeJob ? FREE_POST_DAYS : POST_DAYS} tone={soon ? 'accent' : 'brand'} className="mt-1.5 h-1.5" />
    </span>
  )
}

/** Opens the people who applied to a post. */
function Applied({ count, onOpen }: { count: Count; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="group/count relative -mx-2 -my-1 flex items-center gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-brand-50">
      <Stat value={String(count.applicants)} label={count.applicants === 1 ? 'applicant' : 'applicants'} className="group-hover/count:[&_span]:text-brand-700" />
      {count.fresh > 0 && <span className="type-label rounded-full bg-accent-500 px-2 text-[0.8125rem] leading-5.5 whitespace-nowrap text-ink">{count.fresh} new</span>}
    </button>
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

function Row({ job, counts, planned, onEdit, onApplicants, onBoost, onDuplicate, onRenew, onResume, onTakeDown }: {
  job: Job
  counts?: Count
  /** Plan subscribers can restart a post's clock. */
  planned: boolean
  onEdit: () => void
  onApplicants: () => void
  onBoost: () => void
  onDuplicate: () => void
  onRenew: () => void
  onResume: () => void
  onTakeDown: () => void
}) {
  const paused = isPaused(job)
  const days = daysLeft(job)
  const renewable = planned && !job.isFreeJob && !paused && days !== null && days <= 14
  return (
    <div className="group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-5 py-4 transition-colors duration-200 hover:bg-brand-50/50 md:grid-cols-[minmax(0,1fr)_3.5rem_8.5rem_8rem_2.75rem] md:gap-x-6">
      <div className="min-w-0">
        <h2 className="type-heading text-[1.0625rem] wrap-anywhere">
          <a href={`?tab=jobs&edit=${job.id}`} onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); onEdit() }} className="text-ink transition-colors group-hover:text-brand-800 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-(--ring)">{job.title}</a>
        </h2>
        <p className="type-label mt-1 text-[0.9375rem] text-mute wrap-anywhere">{dotted([placeText(job), payText(job.hourly_rate), `Posted ${agoText(postedDays(job)).toLowerCase()}`])}</p>
        {(paused || job.isFreeJob || job.isFeatured || isUrgent(job)) && (
          <p className="mt-2 flex flex-wrap gap-1.5">
            {paused && <Badge tone="stop" dot>Paused</Badge>}
            {job.isFreeJob && <Badge tone="go">Free post</Badge>}
            {job.isFeatured && <Badge tone="accent">Featured</Badge>}
            {isUrgent(job) && <Badge tone="accent">Urgent</Badge>}
          </p>
        )}
      </div>

      <div className="col-span-2 row-start-2 flex items-center gap-4 min-[24rem]:gap-6 md:contents">
        {counts ? <Stat value={counts.views.toLocaleString('en-US')} label={counts.views === 1 ? 'view' : 'views'} /> : <Skeleton className="h-9 w-12" />}
        {counts?.applicants ? <Applied count={counts} onOpen={onApplicants} /> : <Stat value="0" label="applicants" />}
        <div className="ml-auto w-22 min-[24rem]:w-28 md:ml-0 md:w-auto"><TimeLeft job={job} /></div>
      </div>

      <div className="col-start-2 row-start-1 md:col-start-5">
        <Menu>
          <MenuTrigger aria-label={`Actions for ${job.title}`} className={buttonClass({ variant: 'quiet', square: true, className: '-mr-2 text-mute data-[state=open]:bg-brand-50 data-[state=open]:text-brand-700' })}><EllipsisVertical size={19} aria-hidden="true" /></MenuTrigger>
          <MenuContent>
            {paused && <MenuItem onSelect={onResume}><Play aria-hidden="true" />Put back in search</MenuItem>}
            <MenuItem onSelect={onEdit}><PencilLine aria-hidden="true" />Edit</MenuItem>
            {!paused && <MenuItem onSelect={() => window.open(jobPath(job), '_blank', 'noopener')}><ExternalLink aria-hidden="true" />View listing</MenuItem>}
            {!paused && <MenuItem onSelect={() => void copyJobLink(job)}><Link2 aria-hidden="true" />Copy link</MenuItem>}
            <MenuItem onSelect={onDuplicate}><CopyPlus aria-hidden="true" />Duplicate</MenuItem>
            <MenuSeparator />
            {!(job.isFeatured && isUrgent(job)) && !paused && <MenuItem onSelect={onBoost}><Sparkles aria-hidden="true" />Make it stand out</MenuItem>}
            {renewable && <MenuItem onSelect={onRenew}><RotateCw aria-hidden="true" />Renew for {POST_DAYS} days</MenuItem>}
            <MenuItem danger onSelect={onTakeDown}><Trash2 aria-hidden="true" />Take down</MenuItem>
          </MenuContent>
        </Menu>
      </div>
    </div>
  )
}

/** A post whose time ran out. It has one way back, so that gets a button instead of a menu. */
function EndedRow({ job, count, renewable, onApplicants, onRenew, onRepost, onRemove }: {
  job: Job
  count?: Count
  renewable: boolean
  onApplicants: () => void
  onRenew: () => Promise<void>
  onRepost: () => void
  onRemove: () => void
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-5 py-4 md:grid-cols-[minmax(0,1fr)_8.5rem_8rem_2.75rem] md:gap-x-6">
      <div className="min-w-0 max-md:col-span-2">
        <h3 className="type-heading text-[1.0625rem] text-ink wrap-anywhere">{job.title}</h3>
        {/* Views are only counted for a month after a post ends, so none may mean we don't know. */}
        <p className="type-label mt-1 text-[0.9375rem] text-mute wrap-anywhere">{dotted([placeText(job), `Ended ${longDate(job.expiresAt)}`, !!count?.views && plural(count.views, 'view')])}</p>
      </div>
      <div>{!count ? <Skeleton className="h-9 w-16" /> : count.applicants ? <Applied count={count} onOpen={onApplicants} /> : <Stat value="0" label="applicants" />}</div>
      <div className="flex items-center gap-1 md:contents">
        <ActionButton variant="outline" size="sm" aria-label={`${renewable ? 'Renew' : 'Post again'}: ${job.title}`} onAction={renewable ? onRenew : onRepost} className="justify-self-start">{renewable && <RotateCw size={15} aria-hidden="true" />}{renewable ? 'Renew' : 'Post again'}</ActionButton>
        <Button variant="quiet" square aria-label={`Remove ${job.title}`} onClick={onRemove} className="-mr-2 text-mute"><Trash2 size={17} aria-hidden="true" /></Button>
      </div>
    </div>
  )
}

export function Jobs({ jobs, counts, planned, free, onCompose, onApplicants, onBoost, onRenew, onResume, onRepost, onChanged }: {
  jobs: Job[]
  counts: JobCounts | null
  planned: boolean
  /** The first post is still free. */
  free: boolean
  onCompose: (edit?: Job['id']) => void
  onApplicants: (job: Job) => void
  onBoost: (job: Job) => void
  onRenew: (job: Job) => Promise<void>
  onResume: (job: Job) => void
  /** Starts a new post from this one. */
  onRepost: (job: Job) => void
  onChanged: () => void
}) {
  const confirm = useConfirm()
  const [draft, setDraft] = useState(readDraft)
  const [query, setQuery] = useState('')
  const [everyEnded, setEveryEnded] = useState(false)
  const [leaving, setLeaving] = useState<Set<string>>(new Set())
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const listed = jobs.filter((job) => !leaving.has(String(job.id)))
  const shown = listed.filter((job) => words.every((word) => `${job.title} ${placeText(job)} ${job.company}`.toLowerCase().includes(word)))
  const up = shown.filter((job) => !hasEnded(job))
  const over = shown.filter(hasEnded).sort((a, b) => Date.parse(b.expiresAt ?? '') - Date.parse(a.expiresAt ?? ''))
  const current = listed.filter((job) => !hasEnded(job))
  const paused = current.filter(isPaused).length
  const countOf = (job: Job) => counts?.get(String(job.id)) ?? (counts ? { views: job.views ?? 0, applicants: 0, fresh: 0 } : undefined)

  async function takeDown(job: Job) {
    const applicants = counts?.get(String(job.id))?.applicants ?? 0
    const ended = hasEnded(job)
    if (!await confirm({
      title: ended ? 'Remove this post?' : 'Take this post down?',
      body: <><p><strong className="font-semibold text-ink">{job.title}</strong> {ended ? 'will leave your dashboard for good.' : 'will leave search right away, and you can’t put the same post back up.'}</p>{applicants > 0 && <p>You’ll keep {applicants === 1 ? 'its applicant' : `all ${applicants} applicants`}.</p>}</>,
      action: ended ? 'Remove it' : 'Take it down',
      cancel: ended ? 'Keep it' : 'Keep it up',
      danger: true,
    })) return
    const id = String(job.id)
    setLeaving((current) => new Set(current).add(id))
    try {
      await request(`/api/jobs/${encodeURIComponent(id)}`, { method: 'DELETE' })
      toast(ended ? 'Post removed' : 'Post taken down', { detail: job.title })
      onChanged()
    } catch (error) {
      setLeaving((current) => { const next = new Set(current); next.delete(id); return next })
      toast(`Couldn’t ${ended ? 'remove that post' : 'take that post down'}`, { tone: 'error', detail: errorText(error) })
    }
  }

  const started = draft && isStarted(draft) ? draft : null
  return (
    <>
      <SectionHeader title="Job posts" action={(current.length > 0 || started) && <Button variant="accent" onClick={() => onCompose()}><Plus size={18} aria-hidden="true" />Post a job</Button>}>
        {current.length > 0 && `${plural(current.length - paused, 'post')} live${paused ? `, ${paused} paused` : ''}`}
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

        {listed.length > 0 && !shown.length ? (
          <Panel as="div"><p className="px-5 py-10 text-center text-mute">No posts match “{query}”.</p></Panel>
        ) : up.length > 0 ? (
          <Panel as="div">
            <ul className="divide-y divide-hair [&>li:first-child>div]:rounded-t-xl [&>li:last-child>div]:rounded-b-xl">
              {up.map((job) => (
                <li key={job.id}>
                  <Row
                    job={job}
                    counts={countOf(job)}
                    planned={planned}
                    onEdit={() => onCompose(job.id)}
                    onApplicants={() => onApplicants(job)}
                    onBoost={() => onBoost(job)}
                    onDuplicate={() => onRepost(job)}
                    onRenew={() => onRenew(job)}
                    onResume={() => onResume(job)}
                    onTakeDown={() => void takeDown(job)}
                  />
                </li>
              ))}
            </ul>
          </Panel>
        ) : !started && !current.length && (
          <Panel as="div">
            <EmptyState industry={toIndustryId(jobs[0]?.industry) ?? 'construction'} title="No posts up right now" action={<Button variant="accent" onClick={() => onCompose()}><Plus size={18} aria-hidden="true" />{free ? 'Post your first job free' : 'Post a job'}</Button>}>
              {free ? `It takes a few minutes, runs for ${FREE_POST_DAYS} days, and doesn’t need a credit card.` : 'When you post a job, its views and applicants show up here.'}
            </EmptyState>
          </Panel>
        )}

        {current.length > paused && !current.some((job) => job.isFeatured) && (
          <p className="text-[0.9375rem] text-mute">Need more eyes on one? Open its menu and choose <strong className="font-medium text-body">Make it stand out</strong>, from ${jobFeatures.urgent.price}.</p>
        )}

        {over.length > 0 && (
          <section aria-labelledby="ended-title" className="pt-5">
            <h2 id="ended-title" className="type-heading text-lg">Ended</h2>
            <p className="mt-0.5 text-[0.9375rem] text-mute">Out of search, with everyone who applied still here.</p>
            <Panel as="div" className="mt-3">
              <ul className="divide-y divide-hair">
                {(everyEnded || words.length ? over : over.slice(0, FEW)).map((job) => (
                  <li key={job.id}>
                    <EndedRow
                      job={job}
                      count={countOf(job)}
                      renewable={planned && !job.isFreeJob}
                      onApplicants={() => onApplicants(job)}
                      onRenew={() => onRenew(job)}
                      onRepost={() => onRepost(job)}
                      onRemove={() => void takeDown(job)}
                    />
                  </li>
                ))}
              </ul>
              {!everyEnded && !words.length && over.length > FEW && <div className="border-t border-hair px-5"><button type="button" onClick={() => setEveryEnded(true)} className={`${textLink} min-h-12 text-[0.9375rem]`}>Show all {over.length}</button></div>}
            </Panel>
          </section>
        )}
      </div>
    </>
  )
}
