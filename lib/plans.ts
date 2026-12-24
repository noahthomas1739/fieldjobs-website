/** Everything the site says about prices lives here, so two pages can never disagree. */

export type PlanId = 'enterprise' | 'unlimited'
export type Billing = 'monthly' | 'yearly'

/** The first post, on the house. */
export const FREE_POST_DAYS = 90
export const POST_DAYS = 60

export const singlePost = { name: 'Single post', price: 199, livePosts: 1, credits: 0, support: 'Email' }

export const plans: Record<PlanId, {
  name: string
  /** Dollars a month on each billing schedule. */
  monthly: number
  yearly: number
  /** Charged once a year on yearly billing. */
  yearlyTotal: number
  yearlySaving: number
  livePosts: number
  credits: number
  support: string
}> = {
  enterprise: { name: 'Enterprise', monthly: 208, yearly: 187, yearlyTotal: 2246, yearlySaving: 250, livePosts: 20, credits: 25, support: 'Email' },
  unlimited: { name: 'Unlimited', monthly: 329, yearly: 296, yearlyTotal: 3553, yearlySaving: 395, livePosts: Infinity, credits: 100, support: 'Priority' },
}

export type CreditPackId = 'small' | 'medium' | 'large'
export const creditPacks: readonly { id: CreditPackId; credits: number; price: number }[] = [
  { id: 'small', credits: 10, price: 39 },
  { id: 'medium', credits: 25, price: 79 },
  { id: 'large', credits: 50, price: 129 },
]

export type JobFeature = 'featured' | 'urgent'
export const jobFeatures: Record<JobFeature, { name: string; price: number; days: number; about: string }> = {
  featured: { name: 'Featured', price: 29, days: 30, about: 'Moves the job to the top of search and highlights its row.' },
  urgent: { name: 'Urgent', price: 19, days: 14, about: 'Adds an Urgent badge that job seekers spot while scanning.' },
}

/** Names for every plan an account may be on, including ones no longer sold. */
export function planName(type: string | null | undefined) {
  if (!type) return 'No plan'
  if (type in plans) return plans[type as PlanId].name
  return ({ single: 'Single post', single_job: 'Single post', free: 'Free post', trial: 'Trial' } as Record<string, string>)[type]
    ?? type.charAt(0).toUpperCase() + type.slice(1).replaceAll('_', ' ')
}

export const usd = (dollars: number) => dollars.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: Number.isInteger(dollars) ? 0 : 2 })
