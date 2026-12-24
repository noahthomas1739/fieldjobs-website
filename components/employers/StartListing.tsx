'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Horizon } from '@/components/brand/Horizon'
import { JobSummary } from '@/components/jobs/JobRow'
import { Button } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { SelectField, TextField } from '@/components/ui/Field'
import { useConfirm } from '@/components/ui/Confirm'
import { useFreePost } from '@/hooks/useFreePost'
import { emptyDraft, writeDraft } from '@/lib/job-draft'
import { INDUSTRIES, REGIONS, toIndustryId } from '@/lib/options'
import { FREE_POST_DAYS } from '@/lib/plans'

/** The page's opening: the visitor starts on their real listing, and it follows them through sign-up. */
export function StartListing() {
  const router = useRouter()
  const confirm = useConfirm()
  const { isSeeker, eligible, loading, href } = useFreePost()
  const [draft, setDraft] = useState({ title: '', industry: '', region: '', hourlyRate: '' })
  const free = eligible || isSeeker || loading
  const set = (changes: Partial<typeof draft>) => setDraft({ ...draft, ...changes })

  async function start(event: FormEvent) {
    event.preventDefault()
    writeDraft({ ...emptyDraft, ...draft })
    if (isSeeker && !await confirm({
      title: 'Posting needs an employer account',
      body: 'You’re signed in as a job seeker. You can set up a separate employer account with a different email.',
      action: 'Set one up',
    })) return
    router.push(href)
  }

  return (
    <section aria-labelledby="page-title" className="on-dark relative isolate overflow-hidden bg-night text-white">
      <div className="mx-auto grid max-w-[88rem] gap-x-14 gap-y-7 px-4 pt-7 sm:px-6 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_27rem] lg:px-8 lg:pb-14 xl:gap-x-20">
        <div className="lg:min-h-[35rem]">
          <h1 id="page-title" className="type-display text-[clamp(2.375rem,5vw,4.25rem)] text-white">Crew up your next job.</h1>
          <p className="mt-4 max-w-xl text-[1.0625rem] leading-relaxed text-slate-300 sm:text-xl">
            Put your opening in front of welders, linemen, health physics techs, millwrights and engineers who work on site for a living.
          </p>
        </div>

        <form onSubmit={start} aria-labelledby="start-title" className="z-1 rounded-2xl bg-white p-5 text-body shadow-sheet [--ring:var(--color-brand-600)] sm:p-6">
          <h2 id="start-title" className="type-title text-[1.375rem]">Start with the job</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <TextField label="Job title" className="sm:col-span-2" value={draft.title} onChange={(event) => set({ title: event.target.value })} placeholder="Certified pipe welder, 6G" />
            <SelectField label="Industry" value={draft.industry} onChange={(event) => set({ industry: event.target.value })} placeholder="Choose one" options={INDUSTRIES} />
            <SelectField label="Region" value={draft.region} onChange={(event) => set({ region: event.target.value })} placeholder="Choose one" options={REGIONS} />
            <TextField label="Hourly pay" className="sm:col-span-2" lead="$" value={draft.hourlyRate} onChange={(event) => set({ hourlyRate: event.target.value.replace(/^\$/, '') })} placeholder="42–50" />
          </div>

          <div aria-live="polite" className="mt-5 rounded-xl bg-paper p-1.5">
            <p className="type-label px-2.5 pt-1 pb-1.5 text-[0.8125rem] text-mute">What job seekers will see</p>
            <JobSummary
              className="rounded-lg border border-line bg-white px-4 py-3.5"
              title={<span className={cn(!draft.title && 'text-faint')}>{draft.title || 'Your job title'}</span>}
              job={{ id: 'draft', title: draft.title, company: 'Your company', industry: draft.industry, region: draft.region, hourly_rate: draft.hourlyRate, created_at: undefined }}
            />
          </div>

          <Button type="submit" variant="accent" size="lg" className="mt-5 w-full">{free ? 'Post it free' : 'Finish and post'}</Button>
          {free && <p className="mt-2.5 text-center text-sm text-mute">Free for {FREE_POST_DAYS} days. No credit card required.</p>}
        </form>
      </div>

      <Horizon industry={toIndustryId(draft.industry)} className="-mt-16 [--focus:50vw] lg:absolute lg:inset-x-0 lg:bottom-0 lg:-z-1 lg:mt-0 lg:[--focus:31vw]" />
    </section>
  )
}
