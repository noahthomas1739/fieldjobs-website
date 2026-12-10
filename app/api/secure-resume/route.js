import { NextResponse } from 'next/server'
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'

export async function GET(request) {
  try {
    const cookieStore = await cookies()
    const supabase = createRouteHandlerClient({ cookies: () => cookieStore })

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Sign in to view this résumé' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const applicationId = searchParams.get('applicationId')
    const resumeUrl = searchParams.get('url')
    if (!applicationId && !resumeUrl) {
      return NextResponse.json({ error: 'Résumé link not found' }, { status: 404 })
    }

    let isEmployer = user.user_metadata?.account_type === 'employer'
    if (!isEmployer) {
      const { data: profile } = await supabase.from('profiles').select('account_type').eq('id', user.id).single()
      isEmployer = profile?.account_type === 'employer'
    }
    if (!isEmployer) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const query = supabase
      .from('applications')
      .select('resume_url, jobs!inner(user_id)')
      .eq('jobs.user_id', user.id)
    if (applicationId) query.eq('id', applicationId)
    else query.eq('resume_url', resumeUrl)

    const { data: application, error: applicationError } = await query.limit(1).maybeSingle()
    if (applicationError) {
      console.error('Error checking résumé application:', applicationError)
      return NextResponse.json({ error: 'Could not open résumé' }, { status: 500 })
    }
    if (!application) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    let storageUrl
    try {
      storageUrl = new URL(application.resume_url)
    } catch {
      return NextResponse.json({ error: 'Résumé link not found' }, { status: 404 })
    }
    const storageOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
    if (storageUrl.origin !== storageOrigin || !/^\/storage\/v1\/object\/(public|sign)\/resumes\/.+\.pdf$/i.test(storageUrl.pathname)) {
      return NextResponse.json({ error: 'Résumé link not found' }, { status: 404 })
    }

    const response = await fetch(storageUrl, { cache: 'no-store', redirect: 'error' })
    if (!response.ok || !response.headers.get('content-type')?.includes('application/pdf')) {
      return NextResponse.json({ error: 'Résumé not found' }, { status: 404 })
    }

    return new NextResponse(response.body, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'inline; filename="resume.pdf"',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
      },
    })
  } catch (error) {
    console.error('Error serving secure resume:', error)
    return NextResponse.json({ error: 'Could not open résumé' }, { status: 500 })
  }
}
