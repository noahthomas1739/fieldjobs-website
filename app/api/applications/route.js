import { NextResponse } from 'next/server'
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'

// Function to trigger first application prompt for free jobs
const triggerFirstApplicationPrompt = async (supabase, jobId, employerId) => {
  try {
    console.log(`🔔 Checking if first application prompt needed for job ${jobId}`)
    
    // Check if job is a free job
    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .select('is_free_job, title, user_id')
      .eq('id', jobId)
      .single()

    if (jobError || !job) {
      console.error('Error fetching job for prompt:', jobError)
      return
    }

    if (!job.is_free_job) {
      console.log('Job is not a free job, skipping prompt')
      return
    }

    // Check if this is the first application
    const { data: existingApplications, error: appError } = await supabase
      .from('applications')
      .select('id')
      .eq('job_id', jobId)

    if (appError) {
      console.error('Error checking existing applications:', appError)
      return
    }

    const applicationCount = existingApplications?.length || 0
    console.log(`📊 Application count for job ${jobId}: ${applicationCount}`)

    if (applicationCount === 1) { // This is the first application
      // Check if prompt already exists
      const { data: existingPrompt, error: promptError } = await supabase
        .from('upgrade_prompts')
        .select('id')
        .eq('job_id', jobId)
        .eq('prompt_type', 'first_application')
        .single()

      if (promptError && promptError.code !== 'PGRST116') { // PGRST116 = no rows returned
        console.error('Error checking existing prompt:', promptError)
        return
      }

      if (!existingPrompt) {
        // Create first application prompt
        const { error: insertError } = await supabase
          .from('upgrade_prompts')
          .insert({
            user_id: employerId,
            job_id: jobId,
            prompt_type: 'first_application',
            triggered_at: new Date().toISOString()
          })

        if (insertError) {
          console.error('Error creating upgrade prompt:', insertError)
        } else {
          console.log(`✅ Created first application prompt for job ${jobId}`)
        }
      }
    }
  } catch (error) {
    console.error('Error in triggerFirstApplicationPrompt:', error)
  }
}

