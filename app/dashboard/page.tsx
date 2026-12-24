import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DashboardSkeleton } from '@/components/dashboard/Shell'
import { SeekerDashboard } from '@/components/seeker/SeekerDashboard'

export const metadata: Metadata = { title: 'Your dashboard', robots: { index: false } }

export default function DashboardPage() {
  return <Suspense fallback={<DashboardSkeleton />}><SeekerDashboard /></Suspense>
}
