import { notifyEmployer, notifyRecruiter, notifyRejection } from '@/lib/application-emails'
import { neverEmailAdvertiser, sourceName } from '@/lib/job-sources'
import { isPast, postEnd } from '@/lib/post-end'
import { checkAccount, createSupabaseAdminClient, createSupabaseRouteClient } from '@/lib/supabase-server'

const statuses = new Set(['submitted', 'shortlisted', 'interviewed', 'rejected'])

async function promptForFirstApplication(supabase, job) {
  const { count, error } = await supabase
    .from('applications')
    .select('id', { count: 'exact', head: true })
    .eq('job_id', job.id)
  if (error) throw error
  if (count !== 1) return

  // The prompt belongs to the employer, not the applicant whose session made
  // this request, so only the service role can read or create it.
  const admin = createSupabaseAdminClient()
  const { data: prompt, error: lookupError } = await admin
    .from('upgrade_prompts')
    .select('id')
    .eq('job_id', job.id)
    .eq('prompt_type', 'first_application')
    .maybeSingle()
  if (lookupError) throw lookupError
  if (prompt) return

  const { error: insertError } = await admin.from('upgrade_prompts').insert({
    user_id: job.employer_id,
    job_id: job.id,
    prompt_type: 'first_application',
    triggered_at: new Date().toISOString(),
  })
  if (insertError) throw insertError
}

// A notification failure must never make a committed application look unsaved.
async function sendNotification(send) {
  try {
    return await send()
  } catch (error) {
    console.error('Application notification failed:', error)
    return false
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const userId = searchParams.get('userId')
  const employerId = searchParams.get('employerId')
  if (!userId && !employerId) {
    return Response.json({ error: 'User ID or employer ID required' }, { status: 400 })
  }

  const supabase = await createSupabaseRouteClient()
  const denied = await checkAccount(supabase, userId || employerId)
  if (denied) return denied

  // Employers keep the applicants of a post that has ended, which visitors can't read.
  const { data, error } = await (employerId && !userId ? createSupabaseAdminClient() : supabase)
    .from('applications')
    .select('*, jobs!inner(id, title, company, employer_id, status)')
    .eq(userId ? 'applicant_id' : 'jobs.employer_id', userId || employerId)
    .order('applied_at', { ascending: false })

  if (error) {
    console.error('Application lookup failed:', error)
    return Response.json({ error: 'Failed to fetch applications' }, { status: 500 })
  }
  return Response.json({ success: true, applications: data, count: data.length })
}

async function applyToExternalJob(supabase, jobId, userId, applicant) {
  const { data: listing, error } = await supabase
    .from('aggregated_jobs')
    .select('title, company_name, contact_email, description, external_url, source')
    .eq('id', jobId)
    .eq('is_active', true)
    .maybeSingle()
  if (error) throw error
  if (!listing) return Response.json({ error: 'Job not found' }, { status: 404 })

  // The unique (external_job_id, user_id) constraint also covers concurrent submissions.
  const { error: insertError } = await supabase.from('external_job_interests').insert({
    ...applicant,
    external_job_id: jobId,
    user_id: userId,
    job_title: listing.title,
    company: listing.company_name,
    external_url: listing.external_url,
    source: listing.source,
  })
  if (insertError?.code === '23505') {
    return Response.json({ error: 'You have already expressed interest in this job' }, { status: 409 })
  }
  if (insertError) throw insertError

  // Adzuna forbids contacting advertisers. USAJOBS requires apply-on-announcement.
  // JSearch / Remote OK: link out; do not email scraped contacts.
  const employerNotified = neverEmailAdvertiser(listing.source)
    ? false
    : await sendNotification(() => notifyRecruiter(listing, applicant))
  const origin = sourceName(listing.source)
  return Response.json({
    success: true,
    isExternal: true,
    employerNotified,
    message: neverEmailAdvertiser(listing.source)
      ? `Application saved on FieldJobs. Open the original ${origin} listing to apply — we don’t email the advertiser.`
      : employerNotified
        ? 'Application submitted. The employer was notified at the contact on file for this listing.'
        : 'Application saved on FieldJobs. We couldn’t email the employer. Check the original listing for application instructions.',
  })
}

export async function POST(request) {
  const body = await request.json().catch(() => null)
  const { jobId, userId, firstName, lastName, email, phone, classification, isExternal } = body ?? {}
  if (!jobId || !userId || ![firstName, lastName, email, phone].every(value => typeof value === 'string' && value.trim())) {
    return Response.json({ error: 'Missing required fields' }, { status: 400 })
  }
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) {
    return Response.json({ error: 'Invalid email' }, { status: 400 })
  }

  try {
    const supabase = await createSupabaseRouteClient()
    const denied = await checkAccount(supabase, userId)
    if (denied) return denied

    const applicant = { first_name: firstName, last_name: lastName, email, phone, classification: classification || '' }
    if (isExternal) return await applyToExternalJob(supabase, jobId, userId, applicant)

    const { data: existing, error: lookupError } = await supabase
      .from('applications')
      .select('id')
      .eq('job_id', jobId)
      .eq('applicant_id', userId)
      .maybeSingle()
    if (lookupError) throw lookupError
    if (existing) return Response.json({ error: 'You have already applied to this job' }, { status: 409 })

    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .select('id, title, company, employer_id, status, is_free_job, created_at, expiry_date, free_job_expires_at')
      .eq('id', jobId)
      .eq('active', true)
      .maybeSingle()
    if (jobError) throw jobError
    if (!job || job.status !== 'active' || isPast(postEnd(job))) return Response.json({ error: 'This job is closed to new applicants' }, { status: 404 })

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('resume_url')
      .eq('id', userId)
      .maybeSingle()
    if (profileError) throw profileError

    const timestamp = new Date().toISOString()
    const { data: application, error } = await supabase
      .from('applications')
      .insert({
        ...applicant,
        job_id: jobId,
        applicant_id: userId,
        status: 'pending',
        resume_url: profile?.resume_url || null,
        applied_at: timestamp,
        created_at: timestamp,
      })
      .select('id, applied_at')
      .single()

    if (error?.code === '23505') {
      return Response.json({ error: 'You have already applied to this job' }, { status: 409 })
    }
    if (error) throw error

    const employerNotified = await sendNotification(() => notifyEmployer(job, { ...applicant, ...application }))
    if (job.is_free_job && job.employer_id) {
      await promptForFirstApplication(supabase, job).catch(error => console.error('Upgrade prompt failed:', error))
    }
    return Response.json({
      success: true,
      employerNotified,
      message: 'Application submitted successfully',
      application: { ...application, job_title: job.title, company: job.company },
    })
  } catch (error) {
    console.error('Application submission failed:', error)
    return Response.json({ error: 'Failed to submit application' }, { status: 500 })
  }
}

