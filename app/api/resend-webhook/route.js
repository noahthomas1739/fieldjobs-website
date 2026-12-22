import { NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase-server'

const { verifyResendSignature, webhookAction } = require('../../../lib/outreach-suppression')

async function suppressLead(supabase, email, patch) {
  const { data: leads, error } = await supabase
    .from('leads')
    .select('id, contact_email')
    .ilike('contact_email', email)

  if (error) throw new Error(error.message)
  const matches = (leads || []).filter(
    (lead) => String(lead.contact_email || '').trim().toLowerCase() === email
  )
  for (const lead of matches) {
    const { error: updateError } = await supabase.from('leads').update(patch).eq('id', lead.id)
    if (updateError) throw new Error(updateError.message)
  }
  return matches.length
}

export async function POST(request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET
  if (!secret) {
    return NextResponse.json({ error: 'Webhook secret is not configured' }, { status: 503 })
  }

  const payload = await request.text()
  const valid = verifyResendSignature(
    payload,
    {
      id: request.headers.get('svix-id'),
      timestamp: request.headers.get('svix-timestamp'),
      signature: request.headers.get('svix-signature'),
    },
    secret
  )
  if (!valid) return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })

  let event
  try {
    event = JSON.parse(payload)
  } catch {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })
  }

  const action = webhookAction(event)
  if (!action || action.emails.length === 0) {
    return NextResponse.json({ ok: true, ignored: true })
  }

  const patch =
    action.kind === 'reply'
      ? { replied: true }
      : action.kind === 'complaint'
        ? { unsubscribed: true, status: 'unsubscribed' }
        : { bounced: true, status: 'bounced' }

  try {
    const supabase = createSupabaseAdminClient()
    let updated = 0
    for (const email of action.emails) {
      updated += await suppressLead(supabase, email, patch)
      if (action.kind === 'bounce') {
        await supabase.from('email_log').update({ bounced: true }).ilike('recipient_email', email)
      }
    }
    return NextResponse.json({ ok: true, updated })
  } catch (error) {
    console.error('resend-webhook:', error.message)
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
