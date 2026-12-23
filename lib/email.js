const { Resend } = require('resend')

// Keep supporting existing deployments with the original mixed-case key.
const apiKey = process.env.RESEND_API_KEY || process.env.Resend_API_KEY
const resend = apiKey ? new Resend(apiKey) : null
const canSendEmail = !!resend

const FROM = 'FieldJobs <noreply@field-jobs.co>'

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
  from = FROM,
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

/** The most emails Resend takes in one request. */
const BATCH = 100
const WAITS = [500, 1500, 4000]
const pause = (time) => new Promise((resolve) => setTimeout(resolve, time))

// Trouble that passes: too many requests in one second, or a fault on their side or on the way there.
const PASSING = ['rate_limit_exceeded', 'application_error', 'concurrent_idempotent_requests']
const willPass = ({ name, statusCode }) => PASSING.includes(name) || statusCode >= 500

/**
 * Sends up to 100 emails in one request, and says how each went: "refused" means
 * Resend won't take that address, and "failed" that it's worth trying again later.
 *
 * Resend remembers `key` for a day, so sending the same batch again, after a
 * dropped connection or because a schedule ran twice, never emails anyone twice.
 *
 * @param {{ to: string, subject: string, html: string, from?: string, headers?: Record<string, string> }[]} emails
 * @param {string} key
 * @returns {Promise<('sent' | 'refused' | 'failed')[]>}
 */
async function sendBatch(emails, key) {
  if (!resend || !emails.length) return emails.map(() => 'failed')
  for (let attempt = 0; ; attempt += 1) {
    const { error } = await resend.batch.send(emails.map((email) => ({ from: FROM, ...email })), { idempotencyKey: key })
    if (!error) return emails.map(() => 'sent')
    if (willPass(error) && attempt < WAITS.length) {
      await pause(WAITS[attempt])
      continue
    }
    // One address it won't take turns the whole batch away. Halving finds it, and the rest still go.
    const refused = [400, 422].includes(error.statusCode)
    if (refused && emails.length > 1) {
      const middle = Math.ceil(emails.length / 2)
      return [...await sendBatch(emails.slice(0, middle), `${key}/a`), ...await sendBatch(emails.slice(middle), `${key}/b`)]
    }
    console.error(`Resend turned away ${emails.length} email(s):`, error.message)
    return emails.map(() => (refused ? 'refused' : 'failed'))
  }
}

module.exports = { BATCH, canSendEmail, sendBatch, sendEmail }
