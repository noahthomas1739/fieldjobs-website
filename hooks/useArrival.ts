'use client'

import { useEffect } from 'react'

/**
 * Handles one-time URL parameters, such as the ones Stripe adds on the way back.
 * The handler runs once with their values, then they leave the address bar so a
 * reload doesn't repeat the message.
 */
export function useArrival(names: readonly string[], onArrive: (params: Record<string, string>) => void) {
  useEffect(() => {
    // After hydration, because Next writes its own history entry first.
    const timer = setTimeout(() => {
      const url = new URL(window.location.href)
      const found = Object.fromEntries(names.flatMap((name) => (url.searchParams.has(name) ? [[name, url.searchParams.get(name) ?? '']] : [])))
      if (!Object.keys(found).length) return
      for (const name of names) url.searchParams.delete(name)
      window.history.replaceState(null, '', url)
      onArrive(found)
    })
    return () => clearTimeout(timer)
  }, [])
}
