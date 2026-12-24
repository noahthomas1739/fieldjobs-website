import { useCallback, useEffect, useState } from 'react'

/** State remembered in this browser. Starts from the fallback so server and client agree. */
export function useStoredState<T>(key: string, fallback: T) {
  const [value, setValue] = useState(fallback)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(key)
      if (saved !== null) setValue(JSON.parse(saved) as T)
    } catch {
      // Storage can be unavailable or hold something unreadable; the fallback still works.
    }
  }, [key])

  const store = useCallback((next: T) => {
    setValue(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // Keeps working for this visit.
    }
  }, [key])

  return [value, store] as const
}
