'use client'

import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { SectionHeader } from '@/components/dashboard/Shell'
import { Button } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { EmptyState, Panel, Skeleton } from '@/components/ui/Display'
import type { Analytics as Data } from '@/lib/employer'
import { plural } from '@/lib/text'

type Day = Data['daily'][number]

// Days are counted in UTC on the server, so they are named in UTC here.
const dayName = (date: string, long = false) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', ...(long && { weekday: 'short' }) })

/** A round number at or above the tallest day, so the top gridline is easy to read. */
function ceiling(value: number) {
  if (value <= 4) return 4
  const step = 10 ** Math.floor(Math.log10(value))
  return [1, 2, 4, 5, 10].map((multiple) => multiple * step).find((top) => top >= value)!
}

function Columns({ days, field, title, one, active }: { days: Day[]; field: 'views' | 'applications'; title: string; one: string; active: number | null }) {
  const total = days.reduce((sum, day) => sum + day[field], 0)
  const top = ceiling(Math.max(...days.map((day) => day[field])))
  const day = active === null ? null : days[active]
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-semibold text-ink">{title}</h2>
        <p className="text-[0.9375rem] text-mute"><span className="type-figure text-lg text-ink">{(day ? day[field] : total).toLocaleString('en-US')}</span> {day ? `on ${dayName(day.date, true)}` : 'in 30 days'}</p>
      </div>
      <div className="mt-2 grid grid-cols-[1.75rem_minmax(0,1fr)] gap-2">
        <div aria-hidden="true" className="type-label relative h-32 text-right text-[0.8125rem] text-mute tabular-nums">
          <span className="absolute top-0 right-0 -translate-y-1/2">{top}</span>
          <span className="absolute top-1/2 right-0 -translate-y-1/2">{top / 2}</span>
          <span className="absolute right-0 bottom-0 translate-y-1/2">0</span>
        </div>
        <div className="relative h-32 border-b border-control bg-[linear-gradient(var(--color-hair),var(--color-hair)),linear-gradient(var(--color-hair),var(--color-hair))] bg-size-[100%_1px] bg-position-[0_0,0_50%] bg-no-repeat">
          <div className="absolute inset-0 grid grid-cols-[repeat(30,minmax(0,1fr))]">
            {days.map((item, index) => (
              <div key={item.date} className={cn('relative flex items-end px-px transition-colors duration-100', index === active && 'bg-brand-50')}>
                <span
                  title={`${dayName(item.date)}: ${plural(item[field], one)}`}
                  className={cn('mx-auto block w-full max-w-6 origin-bottom rounded-t-[4px] transition-colors duration-150', active === null || index === active ? 'bg-brand-600' : 'bg-brand-300')}
                  style={{ height: `${(item[field] / top) * 100}%`, minHeight: item[field] ? 3 : 0 }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Two small charts over the same 30 days. Pointing at a day reads it off both. */
function Daily({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null)

  function point(event: PointerEvent<HTMLDivElement>) {
    const plot = event.currentTarget.querySelector('[data-plot]')!.getBoundingClientRect()
    const index = Math.floor(((event.clientX - plot.left) / plot.width) * days.length)
    setActive(index >= 0 && index < days.length ? index : null)
  }

  function step(event: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (event.key === 'Escape') setActive(null)
    if (!move) return
    event.preventDefault()
    setActive(Math.min(days.length - 1, Math.max(0, (active ?? (move > 0 ? -1 : days.length)) + move)))
  }

  const day = active === null ? null : days[active]
  return (
    <Panel aria-label="The last 30 days" className="px-5 py-5 sm:px-6">
      <div
        role="group"
        tabIndex={0}
        aria-label="Views and applicants each day. Use the left and right arrow keys to read a day."
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={step}
        className="grid touch-pan-y gap-7 rounded-lg focus-visible:outline-offset-8"
      >
        <Columns days={days} field="views" title="Views" one="view" active={active} />
        <div>
          <Columns days={days} field="applications" title="Applicants" one="applicant" active={active} />
          <div className="mt-2 grid grid-cols-[1.75rem_minmax(0,1fr)] gap-2">
            <span />
            <div data-plot aria-hidden="true" className="type-label flex justify-between text-[0.8125rem] text-mute">
              {[0, 10, 20, 29].map((index) => <span key={index}>{index === 29 ? 'Today' : dayName(days[index].date)}</span>)}
            </div>
          </div>
        </div>
        <p aria-live="polite" className="sr-only">{day && `${dayName(day.date, true)}: ${plural(day.views, 'view')}, ${plural(day.applications, 'applicant')}`}</p>
      </div>
      <details className="disclosure mt-4 border-t border-hair pt-3">
        <summary className="inline-flex min-h-9 items-center pointer-coarse:min-h-11 rounded text-sm font-medium text-brand-700 hover:text-brand-800">Show as a table</summary>
        <div className="mt-2 max-h-72 overflow-y-auto">
          <table className="w-full max-w-sm text-[0.9375rem]">
            <thead className="sticky top-0 bg-white text-left text-sm text-mute"><tr><th className="py-2 font-medium">Day</th><th className="py-2 text-right font-medium">Views</th><th className="py-2 text-right font-medium">Applicants</th></tr></thead>
            <tbody className="tabular-nums">{[...days].reverse().map((item) => <tr key={item.date} className="border-t border-hair"><th scope="row" className="py-1.5 text-left font-normal text-ink">{dayName(item.date, true)}</th><td className="text-right">{item.views}</td><td className="text-right">{item.applications}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </Panel>
  )
}

/** A number with its bar, on a scale shared by every post in the column. */
function Bar({ value, max, label, className }: { value: number; max: number; label: string; className?: string }) {
  return (
    <div role="cell" className={cn('flex items-center gap-3', className)}>
      <span className="type-figure w-10 shrink-0 text-right text-ink">{value.toLocaleString('en-US')}<span className="sr-only"> {label}</span></span>
      <span aria-hidden="true" className="h-2.5 min-w-0 flex-1"><span className="block h-full rounded-r-[4px] bg-brand-600 transition-[width] duration-700 ease-out" style={{ width: `${max ? (value / max) * 100 : 0}%`, minWidth: value ? 3 : 0 }} /></span>
    </div>
  )
}

const columns = 'grid gap-x-8 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_5rem]'

function ByPost({ posts, onApplicants }: { posts: Data['jobDetails']; onApplicants: (jobId: string | number) => void }) {
  const sorted = [...posts].sort((a, b) => b.views - a.views)
  const most = (field: 'views' | 'applications') => Math.max(...posts.map((post) => post[field]))
  return (
    <Panel aria-labelledby="by-post" className="mt-5">
      <h2 id="by-post" className="type-heading px-5 pt-5 text-lg sm:px-6">Each post, since it went up</h2>
      <div role="table" aria-labelledby="by-post" className="mt-3">
        <div role="row" className={cn(columns, 'type-label border-b border-line px-5 pb-2 text-sm text-mute max-md:sr-only sm:px-6')}>
          <span role="columnheader">Post</span><span role="columnheader">Views</span><span role="columnheader">Applicants</span><span role="columnheader" className="text-right">Applied</span>
        </div>
        {sorted.map((post) => (
          <div role="row" key={post.jobId} className={cn(columns, 'items-center gap-y-2 border-b border-hair px-5 py-3.5 last:border-0 sm:px-6')}>
            <div role="rowheader" className="min-w-0">
              {post.applications ? <button type="button" onClick={() => onApplicants(post.jobId)} className="min-h-9 text-left font-medium text-ink transition-colors hover:text-brand-700 pointer-coarse:min-h-11">{post.jobTitle}</button> : <span className={cn('flex items-center font-medium text-ink', !post.ended && 'min-h-9')}>{post.jobTitle}</span>}
              {post.ended && <span className="type-label block text-sm text-mute">Ended</span>}
            </div>
            <Bar value={post.views} max={most('views')} label="views" className="max-md:before:type-label max-md:before:w-20 max-md:before:shrink-0 max-md:before:text-sm max-md:before:text-mute max-md:before:content-['Views']" />
            <Bar value={post.applications} max={most('applications')} label="applicants" className="max-md:before:type-label max-md:before:w-20 max-md:before:shrink-0 max-md:before:text-sm max-md:before:text-mute max-md:before:content-['Applicants']" />
            <span role="cell" className="text-[0.9375rem] text-mute tabular-nums max-md:pl-[5.75rem] md:text-right">{post.views ? `${Math.round((post.applications / post.views) * 1000) / 10}%` : '–'}<span className="md:sr-only"> of viewers applied</span></span>
          </div>
        ))}
      </div>
    </Panel>
  )
}

export function Analytics({ data, loading, error, onRetry, onApplicants, onCompose }: {
  data: Data | null
  loading: boolean
  error: string | null
  onRetry: () => void
  onApplicants: (jobId: string | number) => void
  onCompose: () => void
}) {
  return (
    <>
      <SectionHeader title="Analytics">See which posts get seen, and which get applicants.</SectionHeader>
      {loading ? (
        <Panel as="div" className="mt-6 px-5 py-6 sm:px-6"><div role="status" aria-label="Loading analytics" /><Skeleton className="h-5 w-24" /><Skeleton className="mt-3 h-32" /><Skeleton className="mt-8 h-5 w-24" /><Skeleton className="mt-3 h-32" /></Panel>
      ) : !data ? (
        <Panel as="div" className="mt-6"><EmptyState industry="electric-td" title="We couldn’t load your numbers" action={<Button onClick={onRetry}>Try again</Button>}>{error}</EmptyState></Panel>
      ) : !data.jobDetails.length ? (
        <Panel as="div" className="mt-6"><EmptyState industry="electric-td" title="Nothing to measure yet" action={<Button variant="accent" onClick={onCompose}>Post a job</Button>}>Once you have a live post, you’ll see how many people look at it and how many apply.</EmptyState></Panel>
      ) : (
        <div className="mt-6"><Daily days={data.daily} /><ByPost posts={data.jobDetails} onApplicants={onApplicants} /></div>
      )}
    </>
  )
}
