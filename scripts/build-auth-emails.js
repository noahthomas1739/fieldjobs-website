#!/usr/bin/env node
/**
 * Writes the Supabase Auth email templates to emails/<name>.html and
 * emails/<name>.subject.txt from the shared layout in lib/email-layout.js.
 *
 *   node scripts/build-auth-emails.js          write the files
 *   node scripts/build-auth-emails.js --check  fail if the files are out of date
 *
 * The {{ ... }} placeholders are Supabase's Go-template variables, so they are
 * written out as-is. Paste the results into Authentication > Emails (see emails/README.md).
 */

const fs = require('fs')
const path = require('path')
const { renderEmail, paragraph, button, fallbackLink, codeBox, facts } = require('../lib/email-layout')

const LINK = '{{ .ConfirmationURL }}'
const LINK_HELP = fallbackLink(LINK)

const templates = {
  'confirm-signup': {
    subject: 'Confirm your FieldJobs account',
    title: 'Confirm your email',
    preheader: 'Confirm your email to finish creating your FieldJobs account.',
    content: [
      paragraph('Thanks for creating a FieldJobs account. Confirm this email address to finish setup and sign in.'),
      button(LINK, 'Confirm email'),
      LINK_HELP,
    ],
    reason: 'If you did not create this account, you can ignore this email.',
  },
  invite: {
    subject: 'You’re invited to FieldJobs',
    title: 'You’re invited to FieldJobs',
    preheader: 'Accept your invitation to set up your FieldJobs account.',
    content: [
      paragraph('You have been invited to join FieldJobs. Accept the invitation to set up your account and sign in.'),
      button(LINK, 'Accept invitation'),
      LINK_HELP,
    ],
    reason: 'If you were not expecting this invitation, you can ignore this email.',
  },
  'magic-link': {
    subject: 'Your FieldJobs sign-in link',
    title: 'Sign in to FieldJobs',
    preheader: 'Use this link to sign in to your FieldJobs account.',
    content: [
      paragraph('Use the button below to sign in to your FieldJobs account. This link can only be used once and expires soon.'),
      button(LINK, 'Sign in to FieldJobs'),
      LINK_HELP,
    ],
    reason: 'If you did not ask to sign in, you can ignore this email. No one can sign in without this link.',
  },
  'reset-password': {
    subject: 'Reset your FieldJobs password',
    title: 'Reset your password',
    preheader: 'Choose a new password for your FieldJobs account.',
    content: [
      paragraph('We got a request to reset the password for your FieldJobs account. Use the button below to choose a new one.'),
      button(LINK, 'Reset password'),
      LINK_HELP,
    ],
    reason: 'If you did not ask for a password reset, you can ignore this email. Your password will not change.',
  },
  'change-email': {
    subject: 'Confirm your new FieldJobs email address',
    title: 'Confirm your new email address',
    preheader: 'Confirm the change to {{ .NewEmail }} on your FieldJobs account.',
    content: [
      paragraph('We got a request to change the email address on your FieldJobs account. Confirm the change to start signing in with the new address.'),
      facts([['Current email', '{{ .Email }}'], ['New email', '{{ .NewEmail }}']]),
      button(LINK, 'Confirm new email'),
      LINK_HELP,
    ],
    reason: 'If you did not ask to change your email address, do not click the button. Reset your password to keep your account safe.',
  },
  reauthentication: {
    subject: 'Your FieldJobs verification code',
    title: 'Confirm it’s you',
    preheader: 'Your FieldJobs verification code is {{ .Token }}.',
    content: [
      paragraph('Enter this code on FieldJobs to confirm a change to your account:'),
      codeBox('{{ .Token }}'),
      paragraph('The code works once and expires soon. FieldJobs will never ask you to share it.', { last: true }),
    ],
    reason: 'If you did not ask for this code, you can ignore this email, but consider resetting your password.',
  },
}

const outDir = path.join(__dirname, '..', 'emails')
const check = process.argv.includes('--check')
let stale = 0

for (const [name, { subject, title, preheader, content, reason }] of Object.entries(templates)) {
  const files = {
    [`${name}.html`]: renderEmail({ title, preheader, content: content.join('\n              '), reason, pageTitle: subject }),
    [`${name}.subject.txt`]: `${subject}\n`,
  }
  for (const [file, text] of Object.entries(files)) {
    const target = path.join(outDir, file)
    if (check) {
      if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) {
        console.error(`out of date: emails/${file}`)
        stale += 1
      }
    } else {
      fs.writeFileSync(target, text)
    }
  }
}

if (check && stale) process.exit(1)
