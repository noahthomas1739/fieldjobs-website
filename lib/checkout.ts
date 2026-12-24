import { request } from '@/lib/http'
import type { Billing, CreditPackId, JobFeature, PlanId } from '@/lib/plans'

export type Purchase =
  | { kind: 'single' }
  | { kind: 'plan'; plan: PlanId; billing: Billing }
  | { kind: 'credits'; pack: CreditPackId }
  | { kind: 'feature'; feature: JobFeature; jobId: string | number }

/** Opens Stripe's hosted checkout. Resolves only once the browser is leaving. */
export async function checkout(purchase: Purchase, userId: string) {
  const [url, body] = {
    single: ['/api/stripe/create-payment', { jobData: { title: 'Single Job Posting' } }] as const,
    // The server picks the Stripe price from the plan and billing schedule.
    plan: ['/api/stripe/create-subscription', purchase.kind === 'plan' && { priceId: '', planType: purchase.plan, billingInterval: purchase.billing, userId }] as const,
    credits: ['/api/purchase-credits', purchase.kind === 'credits' && { packageType: purchase.pack }] as const,
    feature: ['/api/purchase-job-feature', purchase.kind === 'feature' && { jobId: purchase.jobId, featureType: purchase.feature, userId }] as const,
  }[purchase.kind]
  const session = await request<{ url?: string }>(url, { body })
  if (!session.url) throw new Error('Checkout did not return a page to open')
  window.location.assign(session.url)
}

/** A purchase as one URL-safe word, so it can survive a trip through sign-up. */
export function purchaseKey(purchase: Purchase) {
  if (purchase.kind === 'plan') return `${purchase.plan}-${purchase.billing}`
  if (purchase.kind === 'credits') return `credits-${purchase.pack}`
  return purchase.kind
}

export function purchaseFromKey(key: string | null): Purchase | null {
  const [first, second] = key?.split('-') ?? []
  if (first === 'single') return { kind: 'single' }
  if ((first === 'enterprise' || first === 'unlimited') && (second === 'monthly' || second === 'yearly')) return { kind: 'plan', plan: first, billing: second }
  if (first === 'credits' && (second === 'small' || second === 'medium' || second === 'large')) return { kind: 'credits', pack: second }
  return null
}
