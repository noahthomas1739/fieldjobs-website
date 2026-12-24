'use client'

import { useAuth } from '@/hooks/useAuth'
import { useResource } from '@/hooks/useResource'
import { accountTypeOf } from '@/lib/account'

/** Whether this visitor can still post their first job free, and where that starts. */
export function useFreePost() {
  const { user, loading } = useAuth()
  const isEmployer = accountTypeOf(user) === 'employer'
  const offer = useResource<{ eligible: boolean }>(user && isEmployer ? `/api/free-job/check-eligibility?userId=${user.id}` : null)
  const unused = !!offer.data?.eligible

  return {
    user,
    isEmployer,
    isSeeker: !!user && !isEmployer,
    loading: loading || (isEmployer && offer.loading),
    eligible: !user || (isEmployer && unused),
    href: isEmployer ? (unused ? '/employer?free_job=true' : '/employer?tab=jobs&new=1') : '/auth/signup?redirect=free_job&type=employer',
  }
}
