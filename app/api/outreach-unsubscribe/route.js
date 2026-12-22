import { NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase-server'

const { leadIdFromToken } = require('../../../lib/outreach-suppression')

async function unsubscribe(token) {
  const leadId = leadIdFromToken(token)
  if (!leadId) return { ok: false, status: 400 }

  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('leads')
    .update({ unsubscribed: true, status: 'unsubscribed' })
    .eq('id', leadId)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('outreach-unsubscribe:', error.message)
    return { ok: false, status: 500 }
  }
  if (!data) return { ok: false, status: 404 }
  return { ok: true, status: 200 }
}

function page(title, body) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title></head>
<body style="margin:0;font-family:Arial,Helvetica,sans-serif;background:#f8fafc;color:#0f172a;">
  <main style="max-width:520px;margin:64px auto;padding:24px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;">
    <h1 style="font-size:22px;margin:0 0 12px;">${title}</h1>
    <p style="margin:0;line-height:1.5;color:#334155;">${body}</p>
  </main>
</body></html>`
}

export async function GET(request) {
  const token = new URL(request.url).searchParams.get('token')
  const result = await unsubscribe(token)
  if (!result.ok) {
    return new NextResponse(page('Unsubscribe link is not valid', 'This unsubscribe link could not be used. Reply to the email and ask to be removed.'), {
      status: result.status,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })
  }
  return new NextResponse(page('You are unsubscribed', 'FieldJobs will not send further outreach emails to this address.'), {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  })
}

export async function POST(request) {
  const url = new URL(request.url)
  let token = url.searchParams.get('token')
  if (!token) {
    const text = await request.text()
    const params = new URLSearchParams(text)
    token = params.get('token')
  }
  const result = await unsubscribe(token)
  return new NextResponse(result.ok ? 'Unsubscribed' : 'Invalid unsubscribe request', { status: result.status })
}
