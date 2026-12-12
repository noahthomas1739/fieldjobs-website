import { createSupabaseRouteClient } from '@/lib/supabase-server'
import { ensureProfileRow } from '@/lib/profile'

import { billingStripe as stripe } from '@/lib/stripe-server'

export async function POST(request) {
  try {
    const supabase = await createSupabaseRouteClient()
    
    const { jobId, featureType, userId } = await request.json()

    // Validate inputs
    if (!jobId || !featureType || !userId) {
      return Response.json({ error: 'Missing required fields' }, { status: 400 })
    }
    
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return Response.json({ error: 'Sign in required' }, { status: 401 })
    if (user.id !== userId) return Response.json({ error: 'Access denied' }, { status: 403 })
    await ensureProfileRow(supabase, user)

    // Dynamic pricing for job features
    const featurePricing = {
      'featured': {
        name: 'Featured Job Listing',
        amount: 2900, // $29.00
        description: 'Your job will appear at the top of search results and get highlighted styling for 30 days.'
      },
      'urgent': {
        name: 'Urgent Job Badge',
        amount: 1900, // $19.00
        description: 'Your job will display an "URGENT" badge to attract immediate attention for 14 days.'
      }
    }
    
    const featureConfig = featurePricing[featureType]
    if (!featureConfig) {
      console.error('❌ Invalid feature type:', featureType)
      return Response.json({ error: 'Invalid feature type' }, { status: 400 })
    }
    
    // Verify job belongs to user
    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', jobId)
      .eq('employer_id', userId)
      .single()
    
    if (jobError || !job) {
      console.error('❌ Job not found:', jobError)
      return Response.json({ error: 'Job not found or access denied' }, { status: 404 })
    }

    // Get user profile for Stripe customer
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
    
    if (profileError) {
      console.error('❌ Profile not found:', profileError)
      return Response.json({ error: 'User profile not found' }, { status: 404 })
    }

    // IMPORTANT: Ensure metadata keys match what webhook expects
    const metadata = {
      type: 'job_feature',
      user_id: userId,
      userId: userId, // Also include camelCase version
      job_id: jobId.toString(),
      jobId: jobId.toString(), // Also include camelCase version
      addon_type: featureType,
      featureType: featureType // Also include camelCase version
    }

    // Try to use Price IDs from environment, otherwise use dynamic pricing
    const priceIdMap = {
      'featured': process.env.NEXT_PUBLIC_STRIPE_FEATURED_PRICE_ID,
      'urgent': process.env.NEXT_PUBLIC_STRIPE_URGENT_PRICE_ID
    }
    
    let lineItem
    const priceId = priceIdMap[featureType]
    
    if (priceId) {
      lineItem = {
        price: priceId,
        quantity: 1
      }
    } else {
      lineItem = {
        price_data: {
          currency: 'usd',
          product_data: {
            name: featureConfig.name,
            description: featureConfig.description,
          },
          unit_amount: featureConfig.amount,
        },
        quantity: 1
      }
    }
    
    // Create Stripe checkout session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      customer_email: profile.email,
      line_items: [lineItem],
      mode: 'payment',
      success_url: `${process.env.NEXT_PUBLIC_BASE_URL}/employer?session_id={CHECKOUT_SESSION_ID}&feature_success=true`,
      cancel_url: `${process.env.NEXT_PUBLIC_BASE_URL}/employer?feature_cancelled=true`,
      metadata: metadata,
    })

    return Response.json({
      sessionId: session.id,
      url: session.url,
      success: true,
    })
  } catch (error) {
    console.error('❌ Error creating job feature checkout session:', error)
    return Response.json({ 
      error: 'Failed to create checkout session',
      details: error.message 
    }, { status: 500 })
  }
}
