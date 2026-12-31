import { Bookmark } from 'lucide-react'
import type { MouseEvent, ReactNode } from 'react'
import { SourceMark } from '@/components/jobs/SourceMark'
import { Badge } from '@/components/ui/Display'
import { cn } from '@/components/ui/cn'
import { industryLabel, durationLabel } from '@/lib/options'
import { agoText, isUrgent, payParts, placeText, postedDays, type Job } from '@/lib/listings'
import { dotted } from '@/lib/text'

/** What a listing looks like in the results: title, company, pay, facts and badges. */
export function JobSummary({ job, title, badges, action, className, as: Title = 'h3' }: { job: Job; title: ReactNode; badges?: ReactNode; action?: ReactNode; className?: string; as?: 'h2' | 'h3' }) {
  const pay = payParts(job.hourly_rate)
  const facts = dotted([placeText(job), durationLabel(job.duration), industryLabel(job.industry)])
  const posted = agoText(postedDays(job))
  return (
    <div className={cn('grid grid-cols-[minmax(0,1fr)_auto] gap-x-4', className)}>
      <div className="min-w-0">
        <Title className="type-heading text-[1.0625rem] wrap-anywhere">{title}</Title>
        <p className="mt-0.5 text-[0.9375rem] text-body wrap-anywhere">{job.company}</p>
      </div>
      <p className="text-right">
        {pay ? (
          <>
            <span className={cn('type-figure block text-ink', pay.unit ? 'text-lg' : 'max-w-32 text-[0.9375rem] leading-snug wrap-anywhere')}>{job.salaryMin && '~'}{pay.amount}</span>
            {pay.unit && <span className="type-label block text-[0.8125rem] text-mute">an hour</span>}
          </>
        ) : <span className="type-label text-[0.8125rem] text-mute">Pay not listed</span>}
      </p>
      <p className={cn('type-label col-span-2 mt-1.5 text-[0.9375rem] text-mute wrap-anywhere', action ? 'sm:col-span-1' : 'pr-9')}>
        <span suppressHydrationWarning>{dotted([facts, posted])}</span>
      </p>
      {badges && <div className={cn('mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5', !action && 'col-span-2')}>{badges}</div>}
      {action && <div className="col-start-2 row-start-3 mt-2.5 self-end justify-self-end sm:row-span-2 sm:row-start-2">{action}</div>}
    </div>
  )
}

export function JobRow({ job, href, selected = false, saved, applied, seen = false, isNew = false, note, action, as, onOpen, onToggleSave }: {
  job: Job
  href: string
  selected?: boolean
  saved: boolean
  applied: boolean
  seen?: boolean
  isNew?: boolean
  /** Why this job is here, or what is about to happen to it. */
  note?: ReactNode
  /** Sits beside the bookmark. */
  action?: ReactNode
  as?: 'h2' | 'h3'
  onOpen: (job: Job) => void
  onToggleSave: (job: Job) => void
}) {
  function open(event: MouseEvent<HTMLAnchorElement>) {
    // A modified click still opens the listing in its own tab.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    onOpen(job)
  }

  return (
    <article
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'group relative transition-colors duration-200',
        selected ? 'bg-brand-50' : job.isFeatured ? 'bg-accent-50/60 hover:bg-accent-50' : 'bg-white hover:bg-brand-50/50',
      )}
    >
      <span aria-hidden="true" className={cn('absolute inset-y-0 left-0 w-1 origin-center bg-brand-600 transition-transform duration-300 ease-out', selected ? 'scale-y-100' : 'scale-y-0')} />
      <JobSummary
        as={as}
        job={job}
        className="px-5 py-4"
        // The link stretches over the row, so the whole row is one target.
        title={<a href={href} data-job-link onClick={open} className={cn('after:absolute after:inset-0 after:content-[""] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-(--ring)', seen && !selected ? 'text-body' : 'text-ink group-hover:text-brand-800')}>{job.title}</a>}
        badges={(applied || job.isFeatured || isUrgent(job) || isNew || note || job.isExternal) && (
          <>
            {applied && <Badge tone="go" dot>Applied</Badge>}
            {isNew && !applied && <Badge tone="brand" dot>New</Badge>}
            {job.isFeatured && <Badge tone="accent">Featured</Badge>}
            {isUrgent(job) && <Badge tone="accent">Urgent</Badge>}
            {job.isExternal && <SourceMark job={job} className="text-sm" />}
            {note && <span className="type-label min-w-0 text-sm text-mute">{note}</span>}
          </>
        )}
        action={action && <span className="relative z-1 block pr-10">{action}</span>}
      />
      {!job.isExternal && (
        <button
          type="button"
          aria-pressed={saved}
          aria-label={`Save ${job.title}`}
          onClick={() => onToggleSave(job)}
          className={cn('absolute right-2 z-1 grid size-11 place-items-center rounded-lg transition-colors', action ? 'bottom-3' : 'bottom-1.5', saved ? 'text-accent-600' : 'text-control hover:text-brand-700')}
        >
          <Bookmark key={String(saved)} size={19} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} className={cn(saved && 'animate-pop')} />
        </button>
      )}
    </article>
  )
}
