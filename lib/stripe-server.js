import Stripe from 'stripe'

const secretKey = process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder'

// Keep the original API version for legacy checkouts and webhook processing.
export const stripe = new Stripe(secretKey, { apiVersion: '2023-10-16' })
export const billingStripe = new Stripe(secretKey)

export function toIsoFromUnixSeconds(seconds) {
  if (seconds == null) return null
  const date = new Date(seconds * 1000)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}
