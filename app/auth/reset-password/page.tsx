'use client'

import { Suspense, useState, type FormEvent } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AuthPanel, PasswordInput, authError, authLink, authPrimary } from '../auth-ui'
import { sanitizeReturnTo, withReturnTo } from '../return-to'

function ResetPasswordContent() {
  const searchParams = useSearchParams()
  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'))
  const token = searchParams.get('token')
  const type = searchParams.get('type')
  const code = searchParams.get('code')
  const hasRecoveryLink = !searchParams.has('error') && Boolean((token && type === 'recovery') || code)

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [updated, setUpdated] = useState(false)
  const [expired, setExpired] = useState(false)
  const [error, setError] = useState('')
  const [mismatch, setMismatch] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!hasRecoveryLink || expired || updated || loading) return

    if (password !== confirmPassword) {
      setMismatch(true)
      event.currentTarget.querySelector<HTMLInputElement>('#confirmPassword')?.focus()
      return
    }

    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, token, type, code }),
      })

      if (response.ok) {
        setUpdated(true)
      } else if (response.status === 401) {
        setExpired(true)
      } else {
        const data = await response.json()
        setError(data.error || 'We couldn’t update your password. Please try again.')
      }
    } catch {
      setError('We couldn’t update your password. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  if (updated) {
    return (
      <AuthPanel title="Password updated">
        <p role="status" className="mb-4">You can now sign in with your new password.</p>
        <Link href={withReturnTo('/auth/login?status=password-updated', returnTo)} className={`${authPrimary} w-full`}>Continue to sign in</Link>
      </AuthPanel>
    )
  }

  if (!hasRecoveryLink || expired) {
    return (
      <AuthPanel title="Request a new reset link">
        <p role={expired ? 'alert' : undefined} className="mb-4">
          This password reset link is missing, invalid, or has expired.
        </p>
        <Link href={withReturnTo('/auth/forgot-password', returnTo)} className={`${authPrimary} w-full`}>Get a new reset link</Link>
        <p className="mt-2 text-center">
          <Link href={withReturnTo('/auth/login', returnTo)} className={`${authLink} inline-flex min-h-11 items-center text-sm`}>Back to sign in</Link>
        </p>
      </AuthPanel>
    )
  }

  return (
    <AuthPanel title="Set a new password">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <p role="alert" className={authError}>{error}</p>}
        <PasswordInput
          id="password"
          name="password"
          label="New password"
          autoComplete="new-password"
          hint="Use at least 6 characters."
          minLength={6}
          required
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            setMismatch(false)
          }}
        />
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          label="Confirm new password"
          autoComplete="new-password"
          aria-invalid={mismatch || undefined}
          aria-describedby={mismatch ? 'password-mismatch' : undefined}
          required
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value)
            setMismatch(false)
          }}
        />
        {mismatch && <p id="password-mismatch" role="alert" className={authError}>The passwords don’t match.</p>}
        <button type="submit" disabled={loading} className={`${authPrimary} w-full`}>
          {loading ? 'Updating…' : 'Update password'}
        </button>
      </form>
      <p className="mt-2 text-center">
        <Link href={withReturnTo('/auth/login', returnTo)} className={`${authLink} inline-flex min-h-11 items-center text-sm`}>Back to sign in</Link>
      </p>
    </AuthPanel>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<AuthPanel title="Set a new password"><p role="status">Checking your reset link…</p></AuthPanel>}>
      <ResetPasswordContent />
    </Suspense>
  )
}
