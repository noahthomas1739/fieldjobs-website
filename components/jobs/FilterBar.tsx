'use client'

import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Checkbox } from '@/components/ui/Field'
import { onDemand, Opening } from '@/components/ui/onDemand'
import { Popover } from '@/components/ui/Popover'
import { countFilters, filterJobs, noFilters, type Filters, type Job } from '@/lib/listings'
import { DURATIONS, EXPERIENCE_YEARS, INDUSTRIES, JOB_TYPES, matchesDuration, matchesExperience, REGIONS, toIndustryId, toRegionId, UNSTATED, type Option } from '@/lib/options'

const Sheet = onDemand(() => import('@/components/ui/Overlay').then((module) => module.Sheet), ({ open }) => open && <Opening />)

type ListKey = 'industries' | 'regions' | 'types' | 'experience' | 'durations'
type Update = (changes: Partial<Filters>) => void

const facets: { key: ListKey; label: string; options: readonly Option[]; has: (job: Job, value: string) => boolean }[] = [
  { key: 'industries', label: 'Industry', options: INDUSTRIES, has: (job, value) => toIndustryId(job.industry) === value },
  { key: 'regions', label: 'Region', options: REGIONS, has: (job, value) => toRegionId(job.region) === value },
  { key: 'types', label: 'Job type', options: JOB_TYPES, has: (job, value) => (job.jobType || '').toLowerCase().replaceAll('_', '-') === value },
  { key: 'experience', label: 'Experience', options: [...EXPERIENCE_YEARS, UNSTATED], has: (job, value) => matchesExperience(job.classification, value) },
  { key: 'durations', label: 'Duration', options: [...DURATIONS, UNSTATED], has: (job, value) => matchesDuration(job.duration, value) },
]

const postedOptions = [
  { value: 0, label: 'Any time' },
  { value: 1, label: 'Last 24 hours' },
  { value: 7, label: 'Last 7 days' },
  { value: 30, label: 'Last 30 days' },
]

function OptionList({ facet, jobs, filters, update, className }: { facet: (typeof facets)[number]; jobs: Job[]; filters: Filters; update: Update; className?: string }) {
  const selected: string[] = filters[facet.key]
  // Counts answer "what would I get?", so they ignore this facet but respect the others.
  const pool = filterJobs(jobs, { ...filters, [facet.key]: [] })
  const rows = facet.options
    .map((option) => ({ ...option, count: pool.filter((job) => facet.has(job, option.value)).length }))
    .filter((option) => (facet.key !== 'types' && option.value !== UNSTATED.value) || option.count > 0 || selected.includes(option.value))
  return (
    <div role="group" aria-label={facet.label} className={className}>
      {rows.map(({ value, label, count }) => {
        const checked = selected.includes(value)
        return (
          <Checkbox
            key={value}
            checked={checked}
            onChange={() => update({ [facet.key]: checked ? selected.filter((item) => item !== value) : [...selected, value] })}
            className="break-inside-avoid rounded-lg px-2.5 hover:bg-brand-50"
            label={<span className="flex items-baseline justify-between gap-6"><span className={cn(!count && !checked && 'text-mute')}>{label}</span><span className="type-figure text-sm text-mute">{count}</span></span>}
          />
        )
      })}
      {!rows.length && <p className="px-2.5 py-3 text-sm text-mute">Nothing to filter by yet.</p>}
    </div>
  )
}

const MAX_PAY = 100

function PayFilter({ jobs, filters, update }: { jobs: Job[]; filters: Filters; update: Update }) {
  const [value, setValue] = useState(filters.minPay)
  useEffect(() => setValue(filters.minPay), [filters.minPay])
  // Dragging previews the result; the URL and list follow once the thumb rests.
  useEffect(() => {
    if (value === filters.minPay) return
    const timer = setTimeout(() => update({ minPay: value }), 180)
    return () => clearTimeout(timer)
  }, [value])
  const count = filterJobs(jobs, { ...filters, minPay: value }).length

  return (
    <div className="px-2.5 pt-1.5 pb-2">
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor="min-pay" className="text-[0.9375rem] text-ink">At least</label>
        <output htmlFor="min-pay" className="type-figure text-xl text-ink">{value ? `$${value}/hr` : 'Any pay'}</output>
      </div>
      <input
        id="min-pay"
        type="range"
        min={0}
        max={MAX_PAY}
        step={5}
        value={value}
        aria-valuetext={value ? `At least $${value} an hour` : 'Any pay'}
        onChange={(event) => setValue(Number(event.target.value))}
        className="range mt-3 w-full"
        style={{ '--fill': `${(value / MAX_PAY) * 100}%` } as React.CSSProperties}
      />
      <p aria-live="polite" className="mt-2 text-sm text-mute">{count} {count === 1 ? 'job' : 'jobs'}{value > 0 && '. Listings without a rate are left out.'}</p>
    </div>
  )
}

