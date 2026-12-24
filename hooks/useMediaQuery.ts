import { useCallback, useSyncExternalStore } from 'react'

/** Null until the browser can answer, so the server never guesses the layout. */
export function useMediaQuery(query: string): boolean | null {
  const subscribe = useCallback((notify: () => void) => {
    const media = window.matchMedia(query)
    media.addEventListener('change', notify)
    return () => media.removeEventListener('change', notify)
  }, [query])
  return useSyncExternalStore<boolean | null>(subscribe, () => window.matchMedia(query).matches, () => null)
}
