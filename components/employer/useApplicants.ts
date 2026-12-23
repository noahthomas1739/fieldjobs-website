'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from '@/components/ui/Toast'
import { useResource } from '@/hooks/useResource'
import { nameOf, type Applicant } from '@/lib/employer'
import { errorText, request, RequestError } from '@/lib/http'
import { stageOf, type StageId } from '@/lib/stages'

/**
 * Everyone who has applied to this employer, kept fresh while the page is open.
 *
 * Moving someone to a stage shows at once. Passing on someone sends them an
 * email, so that one waits until its Undo is gone before it is saved.
 */
export function useApplicants(userId: string | undefined, onOpen: (applicant: Applicant) => void) {
  const { data, error, loading, reload, change } = useResource<{ applications: Applicant[] }>(userId ? `/api/applications?employerId=${userId}` : null, { every: 30_000 })
  const [moved, setMoved] = useState<Map<string, StageId>>(new Map())
  const waiting = useRef(new Map<string, () => Promise<unknown>>())
  const known = useRef<Set<string> | null>(null)

  const applicants = useMemo(() => (data?.applications ?? []).map((applicant) => {
    const stage = moved.get(String(applicant.id))
    return stage ? { ...applicant, status: stage } : applicant
  }), [data, moved])

  // Someone applied while this page was open.
  useEffect(() => {
    if (!data) return
    const seen = known.current
    known.current = new Set(data.applications.map(({ id }) => String(id)))
    if (!seen) return
    const arrived = data.applications.filter(({ id }) => !seen.has(String(id)))
    if (arrived.length === 1) toast(`${nameOf(arrived[0])} just applied`, { tone: 'info', detail: arrived[0].jobs?.title, action: { label: 'Open', onClick: () => onOpen(arrived[0]) } })
    else if (arrived.length) toast(`${arrived.length} people just applied`, { tone: 'info', action: { label: 'Open', onClick: () => onOpen(arrived[0]) } })
  }, [data])

  // Closing the tab counts as letting the Undo go by.
  useEffect(() => {
    const flush = () => { for (const save of waiting.current.values()) void save() }
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])

  const setStage = useCallback((applicant: Applicant, stage: StageId) => {
    const id = String(applicant.id)
    const name = nameOf(applicant)
    if (!userId || stageOf(applicant.status) === stage) return
    const show = (next: StageId | null) => setMoved((current) => {
      const copy = new Map(current)
      if (next) copy.set(id, next)
      else copy.delete(id)
      return copy
    })

    async function save() {
      waiting.current.delete(id)
      try {
        await request('/api/applications', { method: 'PUT', body: { applicationId: applicant.id, status: stage, userId }, keepalive: true })
        change((current) => ({ ...current, applications: current.applications.map((row) => (String(row.id) === id ? { ...row, status: stage } : row)) }))
        show(null)
      } catch (cause) {
        show(null)
        void reload()
        toast(`Couldn’t move ${name}`, { tone: 'error', detail: cause instanceof RequestError && cause.status === 409 ? 'Their status changed somewhere else. Here’s the latest.' : errorText(cause) })
      }
    }

    show(stage)
    if (stage !== 'rejected') {
      // Choosing another stage within the Undo window replaces the pass.
      waiting.current.delete(id)
      void save()
      return
    }
    waiting.current.set(id, save)
    toast(`Passing on ${name}`, {
      tone: 'info',
      detail: 'We’ll email them once this message goes away.',
      duration: 7000,
      action: { label: 'Undo', onClick: () => { waiting.current.delete(id); show(null) } },
      onGone: () => { if (waiting.current.get(id) === save) void save() },
    })
  }, [userId, change, reload])

  return { applicants, error, loading, reload, setStage }
}
