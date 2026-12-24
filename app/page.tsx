import type { Metadata } from 'next'
import { JobBoard, type InitialJobs } from '@/components/jobs/JobBoard'
import { filterJobs, isOpen, noFilters, postedDays, type Job } from '@/lib/listings'
import { toIndustryId } from '@/lib/options'
import { fetchInitialJobs } from '@/lib/public-jobs'

export const metadata: Metadata = { alternates: { canonical: '/' } }

// The first page of listings ships in the HTML and refreshes every minute.
export const revalidate = 60

const FIRST_PAGE = 20

export default async function HomePage() {
  const open = ((await fetchInitialJobs()) as Job[] | null)?.filter((job) => isOpen(job))
  let initial: InitialJobs = null
  if (open) {
    const counts: NonNullable<InitialJobs>['counts'] = {}
    for (const job of open) {
      const id = toIndustryId(job.industry)
      if (id) counts[id] = (counts[id] ?? 0) + 1
    }
    initial = {
      jobs: filterJobs(open, noFilters).slice(0, FIRST_PAGE),
      total: open.length,
      counts,
      today: open.filter((job) => postedDays(job) === 0).length,
    }
  }
  return <JobBoard initial={initial} />
}
