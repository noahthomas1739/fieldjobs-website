import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, email, subject, message, honeypot } = body

    // Basic bot protection - honeypot field
    if (honeypot) {
      console.log('🤖 Bot detected, ignoring submission')
      return NextResponse.json({ success: true, message: 'Message sent' })
    }

    // Validate required fields
    if (!name || !email || !subject || !message) {
      return NextResponse.json(
        { error: 'All fields are required' },
        { status: 400 }
      )
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: 'Invalid email format' },
        { status: 400 }
      )
    }

    // Determine recipient based on subject
    let recipientEmail = 'support@field-jobs.co' // Default
    if (subject === 'Job Posting Issue' || subject === 'Partnership Opportunity') {
      recipientEmail = 'Employers@field-jobs.co'
    }

    try {
      const isLocalDevelopment =
        process.env.NODE_ENV === 'development' && ['localhost', '127.0.0.1', '[::1]'].includes(request.nextUrl.hostname)
      const emailOrigin = process.env.NEXT_PUBLIC_BASE_URL || (isLocalDevelopment ? request.nextUrl.origin : 'https://field-jobs.co')
      const emailUrl = new URL('/api/send-contact-email', emailOrigin)
      const response = await fetch(emailUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          subject,
          message,
          recipientEmail
        })
      })

      const result = await response.json()
      
      if (response.ok && result.success) {
        return NextResponse.json({
          success: true,
          message: 'Message sent successfully',
        })
      }

      console.error('Contact email service rejected the message:', response.status, result.error)
    } catch (emailError) {
      console.error('Failed to reach the contact email service:', emailError)
    }

    return NextResponse.json(
      { error: 'Please try sending your message again.' },
      { status: 502 },
    )
  } catch (error) {
    console.error('Contact form error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
