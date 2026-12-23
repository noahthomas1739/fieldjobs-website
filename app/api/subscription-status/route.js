import { NextResponse } from 'next/server'
import { creditBalance, totalCredits } from '@/lib/credits'
import { adoptSubscription, heldSubscriptions, postAllowance } from '@/lib/subscriptions'
import { checkAccount, createSupabaseRouteClient } from '@/lib/supabase-server'

async function customerOf(supabase, userId) {
  const { data: past } = await supabase
    .from('subscriptions')
    .select('stripe_customer_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (past?.stripe_customer_id) return past.stripe_customer_id
  const { data: profile } = await supabase.from('profiles').select('stripe_customer_id').eq('id', userId).maybeSingle()
  return profile?.stripe_customer_id ?? null
}

async function planFor(supabase, userId) {
  const [plan, ...others] = await heldSubscriptions(supabase, userId)
  if (plan) {
    // Only one plan counts. Close our record of any other that was left active.
    const leftover = others.filter(({ status }) => status === 'active').map(({ id }) => id)
    if (leftover.length) await supabase.from('subscriptions').update({ status: 'cancelled', cancelled_at: new Date().toISOString() }).in('id', leftover)
    return plan
  }
  try {
    const customer = await customerOf(supabase, userId)
    return customer ? await adoptSubscription(supabase, userId, customer) : null
  } catch (error) {
    console.error('⚠️ Could not check Stripe for a plan:', error.message)
    return null
  }
}

export async function GET(request) {
  try {
    const supabase = await createSupabaseRouteClient()
    const userId = new URL(request.url).searchParams.get('userId')
    if (!userId) return NextResponse.json({ success: false, error: 'User ID is required' }, { status: 400 })

    const denied = await checkAccount(supabase, userId)
    if (denied) return denied

    const subscription = await planFor(supabase, userId)
    const [balance, { limit, singlePosts }] = await Promise.all([
      creditBalance(supabase, userId, subscription),
      postAllowance(supabase, userId, subscription),
    ])

    return NextResponse.json({
      success: true,
      subscription,
      credits: totalCredits(balance),
      plan_type: subscription?.plan_type ?? 'free',
      status: subscription?.status ?? (singlePosts ? 'active' : 'inactive'),
      jobs_posted: subscription?.jobs_posted ?? 0,
      active_jobs_limit: limit,
      single_job_purchases: singlePosts,
      current_period_start: subscription?.current_period_start ?? null,
      current_period_end: subscription?.current_period_end ?? null,
    })
  } catch (error) {
    console.error('❌ Subscription status error:', error)
    return NextResponse.json({ success: false, error: 'Server error while fetching subscription status' }, { status: 500 })
  }
}
