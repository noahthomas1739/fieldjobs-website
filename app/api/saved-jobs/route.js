import { fetchKnownListings } from '@/lib/public-jobs'
import { checkAccount, createSupabaseRouteClient } from '@/lib/supabase-server'

export async function GET(request) {
  try {
    const supabase = await createSupabaseRouteClient()
    
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    
    if (!userId) {
      return Response.json({ error: 'User ID required' }, { status: 400 })
    }

    const denied = await checkAccount(supabase, userId)
    if (denied) return denied

    const { data, error } = await supabase
      .from('saved_jobs')
      .select('id, job_id, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Database error:', error)
      return Response.json({ error: 'Database error: ' + error.message }, { status: 500 })
    }

    const listings = await fetchKnownListings(data.map((row) => row.job_id))
    const savedJobs = data.map((row) => ({ ...row, job: listings.get(String(row.job_id)) ?? null }))
    return Response.json({ savedJobs })
  } catch (error) {
    console.error('Server error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const supabase = await createSupabaseRouteClient()
    
    const { userId, jobId } = await request.json()
    
    if (!userId || !jobId) {
      return Response.json({ error: 'User ID and Job ID required' }, { status: 400 })
    }

    const denied = await checkAccount(supabase, userId)
    if (denied) return denied

    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .select('id')
      .eq('id', jobId)
      .eq('active', true)
      .maybeSingle()
    if (jobError) throw jobError
    if (!job) return Response.json({ error: 'Job not found' }, { status: 404 })

    const { data: savedJob, error: saveError } = await supabase
      .from('saved_jobs')
      .insert([{
        user_id: userId,
        job_id: jobId
      }])
      .select()
      .single()

    if (saveError) {
      if (saveError.code === '23505') {
        return Response.json({ error: 'Job already saved' }, { status: 409 })
      }
      console.error('Error saving job:', saveError)
      return Response.json({ error: 'Error saving job: ' + saveError.message }, { status: 500 })
    }

    return Response.json({ success: true, savedJob })
  } catch (error) {
    console.error('Server error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(request) {
  try {
    const supabase = await createSupabaseRouteClient()
    
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const jobId = searchParams.get('jobId')
    
    if (!userId || !jobId) {
      return Response.json({ error: 'User ID and Job ID required' }, { status: 400 })
    }

    const denied = await checkAccount(supabase, userId)
    if (denied) return denied

    const { error } = await supabase
      .from('saved_jobs')
      .delete()
      .eq('user_id', userId)
      .eq('job_id', jobId)

    if (error) {
      console.error('Error removing saved job:', error)
      return Response.json({ error: 'Error removing saved job: ' + error.message }, { status: 500 })
    }

    return Response.json({ success: true })
  } catch (error) {
    console.error('Server error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}