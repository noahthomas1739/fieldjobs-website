// components/SubscriptionManagement.js
'use client'

import { useState, useEffect } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import * as Tabs from '@radix-ui/react-tabs'
import { Calendar, AlertTriangle, FileText, Check, ExternalLink } from 'lucide-react'

const SubscriptionManagement = ({ user, subscription, onSubscriptionUpdate }) => {
  const [activeTab, setActiveTab] = useState('overview')
  const [isLoading, setIsLoading] = useState(false)
  const [billingHistory, setBillingHistory] = useState([])
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [billingError, setBillingError] = useState('')
  const [billingLoading, setBillingLoading] = useState(false)
  const [billingStatus, setBillingStatus] = useState('')
  const [cancelError, setCancelError] = useState('')
  const [scheduledChanges, setScheduledChanges] = useState([])

  useEffect(() => {
    // Auto-load billing history when tab is active (removed stripe_customer_id requirement)
    if (activeTab === 'billing' && user?.id) {
      loadBillingHistory()
    }
    // Load scheduled changes when component mounts or user changes
    if (user?.id) {
      loadScheduledChanges()
    }
  }, [activeTab, subscription, user?.id])

  const loadBillingHistory = async () => {
    setBillingLoading(true)
    setBillingError('')
    try {
      const response = await fetch('/api/stripe/manage-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'get_billing_history', userId: user.id }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || data.error)
      setBillingHistory(data.billingHistory || [])
    } catch (error) {
      console.error('Error loading billing history:', error)
      setBillingError('Couldn’t load billing history. Try refreshing.')
    } finally {
      setBillingLoading(false)
    }
  }

  const loadScheduledChanges = async () => {
    try {
      const response = await fetch(`/api/subscription-schedule-status?userId=${user.id}`)
      const data = await response.json()
      
      if (data.success && data.scheduledChanges) {
        setScheduledChanges(data.scheduledChanges)
        console.log('Loaded scheduled changes:', data.scheduledChanges)
      }
    } catch (error) {
      console.error('Error loading scheduled changes:', error)
    }
  }

  const handleCancelSubscription = async () => {
    setCancelError('')
    try {
      setIsLoading(true)
      const response = await fetch('/api/stripe/manage-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'cancel',
          userId: user.id
        })
      })

      const data = await response.json()
      if (data.success) {
        setBillingStatus(data.message || 'Subscription cancellation scheduled.')
        onSubscriptionUpdate()
        setShowCancelConfirm(false)
      } else {
        setCancelError('Couldn’t cancel your subscription. Try again.')
      }
    } catch (error) {
      console.error('Error cancelling subscription:', error)
      setCancelError('Couldn’t cancel your subscription. Try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleReactivateSubscription = async () => {
    try {
      setIsLoading(true)
      const response = await fetch('/api/stripe/manage-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reactivate',
          userId: user.id
        })
      })

      const data = await response.json()
      if (data.success) {
        alert('Subscription reactivated.')
        onSubscriptionUpdate()
      } else {
        alert('Error reactivating subscription. Please try again.')
      }
    } catch (error) {
      console.error('Error reactivating subscription:', error)
      alert('Error reactivating subscription. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleUpgradeSubscription = async (newPriceId, planName) => {
    try {
      setIsLoading(true)
      const response = await fetch('/api/stripe/manage-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upgrade_immediate',
          userId: user.id,
          newPriceId: newPriceId,
          newPlanType: planName.toLowerCase()
        })
      })

      const data = await response.json()
      if (data.success) {
        alert(`Upgraded to ${planName} plan.`)
        onSubscriptionUpdate()
        loadScheduledChanges() // Reload scheduled changes
      } else {
        alert('Error upgrading subscription. Please try again.')
      }
    } catch (error) {
      console.error('Error upgrading subscription:', error)
      alert('Error upgrading subscription. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDowngradeSubscription = async (newPriceId, planName) => {
    try {
      setIsLoading(true)
      const response = await fetch('/api/stripe/manage-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'downgrade_end_cycle',
          userId: user.id,
          newPriceId: newPriceId,
          newPlanType: planName.toLowerCase()
        })
      })

      const data = await response.json()
      if (data.success) {
        alert(data.message)
        onSubscriptionUpdate()
        loadScheduledChanges() // Reload scheduled changes
      } else {
        // Show detailed error message for job slot issues
        if (data.requiresAction && data.activeJobCount && data.newJobLimit) {
          alert(`${data.message}\n\nYou have ${data.activeJobCount} active jobs, but the new plan only allows ${data.newJobLimit}.\n\nPlease go to the Jobs tab and deactivate ${data.excessJobs} job${data.excessJobs > 1 ? 's' : ''} before downgrading.`)
        } else {
          alert(`Error scheduling downgrade: ${data.message || data.error || 'Please try again.'}`)
        }
      }
    } catch (error) {
      console.error('Error scheduling downgrade:', error)
      alert('Error scheduling downgrade. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleBillingPortal = async () => {
    try {
      setIsLoading(true)
      const response = await fetch('/api/stripe/manage-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'get_billing_portal',
          userId: user.id
        })
      })

      const data = await response.json()
      if (data.success) {
        window.open(data.url, '_blank')
      } else {
        alert('Error accessing billing portal. Please try again.')
      }
    } catch (error) {
      console.error('Error accessing billing portal:', error)
      alert('Error accessing billing portal. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  const formatPrice = (cents) => {
    return `$${(cents / 100).toFixed(2)}`
  }

  const getPlanDisplayName = (planType) => {
    const names = {
      'free': 'Free Account',
      'starter': 'Starter Plan',
      'growth': 'Growth Plan',
      'professional': 'Professional Plan',
      'enterprise': 'Enterprise Plan'
    }
    return names[planType] || planType
  }

  const getNextBillingDate = () => {
    if (subscription?.current_period_end) {
      return formatDate(subscription.current_period_end)
    }
    return 'N/A'
  }

  const isSubscriptionCancelled = subscription?.status === 'cancelled' || subscription?.cancelled_at

  return (
    <Dialog.Root open={showCancelConfirm} onOpenChange={open => {
      if (isLoading) return
      setCancelError('')
      setShowCancelConfirm(open)
    }}>
      <Tabs.Root value={activeTab} onValueChange={setActiveTab} className="rounded-lg bg-white p-4 shadow sm:p-6">
        <h3 className="mb-4 text-xl font-semibold">Subscription management</h3>

        <Tabs.List aria-label="Subscription management" className="mb-5 flex flex-wrap gap-2 border-b border-gray-200">
          <Tabs.Trigger value="overview" className="min-h-11 border-b-2 border-transparent px-2 text-sm font-medium text-gray-700 data-[state=active]:border-brand-600 data-[state=active]:text-brand-700 sm:px-4">
            Overview
          </Tabs.Trigger>
          <Tabs.Trigger value="billing" className="min-h-11 border-b-2 border-transparent px-2 text-sm font-medium text-gray-700 data-[state=active]:border-brand-600 data-[state=active]:text-brand-700 sm:px-4">
            Billing history
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="overview" className="space-y-6">
          {/* Current Plan Status */}
          <div className={`p-4 sm:p-6 rounded-lg ${isSubscriptionCancelled ? 'bg-red-50 border border-red-200' : 'bg-gradient-to-r from-brand-600 to-brand-700 text-white'}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className={`text-xl font-bold ${isSubscriptionCancelled ? 'text-red-800' : 'text-white'}`}>
                  {getPlanDisplayName(subscription?.plan_type || 'free')}
                  {isSubscriptionCancelled && (
                    <span className="ml-2 text-sm bg-red-600 text-white px-2 py-1 rounded-full">
                      Cancelled
                    </span>
                  )}
                </div>
                <div className={`${isSubscriptionCancelled ? 'text-red-700' : 'text-white'}`}>
                  {subscription?.plan_type === 'free' 
                    ? subscription?.active_jobs_limit > 0 
                      ? `${subscription?.active_jobs_limit} job posting${subscription?.active_jobs_limit !== 1 ? 's' : ''} available`
                      : 'Upgrade to unlock premium features'
                    : isSubscriptionCancelled
                    ? `Active until ${getNextBillingDate()}`
                    : `${formatPrice(subscription?.price || 0)}/month • Next billing: ${getNextBillingDate()}`
                  }
                </div>
              </div>
              
              {subscription?.plan_type !== 'free' && (
                <div className="flex gap-2">
                  {isSubscriptionCancelled ? (
                    <button
                      onClick={handleReactivateSubscription}
                      disabled={isLoading}
                      className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg disabled:opacity-50"
                    >
                      {isLoading ? 'Processing...' : 'Reactivate'}
                    </button>
                  ) : (
                    <a href="#employer-plans" className="inline-flex min-h-11 items-center rounded-lg bg-white px-4 py-2 font-medium text-brand-700 hover:bg-gray-50">
                      Change plan
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Scheduled Changes Alert */}
          {scheduledChanges.length > 0 && (
            <div className="bg-brand-50 border border-brand-200 rounded-lg p-4">
              <h4 className="font-semibold text-brand-800 mb-2 flex items-center gap-1.5">
                <Calendar size={16} />
                Upcoming Changes
              </h4>
              {scheduledChanges.map((change, index) => (
                <div key={change.id || index} className="text-brand-700">
                  Your plan will change from <strong>{change.currentPlan}</strong> to <strong>{change.newPlan}</strong> on{' '}
                  <strong>{formatDate(change.effectiveDate)}</strong>
                </div>
              ))}
            </div>
          )}

          {/* Plan Benefits */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-gray-50 p-4 rounded-lg text-center">
              <div className="text-2xl font-bold text-green-500">
                {subscription?.active_jobs_limit === 999999 ? '∞' : (subscription?.active_jobs_limit || 0)}
              </div>
              <div className="text-sm text-gray-600">Active Job Limit</div>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg text-center">
              <div className="text-2xl font-bold text-brand-500">
                {subscription?.credits === 999999 ? '∞' : (subscription?.credits || 0)}
              </div>
              <div className="text-sm text-gray-600">Resume Credits</div>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg text-center">
              <div className="text-2xl font-bold text-tier2-500">
                {subscription?.plan_type === 'free' ? '30 days' : '∞'}
              </div>
              <div className="text-sm text-gray-600">Job Duration</div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="space-y-4">
            <h4 className="font-semibold">Quick Actions</h4>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => setActiveTab('billing')}
                className="min-h-11 rounded-lg bg-gray-700 px-4 py-2 text-white hover:bg-gray-800"
              >
                View Billing History
              </button>
              <a href="#employer-plans" className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700">
                {subscription?.plan_type === 'free' ? 'Upgrade plan' : 'Change plan'}
              </a>
            </div>
          </div>
        </Tabs.Content>

      {/* Change Plans Tab - REMOVED */}
      {false && (
        <div className="space-y-6">
          <h4 className="text-lg font-semibold">Subscription Plans</h4>
          
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {/* Starter Plan */}
            <div className={`border-2 rounded-lg p-6 ${subscription?.plan_type === 'starter' ? 'border-brand-600 bg-brand-50' : 'border-gray-200'}`}>
              <div className="text-center">
                <div className="text-xl font-bold mb-2">Starter</div>
                <div className="text-3xl font-bold text-brand-600 mb-2">$199</div>
                <div className="text-gray-600 mb-4">per month</div>
                <ul className="text-left space-y-2 mb-6 text-sm">
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> 3 active job postings</li>
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> 0 resume credits</li>
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> Email support</li>
                </ul>
                
                {subscription?.plan_type === 'starter' ? (
                  <div className="bg-brand-600 text-white py-2 px-4 rounded-lg">
                    Current Plan
                  </div>
                ) : subscription?.plan_type === 'free' ? (
                  <button
                    onClick={() => handleUpgradeSubscription(process.env.NEXT_PUBLIC_STRIPE_STARTER_PRICE_ID || '', 'Starter')}
                    disabled={isLoading}
                    className="w-full bg-brand-600 hover:bg-brand-700 text-white py-2 px-4 rounded-lg disabled:opacity-50"
                  >
                    {isLoading ? 'Processing...' : 'Upgrade Now'}
                  </button>
                ) : (
                  <button
                    onClick={() => handleDowngradeSubscription(process.env.NEXT_PUBLIC_STRIPE_STARTER_PRICE_ID || '', 'Starter')}
                    disabled={isLoading}
                    className="w-full bg-brand-500 hover:bg-brand-600 text-white py-2 px-4 rounded-lg disabled:opacity-50"
                  >
                    {isLoading ? 'Processing...' : 'Downgrade'}
                  </button>
                )}
              </div>
            </div>

            {/* Growth Plan */}
            <div className={`border-2 rounded-lg p-6 relative ${subscription?.plan_type === 'growth' ? 'border-brand-600 bg-brand-50' : 'border-brand-300 bg-brand-50'}`}>
              {subscription?.plan_type !== 'growth' && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-brand-600 text-white px-4 py-1 rounded-full text-xs font-bold">
                  MOST POPULAR
                </div>
              )}
              <div className="text-center">
                <div className="text-xl font-bold mb-2">Growth</div>
                <div className="text-3xl font-bold text-brand-600 mb-2">$299</div>
                <div className="text-gray-600 mb-4">per month</div>
                <ul className="text-left space-y-2 mb-6 text-sm">
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> 6 active job postings</li>
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> 5 resume credits</li>
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> Email support</li>
                </ul>
                
                {subscription?.plan_type === 'growth' ? (
                  <div className="bg-brand-600 text-white py-2 px-4 rounded-lg">
                    Current Plan
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      const isUpgrade = subscription?.plan_type === 'free' || subscription?.plan_type === 'starter';
                      if (isUpgrade) {
                        handleUpgradeSubscription(process.env.NEXT_PUBLIC_STRIPE_GROWTH_PLAN_PRICE_ID || '', 'Growth');
                      } else {
                        handleDowngradeSubscription(process.env.NEXT_PUBLIC_STRIPE_GROWTH_PLAN_PRICE_ID || '', 'Growth');
                      }
                    }}
                    disabled={isLoading}
                    className="w-full bg-brand-600 hover:bg-brand-700 text-white py-2 px-4 rounded-lg disabled:opacity-50"
                  >
                    {isLoading ? 'Processing...' : (subscription?.plan_type === 'professional' || subscription?.plan_type === 'enterprise') ? 'Downgrade' : 'Upgrade Now'}
                  </button>
                )}
              </div>
            </div>

            {/* Professional Plan */}
            <div className={`border-2 rounded-lg p-6 ${subscription?.plan_type === 'professional' ? 'border-brand-600 bg-brand-50' : 'border-gray-200'}`}>
              <div className="text-center">
                <div className="text-xl font-bold mb-2">Professional</div>
                <div className="text-3xl font-bold text-brand-600 mb-2">$599</div>
                <div className="text-gray-600 mb-4">per month</div>
                <ul className="text-left space-y-2 mb-6 text-sm">
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> 15 active job postings</li>
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> 25 resume credits</li>
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> Priority support</li>
                </ul>
                
                {subscription?.plan_type === 'professional' ? (
                  <div className="bg-brand-600 text-white py-2 px-4 rounded-lg">
                    Current Plan
                  </div>
                ) : (
                  <button
                    onClick={() => subscription?.plan_type === 'enterprise' 
                      ? handleDowngradeSubscription(process.env.NEXT_PUBLIC_STRIPE_PROFESSIONAL_PRICE_ID || '', 'Professional')
                      : handleUpgradeSubscription(process.env.NEXT_PUBLIC_STRIPE_PROFESSIONAL_PRICE_ID || '', 'Professional')
                    }
                    disabled={isLoading}
                    className="w-full bg-brand-600 hover:bg-brand-700 text-white py-2 px-4 rounded-lg disabled:opacity-50"
                  >
                    {isLoading ? 'Processing...' : subscription?.plan_type === 'enterprise' ? 'Downgrade' : 'Upgrade Now'}
                  </button>
                )}
              </div>
            </div>

            {/* Enterprise Plan */}
            <div className={`border-2 rounded-lg p-6 ${subscription?.plan_type === 'enterprise' ? 'border-tier2-500 bg-tier2-50' : 'border-tier2-200 bg-tier2-50'}`}>
              <div className="text-center">
                <div className="text-xl font-bold mb-2">Enterprise</div>
                <div className="text-3xl font-bold text-tier2-600 mb-2">$208</div>
                <div className="text-gray-600 mb-4 text-xs">per month<br/>Save $250/yr — $2,246/yr with annual billing</div>
                <ul className="text-left space-y-2 mb-6 text-sm">
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> Unlimited job postings</li>
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> Unlimited resume credits</li>
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> Priority support</li>
                </ul>
                
                {subscription?.plan_type === 'enterprise' ? (
                  <div className="bg-tier2-500 text-white py-2 px-4 rounded-lg">
                    Current Plan
                  </div>
                ) : (
                  <button
                    onClick={() => handleUpgradeSubscription(process.env.NEXT_PUBLIC_STRIPE_ENTERPRISE_PRICE_ID || '', 'Enterprise')}
                    disabled={isLoading}
                    className="w-full bg-tier2-500 hover:bg-tier2-600 text-white py-2 px-4 rounded-lg disabled:opacity-50"
                  >
                    {isLoading ? 'Processing...' : 'Upgrade Now'}
                  </button>
                )}
              </div>
            </div>

            {/* Unlimited Plan */}
            <div className={`border-2 rounded-lg p-6 ${subscription?.plan_type === 'unlimited' ? 'border-tier3-500 bg-tier3-50' : 'border-tier3-200 bg-tier3-50'}`}>
              <div className="text-center">
                <div className="text-xl font-bold mb-2">Unlimited</div>
                <div className="text-3xl font-bold text-tier3-600 mb-2">$329</div>
                <div className="text-gray-600 mb-4 text-xs">per month<br/>Save $395/yr — $3,553/yr with annual billing</div>
                <ul className="text-left space-y-2 mb-6 text-sm">
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> Unlimited job postings</li>
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> Unlimited resume credits</li>
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> Priority support</li>
                  <li className="flex items-center gap-1.5"><Check size={14} className="text-green-600 shrink-0" /> Dedicated account manager</li>
                </ul>
                
                {subscription?.plan_type === 'unlimited' ? (
                  <div className="bg-tier3-500 text-white py-2 px-4 rounded-lg">
                    Current Plan
                  </div>
                ) : (
                  <button
                    onClick={() => handleUpgradeSubscription(process.env.NEXT_PUBLIC_STRIPE_UNLIMITED_PRICE_ID || '', 'Unlimited')}
                    disabled={isLoading}
                    className="w-full bg-tier3-500 hover:bg-tier3-600 text-white py-2 px-4 rounded-lg disabled:opacity-50"
                  >
                    {isLoading ? 'Processing...' : 'Upgrade Now'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <Tabs.Content value="billing" className="space-y-6">
          {/* Subscription Management Section */}
          {subscription?.plan_type !== 'free' && isSubscriptionCancelled && (
            <div className="bg-gray-50 rounded-lg p-6">
              <h4 className="text-lg font-semibold mb-4">Subscription Management</h4>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={handleReactivateSubscription}
                  disabled={isLoading}
                  className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg disabled:opacity-50"
                >
                  {isLoading ? 'Processing...' : 'Reactivate Subscription'}
                </button>
              </div>
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-700 text-sm flex items-start gap-1.5">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  Your subscription is cancelled and will end on {getNextBillingDate()}. You can reactivate it before then to continue your plan.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-lg font-semibold">Billing History</h4>
            <button
              onClick={loadBillingHistory}
              disabled={billingLoading}
              className="min-h-11 rounded-lg bg-brand-600 px-4 py-2 text-white hover:bg-brand-700 disabled:opacity-70"
            >
              {billingLoading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>

          {billingError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{billingError}</p>}
          {billingStatus && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{billingStatus}</p>}
          {billingHistory.length === 0 ? (
            billingLoading
              ? <p role="status" className="py-4 text-sm text-gray-600">Loading invoices…</p>
              : !billingError && (
                <div className="py-6 text-center">
                  <FileText aria-hidden="true" size={32} className="mx-auto mb-3 text-gray-500" />
                  <p className="text-sm text-gray-600">No invoices yet.</p>
                </div>
              )
          ) : (
            <div className="overflow-x-auto rounded-lg" role="region" aria-label="Invoices" tabIndex={0}>
              <table className="w-full border border-gray-200 rounded-lg">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Date</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Description</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Amount</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Status</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {billingHistory.map(invoice => (
                    <tr key={invoice.id}>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {formatDate(invoice.date)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {invoice.description}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {formatPrice(invoice.amount)}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          invoice.status === 'paid' 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {invoice.hosted_invoice_url && (
                          <a 
                            href={invoice.hosted_invoice_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-brand-500 hover:text-brand-700 font-medium inline-flex items-center gap-1"
                          >
                            View Invoice
                            <ExternalLink size={12} />
                          </a>
                        )}
                        {!invoice.hosted_invoice_url && invoice.invoice_pdf && (
                          <a 
                            href={invoice.invoice_pdf}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-brand-500 hover:text-brand-700 font-medium inline-flex items-center gap-1"
                          >
                            Download PDF
                            <ExternalLink size={12} />
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {subscription?.plan_type !== 'free' && !isSubscriptionCancelled && (
            <div className="border-t border-gray-200 pt-3">
              <Dialog.Trigger disabled={isLoading} className="min-h-11 rounded-lg px-2 text-sm font-medium text-red-700 underline disabled:opacity-70">
                Cancel subscription
              </Dialog.Trigger>
            </div>
          )}
        </Tabs.Content>
      </Tabs.Root>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl bg-white p-5 shadow-xl sm:p-6">
          <Dialog.Title className="text-lg">Cancel subscription</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-gray-700">
            Your subscription stays active until the end of your current billing period ({getNextBillingDate()}).
          </Dialog.Description>
          {cancelError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{cancelError}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <Dialog.Close disabled={isLoading} className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-70">
              Keep subscription
            </Dialog.Close>
            <button type="button" onClick={handleCancelSubscription} disabled={isLoading} className="min-h-11 rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-70">
              {isLoading ? 'Cancelling…' : 'Cancel subscription'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )

}

export default SubscriptionManagement
