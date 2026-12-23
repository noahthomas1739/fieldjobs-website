/** Every open listing. There are few enough to search, sort and count in the browser. */
export const ALL_JOBS = '/api/jobs?limit=1000'

/** What each address last answered, for as long as this tab is open. */
const answers = new Map<string, unknown>()
const listeners = new Set<() => void>()

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function recall<T>(url: string | null) {
  return url === null ? null : (answers.get(url) as T | undefined) ?? null
}

export function remember(url: string, answer: unknown) {
  answers.set(url, answer)
  for (const listener of listeners) listener()
}

/** Forgets all but the public listings. What was loaded for one person must never show up for the next. */
export function forgetPerson() {
  for (const url of answers.keys()) if (url !== ALL_JOBS) answers.delete(url)
  for (const listener of listeners) listener()
}
