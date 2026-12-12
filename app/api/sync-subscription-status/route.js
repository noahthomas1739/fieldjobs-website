import { NextResponse } from 'next/server'
import { checkAccount, createSupabaseRouteClient } from '@/lib/supabase-server'
import { billingStripe as stripe } from '@/lib/stripe-server'

export async function POST(request) {
  try {
    const supabase = await createSupabaseRouteClient()

    const { userId } = await request.json()

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    const denied = await checkAccount(supabase, userId)
    if (denied) return denied

    // Get all subscriptions for this user from database
    const { data: dbSubscriptions, error: dbError } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)

    if (dbError) {
      console.error('❌ Database error:', dbError)
      return NextResponse.json({ error: 'Database error' }, { status: 500 })
    }

    let syncedCount = 0
    let canceledCount = 0
    let activeSubscriptions = []

    // Check each database subscription against Stripe
    for (const dbSub of dbSubscriptions || []) {
      if (!dbSub.stripe_subscription_id) {
        continue
      }

      try {
        const stripeSubscription = await stripe.subscriptions.retrieve(dbSub.stripe_subscription_id)

        // Check if status needs updating
        if (stripeSubscription.status === 'canceled' && dbSub.status === 'active') {
          // Update database to match Stripe cancellation
          const { error: updateError } = await supabase
            .from('subscriptions')
            .update({
              status: 'cancelled',
              cancelled_at: new Date(stripeSubscription.canceled_at * 1000).toISOString(),
              updated_at: new Date().toISOString()
            })
            .eq('id', dbSub.id)

          if (updateError) {
            console.error('❌ Error updating subscription:', updateError)
          } else {
            canceledCount++
          }
        } 
        else if (['active', 'trialing', 'past_due'].includes(stripeSubscription.status) && dbSub.status !== 'active') {
          // Update database to match Stripe active status
          const { error: updateError } = await supabase
            .from('subscriptions')
            .update({
              status: 'active',
              cancelled_at: null,
              updated_at: new Date().toISOString()
            })
            .eq('id', dbSub.id)

          if (updateError) {
            console.error('❌ Error updating subscription:', updateError)
          } else {
            syncedCount++
          }
        }

        // Track active subscriptions
        if (['active', 'trialing', 'past_due'].includes(stripeSubscription.status)) {
          activeSubscriptions.push({
            id: dbSub.id,
            plan: dbSub.plan_type,
            stripeId: stripeSubscription.id,
            status: stripeSubscription.status
          })
        }

        syncedCount++
      } catch (stripeError) {
        if (stripeError.code === 'resource_missing') {
          // Subscription doesn't exist in Stripe - mark as canceled in database
          const { error: updateError } = await supabase
            .from('subscriptions')
            .update({
              status: 'cancelled',
              cancelled_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            })
            .eq('id', dbSub.id)

          if (updateError) {
            console.error('❌ Error updating missing subscription:', updateError)
          } else {
            canceledCount++
          }
        } else {
          console.error('❌ Stripe API error:', stripeError.message)
        }
      }
    }

    // Get user's Stripe customer ID to check for any active subscriptions not in our database
    const { data: userData } = await supabase
      .from('users')
      .select('stripe_customer_id')
      .eq('id', userId)
      .single()

    let foundMissingSubscriptions = []

    if (userData?.stripe_customer_id) {
      try {
        const stripeSubscriptions = await stripe.subscriptions.list({
          customer: userData.stripe_customer_id,
          status: 'all',
          limit: 100
        })

        for (const stripeSub of stripeSubscriptions.data) {
          // Check if this subscription exists in our database
          const { data: existingDbSub } = await supabase
            .from('subscriptions')
            .select('id')
            .eq('stripe_subscription_id', stripeSub.id)
            .single()

          if (!existingDbSub && ['active', 'trialing', 'past_due'].includes(stripeSub.status)) {
            foundMissingSubscriptions.push({
              stripeId: stripeSub.id,
              status: stripeSub.status,
              plan: stripeSub.items.data[0]?.price?.lookup_key || 'unknown'
            })
          }
        }
      } catch (customerError) {
        console.error('⚠️ Could not check customer subscriptions:', customerError.message)
      }
    }

    const result = {
      success: true,
      message: 'Subscription sync completed',
      details: {
        totalChecked: dbSubscriptions?.length || 0,
        syncedCount,
        canceledCount,
        activeSubscriptions: activeSubscriptions.length,
        activeSubscriptionsList: activeSubscriptions,
        missingSubscriptions: foundMissingSubscriptions
      }
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error('❌ Critical error in subscription sync:', error)
    return NextResponse.json({ 
      error: 'Failed to sync subscription status',
      details: error.message 
    }, { status: 500 })
  }
}