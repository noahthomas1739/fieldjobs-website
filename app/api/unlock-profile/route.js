// app/api/unlock-profile/route.js
import { NextResponse } from 'next/server'
import { contactDetails, unlockedProfileIds } from '@/lib/candidates'
import { creditBalance, totalCredits } from '@/lib/credits'
import { currentSubscription } from '@/lib/subscriptions'
import { PROFILE_SEEKER_TYPES } from '@/lib/account'
import { checkAccount, createSupabaseAdminClient, createSupabaseRouteClient } from '@/lib/supabase-server'

export async function POST(request) {
  try {
    const supabase = await createSupabaseRouteClient()

    const { profileId, userId } = await request.json()

    if (!profileId || !userId) {
      return NextResponse.json({ 
        success: false, 
        error: 'Profile ID and User ID are required' 
      }, { status: 400 })
    }

    const denied = await checkAccount(supabase, userId)
    if (denied) return denied

    // Look the person up before charging, so a credit is never spent on nobody.
    const admin = createSupabaseAdminClient()
    const { data: candidate, error: candidateError } = await admin
      .from('profiles')
      .select('*')
      .eq('id', profileId)
      .in('account_type', PROFILE_SEEKER_TYPES)
      .maybeSingle()
    if (candidateError) throw candidateError
    if (!candidate) {
      return NextResponse.json({ success: false, error: 'This person is no longer listed' }, { status: 404 })
    }

    const balance = await creditBalance(supabase, userId, await currentSubscription(supabase, userId))
    const credits = totalCredits(balance)

    // Someone already unlocked stays unlocked, without a second charge.
    if ((await unlockedProfileIds(userId, [candidate.id])).has(candidate.id)) {
      return NextResponse.json({ success: true, creditsRemaining: credits, contact: contactDetails(candidate) })
    }

    if (credits < 1) {
      return NextResponse.json({ 
        success: false, 
        error: 'You’re out of résumé credits' 
      }, { status: 400 })
    }

    // This month's credits go first, because the ones people buy never expire.
    const spent = balance.monthly_credits > 0
      ? { monthly_credits: balance.monthly_credits - 1 }
      : { purchased_credits: balance.purchased_credits - 1 }
    const { error: updateError } = await admin
      .from('credit_balances')
      .update({ ...spent, updated_at: new Date().toISOString() })
      .eq('user_id', userId)

    if (updateError) {
      console.error('❌ Error updating credits:', updateError)
      return NextResponse.json({ 
        success: false, 
        error: 'Failed to deduct credit' 
      }, { status: 500 })
    }

    // Remember the unlock, so the details are still there next time.
    const { error: logError } = await admin
      .from('profile_unlocks')
      .insert({
        employer_id: userId,
        job_seeker_id: profileId,
        unlocked_at: new Date().toISOString()
      })

    // The credit is spent either way, so still hand over what was paid for.
    if (logError) console.error('Unlock was not remembered:', logError)

    return NextResponse.json({
      success: true,
      creditsRemaining: credits - 1,
      contact: contactDetails(candidate)
    })
  } catch (error) {
    console.error('❌ Unlock profile server error:', error)
    return NextResponse.json({ 
      success: false, 
      error: 'Server error while unlocking profile' 
    }, { status: 500 })
  }
}