import type { User } from '@supabase/supabase-js'

export type AccountType = 'employer' | 'job_seeker'

/** Older accounts stored the type under other keys, so check each of them. */
export function accountTypeOf(user: User | null | undefined): AccountType | null {
  const type = user?.user_metadata?.account_type || user?.app_metadata?.account_type || user?.user_metadata?.accountType
  return type ? (type === 'employer' ? 'employer' : 'job_seeker') : null
}
