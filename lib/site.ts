/** Public site facts used by metadata, JSON-LD, llms.txt, and agent markdown. */

export const SITE_URL = 'https://field-jobs.co'
export const SITE_NAME = 'FieldJobs'
export const SITE_LEGAL = 'FieldJobs LLC'
export const SITE_TAGLINE = 'Technical careers in energy, construction, and industrial field work'
export const SITE_DESCRIPTION =
  'FieldJobs is a job board for traveling and site-based trades and technical work in energy, construction, nuclear, utilities, aerospace, and data centers. Job seekers browse and apply without paying. Employers get a first job post free for 90 days.'

export const OG_IMAGE = `${SITE_URL}/fieldjobs-logo-email.png`

export const PUBLIC_PATHS = ['/', '/employers', '/resources', '/contact', '/privacy', '/terms'] as const
