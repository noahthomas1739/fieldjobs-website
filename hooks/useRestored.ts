'use client'

import { useEffect, useRef } from 'react'

/** Runs when the browser's Back button brings a page back exactly as it was left, spinners included. */
export function useRestored(onRestore: () => void) {
  const latest = useRef(onRestore)
  latest.current = onRestore
  useEffect(() => {
    const restored = (event: PageTransitionEvent) => { if (event.persisted) latest.current() }
    window.addEventListener('pageshow', restored)
    return () => window.removeEventListener('pageshow', restored)
  }, [])
}
