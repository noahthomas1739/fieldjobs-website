import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

const digest = (value) => createHash('sha256').update(value).digest()

/** Takes as long whether or not they match, so a secret can't be guessed one letter at a time. */
export const matchesSecret = (given, secret) => timingSafeEqual(digest(given), digest(secret))

const sign = (id) => createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY).update(`job-alert/${id}`).digest('base64url')

/** Goes in the unsubscribe links of an alert's emails, so they work without signing in. */
export const alertToken = (id) => `${id}.${sign(id)}`

/** The alert a token is for, or null if any of it was changed or cut off. */
export function alertFromToken(token) {
  const dot = token.lastIndexOf('.')
  const id = token.slice(0, Math.max(dot, 0))
  return id && matchesSecret(token.slice(dot + 1), sign(id)) ? id : null
}
