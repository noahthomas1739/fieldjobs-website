'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { Building2, HardHat } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { ensureProfileRow } from '@/lib/profile'
import { AuthPanel, authError, authPrimary, authSecondary } from '../auth-ui'
import { accountDestination, sanitizeReturnTo, withReturnTo } from '../return-to'

const accountTypes = [
  {
    value: 'job_seeker',
    title: 'I’m looking for work',
    description: 'Find field jobs, save openings, and manage applications.',
    icon: HardHat,
  },
  {
    value: 'employer',
    title: 'I’m hiring',
    description: 'Post jobs, review applications, and find candidates.',
    icon: Building2,
  },
]

function AccountTypeContent() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'))
  const [updating, setUpdating] = useState<string | null>(null)
  const [error, setError] = useState('')
  const supabase = createClientComponentClient()
  const accountType = user?.user_metadata?.account_type

  useEffect(() => {
    if (accountType && !updating) router.replace(accountDestination(accountType, returnTo))
  }, [accountType, returnTo, router, updating])

  async function selectAccountType(accountType: string) {
    if (!user || updating) return
    setUpdating(accountType)
    setError('')

    try {
      const { data, error } = await supabase.auth.updateUser({ data: { account_type: accountType } })
      if (error) throw error
      await ensureProfileRow(supabase, data.user ?? user, accountType)
      router.replace(accountDestination(accountType, returnTo))
    } catch {
      setError('We couldn’t save your account type. Please try again.')
      setUpdating(null)
    }
  }

  if (loading || (accountType && !updating)) {
    return <AuthPanel title="Getting your account ready"><p role="status">One moment…</p></AuthPanel>
  }

  if (!user) {
    return (
      <AuthPanel title="Sign in to continue">
        <p className="mb-4">Sign in to choose how you’ll use FieldJobs.</p>
        <Link href={withReturnTo('/auth/login', returnTo)} className={`${authPrimary} w-full`}>Continue to sign in</Link>
      </AuthPanel>
    )
  }

  return (
    <AuthPanel title="Choose your account type">
      {error && <p role="alert" className={`mb-4 ${authError}`}>{error}</p>}
      <div className="grid gap-3">
        {accountTypes.map(({ value, title, description, icon: Icon }) => (
          <button
            key={value}
            type="button"
            onClick={() => selectAccountType(value)}
            disabled={updating !== null}
            className={`${authSecondary} w-full justify-start gap-3 px-4 py-4 text-left`}
          >
            <Icon aria-hidden="true" className="size-6 shrink-0 text-brand-700" />
            <span className="grid gap-1">
              <span>{updating === value ? 'Saving your selection…' : title}</span>
              <span className="text-sm font-normal text-body">{description}</span>
            </span>
          </button>
        ))}
      </div>
      {user.email && <p className="mt-4 text-center text-sm text-muted wrap-break-word">Signed in as {user.email}</p>}
    </AuthPanel>
  )
}

export default function AccountTypePage() {
  return (
    <Suspense fallback={<AuthPanel title="Getting your account ready"><p role="status">One moment…</p></AuthPanel>}>
      <AccountTypeContent />
    </Suspense>
  )
}
