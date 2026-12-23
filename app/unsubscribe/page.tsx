import type { Metadata } from 'next'
import { AuthHeader, AuthShell } from '@/components/auth/AuthShell'
import { Unsubscribe } from '@/components/seeker/Unsubscribe'
import { ButtonLink } from '@/components/ui/Button'
import { alertFromToken } from '@/lib/secrets'
import { createSupabaseAdminClient } from '@/lib/supabase-server'

export const metadata: Metadata = { title: 'Unsubscribe', robots: { index: false } }

const NothingToStop = ({ title, children }: { title: string; children: string }) => (
  <AuthShell>
    <AuthHeader title={title}>{children}</AuthHeader>
    <div className="grid gap-2.5">
      <ButtonLink href="/dashboard?tab=alerts" className="min-h-12">See your alerts</ButtonLink>
      <ButtonLink href="/contact" variant="outline" className="min-h-12">Contact us</ButtonLink>
    </div>
  </AuthShell>
)

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const token = String((await searchParams).token ?? '')
  const id = alertFromToken(token)
  if (!id) return <NothingToStop title="This link doesn’t work">Part of it may be missing. Try it again from the email, or turn the alert off from your dashboard.</NothingToStop>

  const table = () => createSupabaseAdminClient().from('job_alerts')
  const { data: alert, error } = await table().select('*').eq('id', id).maybeSingle()
  if (error) throw error
  if (!alert) return <NothingToStop title="This alert is already gone">It was deleted, so it won’t email you again.</NothingToStop>

  const { count } = await table().select('id', { count: 'exact', head: true }).eq('user_id', alert.user_id).neq('id', id).not('active', 'is', false)
  const { name, keywords, region, industry, classification, frequency, active } = alert
  return <Unsubscribe token={token} alert={{ id, name, keywords, region, industry, classification, frequency, active }} others={count ?? 0} />
}
