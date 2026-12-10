'use client'

import { useAuth } from '@/hooks/useAuth'
import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import DashboardDialog from './DashboardDialog'
import SubscriptionManagement from '@/components/SubscriptionManagement'
import { cleanJobDescriptionText } from '@/lib/formatJobDescription'
import {
  BarChart3,
  Briefcase,
  Mail,
  Search,
  TrendingUp,
  ShoppingCart,
  User,
  Gift,
  Star,
  Zap,
  CheckCircle2,
  FileText,
  CreditCard,
  Pencil,
  Save,
  X,
  PartyPopper,
  PiggyBank,
  DollarSign,
  ArrowRight,
} from 'lucide-react'

const emptyJobForm = {
  title: '',
  company: '',
  description: '',
  requirements: '',
  region: '',
  hourlyRate: '',
  duration: '',
  startDate: '',
  industry: '',
  classification: '',
  benefits: '',
  contactEmail: '',
  contactPhone: '',
}

function openApplicantResume(application: { id: number | string; resume_url: string }) {
  const viewerUrl = /\.pdf(?:[?#]|$)/i.test(application.resume_url)
    ? `/resume-viewer?applicationId=${encodeURIComponent(application.id)}`
    : `/api/view-resume-secure?url=${encodeURIComponent(application.resume_url)}`
  window.open(viewerUrl, '_blank', 'noopener,noreferrer')
}

function DashboardLoading() {
  return (
    <div role="status" className="grid min-h-[45vh] place-items-center bg-gray-50 px-4 py-12 text-center text-gray-700">
      Loading your dashboard…
    </div>
  )
}

function EmployerDashboardContent() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  
  // State management
  const [activeTab, setActiveTab] = useState('overview')
  const [isLoading, setIsLoading] = useState(true)
  const [autoRefresh, setAutoRefresh] = useState(true)
  
  // Data states with proper types
  const [jobs, setJobs] = useState<any[]>([])
  const [applications, setApplications] = useState<any[]>([])
  const [analytics, setAnalytics] = useState<any>({})
  const [profile, setProfile] = useState<any>({})
  const [subscription, setSubscription] = useState<any>({
    tier: 'free',
    credits: 0,
    activeJobs: 0,
    stripeSubscriptionId: null
  })
  
  // Free job feature states
  const [freeJobEligible, setFreeJobEligible] = useState(false)
  const [checkingEligibility, setCheckingEligibility] = useState(true)
  const [showFreeJobForm, setShowFreeJobForm] = useState(false)
  const [pendingPrompts, setPendingPrompts] = useState<any[]>([])
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false)
  const [currentPrompt, setCurrentPrompt] = useState<any>(null)
  
  // Subscription check state for prevention logic
  const [subscriptionCheck, setSubscriptionCheck] = useState({
    loading: true,
    hasActiveSubscription: false,
    currentPlan: 'free',
    canPurchaseNew: true
  })
  
  // Modal states
  const [showJobForm, setShowJobForm] = useState(false)
  const [showApplicationModal, setShowApplicationModal] = useState(false)
  const [showFeatureModal, setShowFeatureModal] = useState(false)
  const [selectedApplication, setSelectedApplication] = useState<any>(null)
  const [selectedJobForFeature, setSelectedJobForFeature] = useState<any>(null)
  const [featureType, setFeatureType] = useState('') // 'featured' or 'urgent'
  const [editingJob, setEditingJob] = useState<any>(null)
  
  // Resume search states
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [searchFilters, setSearchFilters] = useState({
    keywords: '',
    location: '',
    classification: '',
    specialization: '',
    minExperience: '',
    maxExperience: '',
    industries: '',
    clearance: '',
    availableBy: '',
    minRate: '',
    maxRate: ''
  })
  const [searchLoading, setSearchLoading] = useState(false)
  const [userCredits, setUserCredits] = useState(0)
  const [unlockedProfiles, setUnlockedProfiles] = useState(new Set())
  
  // Job form data
  const [jobForm, setJobForm] = useState(emptyJobForm)
  const [savingJob, setSavingJob] = useState(false)
  const [jobFormError, setJobFormError] = useState('')

  // Profile editing states
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [profileForm, setProfileForm] = useState({
    company: '',
    phone: '',
    email: '',
    website: '',
    address: '',
    city: '',
    state: '',
    zipCode: ''
  })

  // Annual savings modal state
  const [showAnnualSavingsModal, setShowAnnualSavingsModal] = useState(false)
  const [selectedPlanForModal, setSelectedPlanForModal] = useState<{plan: string, priceId: string} | null>(null)

  // Application filtering states
  const [selectedJobFilter, setSelectedJobFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('') // Empty = show all statuses
  const [updatingApplication, setUpdatingApplication] = useState(false)

  // Track notification state to prevent duplicates
  const [notificationShown, setNotificationShown] = useState(false)
  const [processingPayment, setProcessingPayment] = useState(false)

  // Free job functions
  const checkFreeJobEligibility = async () => {
    try {
      if (!user?.id) return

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

  const checkUpgradePrompts = async () => {
    try {
      if (!user?.id) return

      const response = await fetch(`/api/free-job/upgrade-prompts?userId=${user.id}`)
      const data = await response.json()

      if (data.success && data.prompts.length > 0) {
        setPendingPrompts(data.prompts)
        const urgentPrompt = data.prompts[0]
        setCurrentPrompt(urgentPrompt)
        setShowUpgradePrompt(true)
      }
    } catch (error) {
      console.error('Error checking upgrade prompts:', error)
    }
  }

  const submitFreeJob = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!user?.id || savingJob) return
    
    setSavingJob(true)
    setJobFormError('')
    try {

      const response = await fetch('/api/free-job/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          jobData: jobForm
        })
      })

      const data = await response.json()

      if (data.success) {
        alert(data.message)
        await loadJobs()
        setFreeJobEligible(false)
        setShowFreeJobForm(false)
        setJobForm(emptyJobForm)
      } else {
        setJobFormError(data.error || 'Could not post your job. Please try again.')
      }
    } catch (error) {
      console.error('Error creating free job:', error)
      setJobFormError('Could not post your job. Please try again.')
    } finally {
      setSavingJob(false)
    }
  }

  const handlePromptAction = async (action: string) => {
    try {
      if (currentPrompt) {
        await fetch('/api/free-job/upgrade-prompts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            promptId: currentPrompt.id,
            action: action
          })
        })
      }

      setShowUpgradePrompt(false)
      setCurrentPrompt(null)

      if (action === 'upgrade') {
        setActiveTab('billing')
      }
    } catch (error) {
      console.error('Error handling prompt action:', error)
    }
  }

  // Helper functions for subscription management
  const getPlanLevel = (plan: string) => {
    const levels: Record<string, number> = { free: 0, starter: 1, growth: 2, professional: 3, enterprise: 4, unlimited: 5 }
    return levels[plan] || 0
  }

  // FIXED: Immediate upgrades, end-of-cycle downgrades with proper types
  const handleUpgrade = async (priceId: string, planType: string) => {
    if (!user?.id) {
      alert('Please log in to upgrade your subscription.')
      return
    }

    try {
      setIsLoading(true)
      
      if (!subscription?.stripeSubscriptionId) {
        alert('No active subscription found. Please contact support.')
        return
      }

      const response = await fetch('/api/stripe/manage-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upgrade_immediate',
          userId: user.id,
          newPriceId: priceId,
          newPlanType: planType,
          subscriptionId: subscription.stripeSubscriptionId
        })
      })
  
      const data = await response.json()
      
      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}`)
      }

      if (data.success) {
        alert(data.message || 'Upgrade successful!')
        // Reload subscription data
        await loadSubscription()
        // Refresh the entire dashboard
        window.location.reload()
      } else {
        alert(data.error || 'Upgrade failed')
      }
    } catch (error: any) {
      console.error('Upgrade error:', error)
      alert('Upgrade failed: ' + error.message)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDowngrade = async (priceId: string, planType: string) => {
    if (!user?.id) {
      alert('Please log in to manage your subscription.')
      return
    }

    try {
      const confirmed = confirm(`You'll keep your current features until your next billing date, then switch to ${planType}. Continue?`)
      if (!confirmed) return

      if (!subscription?.stripeSubscriptionId) {
        alert('No active subscription found. Please contact support.')
        return
      }
  
      setIsLoading(true)
      
      const response = await fetch('/api/stripe/manage-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'downgrade_end_cycle',
          userId: user.id,
          newPriceId: priceId,
          newPlanType: planType,
          subscriptionId: subscription.stripeSubscriptionId
        })
      })
  
      const data = await response.json()
      
      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}`)
      }

      if (data.success) {
        alert(data.message || 'Downgrade scheduled successfully!')
        await loadSubscription()
      } else {
        alert(data.error || 'Downgrade failed')
      }
    } catch (error: any) {
      console.error('Downgrade error:', error)
      alert('Downgrade failed: ' + error.message)
    } finally {
      setIsLoading(false)
    }
  }

  const renderSubscriptionButton = (plan: string, priceId: string) => {
    // Use the actual subscription state instead of subscriptionCheck for more accurate data
    const currentPlan = subscription.tier || 'free'
    const hasActiveSubscription = subscription.tier !== 'free' && subscription.stripeSubscriptionId
    const isCurrentPlan = currentPlan === plan
    const currentLevel = getPlanLevel(currentPlan)
    const planLevel = getPlanLevel(plan)
    const isUpgrade = hasActiveSubscription && planLevel > currentLevel
    const isDowngrade = hasActiveSubscription && planLevel < currentLevel
    
    console.log(`Button for ${plan}: current=${currentPlan}, isCurrentPlan=${isCurrentPlan}, hasActive=${hasActiveSubscription}`)

    if (isCurrentPlan) {
      return (
        <button disabled className="w-full bg-gray-300 text-gray-600 py-3 rounded-lg font-medium cursor-not-allowed">
          Current Plan
        </button>
      )
    }

    if (hasActiveSubscription) {
      if (isUpgrade) {
        return (
          <button
            onClick={() => handleUpgrade(priceId, plan)}
            className="w-full bg-brand-600 hover:bg-brand-700 text-white py-3 rounded-lg font-medium"
            disabled={isLoading}
          >
            {isLoading ? 'Processing...' : 'Upgrade'}
          </button>
        )
      } else if (isDowngrade) {
        return (
          <button
            onClick={() => handleDowngrade(priceId, plan)}
            className="w-full bg-brand-600 hover:bg-brand-700 text-white py-3 rounded-lg font-medium"
            disabled={isLoading}
          >
            {isLoading ? 'Processing...' : 'Downgrade'}
          </button>
        )
      }
    } else {
      return (
        <button
          onClick={() => {
            setSelectedPlanForModal({plan, priceId})
            setShowAnnualSavingsModal(true)
          }}
          className="w-full bg-brand-600 hover:bg-brand-700 text-white py-3 rounded-lg font-medium"
          disabled={isLoading}
        >
          {isLoading ? 'Processing...' : 'Choose Plan'}
        </button>
      )
    }

    return null
  }

  const handleSubscriptionPurchase = async (planType: string, billingInterval: 'monthly' | 'yearly' = 'yearly') => {
    if (!user?.id) return
    
    try {
      setIsLoading(true)
      
      // Use actual subscription state instead of subscriptionCheck
      const hasActiveSubscription = subscription.tier !== 'free' && subscription.stripeSubscriptionId
      
      if (hasActiveSubscription) {
        alert(`You already have an active ${subscription.tier} subscription. Please use the upgrade/downgrade options instead.`)
        return
      }
      
      // Use empty priceId to trigger dynamic pricing in the API
      // This avoids dependency on environment variables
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
          userId: user.id
        }),
      })
      
      const data = await response.json()
      
      console.log('Subscription response:', data) // Debug log
      
      if (!response.ok) {
        if (data.shouldUpgrade || data.redirectToBilling) {
          // User has an active subscription, redirect to billing portal
          alert(data.message + ' Redirecting to billing portal...')
          
          // Open billing portal
          try {
            const portalResponse = await fetch('/api/stripe/manage-subscription', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'get_billing_portal',
                userId: user.id
              })
            })
            
            const portalData = await portalResponse.json()
            if (portalData.url) {
              window.location.href = portalData.url
            } else {
              // Fallback: just switch to billing tab
              setActiveTab('billing')
            }
          } catch (error) {
            console.error('Error opening billing portal:', error)
            setActiveTab('billing')
          }
          return
        }
        throw new Error(data.error || `HTTP ${response.status}`)
      }
      
      if (data.sessionId) {
        console.log('Redirecting to Stripe checkout:', data.sessionId)
        try {
          const { getStripe } = await import('@/lib/stripe-client')
          const stripe = await getStripe()
          if (stripe) {
            const result = await stripe.redirectToCheckout({
              sessionId: data.sessionId,
            })
            if (result?.error) {
              console.error('Stripe redirect error:', result.error)
              alert('Stripe redirect failed: ' + result.error.message)
            }
          } else if (data.url) {
            window.location.href = data.url
          } else {
            alert(
              'Checkout could not start. Set NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY on the server, or contact support.'
            )
          }
        } catch (stripeError) {
          console.error('Stripe loading/redirect error:', stripeError)
          if (data.url) {
            window.location.href = data.url
          } else {
            alert('Could not load Stripe. Please try again or contact support.')
          }
        }
      } else if (data.url) {
        console.log('Redirecting to URL:', data.url)
        window.location.href = data.url
      } else {
        console.error('No session ID or URL in response:', data)
        alert('Error: No checkout URL received')
      }
    } catch (error: any) {
      console.error('Error purchasing subscription:', error)
      alert('Error starting checkout. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSingleJobPurchase = async () => {
    try {
      setIsLoading(true)
      
      const response = await fetch('/api/stripe/create-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jobData: { title: 'Single Job Posting' }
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
      } else {
        alert('Error creating checkout session: ' + (data.error || 'Unknown error'))
      }
    } catch (error) {
      console.error('Error purchasing single job:', error)
      alert('Error starting checkout. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleAddonPurchase = async (addonType: string) => {
    try {
      setIsLoading(true)
      
      // Use empty priceId to trigger dynamic pricing in the API
      // This avoids dependency on environment variables
      const priceId = ''
      
      const response = await fetch('/api/stripe/purchase-addon', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          addonType: addonType,
          priceId: priceId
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
      console.error('Error purchasing addon:', error)
      alert('Error starting checkout. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleJobFeaturePurchase = async (jobId: number, featureType: string) => {
    console.log('CLIENT: Feature purchase clicked!', { jobId, featureType, userId: user?.id })
    
    if (!user?.id) {
      console.log('CLIENT: No user ID, aborting')
        return
      }
    
    try {
      setIsLoading(true)
      console.log('CLIENT: Calling API /api/purchase-job-feature')
      
      const response = await fetch('/api/purchase-job-feature', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jobId: jobId,
          featureType: featureType,
          userId: user.id
        }),
      })
      
      console.log('CLIENT: API response status:', response.status)
      const data = await response.json()
      console.log('CLIENT: API response data:', data)
      
      if (data.sessionId) {
        console.log('CLIENT: Got session ID, redirecting to Stripe')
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
        console.log('CLIENT: No session ID in response')
        alert('Error creating checkout session: ' + (data.error || 'Unknown error'))
      }
    } catch (error) {
      console.error('CLIENT: Error purchasing job feature:', error)
      alert('Error starting checkout. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const openFeaturePurchase = (job: any, type: string) => {
    setSelectedJobForFeature(job)
    setFeatureType(type)
    setShowFeatureModal(true)
  }

  const loadUserCredits = async () => {
    if (!user?.id) return
    
    try {
      const response = await fetch(`/api/subscription-status?userId=${user.id}`)
      const data = await response.json()
      if (data.success) {
        setUserCredits(data.credits || 0)
      }
    } catch (error) {
      console.error('Error loading credits:', error)
    }
  }

  // FIXED: Enhanced subscription loading with better error handling
  const loadSubscription = async () => {
    try {
      if (!user?.id) {
        console.log('No user ID, skipping subscription load')
        return
      }
      
      console.log('Loading subscription for user:', user.id)
      
      const response = await fetch(`/api/subscription-status?userId=${user.id}`)
      const data = await response.json()
      
      console.log('Subscription API response:', data)
      
      if (data.success) {
        // Handle both subscription and single job purchase responses
        const subscriptionData = data.subscription ? {
          tier: data.subscription.plan_type || 'free',
          credits: data.subscription.credits || 0,
          activeJobs: jobs.length || 0, // Use actual job count, not limit
          activeJobsLimit: data.active_jobs_limit || data.subscription?.active_jobs_limit || 0, // Use top-level (includes single jobs)
          status: data.subscription.status,
          currentPeriodEnd: data.subscription.current_period_end,
          stripeSubscriptionId: data.subscription.stripe_subscription_id || null
        } : {
          // Handle free tier with optional single job purchases
          tier: 'free', // Always show 'free' for non-subscription users
          credits: data.credits || 0,
          activeJobs: jobs.length || 0, // Use actual job count, not limit
          activeJobsLimit: data.active_jobs_limit || 0, // Store limit separately (includes single job purchases)
          status: data.status || 'active',
          currentPeriodEnd: null,
          stripeSubscriptionId: null
        }
        
        console.log('Setting subscription state:', subscriptionData.tier)
        setSubscription(subscriptionData)
        console.log('Subscription state set:', subscriptionData)
      } else {
        console.log('No active subscription found, setting free tier')
        setSubscription({ tier: 'free', credits: 0, activeJobs: 0, activeJobsLimit: 0, stripeSubscriptionId: null })
      }
    } catch (error) {
      console.error('Error loading subscription:', error)
      setSubscription({ tier: 'free', credits: 0, activeJobs: 0, stripeSubscriptionId: null })
    }
  }

  const searchResumes = async () => {
    try {
      setSearchLoading(true)
      
      const queryParams = new URLSearchParams()
      Object.entries(searchFilters).forEach(([key, value]) => {
        if (value) queryParams.append(key, value)
      })
      
      const response = await fetch(`/api/resume-search?${queryParams}`)
      const data = await response.json()
      
      if (data.success) {
        setSearchResults(data.profiles)
      } else {
        alert('Error searching resumes: ' + data.error)
      }
    } catch (error) {
      console.error('Error searching resumes:', error)
      alert('Error searching resumes')
    } finally {
      setSearchLoading(false)
    }
  }

  const unlockProfile = async (profileId: number) => {
    if (!user?.id) return
    
    if (userCredits < 1) {
      alert('Insufficient credits. Please purchase resume search credits to view contact details.')
      return
    }
    
    if (unlockedProfiles.has(profileId)) {
      return
    }
    
    try {
      const response = await fetch('/api/unlock-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId, userId: user.id })
      })
      
      const data = await response.json()
      if (data.success) {
        setUnlockedProfiles(prev => new Set([...prev, profileId]))
        setUserCredits(prev => prev - 1)
        alert('Contact details unlocked. 1 credit used.')
      } else {
        alert('Error unlocking profile: ' + data.error)
      }
    } catch (error) {
      console.error('Error unlocking profile:', error)
      alert('Error unlocking profile')
    }
  }

  const filteredApplications = applications.filter((app: any) => {
    const matchesJob = !selectedJobFilter || app.job_id === parseInt(selectedJobFilter) || app.job_id === selectedJobFilter
    const matchesStatus = !statusFilter || app.status === statusFilter
    return matchesJob && matchesStatus
  })

  // Debug logging (moved outside filter function)
  if (applications.length > 0 && filteredApplications.length === 0) {
    console.log('Filter Debug:', {
      selectedJobFilter,
      statusFilter,
      totalApplications: applications.length,
      filteredCount: filteredApplications.length,
      sampleApp: applications[0] ? {
        id: applications[0].id,
        job_id: applications[0].job_id,
        status: applications[0].status
      } : null
    })
  }

  // useEffect hooks
  useEffect(() => {
    if (user?.id) {
      checkFreeJobEligibility()
      checkUpgradePrompts()

      const interval = setInterval(checkUpgradePrompts, 60000)
      return () => clearInterval(interval)
    }
  }, [user?.id])

  useEffect(() => {
    const requestedFreeJob =
      searchParams.get('action') === 'post-free-job' || searchParams.get('free_job') === 'true'

    if (requestedFreeJob && freeJobEligible) {
      setShowFreeJobForm(true)
      const url = new URL(window.location.href)
      url.searchParams.delete('action')
      url.searchParams.delete('free_job')
      window.history.replaceState(null, '', url)
    }
  }, [freeJobEligible, searchParams])

  // FIXED: Main useEffect with better error handling and loading state management
  useEffect(() => {
    console.log('Dashboard useEffect - user:', !!user, 'loading:', loading)
    
    if (loading) {
      console.log('Auth still loading, waiting...')
      return
    }
    
    if (!user) {
      console.log('No user found, redirecting to login')
      router.replace('/auth/login')
      return
    }
    
    console.log('User found, loading dashboard data')
    loadEmployerData()
  }, [user, loading, router])

  // FIXED: Separate subscription check effect with better state management
  useEffect(() => {
    const checkSubscriptionStatus = async () => {
      if (!user?.id) {
        console.log('No user ID for subscription check')
        return
      }
      
      try {
        console.log('Checking subscription status...')
        const response = await fetch(`/api/check-subscription-status?userId=${user.id}`)
        const data = await response.json()
        
        console.log('Subscription check response:', data)
        
        setSubscriptionCheck({
          loading: false,
          hasActiveSubscription: data.hasActiveSubscription,
          currentPlan: data.currentPlan || 'free',
          canPurchaseNew: data.canPurchaseNew
        })

        if (data.subscription) {
          console.log('Updating subscription from check:', data.subscription.plan_type)
          setSubscription({
            tier: data.subscription.plan_type || 'free',
            credits: data.subscription.credits || 0,
            activeJobs: jobs.length || 0, // Use actual job count, not limit
            activeJobsLimit: data.subscription?.active_jobs_limit || data.active_jobs_limit || 0, // Store limit separately
            status: data.subscription.status,
            currentPeriodEnd: data.subscription.current_period_end,
            stripeSubscriptionId: data.subscription.stripe_subscription_id || null
          })
        }
      } catch (error) {
        console.error('Error checking subscription:', error)
        setSubscriptionCheck(prev => ({ ...prev, loading: false }))
      }
    }

    if (user?.id) {
      checkSubscriptionStatus()
    }
  }, [user?.id])

  // Handle URL parameters for tab routing
  useEffect(() => {
    const tab = searchParams.get('tab')
    if (tab && ['overview', 'jobs', 'applications', 'resume-search', 'analytics', 'billing', 'profile'].includes(tab)) {
      setActiveTab(tab)
    }
  }, [searchParams])

  // Subscription update handler for SubscriptionManagement component
  const handleSubscriptionUpdate = async () => {
    if (!user?.id) return
    
    try {
      const response = await fetch(`/api/subscription-status?userId=${user.id}`)
      const data = await response.json()
      
      if (data.success && data.subscription) {
        setSubscription({
          tier: data.subscription.plan_type || 'free',
          credits: data.credits || 0,
          activeJobs: jobs.length || 0, // Use actual job count, not limit
          activeJobsLimit: data.subscription?.active_jobs_limit || data.active_jobs_limit || 0, // Store limit separately
          status: data.subscription.status,
          currentPeriodEnd: data.subscription.current_period_end,
          stripeSubscriptionId: data.subscription.stripe_subscription_id || null
        })
      }
    } catch (error) {
      console.error('Error updating subscription:', error)
    }
  }

  useEffect(() => {
    if (!autoRefresh || !user) return
    
    const interval = setInterval(() => {
      loadApplications()
    }, 30000)
    
    return () => clearInterval(interval)
  }, [user, autoRefresh])

  // FIXED: Enhanced data loading with better error handling
  const loadEmployerData = async () => {
    try {
      console.log('Loading employer data...')
      setIsLoading(true)
      
      // Load all data with individual error handling
      const dataPromises = [
        loadJobs().catch(err => console.error('Error loading jobs:', err)),
        loadApplications().catch(err => console.error('Error loading applications:', err)),
        loadAnalytics().catch(err => console.error('Error loading analytics:', err)),
        loadProfile().catch(err => console.error('Error loading profile:', err)),
        loadUserCredits().catch(err => console.error('Error loading credits:', err)),
        loadSubscription().catch(err => console.error('Error loading subscription:', err))
      ]
      
      // Wait for all promises to complete, even if some fail
      await Promise.allSettled(dataPromises)
      
      console.log('Employer data loading completed')
    } catch (error) {
      console.error('Critical error loading employer data:', error)
    } finally {
      console.log('Setting isLoading to false')
      setIsLoading(false)
    }
  }

  const loadJobs = async () => {
    if (!user) return
    
    try {
      console.log('Loading jobs for employer:', user.id)
      
      const response = await fetch(`/api/jobs?userId=${user.id}`)
      const data = await response.json()
      
      if (data.jobs) {
        setJobs(data.jobs)
        console.log(`Loaded ${data.jobs.length} jobs`)
      } else {
        console.error('Failed to load jobs:', data.error)
      }
    } catch (error) {
      console.error('Error loading jobs:', error)
    }
  }

  const loadApplications = async () => {
    if (!user) return
    
    try {
      console.log('Loading applications for employer:', user.id)
      
      const response = await fetch(`/api/applications?employerId=${user.id}`)
      const data = await response.json()
      
      if (data.success) {
        setApplications(data.applications)
        console.log(`Loaded ${data.applications.length} applications`)
        
        // Debug: Log application statuses and current filters
        console.log('Application statuses:', data.applications.map((app: any) => ({
          id: app.id,
          status: app.status,
          name: `${app.first_name} ${app.last_name}`
        })))
        console.log('Current filters:', { selectedJobFilter, statusFilter })
        
        // Force reset filters to show all applications by default
        console.log('Current statusFilter:', statusFilter)
        if (statusFilter !== '') {
          console.log('Resetting statusFilter from', statusFilter, 'to empty (show all)')
          setStatusFilter('')
        }
        if (selectedJobFilter !== '') {
          console.log('Resetting selectedJobFilter from', selectedJobFilter, 'to empty (show all)')
          setSelectedJobFilter('')
        }
      } else {
        console.error('Failed to load applications:', data.error)
      }
    } catch (error) {
      console.error('Error loading applications:', error)
    }
  }

  const loadAnalytics = async () => {
    if (!user) return
    
    try {
      const response = await fetch(`/api/job-analytics?userId=${user.id}`)
      const data = await response.json()
      
      if (data.success) {
        console.log('Raw analytics data:', data.analytics)
        setAnalytics(data.analytics)
        console.log('Loaded analytics data')
      } else {
        console.log('Analytics API returned:', data)
      }
    } catch (error) {
      console.error('Error loading analytics:', error)
    }
  }

  const loadProfile = async () => {
    if (!user) return
    
    try {
      const response = await fetch(`/api/profile?userId=${user.id}`)
      if (response.ok) {
        const data = await response.json()
        if (data.profile) {
          setProfile({
            companyName: data.profile.company_name || '',
            contactEmail: data.profile.email || user.email,
            contactPhone: data.profile.phone || '',
            location: data.profile.location || '',
            website: data.profile.website || '',
            description: data.profile.description || ''
          })
        } else {
          setProfile({
            companyName: '',
            contactEmail: user.email,
            contactPhone: '',
            location: '',
            website: '',
            description: ''
          })
        }
      }
    } catch (error) {
      console.error('Error loading profile:', error)
    }
  }

  const getNewApplicationsCount = () => {
    return applications.filter((app: any) => app.status === 'submitted').length
  }

  const submitJob = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!user?.id || savingJob) return
    
    // Check if user has credits, active subscription, or single job purchases
    if (!editingJob && !canPostPaidJob) {
      // Redirect to billing page
      setActiveTab('billing')
      setShowJobForm(false)
      alert('You need to purchase a subscription or single job posting to post jobs. Redirecting to billing...')
      return
    }
    
    setSavingJob(true)
    setJobFormError('')
    try {
      const method = editingJob ? 'PUT' : 'POST'
      const url = editingJob ? '/api/jobs/edit' : '/api/jobs'
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(editingJob ? {
          jobId: editingJob.id,
          jobData: jobForm,
          userId: user.id
        } : {
          ...jobForm,
          userId: user.id
        }),
      })
      
      if (response.ok) {
        await loadJobs()
        setShowJobForm(false)
        setEditingJob(null)
        setJobForm({
          title: '',
          company: '',
          description: '',
          requirements: '',
          region: '',
          hourlyRate: '',
          duration: '',
          startDate: '',
          industry: '',
          classification: '',
          benefits: '',
          contactEmail: '',
          contactPhone: ''
        })
        alert(editingJob ? 'Job updated successfully!' : 'Job posted successfully!')
      } else {
        const error = await response.json()
        setJobFormError(error.error || 'Could not save your job. Please try again.')
      }
    } catch (error) {
      console.error('Error submitting job:', error)
      setJobFormError('Could not save your job. Please try again.')
    } finally {
      setSavingJob(false)
    }
  }

  const updateApplicationStatus = async (applicationId: number, newStatus: string) => {
    if (!user?.id || updatingApplication) return
    setUpdatingApplication(true)
    
    console.log('Updating application status:', { applicationId, newStatus, userId: user.id })
    
    try {
      const response = await fetch('/api/applications', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          applicationId,
          status: newStatus,
          userId: user.id
        }),
      })
      
      console.log('Response status:', response.status, response.statusText)
      
      if (response.ok) {
        const result = await response.json()
        console.log('Update successful:', result)
        setApplications(previous => previous.map(application =>
          application.id === applicationId ? { ...application, status: newStatus } : application
        ))
        setSelectedApplication((previous: any) =>
          previous?.id === applicationId ? { ...previous, status: newStatus } : previous
        )
        
        // Send status update email
        try {
          await fetch('/api/send-status-update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              applicationId,
              newStatus
            })
          })
          console.log('Status update email sent')
        } catch (emailError) {
          console.error('Status update email failed:', emailError)
        }
        
        await loadApplications()
        alert('Application status updated successfully!')
      } else {
        const error = await response.json()
        console.error('Update failed:', error)
        alert('Error: ' + error.error)
      }
    } catch (error) {
      console.error('Network error updating application:', error)
      alert('Error updating application status')
    } finally {
      setUpdatingApplication(false)
    }
  }

  const editJob = (job: any) => {
    setEditingJob(job)
    setJobForm({
      title: job.title || '',
      company: job.company || '',
      description: job.description || '',
      requirements: job.requirements || '',
      region: job.region || '',
      hourlyRate: job.hourly_rate || '',
      duration: job.duration || '',
      startDate: job.start_date || '',
      industry: job.industry || '',
      classification: job.classification || '',
      benefits: job.benefits || '',
      contactEmail: job.contact_email || '',
      contactPhone: job.contact_phone || ''
    })
    setShowJobForm(true)
  }

  const deleteJob = async (jobId: number) => {
    if (!confirm('Are you sure you want to delete this job?')) return
    
    try {
      const response = await fetch(`/api/jobs/${jobId}`, {
        method: 'DELETE',
      })
      
      if (response.ok) {
        // Force refresh the job list and update state immediately
        await loadJobs()
        // Also remove from local state immediately for instant UI update
        setJobs(prevJobs => prevJobs.filter(job => job.id !== jobId))
        alert('Job deleted successfully!')
      } else {
        const error = await response.json()
        alert('Error: ' + error.error)
      }
    } catch (error) {
      console.error('Error deleting job:', error)
      alert('Error deleting job')
    }
  }

  const openApplicationModal = (application: any) => {
    setSelectedApplication(application)
    setShowApplicationModal(true)
  }

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Never'
    const date = new Date(dateString)
    return date.toLocaleDateString()
  }

  const isFeatureExpired = (expirationDate: string) => {
    if (!expirationDate) return false
    return new Date(expirationDate) < new Date()
  }

  const canPostPaidJob =
    subscription.tier !== 'free' || subscription.credits > 0 || subscription.activeJobsLimit > 0

  const openPaidJobForm = () => {
    if (!canPostPaidJob) {
      setActiveTab('billing')
      return
    }

    setShowJobForm(true)
  }

  const closeJobForm = () => {
    if (savingJob) return
    setShowJobForm(false)
    setEditingJob(null)
    setJobForm(emptyJobForm)
    setJobFormError('')
  }

  const closeFreeJobForm = () => {
    if (savingJob) return
    setShowFreeJobForm(false)
    setJobFormError('')
  }

  const closeAnnualSavings = () => {
    setShowAnnualSavingsModal(false)
    setSelectedPlanForModal(null)
  }

  if (loading || !user || isLoading) return <DashboardLoading />

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-6xl mx-auto">
        
        {/* Header */}
        <div className="bg-white rounded-lg p-4 sm:p-6 mb-4 sm:mb-6 shadow">
          <div className="flex flex-col gap-4 mb-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">Employer Dashboard</h1>
              <p className="mt-1 text-gray-600">Manage your job postings and applications.</p>
              <p className="mt-2 text-sm text-gray-600">
                Current plan: <span className="font-medium capitalize text-gray-900">{subscription.tier}</span>
                <span className="hidden sm:inline"> · {subscription.credits} posting credits</span>
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-1 text-sm text-gray-600">
                <Mail size={16} aria-hidden="true" className="shrink-0" />
                <a href="mailto:Employers@field-jobs.co" className="break-all text-brand-700 underline">Employers@field-jobs.co</a>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              {freeJobEligible && !checkingEligibility && (
                <button
                  type="button"
                  onClick={() => setShowFreeJobForm(true)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800 sm:px-4 sm:text-base"
                >
                  <Gift size={16} aria-hidden="true" className="shrink-0" />
                  Post Free Job
                </button>
              )}
              <button
                type="button"
                onClick={openPaidJobForm}
                className="min-h-11 rounded-lg border border-brand-700 px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50 sm:px-4 sm:text-base"
              >
                {canPostPaidJob ? 'Post New Job' : 'View Posting Plans'}
              </button>
              <Link href="/" className="inline-flex min-h-11 items-center rounded-lg bg-gray-100 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 sm:px-4 sm:text-base">
                View Site
              </Link>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4">
            <div className="bg-gray-50 p-2.5 sm:p-4 rounded-lg text-center">
              <div className="text-2xl font-bold text-brand-700">{jobs.length}</div>
              <div className="text-sm text-gray-600">Active Jobs</div>
            </div>
            <div className="bg-gray-50 p-2.5 sm:p-4 rounded-lg text-center">
              <div className="text-2xl font-bold text-tier3-700">
                {(subscription.tier === 'enterprise' || subscription.tier === 'unlimited')
                  ? '∞'
                  : `${Math.max(0, (subscription.activeJobsLimit || 0) - jobs.length)}`
                }
              </div>
              <div className="text-sm text-gray-600">Jobs Left</div>
              {subscription.tier !== 'enterprise' && subscription.tier !== 'unlimited' && subscription.activeJobsLimit === 0 && (
                <div className="text-xs text-gray-500 mt-1">Upgrade for more</div>
              )}
            </div>
            <div className="bg-gray-50 p-2.5 sm:p-4 rounded-lg text-center">
              <div className="text-2xl font-bold text-green-700">{applications.length}</div>
              <div className="text-sm text-gray-600">Total Applications</div>
            </div>
            <div className="bg-gray-50 p-2.5 sm:p-4 rounded-lg text-center">
              <div className="text-2xl font-bold text-tier2-700">
                {userCredits}
              </div>
              <div className="text-sm text-gray-600">Resume Search Credits</div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav aria-label="Employer dashboard sections" className="bg-white rounded-lg p-3 sm:p-4 mb-4 sm:mb-6 shadow">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {[
              { id: 'overview', label: 'Overview', icon: BarChart3 },
              { id: 'jobs', label: 'Job Postings', icon: Briefcase },
              { id: 'applications', label: 'Applications', icon: Mail, badge: applications.length },
              { id: 'resume-search', label: 'Resume Search', icon: Search },
              { id: 'analytics', label: 'Analytics', icon: TrendingUp },
              { id: 'billing', label: 'Products & Billing', icon: ShoppingCart },
              { id: 'profile', label: 'Profile', icon: User }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={activeTab === tab.id}
                aria-controls="employer-section"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-11 rounded-lg px-2.5 py-2 text-left text-sm font-medium motion-safe:transition-colors flex items-center gap-1.5 sm:px-4 sm:text-base sm:gap-2 ${
                  activeTab === tab.id
                    ? 'bg-brand-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <tab.icon size={16} aria-hidden="true" className="shrink-0" />
                {tab.label}
                {Boolean(tab.badge) && (
                  <span className="ml-auto bg-red-700 text-white text-xs rounded-full px-2 py-1">
                    {tab.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        </nav>

        <section id="employer-section" aria-label="Selected dashboard section" className="min-w-0 rounded-lg bg-white p-4 shadow sm:p-6">
          
          {/* Overview Tab */}
          {activeTab === 'overview' && (
            <div>
              <h2 className="text-xl font-bold mb-6">Dashboard Overview</h2>
              
              <div className="grid md:grid-cols-2 gap-6 mb-6">
                <div>
                  <h3 className="text-lg font-semibold mb-3">Recent Job Postings</h3>
                  {jobs.slice(0, 3).map((job: any) => (
                    <div key={job.id} className="border border-gray-200 p-4 mb-2 rounded-lg">
                      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                        <div className="min-w-0 flex-1 break-words">
                          <div className="font-semibold">{job.title}</div>
                          <div className="text-gray-600 text-sm">{job.company} • {job.region}</div>
                          <div className="text-gray-500 text-xs">Posted: {new Date(job.created_at).toLocaleDateString()}</div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {job.is_free_job && (
                            <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full flex items-center gap-1"><Gift size={12} />FREE</span>
                          )}
                          {(job.is_featured || job.isFeatured) && !isFeatureExpired(job.featured_until || job.featuredUntil) && (
                            <span className="bg-accent-50 text-accent-700 text-xs px-2 py-1 rounded-full flex items-center gap-1"><Star size={12} fill="currentColor" />Featured</span>
                          )}
                          {(job.is_urgent || job.isUrgent) && !isFeatureExpired(job.urgent_until || job.urgentUntil) && (
                            <span className="bg-accent-50 text-accent-600 text-xs px-2 py-1 rounded-full flex items-center gap-1"><Zap size={12} fill="currentColor" />Urgent</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  {jobs.length === 0 && (
                    <p className="text-gray-500 italic">No jobs posted yet. <button onClick={freeJobEligible ? () => setShowFreeJobForm(true) : openPaidJobForm} className="text-brand-600">Post your first job</button>.</p>
                  )}
                </div>
                
                <div>
                  <h3 className="text-lg font-semibold mb-3">Recent Applications</h3>
                  {applications.slice(0, 3).map((app: any) => (
                    <div key={app.id} className="border border-gray-200 p-4 mb-2 rounded-lg">
                      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                        <div className="min-w-0 flex-1 break-words">
                          <div className="font-semibold">{app.first_name} {app.last_name}</div>
                          <div className="text-gray-600 text-sm">{app.jobs?.title}</div>
                          <div className="text-gray-500 text-xs">Applied: {new Date(app.created_at).toLocaleDateString()}</div>
                        </div>
                        <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                          app.status === 'submitted' ? 'bg-brand-100 text-brand-800' :
                          app.status === 'shortlisted' ? 'bg-green-100 text-green-800' :
                          app.status === 'interviewed' ? 'bg-tier2-200 text-tier2-700' :
                          app.status === 'rejected' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {app.status || 'submitted'}
                        </div>
                      </div>
                    </div>
                  ))}
                  {applications.length === 0 && (
                    <p className="text-gray-500 italic">No applications yet. Applications will appear here when candidates apply to your jobs.</p>
                  )}
                </div>
              </div>

              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="text-lg font-semibold mb-3">Quick Actions</h3>
                <div className="flex flex-wrap gap-3">
                  {freeJobEligible && !checkingEligibility && (
                    <button
                      onClick={() => setShowFreeJobForm(true)}
                      className="min-h-11 bg-brand-700 hover:bg-brand-800 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                    >
                      <Gift size={16} />
                      Post Free Job
                    </button>
                  )}
                  <button
                    onClick={openPaidJobForm}
                    className="min-h-11 bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg"
                  >
                    {canPostPaidJob ? 'Post New Job' : 'View Posting Plans'}
                  </button>
                  <button
                    onClick={() => setActiveTab('applications')}
                    className="min-h-11 bg-brand-700 hover:bg-brand-800 text-white px-4 py-2 rounded-lg"
                  >
                    Review Applications
                  </button>
                  <button
                    onClick={() => setActiveTab('analytics')}
                    className="min-h-11 bg-green-700 hover:bg-green-800 text-white px-4 py-2 rounded-lg"
                  >
                    View Analytics
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Jobs Tab */}
          {activeTab === 'jobs' && (
            <div>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-bold">Job Postings ({jobs.length})</h2>
                <button
                  onClick={openPaidJobForm}
                  className="min-h-11 bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg"
                >
                  {canPostPaidJob ? 'Post New Job' : 'View Posting Plans'}
                </button>
              </div>

              {jobs.length === 0 ? (
                <div className="text-center py-12">
                  <Briefcase size={40} className="mx-auto mb-4 text-muted" />
                  <h3 className="text-lg font-semibold mb-2">No jobs posted yet</h3>
                  <p className="text-gray-600 mb-4">Start by posting your first job to attract candidates</p>
                  <button
                    onClick={freeJobEligible ? () => setShowFreeJobForm(true) : openPaidJobForm}
                    className="bg-brand-600 hover:bg-brand-700 text-white px-6 py-3 rounded-lg"
                  >
                    {freeJobEligible ? 'Post Free Job' : canPostPaidJob ? 'Post New Job' : 'View Posting Plans'}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {jobs.map((job: any) => (
                    <div key={job.id} className="border border-gray-200 rounded-lg p-4">
                      <div className="mb-3 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                        <div className="min-w-0 flex-1 break-words">
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-semibold">{job.title}</h3>
                            <div className="flex flex-wrap items-center gap-1">
                              {job.is_free_job && (
                                <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full flex items-center gap-1"><Gift size={12} />FREE</span>
                              )}
                              {(job.is_featured || job.isFeatured) && !isFeatureExpired(job.featured_until || job.featuredUntil) && (
                                <span className="bg-accent-50 text-accent-700 text-xs px-2 py-1 rounded-full flex items-center gap-1"><Star size={12} fill="currentColor" />Featured</span>
                              )}
                              {(job.is_urgent || job.isUrgent) && !isFeatureExpired(job.urgent_until || job.urgentUntil) && (
                                <span className="bg-accent-50 text-accent-600 text-xs px-2 py-1 rounded-full flex items-center gap-1"><Zap size={12} fill="currentColor" />Urgent</span>
                              )}
                            </div>
                          </div>
                          <p className="text-gray-600 mb-1">{job.company} • {job.region}</p>
                          <p className="text-gray-500 text-sm">Posted: {formatDate(job.created_at)}</p>
                          <p className="text-gray-700 mt-2 line-clamp-2">{cleanJobDescriptionText(job.description)}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 md:ml-2">
                          <button
                            onClick={() => editJob(job)}
                            className="bg-brand-700 hover:bg-brand-800 text-white min-h-11 px-3 py-1 rounded text-sm"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => deleteJob(job.id)}
                            className="bg-red-700 hover:bg-red-800 text-white min-h-11 px-3 py-1 rounded text-sm"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-gray-100 pt-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {(job.is_featured || job.isFeatured) && !isFeatureExpired(job.featured_until || job.featuredUntil) ? (
                            <span className="text-accent-700 text-sm flex items-center gap-1 opacity-60">
                              <Star size={14} fill="currentColor" />
                              Featured Active
                            </span>
                          ) : (
                          <button
                            onClick={() => openFeaturePurchase(job, 'featured')}
                            className="min-h-11 text-accent-700 hover:underline text-sm flex items-center gap-1"
                          >
                            <Star size={14} />
                            Feature Job
                          </button>
                          )}
                          {(job.is_urgent || job.isUrgent) && !isFeatureExpired(job.urgent_until || job.urgentUntil) ? (
                            <span className="text-accent-600 text-sm flex items-center gap-1 opacity-60">
                              <Zap size={14} fill="currentColor" />
                              Urgent Active
                            </span>
                          ) : (
                          <button
                            onClick={() => openFeaturePurchase(job, 'urgent')}
                            className="min-h-11 text-accent-700 hover:underline text-sm flex items-center gap-1"
                          >
                            <Zap size={14} />
                            Mark Urgent
                          </button>
                          )}
                        </div>
                        <div className="text-sm text-gray-500">
                          {applications.filter((app: any) => app.job_id === job.id).length} applications
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Applications Tab */}
          {activeTab === 'applications' && (
            <div>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-bold">Applications ({applications.length})</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setAutoRefresh(!autoRefresh)}
                    aria-pressed={autoRefresh}
                    className={`min-h-11 px-3 py-1 rounded text-sm ${autoRefresh ? 'bg-green-700 text-white' : 'bg-gray-200 text-gray-700'}`}
                  >
                    Auto-refresh {autoRefresh ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              <div className="bg-gray-50 p-4 rounded-lg mb-6">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="employer-filter-by-job" className="block text-sm font-medium mb-1">Filter by Job</label>
                    <select
                      id="employer-filter-by-job"
                      value={selectedJobFilter}
                      onChange={(e) => setSelectedJobFilter(e.target.value)}
                      className="min-h-11 w-full min-w-0 max-w-full border border-gray-400 rounded p-2"
                    >
                      <option value="">All Jobs</option>
                      {jobs.map((job: any) => (
                        <option key={job.id} value={job.id}>
                          {job.title} - {job.company}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="employer-filter-by-status" className="block text-sm font-medium mb-1">Filter by Status</label>
                    <select
                      id="employer-filter-by-status"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="min-h-11 w-full min-w-0 max-w-full border border-gray-400 rounded p-2"
                    >
                      <option value="">All Statuses</option>
                      <option value="submitted">Submitted</option>
                      <option value="shortlisted">Shortlisted</option>
                      <option value="interviewed">Interviewed</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                </div>
                
                {/* Filter Status and Clear Button */}
                {(selectedJobFilter || statusFilter) && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-4">
                    <div className="text-sm text-gray-600">
                      Showing {filteredApplications.length} of {applications.length} applications
                    </div>
                    <button
                      onClick={() => {
                        setSelectedJobFilter('')
                        setStatusFilter('')
                        console.log('Filters reset to show all applications')
                      }}
                      className="min-h-11 text-sm bg-gray-200 hover:bg-gray-300 px-3 py-1 rounded"
                    >
                      Clear Filters
                    </button>
                  </div>
                )}
              </div>

              {filteredApplications.length === 0 ? (
                <div className="text-center py-12">
                  <Mail size={40} className="mx-auto mb-4 text-muted" />
                  <h3 className="text-lg font-semibold mb-2">
                    {selectedJobFilter || statusFilter ? 'No applications match these filters' : 'No applications yet'}
                  </h3>
                  <p className="text-gray-600">
                    {selectedJobFilter || statusFilter
                      ? 'Change or clear the filters to see more applications.'
                      : 'Applications will appear here when candidates apply to your jobs.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredApplications.map((app: any) => (
                    <div key={app.id} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                        <div className="min-w-0 flex-1 break-words">
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-semibold">{app.first_name} {app.last_name}</h3>
                            <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                              app.status === 'submitted' ? 'bg-brand-100 text-brand-800' :
                              app.status === 'shortlisted' ? 'bg-green-100 text-green-800' :
                              app.status === 'interviewed' ? 'bg-tier2-200 text-tier2-700' :
                              app.status === 'rejected' ? 'bg-red-100 text-red-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {app.status || 'new'}
                            </div>
                          </div>
                          <p className="text-gray-600 mb-1">Applied for: {app.jobs?.title}</p>
                          <p className="text-gray-500 text-sm">
                            Email: {app.email} • Phone: {app.phone}
                          </p>
                          <p className="text-gray-500 text-sm">Applied: {formatDate(app.applied_at)}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 md:ml-2">
                          <button
                            onClick={() => openApplicationModal(app)}
                            className="bg-brand-700 hover:bg-brand-800 text-white min-h-11 px-3 py-1 rounded text-sm"
                          >
                            View Details
                          </button>
                          {app.resume_url && (
                          <button
                            onClick={() => openApplicantResume(app)}
                            className="bg-green-700 hover:bg-green-800 text-white min-h-11 px-3 py-1 rounded text-sm inline-flex items-center gap-1 text-center"
                          >
                            <FileText size={14} />
                            View Resume
                          </button>
                          )}
                          <select
                            value={app.status || 'submitted'}
                            disabled={updatingApplication}
                            onChange={(e) => updateApplicationStatus(app.id, e.target.value)}
                            aria-label={"Application status for " + app.first_name + " " + app.last_name}
                            className="min-h-11 max-w-full px-2 py-1 border border-gray-400 rounded text-sm"
                          >
                            <option value="submitted">Submitted</option>
                            <option value="shortlisted">Shortlisted</option>
                            <option value="interviewed">Interviewed</option>
                            <option value="rejected">Rejected</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Resume Search Tab */}
          {activeTab === 'resume-search' && (
            <div>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-bold">Resume Search</h2>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <div className="text-sm text-gray-600">
                  Credits: {userCredits} • Each contact unlock uses 1 credit
                  </div>
                  <button
                    onClick={() => setActiveTab('billing')}
                    className="min-h-11 bg-brand-600 hover:bg-brand-700 text-white px-3 py-1 rounded text-sm font-medium"
                  >
                    Buy Credits
                  </button>
                </div>
              </div>

              {/* Resume Search Credits Purchase Section */}
              {userCredits < 5 && (
                <div className="bg-brand-50 border border-brand-200 rounded-lg p-3 sm:p-6 mb-6">
                  <div className="flex items-center gap-3 mb-4">
                    <CreditCard size={28} className="text-brand-700" />
                    <div>
                      <h3 className="text-lg font-semibold text-brand-800">Need More Resume Search Credits?</h3>
                      <p className="text-brand-700">Purchase resume search credits to unlock candidate contact information</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="min-w-0 bg-white border border-brand-200 rounded-lg p-4 text-center">
                      <div className="text-lg font-bold text-brand-700 mb-1">10 Credits</div>
                      <div className="text-2xl font-bold mb-2">$39</div>
                      <div className="text-sm text-gray-600 mb-3">$3.90 per credit</div>
                      <button
                        onClick={() => handleAddonPurchase('resume_credits_10')}
                        className="w-full bg-brand-600 hover:bg-brand-700 text-white py-2 px-4 rounded-lg font-medium"
                      >
                        Purchase
                      </button>
                    </div>
                    
                    <div className="bg-white border border-brand-200 rounded-lg p-4 text-center relative">
                      <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 bg-green-500 text-white text-xs px-2 py-1 rounded-full">
                        Most Popular
                      </div>
                      <div className="text-lg font-bold text-brand-700 mb-1">25 Credits</div>
                      <div className="text-2xl font-bold mb-2">$79</div>
                      <div className="text-sm text-gray-600 mb-3">$3.16 per credit</div>
                      <button
                        onClick={() => handleAddonPurchase('resume_credits_25')}
                        className="w-full bg-brand-600 hover:bg-brand-700 text-white py-2 px-4 rounded-lg font-medium"
                      >
                        Purchase
                      </button>
                    </div>
                    
                    <div className="min-w-0 bg-white border border-brand-200 rounded-lg p-4 text-center">
                      <div className="text-lg font-bold text-brand-700 mb-1">50 Credits</div>
                      <div className="text-2xl font-bold mb-2">$129</div>
                      <div className="text-sm text-gray-600 mb-3">$2.58 per credit</div>
                      <button
                        onClick={() => handleAddonPurchase('resume_credits_50')}
                        className="w-full bg-brand-600 hover:bg-brand-700 text-white py-2 px-4 rounded-lg font-medium"
                      >
                        Purchase
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-gray-50 p-3 sm:p-6 rounded-lg mb-6">
                <h3 className="text-lg font-semibold mb-4">Search Filters</h3>
                <div className="grid md:grid-cols-3 gap-4 mb-4">
                  <div>
                    <label htmlFor="employer-keywords" className="block text-sm font-medium mb-1">Keywords</label>
                    <input
                      id="employer-keywords"
                      type="text"
                      value={searchFilters.keywords}
                      onChange={(e) => setSearchFilters(prev => ({ ...prev, keywords: e.target.value }))}
                      placeholder="Skills, job titles, etc."
                      className="min-h-11 w-full min-w-0 max-w-full border border-gray-400 rounded p-2"
                    />
                  </div>
                  <div>
                    <label htmlFor="employer-location" className="block text-sm font-medium mb-1">Location</label>
                    <input
                      id="employer-location"
                      type="text"
                      value={searchFilters.location}
                      onChange={(e) => setSearchFilters(prev => ({ ...prev, location: e.target.value }))}
                      placeholder="City, state, remote"
                      className="min-h-11 w-full min-w-0 max-w-full border border-gray-400 rounded p-2"
                    />
                  </div>
                  <div>
                    <label htmlFor="employer-experience-level" className="block text-sm font-medium mb-1">Experience Level</label>
                    <select
                      id="employer-experience-level"
                      value={searchFilters.classification}
                      onChange={(e) => setSearchFilters(prev => ({ ...prev, classification: e.target.value }))}
                      className="min-h-11 w-full min-w-0 max-w-full border border-gray-400 rounded p-2"
                    >
                      <option value="">Select Experience Level</option>
                      <option value="0-5">0-5 years</option>
                      <option value="5-10">5-10 years</option>
                      <option value="10-15">10-15 years</option>
                      <option value="15-20">15-20 years</option>
                      <option value="20+">20+ years</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 sm:gap-4">
                  <button
                    onClick={searchResumes}
                    disabled={searchLoading}
                    className="min-h-11 bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg disabled:opacity-50"
                  >
                    {searchLoading ? 'Searching...' : 'Search Resumes'}
                  </button>
                  <button
                    onClick={() => setSearchFilters({
                      keywords: '', location: '', classification: '', specialization: '',
                      minExperience: '', maxExperience: '', industries: '', clearance: '',
                      availableBy: '', minRate: '', maxRate: ''
                    })}
                    className="min-h-11 bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-lg"
                  >
                    Clear Filters
                  </button>
                </div>
              </div>

              <div>
                {searchResults.length === 0 ? (
                  <div className="text-center py-12">
                    <Search size={40} className="mx-auto mb-4 text-muted" />
                    <h3 className="text-lg font-semibold mb-2">No search results</h3>
                    <p className="text-gray-600">Use the filters above to search for candidates</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold mb-3">Search Results ({searchResults.length})</h3>
                    {searchResults.map((profile: any) => (
                      <div key={profile.id} className="border border-gray-200 rounded-lg p-4">
                        <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                          <div className="min-w-0 flex-1 break-words">
                            <h3 className="text-lg font-semibold mb-1">
                              {unlockedProfiles.has(profile.id) ?
                                `${profile.first_name} ${profile.last_name}` :
                                `${profile.first_name} ${profile.last_name?.[0]}***`
                              }
                            </h3>
                            <p className="text-gray-600 mb-2">{profile.title || 'Professional'}</p>
                            <p className="text-gray-700 mb-2">{profile.summary}</p>
                            <div className="flex flex-wrap gap-2 mb-2">
                              {profile.skills?.split(',').slice(0, 5).map((skill: string, index: number) => (
                                <span key={index} className="bg-brand-100 text-brand-800 px-2 py-1 rounded-full text-xs">
                                  {skill.trim()}
                                </span>
                              ))}
                            </div>
                            {unlockedProfiles.has(profile.id) && (
                              <div className="text-sm text-gray-600">
                                <p>Email: {profile.email}</p>
                                <p>Phone: {profile.phone}</p>
                              </div>
                            )}
                          </div>
                          <div className="md:ml-4">
                            {!unlockedProfiles.has(profile.id) ? (
                              <button
                                onClick={() => unlockProfile(profile.id)}
                                disabled={userCredits < 1}
                                className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                Unlock Contact (1 credit)
                              </button>
                            ) : (
                              <div className="text-green-600 font-medium">Contact Unlocked</div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Analytics Tab */}
          {activeTab === 'analytics' && (
            <div>
              <h2 className="text-xl font-bold mb-6">Analytics & Insights</h2>
              
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4 mb-8">
                <div className="bg-brand-50 p-4 rounded-lg">
                  <div className="text-2xl font-bold text-brand-600">{analytics.totalViews || 0}</div>
                  <div className="text-sm text-gray-600">Total Job Views</div>
                </div>
                <div className="bg-green-50 p-4 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">{applications.length}</div>
                  <div className="text-sm text-gray-600">Total Applications</div>
                </div>
                <div className="bg-tier2-50 p-4 rounded-lg">
                  <div className="text-2xl font-bold text-tier2-600">
                    {applications.length > 0 && analytics.totalViews > 0
                      ? `${Math.round((applications.length / analytics.totalViews) * 100)}%`
                      : applications.length > 0 ? 'N/A' : '0%'
                    }
                  </div>
                  <div className="text-sm text-gray-600">Application Rate</div>
                </div>
                <div className="bg-brand-50 p-4 rounded-lg">
                  <div className="text-2xl font-bold text-brand-600">{jobs.length}</div>
                  <div className="text-sm text-gray-600">Active Jobs</div>
                </div>
              </div>

              <div className="mb-8">
                <h3 className="text-lg font-semibold mb-4">Job Performance</h3>
                {jobs.length === 0 ? (
                  <p className="text-gray-500 italic">No job data available</p>
                ) : (
                  <div className="space-y-3">
                    {jobs.map((job: any) => {
                      const jobApplications = applications.filter((app: any) => app.job_id === job.id)
                      return (
                        <div key={job.id} className="border border-gray-200 rounded-lg p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h4 className="font-semibold">{job.title}</h4>
                              <p className="text-gray-600 text-sm">{job.company}</p>
                            </div>
                            <div className="text-right">
                              <div className="text-lg font-semibold">{jobApplications.length}</div>
                              <div className="text-sm text-gray-600">Applications</div>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-lg font-semibold mb-4">Recent Activity</h3>
                <div className="space-y-2">
                  {applications.slice(0, 5).map((app: any) => (
                    <div key={app.id} className="flex flex-wrap items-center justify-between gap-2 break-words border-b border-gray-100 py-2">
                      <div>
                        <span className="font-medium">{app.first_name} {app.last_name}</span>
                        <span className="text-gray-600"> applied to </span>
                        <span className="font-medium">{app.jobs?.title}</span>
                      </div>
                      <div className="text-sm text-gray-500">
                        {formatDate(app.applied_at)}
                      </div>
                    </div>
                  ))}
                  {applications.length === 0 && (
                    <p className="text-gray-500 italic">No recent activity</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Billing Tab */}
          {activeTab === 'billing' && (
            <div className="space-y-8">
              {/* Subscription Management Section */}
              <SubscriptionManagement
                user={user}
                subscription={{
                  plan_type: subscription.tier,
                  credits: subscription.credits,
                  active_jobs_limit: subscription.activeJobsLimit,
                  status: subscription.status,
                  current_period_end: subscription.currentPeriodEnd,
                  stripe_subscription_id: subscription.stripeSubscriptionId,
                  price: subscription.price || 0
                }}
                onSubscriptionUpdate={handleSubscriptionUpdate}
              />

              {/* Subscription Plans Section */}
                  <div>
                <h2 id="employer-plans" tabIndex={-1} className="text-xl font-bold mb-6 scroll-mt-24">Plans & Pricing</h2>

              <div className="grid md:grid-cols-3 gap-6 mb-8">
                <div className="border border-brand-200 rounded-lg p-6 bg-brand-50 flex flex-col">
                  <div className="text-center mb-4">
                    <h3 className="text-xl font-semibold">Single Job Post</h3>
                    <div className="text-3xl font-bold text-brand-600 my-2">$199</div>
                    <div className="text-gray-600 text-sm">one-time payment</div>
                  </div>
                  <ul className="space-y-2 mb-6 text-sm flex-grow">
                    <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-green-600" />1 job posting</li>
                    <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-green-600" />60-day duration</li>
                    <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-green-600" />Full applicant access</li>
                  </ul>
                  <button
                    onClick={handleSingleJobPurchase}
                    disabled={isLoading}
                    className="w-full bg-brand-600 hover:bg-brand-700 text-white py-3 rounded-lg font-medium disabled:opacity-50 mt-auto"
                  >
                    {isLoading ? 'Processing...' : 'Purchase Now'}
                  </button>
                </div>

                <div className="border border-tier2-300 rounded-lg p-6 bg-tier2-50 relative flex flex-col">
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                    <span className="whitespace-nowrap bg-tier2-700 text-white px-3 py-1 rounded-full text-xs font-medium">
                      BEST VALUE
                    </span>
                  </div>
                  <div className="text-center mb-4">
                    <h3 className="text-xl font-semibold">Enterprise</h3>
                    <div className="text-3xl font-bold text-tier2-600 my-2">$208</div>
                    <div className="text-gray-600 text-xs">per month</div>
                    <div className="text-green-700 text-sm font-semibold mt-1">Save $250/yr — $2,246/yr with annual billing</div>
                  </div>
                  <ul className="space-y-2 mb-6 text-sm flex-grow">
                    <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-green-600" />20 job postings</li>
                    <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-green-600" />25 resume search credits</li>
                    <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-green-600" />Priority support</li>
                  </ul>
                  <div className="mt-auto">
                    {renderSubscriptionButton('enterprise', process.env.NEXT_PUBLIC_STRIPE_ENTERPRISE_PRICE_ID || '')}
                  </div>
                </div>

                <div className="border border-tier3-200 rounded-lg p-6 bg-tier3-50 flex flex-col">
                  <div className="text-center mb-4">
                    <h3 className="text-xl font-semibold">Unlimited</h3>
                    <div className="text-3xl font-bold text-tier3-600 my-2">$329</div>
                    <div className="text-gray-600 text-xs">per month</div>
                    <div className="text-green-700 text-sm font-semibold mt-1">Save $395/yr — $3,553/yr with annual billing</div>
                  </div>
                  <ul className="space-y-2 mb-6 text-sm flex-grow">
                    <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-green-600" />Unlimited job postings</li>
                    <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-green-600" />100 resume search credits</li>
                    <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-green-600" />Priority support</li>
                  </ul>
                  <div className="mt-auto">
                    {renderSubscriptionButton('unlimited', process.env.NEXT_PUBLIC_STRIPE_UNLIMITED_PRICE_ID || '')}
                  </div>
                </div>
              </div>
              </div>

              {/* Premium Add-Ons Section */}
              <div>
                <h2 className="text-xl font-bold mb-6">Premium Add-Ons</h2>
                <div className="grid md:grid-cols-3 gap-4 mb-6">
                  <div className="border border-gray-200 rounded-lg p-4 flex flex-col">
                    <h4 className="font-semibold mb-2">Resume Search Credits - 10 Pack</h4>
                    <div className="text-2xl font-bold text-brand-600 mb-2">$39</div>
                    <p className="text-gray-600 text-sm mb-4 flex-grow">10 credits to unlock candidate profiles</p>
                    <button
                      onClick={() => handleAddonPurchase('resume_credits_10')}
                      className="w-full bg-brand-600 hover:bg-brand-700 text-white py-2 rounded mt-auto"
                      disabled={isLoading}
                    >
                      {isLoading ? 'Processing...' : 'Buy 10 Credits'}
                    </button>
                  </div>
                  
                  <div className="border border-gray-200 rounded-lg p-4 flex flex-col">
                    <h4 className="font-semibold mb-2">Resume Search Credits - 25 Pack</h4>
                    <div className="text-2xl font-bold text-brand-600 mb-2">$79</div>
                    <p className="text-gray-600 text-sm mb-4 flex-grow">25 credits - Best Value</p>
                    <button
                      onClick={() => handleAddonPurchase('resume_credits_25')}
                      className="w-full bg-brand-600 hover:bg-brand-700 text-white py-2 rounded mt-auto"
                      disabled={isLoading}
                    >
                      {isLoading ? 'Processing...' : 'Buy 25 Credits'}
                    </button>
                  </div>
                  
                  <div className="border border-gray-200 rounded-lg p-4 flex flex-col">
                    <h4 className="font-semibold mb-2">Resume Search Credits - 50 Pack</h4>
                    <div className="text-2xl font-bold text-brand-600 mb-2">$129</div>
                    <p className="text-gray-600 text-sm mb-4 flex-grow">50 credits for high volume</p>
                    <button
                      onClick={() => handleAddonPurchase('resume_credits_50')}
                      className="w-full bg-brand-600 hover:bg-brand-700 text-white py-2 rounded mt-auto"
                      disabled={isLoading}
                    >
                      {isLoading ? 'Processing...' : 'Buy 50 Credits'}
                    </button>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="border border-gray-200 rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Featured Listing</h4>
                    <div className="text-2xl font-bold text-brand-600 mb-2">$29</div>
                    <p className="text-gray-600 text-sm mb-4">Top of search results with bright highlight badge</p>
                    <p className="text-xs text-gray-500 mb-3">Apply to individual jobs in the Job Postings tab</p>
                    <button
                      onClick={() => setActiveTab('jobs')}
                      className="w-full bg-accent-600 hover:bg-accent-700 text-white py-2 rounded flex items-center justify-center gap-2"
                    >
                      <Star size={16} />
                      Manage Featured Jobs
                    </button>
                  </div>
                  
                  <div className="border border-gray-200 rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Urgent Badge</h4>
                    <div className="text-2xl font-bold text-brand-600 mb-2">$19</div>
                    <p className="text-gray-600 text-sm mb-4">Bright "URGENT" badge for immediate attention</p>
                    <p className="text-xs text-gray-500 mb-3">Apply to individual jobs in the Job Postings tab</p>
                    <button
                      onClick={() => setActiveTab('jobs')}
                      className="w-full bg-accent-600 hover:bg-accent-700 text-white py-2 rounded flex items-center justify-center gap-2"
                    >
                      <Zap size={16} />
                      Manage Urgent Jobs
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl font-bold">Profile Settings</h2>
                {!isEditingProfile ? (
                  <button
                    onClick={() => {
                      setIsEditingProfile(true)
                      setProfileForm({
                        company: profile.company || '',
                        phone: profile.phone || '',
                        email: user?.email || '',
                        website: profile.website || '',
                        address: profile.address || '',
                        city: profile.city || '',
                        state: profile.state || '',
                        zipCode: profile.zip_code || ''
                      })
                    }}
                    className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                  >
                    <Pencil size={16} />
                    Edit Profile
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setIsEditingProfile(false)}
                      className="bg-gray-300 hover:bg-gray-400 text-gray-700 px-4 py-2 rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          setIsLoading(true)
                          const response = await fetch('/api/profile', {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              userId: user?.id,
                              company: profileForm.company,
                              phone: profileForm.phone,
                              website: profileForm.website,
                              address: profileForm.address,
                              city: profileForm.city,
                              state: profileForm.state,
                              zip_code: profileForm.zipCode
                            })
                          })

                          if (!response.ok) throw new Error('Failed to update profile')

                          alert('Profile updated.')
                          setIsEditingProfile(false)
                          await loadProfile()
                        } catch (error) {
                          console.error('Error updating profile:', error)
                          alert('Failed to update profile.')
                        } finally {
                          setIsLoading(false)
                        }
                      }}
                      disabled={isLoading}
                      className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg disabled:opacity-50 flex items-center gap-2"
                    >
                      {isLoading ? 'Saving...' : <><Save size={16} />Save Changes</>}
                    </button>
                  </div>
                )}
              </div>

              {/* Profile Information */}
              <div className="bg-white rounded-lg p-6 shadow">
                <h3 className="text-lg font-semibold mb-4">Company Information</h3>
                
                {isEditingProfile ? (
                  <div className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="employer-company-name" className="block text-sm font-medium mb-1">Company Name *</label>
                        <input
                          id="employer-company-name"
                          type="text"
                          value={profileForm.company}
                          onChange={(e) => setProfileForm(prev => ({ ...prev, company: e.target.value }))}
                          className="min-h-11 w-full min-w-0 max-w-full border border-gray-400 rounded p-2"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="employer-phone" className="block text-sm font-medium mb-1">Phone</label>
                        <input
                          id="employer-phone"
                          type="tel"
                          value={profileForm.phone}
                          onChange={(e) => setProfileForm(prev => ({ ...prev, phone: e.target.value }))}
                          className="min-h-11 w-full min-w-0 max-w-full border border-gray-400 rounded p-2"
                          placeholder="(555) 123-4567"
                        />
                      </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="employer-email" className="block text-sm font-medium mb-1">Email</label>
                        <input
                          id="employer-email"
                          type="email"
                          value={profileForm.email}
                          onChange={(e) => setProfileForm(prev => ({ ...prev, email: e.target.value }))}
                          className="min-h-11 w-full min-w-0 max-w-full border border-gray-400 rounded p-2"
                        />
                      </div>
                      <div>
                        <label htmlFor="employer-website" className="block text-sm font-medium mb-1">Website</label>
                        <input
                          id="employer-website"
                          type="url"
                          value={profileForm.website}
                          onChange={(e) => setProfileForm(prev => ({ ...prev, website: e.target.value }))}
                          className="min-h-11 w-full min-w-0 max-w-full border border-gray-400 rounded p-2"
                          placeholder="https://www.example.com"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="employer-address" className="block text-sm font-medium mb-1">Address</label>
                      <input
                        id="employer-address"
                        type="text"
                        value={profileForm.address}
                        onChange={(e) => setProfileForm(prev => ({ ...prev, address: e.target.value }))}
                        className="min-h-11 w-full min-w-0 max-w-full border border-gray-400 rounded p-2"
                        placeholder="123 Main St"
                      />
                    </div>

                    <div className="grid md:grid-cols-3 gap-4">
                      <div>
                        <label htmlFor="employer-city" className="block text-sm font-medium mb-1">City</label>
                        <input
                          id="employer-city"
                          type="text"
                          value={profileForm.city}
                          onChange={(e) => setProfileForm(prev => ({ ...prev, city: e.target.value }))}
                          className="min-h-11 w-full min-w-0 max-w-full border border-gray-400 rounded p-2"
                        />
                      </div>
                      <div>
                        <label htmlFor="employer-state" className="block text-sm font-medium mb-1">State</label>
                        <input
                          id="employer-state"
                          type="text"
                          value={profileForm.state}
                          onChange={(e) => setProfileForm(prev => ({ ...prev, state: e.target.value }))}
                          className="min-h-11 w-full min-w-0 max-w-full border border-gray-400 rounded p-2"
                          placeholder="TX"
                        />
                      </div>
                      <div>
                        <label htmlFor="employer-zip-code" className="block text-sm font-medium mb-1">Zip Code</label>
                        <input
                          id="employer-zip-code"
                          type="text"
                          value={profileForm.zipCode}
                          onChange={(e) => setProfileForm(prev => ({ ...prev, zipCode: e.target.value }))}
                          className="min-h-11 w-full min-w-0 max-w-full border border-gray-400 rounded p-2"
                          placeholder="12345"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-gray-500">Company Name</p>
                        <p className="font-medium">{profile.company || 'Not set'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500">Phone</p>
                        <p className="font-medium">{profile.phone || 'Not set'}</p>
                      </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-gray-500">Email</p>
                        <p className="font-medium">{user?.email}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500">Website</p>
                        <p className="font-medium">{profile.website || 'Not set'}</p>
                      </div>
                    </div>

                    <div>
                      <p className="text-sm text-gray-500">Address</p>
                      <p className="font-medium">
                        {profile.address || profile.city || profile.state || profile.zip_code
                          ? `${profile.address || ''} ${profile.city || ''}, ${profile.state || ''} ${profile.zip_code || ''}`.trim()
                          : 'Not set'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Account Information */}
              <div className="bg-white rounded-lg p-6 shadow">
                <h3 className="text-lg font-semibold mb-4">Account Information</h3>
                <div className="space-y-3">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-gray-500">Account Type</p>
                      <p className="font-medium capitalize">{profile.account_type || 'Employer'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Member Since</p>
                      <p className="font-medium">
                        {profile.created_at ? new Date(profile.created_at).toLocaleDateString() : 'N/A'}
                      </p>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-gray-500">Current Plan</p>
                      <p className="font-medium capitalize">{subscription.tier || 'Free'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Resume Search Credits</p>
                      <p className="font-medium">{userCredits}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </section>

        {/* Job Form Modal */}
        {showJobForm && (
          <DashboardDialog label={editingJob ? 'Edit Job' : 'Post New Job'} size="large" onDismiss={closeJobForm}>
            <div className="min-w-0">
              <div className="mb-4 flex items-start justify-between gap-2">
                <h2 className="text-xl font-bold">
                  {editingJob ? 'Edit Job' : 'Post New Job'}
                </h2>
                <button
                  onClick={closeJobForm}
                  aria-label="Close dialog"
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={submitJob} className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="paid-job-job-title" className="block text-sm font-medium mb-1">Job Title *</label>
                    <input
                      id="paid-job-job-title"
                      type="text"
                      value={jobForm.title}
                      onChange={(e) => setJobForm(prev => ({ ...prev, title: e.target.value }))}
                      required
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    />
                  </div>
                  <div>
                    <label htmlFor="paid-job-company" className="block text-sm font-medium mb-1">Company *</label>
                    <input
                      id="paid-job-company"
                      type="text"
                      value={jobForm.company}
                      onChange={(e) => setJobForm(prev => ({ ...prev, company: e.target.value }))}
                      required
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="paid-job-description" className="block text-sm font-medium mb-1">Description *</label>
                  <textarea
                    id="paid-job-description"
                    value={jobForm.description}
                    onChange={(e) => setJobForm(prev => ({ ...prev, description: e.target.value }))}
                    required
                    rows={4}
                    className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                  />
                </div>

                <div>
                  <label htmlFor="paid-job-requirements" className="block text-sm font-medium mb-1">Requirements</label>
                  <textarea
                    id="paid-job-requirements"
                    value={jobForm.requirements}
                    onChange={(e) => setJobForm(prev => ({ ...prev, requirements: e.target.value }))}
                    rows={3}
                    className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="paid-job-region" className="block text-sm font-medium mb-1">Region *</label>
                    <select
                      id="paid-job-region"
                      value={jobForm.region}
                      onChange={(e) => setJobForm(prev => ({ ...prev, region: e.target.value }))}
                      required
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    >
                      <option value="">Select Region</option>
                      <option value="northeast">Northeast US</option>
                      <option value="southeast">Southeast US</option>
                      <option value="midwest">Midwest US</option>
                      <option value="southwest">Southwest US</option>
                      <option value="west">West US</option>
                      <option value="canada">Canada</option>
                      <option value="mexico">Mexico</option>
                      <option value="nationwide">US Nationwide</option>
                      <option value="international">International</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="paid-job-hourly-rate" className="block text-sm font-medium mb-1">Hourly Rate *</label>
                    <input
                      id="paid-job-hourly-rate"
                      type="text"
                      value={jobForm.hourlyRate}
                      onChange={(e) => setJobForm(prev => ({ ...prev, hourlyRate: e.target.value }))}
                      placeholder="$50-75/hr"
                      required
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="paid-job-duration" className="block text-sm font-medium mb-1">Duration *</label>
                    <select
                      id="paid-job-duration"
                      value={jobForm.duration}
                      onChange={(e) => setJobForm(prev => ({ ...prev, duration: e.target.value }))}
                      required
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    >
                      <option value="">Select Duration</option>
                      <option value="0-6 months">0-6 months</option>
                      <option value="6-12 months">6-12 months</option>
                      <option value="12-18 months">12-18 months</option>
                      <option value="18+ months">18+ months</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="paid-job-start-date" className="block text-sm font-medium mb-1">Start Date</label>
                    <input
                      id="paid-job-start-date"
                      type="date"
                      value={jobForm.startDate}
                      onChange={(e) => setJobForm(prev => ({ ...prev, startDate: e.target.value }))}
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="paid-job-industry" className="block text-sm font-medium mb-1">Industry *</label>
                    <select
                      id="paid-job-industry"
                      value={jobForm.industry}
                      onChange={(e) => setJobForm(prev => ({ ...prev, industry: e.target.value }))}
                      required
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    >
                      <option value="">Select Industry</option>
                      <option value="nuclear">Nuclear Power</option>
                      <option value="power-generation">Power Gen (Fossil)</option>
                      <option value="ogc">OG&C</option>
                      <option value="offshore">Offshore</option>
                      <option value="renewable">Renewable</option>
                      <option value="construction">Construction</option>
                      <option value="aerospace">Aerospace</option>
                      <option value="defense">Defense</option>
                      <option value="electric-td">Electric T&D</option>
                      <option value="ai-data-centers">AI Data Centers</option>
                      <option value="pulp-paper">Pulp & Paper</option>
                      <option value="manufacturing">Manufacturing</option>
                      <option value="mining">Mining</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="paid-job-experience-level" className="block text-sm font-medium mb-1">Experience Level *</label>
                    <select
                      id="paid-job-experience-level"
                      value={jobForm.classification}
                      onChange={(e) => setJobForm(prev => ({ ...prev, classification: e.target.value }))}
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                      required
                    >
                <option value="">Select Experience Level</option>
                <option value="0-5">0-5 years</option>
                <option value="5-10">5-10 years</option>
                <option value="10-15">10-15 years</option>
                <option value="15-20">15-20 years</option>
                <option value="20+">20+ years</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="paid-job-benefits" className="block text-sm font-medium mb-1">Benefits</label>
                  <textarea
                    id="paid-job-benefits"
                    value={jobForm.benefits}
                    onChange={(e) => setJobForm(prev => ({ ...prev, benefits: e.target.value }))}
                    rows={2}
                    placeholder="Health insurance, 401k, paid time off, etc."
                    className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                  />
                </div>


                {jobFormError && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{jobFormError}</p>}
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={savingJob}
                    onClick={closeJobForm}
                    className="min-h-11 px-4 py-2 text-gray-600 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingJob}
                    className="min-h-11 px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-700 disabled:opacity-50"
                  >
                    {savingJob ? 'Saving…' : editingJob ? 'Update Job' : 'Post Job'}
                  </button>
                </div>
              </form>
            </div>
          </DashboardDialog>
        )}

        {/* Free Job Form Modal */}
        {showFreeJobForm && (
          <DashboardDialog label="Post Your First Job Free" size="large" onDismiss={closeFreeJobForm}>
            <div className="min-w-0">
              <div className="mb-4 flex items-start justify-between gap-2">
                <h2 className="text-xl font-bold text-green-600 flex items-center gap-2">
                  <Gift size={20} />
                  Post Your First Job Free
                </h2>
                <button
                  onClick={closeFreeJobForm}
                  aria-label="Close dialog"
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <div className="bg-green-50 p-4 rounded-lg mb-4 flex items-start gap-2">
                <CheckCircle2 size={18} className="text-green-700 mt-0.5 shrink-0" />
                <p className="text-green-800">
                  You're eligible for one free job posting. This is a limited-time offer for new employers.
                </p>
              </div>

              <form onSubmit={submitFreeJob} className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="free-job-job-title" className="block text-sm font-medium mb-1">Job Title *</label>
                    <input
                      id="free-job-job-title"
                      type="text"
                      value={jobForm.title}
                      onChange={(e) => setJobForm(prev => ({ ...prev, title: e.target.value }))}
                      required
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    />
                  </div>
                  <div>
                    <label htmlFor="free-job-company" className="block text-sm font-medium mb-1">Company *</label>
                    <input
                      id="free-job-company"
                      type="text"
                      value={jobForm.company}
                      onChange={(e) => setJobForm(prev => ({ ...prev, company: e.target.value }))}
                      required
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="free-job-description" className="block text-sm font-medium mb-1">Description *</label>
                  <textarea
                    id="free-job-description"
                    value={jobForm.description}
                    onChange={(e) => setJobForm(prev => ({ ...prev, description: e.target.value }))}
                    required
                    rows={4}
                    className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                  />
                </div>

                <div>
                  <label htmlFor="free-job-requirements" className="block text-sm font-medium mb-1">Requirements</label>
                  <textarea
                    id="free-job-requirements"
                    value={jobForm.requirements}
                    onChange={(e) => setJobForm(prev => ({ ...prev, requirements: e.target.value }))}
                    rows={3}
                    className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="free-job-region" className="block text-sm font-medium mb-1">Region *</label>
                    <select
                      id="free-job-region"
                      value={jobForm.region}
                      onChange={(e) => setJobForm(prev => ({ ...prev, region: e.target.value }))}
                      required
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    >
                      <option value="">Select Region</option>
                      <option value="northeast">Northeast US</option>
                      <option value="southeast">Southeast US</option>
                      <option value="midwest">Midwest US</option>
                      <option value="southwest">Southwest US</option>
                      <option value="west">West US</option>
                      <option value="canada">Canada</option>
                      <option value="mexico">Mexico</option>
                      <option value="nationwide">US Nationwide</option>
                      <option value="international">International</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="free-job-hourly-rate" className="block text-sm font-medium mb-1">Hourly Rate *</label>
                    <input
                      id="free-job-hourly-rate"
                      type="text"
                      value={jobForm.hourlyRate}
                      onChange={(e) => setJobForm(prev => ({ ...prev, hourlyRate: e.target.value }))}
                      placeholder="$50-75/hr"
                      required
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="free-job-duration" className="block text-sm font-medium mb-1">Duration *</label>
                    <select
                      id="free-job-duration"
                      value={jobForm.duration}
                      onChange={(e) => setJobForm(prev => ({ ...prev, duration: e.target.value }))}
                      required
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    >
                      <option value="">Select Duration</option>
                      <option value="0-6 months">0-6 months</option>
                      <option value="6-12 months">6-12 months</option>
                      <option value="12-18 months">12-18 months</option>
                      <option value="18+ months">18+ months</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="free-job-start-date" className="block text-sm font-medium mb-1">Start Date</label>
                    <input
                      id="free-job-start-date"
                      type="date"
                      value={jobForm.startDate}
                      onChange={(e) => setJobForm(prev => ({ ...prev, startDate: e.target.value }))}
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="free-job-industry" className="block text-sm font-medium mb-1">Industry *</label>
                    <select
                      id="free-job-industry"
                      value={jobForm.industry}
                      onChange={(e) => setJobForm(prev => ({ ...prev, industry: e.target.value }))}
                      required
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                    >
                      <option value="">Select Industry</option>
                      <option value="nuclear">Nuclear Power</option>
                      <option value="power-generation">Power Gen (Fossil)</option>
                      <option value="ogc">OG&C</option>
                      <option value="offshore">Offshore</option>
                      <option value="renewable">Renewable</option>
                      <option value="construction">Construction</option>
                      <option value="aerospace">Aerospace</option>
                      <option value="defense">Defense</option>
                      <option value="electric-td">Electric T&D</option>
                      <option value="ai-data-centers">AI Data Centers</option>
                      <option value="pulp-paper">Pulp & Paper</option>
                      <option value="manufacturing">Manufacturing</option>
                      <option value="mining">Mining</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="free-job-experience-level" className="block text-sm font-medium mb-1">Experience Level *</label>
                    <select
                      id="free-job-experience-level"
                      value={jobForm.classification}
                      onChange={(e) => setJobForm(prev => ({ ...prev, classification: e.target.value }))}
                      className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                      required
                    >
                      <option value="">Select Experience Level</option>
                      <option value="0-5">0-5 years</option>
                      <option value="5-10">5-10 years</option>
                      <option value="10-15">10-15 years</option>
                      <option value="15-20">15-20 years</option>
                      <option value="20+">20+ years</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="free-job-benefits" className="block text-sm font-medium mb-1">Benefits</label>
                  <textarea
                    id="free-job-benefits"
                    value={jobForm.benefits}
                    onChange={(e) => setJobForm(prev => ({ ...prev, benefits: e.target.value }))}
                    rows={2}
                    placeholder="Health insurance, 401k, paid time off, etc."
                    className="min-h-11 w-full min-w-0 max-w-full rounded border border-gray-400 p-2"
                  />
                </div>

                {jobFormError && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{jobFormError}</p>}
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={savingJob}
                    onClick={closeFreeJobForm}
                    className="min-h-11 px-4 py-2 text-gray-600 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingJob}
                    className="min-h-11 px-4 py-2 bg-green-700 text-white rounded hover:bg-green-800 disabled:opacity-50 inline-flex items-center gap-2"
                  >
                    {savingJob ? 'Posting…' : <><Gift size={16} aria-hidden="true" />Post Free Job</>}
                  </button>
                </div>
              </form>
            </div>
          </DashboardDialog>
        )}

        {/* Application Details Modal */}
        {showApplicationModal && selectedApplication && (
          <DashboardDialog label="Application Details" onDismiss={() => setShowApplicationModal(false)}>
            <div className="min-w-0">
              <div className="mb-4 flex items-start justify-between gap-2">
                <h2 className="text-xl font-bold">Application Details</h2>
                <button
                  onClick={() => setShowApplicationModal(false)}
                  aria-label="Close dialog"
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <div className="break-words space-y-3">
                <div>
                  <strong>Name:</strong> {selectedApplication.first_name} {selectedApplication.last_name}
                </div>
                <div>
                  <strong>Email:</strong> {selectedApplication.email}
                </div>
                <div>
                  <strong>Phone:</strong> {selectedApplication.phone}
                </div>
                <div>
                  <strong>Applied for:</strong> {selectedApplication.jobs?.title}
                </div>
                <div>
                  <strong>Classification:</strong> {selectedApplication.classification || 'Not specified'}
                </div>
                <div>
                  <strong>Applied on:</strong> {formatDate(selectedApplication.applied_at)}
                </div>
                <div>
                  <strong>Resume:</strong>{' '}
                  {selectedApplication.resume_url ? (
                    <button
                      onClick={() => openApplicantResume(selectedApplication)}
                      className="text-brand-600 hover:text-brand-800 underline font-medium inline-flex items-center gap-1"
                    >
                      <FileText size={14} />
                      {selectedApplication.resume_filename || 'View Resume'}
                    </button>
                  ) : (
                    <span className="text-gray-500 italic">No resume uploaded</span>
                  )}
                </div>
                <div>
                  <label htmlFor="application-detail-status" className="font-semibold">Status:</label>
                  <select
                    id="application-detail-status"
                    value={selectedApplication.status || 'submitted'}
                    disabled={updatingApplication}
                    onChange={(e) => updateApplicationStatus(selectedApplication.id, e.target.value)}
                    className="min-h-11 ml-2 px-2 py-1 border border-gray-400 rounded"
                  >
                    <option value="submitted">Submitted</option>
                    <option value="shortlisted">Shortlisted</option>
                    <option value="interviewed">Interviewed</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end mt-6">
                <button
                  onClick={() => setShowApplicationModal(false)}
                  className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
                >
                  Close
                </button>
              </div>
            </div>
          </DashboardDialog>
        )}


        {/* Feature Purchase Modal */}
        {showFeatureModal && selectedJobForFeature && (
          <DashboardDialog label={featureType === 'featured' ? 'Feature Job' : 'Mark as Urgent'} size="small" onDismiss={() => setShowFeatureModal(false)}>
            <div className="min-w-0">
              <div className="mb-4 flex items-start justify-between gap-2">
                <h2 className="text-xl font-bold">
                  {featureType === 'featured' ? 'Feature Job' : 'Mark as Urgent'}
                </h2>
                <button
                  onClick={() => setShowFeatureModal(false)}
                  aria-label="Close dialog"
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <div className="mb-4">
                <h3 className="font-semibold mb-2">{selectedJobForFeature.title}</h3>
                <p className="text-gray-600 text-sm">{selectedJobForFeature.company}</p>
              </div>

              <div className="bg-accent-50 p-4 rounded-lg mb-4">
                <h4 className="font-semibold mb-2 flex items-center gap-2">
                  {featureType === 'featured' ? <><Star size={16} />Featured Job Listing</> : <><Zap size={16} />Urgent Job Badge</>}
                </h4>
                <p className="text-sm text-gray-700 mb-2">
                  {featureType === 'featured'
                    ? 'Your job will appear at the top of search results and get highlighted styling for 30 days.'
                    : 'Your job will display an "URGENT" badge to attract immediate attention for 14 days.'
                  }
                </p>
                <div className="text-lg font-bold">
                  {featureType === 'featured' ? '$29' : '$19'}
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setShowFeatureModal(false)}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    handleJobFeaturePurchase(selectedJobForFeature.id, featureType)
                    setShowFeatureModal(false)
                  }}
                  className="px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-700"
                >
                  Purchase {featureType === 'featured' ? '$29' : '$19'}
                </button>
              </div>
            </div>
          </DashboardDialog>
        )}

        {/* Upgrade Prompt Modal */}
        {showUpgradePrompt && currentPrompt && !showJobForm && !showFreeJobForm && !showApplicationModal && !showFeatureModal && !showAnnualSavingsModal && (
          <DashboardDialog label="Upgrade your plan" size="small" onDismiss={() => void handlePromptAction('dismiss')}>
            <div className="min-w-0">
              <div className="text-center mb-4">
                <PartyPopper size={32} className="mx-auto mb-2 text-brand-600" />
                <h2 className="text-xl font-bold">Great News</h2>
              </div>

              <div className="mb-4">
                {currentPrompt.prompt_type === 'first_application' && (
                  <p className="text-gray-700">
                    Congratulations! You just received your first application on your free job posting.
                    Upgrade to a paid plan to unlock more job postings and advanced features.
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => handlePromptAction('dismiss')}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded hover:bg-gray-50"
                >
                  Maybe Later
                </button>
                <button
                  onClick={() => handlePromptAction('upgrade')}
                  className="px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-700"
                >
                  View Plans
                </button>
              </div>
            </div>
          </DashboardDialog>
        )}

        {/* Annual Savings Modal */}
        {showAnnualSavingsModal && selectedPlanForModal && (
          <DashboardDialog label="Annual billing options" onDismiss={closeAnnualSavings}>
            <div className="min-w-0">
              <div className="text-center mb-6">
                <PiggyBank size={44} className="mx-auto mb-3 text-green-600" />
                <h2 className="text-2xl font-bold mb-2">Save with annual billing</h2>
                <p className="text-gray-600">Get 10% off when you pay annually</p>
              </div>

              <div className="bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-lg p-3 sm:p-6 mb-6">
                {selectedPlanForModal.plan === 'enterprise' && (
                  <>
                    <div className="mb-4 flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm text-gray-600">Monthly Plan</div>
                        <div className="text-lg sm:text-2xl font-bold text-gray-800">$208/month</div>
                        <div className="text-xs text-gray-500">$2,496/year total</div>
                      </div>
                      <ArrowRight size={16} aria-hidden="true" className="text-muted" />
                      <div>
                        <div className="text-sm text-green-600 font-semibold">Annual Plan</div>
                        <div className="text-lg sm:text-2xl font-bold text-green-700">$187/month</div>
                        <div className="text-xs text-green-700">$2,246/year total</div>
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="inline-flex items-center gap-1 bg-green-700 text-white px-4 py-2 rounded-full font-bold">
                        <DollarSign size={16} />
                        Save $250 per year
                      </div>
                    </div>
                  </>
                )}
                {selectedPlanForModal.plan === 'unlimited' && (
                  <>
                    <div className="mb-4 flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm text-gray-600">Monthly Plan</div>
                        <div className="text-lg sm:text-2xl font-bold text-gray-800">$329/month</div>
                        <div className="text-xs text-gray-500">$3,948/year total</div>
                      </div>
                      <ArrowRight size={16} aria-hidden="true" className="text-muted" />
                      <div>
                        <div className="text-sm text-green-600 font-semibold">Annual Plan</div>
                        <div className="text-lg sm:text-2xl font-bold text-green-700">$296/month</div>
                        <div className="text-xs text-green-700">$3,553/year total</div>
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="inline-flex items-center gap-1 bg-green-700 text-white px-4 py-2 rounded-full font-bold">
                        <DollarSign size={16} />
                        Save $395 per year
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="space-y-3">
                <button
                  onClick={() => {
                    setShowAnnualSavingsModal(false)
                    handleSubscriptionPurchase(selectedPlanForModal.plan, 'yearly')
                  }}
                  className="w-full bg-green-600 hover:bg-green-800 text-white py-4 rounded-lg font-bold text-lg shadow-lg flex items-center justify-center gap-2"
                >
                  <CheckCircle2 size={20} />
                  Choose Annual Plan & Save
                </button>
                <button
                  onClick={() => {
                    setShowAnnualSavingsModal(false)
                    handleSubscriptionPurchase(selectedPlanForModal.plan, 'monthly')
                  }}
                  className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 rounded-lg font-medium"
                >
                  Continue with Monthly Plan
                </button>
                <button
                  onClick={closeAnnualSavings}
                  className="w-full min-h-11 text-gray-600 hover:text-gray-800 py-2 text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          </DashboardDialog>
        )}

      </div>
    </div>
  )
}

export default function EmployerDashboard() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <EmployerDashboardContent />
    </Suspense>
  )
}
