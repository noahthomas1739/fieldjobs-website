'use client'

import type { User } from '@supabase/supabase-js'
import { useEffect, useState, type FormEvent } from 'react'
import { ResumeField } from '@/components/jobs/ResumeField'
import { Button, ButtonLink, textLink } from '@/components/ui/Button'
import { Notice, Skeleton, SuccessMark } from '@/components/ui/Display'
import { SelectField, TextField } from '@/components/ui/Field'
import { Dialog, Sheet } from '@/components/ui/Overlay'
import { toast } from '@/components/ui/Toast'
import { useValidation } from '@/components/ui/useValidation'
import { errorText, request, RequestError } from '@/lib/http'
import { noFilters, type Filters, type Job } from '@/lib/listings'
import { ALERT_FREQUENCIES, EXPERIENCE_LEVELS, EXPERIENCE_YEARS, INDUSTRIES, REGIONS, regionShort, SEEKER_LEVELS, toIndustryId, toLevel, toRegionId } from '@/lib/options'
import { nameFor, type JobAlert, type Profile } from '@/lib/seeker'

function Sent({ job, message, employerNotified, onClose }: { job: Job; message: string; employerNotified?: boolean; onClose: () => void }) {
  return (
    <div className="flex flex-col items-center py-6 text-center">
      <SuccessMark />
      <h3 className="type-title mt-5 text-2xl">{job.isExternal && !employerNotified ? 'Saved, with one more step' : 'Application sent'}</h3>
      <p className="mt-2 max-w-sm leading-relaxed">
        {job.isExternal ? message : <>{job.company || 'The employer'} can now see your contact details. If they move you forward, your dashboard will show it.</>}
      </p>
      <div className="mt-6 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        {job.isExternal && job.externalUrl
          ? <a href={job.externalUrl} target="_blank" rel="noopener noreferrer" className={textLink + ' inline-flex min-h-11 items-center justify-center px-3'}>Open the original listing</a>
          : <ButtonLink href="/dashboard?tab=applied" onClick={onClose} variant="outline">Track it</ButtonLink>}
        <Button onClick={onClose}>Keep looking</Button>
      </div>
    </div>
  )
}

