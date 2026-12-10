'use client'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'
import {
  Gift,
  X,
  Target,
  Zap,
  Rocket,
  Check,
  Star,
} from 'lucide-react'

const billingComparison = {
  enterprise: { title: 'Enterprise', monthly: '$208', monthlyTotal: '$2,496', annual: '$187', annualTotal: '$2,246', savings: '$250' },
  unlimited: { title: 'Unlimited', monthly: '$329', monthlyTotal: '$3,948', annual: '$296', annualTotal: '$3,553', savings: '$395' },
}
const singleJobPrice = '$199'

export default function EmployersPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [showFreeJobBanner, setShowFreeJobBanner] = useState(true)
  const [freeJobEligible, setFreeJobEligible] = useState(false)
  const [checkingEligibility, setCheckingEligibility] = useState(false)

  // Annual savings modal state — lets the user pick monthly vs. annual billing
  // before we send them to Stripe for Enterprise / Unlimited subscriptions.
  const [selectedPlanForModal, setSelectedPlanForModal] = useState<'enterprise' | 'unlimited' | null>(null)
  const billingDialogRef = useRef<HTMLDialogElement>(null)
  const comparison = selectedPlanForModal ? billingComparison[selectedPlanForModal] : null

  useEffect(() => {
    const dialog = billingDialogRef.current
    if (selectedPlanForModal && dialog && !dialog.open) dialog.showModal()
  }, [selectedPlanForModal])

  // Check free job eligibility when user logs in
  useEffect(() => {
    const checkFreeJobEligibility = async () => {
      if (!user?.id) return

      try {
        setCheckingEligibility(true)
        const response = await fetch(`/api/free-job/check-eligibility?userId=${user.id}`)
        const data = await response.json()

        if (data.success) {
          setFreeJobEligible(data.eligible)
        }
      } catch (error) {
        console.error('Error checking free job eligibility:', error)
      } finally {
        setCheckingEligibility(false)
      }
    }

    if (user?.id) {
      checkFreeJobEligibility()
    }
  }, [user?.id])

  // FIXED: Handle free job banner click with multiple account type checks
  const handleFreeJobClick = () => {
    if (!user) {
      // Not logged in - redirect to account creation with return URL
      router.push('/auth/signup?redirect=free_job&type=employer')
      return
    }

    // Check if user is employer by looking at multiple possible locations
    const isEmployer = 
      user.user_metadata?.account_type === 'employer' ||
      user.app_metadata?.account_type === 'employer' ||
      user.user_metadata?.accountType === 'employer'
      // REMOVED: user.account_type === 'employer' (this property doesn't exist on User type)

    if (!isEmployer) {
      // Logged in but not employer - go to create employer account
      router.push('/auth/signup?type=employer&redirect=free_job')
      return
    }

    // Logged in employer - redirect to employer dashboard with free job
    if (freeJobEligible) {
      router.push('/employer?action=post-free-job')
    } else {
      router.push('/employer')
    }
  }

  // Shared employer check reused by all purchase handlers below (mirrors the
  // multi-location account_type check in handleFreeJobClick above).
  const isEmployerAccount = () =>
    user?.user_metadata?.account_type === 'employer' ||
    user?.app_metadata?.account_type === 'employer' ||
    user?.user_metadata?.accountType === 'employer'

  const canSignUpForFreeJob = !user || !isEmployerAccount()

  // Logged in but not an employer account - block the purchase, explain why,
  // and send them to create an employer account (returning here afterward).
  const blockNonEmployerPurchase = () => {
    alert('Only employer accounts can purchase job postings. Please create or switch to an employer account to continue.')
    router.push('/auth/signup?type=employer&returnTo=/employers')
  }

  // Purchase function for resume credits
  const handleCreditPurchase = async (packageType: string) => {
    // Check if user is signed in
    if (!user) {
      // Not logged in - these are typically first-time visitors from a cold
      // email campaign, so send them to account creation instead of login.
      router.push('/auth/signup?type=employer&returnTo=/employers')
      return
    }

    if (!isEmployerAccount()) {
      blockNonEmployerPurchase()
      return
    }

    try {
      const packageMapping: Record<string, { priceId: string; credits: number; amount: number }> = {
        'small': { 
          priceId: process.env.NEXT_PUBLIC_STRIPE_RESUME_CREDITS_10_PRICE_ID || '', 
          credits: 10, 
          amount: 3900 
        },
        'medium': { 
          priceId: process.env.NEXT_PUBLIC_STRIPE_RESUME_CREDITS_25_PRICE_ID || '', 
          credits: 25, 
          amount: 7900 
        },
        'large': { 
          priceId: process.env.NEXT_PUBLIC_STRIPE_RESUME_CREDITS_50_PRICE_ID || '', 
          credits: 50, 
          amount: 12900 
        }
      }

      const selectedPackage = packageMapping[packageType]
      
      const response = await fetch('/api/purchase-credits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          priceId: selectedPackage.priceId,
          credits: selectedPackage.credits,
          packageType: packageType,
          amount: selectedPackage.amount
        })
      })

      const data = await response.json()
      
      if (data.sessionId) {
        const { getStripe } = await import('@/lib/stripe-client')
        const stripe = await getStripe()
        if (stripe) {
          const result = await stripe.redirectToCheckout({
            sessionId: data.sessionId,
          })
          if (result?.error) {
            alert('Stripe redirect failed: ' + result.error.message)
          }
        } else if (data.url) {
          window.location.href = data.url
        } else {
          alert(
            'Checkout could not start. Set NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY in Vercel environment variables.'
          )
        }
      } else {
        alert('Error creating checkout session: ' + (data.error || 'Unknown error'))
      }
    } catch (error) {
      console.error('Error purchasing credits:', error)
      alert('Error starting checkout. Please try again.')
    }
  }

  // Purchase function for the one-time Single Job Post (NOT a subscription)
  const handleSingleJobPurchase = async () => {
    // Check if user is signed in
    if (!user) {
      // Not logged in - these are typically first-time visitors from a cold
      // email campaign, so send them to account creation instead of login.
      router.push('/auth/signup?type=employer&returnTo=/employers')
      return
    }

    if (!isEmployerAccount()) {
      blockNonEmployerPurchase()
      return
    }

    try {
      const response = await fetch('/api/stripe/create-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jobData: { title: 'Single Job Posting' },
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        alert('Error creating checkout session: ' + (data.error || 'Unknown error'))
        return
      }

      if (data.sessionId) {
        const { getStripe } = await import('@/lib/stripe-client')
        const stripe = await getStripe()
        if (stripe) {
          const result = await stripe.redirectToCheckout({
            sessionId: data.sessionId,
          })
          if (result?.error) {
            alert('Stripe redirect failed: ' + result.error.message)
          }
        } else if (data.url) {
          window.location.href = data.url
        } else {
          alert(
            'Checkout could not start. Set NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY in Vercel environment variables.'
          )
        }
      } else if (data.url) {
        window.location.href = data.url
      } else {
        alert('Error creating checkout session: ' + (data.error || 'Unknown error'))
      }
    } catch (error) {
      console.error('Error purchasing single job post:', error)
      alert('Error starting checkout. Please try again.')
    }
  }

  // Purchase function for subscription plans
  const handleSubscriptionPurchase = async (planType: string, billingInterval: 'monthly' | 'yearly' = 'yearly') => {
    // Check if user is signed in
    if (!user) {
      // Not logged in - these are typically first-time visitors from a cold
      // email campaign, so send them to account creation instead of login.
      router.push('/auth/signup?type=employer&returnTo=/employers')
      return
    }

    if (!isEmployerAccount()) {
      blockNonEmployerPurchase()
      return
    }

    // Check if user already has an active subscription
    try {
      const subscriptionResponse = await fetch(`/api/subscription-status?userId=${user.id}`)
      const subscriptionData = await subscriptionResponse.json()
      
      if (subscriptionData.success && subscriptionData.subscription && subscriptionData.subscription.status === 'active') {
        // User has active subscription, redirect to billing tab
        router.push('/employer?tab=billing')
        return
      }
    } catch (error) {
      console.error('Error checking subscription status:', error)
      // Continue with purchase flow if check fails
    }

    try {
      // Leave priceId empty so the server picks the correct Stripe price
      // based on planType + billingInterval (see /api/stripe/create-subscription).
      const priceId = ''

      const response = await fetch('/api/stripe/create-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          priceId: priceId,
          planType: planType,
          billingInterval: billingInterval,
          userId: user.id,
        }),
      })

      const data = await response.json()

      if (data.sessionId) {
        const { getStripe } = await import('@/lib/stripe-client')
        const stripe = await getStripe()
        if (stripe) {
          const result = await stripe.redirectToCheckout({
            sessionId: data.sessionId,
          })
          if (result?.error) {
            alert('Stripe redirect failed: ' + result.error.message)
          }
        } else if (data.url) {
          window.location.href = data.url
        } else {
          alert(
            'Checkout could not start. Set NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY in Vercel environment variables.'
          )
        }
      } else {
        alert('Error creating checkout session: ' + (data.error || 'Unknown error'))
      }
    } catch (error) {
      console.error('Error purchasing subscription:', error)
      alert('Error starting checkout. Please try again.')
    }
  }

  // Purchase function for add-on features (Featured Listing / Urgent Badge).
  //
  // NOTE: Featured/Urgent are applied to a specific job posting (see
  // app/api/purchase-job-feature/route.js, which requires a jobId) - there's
  // no standalone checkout for these without a job to attach them to, and
  // this page previously posted to a non-existent /api/stripe/create-checkout
  // route. Rather than inventing a new "pending credit" purchase-without-a-job
  // system, this sends employers to their job list in the dashboard to pick
  // (or post) a job to apply the add-on to - the same thing the "Manage
  // Featured/Urgent Jobs" buttons in the employer dashboard's billing tab
  // already do (see app/employer/page.tsx, setActiveTab('jobs')).
  const handleAddonPurchase = () => {
    // Check if user is signed in
    if (!user) {
      // Not logged in - these are typically first-time visitors from a cold
      // email campaign, so send them to account creation instead of login.
      router.push('/auth/signup?type=employer&returnTo=/employers')
      return
    }

    if (!isEmployerAccount()) {
      blockNonEmployerPurchase()
      return
    }

    router.push('/employer?tab=jobs')
  }

  const chooseBillingInterval = (interval: 'monthly' | 'yearly') => {
    if (!selectedPlanForModal) return
    billingDialogRef.current?.close()
    void handleSubscriptionPurchase(selectedPlanForModal, interval)
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 sm:py-8">
      {showFreeJobBanner && !loading && !checkingEligibility && (canSignUpForFreeJob || freeJobEligible) && (
        <aside aria-label="Free job posting" className="relative mb-6 flex flex-col items-start gap-3 rounded-lg bg-brand-900 py-3 pl-4 pr-14 text-white sm:flex-row sm:items-center sm:justify-center sm:gap-5">
          <p className="flex items-start gap-2 text-sm font-medium">
            <Gift size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
            {canSignUpForFreeJob
              ? 'Post your first job free for 90 days. No credit card required.'
              : 'You’re eligible to post your first job free for 90 days.'}
          </p>
          <button type="button" onClick={handleFreeJobClick} className="min-h-11 shrink-0 rounded-md bg-white px-4 font-semibold text-brand-800 hover:bg-brand-50">
            {canSignUpForFreeJob ? 'Sign Up Free' : 'Post Your Free Job'}
          </button>
          <button type="button" aria-label="Dismiss free job offer" onClick={() => setShowFreeJobBanner(false)} className="absolute right-1 top-1 inline-flex size-11 items-center justify-center rounded-md hover:bg-white/15 sm:top-1/2 sm:-translate-y-1/2">
            <X size={20} aria-hidden="true" />
          </button>
        </aside>
      )}

      <div className="mb-8 rounded-lg bg-gray-900 px-4 py-8 text-center text-white sm:px-8 sm:py-12">
        <h1 className="mb-3 text-3xl font-bold text-white sm:text-4xl">Why Choose FieldJobs?</h1>
        <p className="text-lg text-gray-200 sm:text-xl">The premier destination for technical industry hiring</p>
        <a href="#plans" className="mt-4 inline-flex min-h-11 items-center rounded-md bg-white px-4 font-semibold text-gray-900 hover:bg-gray-100">
          Compare Plans
        </a>
      </div>

      <div className="grid md:grid-cols-3 gap-8 mb-8">
        <div className="text-center">
          <h2 className="text-xl font-bold text-brand-600 mb-3 flex items-center justify-center gap-2">
            <Target aria-hidden="true" size={20} />
            Targeted Reach
          </h2>
          <p>Connect directly with qualified engineers, technicians, and technical professionals.</p>
        </div>
        <div className="text-center">
          <h2 className="text-xl font-bold text-brand-600 mb-3 flex items-center justify-center gap-2">
            <Zap aria-hidden="true" size={20} />
            Fast Hiring
          </h2>
          <p>Post jobs and start receiving applications within hours from our active candidate base.</p>
        </div>
        <div className="text-center">
          <h2 className="text-xl font-bold text-brand-600 mb-3 flex items-center justify-center gap-2">
            <Rocket aria-hidden="true" size={20} />
            Quick Results
          </h2>
          <p>Post jobs in minutes and start receiving applications immediately.</p>
        </div>
      </div>

      {/* Pricing Plans Section */}
      <div id="plans" tabIndex={-1} className="mb-12 scroll-mt-24">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold mb-4">Choose Your Plan</h2>
          <p className="text-xl text-gray-600">Flexible pricing to fit your hiring needs</p>
          {freeJobEligible && user && (
            <div className="bg-green-100 text-green-800 p-3 rounded-lg mt-4 inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
              <Gift size={16} />
              You&apos;re eligible for a free job posting. <button onClick={handleFreeJobClick} className="min-h-11 underline font-semibold">Post it now</button>
            </div>
          )}
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-8">
          {/* Single Job Option */}
          <div className="border-2 border-border rounded-lg p-6 text-center flex flex-col bg-white shadow-sm">
            <h3 className="text-xl font-semibold mb-4">Single Job Post</h3>
            <div className="text-3xl font-bold text-brand-600 mb-2">{singleJobPrice}</div>
            <div className="text-gray-600 mb-4">one-time payment</div>
            <ul className="space-y-2 text-sm mb-6 text-left flex-grow">
              <li className="flex items-center gap-2"><Check size={16} className="text-green-600 shrink-0" /> 1 job posting</li>
              <li className="flex items-center gap-2"><Check size={16} className="text-green-600 shrink-0" /> 60-day duration</li>
              <li className="flex items-center gap-2"><Check size={16} className="text-green-600 shrink-0" /> Full applicant access</li>
              <li className="flex items-center gap-2"><Check size={16} className="text-green-600 shrink-0" /> Email support</li>
              <li className="flex items-center gap-2"><Check size={16} className="text-green-600 shrink-0" /> Advanced analytics</li>
            </ul>
            <button 
              onClick={handleSingleJobPurchase}
              className="w-full bg-brand-600 hover:bg-brand-700 text-white py-3 rounded-lg font-semibold"
            >
              Purchase Now
            </button>
          </div>

          {/* Enterprise Plan */}
          <div className="border-2 border-tier2-500 rounded-lg p-6 bg-tier2-50 text-center flex flex-col relative shadow-sm">
            <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
              <span className="bg-tier2-700 text-white whitespace-nowrap px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1">
                <Star size={12} fill="white" />
                BEST VALUE
              </span>
            </div>
            <h3 className="text-xl font-semibold mb-4">Enterprise</h3>
            <div className="text-3xl font-bold text-tier2-600 mb-2">$208</div>
            <div className="text-gray-600 text-sm mb-1">per month</div>
            <div className="text-green-700 text-sm font-semibold mb-4">Save $250/yr — $2,246/yr with annual billing</div>
            <ul className="space-y-2 text-sm mb-6 text-left flex-grow">
              <li className="flex items-center gap-2"><Check size={16} className="text-green-600 shrink-0" /> 20 job postings</li>
              <li className="flex items-center gap-2"><Check size={16} className="text-green-600 shrink-0" /> 25 resume search credits</li>
              <li className="flex items-center gap-2"><Check size={16} className="text-green-600 shrink-0" /> Email support</li>
              <li className="flex items-center gap-2"><Check size={16} className="text-green-600 shrink-0" /> Advanced analytics</li>
            </ul>
            <button 
              type="button"
              aria-haspopup="dialog"
              aria-label="Choose Enterprise Plan"
              onClick={() => setSelectedPlanForModal('enterprise')}
              className="w-full bg-tier2-600 hover:bg-tier2-700 text-white py-3 rounded-lg font-semibold"
            >
              Choose Plan
            </button>
          </div>

          {/* Unlimited Plan */}
          <div className="border-2 border-tier3-500 rounded-lg p-6 bg-tier3-50 text-center flex flex-col shadow-sm">
            <h3 className="text-xl font-semibold mb-4">Unlimited</h3>
            <div className="text-3xl font-bold text-tier3-600 mb-2">$329</div>
            <div className="text-gray-600 text-sm mb-1">per month</div>
            <div className="text-green-700 text-sm font-semibold mb-4">Save $395/yr — $3,553/yr with annual billing</div>
            <ul className="space-y-2 text-sm mb-6 text-left flex-grow">
              <li className="flex items-center gap-2"><Check size={16} className="text-green-600 shrink-0" /> Unlimited job postings</li>
              <li className="flex items-center gap-2"><Check size={16} className="text-green-600 shrink-0" /> 100 resume search credits</li>
              <li className="flex items-center gap-2"><Check size={16} className="text-green-600 shrink-0" /> Priority support</li>
              <li className="flex items-center gap-2"><Check size={16} className="text-green-600 shrink-0" /> Advanced analytics</li>
            </ul>
            <button 
              type="button"
              aria-haspopup="dialog"
              aria-label="Choose Unlimited Plan"
              onClick={() => setSelectedPlanForModal('unlimited')}
              className="w-full bg-tier3-600 hover:bg-tier3-700 text-white py-3 rounded-lg font-semibold"
            >
              Choose Plan
            </button>
          </div>
        </div>

        {/* Add-On Features */}
        <div className="bg-gray-50 p-4 sm:p-8 rounded-lg mb-8">
          <h3 className="text-2xl font-bold text-center mb-6">Premium Add-Ons</h3>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center p-6 bg-white rounded-lg border border-border shadow-sm">
              <h4 className="font-semibold mb-3">Extra Resume Search Credits</h4>
              <div className="text-lg font-bold text-brand-600 mb-4">Never expire</div>
              <div className="space-y-3">
                <div>
                  <button 
                    onClick={() => handleCreditPurchase('small')}
                    className="min-h-11 w-full bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded mb-1"
                  >
                    $39 - Buy 10 Credits
                  </button>
                </div>
                <div>
                  <button 
                    onClick={() => handleCreditPurchase('medium')}
                    className="min-h-11 w-full bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded mb-1"
                  >
                    $79 - Buy 25 Credits
                  </button>
                </div>
                <div>
                  <button 
                    onClick={() => handleCreditPurchase('large')}
                    className="min-h-11 w-full bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded"
                  >
                    $129 - Buy 50 Credits
                  </button>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-3">Need to unlock more candidate contact info from our database? Buy extra credits for busy periods.</p>
            </div>
            <div className="text-center p-6 bg-white rounded-lg border border-border shadow-sm">
              <h4 className="font-semibold mb-3">Featured Job</h4>
              <div className="text-lg font-bold text-brand-600 mb-2">+$29</div>
              <div className="text-sm text-gray-600 mb-4">per job posting</div>
              <p className="text-sm text-gray-600 mb-4">Feature a job from your dashboard to highlight it at the top of search results.</p>
              <button 
                onClick={handleAddonPurchase}
                className="min-h-11 bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded"
              >
                Choose Job to Feature
              </button>
              <p className="text-xs text-green-600 mt-2 font-medium flex items-center justify-center gap-1">
                <Check size={14} />
                Works with free jobs too
              </p>
            </div>
            <div className="text-center p-6 bg-white rounded-lg border border-border shadow-sm">
              <h4 className="font-semibold mb-3">Urgent Badge</h4>
              <div className="text-lg font-bold text-brand-600 mb-2">+$19</div>
              <div className="text-sm text-gray-600 mb-4">per job posting</div>
              <p className="text-sm text-gray-600 mb-4">Mark a job as urgent from your dashboard to help it stand out to job seekers.</p>
              <button 
                onClick={handleAddonPurchase}
                className="min-h-11 bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded"
              >
                Choose Job to Mark Urgent
              </button>
              <p className="text-xs text-green-600 mt-2 font-medium flex items-center justify-center gap-1">
                <Check size={14} />
                Works with free jobs too
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="text-center bg-gray-50 p-4 sm:p-8 rounded-lg">
        <h2 className="text-2xl font-bold mb-4">Ready to Find Your Next Great Hire?</h2>
        <p className="mb-6">Join hundreds of technical companies using FieldJobs</p>
        <div className="flex justify-center gap-4">
          {canSignUpForFreeJob || freeJobEligible ? (
            <button 
              onClick={handleFreeJobClick}
              className="bg-gradient-to-r from-green-800 to-brand-700 hover:from-green-900 hover:to-brand-800 text-white px-8 py-3 rounded-lg text-lg font-semibold shadow-lg inline-flex items-center gap-2"
            >
              <Gift size={18} aria-hidden="true" className="shrink-0" />
              Post Your First Job Free
            </button>
          ) : (
            <button 
              onClick={handleSingleJobPurchase}
              className="bg-brand-600 hover:bg-brand-700 text-white px-8 py-3 rounded-lg text-lg font-semibold"
            >
              Buy a Single Job Post · {singleJobPrice}
            </button>
          )}
        </div>
      </div>

      <dialog
        ref={billingDialogRef}
        onClose={() => setSelectedPlanForModal(null)}
        aria-labelledby="billing-title"
        aria-describedby="billing-description"
        className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-lg bg-white p-4 text-gray-900 shadow-xl backdrop:bg-black/50 sm:p-6"
      >
        {comparison && (
          <>
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h2 id="billing-title" className="text-2xl font-bold">{comparison.title} Billing</h2>
                <p id="billing-description" className="mt-1 text-gray-600">Save 10% when you pay annually.</p>
              </div>
              <button type="button" aria-label="Close billing options" onClick={() => billingDialogRef.current?.close()} className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100">
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="mb-5 grid grid-cols-2 gap-2 sm:gap-3">
              <div className="min-w-0 rounded-lg border border-gray-200 bg-gray-50 p-3 sm:p-4">
                <p className="text-sm font-semibold text-gray-700">Monthly plan</p>
                <p className="mt-1 text-xl font-bold">{comparison.monthly}<span className="text-xs font-medium">/mo</span></p>
                <p className="text-xs text-gray-600">{comparison.monthlyTotal} per year</p>
              </div>
              <div className="min-w-0 rounded-lg border border-green-200 bg-green-50 p-3 text-green-800 sm:p-4">
                <p className="text-sm font-semibold">Annual plan</p>
                <p className="mt-1 text-xl font-bold">{comparison.annual}<span className="text-xs font-medium">/mo</span></p>
                <p className="text-xs">{comparison.annualTotal} billed yearly</p>
                <p className="mt-2 text-sm font-semibold">Save {comparison.savings} per year</p>
              </div>
            </div>

            <div className="grid gap-2">
              <button
                type="button"
                onClick={() => chooseBillingInterval('yearly')}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800"
              >
                <Check size={20} aria-hidden="true" />
                Choose Annual Plan
              </button>
              <button
                type="button"
                onClick={() => chooseBillingInterval('monthly')}
                className="min-h-11 rounded-lg bg-gray-100 px-4 py-2 font-medium text-gray-700 hover:bg-gray-200"
              >
                Choose Monthly Plan
              </button>
            </div>
          </>
        )}
      </dialog>
    </div>
  )
}
