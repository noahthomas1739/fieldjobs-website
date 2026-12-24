'use client'

import { useEffect, useRef, type CSSProperties } from 'react'
import { DRAWING_DEPTH, DRAWING_TOP, Ground, skylineOrder, structures } from '@/components/brand/Structures'
import { cn } from '@/components/ui/cn'
import { industryShort, type IndustryId } from '@/lib/options'
import { plural } from '@/lib/text'

/**
 * The industry filter, drawn as one site elevation. On wide screens the whole
 * horizon fits; on narrow ones it scrolls sideways.
 */
export function Skyline({ counts, selected, onToggle }: {
  /** Null while nobody knows yet. A row of zeros would read as no work anywhere. */
  counts: Partial<Record<IndustryId, number>> | null
  selected: IndustryId[]
  onToggle: (industry: IndustryId) => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const first = selected[0]

  // Bring a selection made elsewhere (a link, the filter menu) into view.
  useEffect(() => {
    const row = scroller.current
    const target = first && row?.querySelector<HTMLElement>(`[data-industry="${first}"]`)
    if (!row || !target || row.scrollWidth <= row.clientWidth) return
    row.scrollTo({ left: target.offsetLeft - (row.clientWidth - target.clientWidth) / 2 })
  }, [first])

  // The moving parts rest once they are scrolled out of sight, which is most of the time.
  useEffect(() => {
    const row = scroller.current
    if (!row) return
    const observer = new IntersectionObserver(([entry]) => row.toggleAttribute('data-resting', !entry.isIntersecting))
    observer.observe(row)
    return () => observer.disconnect()
  }, [])

  return (
    <div>
      <div ref={scroller} role="group" aria-label="Filter by industry" className="no-scrollbar scroll-smooth overflow-x-auto overflow-y-hidden overscroll-x-contain">
        <div
          className="mx-auto grid w-[76rem] max-w-[112rem] items-end sm:w-[84rem] xl:w-full"
          style={{ gridTemplateColumns: skylineOrder.map((id) => `minmax(0, ${structures[id].width}fr)`).join(' ') }}
        >
          {skylineOrder.map((id, index) => {
            const { width, sea, Drawing } = structures[id]
            const pressed = selected.includes(id)
            const count = counts && (counts[id] ?? 0)
            return (
              <button
                key={id}
                type="button"
                data-industry={id}
                aria-pressed={pressed}
                aria-label={count === null ? industryShort(id) : `${industryShort(id)}, ${plural(count, 'job')}`}
                onClick={() => onToggle(id)}
                className={cn(
                  'group relative block pt-2 text-left transition-colors duration-300 focus-visible:-outline-offset-2',
                  pressed ? 'text-accent-500' : selected.length ? 'text-brand-300/70 hover:text-white' : 'text-brand-200 hover:text-white',
                )}
              >
                <svg
                  aria-hidden="true"
                  viewBox={`0 ${-DRAWING_TOP} ${width} ${DRAWING_TOP + DRAWING_DEPTH}`}
                  className="drawing drawing-trace pointer-events-none block w-full"
                  style={{ '--i': index } as CSSProperties}
                >
                  <g className={cn(
                    'transition-[--drawing-fill] duration-300',
                    pressed ? '[--drawing-fill:rgb(251_146_60/0.16)]' : 'group-hover:[--drawing-fill:rgb(255_255_255/0.1)]',
                  )}>
                    <Drawing />
                  </g>
                  <g className={cn('transition-colors duration-300', pressed ? 'text-accent-500' : 'text-brand-300')}>
                    <Ground width={width} sea={sea} shore={id === 'defense'} open={id === 'mining' || id === 'offshore'} />
                  </g>
                </svg>
                <span className={cn('type-label flex h-11 flex-col items-center justify-start px-1 text-center text-sm leading-tight whitespace-nowrap')}>
                  <span className={cn('transition-colors', pressed ? 'text-white' : 'text-slate-200 group-hover:text-white')}>{industryShort(id)}</span>
                  <span className={cn('type-figure text-[0.8125rem] transition-colors', pressed ? 'text-accent-500' : 'text-slate-400')}>{count}</span>
                </span>
                <span aria-hidden="true" className={cn('absolute inset-x-2 bottom-0 h-1 origin-center rounded-t-full bg-accent-500 transition-transform duration-300 ease-out', pressed ? 'scale-x-100' : 'scale-x-0')} />
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
