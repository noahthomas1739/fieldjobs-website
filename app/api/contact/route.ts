import { NextResponse } from 'next/server'
import { render } from '@react-email/render'
import { ContactMessageEmail } from '@/emails/ContactMessage'
import { sendEmail } from '@/lib/email'

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  if (body?.honeypot) {
    return NextResponse.json({ success: true, message: 'Message sent' })
  }

  const { name, email, subject, message } = body ?? {}
  if (![name, email, subject, message].every(value => typeof value === 'string' && value.trim())) {
    return NextResponse.json({ error: 'All fields are required' }, { status: 400 })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /[\r\n]/.test(subject)) {
    return NextResponse.json({ error: 'Invalid email or subject' }, { status: 400 })
  }

  const employerInquiry = subject === 'Job Posting Issue' || subject === 'Partnership Opportunity'
  const result = await sendEmail({
    to: employerInquiry ? 'Employers@field-jobs.co' : 'support@field-jobs.co',
    replyTo: email,
    subject: `Contact Form: ${subject}`,
    html: await render(ContactMessageEmail({ name, email, subject, message })),
  })

  if (!result.success) {
    return NextResponse.json({ error: 'Please try sending your message again.' }, { status: 502 })
  }
  return NextResponse.json({ success: true, message: 'Message sent successfully' })
}
