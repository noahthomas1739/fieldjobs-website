import { normalizeJobType } from '@/lib/jobs'
import { createSupabaseAdminClient, createSupabaseRouteClient } from '@/lib/supabase-server'
import { FREE_POST_DAYS } from '@/lib/plans'
import { ensureProfileRow } from '@/lib/profile'
import { NextResponse } from 'next/server'

export async function POST(request) {
  try {
    const supabase = await createSupabaseRouteClient()

    const body = await request.json()
    
    const { userId, jobData } = body

    if (!userId) {
      console.error('❌ Missing userId')
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    if (!jobData) {
      console.error('❌ Missing jobData')
      return NextResponse.json({ error: 'Job data is required' }, { status: 400 })
    }

    const requiredFields = ['title', 'company', 'description']
    const missingFields = requiredFields.filter(field => !jobData[field])
    
    if (missingFields.length > 0) {
      console.error('❌ Missing job fields:', missingFields)
      return NextResponse.json({ 
        error: `Missing required fields: ${missingFields.join(', ')}` 
      }, { status: 400 })
    }

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 })
    if (user.id !== userId) return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    await ensureProfileRow(supabase, user)

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('has_used_free_job')
      .eq('id', userId)
      .single()

    if (profileError) {
      console.error('❌ Profile lookup error:', profileError)
      return NextResponse.json({ 
        error: 'User not found or database error',
        details: profileError.message 
      }, { status: 404 })
    }

    if (profile.has_used_free_job) {
      console.error('❌ User already used free job')
      return NextResponse.json({ 
        error: 'You have already used your free job posting' 
      }, { status: 403 })
    }

    const expirationDate = new Date()
    expirationDate.setDate(expirationDate.getDate() + FREE_POST_DAYS)

    // Prepare job data with multiple fallback attempts
    const baseJobData = {
      title: jobData.title,
      company: jobData.company,
      description: jobData.description,
      employer_id: userId,
      is_free_job: true,
      free_job_expires_at: expirationDate.toISOString(),
      status: 'active',
      active: true,
      created_at: new Date().toISOString(),
      contact_email: jobData.contactEmail || jobData.contact_email || '',
      hourly_rate: jobData.hourlyRate || jobData.hourly_rate || jobData.salary_range || 'Competitive',
      region: jobData.region || jobData.location || '',
      requirements: jobData.requirements || '',
      benefits: jobData.benefits || '',
      duration: jobData.duration || '',
      start_date: jobData.startDate || null,
      classification: jobData.classification || '',
      primary_industry: jobData.industry || jobData.primary_industry || jobData.category || 'Technical',
      cost_description: jobData.cost_description || '',
      views: 0,
      urgent: false,
      high_pay: false,
      popular: false,
      is_featured: false,
      is_urgent: false
    }

    // Multiple attempts with different valid values
    const attemptConfigurations = [
      {
        job_type: normalizeJobType(jobData.job_type || jobData.jobType, 'in-house'),
        payment_type: 'free' // Since this is a free job, use 'free' payment type
      },
      {
        job_type: 'in-house',
        payment_type: 'free'
      },
      {
        job_type: 'project-hire', 
        payment_type: 'free'
      },
      {
        job_type: 'in-house',
        payment_type: 'single' // Fallback to single payment
      },
      {
        job_type: 'project-hire',
        payment_type: 'single'
      }
    ]

    let finalJob = null
    let lastError = null

    for (let i = 0; i < attemptConfigurations.length; i++) {
      const config = attemptConfigurations[i]
      const jobInsertData = { ...baseJobData, ...config }

      const { data: job, error: jobError } = await supabase
        .from('jobs')
        .insert(jobInsertData)
        .select()
        .single()

      if (jobError) {
        console.error(`❌ Attempt ${i + 1} failed:`, jobError)
        lastError = jobError
        
        // If this is a constraint error, continue to next attempt
        if (jobError.code === '23514') {
          continue
        } else {
          // If it's not a constraint error, this is a different problem
          return NextResponse.json({ 
            error: 'Failed to create job posting',
            details: jobError.message,
            hint: jobError.hint
          }, { status: 500 })
        }
      } else {
        finalJob = job
        break
      }
    }

    // If all attempts failed
    if (!finalJob) {
      console.error('❌ All job creation attempts failed. Last error:', lastError)
      return NextResponse.json({ 
        error: 'Failed to create job posting - all configurations failed',
        details: lastError?.message || 'Unknown database constraint error',
        hint: 'Please check database constraints for job_type and payment_type fields'
      }, { status: 500 })
    }

    // Update user profile to mark free job as used
    const { error: updateError } = await createSupabaseAdminClient()
      .from('profiles')
      .update({ has_used_free_job: true })
      .eq('id', userId)

    if (updateError) {
      console.error('⚠️ Profile update error (job still created):', updateError)
    }

    return NextResponse.json({
      success: true,
      job: finalJob,
      expiresAt: expirationDate.toISOString(),
      message: `Congratulations! Your first job is now posted FREE for ${FREE_POST_DAYS} days!`
    })
  } catch (error) {
    console.error('💥 Unexpected error in free job creation:', error)
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    }, { status: 500 })
  }
}