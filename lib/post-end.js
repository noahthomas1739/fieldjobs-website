import { FREE_POST_DAYS, POST_DAYS } from './plans'

const DAY = 86_400_000
const iso = (time) => new Date(time).toISOString()

/**
 * When a post leaves search: 90 days for a free post and 60 for a paid one, or
 * later once it's renewed. Editing a post used to cut its time short, so a paid
 * post never ends before its 60 days are up, whatever its own date says.
 */
export function postEnd(row) {
  if (row.is_free_job && row.free_job_expires_at) return row.free_job_expires_at
  const dates = [
    Date.parse(row.created_at) + (row.is_free_job ? FREE_POST_DAYS : POST_DAYS) * DAY,
    row.is_free_job ? NaN : Date.parse(row.expiry_date),
  ].filter(Number.isFinite)
  return dates.length ? iso(Math.max(...dates)) : null
}

export const isPast = (end, now = Date.now()) => !!end && Date.parse(end) <= now

/** The end date for a paid post that goes up, or is renewed, right now. */
export const fullRun = () => iso(Date.now() + POST_DAYS * DAY)

/** The same rule as a database filter, for posts whose time is up. */
const timeIsUp = {
  paid: (query, now) => query
    .not('is_free_job', 'is', true)
    .lte('created_at', iso(now - POST_DAYS * DAY))
    .or(`expiry_date.is.null,expiry_date.lte.${iso(now)}`),
  free: (query, now) => query
    .is('is_free_job', true)
    .or(`free_job_expires_at.lte.${iso(now)},and(free_job_expires_at.is.null,created_at.lte.${iso(now - FREE_POST_DAYS * DAY)})`),
}

/**
 * Takes down the posts whose time is up and says how many there were. It is one
 * statement, so a post renewed at the same moment is never caught by it.
 */
export async function endPosts(database, kind) {
  const now = Date.now()
  const { count, error } = await timeIsUp[kind](
    database.from('jobs').update({ status: 'expired', active: false, deactivated_date: iso(now), updated_at: iso(now) }, { count: 'exact' }).eq('active', true),
    now,
  )
  if (error) throw error
  return count ?? 0
}
