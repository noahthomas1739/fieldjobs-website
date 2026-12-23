import { alertFromToken } from '@/lib/secrets'
import { createSupabaseAdminClient } from '@/lib/supabase-server'

/** Some mail apps open this address instead of posting to it, so it leads to the page. */
export function GET(request) {
  const { search } = new URL(request.url)
  return Response.redirect(new URL(`/unsubscribe${search}`, request.url), 303)
}

/**
 * Turns an alert off. A mail app posts here when someone uses its own Unsubscribe
 * button, and so does the page behind the link in each email. The page can also
 * turn the alert back on, or turn off every alert that person has.
 */
export async function POST(request) {
  const { searchParams } = new URL(request.url)
  const id = alertFromToken(searchParams.get('token') ?? '')
  const wish = searchParams.get('do') ?? 'off'
  if (!id || !['off', 'on', 'all-off'].includes(wish)) return Response.json({ error: 'This link doesn’t work.' }, { status: 400 })

  const table = () => createSupabaseAdminClient().from('job_alerts')
  let change = table().update({ active: wish === 'on' })
  if (wish === 'all-off') {
    const { data: alert, error } = await table().select('user_id').eq('id', id).maybeSingle()
    if (error) return failed(error)
    if (!alert) return new Response()
    change = change.eq('user_id', alert.user_id)
  } else {
    change = change.eq('id', id)
  }
  const { error } = await change
  return error ? failed(error) : new Response()
}

function failed(error) {
  console.error('An alert could not be changed from its email:', error)
  return Response.json({ error: 'That didn’t go through' }, { status: 500 })
}
