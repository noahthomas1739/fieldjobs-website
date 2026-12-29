/*
 * The vocabulary shared by listings, forms, filters and alerts. Values are what
 * the database stores; labels are what people read.
 */
export type Option<T extends string = string> = { value: T; label: string }

export const INDUSTRIES = [
  { value: 'nuclear', label: 'Nuclear Power', short: 'Nuclear' },
  { value: 'power-generation', label: 'Power Gen (Fossil)', short: 'Power gen' },
  { value: 'ogc', label: 'Oil, Gas & Chemical', short: 'Oil & gas' },
  { value: 'offshore', label: 'Offshore', short: 'Offshore' },
  { value: 'renewable', label: 'Renewable', short: 'Renewable' },
  { value: 'construction', label: 'Construction', short: 'Construction' },
  { value: 'aerospace', label: 'Aerospace', short: 'Aerospace' },
  { value: 'defense', label: 'Defense', short: 'Defense' },
  { value: 'electric-td', label: 'Electric T&D', short: 'Electric T&D' },
  { value: 'ai-data-centers', label: 'AI Data Centers', short: 'Data centers' },
  { value: 'pulp-paper', label: 'Pulp & Paper', short: 'Pulp & paper' },
  { value: 'manufacturing', label: 'Manufacturing', short: 'Manufacturing' },
  { value: 'mining', label: 'Mining', short: 'Mining' },
] as const satisfies readonly (Option & { short: string })[]

export type IndustryId = (typeof INDUSTRIES)[number]['value']

const industryAliases: Record<string, IndustryId> = {
  industrial: 'manufacturing', technical: 'manufacturing', computer: 'manufacturing',
  'power generation': 'power-generation', 'power-gen': 'power-generation',
  'oil & gas': 'ogc', 'oil and gas': 'ogc', 'oil-gas': 'ogc', petrochem: 'ogc',
  'utilities-td': 'electric-td', 'civil-structural': 'construction',
  alternative: 'renewable', 'alt energy': 'renewable', 'alt-energy': 'renewable',
  homeland: 'defense',
}

/** Some imported listings are filed under a trade, which can be in any industry. */
const tradeLabels: Record<string, string> = {
  'welding-qa-ndt': 'Welding, QA & NDT',
  'ie-electrical': 'Instrumentation & electrical',
  'field-pm': 'Field engineering & project management',
  millwright: 'Millwright',
  pipe: 'Pipe / 6G / pipefitter',
  pipefitter: 'Pipefitter',
  'pipe-welder': 'Pipe welder',
  boilermaker: 'Boilermaker',
  cwi: 'CWI',
  electrician: 'Industrial electrician',
}

/** Imported listings name industries loosely; this maps them to ours. */
export function toIndustryId(value: string | null | undefined): IndustryId | null {
  const key = (value || '').trim().toLowerCase()
  if (!key) return null
  if (industryAliases[key]) return industryAliases[key]
  return INDUSTRIES.find((industry) => key === industry.value || key.includes(industry.value))?.value ?? null
}

export const REGIONS = [
  { value: 'northeast', label: 'Northeast US', short: 'Northeast' },
  { value: 'southeast', label: 'Southeast US', short: 'Southeast' },
  { value: 'midwest', label: 'Midwest US', short: 'Midwest' },
  { value: 'southwest', label: 'Southwest US', short: 'Southwest' },
  { value: 'west', label: 'West US', short: 'West' },
  { value: 'nationwide', label: 'US Nationwide', short: 'Nationwide' },
  { value: 'canada', label: 'Canada', short: 'Canada' },
  { value: 'mexico', label: 'Mexico', short: 'Mexico' },
  { value: 'international', label: 'International', short: 'International' },
] as const satisfies readonly (Option & { short: string })[]

export type RegionId = (typeof REGIONS)[number]['value']

const states = new Map<string, RegionId>()
const addStates = (region: RegionId, list: string) => list.split(',').forEach((entry) => {
  for (const name of entry.split(':')) states.set(name.toLowerCase(), region)
})
addStates('northeast', 'ME:Maine,NH:New Hampshire,VT:Vermont,MA:Massachusetts,RI:Rhode Island,CT:Connecticut,NY:New York,NJ:New Jersey,PA:Pennsylvania,DE:Delaware,MD:Maryland,DC:District of Columbia')
addStates('southeast', 'VA:Virginia,WV:West Virginia,KY:Kentucky,TN:Tennessee,NC:North Carolina,SC:South Carolina,GA:Georgia,FL:Florida,AL:Alabama,MS:Mississippi,AR:Arkansas,LA:Louisiana')
addStates('midwest', 'OH:Ohio,MI:Michigan,IN:Indiana,IL:Illinois,WI:Wisconsin,MN:Minnesota,IA:Iowa,MO:Missouri,ND:North Dakota,SD:South Dakota,NE:Nebraska,KS:Kansas')
addStates('southwest', 'TX:Texas,OK:Oklahoma,NM:New Mexico,AZ:Arizona')
addStates('west', 'CO:Colorado,WY:Wyoming,MT:Montana,ID:Idaho,UT:Utah,NV:Nevada,CA:California,OR:Oregon,WA:Washington,AK:Alaska,HI:Hawaii')

/** "TN" or "Tennessee". */
export const isState = (value: string) => states.has(value.trim().toLowerCase())

