const base = 'https://fieldjobs.invalid'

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

export function accountDestination(accountType: string | undefined, returnTo: string | null) {
  if (!accountType) return withReturnTo('/auth/account-type', returnTo)
  return returnTo || (accountType === 'employer' ? '/employer' : '/dashboard')
}
