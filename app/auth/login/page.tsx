import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthWaiting } from '@/components/auth/AuthShell'
import { LoginForm } from '@/components/auth/LoginForm'

export const metadata: Metadata = {
  title: 'Log in',
  description: 'Log in to FieldJobs to apply for field jobs, or to manage your posts and applicants.',
  alternates: { canonical: '/auth/login' },
  robots: { index: false, follow: false },
}

export default function LoginPage() {
  return <Suspense fallback={<AuthWaiting>Getting things ready</AuthWaiting>}><LoginForm /></Suspense>
}
