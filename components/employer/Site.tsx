'use client'

import { ArrowRight } from 'lucide-react'
import { useEffect, useRef, type MouseEvent } from 'react'
import { Edge, lotClass, lotTone, MorePlot, OpenLot, Plot, structureFor } from '@/components/brand/Plot'
import { skylineOrder } from '@/components/brand/Structures'
import type { Job } from '@/lib/listings'
import { toIndustryId } from '@/lib/options'
import { plural } from '@/lib/text'
import type { JobCounts } from './Jobs'

const MOST = 12

/**
 * Every live post as a structure on one site. A post lights up when someone new
 * has applied, and the empty lot at the end is where the next one goes.
 */
export function Site({ jobs, counts, lot, onOpen, onPost, onAll }: {
  jobs: Job[]
  counts: JobCounts | null
  /** What to say under the empty lot. */
  lot: string
  onOpen: (job: Job) => void
  onPost: () => void
  onAll: () => void
}) {
  const row = useRef<HTMLDivElement>(null)
  const place = (job: Job) => skylineOrder.indexOf(toIndustryId(job.industry) ?? 'construction')
  const standing = [...jobs].sort((a, b) => place(a) - place(b)).slice(0, MOST)
  const more = jobs.length - standing.length
  const lit = standing.find((job) => counts?.get(String(job.id))?.fresh)

  // On a narrow screen, start where someone is waiting.
  useEffect(() => {
    const target = lit && row.current?.querySelector<HTMLElement>(`[data-post="${CSS.escape(String(lit.id))}"]`)
    if (!row.current || !target || target.offsetLeft + target.clientWidth < row.current.clientWidth) return
    row.current.scrollTo({ left: target.offsetLeft - 24, behavior: 'smooth' })
  }, [lit?.id])

  return (
    <section aria-labelledby="site-title" className="on-dark overflow-hidden rounded-2xl bg-night text-white">
      <div className="flex items-center justify-between gap-4 px-5 pt-3 sm:px-6">
        <h2 id="site-title" className="type-heading text-white">{jobs.length ? plural(jobs.length, 'live post') : 'No live posts'}</h2>
        {jobs.length > 0 && <button type="button" onClick={onAll} className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[0.9375rem] font-medium text-slate-300 transition-colors hover:text-white">See all<span className="sr-only"> posts</span><ArrowRight size={16} aria-hidden="true" /></button>}
      </div>
      <div ref={row} className="no-scrollbar relative -mt-3 flex snap-x snap-proximity overflow-x-auto overscroll-x-contain">
        <Edge />
        {standing.map((job, index) => {
          const { width, sea, Drawing } = structureFor(job.industry)
          const before = index ? structureFor(standing[index - 1].industry) : null
          const count = counts?.get(String(job.id))
          const fresh = count?.fresh ?? 0
          return (
            <a
              key={job.id}
              data-post={job.id}
              href={count?.applicants ? `?tab=applications&job=${job.id}` : `?tab=jobs&edit=${job.id}`}
              onClick={(event: MouseEvent) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
                event.preventDefault()
                onOpen(job)
              }}
              className={lotClass}
            >
              <Plot width={width} sea={sea} shore={sea && !before?.sea} index={index} className={lotTone(fresh > 0)}><Drawing /></Plot>
              <span className="px-2.5 pt-1.5 pb-5">
                <span className="line-clamp-2 text-[0.9375rem] leading-snug font-medium text-slate-100 group-hover:text-white">{job.title}</span>
                <span className="mt-1.5 flex min-h-6 items-center justify-center">
                  {fresh ? <span className="type-label rounded-full bg-accent-500 px-2 text-sm leading-6 text-ink">{fresh} new</span>
                    : <span className="type-label text-sm text-slate-400">{count ? (count.applicants ? plural(count.applicants, 'applicant') : 'No applicants yet') : ' '}</span>}
                </span>
              </span>
            </a>
          )
        })}

        {more > 0 ? (
          <button type="button" onClick={onAll} className={lotClass}>
            <MorePlot index={standing.length} />
            <span className="px-2.5 pt-1.5 pb-5 text-[0.9375rem] leading-snug font-medium text-slate-100">{more} more</span>
          </button>
        ) : (
          <button type="button" onClick={onPost} className={lotClass}>
            <OpenLot index={standing.length} add />
            <span className="px-2.5 pt-1.5 pb-5">
              <span className="block text-[0.9375rem] leading-snug font-medium text-slate-100 group-hover:text-white">{jobs.length ? 'Post another job' : 'Post a job'}</span>
              <span className="type-label mt-1.5 block text-sm leading-6 text-slate-400">{lot}</span>
            </span>
          </button>
        )}
        <Edge grow />
      </div>
    </section>
  )
}
