'use client'

import { ArrowRight, Bell, MapPin, Search, X } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Structure } from '@/components/brand/Structures'
import { FilterBar, FilterSheet } from '@/components/jobs/FilterBar'
import { JobActions, JobDetail } from '@/components/jobs/JobDetail'
import { JobRow } from '@/components/jobs/JobRow'
import type { SignInReason } from '@/components/jobs/JobSheets'
import { Skyline } from '@/components/jobs/Skyline'
import { Button, ButtonLink, textLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { EmptyState, Panel, Skeleton } from '@/components/ui/Display'
import { onDemand, Opening } from '@/components/ui/onDemand'
import { toast } from '@/components/ui/Toast'
import { useAccountJobs } from '@/hooks/useAccountJobs'
import { useAuth } from '@/hooks/useAuth'
import { useFreePost } from '@/hooks/useFreePost'
import { useJobViewTracking } from '@/hooks/useJobViewTracking'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useResource } from '@/hooks/useResource'
import { useStoredState } from '@/hooks/useStoredState'
import { countFilters, filterJobs, filtersFromParams, filtersToParams, isOpen, noFilters, postedDays, SORTS, type Filters, type Job, type SortKey } from '@/lib/listings'
import { FREE_POST_DAYS } from '@/lib/plans'
import { REGIONS, toIndustryId, type IndustryId, type RegionId } from '@/lib/options'
import { ALL_JOBS } from '@/lib/memory'
import { closeLayer, writeUrl } from '@/lib/url'

const PAGE = 20
const NONE: Job[] = []

/** How the board was last left in this tab. Coming back to it lands on the same rows. */
const left = { query: '', limit: PAGE, since: null as number | null }

const scrollStyle = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

// The list comes first. What opens over it follows once the page is up, before anyone reaches for it.
const JobSheet = onDemand(() => import('@/components/jobs/JobSheet').then((module) => module.JobSheet), ({ job }) => job && <Opening />)
const AlertSheet = onDemand(() => import('@/components/jobs/JobSheets').then((module) => module.AlertSheet), ({ open }) => open && <Opening />)
const ApplySheet = onDemand(() => import('@/components/jobs/JobSheets').then((module) => module.ApplySheet), ({ job }) => job && <Opening />)
const SignInPrompt = onDemand(() => import('@/components/jobs/JobSheets').then((module) => module.SignInPrompt), ({ reason }) => reason && <Opening />)

function ReadParams({ onChange }: { onChange: (query: string) => void }) {
  const query = useSearchParams().toString()
  useEffect(() => onChange(query), [onChange, query])
  return null
}

/** The moment of the previous visit, held steady for this browser session. */
function usePreviousVisit() {
  const [since, setSince] = useState(left.since)
  useEffect(() => {
    try {
      let previous = sessionStorage.getItem('fieldjobs:since')
      if (previous === null) {
        previous = localStorage.getItem('fieldjobs:last-visit') ?? ''
        sessionStorage.setItem('fieldjobs:since', previous)
      }
      localStorage.setItem('fieldjobs:last-visit', String(Date.now()))
      setSince(left.since = Number(previous) || null)
    } catch {
      // Without storage there is no "new since last time", and nothing else changes.
    }
  }, [])
  return since
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Loading jobs">
      {[0, 1, 2, 3, 4, 5].map((row) => (
        <div key={row} className="border-b border-hair px-5 py-4 last:border-0">
          <div className="flex justify-between gap-6"><Skeleton className="h-5 w-3/5" /><Skeleton className="h-5 w-16" /></div>
          <Skeleton className="mt-2 h-4 w-2/5" />
          <Skeleton className="mt-3 h-4 w-4/5" />
        </div>
      ))}
    </div>
  )
}

export type InitialJobs = { jobs: Job[]; total: number; counts: Partial<Record<IndustryId, number>>; today: number } | null

