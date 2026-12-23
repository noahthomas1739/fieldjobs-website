import { matchesSecret } from './secrets'

/**
 * A route that only the schedules in vercel.json can run. Vercel sends CRON_SECRET
 * with each of those requests, and anyone without it is turned away.
 *
 * `work` returns what to report back, or a response of its own. Vercel can deliver
 * a run twice, so it has to be safe to repeat.
 */
export const scheduled = (work) => async (request, context) => {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    console.error('CRON_SECRET is not set, so scheduled work is turned off')
    return Response.json({ error: 'Not available' }, { status: 503 })
  }
  const given = request.headers.get('authorization') ?? ''
  if (!matchesSecret(given, `Bearer ${secret}`)) return Response.json({ error: 'Access denied' }, { status: 401 })

  try {
    const report = await work(context)
    return report instanceof Response ? report : Response.json({ success: true, ...report })
  } catch (error) {
    console.error(`Scheduled run of ${new URL(request.url).pathname} failed:`, error)
    return Response.json({ error: 'The run failed' }, { status: 500 })
  }
}
