import type { CSSProperties, ReactNode } from 'react'
import { DRAWING_DEPTH, Ground, structures } from '@/components/brand/Structures'
import { cn } from '@/components/ui/cn'
import { toIndustryId } from '@/lib/options'

const TOP = 194
const SCALE = 0.72

/** The structure for a job, whatever its industry is called. Trades without one get the crane. */
export const structureFor = (industry: string | null | undefined) => structures[toIndustryId(industry) ?? 'construction']

/** The width and layout of one lot with its label underneath. */
export const lotClass = 'group relative flex w-36 shrink-0 snap-start flex-col items-stretch text-center focus-visible:-outline-offset-2 sm:w-42'

/** The two ways a structure is lit: at rest, and in orange when it has news. */
export const lotTone = (lit: boolean) => cn('transition-[color,--drawing-fill]', lit
  ? 'text-accent-500 [--drawing-fill:rgb(251_146_60/0.16)] group-hover:[--drawing-fill:rgb(251_146_60/0.32)]'
  : 'text-brand-200 group-hover:text-white group-hover:[--drawing-fill:rgb(255_255_255/0.1)]')

/** A stretch of ground with one thing standing on it. The ground runs edge to edge, so plots join into a site. */
export function Plot({ width, sea, shore, index = 0, className, children }: { width: number; sea?: boolean; shore?: boolean; index?: number; className?: string; children?: ReactNode }) {
  const box = { viewBox: `0 ${-TOP} ${width} ${TOP + DRAWING_DEPTH}`, width: '100%', height: (TOP + DRAWING_DEPTH) * SCALE }
  return (
    <span aria-hidden="true" className="relative block overflow-hidden">
      <svg {...box} className="drawing absolute inset-0 text-brand-300"><g transform="translate(-960 0)"><Ground width={width + 1920} sea={sea} /></g></svg>
      <svg {...box} className={cn('drawing drawing-trace relative block transition-colors duration-300', className)} style={{ '--i': index * 2 } as CSSProperties}>{children}</svg>
      {shore && <span className="absolute left-0 w-px bg-brand-300" style={{ top: TOP * SCALE, bottom: 0 }} />}
    </span>
  )
}

/** A lot nobody has built on. With `add`, it is one you can start on. */
export function OpenLot({ index, add }: { index?: number; add?: boolean }) {
  return (
    <Plot width={110} index={index} className={cn('text-brand-200', add && 'group-hover:text-white')}>
      <path className="hidden-line" d="M8,0 V-58 L55,-80 L102,-58 V0" />
      {add && <path d="M55,-44 V-20 M43,-32 H67" />}
    </Plot>
  )
}

/** Stands for everything that didn't fit. */
export function MorePlot({ index }: { index?: number }) {
  return <Plot width={110} index={index} className="text-brand-200 group-hover:text-white"><path className="fine" d="M22,0 V-30 H40 V0 M48,0 V-46 H66 V0 M74,0 V-22 H92 V0" /></Plot>
}

/** Bare ground that carries the line out to the edge of the panel. */
export const Edge = ({ grow }: { grow?: boolean }) => <span className={cn('block', grow ? 'min-w-3 flex-1' : 'w-3 shrink-0')}><Plot width={12} /></span>
