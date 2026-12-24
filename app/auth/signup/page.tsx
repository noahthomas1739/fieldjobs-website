import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthWaiting } from '@/components/auth/AuthShell'
import { SignupForm } from '@/components/auth/SignupForm'

export const metadata: Metadata = {
  title: 'Create an account',
  description: 'Create a free FieldJobs account as a job seeker or employer.',
  alternates: { canonical: '/auth/signup' },
  robots: { index: false, follow: false },
}

export default function SignupPage() {
  return <Suspense fallback={<AuthWaiting>Getting things ready</AuthWaiting>}><SignupForm /></Suspense>
}
