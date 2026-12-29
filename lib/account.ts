import type { User } from '@supabase/supabase-js'

export type AccountType = 'employer' | 'job_seeker'

/**
 * Live `profiles.account_type` only allows `jobseeker` | `employer`.
 * Auth metadata and newer app code use `job_seeker`. Search both.
 */
export const PROFILE_SEEKER_TYPES = ['jobseeker', 'job_seeker'] as const

/** Older accounts stored the type under other keys, so check each of them. */
export function accountTypeOf(user: User | null | undefined): AccountType | null {
  const type = user?.user_metadata?.account_type || user?.app_metadata?.account_type || user?.user_metadata?.accountType
  return type ? (type === 'employer' ? 'employer' : 'job_seeker') : null
}

/** Value that satisfies the profiles check constraint. */
export function storedAccountType(type: string | null | undefined): 'employer' | 'jobseeker' | null {
  if (!type) return null
  if (type === 'employer') return 'employer'
  if (type === 'job_seeker' || type === 'jobseeker') return 'jobseeker'
  return null
}
