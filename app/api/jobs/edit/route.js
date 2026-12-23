import { isOverdue } from '@/lib/employer'
import { normalizeJobType } from '@/lib/jobs'
import { fullRun, isPast, postEnd } from '@/lib/post-end'
import { currentSubscription, publishingBlock } from '@/lib/subscriptions'
import { checkAccount, createSupabaseAdminClient, createSupabaseRouteClient } from '@/lib/supabase-server'

async function save(supabase, jobId, userId, changes) {
  const { data: job, error } = await supabase
    .from('jobs')
    .update({ ...changes, updated_at: new Date().toISOString() })
    .eq('id', jobId)
    .eq('employer_id', userId)
    .select()
    .maybeSingle()
  if (error) {
    console.error('Job update failed:', error)
    return Response.json({ error: 'Failed to update job' }, { status: 500 })
  }
  if (!job) return Response.json({ error: 'Job not found or access denied' }, { status: 404 })
  return Response.json({ success: true, message: 'Job updated successfully', job })
}

/** Changes what a post says. How long it runs is not up for editing. */
export async function PUT(request) {
  const { jobId, userId, jobData } = (await request.json().catch(() => null)) ?? {}
  if (!jobId || !userId || !jobData) return Response.json({ error: 'Missing job information' }, { status: 400 })

  const supabase = await createSupabaseRouteClient()
  const denied = await checkAccount(supabase, userId)
  if (denied) return denied

  return save(supabase, jobId, userId, {
    title: jobData.title,
    company: jobData.company,
    region: jobData.region,
    primary_industry: jobData.primaryIndustry ?? jobData.industry,
    job_type: jobData.jobType ? normalizeJobType(jobData.jobType) : undefined,
    hourly_rate: jobData.hourlyRate,
    description: jobData.description,
    requirements: jobData.requirements,
    benefits: jobData.benefits,
    duration: jobData.duration,
    classification: jobData.classification,
    // An empty date clears the column; a missing one leaves it alone.
    start_date: jobData.startDate === undefined ? undefined : jobData.startDate || null,
    contact_email: jobData.contactEmail,
  })
}

/**
 * Puts a post back in search. "renew" starts its 60 days again, which takes a
 * plan. "resume" only lifts a pause left over from the old site.
 */
export async function PATCH(request) {
  const { jobId, userId, action } = (await request.json().catch(() => null)) ?? {}
  if (!jobId || !userId || !['renew', 'resume'].includes(action)) return Response.json({ error: 'Missing job information' }, { status: 400 })

  const supabase = await createSupabaseRouteClient()
  const denied = await checkAccount(supabase, userId)
  if (denied) return denied

  try {
    // An ended post is hidden from visitors, and it has to be found to be renewed.
    const database = createSupabaseAdminClient()
    const { data: post, error } = await database
      .from('jobs').select('*').eq('id', jobId).eq('employer_id', userId).neq('status', 'deleted').maybeSingle()
    if (error) throw error
    if (!post) return Response.json({ error: 'That post isn’t here anymore' }, { status: 404 })

    const ended = post.status === 'expired' || isPast(postEnd(post))
    if (action === 'resume') {
      if (ended) return Response.json({ error: 'That post has ended' }, { status: 409 })
      return await save(database, jobId, userId, { status: 'active', active: true })
    }

    const subscription = await currentSubscription(supabase, userId)
    const block = post.is_free_job ? 'A free post runs once. You can post it again on a plan or as a single post.'
      : !subscription ? 'Renewing takes a plan. You can post it again as a single post.'
      : isOverdue(subscription) ? 'Your last payment didn’t go through, so your plan can’t renew posts yet.'
      // One that's still up already has its place.
      : ended ? await publishingBlock(supabase, userId) : null
    if (block) return Response.json({ error: block, needsUpgrade: true }, { status: 403 })
    return await save(database, jobId, userId, { status: 'active', active: true, expiry_date: fullRun(), deactivated_date: null })
  } catch (error) {
    console.error('Could not put a post back in search:', error)
    return Response.json({ error: 'Failed to update job' }, { status: 500 })
  }
}
