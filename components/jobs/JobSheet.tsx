'use client'

import { JobActions, JobDetail } from '@/components/jobs/JobDetail'
import { Notice } from '@/components/ui/Display'
import { Sheet } from '@/components/ui/Overlay'
import { useLast } from '@/hooks/useLast'
import { isOpen, type Job } from '@/lib/listings'

/** A listing over whatever page it was opened from. */
export function JobSheet({ job, onClose, saved, applied, onApply, onToggleSave }: {
  job: Job | null
  onClose: () => void
  saved: ReadonlySet<string>
  applied: ReadonlySet<string>
  onApply: (job: Job) => void
  onToggleSave: (job: Job) => void
}) {
  const shown = useLast(job)
  const id = String(shown?.id)
  const open = !!shown && isOpen(shown)
  return (
    <Sheet
      open={!!job}
      onClose={onClose}
      title={shown?.title ?? 'Job details'}
      returnFocus={() => document.querySelector<HTMLElement>(`[data-job="${CSS.escape(id)}"] [data-job-link]`)}
      footer={open && <JobActions job={shown} saved={saved.has(id)} applied={applied.has(id)} onApply={onApply} onToggleSave={onToggleSave} />}
    >
      {shown && !open && <Notice tone="accent" className="mb-4">This job has closed. You can still read it here.</Notice>}
      {shown && <JobDetail job={shown} heading={false} />}
    </Sheet>
  )
}
