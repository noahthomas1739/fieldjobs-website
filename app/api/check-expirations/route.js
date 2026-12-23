import { render } from '@react-email/render'
import { PostEndingEmail } from '@/emails/PostEnding'
import { BATCH, sendBatch } from '@/lib/email'
import { postEnd } from '@/lib/post-end'
import { inGroups, readAll, readFor } from '@/lib/read-all'
import { scheduled } from '@/lib/schedule'
import { planHolders } from '@/lib/subscriptions'
import { createSupabaseAdminClient } from '@/lib/supabase-server'

export const maxDuration = 60

const NOTICE_DAYS = [7, 1]

// Days change at midnight in New York, where the schedules run.
const newYork = (time, style) => new Date(time).toLocaleDateString('en-US', { timeZone: 'America/New_York', ...style })
const dayNumber = (time) => Date.parse(`${newYork(time)} UTC`) / 86_400_000

/** Tells employers about posts that end in a week, and again the day before. */
export const POST = scheduled(async () => {
  const database = createSupabaseAdminClient()
  const today = dayNumber(Date.now())
  const live = await readAll(() => database
    .from('jobs')
    .select('id, title, employer_id, is_free_job, created_at, expiry_date, free_job_expires_at')
    .eq('active', true)
    .eq('status', 'active')
    .order('id'))
  const ending = live
    .map((post) => ({ ...post, end: postEnd(post), days: dayNumber(postEnd(post)) - today }))
    .filter((post) => NOTICE_DAYS.includes(post.days))

  const employers = ending.map((post) => post.employer_id)
  const [people, planned] = await Promise.all([
    readFor(employers, (ids) => database.from('profiles').select('id, email').in('id', ids).order('id')),
    planHolders(database, employers),
  ])
  const addresses = new Map(people.map((person) => [person.id, person.email]))

  // One email for each employer and day, however many of their posts end then.
  const notices = new Map()
  for (const { title, employer_id: employer, is_free_job: free, end, days } of ending) {
    const to = addresses.get(employer)
    if (!to) continue
    const renewable = !free && planned.has(employer)
    const key = [employer, days, renewable].join()
    const notice = notices.get(key) ?? { to, renewable, titles: [], when: days === 1 ? 'tomorrow' : `in ${days} days`, date: newYork(end, { weekday: 'long', month: 'long', day: 'numeric' }) }
    notice.titles.push(title)
    notices.set(key, notice)
  }

  const emails = await Promise.all([...notices.values()].map(async ({ to, ...notice }) => ({
    to,
    subject: notice.titles.length === 1 ? `“${notice.titles[0]}” ends ${notice.when}` : `${notice.titles.length} of your posts end ${notice.when}`,
    html: await render(PostEndingEmail(notice)),
  })))

  let sent = 0
  for (const [index, group] of inGroups(emails, BATCH).entries()) {
    sent += (await sendBatch(group, `post-ending/${today}/${index}`)).filter((outcome) => outcome === 'sent').length
  }
  return { sent, failed: emails.length - sent }
})
