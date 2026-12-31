'use client'

import { ArrowUpRight, Bookmark, Check, Share2 } from 'lucide-react'
import { Structure } from '@/components/brand/Structures'
import { DataPlate } from '@/components/jobs/DataPlate'
import { SourceMark } from '@/components/jobs/SourceMark'
import { shareJob } from '@/components/jobs/share'
import { Button } from '@/components/ui/Button'
import { Badge, Notice } from '@/components/ui/Display'
import { cn } from '@/components/ui/cn'
import { JobDescription } from '@/lib/formatJobDescription'
import { listingRel, sourceName } from '@/lib/job-sources'
import { experienceLabel, toIndustryId } from '@/lib/options'
import { agoText, isUrgent, postedDays, type Job } from '@/lib/listings'

export function JobActions({ job, saved, applied, onApply, onToggleSave, className }: {
  job: Job
  saved: boolean
  applied: boolean
  onApply: (job: Job) => void
  onToggleSave: (job: Job) => void
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {applied
        ? <span className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-go-50 px-4 font-semibold text-go-700 sm:flex-none"><Check size={18} aria-hidden="true" /> Applied</span>
        : <Button variant="accent" onClick={() => onApply(job)} className="flex-1 px-7 sm:flex-none">Apply</Button>}
      {!job.isExternal && (
        <Button variant="outline" aria-pressed={saved} onClick={() => onToggleSave(job)}>
          <Bookmark key={String(saved)} size={18} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} className={cn(saved && 'animate-pop text-accent-600')} />
          {saved ? 'Saved' : 'Save'}
        </Button>
      )}
      <Button variant="outline" square aria-label="Share this job" onClick={() => void shareJob(job)}><Share2 size={18} aria-hidden="true" /></Button>
    </div>
  )
}

/** The full listing. Used in the side pane on wide screens and a sheet on small ones. */
export function JobDetail({ job, heading = true, sent = false }: { job: Job; heading?: boolean; /** Reading it again after applying. */ sent?: boolean }) {
  const industry = toIndustryId(job.industry)
  const sections = [
    { title: 'About the job', text: job.description },
    { title: 'What you’ll need', text: job.requirements, oneItemPerLine: true },
    { title: 'Benefits', text: job.benefits, oneItemPerLine: true },
  ].filter((section) => section.text)

  return (
    <div className="@container">
      <div className="relative">
        {heading && industry && (
          <Structure key={String(job.id)} industry={industry} trace crop={3} className="pointer-events-none absolute right-0 bottom-0 hidden h-28 w-36 text-brand-300 @xl:block" />
        )}
        <div className={cn(heading && industry && '@xl:pr-40')}>
          <div className="flex flex-wrap items-center gap-1.5">
            {job.isFeatured && <Badge tone="accent">Featured</Badge>}
            {isUrgent(job) && <Badge tone="accent">Urgent</Badge>}
            {job.badges?.filter((badge) => badge !== 'featured' && badge !== 'urgent').map((badge) => <Badge key={badge}>{badge.charAt(0).toUpperCase() + badge.slice(1).replaceAll('-', ' ')}</Badge>)}
            <span suppressHydrationWarning className="type-label text-sm text-mute">Posted {agoText(postedDays(job)).toLowerCase()}</span>
          </div>
          {heading && <h2 className="type-title mt-2 text-[1.75rem] wrap-anywhere">{job.title}</h2>}
          <p className={cn('text-lg text-body wrap-anywhere', heading ? 'mt-1' : 'mt-2')}>{job.company}</p>
        </div>
      </div>

      <DataPlate job={job} experience={experienceLabel(job.classification)} className="mt-5" />

      {job.isExternal && !sent && (
        <Notice className="mt-4">
          {job.source === 'adzuna' ? (
            <>
              This listing comes from <SourceMark job={job} />. We don’t email the advertiser — apply on the original listing.
            </>
          ) : job.source === 'usajobs' ? (
            <>
              This listing comes from <SourceMark job={job} />. FieldJobs is not operated, sponsored, approved, or endorsed by OPM.
              Apply on the official USAJOBS announcement. Retrieved {agoText(postedDays(job)).toLowerCase() || 'recently'}.
            </>
          ) : job.source === 'remoteok' ? (
            <>
              This listing comes from <SourceMark job={job} />. Apply on the Remote OK listing.
            </>
          ) : (
            <>
              This listing comes from {sourceName(job.source)}. Apply on the original listing — we don’t email the advertiser.
            </>
          )}
          {job.externalUrl && (
            <> <a href={job.externalUrl} target="_blank" rel={listingRel(job.source)} className="inline-flex items-center gap-1 font-medium underline underline-offset-4">Original listing<ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a></>
          )}
        </Notice>
      )}

      {sections.map(({ title, ...section }) => (
        <section key={title} className="mt-7">
          <h3 className="type-heading text-lg">{title}</h3>
          <JobDescription {...section} className="mt-2 max-w-[68ch] leading-relaxed text-body wrap-anywhere" />
        </section>
      ))}
    </div>
  )
}
