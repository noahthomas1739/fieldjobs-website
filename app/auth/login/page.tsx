'use client'

import { Suspense, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import { completeSignupProfile } from '@/lib/signup-profile'
import { accountDestination, sanitizeReturnTo, withReturnTo } from '../return-to'
import { AuthPanel, OAuthButtons, PasswordInput, authError, authInput, authLink, authPrimary, oauthOptions, type OAuthProvider } from '../auth-ui'

function LoginContent() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState<'email' | OAuthProvider | null>(null)
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createSupabaseBrowserClient()
  const returnTo = sanitizeReturnTo(searchParams.get('returnTo') ?? searchParams.get('redirect'))

  async function handleEmailLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPending('email')

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) {
        setError(error.message)
      } else if (data.user) {
        await completeSignupProfile(supabase, data.user)
        const accountType = data.user.user_metadata?.account_type
        router.push(accountDestination(accountType, returnTo))
      }
    } catch {
      setError('We couldn’t sign you in. Please try again.')
    } finally {
      setPending(null)
    }
  }

  async function handleOAuthLogin(provider: OAuthProvider) {
    setError('')
    setPending(provider)

    try {
      localStorage.removeItem('signup_account_type')
      if (returnTo) {
        localStorage.setItem('signup_return_to', returnTo)
      } else {
        localStorage.removeItem('signup_return_to')
      }
    } catch {
      // Continue provider sign-in even when continuation storage is unavailable.
    }

    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider, options: oauthOptions[provider] })
      if (error) throw error
    } catch {
      setError(`We couldn’t open ${provider === 'google' ? 'Google' : 'LinkedIn'} sign-in. Try again or sign in with email.`)
      setPending(null)
    }
  }

  return (
    <AuthPanel title="Sign in to FieldJobs">
      {searchParams.get('status') === 'password-updated' && (
        <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Password updated. Sign in with your new password.
        </p>
      )}

      {error && <p role="alert" className={`mb-4 ${authError}`}>{error}</p>}

      <form onSubmit={handleEmailLogin} className="space-y-4">
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium text-ink">Email address</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            className={authInput}
          />
        </div>
        <PasswordInput
          id="password"
          name="password"
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        <Link href={withReturnTo('/auth/forgot-password', returnTo)} className={`${authLink} inline-flex min-h-11 items-center text-sm`}>
          Forgot your password?
        </Link>
        <button type="submit" disabled={pending !== null} className={`${authPrimary} w-full`}>
          {pending === 'email' ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        Or sign in with
      </div>
      <OAuthButtons disabled={pending !== null} pending={pending === 'email' ? null : pending} onSelect={handleOAuthLogin} />

      <p className="mt-4 text-center text-sm text-body">
        New to FieldJobs?{' '}
        <Link href={withReturnTo('/auth/signup', returnTo)} className={`${authLink} inline-flex min-h-11 items-center font-medium`}>Create an account</Link>
      </p>
    </AuthPanel>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthPanel title="Sign in to FieldJobs"><p role="status">Loading sign-in…</p></AuthPanel>}>
      <LoginContent />
    </Suspense>
  )
}
