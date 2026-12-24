import {
  durationLabel, industryLabel, isState, jobTypeLabel, matchesDuration, matchesExperience, regionLabel, regionShort, toIndustryId, toRegionId,
  UNSTATED, type IndustryId, type RegionId,
} from './options'
import { isPast } from './post-end'

export type Job = {
  id: string | number
  title: string
  company?: string
  description?: string
  requirements?: string
  benefits?: string
  region?: string
  hourly_rate?: string | number | null
  created_at?: string
  start_date?: string | null
  status?: string
  /** When a post leaves search. Imported listings come down when their source drops them instead. */
  expiresAt?: string | null
  industry?: string
  jobType?: string
  classification?: string
  duration?: string
  views?: number
  badges?: string[]
  isFeatured?: boolean
  isUrgent?: boolean
  featuredUntil?: string | null
  urgentUntil?: string | null
  isFreeJob?: boolean
  isExternal?: boolean
  salaryMin?: number | null
  salaryMax?: number | null
  externalUrl?: string
  source?: string
}

export type SortKey = 'recent' | 'pay-high' | 'pay-low' | 'company' | 'title'

export const SORTS: readonly { value: SortKey; label: string }[] = [
  { value: 'recent', label: 'Newest' },
  { value: 'pay-high', label: 'Highest pay' },
  { value: 'pay-low', label: 'Lowest pay' },
  { value: 'company', label: 'Company A–Z' },
  { value: 'title', label: 'Job title A–Z' },
]

export type Filters = {
  q: string
  industries: IndustryId[]
  regions: RegionId[]
  types: string[]
  experience: string[]
  durations: string[]
  minPay: number
  posted: number
  sort: SortKey
}

export const noFilters: Filters = {
  q: '', industries: [], regions: [], types: [], experience: [], durations: [], minPay: 0, posted: 0, sort: 'recent',
}

const HOURS_PER_YEAR = 2080

/** Pay is free text such as "$48-56/hr" or "$95k per year". Returns hourly figures. */
export function parsePay(pay: Job['hourly_rate']): { min: number; max: number } | null {
  if (typeof pay === 'number') return pay > 0 ? { min: pay, max: pay } : null
  if (!pay) return null
  const amounts = [...pay.replaceAll(',', '').matchAll(/(\d+(?:\.\d+)?)\s*(k)?/gi)]
    .map(([, value, thousands]) => Number(value) * (thousands ? 1000 : 1))
    .filter((value) => value > 0)
  if (!amounts.length) return null
  const [first, second = first] = amounts
  const max = Math.max(first, second)
  const min = Math.min(first, second)
  const annual = /year|annual|\/\s*yr/i.test(pay) || (!/hour|\/\s*hr/i.test(pay) && max >= 1000)
  return annual ? { min: min / HOURS_PER_YEAR, max: max / HOURS_PER_YEAR } : { min, max }
}

/** The amount as posted, tidied: "$48–56" with a "/hr" unit, or the original wording. */
export function payParts(pay: Job['hourly_rate']): { amount: string; unit: string } | null {
  if (typeof pay === 'number') return pay > 0 ? { amount: `$${pay}`, unit: '/hr' } : null
  const text = pay?.trim()
  if (!text) return null
  const simple = text.match(/^\$?\s*(\d+(?:\.\d+)?)(?:\s*(?:-|–|—|to)\s*\$?\s*(\d+(?:\.\d+)?))?\s*(?:\/\s*|per\s+|an\s+)?(hr|hour)?\.?$/i)
  if (simple && (simple[3] || Number(simple[1]) < 1000)) {
    return { amount: `$${simple[1]}${simple[2] ? `–${simple[2]}` : ''}`, unit: '/hr' }
  }
  return { amount: text.replace(/(\d)\s*-\s*(\$?\d)/g, '$1–$2'), unit: '' }
}

export const payText = (pay: Job['hourly_rate']) => {
  const parts = payParts(pay)
  return parts ? parts.amount + parts.unit : ''
}

