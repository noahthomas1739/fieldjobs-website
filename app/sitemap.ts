import type { MetadataRoute } from 'next'

const pages: [path: string, changeFrequency: 'daily' | 'weekly' | 'monthly' | 'yearly', priority: number][] = [
  ['', 'daily', 1],
  ['/employers', 'weekly', 0.8],
  ['/resources', 'monthly', 0.6],
  ['/auth/login', 'monthly', 0.6],
  ['/auth/signup', 'monthly', 0.6],
  ['/contact', 'monthly', 0.5],
  ['/privacy', 'yearly', 0.3],
  ['/terms', 'yearly', 0.3],
]

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.map(([path, changeFrequency, priority]) => ({
    url: `https://field-jobs.co${path}`,
    lastModified: new Date(),
    changeFrequency,
    priority,
  }))
}