export async function GET(request) {
  try {
    console.log('🔍 Applications API called')
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const employerId = searchParams.get('employerId')

    console.log('📋 Parameters:', { userId, employerId })

    const cookieStore = await cookies()
    const supabase = createRouteHandlerClient({ 
      cookies: () => cookieStore 
    })

    if (!userId && !employerId) {
      return NextResponse.json(
        { error: 'User ID or Employer ID required' },
        { status: 400 }
      )
    }

    let applications = []

    if (userId) {
      console.log('👤 Fetching applications for job seeker:', userId)
      
      // Use correct column name: applicant_id
      const { data: userApps, error: userError } = await supabase
        .from('applications')
        .select(`
          *,
          jobs!inner(id, title, company, user_id, status)
        `)
        .eq('applicant_id', userId)
        .order('applied_at', { ascending: false })

      if (userError) {
        console.error('❌ Error fetching user applications:', userError)
        return NextResponse.json({
          error: 'Failed to fetch user applications',
          details: userError.message
        }, { status: 500 })
      }

      applications = userApps || []
      console.log('📊 Found', applications.length, 'applications for user')

    } else if (employerId) {
      console.log('🏢 Fetching applications for employer:', employerId)
      
      // Get applications for employer's jobs using user_id
      const { data: employerApps, error: appsError } = await supabase
        .from('applications')
        .select(`
          *,
          jobs!inner(id, title, company, user_id, status)
        `)
        .eq('jobs.user_id', employerId)
        .order('applied_at', { ascending: false })

      if (appsError) {
        console.error('❌ Error fetching employer applications:', appsError)
        return NextResponse.json({
          error: 'Failed to fetch employer applications',
          details: appsError.message
        }, { status: 500 })
      }

      applications = employerApps || []
      console.log('📊 Found', applications.length, 'applications for employer')
    }

    console.log('✅ Applications fetched successfully')

    return NextResponse.json({
      success: true,
      applications: applications,
      count: applications.length
    })

  } catch (error) {
    console.error('💥 Unexpected error in applications API:', error)
    return NextResponse.json({
      error: 'Internal server error',
      details: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    console.log('📝 Creating new application')
    
    const { 
      jobId, userId, firstName, lastName, email, phone, classification,
      // External job fields
      isExternal, externalUrl, externalSource, jobTitle, company 
    } = await request.json()

    const cookieStore = await cookies()
    const supabase = createRouteHandlerClient({ 
      cookies: () => cookieStore 
    })

    if (!userId || !firstName || !lastName || !email || !phone) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Handle EXTERNAL job applications differently
    if (isExternal) {
      console.log('📝 Processing external job application')
      
      // Check if already expressed interest in this external job
      const { data: existingInterest, error: checkExtError } = await supabase
        .from('external_job_interests')
        .select('id')
        .eq('external_job_id', jobId)
        .eq('user_id', userId)
        .single()

      if (checkExtError && checkExtError.code !== 'PGRST116') {
        // Table might not exist yet, continue anyway
        console.log('Note: external_job_interests table may not exist')
      }

      if (existingInterest) {
        return NextResponse.json(
          { error: 'You have already expressed interest in this job' },
          { status: 409 }
        )
      }

      // Try to store the interest (table may not exist)
      try {
        await supabase
          .from('external_job_interests')
          .insert({
            external_job_id: jobId,
            user_id: userId,
            first_name: firstName,
            last_name: lastName,
            email: email,
            phone: phone,
            classification: classification || '',
            job_title: jobTitle,
            company: company,
            external_url: externalUrl,
            source: externalSource,
            created_at: new Date().toISOString()
          })
        console.log('✅ External job interest saved')
      } catch (extErr) {
        console.log('Note: Could not save to external_job_interests (table may not exist)')
      }

      let employerNotified = false
      try {
        const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://field-job.com'
        const emailRes = await fetch(`${baseUrl}/api/send-application-emails`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            isExternal: true,
            aggregatedJobId: jobId,
            applicantEmail: email,
            applicantName: `${firstName} ${lastName}`,
            applicantPhone: phone,
            classification: classification || '',
            jobTitle: jobTitle,
            company: company,
            externalUrl: externalUrl,
            source: externalSource
          })
        })
        const emailJson = await emailRes.json().catch(() => ({}))
        employerNotified = !!emailJson.employerNotified
        console.log('📧 External employer alert result', emailJson)
      } catch (emailErr) {
        console.error('📧 Failed to send external job confirmation:', emailErr)
      }

      return NextResponse.json({
        success: true,
        employerNotified,
        message: employerNotified
          ? 'Application submitted. The employer was notified at the contact on file for this listing.'
          : 'Application saved on FieldJobs. This listing did not include a recruiting email we could verify, so the employer was not emailed automatically.',
        isExternal: true
      })
    }

    // STANDARD internal job application flow
    if (!jobId) {
      return NextResponse.json(
        { error: 'Job ID required for internal jobs' },
        { status: 400 }
      )
    }

    // Check if user has already applied to this job using correct column name
    const { data: existingApplication, error: checkError } = await supabase
      .from('applications')
      .select('id')
      .eq('job_id', jobId)
      .eq('applicant_id', userId) // Using correct column name
      .single()

    if (checkError && checkError.code !== 'PGRST116') { // PGRST116 = no rows returned
      console.error('Error checking existing application:', checkError)
      return NextResponse.json(
        { error: 'Database error while checking application' },
        { status: 500 }
      )
    }

    if (existingApplication) {
      return NextResponse.json(
        { error: 'You have already applied to this job' },
        { status: 409 }
      )
    }

    // Get job details including user_id
    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .select('id, title, company, user_id, is_free_job')
      .eq('id', jobId)
      .single()

    if (jobError) {
      console.error('Error fetching job:', jobError)
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      )
    }

    // Get user's resume from profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('resume_url')
      .eq('id', userId)
      .single()

    if (profileError) {
      console.error('Error fetching user profile:', profileError)
    }

    // Create the application with correct schema
    const applicationData = {
      job_id: jobId,
      applicant_id: userId, // Using correct column name
      first_name: firstName,
      last_name: lastName,
      email: email,
      phone: phone,
      classification: classification || '',
      status: 'pending',
      resume_url: profile?.resume_url || null, // Auto-attach resume if available
      applied_at: new Date().toISOString(),
      created_at: new Date().toISOString()
    }

    console.log('📝 Attempting to create application with data:', applicationData)

    const { data: application, error: applicationError } = await supabase
      .from('applications')
      .insert(applicationData)
      .select()
      .single()

    if (applicationError) {
      console.error('❌ Error creating application:', applicationError)
      console.error('❌ Application data that failed:', applicationData)
      console.error('❌ Error details:', {
        code: applicationError.code,
        message: applicationError.message,
        details: applicationError.details,
        hint: applicationError.hint
      })
      return NextResponse.json(
        { error: 'Failed to submit application',
          details: applicationError.message },
        { status: 500 }
      )
    }

    if (!application) {
      console.error('❌ Application creation returned no data and no error')
      return NextResponse.json(
        { error: 'Application creation failed - no data returned' },
        { status: 500 }
      )
    }

    console.log('✅ Application created successfully')
    console.log('📧 Application ID for email:', application.id)
    console.log('📧 Application data:', {
      id: application.id,
      job_id: application.job_id,
      applicant_id: application.applicant_id,
      created_at: application.created_at
    })

    // Send application emails
    try {
      // Add small delay to ensure application is fully committed
      await new Promise(resolve => setTimeout(resolve, 500))
      
      console.log('📧 Calling email API with application ID:', application.id)
      
      const emailResponse = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'https://field-jobs.co'}/api/send-application-emails`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicationId: application.id,
          jobId: jobId,
          applicantId: userId,
          employerId: job.user_id
        })
      })
      
      if (emailResponse.ok) {
        console.log('📧 Application emails sent successfully')
      } else {
        console.error('📧 Failed to send application emails')
      }
    } catch (emailError) {
      console.error('📧 Email sending error:', emailError)
    }

    // Trigger first application prompt for free jobs
    if (job.is_free_job && job.user_id) {
      await triggerFirstApplicationPrompt(supabase, jobId, job.user_id)
    }

    return NextResponse.json({
      success: true,
      message: 'Application submitted successfully',
      application: {
        id: application.id,
        job_title: job.title,
        company: job.company,
        applied_at: application.applied_at
      }
    })

  } catch (error) {
    console.error('Error submitting application:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function PUT(request) {
  try {
    console.log('🚨 PUT METHOD CALLED - Starting application status update')
    console.log('🔄 Updating application status')
    
    const { applicationId, status, userId } = await request.json()
    console.log('📥 Request body:', { applicationId, status, userId })
    
    const cookieStore = await cookies()
    const supabase = createRouteHandlerClient({ 
      cookies: () => cookieStore 
    })

    if (!applicationId || !status || !userId) {
      console.error('❌ Missing required fields:', { applicationId, status, userId })
      return NextResponse.json(
        { error: 'Missing required fields: applicationId, status, userId' },
        { status: 400 }
      )
    }

    console.log('🔍 Looking for application:', applicationId, 'for user:', userId)

    // First get the application
    const { data: application, error: fetchError } = await supabase
      .from('applications')
      .select('*')
      .eq('id', applicationId)
      .single()

    console.log('🔍 Application fetch result:', { application, fetchError })

    if (fetchError) {
      console.error('❌ Error fetching application:', fetchError)
      return NextResponse.json(
        { error: 'Application not found: ' + fetchError.message },
        { status: 404 }
      )
    }

    if (!application) {
      console.error('❌ Application not found')
      return NextResponse.json(
        { error: 'Application not found' },
        { status: 404 }
      )
    }

    console.log('✅ Found application:', application.id, 'for job:', application.job_id)

    // Then get the job to verify employer
    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .select('user_id')
      .eq('id', application.job_id)
      .single()

    console.log('🔍 Job fetch result:', { job, jobError, jobId: application.job_id })

    if (jobError || !job) {
      console.error('❌ Error fetching job:', jobError)
      return NextResponse.json(
        { error: 'Job not found for this application' },
        { status: 404 }
      )
    }

    console.log('✅ Found job with employer:', job.user_id, 'requesting user:', userId)
    console.log('🔍 User ID type:', typeof job.user_id, 'Requesting User ID type:', typeof userId)
    console.log('🔍 User ID === Requesting User ID:', job.user_id === userId)
    console.log('🔍 User ID == Requesting User ID:', job.user_id == userId)

    // Check if user is the employer of the job (handle string/UUID comparison)
    if (job.user_id !== userId && job.user_id !== String(userId)) {
      console.error('❌ Unauthorized: User', userId, 'is not employer', job.user_id)
      return NextResponse.json(
        { error: 'Unauthorized: You can only update applications for your jobs' },
        { status: 403 }
      )
    }

    // Update application status using service role to bypass RLS
    console.log('🔄 Attempting database update for application:', applicationId)
    console.log('📝 Status being set:', status)
    
    // Create service role client to bypass RLS for this update
    const { createClient } = require('@supabase/supabase-js')
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    )
    
    // Use the status value directly - database constraint should allow it
    console.log('🔍 Current application status:', application.status)
    console.log('🔍 Setting status to:', status)
    
    const dbStatus = status
    
    const { data: updatedApplications, error: updateError } = await supabaseAdmin
      .from('applications')
      .update({ 
        status: dbStatus
      })
      .eq('id', applicationId)
      .select()

    const updatedApplication = updatedApplications?.[0]

    if (updateError) {
      console.error('❌ Database update error:', updateError)
      return NextResponse.json(
        { error: 'Failed to update application status: ' + updateError.message },
        { status: 500 }
      )
    }

    if (!updatedApplication) {
      console.error('❌ No application was updated - possibly wrong ID or permissions')
      return NextResponse.json(
        { error: 'No application was updated. Check application ID and permissions.' },
        { status: 404 }
      )
    }

    console.log('✅ Application status updated successfully:', updatedApplication)

    return NextResponse.json({
      success: true,
      message: 'Application status updated successfully',
      application: updatedApplication
    })

  } catch (error) {
    console.error('Error updating application status:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}