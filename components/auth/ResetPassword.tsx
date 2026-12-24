'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Notice } from '@/components/ui/Display'
import { PasswordField } from '@/components/ui/Field'
import { useValidation } from '@/components/ui/useValidation'
import { errorText, request, RequestError } from '@/lib/http'
import { sanitizeReturnTo, withReturnTo } from '@/lib/return-to'
import { AuthHeader, AuthShell } from './AuthShell'

export function ResetPassword() {
  const router = useRouter()
  const params = useSearchParams()
  const returnTo = sanitizeReturnTo(params.get('returnTo'))
  const token = params.get('token')
  const type = params.get('type')
  const code = params.get('code')
  const usable = !params.has('error') && !!((token && type === 'recovery') || code)

  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [expired, setExpired] = useState(false)
  const [failure, setFailure] = useState('')
  const { errors, validate, onInput } = useValidation()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !validate(event.currentTarget)) return
    setSaving(true)
    setFailure('')
    try {
      await request('/api/auth/reset-password', { body: { password, token, type, code } })
      router.replace(withReturnTo('/auth/login?status=password-updated', returnTo))
    } catch (error) {
      if (error instanceof RequestError && error.status === 401) setExpired(true)
      else setFailure(errorText(error))
      setSaving(false)
    }
  }

  if (!usable || expired) {
    return (
      <AuthShell>
        <AuthHeader title="This link doesn’t work anymore">Links to reset a password expire, and each one works once. Get a new one and use it soon after it arrives.</AuthHeader>
        <div className="grid gap-2.5">
          <ButtonLink href={withReturnTo('/auth/forgot-password', returnTo)} className="min-h-12">Get a new link</ButtonLink>
          <ButtonLink href={withReturnTo('/auth/login', returnTo)} variant="outline" className="min-h-12">Back to log in</ButtonLink>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell>
      <AuthHeader title="Choose a new password">You’ll use it the next time you log in.</AuthHeader>
      {failure && <Notice tone="stop" role="alert" className="mb-5 animate-rise">{failure}</Notice>}
      <form noValidate onSubmit={submit} onInput={onInput} className="space-y-4">
        <PasswordField label="New password" name="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={8} hint="At least 8 characters." required data-required="Choose a password" error={errors.password} />
        <Button type="submit" variant="accent" loading={saving} className="min-h-12 w-full">Save new password</Button>
      </form>
    </AuthShell>
  )
}
