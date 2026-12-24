const base = 'https://fieldjobs.invalid'

/** Only paths on this site are followed after signing in. */
export function sanitizeReturnTo(path: string | null) {
  if (!path?.startsWith('/') || path.startsWith('//')) return null

  try {
    const url = new URL(path, base)
    if (url.origin !== base || url.pathname.startsWith('//')) return null
    return url.pathname + url.search + url.hash
  } catch {
    return null
  }
}

export function withReturnTo(path: string, returnTo: string | null) {
  if (!returnTo) return path
  const separator = path.includes('?') ? '&' : '?'
  return `${path}${separator}returnTo=${encodeURIComponent(returnTo)}`
}

export function accountDestination(accountType: string | null | undefined, returnTo: string | null) {
  if (!accountType) return withReturnTo('/auth/account-type', returnTo)
  return returnTo || (accountType === 'employer' ? '/employer' : '/dashboard')
}

/** They came to set up a job alert, and get the form for it once they're in. */
export const setsUpAlert = (returnTo: string | null) => !!returnTo && new URL(returnTo, base).searchParams.has('alerts')

/** What happens straight after signing in, when someone was in the middle of something. */
export function whatHappensNext(returnTo: string | null) {
  if (!returnTo) return ''
  const { searchParams, pathname } = new URL(returnTo, base)
  if (searchParams.has('apply')) return 'You’ll go straight back to the job to finish applying.'
  if (setsUpAlert(returnTo)) return 'Next, we’ll set up your job alert.'
  if (searchParams.has('job')) return 'You’ll go straight back to the job you were reading.'
  if (searchParams.has('buy')) return 'You’ll go straight on to checkout.'
  if (searchParams.get('action') === 'post-free-job' || searchParams.has('free_job')) return 'Then you can publish your free post.'
  if (pathname === '/employer' && searchParams.has('applicant')) return 'You’ll go straight to the applicant.'
  return ''
}
