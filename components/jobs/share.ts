import { toast } from '@/components/ui/Toast'
import { jobPath, type Job } from '@/lib/listings'

export async function copyJobLink(job: Pick<Job, 'id'>) {
  const url = window.location.origin + jobPath(job)
  try {
    await navigator.clipboard.writeText(url)
    toast('Link copied')
  } catch {
    toast('Couldn’t copy the link', { tone: 'error', detail: url })
  }
}

/** The share sheet on phones, a copied link everywhere else. */
export async function shareJob(job: Job) {
  if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
    await navigator.share({ title: job.title, text: `${job.title}, ${job.company ?? 'FieldJobs'}`, url: window.location.origin + jobPath(job) }).catch(() => {})
    return
  }
  await copyJobLink(job)
}
