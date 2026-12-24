'use client'

import type { User } from '@supabase/supabase-js'
import { Bell, Bookmark, FileText, LayoutDashboard, UserRound } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { DashboardSkeleton, SectionSkeleton, Shell, type Section } from '@/components/dashboard/Shell'
import { Button } from '@/components/ui/Button'
import { EmptyState, Initials, Panel, Skeleton } from '@/components/ui/Display'
import { onDemand, Opening, usePreload } from '@/components/ui/onDemand'
import { useAccountJobs } from '@/hooks/useAccountJobs'
import { useAuth } from '@/hooks/useAuth'
import { useJobViewTracking } from '@/hooks/useJobViewTracking'
import { useResource } from '@/hooks/useResource'
import { useStoredState } from '@/hooks/useStoredState'
import { accountTypeOf } from '@/lib/account'
import { isOpen, type Job } from '@/lib/listings'
import { ALL_JOBS } from '@/lib/memory'
import { jobsForYou, nameFor, profileSteps, type Application, type JobAlert, type Profile } from '@/lib/seeker'
import { stageOf } from '@/lib/stages'
import { closeLayer, goToTab, writeUrl } from '@/lib/url'
import { Overview, type JobHandlers } from './Overview'

// Only the overview comes with the page. The rest follows as soon as it's up.
const Applications = onDemand(() => import('./Applications').then((module) => module.Applications), SectionSkeleton)
const Saved = onDemand(() => import('./Saved').then((module) => module.Saved), SectionSkeleton)
const Alerts = onDemand(() => import('./Alerts').then((module) => module.Alerts), SectionSkeleton)
const ProfileForm = onDemand(() => import('./ProfileForm').then((module) => module.ProfileForm), SectionSkeleton)
const laterSections = [Applications, Saved, Alerts, ProfileForm]

const JobSheet = onDemand(() => import('@/components/jobs/JobSheet').then((module) => module.JobSheet), ({ job }) => job && <Opening />)
const ApplicationSheet = onDemand(() => import('./Applications').then((module) => module.ApplicationSheet), ({ application }) => application && <Opening />)
const ApplySheet = onDemand(() => import('@/components/jobs/JobSheets').then((module) => module.ApplySheet), ({ job }) => job && <Opening />)
const AlertSheet = onDemand(() => import('@/components/jobs/JobSheets').then((module) => module.AlertSheet), ({ open }) => open && <Opening />)

type SectionId = 'overview' | 'applied' | 'saved' | 'alerts' | 'profile'
const sectionIds: readonly SectionId[] = ['overview', 'applied', 'saved', 'alerts', 'profile']
const goTo: (section: SectionId, extra?: Record<string, string>, mode?: 'push' | 'replace') => void = goToTab

const NONE: never[] = []

