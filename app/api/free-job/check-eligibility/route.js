import { createSupabaseRouteClient } from '@/lib/supabase-server'
import { ensureProfileRow } from '@/lib/profile'
import { NextResponse } from 'next/server'

export async function GET(request) {
  try {
    const supabase = await createSupabaseRouteClient()

    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')

    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 })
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
      console.error('Error checking profile:', profileError)
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
    }

    const isEligible = !profile.has_used_free_job

    return NextResponse.json({
      success: true,
      eligible: isEligible,
      reason: isEligible ? 'Eligible for free job' : 'User has already used free job'
    })
  } catch (error) {
    console.error('Error checking free job eligibility:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
