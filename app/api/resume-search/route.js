// app/api/resume-search/route.js
import { NextResponse } from 'next/server'
import { contactDetails } from '@/lib/candidates'
import { createSupabaseAdminClient, createSupabaseRouteClient, isEmployerAccount } from '@/lib/supabase-server'

export async function GET(request) {
  try {
    const supabase = await createSupabaseRouteClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 })
    if (!(await isEmployerAccount(supabase, user))) {
      return NextResponse.json({ error: 'Employer account required' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    
    // Extract search parameters
    const keywords = searchParams.get('keywords') || ''
    const location = searchParams.get('location') || ''
    const classification = searchParams.get('classification') || ''

    // Build the query - search profiles table for job seekers with resumes
    const admin = createSupabaseAdminClient()
    let query = admin
      .from('profiles')
      .select('*')
      .eq('account_type', 'job_seeker')
      .not('resume_url', 'is', null) // Only profiles with resumes uploaded
      .order('updated_at', { ascending: false })

    // Apply filters
    if (keywords) {
      // Search in multiple fields for keywords
      query = query.or(`first_name.ilike.%${keywords}%,last_name.ilike.%${keywords}%,specialization.ilike.%${keywords}%,skills.ilike.%${keywords}%,bio.ilike.%${keywords}%`)
    }

    if (location) {
      query = query.ilike('location', `%${location}%`)
    }

    if (classification) {
      query = query.eq('classification', classification)
    }

    // Execute query with limit
    const { data: profiles, error } = await query.limit(50)

    if (error) {
      console.error('❌ Resume search error:', error)
      return NextResponse.json({ 
        success: false, 
        error: 'Failed to search resumes: ' + error.message 
      }, { status: 500 })
    }

    const { data: unlocks, error: unlocksError } = await admin
      .from('profile_unlocks')
      .select('job_seeker_id')
      .eq('employer_id', user.id)
      .in('job_seeker_id', profiles.map((profile) => profile.id))
    if (unlocksError) console.error('❌ Could not read unlocked profiles:', unlocksError)
    const unlocked = new Set((unlocks || []).map((unlock) => unlock.job_seeker_id))

    // Send what the results show. Contact details are added once a credit has been spent on them.
    const results = profiles.map((profile) => ({
      id: profile.id,
      first_name: profile.first_name,
      last_name: profile.last_name?.[0],
      title: profile.title,
      summary: profile.summary,
      skills: [profile.skills].flat().filter(Boolean).join(', '),
      unlocked: unlocked.has(profile.id),
      ...(unlocked.has(profile.id) && contactDetails(profile))
    }))

    return NextResponse.json({
      success: true,
      profiles: results,
      count: results.length
    })
  } catch (error) {
    console.error('❌ Resume search server error:', error)
    return NextResponse.json({ 
      success: false, 
      error: 'Server error during resume search' 
    }, { status: 500 })
  }
}