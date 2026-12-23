const { Resend } = require('resend')

// Keep supporting existing deployments with the original mixed-case key.
const apiKey = process.env.RESEND_API_KEY || process.env.Resend_API_KEY
const resend = apiKey ? new Resend(apiKey) : null

/**
 * @param {{
 *   to: string | string[],
 *   subject: string,
 *   html: string,
 *   from?: string,
 *   replyTo?: string | undefined
 * }} params
 */
async function sendEmail({
  to,
  subject,
  html,
  from = 'noreply@field-jobs.co',
  replyTo = undefined
}) {
  if (!resend) {
    return { success: false, error: 'Email delivery is not configured' }
  }
  try {
    const { data, error } = await resend.emails.send({ from, to, subject, html, replyTo })
    if (error) {
      console.error('Resend API error:', error.message)
      return { success: false, error: error.message }
    }
    return { success: true, id: data.id }
  } catch (error) {
    console.error('Email delivery failed:', error)
    return { success: false, error: 'Email delivery failed' }
  }
}

module.exports = { sendEmail }
