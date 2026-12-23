import type { ReactNode } from 'react'
import type { IndustryId } from '@/lib/options'
import { Structure } from '@/components/brand/Structures'
import { cn } from './cn'

type Tone = 'neutral' | 'brand' | 'accent' | 'go' | 'stop'

const tones: Record<Tone, string> = {
  neutral: 'bg-hair text-body',
  brand: 'bg-brand-50 text-brand-800',
  accent: 'bg-accent-200 text-accent-700',
  go: 'bg-go-50 text-go-700',
  stop: 'bg-stop-50 text-stop-700',
}

/** `after` is for a badge that follows text. Its gap is a space, not a margin, so a badge that wraps starts flush with the line above. */
export function Badge({ tone = 'neutral', dot, after, children, className }: { tone?: Tone; dot?: boolean; after?: boolean; children: ReactNode; className?: string }) {
  return (
    <>
      {after && <span className="[word-spacing:0.25rem]"> </span>}
      <span className={cn('type-label inline-flex min-h-6 items-center gap-1.5 rounded-md px-2 text-[0.8125rem] whitespace-nowrap', tones[tone], className)}>
        {dot && <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />}
        {children}
      </span>
    </>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn('block animate-shimmer rounded-md bg-line/70', className)} />
}

/** A labelled bar. `value` may exceed `max`; the bar stops at full. */
export function Meter({ label, value, max, tone = 'brand', className }: { label: string; value: number; max: number; tone?: 'brand' | 'accent'; className?: string }) {
  const share = max > 0 ? Math.min(value / max, 1) : 0
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} className={cn('h-2 overflow-hidden rounded-full bg-hair', className)}>
      <div className={cn('h-full rounded-full transition-[width] duration-700 ease-out', tone === 'brand' ? 'bg-brand-600' : 'bg-accent-600')} style={{ width: `${share * 100}%` }} />
    </div>
  )
}

export function Panel({ children, className, as: Tag = 'section', ...props }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article'; 'aria-label'?: string; 'aria-labelledby'?: string }) {
  return <Tag className={cn('rounded-xl border border-line bg-white', className)} {...props}>{children}</Tag>
}

/** Says what is missing and offers the next step. */
export function EmptyState({ industry = 'construction', title, children, action, compact, as: Title = 'h2' }: {
  industry?: IndustryId
  title: string
  children?: ReactNode
  action?: ReactNode
  compact?: boolean
  /** `h1` when this is all there is on the page, `h3` inside a panel that already has a heading. */
  as?: 'h1' | 'h2' | 'h3'
}) {
  return (
    <div className={cn('mx-auto flex max-w-xl flex-col items-center text-center', compact ? 'px-4 py-8' : 'px-6 py-12 sm:py-16')}>
      <Structure industry={industry} trace crop={10} className={cn('text-brand-300', compact ? 'h-24' : 'h-36')} />
      <Title className={cn('mt-6', Title === 'h1' ? 'type-title text-2xl' : 'type-heading text-lg')}>{title}</Title>
      {children && <div className="mt-1.5 max-w-md text-[0.9375rem] leading-relaxed text-mute">{children}</div>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}

export function Notice({ tone = 'brand', children, className, role }: { tone?: 'brand' | 'accent' | 'stop' | 'go'; children: ReactNode; className?: string; role?: 'alert' | 'status' }) {
  return (
    <div role={role} className={cn('rounded-lg px-4 py-3 text-[0.9375rem] leading-relaxed wrap-anywhere', {
      brand: 'bg-brand-50 text-brand-900', accent: 'bg-accent-50 text-accent-700', stop: 'bg-stop-50 text-stop-700', go: 'bg-go-50 text-go-700',
    }[tone], className)}>{children}</div>
  )
}

export function Initials({ name, className }: { name: string; className?: string }) {
  const letters = name.split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase()
  return <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-lg bg-brand-100 text-sm font-semibold text-brand-800', className)}>{letters || '?'}</span>
}

export function SuccessMark({ className = 'size-14' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 56 56" fill="none" strokeLinecap="round" strokeLinejoin="round" className={cn('text-go-600', className)}>
      <circle className="check-ring" pathLength={1} cx="28" cy="28" r="25" stroke="currentColor" strokeWidth="2.5" transform="rotate(-90 28 28)" />
      <path className="check-tick" pathLength={1} d="m18.500 28.500 6.500 6.500 13-14" stroke="currentColor" strokeWidth="3.5" />
    </svg>
  )
}
