import { sendJobAlerts } from '@/lib/job-alerts'
import { ALERT_FREQUENCIES } from '@/lib/options'
import { scheduled } from '@/lib/schedule'

export const maxDuration = 60

/** Sends the alerts that go out within the hour, once a day or once a week. */
export const POST = scheduled(async ({ params }) => {
  const { frequency } = await params
  if (!ALERT_FREQUENCIES.some(({ value }) => value === frequency)) return Response.json({ error: 'Not found' }, { status: 404 })
  return sendJobAlerts(frequency)
})
