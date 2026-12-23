import { withReturnTo } from '@/lib/return-to'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'

/** Where a confirmation link should land, so the page behind it can finish setting up the account. */
export const confirmationUrl = (returnTo: string | null) => new URL(withReturnTo('/auth/callback', returnTo), window.location.origin).href

/** Emails a new confirmation link. Resolves to a message if it couldn't. */
export async function sendConfirmation(email: string, returnTo: string | null) {
  try {
    const { error } = await createSupabaseBrowserClient().auth.resend({ type: 'signup', email, options: { emailRedirectTo: confirmationUrl(returnTo) } })
    if (!error) return null
    return error.status === 429 ? 'We’ve just sent one. Give it a minute before asking for another.' : 'We couldn’t send the email. Try again in a moment.'
  } catch {
    return 'We couldn’t send the email. Check your connection and try again.'
  }
}
