import type { Metadata } from 'next'
import { LeadStats } from '@/components/admin/LeadStats'

export const metadata: Metadata = { title: 'Lead generation', robots: { index: false } }

export default function AdminLeadsPage() {
  return <LeadStats />
}
