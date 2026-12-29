import { NextResponse } from 'next/server'
import { toCandidate, unlockedProfileIds } from '@/lib/candidates'
import { searchFor } from '@/lib/listings'
import { rangesFor } from '@/lib/options'
import { PROFILE_SEEKER_TYPES } from '@/lib/account'
import { createSupabaseAdminClient, createSupabaseRouteClient, isEmployerAccount } from '@/lib/supabase-server'

const SHOWN = 50
// The most rows the database returns at once. Location and level narrow it down before this applies.
const SEARCHED = 1000

const plainText = (value) => (value || '').replace(/[%*\\]/g, ' ').replace(/\s+/g, ' ').trim()

export async function GET(request) {
  try {
    const supabase = await createSupabaseRouteClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 })
    if (!(await isEmployerAccount(supabase, user))) {
      return NextResponse.json({ error: 'Employer account required' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const keywords = plainText(searchParams.get('keywords'))
    const location = plainText(searchParams.get('location'))
    const classification = searchParams.get('classification')
    const unlocked = await unlockedProfileIds(user.id)

    // Job seekers who have a résumé on file, most recently active first
    let query = createSupabaseAdminClient()
      .from('profiles')
      .select('*')
      .in('account_type', PROFILE_SEEKER_TYPES)
      .not('resume_url', 'is', null)
      .order('updated_at', { ascending: false })

    if (location) query = query.ilike('location', `%${location}%`)
    // Older profiles hold a range of years where newer ones hold a level.
    if (classification) query = query.in('classification', [classification, ...rangesFor(classification)])
    if (searchParams.get('unlocked') === 'true') {
      if (!unlocked.size) return NextResponse.json({ success: true, profiles: [], count: 0 })
      query = query.in('id', [...unlocked])
    }

    const { data, error } = await query.limit(keywords ? SEARCHED : SHOWN)
    if (error) {
      console.error('Resume search failed:', error)
      return NextResponse.json({ success: false, error: 'Search is not working right now' }, { status: 500 })
    }

    // Keywords are matched here because skills are a list, and the database can only compare whole entries in one:
    // "NDT" has to find "NDT Level II". Surnames count only for people whose surname this employer has paid to see.
    const matches = searchFor(keywords)
    const profiles = data
      .filter((profile) => matches(profile.first_name, unlocked.has(profile.id) && profile.last_name, profile.specialization, profile.bio, [profile.skills].flat().join(' ')))
      .slice(0, SHOWN)

    return NextResponse.json({
      success: true,
      profiles: profiles.map((profile) => toCandidate(profile, unlocked.has(profile.id))),
      count: profiles.length,
    })
  } catch (error) {
    console.error('Resume search server error:', error)
    return NextResponse.json({ success: false, error: 'Server error during resume search' }, { status: 500 })
  }
}
