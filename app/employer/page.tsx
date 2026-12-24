import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DashboardSkeleton } from '@/components/dashboard/Shell'
import { EmployerDashboard } from '@/components/employer/EmployerDashboard'

export const metadata: Metadata = { title: 'Employer dashboard', robots: { index: false } }

export default function EmployerPage() {
  return <Suspense fallback={<DashboardSkeleton />}><EmployerDashboard /></Suspense>
}
