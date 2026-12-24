'use client'

import { isAuthPKCECodeVerifierMissingError, type EmailOtpType } from '@supabase/supabase-js'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ButtonLink } from '@/components/ui/Button'
import { accountDestination, sanitizeReturnTo, withReturnTo } from '@/lib/return-to'
import { completeSignupProfile } from '@/lib/signup-profile'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import { AuthHeader, AuthShell, AuthWaiting } from './AuthShell'

const emailTypes: EmailOtpType[] = ['signup', 'invite', 'magiclink', 'email_change', 'email']

class LinkProblem extends Error {
  constructor(readonly title: string, message: string) { super(message) }
}
const expired = () => new LinkProblem('This link doesn’t work anymore', 'It may have expired, or been used already. Log in, and if you still need to confirm your email we’ll send you a new link.')

/** Picks up what was noted before leaving for Google or LinkedIn. */
function readNotes() {
  try {
    const accountType = localStorage.getItem('signup_account_type')
    const returnTo = sanitizeReturnTo(localStorage.getItem('signup_return_to'))
    localStorage.removeItem('signup_account_type')
    localStorage.removeItem('signup_return_to')
    return { accountType: accountType === 'employer' || accountType === 'job_seeker' ? accountType : null, returnTo }
  } catch {
    return { accountType: null, returnTo: null }
  }
}

/** Signs someone in from an email link or another service, and resolves to where they should go next. */
async function finish(params: URLSearchParams) {
  const supabase = createSupabaseBrowserClient()
  const notes = readNotes()
  const returnTo = sanitizeReturnTo(params.get('returnTo')) ?? notes.returnTo

  if (params.has('error')) {
    if (params.get('error_code') === 'otp_expired') throw expired()
    throw new LinkProblem('You’re not logged in yet', 'Logging in was canceled or didn’t finish. You can try again.')
  }

  const token = params.get('token_hash')
  const type = params.get('type') as EmailOtpType | null
  if (token && type === 'recovery') return withReturnTo(`/auth/reset-password?${new URLSearchParams({ token, type })}`, returnTo)

  let user
  if (token && type && emailTypes.includes(type)) {
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: token, type })
    if (error || !data.user) throw expired()
    user = data.user
  } else {
    // The browser client trades a code in the address for a session by itself, so look for that first.
    user = (await supabase.auth.getSession()).data.session?.user
    const code = params.get('code')
    if (!user && code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code)
      // A link opened on another device has done its job, but only the first device can use it to log in.
      if (isAuthPKCECodeVerifierMissingError(error)) throw new LinkProblem('Your email is confirmed', 'Log in to finish setting up your account.')
      if (error) throw expired()
      user = data.user
    }
    if (!user) throw expired()
  }

  if (!user.user_metadata.account_type && notes.accountType) {
    const { data } = await supabase.auth.updateUser({ data: { account_type: notes.accountType } })
    user = data.user ?? user
  }
  if (user.user_metadata.account_type) await completeSignupProfile(supabase, user)
  return accountDestination(user.user_metadata.account_type, returnTo)
}

export function AuthCallback() {
  const router = useRouter()
  const params = useSearchParams()
  const query = params.toString()
  // Links work once, so a second render must share the first one's answer.
  const attempt = useRef<{ query: string; result: Promise<string> } | null>(null)
  const [problem, setProblem] = useState<LinkProblem | null>(null)

  useEffect(() => {
    if (attempt.current?.query !== query) attempt.current = { query, result: finish(new URLSearchParams(query)) }
    let active = true
    attempt.current.result.then(
      (destination) => { if (active) router.replace(destination) },
      (error: unknown) => { if (active) setProblem(error instanceof LinkProblem ? error : new LinkProblem('We couldn’t log you in', 'Check your connection, then try again.')) },
    )
    return () => { active = false }
  }, [query, router])

  if (!problem) return <AuthWaiting>Logging you in</AuthWaiting>
  return (
    <AuthShell>
      <div role="alert" className="animate-rise">
        <AuthHeader title={problem.title}>{problem.message}</AuthHeader>
        <ButtonLink href={withReturnTo('/auth/login', sanitizeReturnTo(params.get('returnTo')))} className="min-h-12 w-full">Log in</ButtonLink>
      </div>
    </AuthShell>
  )
}
