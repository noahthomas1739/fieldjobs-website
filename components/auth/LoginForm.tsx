'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { Button, textLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Notice } from '@/components/ui/Display'
import { PasswordField, TextField } from '@/components/ui/Field'
import { useValidation } from '@/components/ui/useValidation'
import { useAuth } from '@/hooks/useAuth'
import { accountTypeOf } from '@/lib/account'
import { accountDestination, sanitizeReturnTo, whatHappensNext, withReturnTo } from '@/lib/return-to'
import { completeSignupProfile } from '@/lib/signup-profile'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import { AuthHeader, AuthShell, Or } from './AuthShell'
import { carriedEmail, carryEmail } from './email'
import { Providers } from './Providers'
import { sendConfirmation } from './sendConfirmation'

const problems: Record<string, string> = {
  invalid_credentials: 'That email and password don’t match. If you signed up with Google or LinkedIn, use that button instead.',
  over_request_rate_limit: 'That’s a lot of tries. Wait a minute, then try again.',
  user_banned: 'This account has been suspended. Contact us if you think that’s a mistake.',
}

export function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const { user, loading } = useAuth()
  const returnTo = sanitizeReturnTo(params.get('returnTo') ?? params.get('redirect'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState('')
  /** The address that still has to be confirmed, and where its new link is up to. */
  const [unconfirmed, setUnconfirmed] = useState<{ email: string; state: 'waiting' | 'sending' | 'sent' } | null>(null)
  const { errors, validate, onInput } = useValidation()

  useEffect(() => setEmail((typed) => typed || carriedEmail()), [])

  // Someone who is already signed in has no use for this page.
  useEffect(() => {
    if (!loading && user && !pending) router.replace(accountDestination(accountTypeOf(user), returnTo))
  }, [loading, user, pending, returnTo, router])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || !validate(event.currentTarget)) return
    setPending(true)
    setFailure('')
    setUnconfirmed(null)
    carryEmail(email)
    try {
      const supabase = createSupabaseBrowserClient()
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) {
        if (error.code === 'email_not_confirmed') setUnconfirmed({ email: email.trim(), state: 'waiting' })
        else setFailure(problems[error.code ?? ''] ?? 'We couldn’t log you in. Try again in a moment.')
        setPending(false)
        return
      }
      await completeSignupProfile(supabase, data.user)
      router.push(accountDestination(accountTypeOf(data.user), returnTo))
    } catch {
      setFailure('We couldn’t log you in. Check your connection and try again.')
      setPending(false)
    }
  }

  async function resend(address: string) {
    setUnconfirmed({ email: address, state: 'sending' })
    const problem = await sendConfirmation(address, returnTo)
    setUnconfirmed({ email: address, state: problem ? 'waiting' : 'sent' })
    if (problem) setFailure(problem)
  }

  return (
    <AuthShell aside={<p className="type-display text-[clamp(2.75rem,4.6vw,4.25rem)] text-white">Back to work.</p>}>
      <AuthHeader title="Log in">{whatHappensNext(returnTo)}</AuthHeader>
      {params.get('status') === 'password-updated' && !failure && <Notice tone="go" role="status" className="mb-5">Your password is changed. Log in with the new one.</Notice>}
      {failure && <Notice tone="stop" role="alert" className="mb-5 animate-rise">{failure}</Notice>}
      {unconfirmed && (
        <Notice tone={unconfirmed.state === 'sent' ? 'go' : 'accent'} role="alert" className="mb-5 animate-rise">
          {unconfirmed.state === 'sent' ? <>We sent a new link to <strong className="font-semibold">{unconfirmed.email}</strong>. Open it on this device to finish signing up.</> : (
            <>
              <p>You still need to confirm <strong className="font-semibold">{unconfirmed.email}</strong>. Open the link we emailed you, or get a new one.</p>
              <Button size="sm" variant="outline" loading={unconfirmed.state === 'sending'} onClick={() => void resend(unconfirmed.email)} className="mt-2.5">Send a new link</Button>
            </>
          )}
        </Notice>
      )}

      <Providers returnTo={returnTo} disabled={pending} onFailure={setFailure} />
      <Or>or use your email</Or>

      <form noValidate onSubmit={submit} onInput={onInput} className="space-y-4">
        <TextField label="Email" type="email" name="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required data-required="Enter your email" error={errors.email} />
        <PasswordField label="Password" name="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required data-required="Enter your password" error={errors.password} />
        <Button type="submit" variant="accent" loading={pending} className="mt-2 min-h-12 w-full">Log in</Button>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 text-[0.9375rem]">
        <Link href={withReturnTo('/auth/forgot-password', returnTo)} onClick={() => carryEmail(email)} className={cn(textLink, 'inline-flex min-h-11 items-center')}>Forgot your password?</Link>
        <p className="text-mute">New here? <Link href={withReturnTo('/auth/signup', returnTo)} onClick={() => carryEmail(email)} className={cn(textLink, 'inline-flex min-h-11 items-center')}>Create an account</Link></p>
      </div>
    </AuthShell>
  )
}
