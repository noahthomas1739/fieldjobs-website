import type { Metadata } from 'next'
import { SectionHeader } from '@/components/dashboard/Shell'
import { Badge, Panel } from '@/components/ui/Display'

export const metadata: Metadata = {
  title: 'Environment check',
  robots: { index: false, follow: false },
}

const checks = [
  ['Supabase URL', 'NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL],
  ['Supabase public key', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY],
  ['Stripe publishable key', 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY],
]

export default function TestEnv() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-16 sm:px-6 lg:pt-10">
      <SectionHeader title="Environment check">Whether the public settings that sign-in and payments need are in place.</SectionHeader>
      <Panel as="div" className="mt-6">
        <dl className="divide-y divide-hair">
          {checks.map(([label, name, value]) => (
            <div key={name} className="flex items-center justify-between gap-4 px-5 py-3.5">
              <dt className="min-w-0 font-medium text-ink">{label}<code className="mt-0.5 block text-sm font-normal text-mute wrap-anywhere">{name}</code></dt>
              <dd><Badge tone={value ? 'go' : 'stop'} dot>{value ? 'Set' : 'Missing'}</Badge></dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  )
}
