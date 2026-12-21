'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import type { EmailOtpType, User } from '@supabase/supabase-js'
import { useRouter, useSearchParams } from 'next/navigation'
import { completeSignupProfile } from '@/lib/signup-profile'
import { AuthPanel, authLink, authPrimary } from '../auth-ui'
import { accountDestination, sanitizeReturnTo, withReturnTo } from '../return-to'

const emailTypes: EmailOtpType[] = ['signup', 'invite', 'magiclink', 'email_change', 'email']
type AuthClient = ReturnType<typeof createSupabaseBrowserClient>

function readPendingSignup() {
  let accountType = null
  let returnTo = null
  try {
    accountType = localStorage.getItem('signup_account_type')
    returnTo = sanitizeReturnTo(localStorage.getItem('signup_return_to'))
    localStorage.removeItem('signup_account_type')
    localStorage.removeItem('signup_return_to')
  } catch {
    // Authentication still works when the browser blocks storage.
  }
  return { accountType: accountType === 'employer' || accountType === 'job_seeker' ? accountType : null, returnTo }
}

function prepareResumePrompt(user: User) {
  const provider = user.app_metadata.provider
  if (provider !== 'linkedin_oidc' && provider !== 'google') return

  const isLinkedIn = provider === 'linkedin_oidc'
  const profile = user.user_metadata
  const profileData = {
    firstName: profile.given_name || profile.first_name || profile.name?.split(' ')[0] || '',
    lastName: profile.family_name || profile.last_name || profile.name?.split(' ')[1] || '',
    email: user.email || '',
    profilePicture: profile.avatar_url || profile.picture || profile.profile_image_url || '',
    fullName: profile.name || profile.full_name || '',
    ...(isLinkedIn ? { linkedinUrl: profile.profile_url || profile.linkedin_url || '' } : {}),
  }

  try {
    localStorage.setItem('oauth_resume_prompt', 'true')
    localStorage.setItem('oauth_provider', isLinkedIn ? 'linkedin' : 'google')
    if (isLinkedIn) localStorage.setItem('linkedin_resume_prompt', 'true')
    localStorage.setItem(isLinkedIn ? 'linkedin_profile_data' : 'google_profile_data', JSON.stringify(profileData))
  } catch {
    // The resume prompt is an enhancement when browser storage is available.
  }
}

async function completeAuthentication(supabase: AuthClient, params: URLSearchParams) {
  const pending = readPendingSignup()
  const returnTo = sanitizeReturnTo(params.get('returnTo'))
  if (params.has('error')) throw new Error('Sign-in was interrupted. Try signing in again.')

  const tokenHash = params.get('token_hash')
  const type = params.get('type') as EmailOtpType | null

  if (tokenHash && type === 'recovery') {
    const reset = new URLSearchParams({ token: tokenHash, type })
    return withReturnTo(`/auth/reset-password?${reset}`, returnTo)
  }

  if (tokenHash && type && emailTypes.includes(type)) {
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    if (error || !data.user) {
      throw new Error('This confirmation link is invalid or has expired. Try signing in again.')
    }
    if (data.user.user_metadata.account_type) await completeSignupProfile(supabase, data.user)
    return accountDestination(data.user.user_metadata.account_type, returnTo)
  }

  const { data: sessionData } = await supabase.auth.getSession()
  let user = sessionData.session?.user
  const code = params.get('code')

  if (!user && code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (error || !data.user) throw new Error('This sign-in link is invalid or has expired. Try signing in again.')
    user = data.user
  }
  if (!user) throw new Error('This sign-in link is incomplete or has expired. Try signing in again.')

  if (!user.user_metadata.account_type && pending.accountType) {
    const { data, error } = await supabase.auth.updateUser({ data: { account_type: pending.accountType } })
    if (!error && data.user) {
      user = data.user
      if (pending.accountType === 'job_seeker') prepareResumePrompt(user)
    }
  }

  const accountType = user.user_metadata.account_type
  if (accountType) await completeSignupProfile(supabase, user)
  return accountDestination(accountType, returnTo || pending.returnTo)
}

function CallbackPending() {
  return (
    <AuthPanel title="Finishing sign-in">
      <p role="status">One moment while we check your sign-in link.</p>
      <Link href="/auth/login" className={`${authLink} mt-2 inline-flex min-h-11 items-center text-sm`}>Back to sign in</Link>
    </AuthPanel>
  )
}

function AuthCallbackContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const query = searchParams.toString()
  const supabase = createSupabaseBrowserClient()
  const request = useRef<{ query: string; result: Promise<string> } | null>(null)
  const [failure, setFailure] = useState<{ query: string; message: string } | null>(null)

  useEffect(() => {
    if (request.current?.query !== query) {
      request.current = {
        query,
        result: completeAuthentication(supabase, new URLSearchParams(query)),
      }
    }

    let active = true
    request.current.result.then(
      (destination) => { if (active) router.replace(destination) },
      (error: unknown) => {
        if (active) {
          setFailure({
            query,
            message: error instanceof Error ? error.message : 'We couldn’t finish signing you in. Please try again.',
          })
        }
      },
    )
    return () => { active = false }
  }, [query, router, supabase])

  if (!failure || failure.query !== query) return <CallbackPending />

  return (
    <AuthPanel title="Unable to sign in">
      <p role="alert" className="mb-4">{failure.message}</p>
      <Link
        href={withReturnTo('/auth/login', sanitizeReturnTo(searchParams.get('returnTo')))}
        className={`${authPrimary} w-full`}
      >
        Return to sign in
      </Link>
    </AuthPanel>
  )
}

export default function AuthCallback() {
  return (
    <Suspense fallback={<CallbackPending />}>
      <AuthCallbackContent />
    </Suspense>
  )
}
