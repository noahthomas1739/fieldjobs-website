'use client'

import { ArrowLeft, ArrowUpRight, Eye, Link2, ListPlus } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { SectionHeader } from '@/components/dashboard/Shell'
import { JobDetail } from '@/components/jobs/JobDetail'
import { JobSummary } from '@/components/jobs/JobRow'
import { copyJobLink } from '@/components/jobs/share'
import { Button, buttonClass, textLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Badge, Notice, Panel, SuccessMark } from '@/components/ui/Display'
import { Choices, SelectField, TextArea, TextField } from '@/components/ui/Field'
import { Sheet } from '@/components/ui/Overlay'
import { toast } from '@/components/ui/Toast'
import { useValidation } from '@/components/ui/useValidation'
import { errorText, request, RequestError } from '@/lib/http'
import { clearDraft, draftFrom, emptyDraft, isStarted, listingFrom, readDraft, toJobData, writeDraft, type JobDraft } from '@/lib/job-draft'
import { jobPath, parsePay, payParts, weeklyGross, type Job } from '@/lib/listings'
import { DURATIONS, EXPERIENCE_YEARS, INDUSTRIES, POSTABLE_JOB_TYPES, REGIONS } from '@/lib/options'
import { FREE_POST_DAYS, jobFeatures, POST_DAYS, usd, type JobFeature } from '@/lib/plans'

/** How many more posts this account can publish, and on what terms. */
export type Allowance = { kind: 'free' } | { kind: 'open'; left: number } | { kind: 'full'; limit: number } | { kind: 'overdue' } | { kind: 'none' }

/** Edits someone walked away from, held for as long as this tab is open. */
const unsaved = new Map<string, JobDraft>()

const OUTLINE = '**What you’ll do**\n- \n\n**Schedule**\n- \n\n**Travel and per diem**\n- '

function publishNote(allowance: Allowance) {
  if (allowance.kind === 'free') return `Free for ${FREE_POST_DAYS} days. No credit card required.`
  if (allowance.kind === 'open') {
    const uses = allowance.left === 1 ? ' Uses your last open post.' : Number.isFinite(allowance.left) ? ` Uses 1 of your ${allowance.left} open posts.` : ''
    return `Live for ${POST_DAYS} days.${uses}`
  }
  if (allowance.kind === 'full') return `${allowance.limit === 1 ? 'The post you paid for is' : `All ${allowance.limit} of your posts are`} live. You can add more when you publish.`
  if (allowance.kind === 'overdue') return 'Your plan can publish again once your last payment goes through.'
  return 'You’ll choose how to pay when you publish.'
}

function payHint(text: string) {
  const parts = payParts(text)
  const pay = parsePay(text)
  if (!parts) return 'One rate, or a range like 42–50.'
  if (!parts.unit || !pay) return `Shown as “${parts.amount}”.`
  const [low, high] = [pay.min, pay.max].map((rate) => (Math.round(weeklyGross(rate, 60) / 10) * 10).toLocaleString('en-US'))
  return `Shown as ${parts.amount} an hour. A 60-hour week pays about $${low}${high === low ? '' : `–${high}`}.`
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="px-5 py-6 sm:px-6">
      <h2 className="type-heading text-lg">{title}</h2>
      <div className="mt-4 grid gap-x-5 gap-y-5 sm:grid-cols-2">{children}</div>
    </section>
  )
}

