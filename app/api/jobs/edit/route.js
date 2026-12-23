import { normalizeJobType } from '@/lib/jobs'
import { checkAccount, createSupabaseRouteClient } from '@/lib/supabase-server'

async function editJob(request, statusOnly) {
  const { jobId, userId, jobData, status } = (await request.json().catch(() => null)) ?? {}
  if (!jobId || !userId || (statusOnly ? !status : !jobData)) {
    return Response.json({ error: 'Missing job information' }, { status: 400 })
  }

  const supabase = await createSupabaseRouteClient()
  const denied = await checkAccount(supabase, userId)
  if (denied) return denied

  const updates = { updated_at: new Date().toISOString() }
  if (!statusOnly) {
    Object.assign(updates, {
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

  const nextStatus = statusOnly ? status : jobData.status
  if (nextStatus) updates.status = nextStatus
  if (nextStatus === 'active') {
    const expiry = new Date()
    expiry.setDate(expiry.getDate() + 30)
    updates.expiry_date = expiry.toISOString()
  } else if (nextStatus === 'expired') {
    updates.expiry_date = updates.updated_at
  }

  const { data: job, error } = await supabase
    .from('jobs')
    .update(updates)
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

export function PUT(request) {
  return editJob(request, false)
}

export function PATCH(request) {
  return editJob(request, true)
}
