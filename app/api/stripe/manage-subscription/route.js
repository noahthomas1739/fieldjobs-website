import { NextResponse } from 'next/server'
import { billingStripe as stripe, toIsoFromUnixSeconds } from '@/lib/stripe-server'
import { checkAccount, createSupabaseRouteClient } from '@/lib/supabase-server'

export async function POST(request) {
  try {
    const supabase = await createSupabaseRouteClient()

    const { action, userId, newPriceId, newPlanType } = await request.json()

    // Validate required parameters
    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    const denied = await checkAccount(supabase, userId)
    if (denied) return denied

    // Handle billing portal action separately (doesn't need subscription validation)
    if (action === 'get_billing_portal') {
      return await getBillingPortal(supabase, userId)
    }

    // Handle billing history action separately (doesn't need subscription validation)
    if (action === 'get_billing_history') {
      return await getBillingHistory(supabase, userId)
    }

    // ROBUST: Get and validate user's subscription
    const validSubscription = await getValidUserSubscription(supabase, userId)
    
    if (!validSubscription) {
      return NextResponse.json({ 
        error: 'No valid subscription found',
        shouldCreateNew: true,
        message: 'Please create a new subscription to continue.'
      }, { status: 404 })
    }

    switch (action) {
      case 'upgrade_immediate':
        return await upgradeSubscriptionImmediate(supabase, validSubscription, newPriceId, newPlanType)
      
      case 'downgrade_end_cycle':
        return await downgradeSubscriptionEndCycle(supabase, validSubscription, newPriceId, newPlanType)
      
      case 'cancel':
        return await cancelSubscription(supabase, validSubscription)
      
      case 'reactivate':
        return await reactivateSubscription(supabase, validSubscription)
      
      case 'cancel_scheduled_change':
        return await cancelScheduledChange(supabase, validSubscription)
      
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    console.error('❌ Subscription management error:', error)
    return NextResponse.json(
      { 
        error: 'Subscription management failed', 
        details: error.message,
        shouldCreateNew: error.message.includes('No such subscription')
      },
      { status: 500 }
    )
  }
}

/**
 * ROBUST: Get and validate user's subscription
 * This function ensures we have a valid, active subscription that exists in both DB and Stripe
 */
async function getValidUserSubscription(supabase, userId) {
  // Get all subscriptions for user, ordered by most recent
  const { data: subscriptions, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('❌ Database error:', error)
    throw new Error('Database query failed: ' + error.message)
  }

  if (!subscriptions || subscriptions.length === 0) {
    return null
  }

  // Check each subscription to find a valid one
  for (const subscription of subscriptions) {
    // Skip if no Stripe subscription ID
    if (!subscription.stripe_subscription_id) {
      continue
    }

    // ENHANCED: Validate with Stripe with detailed logging
    try {
      const stripeSubscription = await stripe.subscriptions.retrieve(subscription.stripe_subscription_id)
      
      // Sync database status with Stripe if needed
      await syncSubscriptionStatus(supabase, subscription, stripeSubscription)

      // RELAXED: Accept more subscription statuses for testing
      const validStatuses = ['active', 'trialing', 'past_due', 'unpaid']
      if (validStatuses.includes(stripeSubscription.status)) {
        return {
          ...subscription,
          stripeData: stripeSubscription
        }
      }
    } catch (stripeError) {
      console.error(`❌ Stripe validation failed for ${subscription.stripe_subscription_id}:`)
      console.error(`  - Error Type: ${stripeError.type}`)
      console.error(`  - Error Code: ${stripeError.code}`)
      console.error(`  - Error Message: ${stripeError.message}`)
      
      // Mark invalid subscriptions
      if (stripeError.message.includes('No such subscription')) {
        await markSubscriptionAsInvalid(supabase, subscription.id)
      }
      continue
    }
  }

  return null
}

/**
 * ROBUST: Sync database status with Stripe reality
 */
async function syncSubscriptionStatus(supabase, dbSubscription, stripeSubscription) {
  const dbStatus = dbSubscription.status
  const stripeStatus = stripeSubscription.status
  
  if (dbStatus !== stripeStatus) {
    const updateData = {
      status: stripeStatus === 'canceled' ? 'cancelled' : stripeStatus,
      current_period_start: toIsoFromUnixSeconds(stripeSubscription.current_period_start),
      current_period_end: toIsoFromUnixSeconds(stripeSubscription.current_period_end),
      updated_at: new Date().toISOString()
    }
    
    // FIXED: Handle canceled_at timestamp properly
    if (stripeStatus === 'canceled') {
      if (stripeSubscription.canceled_at) {
        // Only set if Stripe has a valid canceled_at timestamp
        updateData.cancelled_at = toIsoFromUnixSeconds(stripeSubscription.canceled_at) || new Date().toISOString()
      } else if (!dbSubscription.cancelled_at) {
        // Set current time if no canceled_at exists anywhere
        updateData.cancelled_at = new Date().toISOString()
      }
      // If dbSubscription already has cancelled_at, leave it unchanged
    }
    
    const { error } = await supabase
      .from('subscriptions')
      .update(updateData)
      .eq('id', dbSubscription.id)
    
    if (error) {
      console.error('⚠️ Failed to sync status:', error)
    }
  }
}

/**
 * ROBUST: Mark invalid subscriptions to prevent future issues
 */
async function markSubscriptionAsInvalid(supabase, subscriptionId) {
  // Use 'cancelled' instead of 'invalid' since database constraint doesn't allow 'invalid'
  const { error } = await supabase
    .from('subscriptions')
    .update({
      status: 'cancelled',
      cancelled_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    })
    .eq('id', subscriptionId)
  
  if (error) {
    console.error('⚠️ Failed to mark as invalid:', error)
  }
}

/**
 * ROBUST: Immediate upgrade with comprehensive validation
 */
async function upgradeSubscriptionImmediate(supabase, validSubscription, newPriceId, newPlanType) {
  try {
    const stripeSubscription = validSubscription.stripeData
    
    // Double-check subscription is upgradeable
    if (!['active', 'trialing'].includes(stripeSubscription.status)) {
      throw new Error(`Cannot upgrade ${stripeSubscription.status} subscription`)
    }

    if (!stripeSubscription.items?.data?.[0]) {
      throw new Error('No subscription items found')
    }

    // Validate new price ID
    if (!newPriceId || !newPlanType) {
      throw new Error('Missing price ID or plan type')
    }

    const updatedSubscription = await stripe.subscriptions.update(
      stripeSubscription.id,
      {
        items: [{
          id: stripeSubscription.items.data[0].id,
          price: newPriceId,
        }],
        proration_behavior: 'create_prorations',
        billing_cycle_anchor: 'unchanged'
      }
    )

    // Get plan details and update database
    const planDetails = getPlanDetails(newPlanType)
    
    const { error: updateError } = await supabase
      .from('subscriptions')
      .update({
        plan_type: planDetails.planType,
        price: planDetails.price,
        active_jobs_limit: planDetails.jobLimit,
        credits: planDetails.credits,
        current_period_start: toIsoFromUnixSeconds(updatedSubscription.current_period_start),
        current_period_end: toIsoFromUnixSeconds(updatedSubscription.current_period_end),
        status: 'active',
        cancelled_at: null,
        updated_at: new Date().toISOString()
      })
      .eq('id', validSubscription.id)

    if (updateError) {
      console.error('❌ Database update error:', updateError)
      throw new Error('Database update failed: ' + updateError.message)
    }

    // Clean up any old subscriptions
    await cleanupOldSubscriptions(supabase, validSubscription.user_id, stripeSubscription.id)

    return NextResponse.json({
      success: true,
      message: `Successfully upgraded to ${planDetails.planType} plan!`,
      newPlan: planDetails
    })
  } catch (error) {
    console.error('❌ Upgrade error:', error)
    return NextResponse.json({ 
      success: false,
      error: 'Upgrade failed', 
      details: error.message 
    }, { status: 500 })
  }
}

/**
 * ROBUST: End-of-cycle downgrade with proper Stripe scheduling
 * Uses Stripe Subscription Schedules API to ensure the change actually happens
 */
async function downgradeSubscriptionEndCycle(supabase, validSubscription, newPriceId, newPlanType) {
  try {
    const stripeSubscription = validSubscription.stripeData
    
    // Validate subscription is downgradeable
    if (!['active', 'trialing'].includes(stripeSubscription.status)) {
      throw new Error(`Cannot downgrade ${stripeSubscription.status} subscription`)
    }

    // Check if subscription already has a schedule
    if (stripeSubscription.schedule) {
      return NextResponse.json({
        success: false,
        error: 'Change already scheduled',
        message: 'You already have a scheduled plan change. Please cancel it first before scheduling a new one.'
      }, { status: 400 })
    }

    // Check for existing scheduled changes in our database
    const { data: existingSchedule } = await supabase
      .from('subscription_schedule_changes')
      .select('*')
      .eq('user_id', validSubscription.user_id)
      .eq('status', 'scheduled')
      .single()

    if (existingSchedule) {
      return NextResponse.json({
        success: false,
        error: 'Downgrade already scheduled',
        message: `You already have a scheduled downgrade to ${existingSchedule.new_plan} plan.`
      }, { status: 400 })
    }

    // Get plan details
    const planDetails = getPlanDetails(newPlanType)
    
    // Check if user has more active jobs than new plan allows
    const { data: activeJobs, error: jobsError } = await supabase
      .from('jobs')
      .select('id, title')
      .eq('employer_id', validSubscription.user_id)
      .eq('active', true)
      .neq('status', 'deleted')
    
    if (!jobsError && activeJobs) {
      const activeJobCount = activeJobs.length
      const newJobLimit = planDetails.jobLimit

      if (activeJobCount > newJobLimit) {
        const excessJobs = activeJobCount - newJobLimit
        return NextResponse.json({
          success: false,
          error: 'Too many active jobs',
          message: `You currently have ${activeJobCount} active job${activeJobCount > 1 ? 's' : ''}, but the ${planDetails.planType} plan only allows ${newJobLimit}. Please deactivate ${excessJobs} job${excessJobs > 1 ? 's' : ''} before downgrading.`,
          activeJobCount,
          newJobLimit,
          excessJobs,
          requiresAction: true
        }, { status: 400 })
      }
    }
    
    // Get period end from subscription
    const periodEnd = stripeSubscription.current_period_end || stripeSubscription.items?.data?.[0]?.current_period_end
    
    if (!periodEnd) {
      throw new Error('Unable to determine billing period end date from Stripe.')
    }

    const effectiveDate = toIsoFromUnixSeconds(periodEnd)

    // Create a Stripe Subscription Schedule from the existing subscription
    // This is the proper way to schedule future subscription changes
    
    const schedule = await stripe.subscriptionSchedules.create({
      from_subscription: stripeSubscription.id
    })

    // Now update the schedule with two phases:
    // Phase 1: Current plan until period end (already set by from_subscription)
    // Phase 2: New plan starting at period end
    
    const currentPhase = schedule.phases[0]

    const updatedSchedule = await stripe.subscriptionSchedules.update(schedule.id, {
      end_behavior: 'release', // After phases complete, convert back to regular subscription
      phases: [
        {
          // Phase 1: Keep current plan until period end
          items: currentPhase.items.map(item => ({
            price: item.price,
            quantity: item.quantity
          })),
          start_date: currentPhase.start_date,
          end_date: periodEnd,
          proration_behavior: 'none'
        },
        {
          // Phase 2: New (downgraded) plan starting at period end
          items: [{
            price: newPriceId,
            quantity: 1
          }],
          start_date: periodEnd,
          iterations: 1, // Run for one billing cycle, then release
          proration_behavior: 'none'
        }
      ]
    })

    // Store the scheduled change in our database for reference
    const { error: scheduleError } = await supabase
      .from('subscription_schedule_changes')
      .insert({
        user_id: validSubscription.user_id,
        subscription_id: validSubscription.id,
        stripe_schedule_id: updatedSchedule.id,
        current_plan: validSubscription.plan_type,
        new_plan: planDetails.planType,
        effective_date: effectiveDate,
        status: 'scheduled'
      })

    if (scheduleError) {
      console.error('⚠️ Database record error (Stripe schedule still valid):', scheduleError)
      // Don't fail - the Stripe schedule is what matters
    }

    const formattedDate = new Date(periodEnd * 1000).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })

    return NextResponse.json({
      success: true,
      message: `Downgrade to ${planDetails.planType} plan scheduled! Your current benefits continue until ${formattedDate}. Stripe will automatically switch your plan on that date.`,
      effectiveDate: effectiveDate,
      stripeScheduleId: updatedSchedule.id,
      newPlan: planDetails
    })
  } catch (error) {
    console.error('❌ Downgrade error:', error)
    return NextResponse.json({ 
      success: false,
      error: 'Downgrade scheduling failed', 
      details: error.message 
    }, { status: 500 })
  }
}