/** Writes or edits a post, with the finished listing taking shape beside the form. */
export function JobComposer({ userId, job, companyName, allowance, onClose, onPublished, onSaved, onNeedsPlan }: {
  userId: string
  /** Edits this post instead of starting one. */
  job?: Job
  companyName: string
  allowance: Allowance
  onClose: () => void
  onPublished: (job: Job, free: boolean) => void
  onSaved: () => void
  onNeedsPlan: () => void
}) {
  const [draft, setDraft] = useState<JobDraft>(() => {
    if (job) return unsaved.get(String(job.id)) ?? draftFrom(job)
    const saved = readDraft()
    return { ...emptyDraft, ...saved, company: saved?.company || companyName }
  })
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')
  const [previewing, setPreviewing] = useState(false)
  const { errors, validate, onInput } = useValidation()
  const description = useRef<HTMLTextAreaElement>(null)

  const changed = !!job && JSON.stringify(draft) !== JSON.stringify(draftFrom(job))
  const leaving = useRef({ draft, changed })
  leaving.current = { draft, changed }

  function set(changes: Partial<JobDraft>) {
    const next = { ...draft, ...changes }
    setDraft(next)
    if (!job) writeDraft(next)
  }
  const bind = (key: keyof JobDraft) => ({ name: key, value: draft[key], onChange: (event: { target: { value: string } }) => set({ [key]: event.target.value }) })

  // However someone leaves an edit, nothing is lost and one tap brings it back.
  useEffect(() => {
    if (!job) return
    unsaved.delete(String(job.id))
    const warn = (event: BeforeUnloadEvent) => { if (leaving.current.changed) event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      if (!leaving.current.changed) return
      unsaved.set(String(job.id), leaving.current.draft)
      toast('Your changes weren’t saved', {
        tone: 'info',
        detail: job.title,
        action: { label: 'Keep editing', onClick: () => window.history.pushState(null, '', `?tab=jobs&edit=${job.id}`) },
      })
    }
  }, [])

  function insertOutline() {
    set({ description: OUTLINE })
    requestAnimationFrame(() => {
      const start = OUTLINE.indexOf('- ') + 2
      description.current?.focus()
      description.current?.setSelectionRange(start, start)
    })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !validate(event.currentTarget)) return
    setSaving(true)
    setFailure('')
    const jobData = toJobData(draft)
    try {
      if (job) {
        await request('/api/jobs/edit', { method: 'PUT', body: { jobId: job.id, userId, jobData } })
        leaving.current.changed = false
        toast('Changes saved', { detail: jobData.title })
        onSaved()
        return
      }
      const free = allowance.kind === 'free'
      const { job: created } = await request<{ job: { id: Job['id'] } }>(free ? '/api/free-job/create' : '/api/jobs', {
        body: free ? { userId, jobData } : { ...jobData, userId },
      })
      clearDraft()
      onPublished({ ...listingFrom(draft), hourly_rate: jobData.hourlyRate, id: created.id }, free)
    } catch (error) {
      if (error instanceof RequestError && error.data.needsUpgrade) onNeedsPlan()
      else setFailure(errorText(error))
      setSaving(false)
    }
  }

  const listing = listingFrom({ ...draft, title: draft.title || 'Your job title', company: draft.company || 'Your company' })
  // A new industry redraws the site drawing in the preview.
  const preview = { ...listing, id: `draft-${draft.industry}`, created_at: job?.created_at ?? listing.created_at }

  return (
    <div>
      <button type="button" onClick={onClose} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[0.9375rem] font-medium text-mute transition-colors hover:text-brand-700"><ArrowLeft size={17} aria-hidden="true" />Job posts</button>
      <SectionHeader
        title={job ? 'Edit post' : 'New post'}
        className="mt-1"
        action={!job && isStarted(draft) && <Button variant="quiet" onClick={() => {
          const discarded = draft
          clearDraft()
          setDraft({ ...emptyDraft, company: companyName })
          toast('Draft cleared', { tone: 'info', action: { label: 'Undo', onClick: () => { setDraft(discarded); writeDraft(discarded) } } })
        }}>Start over</Button>}
      >
        {job ? job.title : isStarted(draft) ? 'Your draft is saved in this browser as you type.' : 'Fill in what you know. It saves as you go.'}
      </SectionHeader>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,29rem)]">
        <div>
          <form id="job-form" noValidate onSubmit={submit} onInput={onInput} className="[&_:is(input,select,textarea,button)]:scroll-mb-32 [&_:is(input,select,textarea,button)]:scroll-mt-16">
            <Panel as="div" className="divide-y divide-line">
              <Part title="The role">
                <TextField label="Job title" {...bind('title')} className="sm:col-span-2" placeholder="Certified pipe welder, 6G" required data-required="Give the job a title" error={errors.title} hint="Lead with the trade. Add the certification or shift if it matters." />
                <TextField label="Company" {...bind('company')} autoComplete="organization" required data-required="Enter the company name job seekers will see" error={errors.company} />
                <SelectField label="Industry" {...bind('industry')} placeholder="Choose one" options={INDUSTRIES} required data-required="Choose the industry, so the right people find this" error={errors.industry} />
                <div className="sm:col-span-2">
                  <Choices label="Type of work" options={POSTABLE_JOB_TYPES} value={draft.jobType as 'project-hire' | 'in-house'} onChange={(jobType) => set({ jobType })} className="sm:grid-cols-2" />
                </div>
              </Part>
              <Part title="Where and when">
                <SelectField label="Region" {...bind('region')} placeholder="Choose one" options={REGIONS} required data-required="Choose where the work is" error={errors.region} />
                <SelectField label="Experience" optional {...bind('classification')} placeholder="Any" options={EXPERIENCE_YEARS} />
                <SelectField label="Duration" optional {...bind('duration')} placeholder="Not sure yet" options={DURATIONS} />
                <TextField label="Start date" optional type="date" {...bind('startDate')} />
              </Part>
              <Part title="Pay">
                <TextField label="Hourly pay" {...bind('hourlyRate')} lead="$" inputMode="text" className="sm:col-span-2" placeholder="42–50" required data-required="Enter the hourly pay" error={errors.hourlyRate} hint={<span aria-live="polite">{payHint(draft.hourlyRate)}</span>} />
              </Part>
              <Part title="In your words">
                <div className="relative sm:col-span-2">
                  <TextArea ref={description} label="About the job" {...bind('description')} rows={8} placeholder="What the work is, the shifts, per diem, and who they’ll be working with." required data-required="Describe the work" error={errors.description} hint="Start a line with a dash for a list. Put two asterisks on each side of a line to make it a heading." />
                  {!draft.description && <button type="button" onClick={insertOutline} className={cn(textLink, 'absolute -top-3 right-0 inline-flex min-h-11 animate-fade items-center gap-1.5 text-sm')}><ListPlus size={16} aria-hidden="true" />Use an outline</button>}
                </div>
                <TextArea label="What they’ll need" optional {...bind('requirements')} placeholder={'Current RWP training\nOSHA 30\nAble to pass a site background check'} hint="One to a line." />
                <TextArea label="Benefits" optional {...bind('benefits')} placeholder={'Per diem\nMileage\nHealth from day one'} hint="One to a line." />
              </Part>
            </Panel>
          </form>
          {failure && <Notice tone="stop" role="alert" className="mt-4">{failure}</Notice>}
          <div className="sticky bottom-0 z-20 mt-4 border-line bg-white py-3 shadow-float max-sm:-mx-4 max-sm:border-t max-sm:px-4 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-4 sm:rounded-xl sm:border sm:px-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <p className="min-w-0 flex-1 basis-56 text-sm text-mute">{job ? (changed ? 'You have changes to save.' : 'Nothing changed yet.') : publishNote(allowance)}</p>
              <div className="flex gap-2 max-sm:w-full">
                <Button variant="outline" onClick={() => setPreviewing(true)} className="max-sm:flex-1 xl:hidden"><Eye size={18} aria-hidden="true" />Preview</Button>
                {job && <Button variant="outline" onClick={onClose} className="max-xl:hidden">Cancel</Button>}
                <Button type="submit" form="job-form" variant="accent" loading={saving} disabled={!!job && !changed} className="px-6 max-sm:flex-1">{job ? 'Save changes' : allowance.kind === 'free' ? 'Publish free' : 'Publish'}</Button>
              </div>
            </div>
          </div>
        </div>

        <section aria-label="Preview" className="sticky top-6 hidden max-h-[calc(100dvh-3rem)] flex-col rounded-xl border border-line bg-[radial-gradient(var(--color-line)_1px,transparent_1px)] bg-size-[16px_16px] xl:flex">
          <p className="type-label px-5 pt-3.5 pb-2 text-sm text-mute"><span className="rounded bg-paper px-1.5 py-0.5">What job seekers will see</span></p>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4">
            <div inert className="rounded-lg bg-white px-5 py-5 shadow-float"><JobDetail job={preview} /></div>
          </div>
        </section>
      </div>

      <Sheet open={previewing} onClose={() => setPreviewing(false)} title={listing.title} description="What job seekers will see">
        <div inert><JobDetail job={preview} heading={false} /></div>
      </Sheet>
    </div>
  )
}

