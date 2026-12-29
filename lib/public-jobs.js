import { postEnd } from './post-end'
import { cleanJobDescriptionText } from './sanitizeJobText'
import { createSupabaseAdminClient, createSupabaseAnonClient } from './supabase-server'

const HOURS_PER_YEAR = 2080
const stillRunning = (enabled, until) => !!enabled && (!until || new Date(until) > new Date())
const daysSince = (date) => Math.floor((Date.now() - new Date(date)) / 86_400_000)

export const byNewest = (a, b) => new Date(b.created_at) - new Date(a.created_at)

/** A row from `jobs`, as the site and dashboards read it. */
export function toEmployerListing(job) {
  const isFeatured = stillRunning(job.is_featured, job.featured_until)
  const isUrgent = stillRunning(job.is_urgent, job.urgent_until)
  const badges = []
  if (isFeatured) badges.push('featured')
  if (isUrgent || job.urgent) badges.push('urgent') // `urgent` predates the paid, time-limited version
  if (job.high_priority) badges.push('high-pay')
  if (job.popular) badges.push('popular')

  return {
    id: job.id,
    title: job.title,
    company: job.company,
    region: job.region,
    hourlyRate: job.hourly_rate,
    hourly_rate: job.hourly_rate,
    description: job.description,
    requirements: job.requirements || '',
    benefits: job.benefits || '',
    contactEmail: job.contact_email,
    contact_email: job.contact_email,
    contactPhone: job.contact_phone,
    contact_phone: job.contact_phone,
    jobType: job.job_type,
    primaryIndustry: job.primary_industry,
    type: job.primary_industry,
    industry: job.primary_industry,
    classification: job.classification || '',
    duration: job.duration || '',
    start_date: job.start_date,
    startDate: job.start_date,
    postedDays: daysSince(job.created_at),
    badges,
    status: job.status,
    // Once a post has ended, this is when it came down.
    expiresAt: (job.status === 'expired' && (job.deactivated_date ?? job.expiry_date)) || postEnd(job),
    createdAt: job.created_at,
    created_at: job.created_at,
    location: job.region,
    views: job.views || 0,
    employer_id: job.employer_id,
    // The paid upgrades only; `badges` also covers the older manual flag.
    isFeatured,
    isUrgent,
    featuredUntil: job.featured_until,
    urgentUntil: job.urgent_until,
    isFreeJob: !!job.is_free_job,
  }
}

/** A row from `aggregated_jobs`. Fields the source does not provide stay empty. */
export function toExternalListing(job) {
  const hourly = job.salary_min ? Math.round(job.salary_min / HOURS_PER_YEAR) : null
  return {
    id: job.id,
    title: job.title,
    company: job.company_name,
    region: job.location,
    hourlyRate: hourly ? `$${hourly}/hr` : null,
    hourly_rate: hourly,
    salaryMin: job.salary_min || null,
    salaryMax: job.salary_max || null,
    description: cleanJobDescriptionText(job.description),
    requirements: '',
    benefits: '',
    jobType: job.employment_type || 'full_time',
    primaryIndustry: job.industry,
    type: job.industry,
    industry: job.industry,
    classification: '',
    duration: '',
    start_date: null,
    postedDays: daysSince(job.created_at),
    badges: [],
    status: 'active',
    expiresAt: job.expires_at,
    createdAt: job.created_at,
    created_at: job.created_at,
    location: job.location,
    views: 0,
    employer_id: null,
    isFeatured: false,
    isUrgent: false,
    isExternal: true,
    externalUrl: job.external_url,
    source: job.source,
  }
}

export async function fetchExternalJobs(supabase, limit) {
  const now = new Date().toISOString()
  const { data, error } = await supabase
    .from('aggregated_jobs')
    .select('*')
    .eq('is_active', true)
    .or(`expires_at.is.null,expires_at.gt."${now}"`)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) console.error('External listings failed:', error)
  return (data || []).map(toExternalListing)
}

/**
 * Posts by id for someone who saved or applied to them. Visitors can't read a
 * post once it is taken down, but these people still need to know what it was.
 */
export async function fetchKnownListings(ids) {
  if (!ids.length) return new Map()
  const { data, error } = await createSupabaseAdminClient().from('jobs').select('*').in('id', ids)
  if (error) throw error
  return new Map(data.map((job) => [String(job.id), { ...toEmployerListing(job), status: job.active ? job.status : 'closed' }]))
}

/**
 * Listings for the home page's first render. Returns null when they cannot be
 * read (for example while building without credentials); the page then loads
 * them from the browser.
 */
export async function fetchInitialJobs(limit = 1000) {
  try {
    const supabase = createSupabaseAnonClient()
    const [{ data, error }, external] = await Promise.all([
      supabase.from('jobs').select('*').eq('active', true)
        .order('is_featured', { ascending: false }).order('created_at', { ascending: false }).limit(limit),
      fetchExternalJobs(supabase, limit),
    ])
    if (error) throw error
    return [...data.map(toEmployerListing), ...external].sort(byNewest)
  } catch (error) {
    console.error('Initial listings failed:', error?.message || error)
    return null
  }
}
