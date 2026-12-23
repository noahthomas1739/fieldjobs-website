'use client'

import { useEffect, useRef, useState } from 'react'
import { AuthHeader, AuthShell } from '@/components/auth/AuthShell'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Notice } from '@/components/ui/Display'
import { errorText, request } from '@/lib/http'
import { toIndustryId } from '@/lib/options'
import { alertFacts, howOften, type JobAlert } from '@/lib/seeker'

type Outcome = 'off' | 'all-off' | 'on'

/** Behind the link in every job alert. Nothing changes until someone presses a button, because mail filters open links too. */
export function Unsubscribe({ token, alert, others }: {
  token: string
  alert: JobAlert
  /** How many more alerts this person has on. */
  others: number
}) {
  const [step, setStep] = useState<'ask' | Outcome>(alert.active === false ? 'off' : 'ask')
  const [busy, setBusy] = useState<Outcome | null>(null)
  const [failure, setFailure] = useState('')
  const answered = useRef(false)

  useEffect(() => { if (answered.current) document.getElementById('auth-title')?.focus() }, [step])

  async function turn(next: Outcome) {
    if (busy) return
    setBusy(next)
    setFailure('')
    try {
      await request(`/api/job-alerts/unsubscribe?${new URLSearchParams({ token, do: next })}`, { method: 'POST' })
      answered.current = true
      setStep(next)
    } catch (error) {
      setFailure(errorText(error))
    } finally {
      setBusy(null)
    }
  }

  const seeAlerts = <ButtonLink href="/dashboard?tab=alerts" variant="outline" className="min-h-12">{step === 'ask' ? 'Change it instead' : 'See your alerts'}</ButtonLink>
  const problem = failure && <Notice tone="stop" role="alert" className="animate-rise">{failure}</Notice>
  return (
    <AuthShell industry={toIndustryId(alert.industry)}>
      <div key={step} className="animate-rise">
        {step === 'ask' && (
          <>
            <AuthHeader title="Unsubscribe from this alert?" />
            <div className="mb-5 rounded-xl border border-line bg-paper px-5 py-4 text-[0.9375rem] text-mute wrap-anywhere">
              <h2 className="type-heading text-[1.0625rem]">{alert.name}</h2>
              <p className="type-label mt-1">{alertFacts(alert)}</p>
              <p className="mt-1">{howOften(alert)}</p>
            </div>
            <div className="grid gap-2.5">
              {problem}
              <Button variant="accent" loading={busy === 'off'} onClick={() => void turn('off')} className="min-h-12">Unsubscribe</Button>
              {seeAlerts}
            </div>
          </>
        )}
        {step === 'off' && (
          <>
            <AuthHeader title="You’re unsubscribed">“{alert.name}” won’t email you again.</AuthHeader>
            <div className="grid gap-2.5">
              {problem}
              {others > 0 && <Button variant="outline" loading={busy === 'all-off'} onClick={() => void turn('all-off')} className="min-h-12">{others === 1 ? 'Turn off your other alert too' : `Turn off your ${others} other alerts too`}</Button>}
              <Button variant={others ? 'quiet' : 'outline'} loading={busy === 'on'} onClick={() => void turn('on')} className="min-h-12">Turn it back on</Button>
            </div>
          </>
        )}
        {step === 'all-off' && (
          <>
            <AuthHeader title="All your alerts are off">We won’t email you about new jobs. You’ll still hear from us about jobs you apply to.</AuthHeader>
            <div className="grid">{seeAlerts}</div>
          </>
        )}
        {step === 'on' && (
          <>
            <AuthHeader title="It’s back on">“{alert.name}” will email you when something new fits.</AuthHeader>
            <div className="grid">{seeAlerts}</div>
          </>
        )}
      </div>
    </AuthShell>
  )
}
