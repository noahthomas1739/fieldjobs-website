import { createSupabaseAdminClient } from '@/lib/supabase-server'
import { NextResponse } from 'next/server'
import { startMonthlyCredits } from '@/lib/credits'
import { stripe } from '@/lib/stripe-server'
import { subscriptionRecord } from '@/lib/subscriptions'

export async function POST(request) {
  try {
    const body = await request.text()
    const signature = request.headers.get('stripe-signature')

    if (!signature) {
      console.error('❌ Missing Stripe signature')
      return NextResponse.json({ error: 'Missing signature' }, { status: 400 })
    }

    let event
    try {
      event = stripe.webhooks.constructEvent(
        body,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET
      )
    } catch (err) {
      console.error('❌ Webhook signature verification failed:', err.message)
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
    }

    // Handle different webhook events
    try {
      switch (event.type) {
        case 'checkout.session.completed':
          await handleCheckoutCompleted(event.data.object)
          break

        case 'customer.subscription.created':
          await handleSubscriptionCreated(event.data.object)
          break

        case 'customer.subscription.updated':
          await handleSubscriptionUpdated(event.data.object)
          break

        case 'customer.subscription.deleted':
          await handleSubscriptionDeleted(event.data.object)
          break

        case 'invoice.payment_failed':
          await handlePaymentFailed(event.data.object)
          break

        case 'subscription_schedule.completed':
          await handleSubscriptionScheduleCompleted(event.data.object)
          break

        case 'subscription_schedule.canceled':
          await handleSubscriptionScheduleCanceled(event.data.object)
          break

      }

      return NextResponse.json({ received: true })
    } catch (handlerError) {
      console.error('❌ Event handler error:', handlerError.message)
      console.error('❌ Event handler stack:', handlerError.stack)
      console.error('❌ Event type:', event.type)
      
      // Return 200 to prevent Stripe from retrying, but log the error
      return NextResponse.json({ 
        received: true, 
        error: handlerError.message,
        note: 'Error logged but returning 200 to prevent retry loop' 
      })
    }
  } catch (error) {
    console.error('❌ WEBHOOK ERROR:', error.message)
    console.error('❌ WEBHOOK ERROR STACK:', error.stack)
    return NextResponse.json({ error: 'Webhook failed: ' + error.message }, { status: 500 })
  }
}

// Handle checkout completion
async function handleCheckoutCompleted(session) {
  if (session.mode === 'subscription') {
    await handleSubscriptionSuccess(session)
  } else if (session.mode === 'payment') {
    await handleOneTimePayment(session)
  }
}