function PostedFilter({ filters, update }: { filters: Filters; update: Update }) {
  return (
    <fieldset>
      <legend className="sr-only">Date posted</legend>
      {postedOptions.map(({ value, label }) => (
        <label key={value} className="group flex min-h-11 items-center gap-3 rounded-lg px-2.5 text-[0.9375rem] text-ink hover:bg-brand-50">
          <input type="radio" name="posted" checked={filters.posted === value} onChange={() => update({ posted: value })} className="size-5 appearance-none rounded-full border border-control bg-white transition-[border-width,border-color] duration-150 checked:border-6 checked:border-brand-600 group-hover:border-brand-600" />
          {label}
        </label>
      ))}
    </fieldset>
  )
}

function FilterMenu({ label, active, summary, wide, onClear, children }: { label: string; active: boolean; summary?: string; wide?: boolean; onClear: () => void; children: ReactNode }) {
  return (
    <div className="flex shrink-0">
      <Popover
        label={label}
        button={<>{summary || label}{!active && <ChevronDown size={16} aria-hidden="true" className="text-mute transition-transform duration-200 group-data-[state=open]:rotate-180" />}</>}
        className={cn(
          'group flex min-h-10 items-center gap-1.5 rounded-lg border bg-white pr-2.5 pl-3.5 text-[0.9375rem] font-medium whitespace-nowrap transition-colors duration-150',
          active ? 'rounded-r-none border-brand-600 bg-brand-50 pr-3 text-brand-800' : 'border-line text-ink hover:border-brand-400 data-[state=open]:border-brand-600',
        )}
        panelClassName={wide ? 'w-[31rem]' : 'w-72'}
      >
        {children}
      </Popover>
      {active && (
        <button type="button" aria-label={`Clear ${label.toLowerCase()} filter`} onClick={onClear} className="grid min-h-10 w-9 place-items-center rounded-r-lg border border-l-0 border-brand-600 bg-brand-50 text-brand-700 transition-colors hover:bg-brand-100">
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

/** One popover per facet, for wide screens. */
export function FilterBar({ jobs, filters, update }: { jobs: Job[]; filters: Filters; update: Update }) {
  return (
    <div role="group" aria-label="Filters" className="flex flex-wrap items-center gap-2">
      {facets.map((facet) => {
        const selected: string[] = filters[facet.key]
        const name = facet.options.find((option) => option.value === selected[0])?.label
        // Long lists take two columns, so the panel stays short enough to open beside its button.
        const long = facet.options.length > 8
        return (
          <FilterMenu key={facet.key} label={facet.label} active={selected.length > 0} summary={name && (selected.length > 1 ? `${name} +${selected.length - 1}` : name)} wide={long} onClear={() => update({ [facet.key]: [] })}>
            <OptionList facet={facet} jobs={jobs} filters={filters} update={update} className={long ? 'columns-2 gap-x-2' : undefined} />
          </FilterMenu>
        )
      })}
      <FilterMenu label="Pay" active={filters.minPay > 0} summary={filters.minPay ? `$${filters.minPay}/hr and up` : undefined} onClear={() => update({ minPay: 0 })}>
        <PayFilter jobs={jobs} filters={filters} update={update} />
      </FilterMenu>
      <FilterMenu label="Date posted" active={filters.posted > 0} summary={postedOptions.find((option) => option.value === filters.posted && option.value)?.label} onClear={() => update({ posted: 0 })}>
        <PostedFilter filters={filters} update={update} />
      </FilterMenu>
    </div>
  )
}

/** Every facet in one sheet, for small screens. */
export function FilterSheet({ jobs, filters, update, resultCount }: { jobs: Job[]; filters: Filters; update: Update; resultCount: number }) {
  const [open, setOpen] = useState(false)
  const count = countFilters(filters)
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <SlidersHorizontal size={17} aria-hidden="true" />
        Filters
        {count > 0 && <span className="type-figure -mr-1 grid size-5.5 place-items-center rounded-md bg-brand-600 text-[0.8125rem] text-white"><span className="sr-only">, </span>{count}<span className="sr-only"> active</span></span>}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Filters" footer={(
        <div className="flex items-center gap-2">
          <Button variant="outline" disabled={!count} onClick={() => update({ ...noFilters, q: filters.q, sort: filters.sort })}>Clear</Button>
          <Button className="flex-1" onClick={() => setOpen(false)}>Show {resultCount} {resultCount === 1 ? 'job' : 'jobs'}</Button>
        </div>
      )}>
        <div className="-mx-2.5 space-y-6">
          <section><h3 className="type-heading mb-1 px-2.5 text-base">Pay</h3><PayFilter jobs={jobs} filters={filters} update={update} /></section>
          {facets.map((facet) => (
            <section key={facet.key}><h3 className="type-heading mb-1 px-2.5 text-base">{facet.label}</h3><OptionList facet={facet} jobs={jobs} filters={filters} update={update} /></section>
          ))}
          <section><h3 className="type-heading mb-1 px-2.5 text-base">Date posted</h3><PostedFilter filters={filters} update={update} /></section>
        </div>
      </Sheet>
    </>
  )
}
