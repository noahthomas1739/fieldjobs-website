import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthWaiting } from '@/components/auth/AuthShell'
import { ResetPassword } from '@/components/auth/ResetPassword'

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false } }

export default function ResetPasswordPage() {
  return <Suspense fallback={<AuthWaiting>Checking your link</AuthWaiting>}><ResetPassword /></Suspense>
}
