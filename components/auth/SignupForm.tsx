'use client'

import { ArrowLeft, Check, ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button, ButtonLink, textLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Notice } from '@/components/ui/Display'
import { Checkbox, Choices, fullUrl, PasswordField, SelectField, TagsField, TextField, Toggles } from '@/components/ui/Field'
import { useValidation } from '@/components/ui/useValidation'
import { useAuth } from '@/hooks/useAuth'
import { accountTypeOf, type AccountType } from '@/lib/account'
import { experienceShort, INDUSTRIES, levelForYears, toIndustryId } from '@/lib/options'
import { FREE_POST_DAYS } from '@/lib/plans'
import { accountDestination, sanitizeReturnTo, setsUpAlert, whatHappensNext, withReturnTo } from '@/lib/return-to'
import { completeSignupProfile } from '@/lib/signup-profile'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import { closeLayer, writeUrl } from '@/lib/url'
import { AuthHeader, AuthShell, Or } from './AuthShell'
import { carriedEmail, carryEmail } from './email'
import { MailSent } from './MailSent'
import { Providers } from './Providers'
import { confirmationUrl, sendConfirmation } from './sendConfirmation'

const kinds: { value: AccountType; label: string; detail: string }[] = [
  { value: 'job_seeker', label: 'I’m looking for work', detail: 'Apply to field jobs and see where you stand.' },
  { value: 'employer', label: 'I’m hiring', detail: 'Post jobs and find people for your crew.' },
]

const reasons: Record<AccountType, { title: string; points: string[] }> = {
  job_seeker: {
    title: 'Set up once. Apply in a minute.',
    points: ['Your details and résumé go with every application.', 'Find out when an employer shortlists you.', 'Employers can find you, even when you’re not looking.'],
  },
  employer: {
    title: 'Your first post is free.',
    points: [`It stays up for ${FREE_POST_DAYS} days, with no credit card.`, 'See everyone who applies, with their phone and email.', 'Search résumés by trade, level and location.'],
  },
}

const TRAVEL = [{ value: 'yes', label: 'Anywhere' }, { value: 'limited', label: 'Under 25% of the time' }, { value: 'no', label: 'Close to home only' }]
const CLEARANCES = [{ value: 'confidential', label: 'Confidential' }, { value: 'secret', label: 'Secret' }, { value: 'top_secret', label: 'Top Secret' }, { value: 'ts_sci', label: 'TS/SCI' }]
const industries = INDUSTRIES.map(({ value, short }) => ({ value, label: short }))

const blank = {
  email: '', password: '', firstName: '', lastName: '', phone: '', location: '', trade: '', years: '', company: '', website: '',
  industries: [] as string[], travel: '', rate: '', available: '', clearance: '', linkedin: '', skills: [] as string[], alerts: true,
}
type Draft = typeof blank
type TextKey = Exclude<keyof Draft, 'industries' | 'skills' | 'alerts'>

/** What gets saved once they can sign in. Blank answers are left out. */
function answersFrom(type: AccountType, draft: Draft, returnTo: string | null) {
  const shared = { first_name: draft.firstName.trim(), last_name: draft.lastName.trim(), phone: draft.phone.trim(), industries: draft.industries }
  const answers = type === 'employer'
    ? { ...shared, company_name: draft.company.trim(), contact_name: `${draft.firstName} ${draft.lastName}`.trim(), website: fullUrl(draft.website) }
    : {
      ...shared, location: draft.location.trim(), specialization: draft.trade.trim(), classification: levelForYears(Number(draft.years)), years_experience: Number(draft.years),
      skills: draft.skills, willing_to_travel: draft.travel, desired_rate: draft.rate.trim(), availability_date: draft.available,
      has_security_clearance: !!draft.clearance, clearance_level: draft.clearance, linkedin_url: fullUrl(draft.linkedin), email_alerts: draft.alerts,
      trade_alert: draft.alerts && !setsUpAlert(returnTo),
    }
  return Object.fromEntries(Object.entries(answers).filter(([, value]) => value !== '' && !(Array.isArray(value) && !value.length)))
}