export function JobBoard({ initial }: { initial: InitialJobs }) {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id
  const freePost = useFreePost()
  const wide = useMediaQuery('(width >= 64rem)')

  const [query, setQuery] = useState(left.query)
  const params = useMemo(() => new URLSearchParams(query), [query])
  const filters = useMemo(() => filtersFromParams(params), [params])
  const selectedId = params.get('job')

  // A page of jobs comes with the HTML, and all of them follow.
  const listings = useResource<{ jobs: Job[] }>(ALL_JOBS)
  const everyJob = useMemo(() => listings.data?.jobs.filter((job) => isOpen(job)), [listings.data])
  const jobs = everyJob ?? initial?.jobs ?? NONE
  const complete = !!everyJob
  const failed = !!listings.error

  const [limit, setLimit] = useState(left.limit)
  useEffect(() => { Object.assign(left, { query, limit }) }, [query, limit])
  const [text, setText] = useState('')
  const [docked, setDocked] = useState(false)
  const [applying, setApplying] = useState<Job | null>(null)
  const [signIn, setSignIn] = useState<{ reason: SignInReason; job?: Job } | null>(null)
  const [seen, setSeen] = useStoredState<string[]>('fieldjobs:seen', [])
  const since = usePreviousVisit()
  const { saved, applied, toggleSaved, markApplied } = useAccountJobs(userId)

  const results = useRef<HTMLDivElement>(null)
  const resultsTitle = useRef<HTMLHeadingElement>(null)
  const heroSearch = useRef<HTMLFormElement>(null)
  const toolbar = useRef<HTMLDivElement>(null)
  const columns = useRef<HTMLDivElement>(null)
  const pane = useRef<HTMLElement>(null)
  const paneBody = useRef<HTMLDivElement>(null)

  const update = useCallback((changes: Partial<Filters>) => {
    writeUrl((next) => filtersToParams({ ...filtersFromParams(next), ...changes }, next))
    setLimit(PAGE)
  }, [])

  // Typing filters as you go; the box follows the URL when that changes elsewhere.
  useEffect(() => setText(filters.q), [filters.q])
  useEffect(() => {
    if (text.trim() === filters.q) return
    const timer = setTimeout(() => update({ q: text.trim() }), 220)
    return () => clearTimeout(timer)
  }, [text])

  // Once the hero search scrolls away, a compact copy takes its place in the toolbar.
  useEffect(() => {
    if (!heroSearch.current) return
    const observer = new IntersectionObserver(([entry]) => setDocked(!entry.isIntersecting && entry.boundingClientRect.top < 0))
    observer.observe(heroSearch.current)
    return () => observer.disconnect()
  }, [])

  // Chosen filters can wrap onto a second line, and the side pane sticks right below however tall that makes the toolbar.
  const measureToolbar = useCallback(() => results.current?.style.setProperty('--toolbar', `${toolbar.current?.offsetHeight ?? 64}px`), [])
  useEffect(() => {
    if (!toolbar.current) return
    const observer = new ResizeObserver(measureToolbar)
    observer.observe(toolbar.current)
    return () => observer.disconnect()
  }, [measureToolbar])

  const shownFilters = useDeferredValue(filters)
  const matches = useMemo(() => filterJobs(jobs, shownFilters), [jobs, shownFilters])
  // The first render has a page of jobs but totals for all of them.
  const partial = !complete && !!initial
  const filterCount = countFilters(filters)
  const narrowed = filterCount > 0 || !!filters.q
  // Filters only mean something once every job is here.
  const settling = partial && narrowed && !failed
  const loading = !complete && !failed && (!initial || (settling && !matches.length))
  const broken = failed && !complete && (narrowed || !jobs.length)
  const total = partial && !narrowed ? initial.total : matches.length
  const visible = matches.slice(0, limit)

  const unknown = !complete && !initial
  const industryCounts = useMemo(() => {
    if (unknown) return null
    if (partial) return initial.counts
    const counts: Partial<Record<IndustryId, number>> = {}
    for (const job of filterJobs(jobs, { ...shownFilters, industries: [] })) {
      const id = toIndustryId(job.industry)
      if (id) counts[id] = (counts[id] ?? 0) + 1
    }
    return counts
  }, [jobs, shownFilters, unknown, partial, initial])
  const today = partial ? initial.today : jobs.filter((job) => (postedDays(job) ?? 9) === 0).length

  const chosen = selectedId ? jobs.find((job) => String(job.id) === selectedId) ?? null : null
  // Wide screens preview the top result, but only a listing someone opened counts as viewed.
  const previewed = chosen ?? (wide && !selectedId ? visible[0] ?? null : null)
  useJobViewTracking(chosen && !chosen.isExternal ? chosen.id : null, userId)

  useEffect(() => {
    if (!selectedId || !listings.fresh || chosen) return
    writeUrl((next) => { next.delete('job'); next.delete('apply') })
    toast('That job is no longer listed', { tone: 'info', detail: 'Here’s what’s open now.' })
  }, [selectedId, listings.fresh, chosen])

  useEffect(() => {
    if (!chosen) return
    const id = String(chosen.id)
    if (!seen.includes(id)) setSeen([id, ...seen].slice(0, 300))
    paneBody.current?.scrollTo({ top: 0 })
  }, [chosen?.id])

  // Near the top of the page the side pane can run past the fold, Apply button included. Whoever just
  // chose a job, by clicking it or by following a link here, came for that, so bring it up.
  useEffect(() => {
    if (!wide || !chosen || !pane.current) return
    // A link can bring filters along with the job, and they have only just been laid out.
    measureToolbar()
    if (pane.current.getBoundingClientRect().bottom > window.innerHeight) columns.current?.scrollIntoView({ block: 'start', behavior: scrollStyle() })
  }, [wide, chosen?.id])

  // Links back from sign-in can reopen what someone was in the middle of.
  const wantsAlerts = params.get('alerts') === 'true'
  const wantsApply = params.get('apply') === '1'
  useEffect(() => {
    if (wantsAlerts && !authLoading && !userId) setSignIn({ reason: 'alerts' })
  }, [wantsAlerts, authLoading, userId])
  useEffect(() => {
    if (!wantsApply || !chosen || authLoading) return
    writeUrl((next) => next.delete('apply'))
    if (userId && !applied.has(String(chosen.id))) setApplying(chosen)
  }, [wantsApply, chosen, authLoading, userId])

  const openJob = (job: Job) => writeUrl((next) => next.set('job', String(job.id)), wide ? 'replace' : 'layer')

  const closeJob = () => closeLayer((next) => next.delete('job'))

  function apply(job: Job) {
    if (userId) setApplying(job)
    else setSignIn({ reason: 'apply', job })
  }

  function toggleSave(job: Job) {
    if (userId) void toggleSaved(job, !saved.has(String(job.id)))
    else setSignIn({ reason: 'save', job })
  }

  function setAlerts(open: boolean) {
    writeUrl((next) => (open ? next.set('alerts', 'true') : next.delete('alerts')))
  }

  function search(event: FormEvent) {
    event.preventDefault()
    if (text.trim() !== filters.q) update({ q: text.trim() })
    resultsTitle.current?.focus({ preventScroll: true })
    results.current?.scrollIntoView({ block: 'start', behavior: scrollStyle() })
  }

  function backToSearch() {
    heroSearch.current?.scrollIntoView({ block: 'center', behavior: scrollStyle() })
    heroSearch.current?.querySelector('input')?.focus({ preventScroll: true })
  }

  function clearAll() {
    setText('')
    update(noFilters)
  }

  // J and K step through the list the way they do in most triage tools.
  useEffect(() => {
    if (!wide) return
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || (event.key !== 'j' && event.key !== 'k')) return
      const target = event.target as HTMLElement
      if (target.closest('input, textarea, select, [role="dialog"], [contenteditable]')) return
      // The URL is ahead of the last render when a key is held down.
      const current = new URLSearchParams(window.location.search).get('job') ?? String(previewed?.id)
      const index = visible.findIndex((job) => String(job.id) === current)
      const next = visible[index + (event.key === 'j' ? 1 : -1)]
      if (!next) return
      event.preventDefault()
      openJob(next)
      const row = results.current?.querySelector(`[data-job="${CSS.escape(String(next.id))}"]`)
      row?.scrollIntoView({ block: 'nearest' })
      row?.querySelector<HTMLElement>('[data-job-link]')?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [wide, visible, previewed])

  const hrefFor = (job: Job) => {
    const next = filtersToParams(filters)
    next.set('job', String(job.id))
    return `/?${next}`
  }

  const returnTo = useMemo(() => {
    const next = filtersToParams(filters)
    if (signIn?.job) next.set('job', String(signIn.job.id))
    if (signIn?.reason === 'apply') next.set('apply', '1')
    if (signIn?.reason === 'alerts') next.set('alerts', 'true')
    return next.size ? `/?${next}` : '/'
  }, [filters, signIn])

  const summary = broken ? 'Jobs' : `${total} ${narrowed ? (total === 1 ? 'match' : 'matches') : total === 1 ? 'open job' : 'open jobs'}`

  return (
    <>
      <Suspense fallback={null}><ReadParams onChange={setQuery} /></Suspense>

      <section aria-labelledby="page-title" className="on-dark overflow-hidden bg-night text-white">
        <div className="mx-auto max-w-[88rem] px-4 pt-6 sm:px-6 sm:pt-10 lg:px-8">
          <h1 id="page-title" className="type-display text-[clamp(2.25rem,5.4vw,4.25rem)] text-white">Where’s your next job site?</h1>
          <p className="mt-3 text-[1.0625rem] leading-relaxed text-slate-300 sm:mt-4 sm:text-xl">
            Contract and permanent field work in energy, construction, aerospace and data centers.
          </p>
          <form ref={heroSearch} role="search" onSubmit={search} className="mt-5 grid gap-2 rounded-2xl bg-white/10 p-2 sm:mt-7 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto] lg:max-w-4xl">
            <label className="relative block">
              <span className="sr-only">Trade, job title or company</span>
              <Search size={20} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-mute" />
              <input type="search" enterKeyHint="search" value={text} onChange={(event) => setText(event.target.value)} placeholder="Trade, job title or company" className="h-13 w-full text-ellipsis rounded-xl bg-white pr-11 pl-12 text-lg text-ink focus-visible:outline-offset-0 md:h-14" />
              {text && <button type="button" aria-label="Clear search" onClick={() => { setText(''); update({ q: '' }) }} className="absolute inset-y-0 right-1 grid w-11 animate-fade place-items-center rounded-lg text-mute hover:text-ink"><X size={18} aria-hidden="true" /></button>}
            </label>
            <label className="relative block">
              <span className="sr-only">Region</span>
              <MapPin size={20} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-mute" />
              <select value={filters.regions.length > 1 ? 'several' : filters.regions[0] ?? ''} onChange={(event) => update({ regions: event.target.value ? [event.target.value as RegionId] : [] })} className="select-chevron h-13 w-full rounded-xl bg-white bg-position-[right_1rem_center] pr-10 pl-12 text-lg text-ink focus-visible:outline-offset-0 md:h-14">
                <option value="">Anywhere</option>
                {filters.regions.length > 1 && <option value="several">{filters.regions.length} regions</option>}
                {REGIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <Button type="submit" variant="accent" size="lg" className="min-h-13 rounded-xl px-8 text-lg md:min-h-14">Search</Button>
          </form>
        </div>
        <div className="-mt-2 sm:mt-6">
          <Skyline counts={industryCounts} selected={filters.industries} onToggle={(id) => update({ industries: filters.industries.includes(id) ? filters.industries.filter((item) => item !== id) : [...filters.industries, id] })} />
        </div>
      </section>

      {/* The toolbar can grow a second line as it docks. The list should move down with it, not be held in place underneath. */}
      <div ref={results} className="-scroll-mt-20 [overflow-anchor:none]">
        <div ref={toolbar} className={cn('sticky top-0 z-30 border-b bg-paper transition-[border-color,box-shadow] duration-200', docked ? 'border-line shadow-[0_6px_16px_-12px_rgb(15_23_42/0.35)]' : 'border-transparent')}>
          <div className="mx-auto flex max-w-[88rem] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6 lg:flex-nowrap lg:px-8">
            <form role="search" aria-label="Search again" onSubmit={search} inert={!docked} className={cn('relative transition-[opacity,max-width,flex-basis] duration-300 ease-out max-lg:flex-1 lg:max-xl:hidden', docked ? 'max-w-full basis-0 opacity-100 xl:max-w-60 xl:min-w-10 xl:shrink-[99] xl:basis-60 xl:focus-within:min-w-60' : '-mr-3 max-w-0 basis-0 overflow-hidden opacity-0 max-lg:hidden')}>
              <Search size={17} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mute" />
              <input type="search" aria-label="Trade, job title or company" value={text} onChange={(event) => setText(event.target.value)} placeholder="Search jobs" className="h-11 w-full min-w-0 rounded-lg border border-control bg-white pr-3 pl-9 text-base text-ink focus-visible:outline-offset-0 lg:h-10 lg:text-[0.9375rem]" />
            </form>
            {/* On smaller laptops and tablets the filters need the whole line, so this goes back up to the search box. */}
            <button type="button" aria-label="Go to search" onClick={backToSearch} className="hidden size-10 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink transition-colors hover:border-brand-400 pointer-coarse:size-11 lg:max-xl:grid"><Search size={17} aria-hidden="true" /></button>
            <div className="hidden min-w-0 lg:block"><FilterBar jobs={jobs} filters={filters} update={update} /></div>
            <div className="lg:hidden"><FilterSheet jobs={jobs} filters={filters} update={update} resultCount={matches.length} /></div>
            <label className="-mr-2 ml-auto flex shrink-0 items-center text-[0.9375rem]">
              <span className="sr-only">Sort jobs</span>
              <select value={filters.sort} onChange={(event) => update({ sort: event.target.value as SortKey })} className={cn('select-chevron field-sizing-content min-h-11 rounded-lg bg-transparent bg-position-[right_0.5rem_center] pr-8 pl-3 font-medium text-ink hover:bg-hair lg:min-h-10', docked && 'max-sm:hidden')}>
                {SORTS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>
        </div>

        <section aria-labelledby="results-title" className="mx-auto max-w-[88rem] px-4 pb-16 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 pb-3">
            <h2 id="results-title" ref={resultsTitle} tabIndex={-1} className="type-title text-2xl">
              <span aria-live="polite">{loading || settling ? 'Finding open jobs' : summary}</span>
            </h2>
            {!loading && !narrowed && today > 0 && <p suppressHydrationWarning className="text-[0.9375rem] text-mute max-sm:hidden">{today} posted today</p>}
            {narrowed && <button type="button" onClick={clearAll} className={cn(textLink, 'min-h-11 animate-fade text-[0.9375rem]')}>Clear {filterCount > 0 && filters.q ? 'search and filters' : filterCount > 0 ? 'filters' : 'search'}</button>}
            <Button variant="quiet" className="-mr-3 ml-auto px-3" disabled={authLoading} onClick={() => setAlerts(true)}><Bell size={17} aria-hidden="true" /><span className="sm:hidden">Get alerts</span><span className="max-sm:hidden">Email me new matches</span></Button>
          </div>

          {broken ? (
            <Panel><EmptyState industry="electric-td" title="We couldn’t load the jobs" action={<Button onClick={() => void listings.reload()}>Try again</Button>}>The connection dropped before the list arrived.</EmptyState></Panel>
          ) : !loading && !matches.length && !partial ? (
            <Panel>
              <EmptyState
                industry={filters.industries[0] ?? 'construction'}
                title={narrowed ? 'Nothing matches that yet' : 'No open jobs right now'}
                action={<>{narrowed && <Button variant="outline" onClick={clearAll}>Clear search and filters</Button>}<Button onClick={() => setAlerts(true)}><Bell size={17} aria-hidden="true" />Email me when one’s posted</Button></>}
              >
                {narrowed ? 'Try fewer filters, or let us watch for it and email you.' : 'New work is posted all the time. We can email you when it is.'}
              </EmptyState>
            </Panel>
          ) : (
            <div ref={columns} className="grid scroll-mt-[calc(var(--toolbar,4rem)-4rem)] items-start gap-5 lg:grid-cols-[minmax(21rem,27rem)_minmax(0,1fr)]">
              <div>
                <Panel className="overflow-hidden max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0" as="div">
                  {loading ? <ListSkeleton /> : (
                    <ol aria-label="Jobs" className="divide-y divide-hair">
                      {visible.map((job, index) => {
                        const id = String(job.id)
                        return (
                          <li key={id} data-job={id} className="animate-rise scroll-my-20" style={{ animationDelay: `${Math.min(index % PAGE, 8) * 28}ms` }}>
                            <JobRow
                              job={job}
                              href={hrefFor(job)}
                              selected={!!wide && previewed?.id === job.id}
                              saved={saved.has(id)}
                              applied={applied.has(id)}
                              seen={seen.includes(id)}
                              isNew={!!since && Date.parse(job.created_at || '') > since}
                              onOpen={openJob}
                              onToggleSave={toggleSave}
                            />
                          </li>
                        )
                      })}
                    </ol>
                  )}
                </Panel>
                {!loading && total > visible.length && (
                  <Button variant="outline" className="mt-4 w-full" loading={partial && !failed} onClick={() => { setLimit(limit + PAGE); if (failed) void listings.reload() }}>
                    Show {Math.min(PAGE, total - visible.length)} more
                  </Button>
                )}
              </div>

              {/* Side pane: wide screens only. Phones get the same content in a sheet. */}
              <section ref={pane} aria-label="Job details" className="sticky top-[calc(var(--toolbar,4rem)+1rem)] hidden max-h-[calc(100dvh-var(--toolbar,4rem)-2rem)] flex-col overflow-hidden rounded-xl border border-line bg-white lg:flex">
                {previewed ? (
                  <>
                    <div ref={paneBody} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-7 pt-6 pb-8">
                      <div key={String(previewed.id)} className="animate-rise"><JobDetail job={previewed} /></div>
                    </div>
                    <div className="flex items-center gap-4 border-t border-line px-7 py-3.5">
                      <JobActions job={previewed} saved={saved.has(String(previewed.id))} applied={applied.has(String(previewed.id))} onApply={apply} onToggleSave={toggleSave} />
                      <p className="type-label ml-auto hidden text-sm text-mute xl:block"><kbd className="rounded border border-line bg-paper px-1.5 py-0.5 font-sans">J</kbd> <kbd className="rounded border border-line bg-paper px-1.5 py-0.5 font-sans">K</kbd> next and previous</p>
                    </div>
                  </>
                ) : (
                  <div className="space-y-4 p-7"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-5 w-1/3" /><Skeleton className="h-48" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /></div>
                )}
              </section>
            </div>
          )}

          {freePost.eligible && !freePost.loading && (
            <Panel aria-labelledby="hiring-title" className="relative mt-10 animate-fade overflow-hidden px-6 py-7 sm:px-8">
              <Structure industry="construction" crop={0} ground={false} className="pointer-events-none absolute right-10 bottom-0 hidden h-36 text-brand-300 md:block" />
              <h2 id="hiring-title" className="type-title text-xl">Hiring for a site?</h2>
              <p className="mt-1 max-w-md leading-relaxed">Your first job post is free for {FREE_POST_DAYS} days. No credit card required.</p>
              <ButtonLink href={freePost.href} className="mt-4">Post a free job<ArrowRight size={17} aria-hidden="true" /></ButtonLink>
            </Panel>
          )}
        </section>
      </div>

      <JobSheet job={wide === false ? chosen : null} onClose={closeJob} saved={saved} applied={applied} onApply={apply} onToggleSave={toggleSave} />
      <ApplySheet job={applying} user={user} onClose={() => setApplying(null)} onApplied={markApplied} />
      {userId && <AlertSheet open={wantsAlerts} onClose={() => setAlerts(false)} userId={userId} filters={filters} />}
      <SignInPrompt reason={signIn?.reason ?? null} returnTo={returnTo} onClose={() => { setSignIn(null); if (wantsAlerts) setAlerts(false) }} />
    </>
  )
}
