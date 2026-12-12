// app/api/view-resume-secure/route.js
// Opens résumés in Google Docs Viewer.

import { NextResponse } from 'next/server'
import { createSupabaseRouteClient, isEmployerAccount } from '@/lib/supabase-server'

export async function GET(request) {
  try {
    const supabase = await createSupabaseRouteClient()

    // Get current user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized - please log in' }, { status: 401 })
    }

    if (!(await isEmployerAccount(supabase, user))) {
      return NextResponse.json({ error: 'Access denied - employers only' }, { status: 403 })
    }

    // Get the resume URL from query parameters
    const { searchParams } = new URL(request.url)
    const resumeUrl = searchParams.get('url')
    
    if (!resumeUrl) {
      return NextResponse.json({ error: 'Resume URL is required' }, { status: 400 })
    }

    // Open Word résumés in the existing document viewer.
    const encodedUrl = encodeURIComponent(resumeUrl)
    const viewerUrl = `https://docs.google.com/gview?url=${encodedUrl}&embedded=false`

    return NextResponse.redirect(viewerUrl)

  } catch (error) {
    console.error('View resume error:', error)
    return NextResponse.json({ error: 'Failed to open resume' }, { status: 500 })
  }
}

