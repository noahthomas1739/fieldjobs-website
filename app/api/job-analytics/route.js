import { readAll, readFor } from '@/lib/read-all'
import { checkAccount, createSupabaseAdminClient, createSupabaseRouteClient } from '@/lib/supabase-server'

const DAYS = 30
const DAY = 86_400_000

/** Empty daily totals, oldest first, so days with no activity still show as zero. */
function lastDays(count) {
  return Array.from({ length: count }, (_, index) => ({
    date: new Date(Date.now() - (count - 1 - index) * DAY).toISOString().slice(0, 10),
    views: 0,
    applications: 0,
  }))
}

function countBy(rows, key) {
  const counts = new Map()
  for (const row of rows) counts.set(row[key], (counts.get(row[key]) ?? 0) + 1)
  return counts
}

/** Views and applicants for the posts that are up, and for the ones that ended in the last 30 days. */
export async function GET(request) {
  const userId = new URL(request.url).searchParams.get('userId')
  if (!userId) return Response.json({ error: 'User ID required' }, { status: 400 })

  const denied = await checkAccount(await createSupabaseRouteClient(), userId)
  if (denied) return denied

  try {
    // Visitors can't read a post once it has ended, but its owner still wants its numbers.
    const database = createSupabaseAdminClient()
    const since = new Date(Date.now() - DAYS * DAY).toISOString()
    const jobs = await readAll(() => database
      .from('jobs')
      .select('id, title, status')
      .eq('employer_id', userId)
      .or(`active.eq.true,and(status.eq.expired,deactivated_date.gte.${since})`)
      .order('id'))

    const ids = jobs.map((job) => job.id)
    const [applications, views] = await Promise.all([
      readFor(ids, (group) => database.from('applications').select('id, job_id, created_at').in('job_id', group).order('id')),
      readFor(ids, (group) => database.from('job_views').select('id, job_id, viewed_at').in('job_id', group).order('id')),
    ])

    const daily = lastDays(DAYS)
    const days = new Map(daily.map((day) => [day.date, day]))
    const add = (key, date) => {
      const day = days.get(String(date || '').slice(0, 10))
      if (day) day[key] += 1
    }
    for (const view of views) add('views', view.viewed_at)
    for (const application of applications) add('applications', application.created_at)

    const viewed = countBy(views, 'job_id')
    const applied = countBy(applications, 'job_id')
    return Response.json({
      success: true,
      analytics: {
        totalViews: views.length,
        totalApplications: applications.length,
        jobDetails: jobs.map((job) => ({
          jobId: job.id,
          jobTitle: job.title,
          ended: job.status === 'expired',
          views: viewed.get(job.id) ?? 0,
          applications: applied.get(job.id) ?? 0,
        })),
        daily,
      },
    })
  } catch (error) {
    console.error('Analytics failed:', error)
    return Response.json({ error: 'Failed to load analytics' }, { status: 500 })
  }
}
