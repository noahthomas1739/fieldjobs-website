import { NextResponse } from 'next/server'
import { createSupabaseAdminClient, createSupabaseRouteClient, isEmployerAccount } from '@/lib/supabase-server'

export async function GET(request) {
  try {
    const supabase = await createSupabaseRouteClient()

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

    if (!(await isEmployerAccount(supabase, user))) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Also for posts that have ended, which visitors can't read.
    const query = createSupabaseAdminClient()
      .from('applications')
      .select('resume_url, first_name, last_name, jobs!inner(employer_id)')
      .eq('jobs.employer_id', user.id)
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

    // Named after the applicant, so a folder of downloads makes sense later.
    const person = [application.first_name, application.last_name].filter(Boolean).join(' ')
    const filename = encodeURIComponent(`${person} résumé.pdf`.trim()).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)

    return new NextResponse(response.body, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="resume.pdf"; filename*=UTF-8''${filename}`,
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
