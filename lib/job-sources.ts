/**
 * Display and apply rules for imported listings. Each source's public terms
 * were read before ingest (Adzuna API ToS, OpenWeb Ninja / JSearch ToS,
 * USAJOBS API ToS, Remote OK API legal notice). RoadDogJobs / RoadTechs
 * scrapers are not listing sources — those ToS forbid copying job postings.
 */

export const LINK_OUT_SOURCES = new Set(['adzuna', 'jsearch', 'usajobs', 'remoteok'])

export function sourceName(source?: string | null) {
  switch (source) {
    case 'adzuna':
      return 'Adzuna'
    case 'usajobs':
      return 'USAJOBS'
    case 'remoteok':
      return 'Remote OK'
    case 'jsearch':
      return 'JSearch'
    default:
      return 'another job site'
  }
}

export function sourceHome(source?: string | null) {
  switch (source) {
    case 'adzuna':
      return 'https://www.adzuna.com'
    case 'usajobs':
      return 'https://www.usajobs.gov'
    case 'remoteok':
      return 'https://remoteok.com'
    default:
      return null
  }
}

/** Adzuna ToS: label each displayed advert, 116×23px, linked to the local Adzuna domain. */
export function adzunaLabelClass() {
  return 'inline-flex min-h-[23px] min-w-[116px] items-center font-medium underline underline-offset-4'
}

/** Never email advertisers for these feeds (Adzuna forbids it; others require apply-on-source). */
export function neverEmailAdvertiser(source?: string | null) {
  return !source || LINK_OUT_SOURCES.has(source)
}

/** Remote OK: the original-listing link must be followed (no rel=nofollow). */
export function listingRel(source?: string | null) {
  return source === 'remoteok' ? 'noopener' : 'noopener noreferrer'
}
