import type { MetadataRoute } from 'next'
import { isOpen, jobPath, type Job } from '@/lib/listings'
import { fetchInitialJobs } from '@/lib/public-jobs'
import { SITE_URL } from '@/lib/site'

const pages: [path: string, changeFrequency: 'daily' | 'weekly' | 'monthly' | 'yearly', priority: number][] = [
  ['', 'daily', 1],
  ['/employers', 'weekly', 0.8],
  ['/resources', 'monthly', 0.6],
  ['/contact', 'monthly', 0.5],
  ['/privacy', 'yearly', 0.3],
  ['/terms', 'yearly', 0.3],
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages = pages.map(([path, changeFrequency, priority]) => ({
    url: `${SITE_URL}${path}`,
    lastModified: new Date(),
    changeFrequency,
    priority,
  }))

  try {
    const listings = ((await fetchInitialJobs()) as Job[] | null)?.filter((job) => isOpen(job)) ?? []
    const jobs = listings.map((job) => ({
      url: `${SITE_URL}${jobPath(job)}`,
      lastModified: job.created_at ? new Date(job.created_at) : new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.6,
    }))
    return [...staticPages, ...jobs]
  } catch {
    return staticPages
  }
}
