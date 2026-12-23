'use client'

import { Building2, ChevronRight, HardHat } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Spinner } from '@/components/ui/Button'
import { Notice } from '@/components/ui/Display'
import { useAuth } from '@/hooks/useAuth'
import { accountTypeOf, type AccountType } from '@/lib/account'
import { ensureProfileRow } from '@/lib/profile'
import { accountDestination, sanitizeReturnTo, withReturnTo } from '@/lib/return-to'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import { AuthHeader, AuthShell, AuthWaiting } from './AuthShell'

const kinds: { value: AccountType; title: string; detail: string; Icon: typeof HardHat }[] = [
  { value: 'job_seeker', title: 'I’m looking for work', detail: 'Find field jobs, apply, and see where you stand.', Icon: HardHat },
  { value: 'employer', title: 'I’m hiring', detail: 'Post jobs, review applicants and search résumés.', Icon: Building2 },
]

/** Accounts made with Google or LinkedIn don't say which side of the site they're for. */
export function ChooseAccountType() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const params = useSearchParams()
  const returnTo = sanitizeReturnTo(params.get('returnTo'))
  const [choosing, setChoosing] = useState<AccountType | null>(null)
  const [failure, setFailure] = useState('')
  const current = accountTypeOf(user)

  useEffect(() => {
    if (loading || choosing) return
    if (!user) router.replace(withReturnTo('/auth/login', returnTo))
    else if (current) router.replace(accountDestination(current, returnTo))
  }, [loading, user, current, choosing, returnTo, router])

  async function choose(type: AccountType) {
    if (!user || choosing) return
    setChoosing(type)
    setFailure('')
    try {
      const supabase = createSupabaseBrowserClient()
      const { data, error } = await supabase.auth.updateUser({ data: { account_type: type } })
      if (error) throw error
      await ensureProfileRow(supabase, data.user ?? user, type)
      router.replace(accountDestination(type, returnTo))
    } catch {
      setFailure('We couldn’t save that. Check your connection and try again.')
      setChoosing(null)
    }
  }

  if (!user || (current && !choosing)) return <AuthWaiting>Getting your account ready</AuthWaiting>

  return (
    <AuthShell>
      <AuthHeader title="What brings you here?">This sets up your dashboard for <strong className="font-semibold text-ink">{user.email}</strong>.</AuthHeader>
      {failure && <Notice tone="stop" role="alert" className="mb-5 animate-rise">{failure}</Notice>}
      <div className="grid gap-3">
        {kinds.map(({ value, title, detail, Icon }) => (
          <button key={value} type="button" disabled={!!choosing} aria-busy={choosing === value || undefined} onClick={() => void choose(value)} className="group flex items-center gap-4 rounded-xl border border-control bg-white p-4 text-left transition-[border-color,background-color,opacity] duration-150 hover:border-brand-600 hover:bg-brand-50/50 disabled:cursor-progress disabled:not-aria-busy:opacity-50">
            <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700"><Icon size={24} /></span>
            <span className="min-w-0 flex-1">
              <span className="type-heading block text-lg">{title}</span>
              <span className="mt-0.5 block text-[0.9375rem] leading-snug text-mute">{detail}</span>
            </span>
            {choosing === value ? <Spinner className="size-5 text-brand-600" /> : <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-control transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-brand-700" />}
          </button>
        ))}
      </div>
    </AuthShell>
  )
}