/**
 * Cancel a scheduled plan change (downgrade/upgrade)
 */
async function cancelScheduledChange(supabase, validSubscription) {
  try {
    const stripeSubscription = validSubscription.stripeData
    
    // Check if there's a schedule attached to this subscription
    if (!stripeSubscription.schedule) {
      // Check our database for a scheduled change
      const { data: scheduledChange } = await supabase
        .from('subscription_schedule_changes')
        .select('*')
        .eq('user_id', validSubscription.user_id)
        .eq('status', 'scheduled')
        .single()
      
      if (!scheduledChange) {
        return NextResponse.json({
          success: false,
          error: 'No scheduled change found',
          message: 'There is no pending plan change to cancel.'
        }, { status: 404 })
      }
      
      // If we have a database record but no Stripe schedule, just update the database
      await supabase
        .from('subscription_schedule_changes')
        .update({
          status: 'cancelled',
          cancelled_at: new Date().toISOString()
        })
        .eq('id', scheduledChange.id)
      
      return NextResponse.json({
        success: true,
        message: 'Scheduled plan change has been cancelled.'
      })
    }
    
    // Cancel the Stripe schedule
    
    // Release the schedule - this removes the scheduled change but keeps the current subscription
    await stripe.subscriptionSchedules.release(stripeSubscription.schedule)

    // Update our database
    await supabase
      .from('subscription_schedule_changes')
      .update({
        status: 'cancelled',
        cancelled_at: new Date().toISOString()
      })
      .eq('stripe_schedule_id', stripeSubscription.schedule)
    
    return NextResponse.json({
      success: true,
      message: 'Scheduled plan change has been cancelled. Your current plan will continue.'
    })
  } catch (error) {
    console.error('❌ Cancel schedule error:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to cancel scheduled change',
      details: error.message
    }, { status: 500 })
  }
}