export function ApplySheet({ job, user, onClose, onApplied }: {
  job: Job | null
  user: User | null
  onClose: () => void
  onApplied: (job: Job) => void
}) {
  const [shown, setShown] = useState<Job | null>(job)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState('')
  const [result, setResult] = useState<{ message: string; employerNotified?: boolean } | null>(null)
  const { errors, setErrors, validate, onInput } = useValidation()

  // Keeps the job on screen while the sheet slides away.
  useEffect(() => {
    if (!job) return
    setShown(job)
    setResult(null)
    setFailure('')
    setErrors({})
  }, [job])

  useEffect(() => {
    if (!job || !user) return
    const controller = new AbortController()
    request<{ profile: Profile | null }>(`/api/profile?userId=${user.id}`, { signal: controller.signal })
      .then((data) => setProfile(data.profile ?? {}))
      .catch(() => { if (!controller.signal.aborted) setProfile({}) })
    return () => controller.abort()
  }, [job, user?.id])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!shown || !user || sending || !validate(event.currentTarget)) return
    setSending(true)
    setFailure('')
    try {
      const data = await request<{ message: string; employerNotified?: boolean }>('/api/applications', {
        body: { ...Object.fromEntries(new FormData(event.currentTarget)), userId: user.id, jobId: shown.id, isExternal: !!shown.isExternal },
      })
      onApplied(shown)
      setResult(data)
    } catch (error) {
      if (error instanceof RequestError && error.status === 409) {
        onApplied(shown)
        toast('You’ve already applied to this one', { tone: 'info' })
        onClose()
      } else setFailure(errorText(error))
    } finally {
      setSending(false)
    }
  }

  if (!shown || !user) return null
  const name = nameFor(profile, user)
  return (
    <Sheet
      open={!!job}
      onClose={onClose}
      busy={sending}
      title={result ? 'Done' : 'Apply'}
      description={`${shown.title}${shown.company ? `, ${shown.company}` : ''}`}
      footer={!result && <Button type="submit" form="apply-form" variant="accent" loading={sending} disabled={!profile} className="w-full">Send application</Button>}
    >
      {result ? <Sent job={shown} {...result} onClose={onClose} /> : !profile ? (
        <div className="space-y-5" role="status" aria-label="Loading your details">{[0, 1, 2, 3].map((i) => <div key={i}><Skeleton className="mb-2 h-4 w-24" /><Skeleton className="h-11" /></div>)}</div>
      ) : (
        <form id="apply-form" noValidate onSubmit={submit} onInput={onInput} className="animate-fade space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label="First name" name="firstName" autoComplete="given-name" defaultValue={name.first} required data-required="Enter your first name" error={errors.firstName} />
            <TextField label="Last name" name="lastName" autoComplete="family-name" defaultValue={name.last} required data-required="Enter your last name" error={errors.lastName} />
          </div>
          <TextField label="Email" type="email" name="email" autoComplete="email" defaultValue={user.email ?? ''} required data-required="Enter the email you check most" error={errors.email} />
          <TextField label="Phone" type="tel" name="phone" autoComplete="tel" defaultValue={profile.phone ?? ''} required data-required="Enter a number the employer can call" error={errors.phone} />
          <SelectField label="Experience" name="classification" defaultValue={profile.classification ?? ''} placeholder="Choose one" required data-required="Choose your experience level" error={errors.classification}>
            <optgroup label="Years">{EXPERIENCE_YEARS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</optgroup>
            <optgroup label="Level">{SEEKER_LEVELS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</optgroup>
          </SelectField>
          {shown.isExternal ? (
            <Notice>This employer hears from us by email with the details above. They’ll ask for a résumé if they need one.</Notice>
          ) : (
            <div>
              <h3 className="mb-1.5 text-sm font-medium text-ink">Résumé</h3>
              <ResumeField userId={user.id} url={profile.resume_url} onUploaded={(resume_url) => setProfile({ ...profile, resume_url })} />
            </div>
          )}
          {failure && <Notice tone="stop" role="alert">{failure}</Notice>}
        </form>
      )}
    </Sheet>
  )
}

/** Suggests a name from what is being searched, so most people can accept it as is. */
function suggestName({ q, industries, regions }: Filters) {
  const industry = industries.length === 1 ? INDUSTRIES.find(({ value }) => value === industries[0])?.short : ''
  const subject = q.trim() || industry
  const region = regions.length === 1 ? regions[0] : null
  if (!subject && !region) return ''
  const place = !region ? '' : region === 'nationwide' ? ' nationwide' : region === 'international' ? ' abroad'
    : region === 'canada' || region === 'mexico' ? ` in ${regionShort(region)}` : ` in the ${regionShort(region)}`
  const text = `${subject || 'New'} jobs${place}`
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function AlertSheet({ open, onClose, userId, filters, alert, onSaved }: {
  open: boolean
  onClose: () => void
  userId: string
  filters?: Filters
  /** Edits this alert instead of creating one. */
  alert?: JobAlert | null
  onSaved?: (alert: JobAlert) => void
}) {
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')
  const [name, setName] = useState('')
  const [named, setNamed] = useState(false)
  const { errors, setErrors, validate, onInput } = useValidation()
  const level = filters?.experience.length === 1 ? toLevel(filters.experience[0]) : ''

  useEffect(() => {
    if (!open) return
    setFailure('')
    setErrors({})
    setName(alert?.name ?? (filters ? suggestName(filters) : ''))
    setNamed(!!alert)
  }, [open])

  // Names itself after what it watches for, until someone types a name of their own.
  function follow(event: FormEvent<HTMLFormElement>) {
    onInput(event)
    if (named || (event.target as HTMLInputElement).name === 'name') return
    const values = new FormData(event.currentTarget)
    const industry = toIndustryId(String(values.get('industry')))
    const region = toRegionId(String(values.get('region')))
    setName(suggestName({ ...noFilters, q: String(values.get('keywords') ?? ''), industries: industry ? [industry] : [], regions: region ? [region] : [] }))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !validate(event.currentTarget)) return
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setSaving(true)
    setFailure('')
    try {
      const { jobAlert } = await request<{ jobAlert: JobAlert }>('/api/job-alerts', {
        method: alert ? 'PUT' : 'POST',
        body: { ...values, userId, ...(alert && { alertId: alert.id }) },
      })
      onSaved?.(jobAlert)
      onClose()
      toast(alert ? 'Alert updated' : 'Alert created', alert ? {} : { detail: 'We’ll email you when new jobs match.' })
    } catch (error) {
      setFailure(errorText(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      busy={saving}
      title={alert ? 'Edit alert' : 'Email me new jobs'}
      description={alert ? undefined : 'Tell us what to watch for. You can pause or change this any time.'}
      footer={<Button type="submit" form="alert-form" variant="accent" loading={saving} className="w-full">{alert ? 'Save changes' : 'Create alert'}</Button>}
    >
      <form id="alert-form" key={String(alert?.id ?? 'new')} noValidate onSubmit={submit} onInput={follow} className="space-y-5">
        <TextField label="Keywords" name="keywords" optional defaultValue={alert?.keywords ?? filters?.q ?? ''} placeholder="welder, relay, outage" />
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField label="Region" name="region" defaultValue={alert?.region ?? (filters?.regions.length === 1 ? filters.regions[0] : '')} placeholder="Anywhere" options={REGIONS} />
          <SelectField label="Industry" name="industry" defaultValue={alert?.industry ?? (filters?.industries.length === 1 ? filters.industries[0] : '')} placeholder="Any industry" options={INDUSTRIES} />
          <SelectField label="Experience" name="classification" defaultValue={alert?.classification ?? level} placeholder="Any level" options={EXPERIENCE_LEVELS} />
          <SelectField label="How often" name="frequency" defaultValue={alert?.frequency ?? 'daily'} options={ALERT_FREQUENCIES} />
        </div>
        <TextField label="Name this alert" name="name" value={name} onChange={(event) => { setName(event.target.value); setNamed(!!event.target.value) }} placeholder="Nuclear jobs in the Southeast" required data-required="Give the alert a name so you can find it later" error={errors.name} />
        {failure && <Notice tone="stop" role="alert">{failure}</Notice>}
      </form>
    </Sheet>
  )
}

export type SignInReason = 'apply' | 'save' | 'alerts'

const reasons: Record<SignInReason, { title: string; body: string }> = {
  apply: { title: 'Sign in to apply', body: 'You’ll come straight back to this job with the application open.' },
  save: { title: 'Sign in to save jobs', body: 'Keep a shortlist on your dashboard and come back to it from any device.' },
  alerts: { title: 'Sign in to get job alerts', body: 'We’ll email you when jobs like these are posted.' },
}

export function SignInPrompt({ reason, returnTo, onClose }: { reason: SignInReason | null; returnTo: string; onClose: () => void }) {
  const [shown, setShown] = useState<SignInReason>('apply')
  useEffect(() => { if (reason) setShown(reason) }, [reason])
  const query = `returnTo=${encodeURIComponent(returnTo)}`
  return (
    <Dialog open={!!reason} onClose={onClose} title={reasons[shown].title} size="sm">
      <p className="leading-relaxed">{reasons[shown].body}</p>
      <div className="mt-5 grid gap-2">
        <ButtonLink href={`/auth/signup?type=job_seeker&${query}`}>Create an account</ButtonLink>
        <ButtonLink href={`/auth/login?${query}`} variant="outline">Log in</ButtonLink>
      </div>
    </Dialog>
  )
}
