'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { errorText, request, RequestError } from '@/lib/http'
import { recall, remember, subscribe } from '@/lib/memory'

/**
 * Loads JSON and keeps showing what it has while it refreshes. A page someone comes
 * back to starts from what it last showed, and `fresh` turns true once the server has
 * answered since. Forms wait for that, so they never save over something newer.
 *
 * With `every`, it also refreshes quietly while this tab is in view, and as soon as
 * it comes back.
 */
export function useResource<T>(url: string | null, { every }: { every?: number } = {}) {
  const data = useSyncExternalStore(subscribe, () => recall<T>(url), () => null)
  const [failure, setFailure] = useState<{ text: string; status: number } | null>(null)
  const [fresh, setFresh] = useState(false)
  const pending = useRef<AbortController | null>(null)

  const load = useCallback(async () => {
    if (!url) return
    pending.current?.abort()
    const { signal } = (pending.current = new AbortController())
    try {
      const answer = await request<T>(url, { signal })
      // A newer request, or a change made here in the meantime, wins over this answer.
      if (signal.aborted) return
      remember(url, answer)
      setFailure(null)
      setFresh(true)
    } catch (cause) {
      if (!signal.aborted) setFailure({ text: errorText(cause), status: cause instanceof RequestError ? cause.status : 0 })
    }
  }, [url])

  /** Asks again. With nothing to show yet that looks like loading, so pressing "Try again" visibly does something. */
  const reload = useCallback(() => {
    if (recall(url) === null) setFailure(null)
    return load()
  }, [url, load])

  /** Updates what is on screen without waiting for the server. Says whether there was anything to update yet. */
  const change = useCallback((update: (current: T) => T) => {
    const current = recall<T>(url)
    if (!url || current === null) return false
    pending.current?.abort()
    remember(url, update(current))
    setFresh(true)
    return true
  }, [url])

  useEffect(() => {
    setFailure(null)
    setFresh(false)
    void load()
    return () => pending.current?.abort()
  }, [load])

  useEffect(() => {
    if (!every || !url) return
    const refresh = () => { if (document.visibilityState === 'visible') void load() }
    const timer = setInterval(refresh, every)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [every, url, load])

  return { data, error: failure?.text ?? null, status: failure?.status ?? null, loading: data === null && failure === null, fresh, reload, change }
}
