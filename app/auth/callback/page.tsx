import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthWaiting } from '@/components/auth/AuthShell'
import { AuthCallback } from '@/components/auth/Callback'

export const metadata: Metadata = { title: 'Logging you in', robots: { index: false } }

export default function CallbackPage() {
  return <Suspense fallback={<AuthWaiting>Logging you in</AuthWaiting>}><AuthCallback /></Suspense>
}
