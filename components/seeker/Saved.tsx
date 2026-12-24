'use client'

import { SectionHeader } from '@/components/dashboard/Shell'
import { JobRow } from '@/components/jobs/JobRow'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Badge, EmptyState, Panel, Skeleton } from '@/components/ui/Display'
import { daysLeft } from '@/lib/employer'
import { isOpen, type Job } from '@/lib/listings'
import type { SavedJob } from '@/lib/seeker'
import { plural } from '@/lib/text'
import type { JobHandlers } from './Overview'

/** Says when a job is about to close, and nothing when that is weeks away or unknown. */
export function closingText(job: Job) {
  const days = isOpen(job) ? daysLeft(job) : null
  if (days === null || days < 0 || days > 10) return ''
  return days === 0 ? 'Closes today' : days === 1 ? 'Closes tomorrow' : `Closes in ${days} days`
}

export function Saved({ saves, loading, error, onRetry, saved, applied, onOpenJob, onApply, onToggleSave }: {
  saves: SavedJob[]
  loading: boolean
  error: string | null
  onRetry: () => void
} & JobHandlers) {
  const rows = saves.flatMap(({ job }) => (job ? [job] : []))
  const waiting = rows.filter((job) => isOpen(job) && !applied.has(String(job.id)))
  // What's about to close comes first, then the rest as saved, and closed ones sink to the bottom.
  const rank = (job: Job) => (!isOpen(job) ? 2 : closingText(job) && !applied.has(String(job.id)) ? 0 : 1)
  const ordered = [...rows].sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? (daysLeft(a) ?? 0) - (daysLeft(b) ?? 0) : 0))

  return (
    <>
      <SectionHeader title="Saved jobs" action={rows.length > 0 && <ButtonLink href="/" variant="outline">Find more</ButtonLink>}>
        {loading ? ' ' : waiting.length ? `${plural(waiting.length, 'job')} you haven’t applied to yet.` : rows.length ? 'You’ve applied to everything here that’s still open.' : null}
      </SectionHeader>
      <Panel as="div" className="mt-6 overflow-hidden">
        {loading ? (
          <div role="status" aria-label="Loading saved jobs" className="divide-y divide-hair">{[0, 1, 2].map((row) => <div key={row} className="px-5 py-4"><Skeleton className="h-5 w-2/5" /><Skeleton className="mt-2 h-4 w-1/4" /><Skeleton className="mt-3 h-4 w-3/5" /></div>)}</div>
        ) : rows.length ? (
          <ul className="divide-y divide-hair">
            {ordered.map((job) => {
              const id = String(job.id)
              const open = isOpen(job)
              const closing = applied.has(id) ? '' : closingText(job)
              return (
                <li key={id} data-job={id}>
                  <JobRow
                    as="h2"
                    job={job}
                    href={open ? `/?job=${id}` : `?tab=saved&job=${id}`}
                    saved={saved.has(id)}
                    applied={applied.has(id)}
                    note={!open ? <Badge>Closed</Badge> : closing && <span className="text-accent-700">{closing}</span>}
                    action={open && !applied.has(id) && <Button size="sm" aria-label={`Apply to ${job.title}`} onClick={() => onApply(job)}>Apply</Button>}
                    onOpen={onOpenJob}
                    onToggleSave={onToggleSave}
                  />
                </li>
              )
            })}
          </ul>
        ) : error ? (
          <EmptyState industry="electric-td" title="We couldn’t load your saved jobs" action={<Button onClick={onRetry}>Try again</Button>}>{error}</EmptyState>
        ) : (
          <EmptyState industry="renewable" title="No saved jobs yet" action={<ButtonLink href="/">Find jobs</ButtonLink>}>Use the bookmark on any job to keep it here while you decide.</EmptyState>
        )}
      </Panel>
    </>
  )
}
