import type { CSSProperties, ReactNode } from 'react'
import { DRAWING_DEPTH, DRAWING_TOP, Ground, skylineOrder, structures } from '@/components/brand/Structures'
import { cn } from '@/components/ui/cn'
import type { IndustryId } from '@/lib/options'

/**
 * The whole site elevation as scenery. It pans so the chosen industry stands at
 * `--focus` (a position across the container) and lights that structure up.
 */
export function Horizon({ industry = null, lit, lot, scale = 1.3, className }: {
  industry?: IndustryId | null
  /** Lights these instead of only the chosen one. */
  lit?: readonly string[]
  /** An extra lot in the middle of the site, which takes the focus. */
  lot?: { width: number; drawing: ReactNode }
  scale?: number
  className?: string
}) {
  const site: { id: string; width: number; sea?: boolean; drawing: ReactNode }[] = skylineOrder.map((id) => {
    const { width, sea, Drawing } = structures[id]
    return { id, width, sea, drawing: <Drawing /> }
  })
  if (lot) site.splice(skylineOrder.indexOf('construction'), 0, { id: 'lot', ...lot })
  const index = site.findIndex(({ id }) => id === (lot ? 'lot' : industry ?? 'construction'))
  const before = site.slice(0, index).reduce((sum, { width }) => sum + width, 0)
  const center = (before + site[index].width / 2) * scale
  return (
    <div aria-hidden="true" className={cn('pointer-events-none overflow-hidden', className)}>
      <div
        className="flex w-max translate-x-[calc(var(--focus,50vw)-var(--center))] transition-transform duration-1000 ease-sheet"
        style={{ '--center': `${center}px` } as CSSProperties}
      >
        {site.map(({ id, width, sea, drawing }, i) => {
          const on = lit ? lit.includes(id) : id === industry
          const dim = lit ? lit.length > 0 : industry
          return (
            <svg
              key={id}
              viewBox={`0 ${-DRAWING_TOP} ${width} ${DRAWING_TOP + DRAWING_DEPTH}`}
              width={width * scale}
              height={(DRAWING_TOP + DRAWING_DEPTH) * scale}
              className="drawing drawing-trace shrink-0"
              style={{ '--i': Math.abs(i - index) } as CSSProperties}
            >
              <g className={cn('transition-[color,--drawing-fill] duration-500', on ? 'text-accent-500 [--drawing-fill:rgb(251_146_60/0.16)]' : dim ? 'text-brand-300/60' : 'text-brand-200/85')}>{drawing}</g>
              <g className="text-brand-300"><Ground width={width} sea={sea} shore={id === 'defense'} open={id === 'mining' || id === 'offshore'} /></g>
            </svg>
          )
        })}
      </div>
    </div>
  )
}