export async function PUT(request) {
  const { applicationId, status, userId } = (await request.json().catch(() => null)) ?? {}
  if (!applicationId || !userId || !statuses.has(status)) {
    return Response.json({ error: 'Invalid application, user or status' }, { status: 400 })
  }

  try {
    const supabase = await createSupabaseRouteClient()
    const denied = await checkAccount(supabase, userId)
    if (denied) return denied

    const { data: application, error } = await supabase
      .from('applications')
      .select('id, job_id, status, jobs!inner(title, company, employer_id)')
      .eq('id', applicationId)
      .eq('jobs.employer_id', userId)
      .maybeSingle()
    if (error) throw error
    if (!application) return Response.json({ error: 'Application not found' }, { status: 404 })

    // Match the previously read status so only one concurrent request can send a rejection.
    const { data: updated, error: updateError } = await createSupabaseAdminClient()
      .from('applications')
      .update({ status })
      .eq('id', application.id)
      .eq('job_id', application.job_id)
      .eq('status', application.status)
      .select()
      .maybeSingle()
    if (updateError) throw updateError
    if (!updated) return Response.json({ error: 'Application changed. Refresh and try again.' }, { status: 409 })

    if (status === 'rejected' && application.status !== status) {
      await sendNotification(() => notifyRejection(application.jobs, updated))
    }
    return Response.json({ success: true, message: 'Application status updated successfully', application: updated })
  } catch (error) {
    console.error('Application update failed:', error)
    return Response.json({ error: 'Failed to update application status' }, { status: 500 })
  }
}
