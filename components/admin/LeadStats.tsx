'use client'

import { RefreshCw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { SectionHeader } from '@/components/dashboard/Shell'
import { Button, ButtonLink, textLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Badge, EmptyState, Meter, Notice, Panel, Skeleton } from '@/components/ui/Display'
import { useAuth } from '@/hooks/useAuth'
import { useResource } from '@/hooks/useResource'

const LOG_IN = '/auth/login?returnTo=%2Fadmin%2Fleads'

type Quota = { used: number; limit: number }
type Run = { started_at: string; status: string; results?: { saved?: number; sent?: number }; error_message?: string | null }
type Stats = {
  config: { hunterOk: boolean; snovOk: boolean; apolloOk: boolean }
  quota: { hunter: Quota; snov: Quota; apollo: Quota; remaining: number }
  leads: { total: number; newThisWeek: number; byStatus: Record<string, number> }
  recentRuns: { leadGenerator: Run[]; emailOutreach: Run[] }
  generatedAt: string
}

const finders = [
  { id: 'apollo', name: 'Apollo', ready: 'apolloOk', secrets: ['APOLLO_API_KEY'], keys: 'https://app.apollo.io/settings/integrations/api' },
  { id: 'snov', name: 'Snov', ready: 'snovOk', secrets: ['SNOV_CLIENT_ID', 'SNOV_CLIENT_SECRET'], keys: 'https://snov.io/api' },
  { id: 'hunter', name: 'Hunter', ready: 'hunterOk', secrets: ['HUNTER_API_KEY'], keys: null },
] as const

const count = (value: number) => value.toLocaleString('en-US')
const sentence = (value: string) => value.charAt(0).toUpperCase() + value.slice(1).replaceAll('_', ' ')
const when = (value: string) => new Date(value).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function Finders({ config, quota }: Pick<Stats, 'config' | 'quota'>) {
  return (
    <Panel aria-labelledby="finders-title" className="px-5 pt-4 pb-1 sm:px-6">
      <h2 id="finders-title" className="type-heading text-lg">Email finders</h2>
      <p className="text-[0.9375rem] text-mute">Lookups used this month.</p>
      <ul className="mt-2 divide-y divide-hair">
        {finders.map(({ id, name, ready, secrets, keys }) => {
          const { used, limit } = quota[id]
          return (
            <li key={id} className="py-4">
              <div className="flex items-center justify-between gap-4">
                <p className="flex items-center gap-2.5 font-medium text-ink">{name}{!config[ready] && <Badge tone="accent">Not set up</Badge>}</p>
                <p className="type-label text-[0.9375rem] text-mute"><span className="type-figure text-ink">{count(used)}</span> of {count(limit)}{used >= limit && ', all used'}</p>
              </div>
              <Meter label={`${name} lookups used`} value={used} max={limit} tone={used >= limit ? 'accent' : 'brand'} className="mt-2.5" />
              {!config[ready] && (
                <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-mute">
                  Add {secrets.map((secret, index) => <span key={secret}>{index > 0 && ' and '}<code className="rounded bg-hair px-1.5 py-0.5 text-[0.875em] text-ink wrap-anywhere">{secret}</code></span>)} to the GitHub secrets.{' '}
                  {keys && <a href={keys} target="_blank" rel="noreferrer" className={textLink}>Get a key from {name}<span className="sr-only"> (opens in a new tab)</span></a>}
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function Statuses({ byStatus }: { byStatus: Record<string, number> }) {
  const rows = Object.entries(byStatus).sort(([, a], [, b]) => b - a)
  const most = Math.max(...rows.map(([, value]) => value), 1)
  return (
    <Panel aria-labelledby="statuses-title" className="px-5 pt-4 pb-5 sm:px-6">
      <h2 id="statuses-title" className="type-heading text-lg">Leads by status</h2>
      {rows.length ? (
        <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-5 gap-y-3 text-[0.9375rem]">
          {rows.map(([status, value]) => (
            <div key={status} className="contents">
              <dt className="max-w-36 font-medium text-ink wrap-anywhere">{sentence(status)}</dt>
              <dd className="flex items-center gap-2.5">
                <span aria-hidden="true" className="h-5 rounded-r bg-brand-600 transition-[width] duration-700 ease-out" style={{ width: `calc((100% - 3.5rem) * ${value / most})` }} />
                <span className="type-figure text-ink">{count(value)}</span>
              </dd>
            </div>
          ))}
        </dl>
      ) : <p className="mt-2 text-mute">No leads yet.</p>}
    </Panel>
  )
}

function Runs({ id, title, runs, result, done }: { id: string; title: string; runs: Run[]; result: 'saved' | 'sent'; done: string }) {
  return (
    <Panel aria-labelledby={id} className="overflow-hidden">
      <h2 id={id} className="type-heading px-5 pt-4 pb-2 text-lg sm:px-6">{title}</h2>
      {runs.length ? (
        <ul className="divide-y divide-hair border-t border-hair">
          {runs.map((run) => {
            const failed = run.status === 'failed'
            const total = run.results?.[result]
            return (
              <li key={run.started_at} className="px-5 py-3 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <time dateTime={run.started_at} className="font-medium text-ink">{when(run.started_at)}</time>
                  <span className="flex items-center gap-3">
                    {total !== undefined && !failed && <span className="type-label text-[0.9375rem] text-mute"><span className="type-figure text-ink">{count(total)}</span> {done}</span>}
                    <Badge tone={failed ? 'stop' : run.status === 'completed' ? 'go' : 'neutral'} dot>{sentence(run.status)}</Badge>
                  </span>
                </div>
                {run.error_message && <p className="mt-1.5 text-[0.9375rem] text-stop-700 wrap-anywhere">{run.error_message}</p>}
              </li>
            )
          })}
        </ul>
      ) : <p className="px-5 pb-5 text-mute sm:px-6">No runs yet.</p>}
    </Panel>
  )
}

function Report() {
  const { data, error, status, loading, reload } = useResource<{ stats: Stats }>('/api/admin/leads-stats')
  const [refreshing, setRefreshing] = useState(false)

  async function refresh() {
    setRefreshing(true)
    await reload()
    setRefreshing(false)
  }

  if (status === 401) return <EmptyState as="h1" industry="electric-td" title="Log in to see this" action={<ButtonLink href={LOG_IN}>Log in</ButtonLink>}>Your session has ended.</EmptyState>
  if (status === 403) return <EmptyState as="h1" industry="electric-td" title="This page is for administrators" action={<ButtonLink href="/">Go to FieldJobs</ButtonLink>}>Lead generation is only open to the addresses set up for it.</EmptyState>

  const stats = data?.stats
  return (
    <>
      <SectionHeader title="Lead generation" action={<Button variant="outline" loading={refreshing} onClick={() => void refresh()}><RefreshCw size={17} aria-hidden="true" />Refresh</Button>}>
        {stats ? <span role="status">Updated {when(stats.generatedAt)}.</span> : loading ? 'Loading the latest numbers.' : null}
      </SectionHeader>
      {error && <Notice tone="stop" role="alert" className="mt-5">{stats ? 'We couldn’t refresh these numbers, so they’re from the last time it worked.' : error}</Notice>}
      {loading && <div aria-hidden="true" className="mt-6 grid gap-5"><Skeleton className="h-24 rounded-xl" /><div className="grid gap-5 lg:grid-cols-2"><Skeleton className="h-80 rounded-xl" /><Skeleton className="h-80 rounded-xl" /></div></div>}
      {stats && (
        <div className="animate-rise">
          <dl className="mt-6 grid overflow-hidden rounded-xl border border-line bg-white sm:grid-cols-3">
            {([['Leads in all', stats.leads.total], ['New in the last 7 days', stats.leads.newThisWeek], ['Lookups left this month', stats.quota.remaining]] as const).map(([label, value], index) => (
              <div key={label} className={cn('flex items-baseline justify-between gap-4 px-5 py-3.5 sm:block sm:px-6 sm:py-4', index > 0 && 'border-t border-hair sm:border-t-0 sm:border-l')}>
                <dt className="type-label text-[0.9375rem] text-mute">{label}</dt>
                <dd className="type-figure text-2xl text-ink sm:mt-1 sm:text-3xl">{count(value)}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
              <Finders config={stats.config} quota={stats.quota} />
              <Runs id="outreach-title" title="Outreach email runs" runs={stats.recentRuns.emailOutreach} result="sent" done="sent" />
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
              <Statuses byStatus={stats.leads.byStatus} />
              <Runs id="generator-title" title="Lead generator runs" runs={stats.recentRuns.leadGenerator} result="saved" done="saved" />
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export function LeadStats() {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => { if (!loading && !user) router.replace(LOG_IN) }, [loading, user, router])

  return (
    <div className="mx-auto min-h-[60svh] max-w-[76rem] px-4 pt-6 pb-16 sm:px-6 lg:px-8 lg:pt-10">
      {user ? <Report key={user.id} /> : <div role="status" aria-label="Checking your account"><Skeleton className="h-9 w-64" /><Skeleton className="mt-3 h-5 w-48" /></div>}
    </div>
  )
}
