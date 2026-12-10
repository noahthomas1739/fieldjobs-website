'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { AuthPanel, authError, authInput, authLink, authPrimary, authSecondary } from '../auth-ui'

import { sanitizeReturnTo, withReturnTo } from '../return-to'

function ForgotPasswordContent() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sentEmail, setSentEmail] = useState('')
  const [error, setError] = useState('')
  const supabase = createClientComponentClient()
  const returnTo = sanitizeReturnTo(useSearchParams().get('returnTo'))

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')

    const address = email.trim()
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(address, {
        redirectTo: new URL(withReturnTo('/auth/reset-password', returnTo), window.location.origin).href,
      })
      if (error) throw error
      setSentEmail(address)
    } catch {
      setError('We couldn’t send a reset link. Check your connection and try again in a moment.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthPanel
      title={sentEmail ? 'Check your email' : 'Reset your password'}
      description={sentEmail ? undefined : 'Enter your email address to get a password reset link.'}
    >
      {sentEmail ? (
        <div className="space-y-3">
          <p role="status" className="wrap-break-word">
            If an account exists for <strong>{sentEmail}</strong>, you’ll receive a password reset link. Check your spam folder if it doesn’t arrive.
          </p>
          <button type="button" onClick={() => setSentEmail('')} className={`${authSecondary} w-full`}>
            Use a different address
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p role="alert" className={authError}>{error}</p>}
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium text-ink">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={authInput}
            />
          </div>
          <button type="submit" disabled={loading} className={`${authPrimary} w-full`}>
            {loading ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}

      <div className="mt-4 flex flex-wrap justify-center gap-x-5 text-sm">
        <Link href={withReturnTo('/auth/login', returnTo)} className={`${authLink} inline-flex min-h-11 items-center`}>Back to sign in</Link>
        <Link href="/contact" className={`${authLink} inline-flex min-h-11 items-center`}>Contact support</Link>
      </div>
    </AuthPanel>
  )
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<AuthPanel title="Reset your password"><p role="status">Loading password reset…</p></AuthPanel>}>
      <ForgotPasswordContent />
    </Suspense>
  )
}
