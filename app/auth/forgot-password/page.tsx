import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthWaiting } from '@/components/auth/AuthShell'
import { ForgotPassword } from '@/components/auth/ForgotPassword'

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false } }

export default function ForgotPasswordPage() {
  return <Suspense fallback={<AuthWaiting>Getting things ready</AuthWaiting>}><ForgotPassword /></Suspense>
}