/** Employer posts store a region; imported listings store a place such as "Oak Ridge, TN". */
export function toRegionId(value: string | null | undefined): RegionId | null {
  const key = (value || '').trim().toLowerCase()
  if (!key) return null
  const exact = REGIONS.find((region) => region.value === key)
  if (exact) return exact.value
  for (const part of key.split(',').map((piece) => piece.trim().replace(/\s+\d{5}(-\d{4})?$/, '')).reverse()) {
    const region = states.get(part)
    if (region) return region
    if (part === 'canada') return 'canada'
    if (part === 'mexico') return 'mexico'
  }
  return /nationwide|remote|^united states$|^usa?$/.test(key) ? 'nationwide' : null
}

export const JOB_TYPES: readonly Option[] = [
  { value: 'project-hire', label: 'Project hire' },
  { value: 'in-house', label: 'In-house' },
  { value: '1099', label: '1099 contract' },
  { value: 'temp-perm', label: 'Temp-to-perm' },
  { value: 'full-time', label: 'Full time' },
  { value: 'part-time', label: 'Part time' },
  { value: 'freelance', label: 'Freelance' },
]

/** The posting API stores only these two, so the job form offers only these two. */
export const POSTABLE_JOB_TYPES = [
  { value: 'project-hire', label: 'Project hire', detail: 'Contract work with an end date' },
  { value: 'in-house', label: 'In-house', detail: 'A permanent role on your team' },
] as const

export const EXPERIENCE_YEARS: readonly Option[] = [
  { value: '0-5', label: '0–5 years' },
  { value: '5-10', label: '5–10 years' },
  { value: '10-15', label: '10–15 years' },
  { value: '15-20', label: '15–20 years' },
  { value: '20+', label: '20+ years' },
]

export const EXPERIENCE_LEVELS: readonly Option[] = [
  { value: 'junior', label: 'Junior (0–5 years)' },
  { value: 'intermediate', label: 'Intermediate (5–10 years)' },
  { value: 'senior', label: 'Senior (10–15 years)' },
  { value: 'expert', label: 'Expert (15+ years)' },
]

/** Profiles also allow a specialist level. */
export const SEEKER_LEVELS: readonly Option[] = [...EXPERIENCE_LEVELS, { value: 'specialist', label: 'Specialist' }]

/** Picks the listings that leave something out. Imported ones never give a level or a duration. */
export const UNSTATED = { value: 'unstated', label: 'Doesn’t say' } as const satisfies Option

const levelsInRange: Record<string, string> = {
  '0-5': 'junior', '5-10': 'intermediate', '10-15': 'senior', '15-20': 'expert', '20+': 'expert',
}

/** Listings describe experience in years or as a level, so a range matches both. */
export function matchesExperience(classification: string | null | undefined, range: string) {
  const stated = (classification || UNSTATED.value).toLowerCase()
  return stated === range || levelsInRange[range] === stated
}

export const matchesDuration = (duration: string | null | undefined, value: string) => (duration || UNSTATED.value) === value

/** The year ranges a level covers: "expert" is both 15–20 and 20+. */
export const rangesFor = (level: string) => Object.keys(levelsInRange).filter((range) => range === level || levelsInRange[range] === level)

/** A level, for profiles that hold a range of years instead. */
export const toLevel = (value: string | null | undefined) => (value && levelsInRange[value]) || value || ''

/** The level for someone with this many years in the field. */
export const levelForYears = (years: number) => (years < 5 ? 'junior' : years < 10 ? 'intermediate' : years < 15 ? 'senior' : 'expert')

export const DURATIONS: readonly Option[] = [
  { value: '0-6 months', label: 'Up to 6 months' },
  { value: '6-12 months', label: '6–12 months' },
  { value: '12-18 months', label: '12–18 months' },
  { value: '18+ months', label: 'Over 18 months' },
]

export const ALERT_FREQUENCIES: readonly Option[] = [
  { value: 'immediate', label: 'Within the hour' },
  { value: 'daily', label: 'Once a day' },
  { value: 'weekly', label: 'Once a week' },
]

function labelFrom(options: readonly Option[], value: string | null | undefined) {
  if (!value) return ''
  return options.find((option) => option.value === value)?.label ?? value
}

const sentence = (value: string) => value.charAt(0).toUpperCase() + value.slice(1).replaceAll('-', ' ')

export function industryLabel(value: string | null | undefined) {
  const id = toIndustryId(value)
  return id ? labelFrom(INDUSTRIES, id) : value ? tradeLabels[value.toLowerCase()] ?? sentence(value) : ''
}

export function industryShort(id: IndustryId) {
  return INDUSTRIES.find((industry) => industry.value === id)!.short
}

export function regionLabel(value: string | null | undefined) {
  return labelFrom(REGIONS, value)
}

export function regionShort(value: string | null | undefined) {
  return REGIONS.find((region) => region.value === value)?.short ?? value ?? ''
}

export function jobTypeLabel(value: string | null | undefined) {
  const key = (value || '').toLowerCase().replaceAll('_', '-')
  const known = JOB_TYPES.find((option) => option.value === key)
  return known ? known.label : key ? sentence(key) : ''
}

export function experienceLabel(value: string | null | undefined) {
  const label = labelFrom([...EXPERIENCE_YEARS, ...SEEKER_LEVELS], value)
  return label === value ? sentence(label) : label
}

/** "Senior" rather than "Senior (10–15 years)", for tight spaces. */
export function experienceShort(value: string | null | undefined) {
  return experienceLabel(value).replace(/ \(.*\)$/, '')
}

export function durationLabel(value: string | null | undefined) {
  return (value || '').replace(/(\d)\s*-\s*(\d)/, '$1–$2')
}
