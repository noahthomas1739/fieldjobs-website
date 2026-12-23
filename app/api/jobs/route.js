import { isOverdue } from '@/lib/employer'
import { deleteJob, normalizeJobType } from '@/lib/jobs'
import { byNewest, fetchExternalJobs, toEmployerListing } from '@/lib/public-jobs'
import { currentSubscription, postAllowance } from '@/lib/subscriptions'
import { checkAccount, createSupabaseRouteClient } from '@/lib/supabase-server'

export async function GET(request) {
  try {
    const supabase = await createSupabaseRouteClient()
    
    const { searchParams } = new URL(request.url)
    
    // Get query parameters for filtering
    const userId = searchParams.get('userId') // Added for dashboard support
    const search = searchParams.get('search') || ''
    const region = searchParams.get('region') || ''
    const jobType = searchParams.get('jobType') || ''
    const industry = searchParams.get('industry') || ''
    const urgent = searchParams.get('urgent')
    const limit = parseInt(searchParams.get('limit')) || 50

    // Build the query - include new featured/urgent columns
    let query = supabase
      .from('jobs')
      .select('*, is_featured, featured_until, is_urgent, urgent_until')

    // Handle userId for dashboard vs public listings
    if (userId) {
      // For employer dashboard - get user's active jobs only
      query = query.eq('employer_id', userId)
      query = query.eq('active', true) // Only show active jobs
      query = query.neq('status', 'deleted') // Exclude deleted jobs
      // Sort by creation date for dashboard
      query = query.order('created_at', { ascending: false })
    } else {
      // For public listings - only active jobs
      query = query.eq('active', true)
      // Sort featured jobs first, then by creation date for public
      query = query
        .order('is_featured', { ascending: false })
        .order('created_at', { ascending: false })
    }

    // Apply filters (only for public listings)
    if (!userId) {
      if (search) {
        query = query.or(`title.ilike.%${search}%,company.ilike.%${search}%,description.ilike.%${search}%`)
      }
      
      if (region) {
        query = query.eq('region', region)
      }
      
      if (jobType) {
        query = query.eq('job_type', jobType)
      }
      
      if (industry) {
        query = query.eq('primary_industry', industry)
      }
      
      if (urgent === 'true') {
        // Check both old urgent column and new is_urgent column
        query = query.or('urgent.eq.true,is_urgent.eq.true')
      }
    }
    
    // Apply limit
    query = query.limit(limit)

    const { data: jobs, error } = await query

    if (error) {
      console.error('Database error:', error)
      return Response.json({ error: 'Database error: ' + error.message }, { status: 500 })
    }

    // Public listings also include jobs gathered from external sources
    const externalJobs = userId ? [] : await fetchExternalJobs(supabase, limit)
    const allJobs = [...jobs.map(toEmployerListing), ...externalJobs].sort(byNewest)

    return Response.json({ 
      jobs: allJobs,
      success: true, // Add for dashboard compatibility
      total: allJobs.length,
      count: allJobs.length // Add for dashboard compatibility
    })
  } catch (error) {
    console.error('Server error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const supabase = await createSupabaseRouteClient()
    
    const jobData = await request.json()

    // Handle both formats (existing and dashboard)
    const {
      employerId,
      userId, // Dashboard format
      title,
      company,
      description,
      requirements,
      contactEmail,
      contactPhone,
      region,
      hourlyRate,
      duration,
      startDate,
      endDate, // Added for date handling
      applicationDeadline, // Added for date handling
      jobType,
      primaryIndustry,
      industry, // Dashboard format
      classification,
      benefits,
      urgent = false,
      highPriority = false,
      expiresAt,
      // New featured/urgent parameters
      isFeatured = false,
      featuredUntil = null,
      isUrgent = false,
      urgentUntil = null
    } = jobData

    // Use either employerId or userId
    const finalEmployerId = employerId || userId
    const finalIndustry = primaryIndustry || industry

    const denied = await checkAccount(supabase, finalEmployerId)
    if (denied) return denied

    // The free post has an endpoint of its own, and never uses up a paid slot
    const { data: activeJobs, error: activeError } = await supabase
      .from('jobs')
      .select('id, is_free_job')
      .eq('employer_id', finalEmployerId)
      .eq('active', true)
    if (activeError) throw activeError
    const paidJobsCount = activeJobs.filter((job) => !job.is_free_job).length

    const subscription = await currentSubscription(supabase, finalEmployerId)
    const { limit } = await postAllowance(supabase, finalEmployerId, subscription)

    if (paidJobsCount >= limit) {
      return Response.json({
        error: isOverdue(subscription) ? 'Your last payment didn’t go through, so your plan can’t publish yet'
          : limit ? `All ${limit} of your posts are live` : 'You need a plan or a single post to publish',
        needsUpgrade: true
      }, { status: 403 })
    }

    // Validate required fields (removed contactEmail/contactPhone as employers reach out to seekers)
    if (!finalEmployerId || !title || !company || !description || !region || !hourlyRate) {
      return Response.json({ 
        error: 'Missing required fields: title, company, description, region, and hourly rate are required' 
      }, { status: 400 })
    }

    const { data: job, error } = await supabase
      .from('jobs')
      .insert([{
        employer_id: finalEmployerId,
        title: title.trim(),
        company: company.trim(),
        description: description.trim(),
        requirements: requirements || '',
        contact_email: contactEmail ? contactEmail.trim() : '', // Optional - employers reach out to seekers
        contact_phone: contactPhone || '', // Optional - employers reach out to seekers
        region: region,
        hourly_rate: hourlyRate,
        duration: duration || '',
        start_date: startDate || null,
        end_date: endDate || null,
        application_deadline: applicationDeadline || null,
        industry: finalIndustry || '',
        classification: classification || '',
        benefits: benefits || '',
        job_type: normalizeJobType(jobType),
        primary_industry: finalIndustry || '',
        active: true,
        urgent: urgent, // Keep old urgent for backward compatibility
        high_priority: highPriority,
        popular: false,
        expiry_date: expiresAt || new Date(Date.now() + 60 * 24 * 60 * 60 * 1000), // 60 days default
        payment_type: 'single',
        cost_description: hourlyRate,
        status: 'active',
        views: 0,
        // New featured/urgent columns
        is_featured: isFeatured,
        featured_until: featuredUntil,
        is_urgent: isUrgent,
        urgent_until: urgentUntil
      }])
      .select()
      .single()

    if (error) {
      console.error('Error creating job:', error)
      return Response.json({ 
        error: 'Error creating job: ' + error.message 
      }, { status: 500 })
    }

    return Response.json({ 
      success: true, 
      job,
      message: 'Job posted successfully!' 
    })
  } catch (error) {
    console.error('Server error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(request) {
  try {
    const jobData = await request.json()
    
    const {
      jobId,
      id, // Dashboard format
      employerId,
      userId, // Dashboard format
      title,
      company,
      description,
      requirements,
      contactEmail,
      contactPhone,
      region,
      hourlyRate,
      duration,
      startDate,
      endDate,
      applicationDeadline,
      industry,
      classification,
      benefits,
      jobType,
      primaryIndustry,
      urgent,
      highPriority,
      active,
      status,
      // New featured/urgent parameters
      isFeatured,
      featuredUntil,
      isUrgent,
      urgentUntil
    } = jobData

    // Use either format
    const finalJobId = jobId || id
    const finalEmployerId = employerId || userId

    if (!finalJobId || !finalEmployerId) {
      return Response.json({ 
        error: 'Job ID and Employer ID are required' 
      }, { status: 400 })
    }

    const supabase = await createSupabaseRouteClient()
    const denied = await checkAccount(supabase, finalEmployerId)
    if (denied) return denied

    const updateData = {}
    
    if (title !== undefined) updateData.title = title.trim()
    if (company !== undefined) updateData.company = company.trim()
    if (description !== undefined) updateData.description = description.trim()
    if (requirements !== undefined) updateData.requirements = requirements
    if (contactEmail !== undefined) updateData.contact_email = contactEmail.trim()
    if (contactPhone !== undefined) updateData.contact_phone = contactPhone
    if (region !== undefined) updateData.region = region
    if (hourlyRate !== undefined) updateData.hourly_rate = hourlyRate
    if (duration !== undefined) updateData.duration = duration
    if (startDate !== undefined) updateData.start_date = startDate || null
    if (endDate !== undefined) updateData.end_date = endDate || null
    if (applicationDeadline !== undefined) updateData.application_deadline = applicationDeadline || null
    if (industry !== undefined) {
      updateData.industry = industry
      updateData.primary_industry = industry
    }
    if (classification !== undefined) updateData.classification = classification
    if (benefits !== undefined) updateData.benefits = benefits
    if (jobType !== undefined) updateData.job_type = normalizeJobType(jobType)
    if (primaryIndustry !== undefined) updateData.primary_industry = primaryIndustry
    if (urgent !== undefined) updateData.urgent = urgent
    if (highPriority !== undefined) updateData.high_priority = highPriority
    if (active !== undefined) updateData.active = active
    if (status !== undefined) updateData.status = status
    
    // New featured/urgent updates
    if (isFeatured !== undefined) updateData.is_featured = isFeatured
    if (featuredUntil !== undefined) updateData.featured_until = featuredUntil
    if (isUrgent !== undefined) updateData.is_urgent = isUrgent
    if (urgentUntil !== undefined) updateData.urgent_until = urgentUntil
    
    updateData.updated_at = new Date().toISOString()

    const { data: job, error } = await supabase
      .from('jobs')
      .update(updateData)
      .eq('id', finalJobId)
      .eq('employer_id', finalEmployerId) // Security: only update own jobs
      .select()
      .single()

    if (error) {
      console.error('Error updating job:', error)
      return Response.json({ 
        error: 'Error updating job: ' + error.message 
      }, { status: 500 })
    }

    return Response.json({ success: true, job })
  } catch (error) {
    console.error('Server error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(request) {
  const { searchParams } = new URL(request.url)
  return deleteJob(searchParams.get('jobId'), searchParams.get('employerId') || searchParams.get('userId'))
}
