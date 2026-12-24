import { NextResponse } from 'next/server'
import { createSupabaseAdminClient, createSupabaseRouteClient } from '@/lib/supabase-server'
import { ensureProfileRow } from '@/lib/profile'
import { billingStripe as stripe } from '@/lib/stripe-server'
import { adoptSubscription, currentSubscription } from '@/lib/subscriptions'

export async function POST(request) {
  try {
    const supabase = await createSupabaseRouteClient()

    const { priceId, planType, billingInterval = 'yearly', userId } = await request.json()

    if (!userId || !planType) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // 'single' is a one-time job post purchase, not a subscription.
    // It must go through /api/stripe/create-payment (mode: 'payment') instead.
    if (planType === 'single') {
      return NextResponse.json({
        error: 'Invalid plan type for subscription checkout',
        details: 'The "single" plan is a one-time purchase. Use /api/stripe/create-payment instead.'
      }, { status: 400 })
    }

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 })
    if (user.id !== userId) return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    await ensureProfileRow(supabase, user)

    // If no priceId provided, try to get from environment variables
    let actualPriceId = priceId
    if (!actualPriceId) {
      // Price ID map with monthly and yearly options
      const priceIdMap = {
        'enterprise': {
          'monthly': process.env.NEXT_PUBLIC_STRIPE_ENTERPRISE_MONTHLY_PRICE_ID,
          'yearly': process.env.NEXT_PUBLIC_STRIPE_ENTERPRISE_PRICE_ID
        },
        'unlimited': {
          'monthly': process.env.NEXT_PUBLIC_STRIPE_UNLIMITED_MONTHLY_PRICE_ID,
          'yearly': process.env.NEXT_PUBLIC_STRIPE_UNLIMITED_PRICE_ID
        },
        // Legacy plans (monthly only)
        'starter': { 'monthly': process.env.NEXT_PUBLIC_STRIPE_STARTER_PRICE_ID, 'yearly': process.env.NEXT_PUBLIC_STRIPE_STARTER_PRICE_ID },
        'growth': { 'monthly': process.env.NEXT_PUBLIC_STRIPE_GROWTH_PLAN_PRICE_ID, 'yearly': process.env.NEXT_PUBLIC_STRIPE_GROWTH_PLAN_PRICE_ID },
        'professional': { 'monthly': process.env.NEXT_PUBLIC_STRIPE_PROFESSIONAL_PRICE_ID, 'yearly': process.env.NEXT_PUBLIC_STRIPE_PROFESSIONAL_PRICE_ID }
      }
      
      actualPriceId = priceIdMap[planType]?.[billingInterval] || null
    }

    // An account with a plan changes it from Billing, even while a payment is overdue
    const alreadyOn = (plan) => NextResponse.json({
      error: 'You already have a plan',
      currentPlan: plan.plan_type,
      shouldUpgrade: true,
      redirectToBilling: true
    }, { status: 400 })

    const existing = await currentSubscription(supabase, userId)
    if (existing) return alreadyOn(existing)

    const { data: userProfile, error: profileError } = await supabase
      .from('profiles')
      .select('stripe_customer_id, email, account_type')
      .eq('id', userId)
      .single()

    if (profileError) {
      console.error('❌ Profile error:', profileError)
      return NextResponse.json({ error: 'User profile not found', details: profileError.message }, { status: 404 })
    }

    // Only employer accounts may purchase subscription plans.
    if (userProfile?.account_type !== 'employer') {
      return NextResponse.json({
        error: 'Only employer accounts can purchase subscription plans. Please create or switch to an employer account.'
      }, { status: 403 })
    }

    let customerId = userProfile?.stripe_customer_id

    // Verify existing customer in Stripe
    if (customerId) {
      try {
        const customer = await stripe.customers.retrieve(customerId)
        if (customer.deleted) {
          customerId = null
        }
      } catch (error) {
        customerId = null
      }
    }

    // Stripe may know about a plan that we don't
    if (customerId) {
      try {
        const found = await adoptSubscription(supabase, userId, customerId)
        if (found) return alreadyOn(found)
      } catch (error) {
        console.warn('⚠️ Could not check Stripe subscriptions:', error.message)
      }
    }

    // Create or find customer
    if (!customerId) {
      try {
        // Search for existing customers
        const existingCustomers = await stripe.customers.list({
          email: userProfile.email,
          limit: 10
        })

        if (existingCustomers.data.length > 0) {
          const activeCustomer = existingCustomers.data.find(customer => !customer.deleted)
          if (activeCustomer) {
            customerId = activeCustomer.id

            await createSupabaseAdminClient()
              .from('profiles')
              .update({ stripe_customer_id: customerId })
              .eq('id', userId)
          }
        }

        if (!customerId) {
          const customer = await stripe.customers.create({
            email: userProfile.email,
            metadata: {
              userId: userId,
              createdBy: 'fieldjobs-app',
              createdAt: new Date().toISOString()
            }
          })
          customerId = customer.id

          await createSupabaseAdminClient()
            .from('profiles')
            .update({ stripe_customer_id: customerId })
            .eq('id', userId)
        }
      } catch (error) {
        console.error('❌ Customer creation failed:', error)
        return NextResponse.json({ 
          error: 'Failed to create customer',
          details: error.message 
        }, { status: 500 })
      }
    }

    // Create line item with either priceId or price_data
    let lineItem
    if (actualPriceId) {
      lineItem = { price: actualPriceId, quantity: 1 }
    } else {
      // Use dynamic pricing based on billing interval
      const planPricing = {
        'enterprise': {
          'monthly': { amount: 20800, name: 'Enterprise Plan (Monthly)', description: '20 job postings, 25 resume search credits', interval: 'month' },
          'yearly': { amount: 224600, name: 'Enterprise Plan (Annual)', description: '20 job postings, 25 resume search credits - Save $250!', interval: 'year' }
        },
        'unlimited': {
          'monthly': { amount: 32900, name: 'Unlimited Plan (Monthly)', description: 'Unlimited job postings, 100 resume search credits', interval: 'month' },
          'yearly': { amount: 355300, name: 'Unlimited Plan (Annual)', description: 'Unlimited job postings, 100 resume search credits - Save $395!', interval: 'year' }
        },
        // Legacy plans (kept for backwards compatibility)
        'starter': { 'monthly': { amount: 19900, name: 'Starter Plan', description: '3 active jobs', interval: 'month' }, 'yearly': { amount: 19900, name: 'Starter Plan', description: '3 active jobs', interval: 'month' } },
        'growth': { 'monthly': { amount: 29900, name: 'Growth Plan', description: '6 active jobs', interval: 'month' }, 'yearly': { amount: 29900, name: 'Growth Plan', description: '6 active jobs', interval: 'month' } },
        'professional': { 'monthly': { amount: 59900, name: 'Professional Plan', description: '15 active jobs', interval: 'month' }, 'yearly': { amount: 59900, name: 'Professional Plan', description: '15 active jobs', interval: 'month' } }
      }
      
      const pricing = planPricing[planType]?.[billingInterval]
      if (!pricing) {
        return NextResponse.json({ error: `Invalid plan type: ${planType}` }, { status: 400 })
      }
      
      lineItem = {
        price_data: {
          currency: 'usd',
          product_data: {
            name: pricing.name,
            description: pricing.description
          },
          unit_amount: pricing.amount,
          recurring: { interval: pricing.interval }
        },
        quantity: 1
      }
    }

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ['card'],
      line_items: [lineItem],
      mode: 'subscription',
      success_url: `${process.env.NEXT_PUBLIC_BASE_URL}/employer?success=true&plan=${planType}`,
      cancel_url: `${process.env.NEXT_PUBLIC_BASE_URL}/employer?canceled=true`,
      metadata: {
        userId: userId,
        planType: planType,
        isNewSubscription: 'true'
      },
      subscription_data: {
        metadata: {
          userId: userId,
          planType: planType
        }
        // Removed trial_period_days: 0 - this was causing the Stripe error
        // For immediate billing, we simply omit trial_period_days
      },
      allow_promotion_codes: false
    })

    return NextResponse.json({ 
      sessionId: session.id,
      url: session.url
    })
  } catch (error) {
    console.error('❌ FATAL ERROR in create-subscription:', error)
    console.error('Error stack:', error.stack)
    return NextResponse.json({ 
      error: 'Failed to create checkout session',
      details: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    }, { status: 500 })
  }
}