/**
 * ROBUST: Cancel subscription
 */
async function cancelSubscription(supabase, validSubscription) {
  try {
    const stripeSubscription = validSubscription.stripeData
    
    const canceledSubscription = await stripe.subscriptions.update(
      stripeSubscription.id,
      { cancel_at_period_end: true }
    )

    // Update database
    const { error: updateError } = await supabase
      .from('subscriptions')
      .update({
        status: 'cancelled',
        cancelled_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', validSubscription.id)

    if (updateError) {
      throw new Error('Database update failed: ' + updateError.message)
    }

    return NextResponse.json({
      success: true,
      message: 'Subscription will cancel at the end of your billing period',
      cancelAt: toIsoFromUnixSeconds(canceledSubscription.current_period_end)
    })
  } catch (error) {
    console.error('❌ Cancel error:', error)
    return NextResponse.json({ 
      success: false,
      error: 'Cancellation failed',
      details: error.message
    }, { status: 500 })
  }
}

/**
 * ROBUST: Reactivate subscription
 */
async function reactivateSubscription(supabase, validSubscription) {
  try {
    const stripeSubscription = validSubscription.stripeData
    
    await stripe.subscriptions.update(
      stripeSubscription.id,
      { cancel_at_period_end: false }
    )

    // Update database
    const { error: updateError } = await supabase
      .from('subscriptions')
      .update({
        status: 'active',
        cancelled_at: null,
        updated_at: new Date().toISOString()
      })
      .eq('id', validSubscription.id)

    if (updateError) {
      throw new Error('Database update failed: ' + updateError.message)
    }

    return NextResponse.json({
      success: true,
      message: 'Subscription reactivated successfully'
    })
  } catch (error) {
    console.error('❌ Reactivate error:', error)
    return NextResponse.json({ 
      success: false,
      error: 'Reactivation failed',
      details: error.message
    }, { status: 500 })
  }
}

/**
 * UTILITY: Clean up old invalid subscriptions
 */
async function cleanupOldSubscriptions(supabase, userId, activeStripeSubscriptionId) {
  const { error } = await supabase
    .from('subscriptions')
    .update({ 
      status: 'replaced',
      cancelled_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    })
    .eq('user_id', userId)
    .neq('stripe_subscription_id', activeStripeSubscriptionId)
    .in('status', ['active', 'trialing'])
  
  if (error) {
    console.error('⚠️ Cleanup error:', error)
  }
}

/**
 * Get Stripe Billing Portal session
 */
async function getBillingPortal(supabase, userId) {
  try {
    // Get user's Stripe customer ID from subscriptions table first
    let stripeCustomerId = null
    
    const { data: subscription } = await supabase
      .from('subscriptions')
      .select('stripe_customer_id')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()
    
    if (subscription?.stripe_customer_id) {
      stripeCustomerId = subscription.stripe_customer_id
    } else {
      // If no subscription found, check profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('stripe_customer_id')
        .eq('id', userId)
        .single()
      
      if (profile?.stripe_customer_id) {
        stripeCustomerId = profile.stripe_customer_id
      }
    }
    
    if (!stripeCustomerId) {
      console.error('❌ No Stripe customer ID found for user:', userId)
      return NextResponse.json({ 
        error: 'No billing information found',
        message: 'No payment method on file. Please upgrade to a paid plan first to manage payment methods.',
        requiresSubscription: true
      }, { status: 404 })
    }
    
    // Create billing portal session
    const session = await stripe.billingPortal.sessions.create({
      customer: stripeCustomerId,
      return_url: `${process.env.NEXT_PUBLIC_BASE_URL}/employer?tab=subscription`,
    })
    
    return NextResponse.json({
      success: true,
      url: session.url
    })
  } catch (error) {
    console.error('❌ Billing portal error:', error)
    return NextResponse.json({ 
      error: 'Failed to create billing portal session',
      details: error.message
    }, { status: 500 })
  }
}

/**
 * Get comprehensive billing history from both Stripe and database
 */
async function getBillingHistory(supabase, userId) {
  try {
    const { data: subscription, error } = await supabase
      .from('subscriptions')
      .select('stripe_customer_id')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()
    
    let billingHistory = []
    
    // 1. Get Stripe invoices (subscription payments)
    if (!error && subscription?.stripe_customer_id) {
      try {
        const invoices = await stripe.invoices.list({
          customer: subscription.stripe_customer_id,
          limit: 100,
        })
        
        const stripeHistory = invoices.data.map(invoice => ({
          id: invoice.id,
          date: new Date(invoice.created * 1000).toISOString(),
          amount: invoice.amount_paid, // Keep in cents for consistent formatting
          status: invoice.status,
          type: 'subscription',
          invoice_pdf: invoice.invoice_pdf,
          hosted_invoice_url: invoice.hosted_invoice_url,
          description: invoice.lines.data[0]?.description || 'Subscription payment'
        }))
        
        billingHistory = [...billingHistory, ...stripeHistory]
      } catch (stripeError) {
        console.error('⚠️ Error fetching Stripe invoices:', stripeError)
      }
    }
    
    // 2. Get one-time payments from database
    try {
      const { data: oneTimePayments, error: paymentsError } = await supabase
        .from('stripe_payments')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'completed')
        .eq('payment_type', 'single_job')
        .order('created_at', { ascending: false })
      
      if (!paymentsError && oneTimePayments) {
        // Fetch invoice URLs from Stripe checkout sessions
        const dbHistoryPromises = oneTimePayments.map(async (payment) => {
          let hosted_invoice_url = null
          
          // Try to get invoice URL from Stripe checkout session
          if (payment.stripe_session_id) {
            try {
              const session = await stripe.checkout.sessions.retrieve(payment.stripe_session_id)
              
              // If session has an invoice, get the invoice URL
              if (session.invoice) {
                const invoice = await stripe.invoices.retrieve(session.invoice)
                hosted_invoice_url = invoice.hosted_invoice_url
              }
            } catch (sessionError) {
              console.error(`⚠️ Error fetching invoice for session ${payment.stripe_session_id}:`, sessionError.message)
            }
          }
          
          return {
            id: payment.stripe_session_id || payment.id,
            date: payment.created_at,
            amount: payment.amount_paid * 100, // Convert dollars to cents for consistent formatting
            status: 'paid',
            type: payment.payment_type,
            description: getPaymentDescription(payment),
            stripe_session_id: payment.stripe_session_id,
            hosted_invoice_url
          }
        })
        
        const dbHistory = await Promise.all(dbHistoryPromises)
        
        billingHistory = [...billingHistory, ...dbHistory]
      }
    } catch (dbError) {
      console.error('⚠️ Error fetching one-time payments:', dbError)
    }
    
    // 3. Get job feature purchases from database
    try {
      const { data: featurePurchases, error: featuresError } = await supabase
        .from('job_feature_purchases')
        .select('*')
        .eq('user_id', userId)
        .order('purchased_at', { ascending: false })
      
      if (!featuresError && featurePurchases) {
        // Fetch invoice URLs from Stripe checkout sessions
        const featureHistoryPromises = featurePurchases.map(async (purchase) => {
          let hosted_invoice_url = null
          
          // Try to get invoice URL from Stripe checkout session
          if (purchase.stripe_session_id) {
            try {
              const session = await stripe.checkout.sessions.retrieve(purchase.stripe_session_id)
              
              // If session has an invoice, get the invoice URL
              if (session.invoice) {
                const invoice = await stripe.invoices.retrieve(session.invoice)
                hosted_invoice_url = invoice.hosted_invoice_url
              }
            } catch (sessionError) {
              console.error(`⚠️ Error fetching invoice for session ${purchase.stripe_session_id}:`, sessionError.message)
            }
          }
          
          return {
            id: purchase.stripe_session_id || purchase.id,
            date: purchase.purchased_at,
            amount: purchase.amount_paid * 100, // Convert dollars to cents for consistent formatting
            status: 'paid',
            type: 'feature',
            description: getFeatureDescription(purchase),
            stripe_session_id: purchase.stripe_session_id,
            hosted_invoice_url
          }
        })
        
        const featureHistory = await Promise.all(featureHistoryPromises)
        
        billingHistory = [...billingHistory, ...featureHistory]
      }
    } catch (featureError) {
      console.error('⚠️ Error fetching feature purchases:', featureError)
    }
    
    // 4. Sort all billing history by date (newest first)
    billingHistory.sort((a, b) => new Date(b.date) - new Date(a.date))

    return NextResponse.json({
      success: true,
      billingHistory
    })
  } catch (error) {
    console.error('❌ Billing history error:', error)
    return NextResponse.json({ 
      success: false,
      error: 'Failed to fetch billing history',
      details: error.message
    }, { status: 500 })
  }
}

/**
 * Get human-readable description for one-time payments
 */
function getPaymentDescription(payment) {
  switch (payment.payment_type) {
    case 'single_job':
      return `Single Job Posting - ${payment.job_title || 'Job Posting'}`
    case 'resume_credits_10':
      return 'Resume Credits - 10 Pack'
    case 'resume_credits_25':
      return 'Resume Credits - 25 Pack'
    case 'resume_credits_50':
      return 'Resume Credits - 50 Pack'
    default:
      return payment.payment_type || 'One-time Payment'
  }
}

/**
 * Get human-readable description for feature purchases
 */
function getFeatureDescription(purchase) {
  switch (purchase.feature_type) {
    case 'featured_listing':
    case 'featured':
      return 'Featured Job Listing'
    case 'urgent_badge':
    case 'urgent':
      return 'Urgent Job Badge'
    default:
      return purchase.feature_type || 'Job Feature'
  }
}

/**
 * UTILITY: Get plan details by plan type
 */
function getPlanDetails(planType) {
  const plans = {
    starter: { planType: 'starter', price: 19900, jobLimit: 3, credits: 0 },
    growth: { planType: 'growth', price: 29900, jobLimit: 6, credits: 5 },
    professional: { planType: 'professional', price: 59900, jobLimit: 15, credits: 25 },
    enterprise: { planType: 'enterprise', price: 225000, jobLimit: 20, credits: 25 },
    unlimited: { planType: 'unlimited', price: 355050, jobLimit: 999999, credits: 100 }
  }
  
  return plans[planType] || plans['starter']
}
