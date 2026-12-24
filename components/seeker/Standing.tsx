'use client'

import { ArrowRight } from 'lucide-react'
import { useEffect, useRef, type MouseEvent } from 'react'
import { Edge, lotClass, lotTone, MorePlot, OpenLot, Plot, structureFor } from '@/components/brand/Plot'
import { cn } from '@/components/ui/cn'
import type { Application } from '@/lib/seeker'
import { stageOf, type StageId } from '@/lib/stages'
import { steps } from './Track'

const MOST = 6
const vacant: Partial<Record<StageId, string>> = { submitted: 'Nothing waiting', shortlisted: 'No shortlists yet', interviewed: 'No interviews yet' }

/**
 * Every application as a structure on one site, under how far it has got. They
 * light up as employers move them along.
 */
export function Standing({ applications, moved, onOpen, onAll }: {
  applications: Application[]
  /** The ones that have moved since this person last looked. */
  moved: Application[]
  onOpen: (application: Application) => void
  onAll: () => void
}) {
  const row = useRef<HTMLDivElement>(null)
  const at = (stage: StageId) => applications.filter(({ status }) => stageOf(status) === stage)
  const furthest = [...steps].reverse().find(({ value }) => at(value).length)?.value

  // On a narrow screen, start with whatever has gone furthest.
  useEffect(() => {
    const lane = furthest && row.current?.querySelector<HTMLElement>(`[data-lane="${furthest}"]`)
    if (!row.current || !lane || lane.offsetLeft + 160 < row.current.clientWidth) return
    row.current.scrollTo({ left: lane.offsetLeft - 16, behavior: 'smooth' })
  }, [furthest])

  let index = 0
  return (
    <section aria-labelledby="standing-title" className="on-dark overflow-hidden rounded-2xl bg-night text-white">
      <div className="flex items-center justify-between gap-4 px-5 pt-3 sm:px-6">
        <h2 id="standing-title" className="type-heading whitespace-nowrap text-white">Where you stand</h2>
        <button type="button" onClick={onAll} className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[0.9375rem] font-medium whitespace-nowrap text-slate-300 transition-colors hover:text-white">See all<span className="sr-only"> applications</span><ArrowRight size={16} aria-hidden="true" /></button>
      </div>
      <div ref={row} className="no-scrollbar relative mt-1 flex snap-x snap-proximity overflow-x-auto overscroll-x-contain">
        {steps.map(({ value, seeker }, lane) => {
          const here = at(value)
          const shown = here.slice(0, here.length > MOST ? MOST - 1 : MOST)
          return (
            <div key={value} data-lane={value} role="group" aria-label={`${seeker}, ${here.length}`} className={cn('relative flex flex-auto snap-start flex-col', lane > 0 && 'before:absolute before:top-0 before:bottom-24 before:left-0 before:border-l before:border-dashed before:border-slate-600')}>
              <p className="px-5 text-[0.9375rem] font-medium text-slate-300 sm:px-6">{seeker}<span className={cn('type-figure ml-2', here.length ? 'text-white' : 'text-slate-400')}>{here.length}</span></p>
              <div className="flex">
                <Edge />
                {shown.map((application, position) => {
                  const { job } = application
                  const { width, sea, Drawing } = structureFor(job?.industry)
                  const before = position ? structureFor(shown[position - 1].job?.industry) : null
                  const fresh = moved.includes(application)
                  return (
                    <a
                      key={application.id}
                      href={`?tab=applied&application=${application.id}`}
                      onClick={(event: MouseEvent) => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
                        event.preventDefault()
                        onOpen(application)
                      }}
                      className={lotClass}
                    >
                      <Plot width={width} sea={sea} shore={sea && !before?.sea} index={index++} className={lotTone(value !== 'submitted')}><Drawing /></Plot>
                      <span className="px-2.5 pt-1.5 pb-5">
                        <span className="line-clamp-2 text-[0.9375rem] leading-snug font-medium text-slate-100 group-hover:text-white">{job?.title ?? 'A job that’s no longer listed'}</span>
                        <span className="mt-1.5 flex min-h-6 items-center justify-center">
                          {fresh ? <span className="type-label rounded-full bg-accent-500 px-2 text-sm leading-6 text-ink">New</span> : <span className="type-label line-clamp-1 text-sm text-slate-400">{job?.company}</span>}
                        </span>
                      </span>
                    </a>
                  )
                })}
                {here.length > shown.length && (
                  <button type="button" onClick={onAll} className={lotClass}>
                    <MorePlot index={index++} />
                    <span className="px-2.5 pt-1.5 pb-5 text-[0.9375rem] leading-snug font-medium text-slate-100">{here.length - shown.length} more</span>
                  </button>
                )}
                {!here.length && (
                  <span className={lotClass}>
                    <OpenLot index={index++} />
                    <span className="px-2.5 pt-1.5 pb-5 text-[0.9375rem] leading-snug text-slate-400">{vacant[value]}</span>
                  </span>
                )}
                <Edge grow />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
