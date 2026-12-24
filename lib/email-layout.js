/**
 * The shared FieldJobs email chrome: navy wordmark header, white card, footer.
 * Plain strings and inline styles so it works in Node scripts, API routes and
 * the Supabase Auth templates alike. Mail clients ignore our style sheet, so
 * the dark-mode and phone rules live in one <style> block and are keyed by class.
 */

const SITE = 'https://field-jobs.co'
const SUPPORT = 'support@field-jobs.co'
const TAGLINE = 'Technical careers in energy, construction, and industrial work'
const FONT = "Arial,Helvetica,sans-serif"

const color = {
  night: '#101828',
  ink: '#0f172a',
  body: '#334155',
  mute: '#64748b',
  faint: '#94a3b8',
  paper: '#f1f5f9',
  card: '#ffffff',
  plate: '#f8fafc',
  line: '#e2e8f0',
  link: '#1a56db',
  action: '#1c64f2',
  accent: '#fb923c',
  wordmarkSub: '#cbd5e1',
}

const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')

const css = `
    :root { color-scheme: light dark; supported-color-schemes: light dark; }
    @media only screen and (max-width: 620px) {
      .outer { padding: 12px 8px !important; }
      .pad { padding-left: 20px !important; padding-right: 20px !important; }
      .h1 { font-size: 22px !important; }
      .btn-cell { display: block !important; width: 100% !important; }
      .btn-link { display: block !important; padding-left: 12px !important; padding-right: 12px !important; text-align: center !important; }
      .code { font-size: 28px !important; letter-spacing: 6px !important; }
    }
    @media (prefers-color-scheme: dark) {
      .bg-page { background-color: #0b1220 !important; }
      .bg-card { background-color: #162033 !important; border-color: #2b3a55 !important; }
      .bg-plate { background-color: #101a2c !important; border-color: #2b3a55 !important; }
      .bg-head { background-color: #101828 !important; }
      .t-ink { color: #f8fafc !important; }
      .t-body { color: #d3dbe8 !important; }
      .t-mute { color: #a3b1c6 !important; }
      .t-faint { color: #8b9ab1 !important; }
      .t-link { color: #8ab4fb !important; }
      .rule { border-color: #2b3a55 !important; }
    }`

/** A paragraph of body copy. `html` is trusted markup, so escape anything user-supplied first. */
const paragraph = (html, { last = false } = {}) =>
  `<p class="t-body" style="margin:0 0 ${last ? 0 : 16}px 0;font-family:${FONT};font-size:16px;line-height:1.6;color:${color.body};">${html}</p>`

/** The one thing to do next. Bulletproof button: a table cell carries the fill for clients that strip anchor padding. */
const button = (href, label) => `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 24px 0;">
                <tr>
                  <td class="btn-cell" align="center" bgcolor="${color.action}" style="border-radius:8px;background-color:${color.action};">
                    <a class="btn-link" href="${href}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:16px;font-weight:700;line-height:1.2;color:#ffffff;text-decoration:none;border-radius:8px;background-color:${color.action};">
                      ${label}
                    </a>
                  </td>
                </tr>
              </table>`

/** The raw link under a button, for clients that block or break buttons. */
const fallbackLink = (href) => `<p class="t-mute" style="margin:0 0 8px 0;font-family:${FONT};font-size:14px;line-height:1.6;color:${color.mute};">
                If the button does not work, copy and paste this link into your browser:
              </p>
              <p style="margin:0;font-family:${FONT};font-size:13px;line-height:1.6;word-break:break-all;">
                <a class="t-link" href="${href}" target="_blank" style="color:${color.link};text-decoration:underline;">${href}</a>
              </p>`

/** A one-time code, set large so it can be read off a phone and typed in. */
const codeBox = (code) => `<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin:8px 0 24px 0;">
                <tr>
                  <td class="bg-plate t-ink code" align="center" bgcolor="${color.plate}" style="padding:18px 12px;background-color:${color.plate};border:1px solid ${color.line};border-radius:8px;font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:700;letter-spacing:8px;line-height:1.2;color:${color.ink};">
                    ${code}
                  </td>
                </tr>
              </table>`