function Desk({ user }: { user: User }) {
  const params = useSearchParams()
  const userId = user.id
  const section = sectionIds.find((id) => id === params.get('tab')) ?? 'overview'

  const { saves, sent, saved, applied, toggleSaved, markApplied } = useAccountJobs(userId, { every: 45_000 })
  const listings = useResource<{ jobs: Job[] }>(ALL_JOBS)
  const watches = useResource<{ jobAlerts: JobAlert[] }>(`/api/job-alerts?userId=${userId}`)
  const person = useResource<{ profile: Profile | null }>(`/api/profile?userId=${userId}`)

  const applications = sent.data?.appliedJobs ?? NONE
  const savedJobs = saves.data?.savedJobs ?? NONE
  const alerts = watches.data?.jobAlerts ?? NONE
  const profile = person.data?.profile ?? null
  const name = nameFor(profile, user)
  const steps = profileSteps(profile, name)

  const [applying, setApplying] = useState<Job | null>(null)
  const [editing, setEditing] = useState<{ alert: JobAlert | null } | null>(null)

  const open = useMemo(() => listings.data?.jobs.filter((job) => isOpen(job)) ?? null, [listings.data])
  const picks = useMemo(() => jobsForYou({ jobs: open ?? [], alerts, applications, saves: savedJobs, profile }), [open, alerts, applications, savedJobs, profile])

  // The stage each application was at when last opened. A move forward since then is news.
  const [seen, setSeen] = useStoredState<Record<string, string>>('fieldjobs:stages', {})
  const moved = applications.filter(({ id, status }) => {
    const stage = stageOf(status)
    return (stage === 'shortlisted' || stage === 'interviewed') && seen[String(id)] !== stage
  })

  // Opened listings and applications live in the address bar, so Back closes them.
  const applicationId = params.get('application')
  const application = applicationId ? applications.find(({ id }) => String(id) === applicationId) ?? null : null
  const jobId = params.get('job')
  const job = jobId ? [...(open ?? []), ...savedJobs.flatMap((row) => row.job ?? [])].find(({ id }) => String(id) === jobId) ?? null : null
  useJobViewTracking(job && isOpen(job) && !job.isExternal ? job.id : null, userId)

  useEffect(() => {
    if (!application?.status) return
    const stage = stageOf(application.status)
    if (seen[String(application.id)] !== stage) setSeen({ ...seen, [String(application.id)]: stage })
  }, [application, seen, setSeen])

  const openApplication = (next: Application) => {
    if (section === 'applied') writeUrl((query) => query.set('application', String(next.id)), 'layer')
    else goTo('applied', { application: String(next.id) })
  }
  const handlers: JobHandlers = {
    saved, applied,
    onOpenJob: (next) => writeUrl((query) => query.set('job', String(next.id)), 'layer'),
    onApply: setApplying,
    onToggleSave: (next) => void toggleSaved(next, !saved.has(String(next.id))),
  }
  const toProfile = (field?: string) => goTo('profile', field ? { field } : {})
  const setProfile = (next: Profile) => person.change(() => ({ profile: next }))

  const sections: Section<SectionId>[] = [
    { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
    { id: 'applied', label: 'Applications', Icon: FileText, count: moved.length || applications.length, waiting: moved.length > 0 },
    { id: 'saved', label: 'Saved jobs', Icon: Bookmark, count: savedJobs.length },
    { id: 'alerts', label: 'Job alerts', Icon: Bell, count: alerts.filter((alert) => alert.active !== false).length },
    { id: 'profile', label: 'Profile', Icon: UserRound },
  ]

  function content() {
    if (section === 'applied') return <Applications applications={applications} moved={moved} loading={sent.loading} error={sent.error} onOpen={openApplication} onRetry={() => void sent.reload()} />
    if (section === 'saved') return <Saved saves={savedJobs} loading={saves.loading} error={saves.error} onRetry={() => void saves.reload()} {...handlers} />
    if (section === 'alerts') {
      return <Alerts userId={userId} alerts={alerts} jobs={open} loading={watches.loading} error={watches.error} onChange={(update) => watches.change((current) => ({ jobAlerts: update(current.jobAlerts) }))} onEdit={(alert) => setEditing({ alert })} onNew={() => setEditing({ alert: null })} onRetry={() => void watches.reload()} />
    }
    if (section === 'profile') return <ProfileForm userId={userId} email={user.email} profile={profile} name={name} focus={params.get('field')} loading={!person.fresh && !person.error} error={person.error} onRetry={() => void person.reload()} onSaved={setProfile} />
    // What to lead with depends on all of these.
    if (sent.loading || saves.loading || person.loading || watches.loading) return <SectionSkeleton />
    // Without these there's no telling a new account from a busy one, and the welcome would be wrong.
    const missing = [person, sent].filter(({ data }) => !data)
    if (missing.length) {
      return <Panel as="div"><h1 id="section-title" tabIndex={-1} className="sr-only">Dashboard</h1><EmptyState industry="electric-td" title="We couldn’t load your dashboard" action={<Button onClick={() => missing.forEach(({ reload }) => void reload())}>Try again</Button>}>{missing[0].error}</EmptyState></Panel>
    }
    return (
      <Overview
        first={name.first} userId={userId} employer={accountTypeOf(user) === 'employer'}
        applications={applications} moved={moved} saves={savedJobs} steps={steps} picks={picks} alerts={!!watches.error || alerts.some((alert) => alert.active !== false)}
        jobs={{ total: open?.length ?? 0, loading: listings.loading, error: listings.error, reload: () => void listings.reload() }}
        onResume={(resume_url) => setProfile({ ...profile, resume_url })} onProfile={toProfile} onAlert={() => setEditing({ alert: null })}
        onOpenApplication={openApplication} onApplications={() => goTo('applied')} onSaved={() => goTo('saved')}
        {...handlers}
      />
    )
  }

  const fullName = [name.first, name.last].filter(Boolean).join(' ')
  return (
    <>
      <Shell<SectionId>
        label="Dashboard"
        sections={sections}
        current={section}
        onSelect={(next) => goTo(next)}
        identity={(
          <div className="flex items-center gap-3 px-1">
            <Initials name={fullName || user.email || ''} />
            <div className="min-w-0">
              {person.loading && !fullName ? <Skeleton className="h-5 w-28" /> : <p className="line-clamp-2 leading-snug font-semibold text-ink wrap-anywhere">{fullName || 'Your account'}</p>}
              <p className="type-label truncate text-sm text-mute">{fullName ? profile?.specialization || 'Job seeker' : user.email}</p>
            </div>
          </div>
        )}
      >
        {content()}
      </Shell>

      <JobSheet job={job} onClose={() => closeLayer((query) => query.delete('job'))} saved={saved} applied={applied} onApply={setApplying} onToggleSave={handlers.onToggleSave} />
      <ApplicationSheet application={section === 'applied' ? application : null} onClose={() => closeLayer((query) => query.delete('application'))} />
      <ApplySheet job={applying} user={user} onClose={() => setApplying(null)} onApplied={markApplied} />
      <AlertSheet
        open={!!editing}
        alert={editing?.alert}
        onClose={() => setEditing(null)}
        userId={userId}
        onSaved={(alert) => watches.change(({ jobAlerts }) => ({ jobAlerts: jobAlerts.some(({ id }) => id === alert.id) ? jobAlerts.map((row) => (row.id === alert.id ? alert : row)) : [alert, ...jobAlerts] }))}
      />
    </>
  )
}

export function SeekerDashboard() {
  const { user, loading } = useAuth()
  const router = useRouter()
  usePreload(laterSections)

  useEffect(() => {
    if (!loading && !user) router.replace(`/auth/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`)
  }, [loading, user, router])

  return user ? <Desk key={user.id} user={user} /> : <DashboardSkeleton />
}
