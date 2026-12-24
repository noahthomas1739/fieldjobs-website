import { byNewest, fetchKnownListings, toExternalListing } from '@/lib/public-jobs'
import { checkAccount, createSupabaseRouteClient } from '@/lib/supabase-server'

const sent = ({ first_name, last_name, email, phone, classification }) => ({ first_name, last_name, email, phone, classification })

/** Applications to listings gathered from other sites. Nobody can update these, so they have no status. */
async function externalApplications(supabase, userId) {
  const { data, error } = await supabase.from('external_job_interests').select('*').eq('user_id', userId)
  if (error) throw error
  if (!data.length) return []

  const { data: listings, error: listingError } = await supabase
    .from('aggregated_jobs')
    .select('*')
    .in('id', data.map((row) => row.external_job_id))
    .eq('is_active', true)
  if (listingError) throw listingError
  const open = new Map(listings.map((job) => [String(job.id), toExternalListing(job)]))

  return data.map((row) => ({
    id: `external-${row.id}`,
    job_id: row.external_job_id,
    applied_at: row.created_at,
    status: null,
    ...sent(row),
    job: open.get(String(row.external_job_id)) ?? {
      id: row.external_job_id,
      title: row.job_title,
      company: row.company,
      externalUrl: row.external_url,
      source: row.source,
      isExternal: true,
      status: 'closed',
    },
  }))
}

export async function GET(request) {
  try {
    const supabase = await createSupabaseRouteClient()

    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    if (!userId) return Response.json({ error: 'User ID required' }, { status: 400 })

    const denied = await checkAccount(supabase, userId)
    if (denied) return denied

    const [{ data, error }, external] = await Promise.all([
      supabase
        .from('applications')
        .select('id, job_id, applied_at, created_at, status, first_name, last_name, email, phone, classification, resume_url')
        .eq('applicant_id', userId),
      externalApplications(supabase, userId).catch((cause) => {
        console.error('Error fetching applications to imported listings:', cause)
        return []
      }),
    ])
    if (error) {
      console.error('Error fetching applied jobs:', error)
      return Response.json({ error: 'Failed to fetch applied jobs: ' + error.message }, { status: 500 })
    }

    const listings = await fetchKnownListings(data.map((row) => row.job_id))
    const applications = data.map((row) => ({
      id: row.id,
      job_id: row.job_id,
      applied_at: row.applied_at || row.created_at,
      status: row.status,
      ...sent(row),
      hasResume: !!row.resume_url,
      job: listings.get(String(row.job_id)) ?? null,
    }))

    return Response.json({
      success: true,
      appliedJobs: [...applications, ...external].sort((a, b) => byNewest({ created_at: a.applied_at }, { created_at: b.applied_at })),
    })
  } catch (error) {
    console.error('Server error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