/** The shift patterns field crews actually quote: days a week by hours a day. */
export const SCHEDULES = [
  { value: '5x8', label: '5×8', days: 5, hours: 40 },
  { value: '5x10', label: '5×10', days: 5, hours: 50 },
  { value: '6x10', label: '6×10', days: 6, hours: 60 },
  { value: '6x12', label: '6×12', days: 6, hours: 72 },
  { value: '7x12', label: '7×12', days: 7, hours: 84 },
] as const

export const scheduleFor = (value: string) => SCHEDULES.find((schedule) => schedule.value === value) ?? SCHEDULES[2]

/** A week's gross, split at 40 hours, after which it's time and a half. */
export const weekOf = (hourly: number, hours: number) => ({
  regular: hourly * Math.min(hours, 40),
  overtime: hourly * 1.5 * Math.max(hours - 40, 0),
})

export function weeklyGross(hourly: number, hours: number) {
  const { regular, overtime } = weekOf(hourly, hours)
  return regular + overtime
}

export function postedDays(job: Pick<Job, 'created_at'>, now = Date.now()) {
  const created = new Date(job.created_at || '').getTime()
  return Number.isNaN(created) ? null : Math.max(0, Math.floor((now - created) / 86_400_000))
}

export function agoText(days: number | null) {
  if (days === null) return ''
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  if (days < 30) return days < 14 ? '1 week ago' : `${Math.floor(days / 7)} weeks ago`
  return 'Over a month ago'
}

export function placeText(job: Pick<Job, 'region'>, short = false) {
  return short ? regionShort(job.region) : regionLabel(job.region)
}

export const jobPath = (job: Pick<Job, 'id'>) => `/?job=${encodeURIComponent(String(job.id))}`

/** Includes listings marked urgent before it became a paid upgrade. */
export const isUrgent = (job: Job) => !!job.isUrgent || !!job.badges?.includes('urgent')

/** In search, and taking applications. */
export const isOpen = (job: Job) => job.status === 'active' && (!!job.isExternal || !isPast(job.expiresAt))

/** The rows of a job's data plate, skipping anything the listing leaves out. */
export function jobFacts(job: Job): { label: string; value: string }[] {
  const start = job.start_date ? new Date(`${job.start_date.slice(0, 10)}T12:00:00`) : null
  return [
    { label: 'Location', value: placeText(job) },
    { label: 'Duration', value: durationLabel(job.duration) },
    { label: 'Starts', value: start && !Number.isNaN(start.getTime()) ? start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '' },
    { label: 'Type', value: jobTypeLabel(job.jobType) },
    { label: 'Industry', value: industryLabel(job.industry) },
  ].filter((fact) => fact.value)
}

/** Finds a word anywhere, but a short one only where a word starts, so "RP" doesn't find "corporate". */
function finder(word: string) {
  if (word.length > 3) return (text: string) => text.includes(word)
  const start = new RegExp(`(?:^|[^a-z0-9])${word.replace(/[^a-z0-9]/g, '\\$&')}`)
  return (text: string) => start.test(text)
}

/**
 * A search as a test. Every word must appear, in any order. Commas mean "or", so
 * "pipe welder, 6G" finds either, but a state after a comma stays with its city.
 */
export function searchFor(query: string) {
  const terms: string[][] = []
  let place = false
  for (const part of query.toLowerCase().split(',')) {
    const words = part.split(/[\s()]+/).filter((word) => /[a-z0-9]/.test(word))
    if (!words.length) continue
    const state = isState(part)
    if (state && place) terms.at(-1)!.push(...words)
    else terms.push(words)
    place = !state
  }
  const tests = terms.map((words) => words.map(finder))
  return (...parts: (string | null | undefined | false)[]) => {
    if (!tests.length) return true
    const text = parts.filter(Boolean).join(' ').toLowerCase()
    return tests.some((words) => words.every((found) => found(text)))
  }
}

