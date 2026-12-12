import { NextResponse } from 'next/server'
import { checkAccount, createSupabaseRouteClient } from '@/lib/supabase-server'
import { billingStripe as stripe } from '@/lib/stripe-server'

// Enhanced plan limits function
function getPlanLimits(planType) {
  const limits = {
    starter: { active_jobs_limit: 3, credits: 0 },
    growth: { active_jobs_limit: 6, credits: 5 },
    professional: { active_jobs_limit: 15, credits: 25 },
    enterprise: { active_jobs_limit: 20, credits: 25 },
    unlimited: { active_jobs_limit: 999999, credits: 100 }
  }
  return limits[planType] || limits.starter
}

// Price ID to plan mapping
function getPlanTypeFromPriceId(priceId) {
  const priceMapping = {
    // Legacy plans
    [process.env.NEXT_PUBLIC_STRIPE_STARTER_PRICE_ID]: 'starter',
    [process.env.NEXT_PUBLIC_STRIPE_GROWTH_PLAN_PRICE_ID]: 'growth', 
    [process.env.NEXT_PUBLIC_STRIPE_PROFESSIONAL_PRICE_ID]: 'professional',
    // Enterprise - both monthly and yearly
    [process.env.NEXT_PUBLIC_STRIPE_ENTERPRISE_PRICE_ID]: 'enterprise',
    [process.env.NEXT_PUBLIC_STRIPE_ENTERPRISE_MONTHLY_PRICE_ID]: 'enterprise',
    // Unlimited - both monthly and yearly
    [process.env.NEXT_PUBLIC_STRIPE_UNLIMITED_PRICE_ID]: 'unlimited',
    [process.env.NEXT_PUBLIC_STRIPE_UNLIMITED_MONTHLY_PRICE_ID]: 'unlimited'
  }
  
  return priceMapping[priceId] || 'starter'
}

export async function POST(request) {
  try {
    const supabase = await createSupabaseRouteClient()

    const { userId } = await request.json()
    
    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    const denied = await checkAccount(supabase, userId)
    if (denied) return denied

    // Step 1: Get user's customer ID from database
    const { data: existingSubscriptions } = await supabase
      .from('subscriptions')
      .select('stripe_customer_id')
      .eq('user_id', userId)
      .limit(1)

    let stripeCustomerId = null
    if (existingSubscriptions && existingSubscriptions.length > 0) {
      stripeCustomerId = existingSubscriptions[0].stripe_customer_id
    }

    if (!stripeCustomerId) {
      return NextResponse.json({ success: false, error: 'No customer ID found for user' })
    }

    const { data: activeSubscriptions } = await stripe.subscriptions.list({
      customer: stripeCustomerId,
      status: 'active',
      expand: ['data.items.data.price'],
    })

    let syncedCount = 0
    const syncResults = []

    for (const stripeSubscription of activeSubscriptions) {
      try {
        const priceId = stripeSubscription.items.data[0].price.id
        const planType = getPlanTypeFromPriceId(priceId)
        const planLimits = getPlanLimits(planType)

        // Check if subscription already exists in database
        const { data: existingSub } = await supabase
          .from('subscriptions')
          .select('id')
          .eq('stripe_subscription_id', stripeSubscription.id)
          .single()

        if (existingSub) {
          syncResults.push({ 
            subscriptionId: stripeSubscription.id, 
            action: 'already_exists',
            planType 
          })
          continue
        }

        // Create new subscription record
        const { data: newSubscription, error: insertError } = await supabase
          .from('subscriptions')
          .insert({
            user_id: userId,
            stripe_customer_id: stripeSubscription.customer,
            stripe_subscription_id: stripeSubscription.id,
            plan_type: planType,
            status: 'active',
            active_jobs_limit: planLimits.active_jobs_limit,
            credits: planLimits.credits,
            current_period_start: new Date(stripeSubscription.current_period_start * 1000).toISOString(),
            current_period_end: new Date(stripeSubscription.current_period_end * 1000).toISOString(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          .select()
          .single()

        if (insertError) {
          console.error('❌ Error creating subscription:', insertError)
          syncResults.push({ 
            subscriptionId: stripeSubscription.id, 
            action: 'error', 
            error: insertError.message 
          })
        } else {
          syncedCount++
          syncResults.push({ 
            subscriptionId: stripeSubscription.id, 
            action: 'created',
            planType,
            dbId: newSubscription.id
          })
        }
      } catch (error) {
        console.error('❌ Error processing subscription:', stripeSubscription.id, error)
        syncResults.push({ 
          subscriptionId: stripeSubscription.id, 
          action: 'error', 
          error: error.message 
        })
      }
    }

    return NextResponse.json({
      success: true,
      message: `Synced ${syncedCount} subscriptions from Stripe`,
      syncedSubscriptions: syncedCount,
      totalFound: activeSubscriptions.length,
      results: syncResults,
    })
  } catch (error) {
    console.error('❌ Sync error:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to sync subscriptions',
      details: error.message
    }, { status: 500 })
  }
}