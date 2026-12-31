import { adzunaLabelClass, listingRel, sourceHome, sourceName } from '@/lib/job-sources'
import { cn } from '@/components/ui/cn'
import type { Job } from '@/lib/listings'

/** TOS attribution on every displayed imported listing (row and detail). */
export function SourceMark({ job, className }: { job: Pick<Job, 'source' | 'isExternal'>; className?: string }) {
  if (!job.isExternal || !job.source) return null
  const home = sourceHome(job.source)
  const name = sourceName(job.source)
  if (job.source === 'adzuna' && home) {
    return (
      <a
        href={home}
        target="_blank"
        rel={listingRel(job.source)}
        className={cn(adzunaLabelClass(), className)}
      >
        Adzuna
      </a>
    )
  }
  if (home) {
    return (
      <a href={home} target="_blank" rel={listingRel(job.source)} className={cn('font-medium underline underline-offset-4', className)}>
        {name}
      </a>
    )
  }
  return <span className={className}>{name}</span>
}