export function filterJobs(jobs: Job[], filters: Filters) {
  const matches = searchFor(filters.q)
  return jobs.filter((job) => {
    if (filters.industries.length) {
      const industry = toIndustryId(job.industry)
      if (!industry || !filters.industries.includes(industry)) return false
    }
    if (filters.regions.length) {
      const region = toRegionId(job.region)
      if (!region || !filters.regions.includes(region)) return false
    }
    if (filters.types.length && !filters.types.includes((job.jobType || '').toLowerCase().replaceAll('_', '-'))) return false
    if (filters.experience.length && !filters.experience.some((range) => matchesExperience(job.classification, range))) return false
    if (filters.durations.length && !filters.durations.some((value) => matchesDuration(job.duration, value))) return false
    if (filters.minPay) {
      const pay = parsePay(job.hourly_rate)
      if (!pay || pay.max < filters.minPay) return false
    }
    if (filters.posted) {
      const days = postedDays(job)
      if (days === null || days >= filters.posted) return false
    }
    // Last, because it reads the whole description.
    return matches(job.title, job.company, job.description, industryLabel(job.industry), placeText(job))
  }).sort((a, b) => compareJobs(a, b, filters.sort))
}

function compareJobs(a: Job, b: Job, sort: SortKey) {
  // Featured and urgent placement is a paid upgrade, so it holds under every sort.
  const placement = Number(!!b.isFeatured) - Number(!!a.isFeatured) || Number(isUrgent(b)) - Number(isUrgent(a))
  if (placement) return placement
  if (sort === 'pay-high' || sort === 'pay-low') {
    const first = parsePay(a.hourly_rate)
    const second = parsePay(b.hourly_rate)
    if (!first || !second) return Number(!first) - Number(!second)
    return sort === 'pay-high' ? second.max - first.max : first.max - second.max
  }
  if (sort === 'company') return (a.company || '').localeCompare(b.company || '')
  if (sort === 'title') return a.title.localeCompare(b.title)
  return Date.parse(b.created_at || '') - Date.parse(a.created_at || '')
}

const listKeys = { industries: 'industry', regions: 'region', types: 'type', experience: 'experience', durations: 'duration' } as const

export function filtersFromParams(params: URLSearchParams): Filters {
  const list = (key: string) => (params.get(key) || '').split(',').filter(Boolean)
  const number = (key: string) => Math.max(0, Number(params.get(key)) || 0)
  const sort = params.get('sort') as SortKey
  return {
    q: params.get('q') || '',
    industries: list('industry').map(toIndustryId).filter((id) => id !== null),
    regions: list('region').map(toRegionId).filter((id) => id !== null),
    types: list('type'),
    experience: list('experience'),
    durations: list('duration').map((value) => (value.includes('month') || value === UNSTATED.value ? value : `${value} months`)),
    minPay: number('pay'),
    posted: number('posted'),
    sort: SORTS.some((option) => option.value === sort) ? sort : 'recent',
  }
}

/** Writes filters into a URL so a search can be shared, bookmarked or returned to. */
export function filtersToParams(filters: Filters, params = new URLSearchParams()) {
  const set = (key: string, value: string) => (value ? params.set(key, value) : params.delete(key))
  set('q', filters.q.trim())
  for (const key of Object.keys(listKeys) as (keyof typeof listKeys)[]) {
    set(listKeys[key], filters[key].map((value) => value.replace(/ months$/, '')).join(','))
  }
  set('pay', filters.minPay ? String(filters.minPay) : '')
  set('posted', filters.posted ? String(filters.posted) : '')
  set('sort', filters.sort === 'recent' ? '' : filters.sort)
  return params
}

export function countFilters(filters: Filters) {
  return filters.industries.length + filters.regions.length + filters.types.length + filters.experience.length +
    filters.durations.length + Number(filters.minPay > 0) + Number(filters.posted > 0)
}
