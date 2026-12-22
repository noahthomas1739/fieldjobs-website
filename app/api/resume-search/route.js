// app/api/resume-search/route.js
import { NextResponse } from 'next/server'
import { createSupabaseRouteClient, isEmployerAccount } from '@/lib/supabase-server'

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
    let query = supabase
      .from('profiles')
      .select('*')
      .eq('account_type', 'job_seeker')
      .not('resume_url', 'is', null) // Only profiles with resumes uploaded
      .order('updated_at', { ascending: false })

    // Apply filters
    if (keywords) {
      // PostgREST splits .or() on commas and parentheses, and ilike treats % and _ as wildcards.
      const term = keywords.replace(/[,()"\\%_*]/g, ' ').trim()
      if (term) {
        // skills is a text[] column, so it can't be matched with ilike.
        query = query.or([
          `first_name.ilike.%${term}%`,
          `last_name.ilike.%${term}%`,
          `specialization.ilike.%${term}%`,
          `bio.ilike.%${term}%`,
          `skills.ov.{${term.split(/\s+/).join(',')}}`,
        ].join(','))
      }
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

    return NextResponse.json({
      success: true,
      profiles: profiles || [],
      count: profiles?.length || 0
    })
  } catch (error) {
    console.error('❌ Resume search server error:', error)
    return NextResponse.json({ 
      success: false, 
      error: 'Server error during resume search' 
    }, { status: 500 })
  }
}