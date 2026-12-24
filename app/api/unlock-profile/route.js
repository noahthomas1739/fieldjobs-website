// app/api/unlock-profile/route.js
import { NextResponse } from 'next/server'
import { contactDetails } from '@/lib/candidates'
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

    // Find the person first, so a credit is never spent on a profile that is gone
    // credit_balances is writable only by the service role; checkAccount above
    // proved the caller owns userId.
    const admin = createSupabaseAdminClient()
    const { data: candidate, error: candidateError } = await admin
      .from('profiles')
      .select('first_name, last_name, email, phone')
      .eq('id', profileId)
      .eq('account_type', 'job_seeker')
      .maybeSingle()

    if (candidateError) throw candidateError
    if (!candidate) {
      return NextResponse.json({ 
        success: false, 
        error: 'This profile is no longer available' 
      }, { status: 404 })
    }

    // Get user's credit balance
    let { data: creditBalance, error: creditError } = await admin
      .from('credit_balances')
      .select('monthly_credits, purchased_credits, last_monthly_refresh')
      .eq('user_id', userId)
      .single()

    if (creditError && creditError.code !== 'PGRST116') throw creditError
    if (!creditBalance) {
      
      // Try to create initial credit balance if it doesn't exist
      const { data: subscription } = await supabase
        .from('subscriptions')
        .select('plan_type')
        .eq('user_id', userId)
        .single()
      
      const monthlyCredits = {
        'growth': 5,
        'professional': 25,
        'enterprise': 100,
        'unlimited': 100
      }[subscription?.plan_type] || 0
      
      const { data: newBalance, error: createError } = await admin
        .from('credit_balances')
        .insert({
          user_id: userId,
          monthly_credits: monthlyCredits,
          purchased_credits: 0,
          last_monthly_refresh: new Date().toISOString().split('T')[0]
        })
        .select()
        .single()
      
      if (createError) {
        return NextResponse.json({ 
          success: false, 
          error: 'Failed to initialize credit balance' 
        }, { status: 500 })
      }
      
      // Use the newly created balance
      creditBalance = newBalance
    }

    // Check if monthly credits need refreshing
    const today = new Date()
    const lastRefresh = new Date(creditBalance.last_monthly_refresh)
    const daysDiff = Math.floor((today - lastRefresh) / (1000 * 60 * 60 * 24))

    if (daysDiff >= 30) {
      // Get user's current subscription plan
      const { data: subscription } = await supabase
        .from('subscriptions')
        .select('plan_type')
        .eq('user_id', userId)
        .single()
      
      const monthlyCredits = {
        'growth': 5,
        'professional': 25,
        'enterprise': 100,
        'unlimited': 100
      }[subscription?.plan_type] || 0
      
      // Refresh monthly credits
      const { error: refreshError } = await admin
        .from('credit_balances')
        .update({ 
          monthly_credits: monthlyCredits,
          last_monthly_refresh: today.toISOString().split('T')[0],
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId)
      
      if (!refreshError) {
        creditBalance.monthly_credits = monthlyCredits
      }
    }

    // Calculate total credits available
    const totalCredits = creditBalance.monthly_credits + creditBalance.purchased_credits

    if (totalCredits < 1) {
      return NextResponse.json({ 
        success: false, 
        error: 'Insufficient credits' 
      }, { status: 400 })
    }

    // Deduct credits (monthly first, then purchased)
    let newMonthlyCredits = creditBalance.monthly_credits
    let newPurchasedCredits = creditBalance.purchased_credits

    if (newMonthlyCredits > 0) {
      newMonthlyCredits -= 1
    } else {
      newPurchasedCredits -= 1
    }

    // Update credit balance
    const { error: updateError } = await admin
      .from('credit_balances')
      .update({ 
        monthly_credits: newMonthlyCredits,
        purchased_credits: newPurchasedCredits,
        updated_at: new Date().toISOString()
      })
      .eq('user_id', userId)

    if (updateError) {
      console.error('❌ Error updating credits:', updateError)
      return NextResponse.json({ 
        success: false, 
        error: 'Failed to deduct credit' 
      }, { status: 500 })
    }

    // Remember the unlock, so the details are included in later searches
    const { error: logError } = await admin
      .from('profile_unlocks')
      .insert({
        employer_id: userId,
        job_seeker_id: profileId,
        unlocked_at: new Date().toISOString()
      })

    // The credit is already spent, so still return what it paid for
    if (logError) {
      console.error('❌ Failed to record unlock:', logError)
    }

    const totalRemaining = newMonthlyCredits + newPurchasedCredits

    return NextResponse.json({
      success: true,
      creditsRemaining: totalRemaining,
      contact: contactDetails(candidate),
      message: 'Profile unlocked successfully'
    })
  } catch (error) {
    console.error('❌ Unlock profile server error:', error)
    return NextResponse.json({ 
      success: false, 
      error: 'Server error while unlocking profile' 
    }, { status: 500 })
  }
}