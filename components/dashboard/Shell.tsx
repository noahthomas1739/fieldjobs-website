'use client'

import type { LucideIcon } from 'lucide-react'
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import { cn } from '@/components/ui/cn'
import { Skeleton } from '@/components/ui/Display'

export type Section<T extends string = string> = {
  id: T
  label: string
  Icon: LucideIcon
  count?: number | null
  /** Shows the count in orange, because someone is waiting. */
  waiting?: boolean
}

/**
 * The frame both dashboards share: a list of sections beside the page on wide
 * screens, and a row of tabs that stays in reach on phones.
 */
export function Shell<T extends string>({ label, identity, sections, current, onSelect, view, children }: {
  label: string
  identity: ReactNode
  sections: readonly Section<T>[]
  current: T
  onSelect: (section: T) => void
  /** Changes whenever the content is a different page, so it eases in and takes focus. */
  view?: string
  children: ReactNode
}) {
  const list = useRef<HTMLUListElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const shown = useRef(view ?? current)
  const index = sections.findIndex(({ id }) => id === current)
  const page = view ?? current

  // Counts arrive after the tabs and widen them, so the current one is brought back into view then too.
  const counts = sections.map(({ count }) => count ?? '').join()
  useEffect(() => {
    const row = list.current
    const tab = row?.querySelector('[aria-current]')?.closest('li')
    if (row && tab && row.scrollWidth > row.clientWidth) row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.clientWidth) / 2, behavior: 'smooth' })
  }, [current, counts])

  useEffect(() => {
    if (shown.current === page) return
    shown.current = page
    const from = document.activeElement
    // Some sections put you somewhere better than the top, such as the field you came to fill in.
    if (content.current?.contains(from)) return
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView({ block: 'start', behavior: 'instant' })

    // The heading says where you've landed, and the next Tab press starts from it.
    // One that's still on its way gets its turn later, unless you've moved on by then.
    const land = () => {
      const title = document.getElementById('section-title')
      if (title && [from, document.body].includes(document.activeElement)) title.focus({ preventScroll: true })
      return !!title
    }
    if (land() || !content.current) return
    const arrival = new MutationObserver(() => { if (land()) arrival.disconnect() })
    arrival.observe(content.current, { childList: true, subtree: true })
    return () => arrival.disconnect()
  }, [page])

  function select(event: MouseEvent, id: T) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    onSelect(id)
  }

  return (
    <div ref={top} className="mx-auto max-w-[88rem] lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:gap-10 lg:px-8 xl:gap-12">
      <div className="contents lg:block">
        <div className="contents lg:sticky lg:top-0 lg:block lg:py-8">
          <div className="max-lg:hidden">{identity}</div>
          <nav aria-label={label} className="sticky top-0 z-30 border-b border-line bg-white lg:relative lg:mt-5 lg:border-0 lg:bg-transparent">
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-11 rounded-lg bg-white shadow-[0_1px_2px_rgb(15_23_42/0.08),0_0_0_1px_var(--color-line)] transition-transform duration-300 ease-out before:absolute before:inset-y-2.5 before:left-0 before:w-1 before:rounded-r-full before:bg-brand-600 max-lg:hidden" style={{ transform: `translateY(calc(${index} * 2.875rem))` }} />
            <ul ref={list} className="no-scrollbar relative flex overflow-x-auto px-2 sm:px-4 lg:block lg:overflow-visible lg:px-0">
              {sections.map(({ id, label: name, Icon, count, waiting }) => {
                const active = id === current
                return (
                  <li key={id} className="relative shrink-0 lg:mb-0.5">
                    <a
                      href={`?tab=${id}`}
                      aria-current={active ? 'page' : undefined}
                      onClick={(event) => select(event, id)}
                      className={cn(
                        'group relative flex h-12 items-center gap-2.5 px-3 text-[0.9375rem] font-medium whitespace-nowrap transition-colors duration-200 focus-visible:-outline-offset-2 lg:h-11 lg:rounded-lg lg:px-3.5',
                        active ? 'text-ink' : 'text-mute hover:text-ink lg:hover:bg-hair/70',
                      )}
                    >
                      <Icon size={18} strokeWidth={active ? 2.25 : 2} aria-hidden="true" className={cn('shrink-0 transition-colors max-lg:hidden', active ? 'text-brand-700' : 'text-faint group-hover:text-body')} />
                      {name}
                      {!!count && <span className={cn('lg:ml-auto', waiting ? 'type-label grid min-w-5.5 place-items-center rounded-full bg-accent-500 px-1.5 text-[0.8125rem] leading-5.5 text-ink' : 'type-label text-sm text-mute')}>{count.toLocaleString('en-US')}{waiting && <span className="sr-only"> new</span>}</span>}
                      <span aria-hidden="true" className={cn('absolute inset-x-3 bottom-0 h-0.75 origin-center rounded-t-full bg-brand-600 transition-transform duration-300 ease-out lg:hidden', active ? 'scale-x-100' : 'scale-x-0')} />
                    </a>
                  </li>
                )
              })}
            </ul>
          </nav>
        </div>
      </div>
      <div key={page} ref={content} className="min-w-0 animate-rise px-4 pt-6 pb-16 sm:px-6 lg:px-0 lg:pt-8 lg:pb-20">{children}</div>
    </div>
  )
}

/** The top of every dashboard page: what this is, where it stands, and the main thing to do here. */
export function SectionHeader({ title, children, action, className }: { title: ReactNode; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <header className={cn('flex flex-wrap items-center justify-between gap-x-6 gap-y-4', className)}>
      <div className="min-w-0">
        <h1 id="section-title" tabIndex={-1} className="type-title text-[1.75rem] wrap-anywhere sm:text-[2rem]">{title}</h1>
        {children && <div className="mt-1 max-w-[62ch] text-[1.0625rem] leading-relaxed text-mute">{children}</div>}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>*]:flex-1">{action}</div>}
    </header>
  )
}

/** Holds a section's place while its data, or its code, is on the way. */
export function SectionSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="mt-3 h-5 w-80 max-w-full" />
      <Skeleton className="mt-7 h-64 rounded-2xl" />
      <Skeleton className="mt-5 h-48 rounded-xl" />
    </div>
  )
}

/** Holds the dashboard's shape while we find out who is signed in. */
export function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-[88rem] lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:gap-10 lg:px-8 xl:gap-12">
      <div className="max-lg:h-12 max-lg:border-b max-lg:border-line max-lg:bg-white lg:py-8">
        <div className="flex items-center gap-3 px-1 max-lg:hidden"><Skeleton className="size-10" /><div><Skeleton className="h-5 w-28" /><Skeleton className="mt-1 h-4 w-16" /></div></div>
        <div className="mt-6 space-y-5 px-3.5 max-lg:hidden">{[0, 1, 2, 3, 4].map((row) => <Skeleton key={row} className="h-5 w-32" />)}</div>
      </div>
      <div className="px-4 pt-6 pb-16 sm:px-6 lg:px-0 lg:pt-8"><SectionSkeleton /></div>
    </div>
  )
}
