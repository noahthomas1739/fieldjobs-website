import { useCallback, useMemo, useRef } from 'react'
import { toast } from '@/components/ui/Toast'
import { useResource } from '@/hooks/useResource'
import { request, RequestError } from '@/lib/http'
import { isOpen, type Job } from '@/lib/listings'
import type { Application, SavedJob } from '@/lib/seeker'

/** What the signed-in person has saved and applied to, kept in step as they go. */
export function useAccountJobs(userId: string | undefined, { every }: { every?: number } = {}) {
  const saves = useResource<{ savedJobs: SavedJob[] }>(userId ? `/api/saved-jobs?userId=${userId}` : null)
  const sent = useResource<{ appliedJobs: Application[] }>(userId ? `/api/applied-jobs?userId=${userId}` : null, { every })
  const inFlight = useRef(new Set<string>())

  const saved = useMemo(() => new Set(saves.data?.savedJobs.map((row) => String(row.job_id))), [saves.data])
  const applied = useMemo(() => new Set(sent.data?.appliedJobs.map((row) => String(row.job_id))), [sent.data])

  /** Shows an application straight away, then fetches what was really recorded. */
  const markApplied = useCallback((job: Job) => {
    sent.change(({ appliedJobs }) => ({
      appliedJobs: appliedJobs.some((row) => String(row.job_id) === String(job.id)) ? appliedJobs
        : [{ id: `new-${job.id}`, job_id: job.id, applied_at: new Date().toISOString(), status: job.isExternal ? null : 'pending', job }, ...appliedJobs],
    }))
    void sent.reload()
  }, [sent.change, sent.reload])

  const toggleSaved = useCallback(async (job: Job, next: boolean) => {
    const id = String(job.id)
    if (!userId || inFlight.current.has(id)) return
    inFlight.current.add(id)
    const show = (on: boolean) => saves.change(({ savedJobs }) => {
      const others = savedJobs.filter((row) => String(row.job_id) !== id)
      return { savedJobs: on ? [{ id: `new-${id}`, job_id: job.id, created_at: new Date().toISOString(), job }, ...others] : others }
    })
    // The bookmark responds at once and rolls back only if the server disagrees.
    const shown = show(next)
    try {
      if (next) await request('/api/saved-jobs', { body: { userId, jobId: job.id } })
      else await request(`/api/saved-jobs?${new URLSearchParams({ userId, jobId: id })}`, { method: 'DELETE' })
      // Pressed before the list had arrived, so fetch it again with this in it.
      if (!shown) void saves.reload()
      if (next) toast('Saved to your dashboard', { action: { label: 'Undo', onClick: () => void toggleSaved(job, false) } })
      // A post that has come down can't be saved again, so there is nothing to undo.
      else toast('Removed from saved jobs', isOpen(job) ? { action: { label: 'Undo', onClick: () => void toggleSaved(job, true) } } : {})
    } catch (error) {
      if (next && error instanceof RequestError && error.status === 409) return
      show(!next)
      const gone = next && error instanceof RequestError && error.status === 404
      toast(next ? 'Couldn’t save that job' : 'Couldn’t remove that job', { tone: 'error', detail: gone ? 'It isn’t listed anymore.' : 'Try again in a moment.' })
    } finally {
      inFlight.current.delete(id)
    }
  }, [userId, saves.change, saves.reload])

  return { saves, sent, saved, applied, toggleSaved, markApplied }
}
