const KEY = 'fieldjobs:email'

/** Carries an address someone has typed from one sign-in page to the next, for this visit only. */
export function carryEmail(email: string) {
  try {
    if (email.trim()) sessionStorage.setItem(KEY, email.trim())
  } catch {
    // They can type it again.
  }
}

export function carriedEmail() {
  try {
    return sessionStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

const inboxes = [
  { name: 'Gmail', url: 'https://mail.google.com/mail/u/0/#inbox', domains: ['gmail.com', 'googlemail.com'] },
  { name: 'Outlook', url: 'https://outlook.live.com/mail/0/', domains: ['outlook.com', 'hotmail.com', 'live.com', 'msn.com'] },
  { name: 'Yahoo Mail', url: 'https://mail.yahoo.com/', domains: ['yahoo.com', 'ymail.com', 'rocketmail.com'] },
  { name: 'iCloud Mail', url: 'https://www.icloud.com/mail/', domains: ['icloud.com', 'me.com', 'mac.com'] },
  { name: 'AOL Mail', url: 'https://mail.aol.com/', domains: ['aol.com'] },
]

/** Where to read mail sent to this address, when it's a well-known service. */
export const inboxFor = (email: string) => inboxes.find(({ domains }) => domains.includes(email.split('@').at(-1)?.toLowerCase() ?? ''))
