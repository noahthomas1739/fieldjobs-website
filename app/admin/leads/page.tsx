'use client'

import { useAuth } from '@/hooks/useAuth'
import { Loader2, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

const signInPath = '/auth/login?redirect=%2Fadmin%2Fleads'

type QuotaSlot = { used: number; limit: number }
type Run = {
  started_at: string
  status: string
  results?: { saved?: number; sent?: number }
  error_message?: string | null
}
type Stats = {
  config: { hunterOk: boolean; snovOk: boolean; apolloOk: boolean }
  quota: { hunter: QuotaSlot; snov: QuotaSlot; apollo: QuotaSlot; remaining: number }
  leads: { total: number; newThisWeek: number; byStatus: Record<string, number> }
  recentRuns: { leadGenerator: Run[]; emailOutreach: Run[] }
  generatedAt: string
}

function StatusBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-medium ${ok ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-900'}`}>
      {label} · {ok ? 'Configured' : 'Missing'}
    </span>
  )
}

function QuotaBar({ used, limit, name }: QuotaSlot & { name: string }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0
  const exhausted = limit > 0 && used >= limit
  return (
    <div>
      <div className="mb-1 flex justify-between gap-2 text-sm">
        <span className="font-medium text-slate-700">{name}</span>
        <span className={exhausted ? 'font-medium text-red-700' : 'text-slate-600'}>{used} of {limit}{exhausted && ' · Limit reached'}</span>
      </div>
      <div aria-hidden="true" className="h-2 w-full rounded-full bg-slate-200">
        <div className={`h-2 rounded-full ${exhausted ? 'bg-red-500' : 'bg-brand-600'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function RecentRuns({ heading, runs, countKey }: { heading: string; runs: Run[]; countKey: 'saved' | 'sent' }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="mb-4 text-lg">{heading}</h2>
      {runs.length === 0 ? <p className="text-sm text-slate-600">No runs logged yet.</p> : (
        <ul className="divide-y divide-slate-200">
          {runs.map(run => (
            <li key={run.started_at} className="py-3 first:pt-0 last:pb-0">
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-slate-600">Started</dt>
                  <dd className="font-medium"><time dateTime={run.started_at}>{new Date(run.started_at).toLocaleString()}</time></dd>
                </div>
                <div>
                  <dt className="text-slate-600">Status</dt>
                  <dd className={`font-medium capitalize ${run.status === 'failed' ? 'text-red-700' : 'text-slate-800'}`}>{run.status}</dd>
                </div>
                <div>
                  <dt className="capitalize text-slate-600">{countKey}</dt>
                  <dd className="font-medium">{run.results?.[countKey] ?? '—'}</dd>
                </div>
                {run.error_message && (
                  <div className="col-span-full">
                    <dt className="sr-only">Error</dt>
                    <dd className="rounded-md bg-red-50 px-3 py-2 text-red-800 [overflow-wrap:anywhere]">{run.error_message}</dd>
                  </div>
                )}
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function LeadStats() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState<number | null>(null)
  const [fetching, setFetching] = useState(true)
  const pendingRequest = useRef<AbortController | null>(null)

  const loadStats = useCallback(async () => {
    pendingRequest.current?.abort()
    const request = new AbortController()
    pendingRequest.current = request
    setFetching(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/leads-stats', { signal: request.signal, cache: 'no-store' })
      const data = response.ok ? await response.json() : null
      if (request.signal.aborted) return
      if (response.ok && data?.stats) {
        setStats(data.stats)
      } else {
        if (response.status === 401 || response.status === 403) setStats(null)
        setError(response.ok ? 500 : response.status)
      }
    } catch {
      if (!request.signal.aborted) setError(500)
    } finally {
      if (!request.signal.aborted) setFetching(false)
    }
  }, [])

  useEffect(() => {
    void loadStats()
    return () => pendingRequest.current?.abort()
  }, [loadStats])

  return (
    <section className="min-h-[55svh] bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-2xl">Lead generation</h1>
            <p className="text-sm text-slate-600">Pipeline health and quota usage</p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-700 underline">Home</Link>
            <button
              type="button"
              onClick={loadStats}
              disabled={fetching}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-70"
            >
              <RefreshCw aria-hidden="true" className={`size-4 ${fetching ? 'animate-spin' : ''}`} />
              {fetching ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        {!stats && fetching && <p className="text-slate-600" role="status">Loading lead generation stats…</p>}
        {error && (
          <div role="alert" className="space-y-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error === 401 ? (
              <>
                <p>Sign in again to view lead generation stats.</p>
                <Link href={signInPath} className="inline-flex min-h-11 items-center font-medium underline">Sign in</Link>
              </>
            ) : error === 403 ? <p>This dashboard is available to lead generation administrators.</p> : (
              <p>Couldn’t refresh lead generation stats. {stats && 'The values below are from the last successful refresh. '}Try refreshing again.</p>
            )}
          </div>
        )}
        {stats && (
          <>
            <dl className="grid gap-3 sm:grid-cols-3">
              {[
                ['Total leads', stats.leads.total],
                ['New in the last 7 days', stats.leads.newThisWeek],
                ['Lookups remaining', stats.quota.remaining],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:block sm:p-5">
                  <dt className="text-sm text-slate-600">{label}</dt>
                  <dd className="text-2xl font-bold text-slate-900 sm:mt-1 sm:text-3xl">{value}</dd>
                </div>
              ))}
            </dl>

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="mb-4 text-lg">Email finder configuration</h2>
              <div className="flex flex-wrap gap-2">
                <StatusBadge ok={stats.config.apolloOk} label="Apollo" />
                <StatusBadge ok={stats.config.snovOk} label="Snov" />
                <StatusBadge ok={stats.config.hunterOk} label="Hunter" />
              </div>
              {!stats.config.apolloOk && (
                <p className="mt-3 text-sm text-amber-800">
                  Add <code className="rounded bg-amber-50 px-1">APOLLO_API_KEY</code> to GitHub secrets. You can get a key in{' '}
                  <a href="https://app.apollo.io/settings/integrations/api" target="_blank" rel="noreferrer" className="underline">Apollo settings</a>.
                </p>
              )}
              {!stats.config.snovOk && (
                <p className="mt-3 text-sm text-amber-800">
                  Add <code className="rounded bg-amber-50 px-1">SNOV_CLIENT_ID</code> and{' '}
                  <code className="rounded bg-amber-50 px-1">SNOV_CLIENT_SECRET</code> to GitHub secrets. You can get the keys from{' '}
                  <a href="https://snov.io/api" target="_blank" rel="noreferrer" className="underline">Snov</a>.
                </p>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="mb-4 text-lg">Monthly quota</h2>
              <div className="space-y-4">
                <QuotaBar name="Apollo" {...stats.quota.apollo} />
                <QuotaBar name="Snov" {...stats.quota.snov} />
                <QuotaBar name="Hunter" {...stats.quota.hunter} />
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="mb-4 text-lg">Leads by status</h2>
              {Object.keys(stats.leads.byStatus).length > 0 ? (
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {Object.entries(stats.leads.byStatus).map(([status, count]) => (
                    <div key={status} className="min-w-0 rounded-lg bg-slate-50 px-3 py-2">
                      <dt className="text-xs capitalize text-slate-600 [overflow-wrap:anywhere]">{status.replaceAll('_', ' ')}</dt>
                      <dd className="text-lg font-semibold text-slate-900">{count}</dd>
                    </div>
                  ))}
                </dl>
              ) : <p className="text-sm text-slate-600">No leads yet.</p>}
            </section>

            <RecentRuns heading="Recent lead generator runs" runs={stats.recentRuns.leadGenerator} countKey="saved" />
            <RecentRuns heading="Recent email outreach runs" runs={stats.recentRuns.emailOutreach} countKey="sent" />
            <p className="text-xs text-slate-600" role="status">
              Last updated <time dateTime={stats.generatedAt}>{new Date(stats.generatedAt).toLocaleString()}</time>
            </p>
          </>
        )}
      </div>
    </section>
  )
}

export default function AdminLeadsPage() {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) router.replace(signInPath)
  }, [loading, user, router])

  if (!loading && user) return <LeadStats key={user.id} />

  return (
    <section className="grid min-h-[55svh] place-items-center bg-slate-50 px-4">
      {loading ? (
        <div role="status" className="text-center text-slate-600">
          <Loader2 aria-hidden="true" className="mx-auto mb-3 size-6 animate-spin text-brand-600" />
          Checking your session…
        </div>
      ) : <Link href={signInPath} className="inline-flex min-h-11 items-center font-medium text-brand-700 underline">Sign in to view lead generation stats</Link>}
    </section>
  )
}