/** Label and value rows, like the plate on each listing. */
const facts = (rows) => `<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" class="bg-plate" bgcolor="${color.plate}" style="margin:0 0 24px 0;background-color:${color.plate};border:1px solid ${color.line};border-radius:8px;">
                ${rows.map(([label, value], index) => `<tr>
                  <td class="rule t-mute" width="110" valign="top" style="padding:11px 0 11px 16px;${index ? `border-top:1px solid ${color.line};` : ''}font-family:${FONT};font-size:14px;line-height:1.5;color:${color.mute};">${label}</td>
                  <td class="rule t-ink" valign="top" style="padding:11px 16px 11px 8px;${index ? `border-top:1px solid ${color.line};` : ''}font-family:${FONT};font-size:14px;line-height:1.5;font-weight:700;color:${color.ink};word-break:break-all;">${value}</td>
                </tr>`).join('\n                ')}
              </table>`

/**
 * @param {{
 *   title?: string,
 *   preheader?: string,
 *   content: string,
 *   reason?: string,
 *   unsubscribeUrl?: string,
 *   pageTitle?: string,
 * }} options `content` and `reason` are trusted markup. `unsubscribeUrl` adds the
 *   unsubscribe link marketing mail needs, and is left out of account mail.
 */
function renderEmail({ title = '', preheader = '', content, reason = '', unsubscribeUrl = '', pageTitle = title || 'FieldJobs' }) {
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>${pageTitle}</title>
  <style>${css}
  </style>
</head>
<body class="bg-page" style="margin:0;padding:0;background-color:${color.paper};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">
    ${preheader}
  </div>
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" class="bg-page" bgcolor="${color.paper}" style="background-color:${color.paper};">
    <tr>
      <td class="outer" align="center" style="padding:32px 16px;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" class="bg-card" bgcolor="${color.card}" style="max-width:600px;background-color:${color.card};border:1px solid ${color.line};border-radius:12px;">
          <tr>
            <td class="bg-head pad" bgcolor="${color.night}" style="padding:24px 32px;background-color:${color.night};border-radius:12px 12px 0 0;">
              <p style="margin:0;font-family:${FONT};font-size:24px;line-height:1.2;font-weight:700;color:#ffffff;">
                Field<span style="color:${color.accent};">Jobs</span>
              </p>
              <p style="margin:8px 0 0 0;font-family:${FONT};font-size:13px;line-height:1.4;color:${color.wordmarkSub};">
                ${TAGLINE}
              </p>
            </td>
          </tr>
          <tr>
            <td class="bg-card pad" bgcolor="${color.card}" style="padding:32px;background-color:${color.card};">
              ${title ? `<h1 class="h1 t-ink" style="margin:0 0 12px 0;font-family:${FONT};font-size:24px;line-height:1.3;font-weight:700;color:${color.ink};">
                ${title}
              </h1>
              ` : ''}${content}
            </td>
          </tr>
          <tr>
            <td class="bg-head pad rule" bgcolor="${color.plate}" style="padding:20px 32px;background-color:${color.plate};border-top:1px solid ${color.line};border-radius:0 0 12px 12px;">
              <p class="t-body" style="margin:0 0 6px 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${color.body};">
                FieldJobs LLC · Austin, TX
              </p>
              <p class="t-mute" style="margin:0;font-family:${FONT};font-size:13px;line-height:1.5;color:${color.mute};">
                <a class="t-link" href="${SITE}" target="_blank" style="color:${color.link};text-decoration:underline;">field-jobs.co</a>
                &nbsp;·&nbsp;
                <a class="t-mute" href="mailto:${SUPPORT}" style="color:${color.mute};text-decoration:underline;">${SUPPORT}</a>${unsubscribeUrl ? `
                &nbsp;·&nbsp;
                <a class="t-mute" href="${unsubscribeUrl}" target="_blank" style="color:${color.mute};text-decoration:underline;">Unsubscribe</a>` : ''}
              </p>${reason ? `
              <p class="t-faint" style="margin:12px 0 0 0;font-family:${FONT};font-size:12px;line-height:1.5;color:${color.faint};">
                ${reason}
              </p>` : ''}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`
}

/** The header row on its own, for emails that keep their own body (outreach). */
const headerRow = (tagline = TAGLINE) => `<tr>
            <td class="bg-head" bgcolor="${color.night}" style="padding:24px 40px;background-color:${color.night};">
              <p style="margin:0;font-family:${FONT};font-size:24px;line-height:1.2;font-weight:700;color:#ffffff;">
                Field<span style="color:${color.accent};">Jobs</span>
              </p>
              <p style="margin:8px 0 0 0;font-family:${FONT};font-size:13px;line-height:1.4;color:${color.wordmarkSub};">
                ${tagline}
              </p>
            </td>
          </tr>`

module.exports = { SITE, SUPPORT, color, escapeHtml, renderEmail, headerRow, paragraph, button, fallbackLink, codeBox, facts }
