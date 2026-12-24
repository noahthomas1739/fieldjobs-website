'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { Button, textLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Notice } from '@/components/ui/Display'
import { TextField } from '@/components/ui/Field'
import { useValidation } from '@/components/ui/useValidation'
import { sanitizeReturnTo, withReturnTo } from '@/lib/return-to'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import { AuthHeader, AuthShell } from './AuthShell'
import { carriedEmail, carryEmail } from './email'
import { MailSent } from './MailSent'

export function ForgotPassword() {
  const returnTo = sanitizeReturnTo(useSearchParams().get('returnTo'))
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sentTo, setSentTo] = useState('')
  const [failure, setFailure] = useState('')
  const { errors, validate, onInput } = useValidation()

  useEffect(() => setEmail((typed) => typed || carriedEmail()), [])

  /** Resolves to a message if it couldn't be sent. */
  async function send(address: string) {
    try {
      const { error } = await createSupabaseBrowserClient().auth.resetPasswordForEmail(address, {
        redirectTo: new URL(withReturnTo('/auth/reset-password', returnTo), window.location.origin).href,
      })
      if (!error) return null
      return error.status === 429 ? 'We’ve just sent one. Give it a minute before asking for another.' : 'We couldn’t send the email. Try again in a moment.'
    } catch {
      return 'We couldn’t send the email. Check your connection and try again.'
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending || !validate(event.currentTarget)) return
    const address = email.trim()
    carryEmail(address)
    setSending(true)
    setFailure('')
    const problem = await send(address)
    setSending(false)
    if (problem) setFailure(problem)
    else setSentTo(address)
  }

  return (
    <AuthShell>
      {sentTo ? (
        <MailSent email={sentTo} onResend={() => send(sentTo)} onChange={() => setSentTo('')}>
          If <strong className="font-semibold text-ink">{sentTo}</strong> has an account, a link to choose a new password is on its way.
        </MailSent>
      ) : (
        <>
          <AuthHeader title="Reset your password">Enter the email you signed up with. We’ll send a link to choose a new password.</AuthHeader>
          {failure && <Notice tone="stop" role="alert" className="mb-5 animate-rise">{failure}</Notice>}
          <form noValidate onSubmit={submit} onInput={onInput} className="space-y-4">
            <TextField label="Email" type="email" name="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" autoCapitalize="none" spellCheck={false} required data-required="Enter your email" error={errors.email} />
            <Button type="submit" variant="accent" loading={sending} className="min-h-12 w-full">Email me a link</Button>
          </form>
        </>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 text-[0.9375rem]">
        <Link href={withReturnTo('/auth/login', returnTo)} className={cn(textLink, 'inline-flex min-h-11 items-center')}>Back to log in</Link>
        <Link href="/contact?about=account" className={cn(textLink, 'inline-flex min-h-11 items-center')}>Get help</Link>
      </div>
    </AuthShell>
  )
}