// Handle one-time payment completion
async function handleOneTimePayment(session) {
  try {
    const supabase = createSupabaseAdminClient()
    
    const userId = session.metadata?.user_id || session.metadata?.userId
    const addonType = session.metadata?.addon_type || session.metadata?.featureType
    const creditsAmount = session.metadata?.credits_amount
    const jobId = session.metadata?.job_id || session.metadata?.jobId

    if (!userId) {
      console.error('❌ No userId found in payment metadata')
      return
    }

    // Handle resume credit purchases
    if (addonType && addonType.startsWith('resume_credits_')) {
      const creditMap = {
        'resume_credits_10': 10,
        'resume_credits_25': 25,
        'resume_credits_50': 50
      }
      
      const creditsToAdd = creditMap[addonType] || parseInt(creditsAmount) || 0
      
      if (creditsToAdd === 0) {
        console.error('❌ Invalid credit amount for:', addonType)
        return
      }

      let { data: creditBalance, error: creditError } = await supabase
        .from('credit_balances')
        .select('purchased_credits, monthly_credits')
        .eq('user_id', userId)
        .single()

      if (creditError && creditError.code === 'PGRST116') {
        const { data: newBalance, error: insertError } = await supabase
          .from('credit_balances')
          .insert({
            user_id: userId,
            purchased_credits: creditsToAdd,
            monthly_credits: 0,
            last_monthly_refresh: new Date().toISOString().split('T')[0],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          .select()
          .single()
        
        if (insertError) throw insertError
        creditBalance = newBalance
      } else if (creditError) {
        throw creditError
      } else {
        const newPurchasedCredits = creditBalance.purchased_credits + creditsToAdd
        
        const { error: updateError } = await supabase
          .from('credit_balances')
          .update({ 
            purchased_credits: newPurchasedCredits,
            updated_at: new Date().toISOString()
          })
          .eq('user_id', userId)
        
        if (updateError) throw updateError
        creditBalance.purchased_credits = newPurchasedCredits
      }

      await supabase
        .from('credit_purchases')
        .insert({
          user_id: userId,
          credits_purchased: creditsToAdd,
          package_type: addonType.split('_')[2],
          amount_paid: session.amount_total / 100,
          purchased_at: new Date().toISOString(),
          stripe_session_id: session.id
        })
    }
    
    // Handle single job purchases
    else if (session.metadata?.payment_type === 'single_job') {
      // Record the one-time payment in stripe_payments table
      const { error: paymentError } = await supabase
        .from('stripe_payments')
        .insert({
          user_id: userId,
          payment_type: 'single_job',
          amount_paid: session.amount_total / 100, // Convert cents to dollars
          status: 'completed',
          stripe_session_id: session.id,
          job_title: session.metadata?.job_title || 'Single Job Posting',
          created_at: new Date().toISOString()
        })
      
      if (paymentError) {
        console.error('❌ Error recording single job payment:', paymentError)
        throw paymentError
      }
    }
    
    // Handle job feature purchases
    else if (addonType === 'featured_listing' || addonType === 'urgent_badge' || addonType === 'featured' || addonType === 'urgent') {
      if (!jobId) {
        console.error('❌ No jobId found for feature purchase')
        return
      }
      
      const updateData = {
        updated_at: new Date().toISOString()
      }
      
      if (addonType === 'featured_listing' || addonType === 'featured') {
        updateData.is_featured = true
        updateData.featured_until = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      } else if (addonType === 'urgent_badge' || addonType === 'urgent') {
        updateData.is_urgent = true
        updateData.urgent_until = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
      }
      
      const { error: jobUpdateError } = await supabase
        .from('jobs')
        .update(updateData)
        .eq('id', jobId)
        .eq('employer_id', userId)
        .select('id')
        .single()
      
      if (jobUpdateError) {
        console.error(`❌ Error updating job with ${addonType}:`, jobUpdateError)
        throw jobUpdateError
      }

      await supabase
        .from('job_feature_purchases')
        .insert({
          user_id: userId,
          job_id: jobId,
          feature_type: addonType,
          amount_paid: session.amount_total / 100,
          purchased_at: new Date().toISOString(),
          stripe_session_id: session.id
        })
    }
  } catch (error) {
    console.error('❌ One-time payment processing error:', error)
    throw error
  }
}

// Handle subscription creation
async function handleSubscriptionCreated(subscription) {
  try {
    const supabase = createSupabaseAdminClient()
    
    // First, try to find existing subscription
    const { data: existingSub } = await supabase
      .from('subscriptions')
      .select('user_id')
      .eq('stripe_customer_id', subscription.customer)
      .limit(1)
      .single()
    
    let userId = existingSub?.user_id
    
    // If no existing subscription, find user by customer ID in profiles
    if (!userId) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('stripe_customer_id', subscription.customer)
        .single()
      
      if (profile) {
        userId = profile.id
      } else {
      return
      }
    }
    
    await syncSubscriptionToDatabase(subscription, userId)
  } catch (error) {
    console.error('❌ Subscription creation error:', error)
    throw error
  }
}

// Handle subscription updates
async function handleSubscriptionUpdated(subscription) {
  try {
    const supabase = createSupabaseAdminClient()
    
    const { data: dbSubscription } = await supabase
      .from('subscriptions')
      .select('user_id')
      .eq('stripe_subscription_id', subscription.id)
      .single()
    
    if (!dbSubscription) {
      const { data: customerSub } = await supabase
        .from('subscriptions')
        .select('user_id')
        .eq('stripe_customer_id', subscription.customer)
        .single()
      
      if (!customerSub) {
        return
      }
      
      await syncSubscriptionToDatabase(subscription, customerSub.user_id)
    } else {
      await syncSubscriptionToDatabase(subscription, dbSubscription.user_id)
    }
  } catch (error) {
    console.error('❌ Subscription update error:', error)
    throw error
  }
}

// Handle subscription deletion
async function handleSubscriptionDeleted(subscription) {
  try {
    const supabase = createSupabaseAdminClient()
    
    await supabase
      .from('subscriptions')
      .update({
        status: 'cancelled',
        cancelled_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('stripe_subscription_id', subscription.id)
  } catch (error) {
    console.error('❌ Subscription deletion error:', error)
    throw error
  }
}

// Handle payment failures
async function handlePaymentFailed(invoice) {
  try {
    const supabase = createSupabaseAdminClient()
    
    // Newer versions of Stripe's API keep this under the invoice's parent
    const subscriptionId = invoice.subscription ?? invoice.parent?.subscription_details?.subscription

    if (subscriptionId) {
      await supabase
        .from('subscriptions')
        .update({
          status: 'past_due',
          updated_at: new Date().toISOString()
        })
        .eq('stripe_subscription_id', subscriptionId)
    }
  } catch (error) {
    console.error('❌ Payment failure handling error:', error)
    throw error
  }
}

// Sync subscription to database
async function syncSubscriptionToDatabase(subscription, userId) {
  const supabase = createSupabaseAdminClient()
  
  const subscriptionData = {
    user_id: userId,
    ...subscriptionRecord(subscription),
    created_at: new Date().toISOString()
  }

  // Check if subscription already exists
  const { data: existing } = await supabase
    .from('subscriptions')
    .select('id')
    .eq('stripe_subscription_id', subscription.id)
    .single()
  
  if (existing) {
    const { error } = await supabase
      .from('subscriptions')
      .update(subscriptionData)
      .eq('stripe_subscription_id', subscription.id)
    
    if (error) {
      console.error('❌ Error updating subscription:', error)
      throw error
    }
  } else {
    const { error } = await supabase
      .from('subscriptions')
      .insert(subscriptionData)
  
  if (error) {
      console.error('❌ Error inserting subscription:', error)
    throw error
    }
  }
  
}

// Handle subscription success
async function handleSubscriptionSuccess(session) {
  try {
    
    const userId = session.metadata?.userId || session.metadata?.user_id
    const planType = session.metadata?.planType || session.metadata?.plan_type

    if (!userId || !planType) {
      console.error('❌ Missing metadata - userId:', userId, 'planType:', planType)
      throw new Error(`Missing userId or planType in metadata. userId: ${userId}, planType: ${planType}`)
    }

    if (!session.subscription) {
      console.error('❌ No subscription ID in session')
      throw new Error('No subscription ID in checkout session')
    }

    const subscription = await stripe.subscriptions.retrieve(session.subscription)
    
    await cleanupOldSubscriptions(userId, subscription.id)
    
    await syncSubscriptionToDatabase(subscription, userId)

    await startMonthlyCredits(createSupabaseAdminClient(), userId, subscriptionRecord(subscription).plan_type)
  } catch (error) {
    console.error('❌ === SUBSCRIPTION HANDLER FAILED ===')
    console.error('❌ Error:', error.message)
    console.error('❌ Stack:', error.stack)
    throw error
  }
}

// Clean up old subscriptions
async function cleanupOldSubscriptions(userId, newSubscriptionId) {
  const supabase = createSupabaseAdminClient()
  
  await supabase
    .from('subscriptions')
    .update({ 
      status: 'replaced',
      cancelled_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    })
    .eq('user_id', userId)
    .neq('stripe_subscription_id', newSubscriptionId)
    .in('status', ['active', 'trialing'])
  
}

/**
 * Handle subscription schedule completed
 * This fires when a scheduled plan change (like a downgrade) is applied
 */
async function handleSubscriptionScheduleCompleted(schedule) {
  const supabase = createSupabaseAdminClient()
  
  try {
    // Mark the scheduled change as completed in our database
    const { error: updateError } = await supabase
      .from('subscription_schedule_changes')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString()
      })
      .eq('stripe_schedule_id', schedule.id)
    
    if (updateError) {
      console.error('⚠️ Error updating schedule status:', updateError)
    }
    
    // The subscription itself will be updated by the customer.subscription.updated event
    // which fires when the schedule applies the plan change
  } catch (error) {
    console.error('❌ Error handling schedule completed:', error)
    throw error
  }
}

/**
 * Handle subscription schedule canceled
 * This fires when a user cancels their scheduled plan change
 */
async function handleSubscriptionScheduleCanceled(schedule) {
  const supabase = createSupabaseAdminClient()
  
  try {
    // Mark the scheduled change as canceled in our database
    const { error: updateError } = await supabase
      .from('subscription_schedule_changes')
      .update({
        status: 'cancelled',
        cancelled_at: new Date().toISOString()
      })
      .eq('stripe_schedule_id', schedule.id)
    
    if (updateError) {
      console.error('⚠️ Error updating schedule status:', updateError)
    }
  } catch (error) {
    console.error('❌ Error handling schedule canceled:', error)
    throw error
  }
}
