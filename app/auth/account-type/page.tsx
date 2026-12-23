import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthWaiting } from '@/components/auth/AuthShell'
import { ChooseAccountType } from '@/components/auth/AccountType'

export const metadata: Metadata = { title: 'What brings you here?', robots: { index: false } }

export default function AccountTypePage() {
  return <Suspense fallback={<AuthWaiting>Getting your account ready</AuthWaiting>}><ChooseAccountType /></Suspense>
}