function Aside({ type }: { type: AccountType | '' }) {
  if (!type) return undefined
  const { title, points } = reasons[type]
  return (
    <div key={type} className="animate-rise">
      <p className="type-display text-[clamp(2.5rem,4vw,3.75rem)] text-white">{title}</p>
      <ul className="mt-6 grid gap-3 text-lg leading-snug text-slate-300">
        {points.map((point) => <li key={point} className="flex gap-3"><Check size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-300" />{point}</li>)}
      </ul>
    </div>
  )
}

export function SignupForm() {
  const router = useRouter()
  const params = useSearchParams()
  const { user, loading } = useAuth()
  // "Post a free job" links here before there is an employer to post it.
  const returnTo = params.get('redirect') === 'free_job' ? '/employer?action=post-free-job' : sanitizeReturnTo(params.get('returnTo') ?? params.get('redirect'))
  const asked = params.get('type')
  const [type, setType] = useState<AccountType | ''>(asked === 'employer' || asked === 'job_seeker' ? asked : '')
  const [draft, setDraft] = useState<Draft>(blank)
  const [latest, setLatest] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')
  const [taken, setTaken] = useState(false)
  const [sent, setSent] = useState(false)
  const { errors, setErrors, validate, onInput } = useValidation()

  const onDetails = params.get('step') === 'details' && !!type && !!draft.email && !!draft.password
  const lastStep = useRef(onDetails)

  const set = (changes: Partial<Draft>) => setDraft((current) => ({ ...current, ...changes }))
  const bind = (key: TextKey) => ({ name: key, value: draft[key], error: errors[key], onChange: (event: { target: { value: string } }) => set({ [key]: event.target.value }) })
  const pickIndustries = (next: string[]) => {
    setLatest(next.find((value) => !draft.industries.includes(value)) ?? next.at(-1) ?? null)
    set({ industries: next })
  }

  useEffect(() => setDraft((current) => (current.email ? current : { ...current, email: carriedEmail() })), [])

  useEffect(() => {
    if (lastStep.current === onDetails) return
    lastStep.current = onDetails
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.getElementById('auth-title')?.focus({ preventScroll: true })
  }, [onDetails])

  function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validate(event.currentTarget)) return
    setFailure('')
    carryEmail(draft.email)
    writeUrl((query) => query.set('step', 'details'), 'layer')
  }
  const back = () => closeLayer((query) => query.delete('step'))

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!type || saving || !validate(event.currentTarget)) return
    setSaving(true)
    setFailure('')
    setTaken(false)
    try {
      const supabase = createSupabaseBrowserClient()
      const { data, error } = await supabase.auth.signUp({
        email: draft.email.trim(),
        password: draft.password,
        options: {
          emailRedirectTo: confirmationUrl(returnTo),
          data: { account_type: type, first_name: draft.firstName.trim(), last_name: draft.lastName.trim(), signup_profile: answersFrom(type, draft, returnTo) },
        },
      })
      if (error) {
        setSaving(false)
        if (error.code === 'user_already_exists' || error.code === 'email_exists') return setTaken(true)
        // These two are about the first step, so take them back to it.
        const field = error.code === 'weak_password' ? 'password' : error.code === 'email_address_invalid' ? 'email' : null
        if (field) {
          setErrors({ [field]: field === 'password' ? 'That password is too easy to guess. Choose another one.' : 'We can’t send email to that address. Check it, or use another.' })
          return back()
        }
        return setFailure(error.status === 429 ? 'We can’t send another confirmation email just yet. Wait a minute, then try again.' : 'We couldn’t create your account. Try again in a moment.')
      }
      // Supabase doesn't say outright that an address is taken. It sends back an account with no way to sign in.
      if (!data.session && !data.user?.identities?.length) {
        setSaving(false)
        return setTaken(true)
      }
      if (data.session) {
        await completeSignupProfile(supabase, data.user)
        return router.push(accountDestination(type, returnTo))
      }
      setSaving(false)
      setSent(true)
    } catch {
      setSaving(false)
      setFailure('We couldn’t create your account. Check your connection and try again.')
    }
  }

  const shell = { aside: type && <Aside type={type} />, industry: toIndustryId(latest), lit: draft.industries }

  if (sent) {
    return (
      <AuthShell {...shell}>
        <MailSent email={draft.email.trim()} onResend={() => sendConfirmation(draft.email.trim(), returnTo)} onChange={() => { setSent(false); back() }}>
          We sent a link to <strong className="font-semibold text-ink">{draft.email.trim()}</strong>. Open it on this device to finish creating your account.
        </MailSent>
      </AuthShell>
    )
  }

  if (user && !loading && !saving) return <AuthShell {...shell}><AlreadyIn email={user.email ?? ''} current={accountTypeOf(user)} wanted={type} returnTo={returnTo} /></AuthShell>

  if (onDetails) {
    const seeker = type === 'job_seeker'
    return (
      <AuthShell {...shell}>
        <div className="animate-rise">
          <button type="button" onClick={back} className="group mb-3 -ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-[0.9375rem] font-medium text-mute transition-colors hover:text-ink"><ArrowLeft size={18} aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-x-0.5" />Back</button>
          <AuthHeader title={seeker ? 'About you' : 'About your company'}>{seeker ? 'This fills in your applications, and employers see your trade and level in résumé search.' : 'Your company name goes on your posts. The rest is so we can reach you.'}</AuthHeader>

          <form noValidate onSubmit={create} onInput={onInput} className="space-y-4">
            {!seeker && (
              <>
                <TextField label="Company" {...bind('company')} autoComplete="organization" required data-required="Enter your company’s name" />
                <TextField label="Website" optional {...bind('website')} autoComplete="url" inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="yourcompany.com" />
              </>
            )}
            <div className="grid grid-cols-2 gap-4">
              <TextField label="First name" {...bind('firstName')} autoComplete="given-name" required data-required="Enter your first name" />
              <TextField label="Last name" {...bind('lastName')} autoComplete="family-name" required data-required="Enter your last name" />
            </div>
            <div className={cn('grid gap-4', seeker && 'sm:grid-cols-2')}>
              <TextField label={seeker ? 'Phone' : 'Work phone'} type="tel" {...bind('phone')} autoComplete="tel" required data-required="Enter a phone number" />
              {seeker && <TextField label="Based in" {...bind('location')} autoComplete="address-level2" placeholder="Knoxville, TN" required data-required="Enter your city and state" />}
            </div>
            {seeker && (
              <div>
                <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-4">
                  <TextField label="Trade or specialty" {...bind('trade')} placeholder="Pipe welder" required data-required="Enter what you do" />
                  <TextField label="Years in it" {...bind('years')} onChange={(event) => set({ years: event.target.value.replace(/\D/g, '').slice(0, 2) })} inputMode="numeric" required data-required="Enter a number" />
                </div>
                <p aria-live="polite" className="mt-1.5 min-h-5 text-sm text-mute">{draft.years && <span className="inline-block animate-fade">Employers will see your level as <span className="font-medium text-ink">{experienceShort(levelForYears(Number(draft.years)))}</span>.</span>}</p>
              </div>
            )}
            <Toggles label={seeker ? 'Industries you work in' : 'Industries you hire for'} hint="Optional" options={industries} value={draft.industries} onChange={pickIndustries} />

            {seeker && (
              <details className="disclosure group rounded-lg border border-line">
                <summary className="flex min-h-12 list-none items-center gap-3 rounded-lg px-4 text-[0.9375rem] font-medium text-ink transition-colors hover:text-brand-800 [&::-webkit-details-marker]:hidden">
                  Travel, pay and clearance<span className="type-label ml-auto text-sm text-mute">Optional</span>
                  <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-mute transition-transform duration-300 ease-out group-open:rotate-180" />
                </summary>
                <div className="grid gap-4 px-4 pt-1 pb-4 sm:grid-cols-2">
                  <SelectField label="Willing to travel" {...bind('travel')} placeholder="Choose one" options={TRAVEL} />
                  <TextField label="Hourly pay you’d like" lead="$" {...bind('rate')} placeholder="45–55" />
                  <TextField label="Available from" type="date" {...bind('available')} />
                  <SelectField label="Security clearance" {...bind('clearance')} placeholder="None" options={CLEARANCES} />
                  <TextField label="LinkedIn" {...bind('linkedin')} inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="linkedin.com/in/you" className="sm:col-span-2" />
                  <TagsField label="Skills and certifications" value={draft.skills} onChange={(skills) => set({ skills })} placeholder="NRRPT, OSHA 30, 6G" hint="Press Enter after each one." className="sm:col-span-2" />
                </div>
              </details>
            )}

            <div className="border-t border-line pt-3">
              {seeker && !setsUpAlert(returnTo) && <Checkbox label="Email me new jobs in my trade, once a day at most" checked={draft.alerts} onChange={(event) => set({ alerts: event.target.checked })} />}
              <Checkbox
                name="terms"
                required
                data-required="Agree to the terms to create an account"
                aria-describedby={errors.terms ? 'terms-error' : undefined}
                label={<>I agree to the <Link href="/terms" target="_blank" className={textLink}>terms of service</Link> and <Link href="/privacy" target="_blank" className={textLink}>privacy policy</Link></>}
              />
              {errors.terms && <p id="terms-error" className="animate-rise text-sm text-stop-700">{errors.terms}</p>}
            </div>

            {taken && (
              <Notice tone="accent" role="alert" className="animate-rise">
                <p>There’s already an account for <strong className="font-semibold">{draft.email.trim()}</strong>.</p>
                <ButtonLink href={withReturnTo('/auth/login', returnTo)} size="sm" variant="outline" className="mt-2.5">Log in instead</ButtonLink>
              </Notice>
            )}
            {failure && <Notice tone="stop" role="alert" className="animate-rise">{failure}</Notice>}
            <Button type="submit" variant="accent" loading={saving} className="min-h-12 w-full">Create account</Button>
          </form>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell {...shell}>
      <AuthHeader title="Create an account">{whatHappensNext(returnTo)}</AuthHeader>
      <Choices label="What brings you here?" options={kinds} value={type} onChange={(value) => { if (value) setType(value) }} />

      <div inert={!type} className={cn('grid transition-[grid-template-rows,opacity] duration-500 ease-sheet', type ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] opacity-0')}>
        <div className="-m-1.5 min-h-0 overflow-hidden p-1.5">
          <div className="pt-5">
            {failure && <Notice tone="stop" role="alert" className="mb-4 animate-rise">{failure}</Notice>}
            <Providers accountType={type || null} returnTo={returnTo} onFailure={setFailure} />
            <p className="mt-2.5 text-sm leading-relaxed text-mute">Continuing with Google or LinkedIn means you agree to the <Link href="/terms" target="_blank" className={textLink}>terms</Link> and <Link href="/privacy" target="_blank" className={textLink}>privacy policy</Link>.</p>
            <Or>or use your email</Or>
            <form noValidate onSubmit={next} onInput={onInput} className="space-y-4">
              <TextField label="Email" type="email" {...bind('email')} autoComplete="email" autoCapitalize="none" spellCheck={false} required data-required="Enter your email" />
              <PasswordField label="Password" {...bind('password')} autoComplete="new-password" minLength={8} hint="At least 8 characters." required data-required="Choose a password" />
              <Button type="submit" className="min-h-12 w-full">Continue</Button>
            </form>
          </div>
        </div>
      </div>

      <p className="mt-4 text-[0.9375rem] text-mute">Already have an account? <Link href={withReturnTo('/auth/login', returnTo)} onClick={() => carryEmail(draft.email)} className={cn(textLink, 'inline-flex min-h-11 items-center')}>Log in</Link></p>
    </AuthShell>
  )
}

/** Someone signed in who opens this page either lost their way or wants a second account. */
function AlreadyIn({ email, current, wanted, returnTo }: { email: string; current: AccountType | null; wanted: AccountType | ''; returnTo: string | null }) {
  const [leaving, setLeaving] = useState(false)
  const another = !!wanted && !!current && wanted !== current

  async function leave() {
    setLeaving(true)
    await createSupabaseBrowserClient().auth.signOut().catch(() => {})
    setLeaving(false)
  }

  const stay = <ButtonLink href={accountDestination(current, another ? null : returnTo)} variant={another ? 'outline' : 'primary'} className="min-h-12">{current ? 'Go to your dashboard' : 'Finish setting up'}</ButtonLink>
  const go = <Button variant={another ? 'primary' : 'outline'} loading={leaving} onClick={() => void leave()} className="min-h-12">Log out and create another</Button>
  return (
    <div className="animate-rise">
      <AuthHeader title="You’re already logged in">
        This is <strong className="font-semibold text-ink">{email}</strong>{current && <>, {current === 'employer' ? 'an employer' : 'a job seeker'} account</>}. {another ? `${wanted === 'employer' ? 'Hiring' : 'Applying'} needs a separate account with a different email.` : 'To create another account, log out first.'}
      </AuthHeader>
      <div className="grid gap-2.5">{another ? <>{go}{stay}</> : <>{stay}{go}</>}</div>
    </div>
  )
}
