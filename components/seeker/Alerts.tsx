'use client'

import { Pencil, Plus, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { SectionHeader } from '@/components/dashboard/Shell'
import { Button, buttonClass, textLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { EmptyState, Panel, Skeleton } from '@/components/ui/Display'
import { Switch } from '@/components/ui/Field'
import { toast } from '@/components/ui/Toast'
import { errorText, request } from '@/lib/http'
import { filterJobs, filtersToParams, type Job } from '@/lib/listings'
import { ALERT_FREQUENCIES } from '@/lib/options'
import { alertFacts, alertFilters, type JobAlert } from '@/lib/seeker'
import { plural } from '@/lib/text'

const howOften = (alert: JobAlert) => ALERT_FREQUENCIES.find(({ value }) => value === alert.frequency)?.label ?? 'Once a day'

export function Alerts({ userId, alerts, jobs, loading, error, onChange, onEdit, onNew, onRetry }: {
  userId: string
  alerts: JobAlert[]
  /** Open jobs, or null while they load. */
  jobs: Job[] | null
  loading: boolean
  error: string | null
  onChange: (update: (alerts: JobAlert[]) => JobAlert[]) => void
  onEdit: (alert: JobAlert) => void
  onNew: () => void
  onRetry: () => void
}) {
  const [busy, setBusy] = useState<JobAlert['id'] | null>(null)
  const active = alerts.filter((alert) => alert.active !== false).length

  async function setActive(alert: JobAlert, on: boolean) {
    const show = (value: boolean) => onChange((current) => current.map((row) => (row.id === alert.id ? { ...row, active: value } : row)))
    show(on)
    try {
      await request('/api/job-alerts', { method: 'PUT', body: { alertId: alert.id, userId, active: on } })
    } catch (cause) {
      show(!on)
      toast(on ? 'Couldn’t turn that alert on' : 'Couldn’t pause that alert', { tone: 'error', detail: errorText(cause) })
    }
  }

  async function remove(alert: JobAlert) {
    if (busy) return
    setBusy(alert.id)
    try {
      await request(`/api/job-alerts?${new URLSearchParams({ alertId: String(alert.id), userId })}`, { method: 'DELETE' })
      onChange((current) => current.filter((row) => row.id !== alert.id))
      toast('Alert deleted', { detail: alert.name, action: { label: 'Undo', onClick: () => void restore(alert) } })
    } catch (cause) {
      toast('Couldn’t delete that alert', { tone: 'error', detail: errorText(cause) })
    } finally {
      setBusy(null)
    }
  }

  async function restore(alert: JobAlert) {
    try {
      const { name, keywords, region, industry, classification, frequency } = alert
      const { jobAlert } = await request<{ jobAlert: JobAlert }>('/api/job-alerts', { body: { userId, name, keywords, region, industry, classification, frequency: frequency || 'daily' } })
      onChange((current) => [jobAlert, ...current])
      if (alert.active === false) await setActive(jobAlert, false)
    } catch (cause) {
      toast('Couldn’t bring that alert back', { tone: 'error', detail: errorText(cause) })
    }
  }

  return (
    <>
      <SectionHeader title="Job alerts" action={alerts.length > 0 && <Button onClick={onNew}><Plus size={18} aria-hidden="true" />New alert</Button>}>
        {loading ? ' ' : active ? `${plural(active, 'alert is', 'alerts are')} watching for new jobs.` : alerts.length ? 'All of your alerts are paused.' : null}
      </SectionHeader>
      <Panel as="div" className="mt-6 overflow-hidden">
        {loading ? (
          <div role="status" aria-label="Loading alerts" className="divide-y divide-hair">{[0, 1].map((row) => <div key={row} className="px-5 py-5"><Skeleton className="h-5 w-2/5" /><Skeleton className="mt-2 h-4 w-1/2" /></div>)}</div>
        ) : alerts.length ? (
          <ul className="divide-y divide-hair">
            {alerts.map((alert) => {
              const on = alert.active !== false
              const filters = alertFilters(alert)
              const matches = jobs ? filterJobs(jobs, filters).length : null
              const query = filtersToParams(filters).toString()
              return (
                <li key={alert.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 px-5 pt-4.5 pb-2 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-5 sm:pb-4.5">
                  <div className="-mt-2.5"><Switch label={`${alert.name} is on`} hideLabel checked={on} onChange={(value) => void setActive(alert, value)} /></div>
                  <div className="min-w-0">
                    <h2 className={cn('type-heading text-[1.0625rem] transition-colors duration-200 wrap-anywhere', on ? 'text-ink' : 'text-mute')}>{alert.name}</h2>
                    <p className="type-label mt-1 text-[0.9375rem] text-mute wrap-anywhere">{alertFacts(alert)}</p>
                    <p className="mt-1 text-[0.9375rem] text-mute">{on ? howOften(alert) : 'Paused'}{!!alert.total_sent && `, ${alert.total_sent.toLocaleString('en-US')} sent so far`}</p>
                  </div>
                  <div className="flex items-center gap-1 max-sm:col-start-2 max-sm:-mr-2 sm:self-center">
                    <span className="mr-auto inline-flex min-h-11 items-center text-[0.9375rem] text-mute sm:mr-3">{matches === 0 ? 'None open now' : <Link href={query ? `/?${query}` : '/'} className={`${textLink} inline-flex min-h-11 items-center`}>{matches === null ? 'See matches' : `${plural(matches, 'open job')} now`}</Link>}</span>
                    <button type="button" aria-label={`Edit ${alert.name}`} onClick={() => onEdit(alert)} className={buttonClass({ variant: 'quiet', square: true, className: 'text-mute hover:text-brand-800' })}><Pencil size={17} aria-hidden="true" /></button>
                    <button type="button" aria-label={`Delete ${alert.name}`} disabled={busy === alert.id} onClick={() => void remove(alert)} className={buttonClass({ variant: 'quiet', square: true, className: 'text-mute hover:bg-stop-50 hover:text-stop-700' })}><Trash2 size={17} aria-hidden="true" /></button>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : error ? (
          <EmptyState industry="electric-td" title="We couldn’t load your alerts" action={<Button onClick={onRetry}>Try again</Button>}>{error}</EmptyState>
        ) : (
          <EmptyState industry="offshore" title="Nothing is watching for you yet" action={<Button onClick={onNew}>Set up an alert</Button>}>Name a trade, a region or both, and we’ll email you when a job like that is posted.</EmptyState>
        )}
      </Panel>
    </>
  )
}
