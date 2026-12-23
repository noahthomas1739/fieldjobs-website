import { checkAccount, createSupabaseRouteClient } from '@/lib/supabase-server'

const DAYS = 30

/** Empty daily totals, oldest first, so days with no activity still show as zero. */
function lastDays(count) {
  return Array.from({ length: count }, (_, index) => ({
    date: new Date(Date.now() - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10),
    views: 0,
    applications: 0,
  }))
}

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

    // Get user's jobs
    const { data: jobs, error: jobsError } = await supabase
      .from('jobs')
      .select('id, title, created_at')
      .eq('employer_id', userId)
      .eq('active', true)

    if (jobsError) {
      console.error('❌ Error fetching jobs:', jobsError)
      console.error('❌ User ID:', userId)
      console.error('❌ Error details:', {
        code: jobsError.code,
        message: jobsError.message,
        details: jobsError.details,
        hint: jobsError.hint
      })
      return Response.json({ error: 'Failed to fetch jobs', details: jobsError.message }, { status: 500 })
    }

    const analytics = {
      totalViews: 0,
      totalApplications: 0,
      activeJobs: jobs?.length || 0,
      jobDetails: [],
      daily: lastDays(DAYS)
    }
    const days = new Map(analytics.daily.map((day) => [day.date, day]))
    const count = (key, date) => {
      const day = days.get(String(date || '').slice(0, 10))
      if (day) day[key] += 1
    }
    
    for (const job of jobs || []) {
      // Get application count for this job
      const { data: applications, error: appError } = await supabase
        .from('applications')
        .select('id, created_at, status')
        .eq('job_id', job.id)
      
      if (appError) {
        console.error('Error fetching applications:', appError)
        continue
      }

      // Get view count for this job
      let jobViews = 0
      try {
        const { data: views, error: viewsError } = await supabase
          .from('job_views')
          .select('id, viewed_at')
          .eq('job_id', job.id)
        
        if (viewsError) {
          // If table doesn't exist, just use 0 views
          jobViews = 0
        } else {
          jobViews = views?.length || 0
          for (const view of views || []) count('views', view.viewed_at)
        }
      } catch (error) {
        jobViews = 0
      }

      const jobApplications = applications?.length || 0
      for (const application of applications || []) count('applications', application.created_at)

      analytics.totalViews += jobViews
      analytics.totalApplications += jobApplications
      
      analytics.jobDetails.push({
        jobId: job.id,
        jobTitle: job.title,
        views: jobViews,
        applications: jobApplications,
        applicationRate: jobViews > 0 ? Math.round((jobApplications / jobViews) * 100) : 0
      })
    }

    return Response.json({ 
      success: true, 
      analytics 
    })
  } catch (error) {
    console.error('Server error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}