/** The moment after publishing: proof that it's live, a link to share and the two upgrades. */
export function Published({ job, free, onBoost, onAnother, onClose }: { job: Job; free: boolean; onBoost: (feature: JobFeature) => void; onAnother: () => void; onClose: () => void }) {
  return (
    <div className="mx-auto max-w-2xl py-4 text-center sm:py-8">
      <SuccessMark className="mx-auto size-16" />
      <h1 id="section-title" tabIndex={-1} className="type-title mt-5 text-[2rem] sm:text-[2.5rem]">Your job is live</h1>
      <p className="mx-auto mt-2 max-w-md text-[1.0625rem] leading-relaxed text-mute">It runs for {free ? FREE_POST_DAYS : POST_DAYS} days. We’ll email you each time someone applies.</p>

      <Panel as="div" className="mt-7 animate-rise overflow-hidden text-left [animation-delay:180ms]">
        <JobSummary as="h2" job={job} title={job.title} badges={<Badge tone="brand" dot>New</Badge>} className="px-5 py-4" />
        <div className="flex flex-wrap gap-2 border-t border-line bg-paper px-5 py-3">
          <a href={jobPath(job)} target="_blank" rel="noopener" className={buttonClass({ variant: 'outline', size: 'sm' })}>View listing<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
          <Button variant="outline" size="sm" onClick={() => void copyJobLink(job)}><Link2 size={16} aria-hidden="true" />Copy link</Button>
        </div>
      </Panel>

      <section aria-labelledby="boost-title" className="mt-8 animate-rise text-left [animation-delay:260ms]">
        <h2 id="boost-title" className="type-heading text-lg">Make it stand out</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {(['featured', 'urgent'] as const).map((id) => (
            <Panel as="div" key={id} className="flex flex-col items-start px-5 py-4">
              <Badge tone="accent">{jobFeatures[id].name}</Badge>
              <p className="mt-2 text-[0.9375rem] leading-relaxed">{jobFeatures[id].about}</p>
              <div className="mt-auto pt-4"><Button variant="outline" size="sm" onClick={() => onBoost(id)}>Add for {usd(jobFeatures[id].price)}</Button></div>
            </Panel>
          ))}
        </div>
      </section>

      <div className="mt-8 flex flex-col-reverse justify-center gap-2 sm:flex-row">
        <Button variant="quiet" onClick={onAnother}>Post another</Button>
        <Button onClick={onClose}>Go to your job posts</Button>
      </div>
    </div>
  )
}
