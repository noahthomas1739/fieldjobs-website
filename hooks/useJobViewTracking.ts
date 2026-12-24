import { useEffect, useRef } from 'react'

/** Counts a view once a listing has been open for two seconds, once per listing. */
export function useJobViewTracking(jobId: string | number | null | undefined, userId: string | null | undefined = null) {
  const tracked = useRef(new Set<string>())

  useEffect(() => {
    if (jobId === null || jobId === undefined || tracked.current.has(String(jobId))) return
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/track-job-view', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobId, userId, userAgent: navigator.userAgent, referrer: document.referrer }),
        })
        if (response.ok) tracked.current.add(String(jobId))
      } catch {
        // A missed view is not worth interrupting anyone for.
      }
    }, 2000)
    return () => clearTimeout(timer)
  }, [jobId, userId])
}
