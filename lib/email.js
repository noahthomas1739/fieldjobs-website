const { Resend } = require('resend')

// Keep supporting existing deployments with the original mixed-case key.
const apiKey = process.env.RESEND_API_KEY || process.env.Resend_API_KEY
const resend = apiKey ? new Resend(apiKey) : null

function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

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

// Email templates
const emailTemplates = {
  welcome: (name) => ({
    subject: 'Welcome to FieldJobs! 🎉',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #f8f9fa; padding: 20px; text-align: center;">
          <h1 style="color: #ff6b35; margin: 0;">FieldJobs</h1>
      </div>
        
        <div style="padding: 30px 20px;">
          <h2>Welcome, ${escapeHtml(name)}! 🎉</h2>
          
          <p>Thank you for joining FieldJobs, the premier platform for technical careers in energy, construction, and industrial sectors.</p>
          
          <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>🚀 Get Started:</h3>
            <ul style="margin: 0; padding-left: 20px;">
              <li>Complete your profile</li>
              <li>Upload your resume</li>
              <li>Browse available positions</li>
              <li>Set up job alerts</li>
          </ul>
        </div>
          
        <div style="text-align: center; margin: 30px 0;">
            <a href="https://field-jobs.co/dashboard" 
               style="background: #ff6b35; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
              Complete Your Profile
            </a>
          </div>
          
          <p>If you have any questions, reply to this email or contact us at <a href="mailto:support@field-jobs.co">support@field-jobs.co</a>.</p>
          
          <p>Best regards,<br>The FieldJobs Team</p>
        </div>
        
        <div style="background: #f8f9fa; padding: 20px; text-align: center; font-size: 12px; color: #666;">
          <p>© ${new Date().getFullYear()} FieldJobs. All rights reserved.</p>
          <p>
            <a href="https://field-jobs.co/privacy" style="color: #666;">Privacy Policy</a> | 
            <a href="https://field-jobs.co/terms" style="color: #666;">Terms of Service</a>
        </p>
      </div>
    </div>
  `
  }),

  contactForm: (name, email, subject, message) => ({
    subject: `Contact Form: ${subject}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #f8f9fa; padding: 20px; text-align: center;">
          <h1 style="color: #ff6b35; margin: 0;">📧 New Contact Form Submission</h1>
        </div>
        
        <div style="padding: 20px;">
          <div style="background: #e3f2fd; padding: 15px; border-radius: 6px; margin-bottom: 20px; border-left: 4px solid #2196f3;">
            <h3 style="margin: 0 0 10px 0; color: #1976d2;">📧 From: ${escapeHtml(name)} (${escapeHtml(email)})</h3>
            <p style="margin: 0; font-weight: bold; color: #1976d2;">Subject: ${escapeHtml(subject)}</p>
          </div>
          
          <h3>Message:</h3>
          <div style="background: #f8f9fa; padding: 15px; border-radius: 6px; white-space: pre-wrap;">
${escapeHtml(message)}
          </div>
          
          <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666;">
            <p>Sent from FieldJobs contact form at ${new Date().toLocaleString()}</p>
          </div>
        </div>
      </div>
    `
  }),

  expirationWarning: (title, daysLeft) => ({
    subject: `Your FieldJobs posting expires in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`,
    html: `<p>Your posting for <strong>${escapeHtml(title)}</strong> expires in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}.</p>
      <p><a href="https://field-jobs.co/employer">Manage your job postings</a></p>`,
  }),
}

module.exports = { sendEmail, emailTemplates }
