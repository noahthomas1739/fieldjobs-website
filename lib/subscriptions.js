import { isOverdue } from './employer'
import { POST_DAYS } from './plans'
import { isPast, postEnd } from './post-end'
import { readFor } from './read-all'
import { billingStripe as stripe, toIsoFromUnixSeconds } from './stripe-server'

/** What each plan allows, as stored with an account. The first three are no longer sold. */
export const planRecords = {
  starter: { price: 19900, active_jobs_limit: 3, credits: 0 },
  growth: { price: 29900, active_jobs_limit: 6, credits: 5 },
  professional: { price: 59900, active_jobs_limit: 15, credits: 25 },
  enterprise: { price: 224600, active_jobs_limit: 20, credits: 25 },
  unlimited: { price: 355300, active_jobs_limit: 999999, credits: 100 },
}

const priceIds = {
  starter: [process.env.NEXT_PUBLIC_STRIPE_STARTER_PRICE_ID],
  growth: [process.env.NEXT_PUBLIC_STRIPE_GROWTH_PLAN_PRICE_ID],
  professional: [process.env.NEXT_PUBLIC_STRIPE_PROFESSIONAL_PRICE_ID],
  enterprise: [process.env.NEXT_PUBLIC_STRIPE_ENTERPRISE_PRICE_ID, process.env.NEXT_PUBLIC_STRIPE_ENTERPRISE_MONTHLY_PRICE_ID],
  unlimited: [process.env.NEXT_PUBLIC_STRIPE_UNLIMITED_PRICE_ID, process.env.NEXT_PUBLIC_STRIPE_UNLIMITED_MONTHLY_PRICE_ID],
}

// For checkouts made without a stored price. Each plan by the month, then by the year, in cents.
const amounts = {
  starter: [19900],
  growth: [29900],
  professional: [59900],
  enterprise: [20800, 224600],
  unlimited: [32900, 355300],
}

function planOf(subscription) {
  const price = subscription.items.data[0]?.price
  const types = Object.keys(planRecords)
  const type = price && (types.find((id) => priceIds[id].includes(price.id)) ?? types.find((id) => amounts[id].includes(price.unit_amount)))
  if (!type) console.error(`❌ No plan matches Stripe price ${price?.id}, so ${subscription.id} is treated as starter`)
  return type ?? 'starter'
}

/** The columns that mirror a Stripe subscription. */
export function subscriptionRecord(subscription) {
  const type = planOf(subscription)
  const ended = subscription.status === 'canceled'
  // Since March 2025, Stripe's API keeps the billing period on the subscription's items.
  const period = subscription.current_period_end ? subscription : subscription.items.data[0]
  return {
    stripe_subscription_id: subscription.id,
    stripe_customer_id: subscription.customer,
    plan_type: type,
    ...planRecords[type],
    status: ended ? 'cancelled' : subscription.status,
    current_period_start: toIsoFromUnixSeconds(period?.current_period_start),
    current_period_end: toIsoFromUnixSeconds(period?.current_period_end),
    // Set as soon as someone cancels, though the plan stays active until the period ends.
    cancelled_at: toIsoFromUnixSeconds(subscription.canceled_at) ?? (ended ? new Date().toISOString() : null),
    updated_at: new Date().toISOString(),
  }
}

const PAID_UP = ['active', 'trialing']
// Stripe retries a failed payment for a while. Until it gives up, the account still has its plan.
const HELD = [...PAID_UP, 'past_due', 'unpaid']
const paidUpFirst = (a, b) => isOverdue(a) - isOverdue(b)

/** Every plan an account holds, the one that counts first. There should only ever be one. */
export async function heldSubscriptions(supabase, userId) {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .in('status', HELD)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.sort(paidUpFirst)
}

export const currentSubscription = async (supabase, userId) => (await heldSubscriptions(supabase, userId))[0] ?? null

/** Which of these accounts have a plan that's paid up. */
export async function planHolders(supabase, userIds) {
  const held = await readFor(userIds, (ids) => supabase.from('subscriptions').select('user_id').in('user_id', ids).in('status', PAID_UP).order('user_id'))
  return new Set(held.map((row) => row.user_id))
}

/**
 * How many paid posts an account can have live at once. The screens and the
 * server both ask this, so they can't disagree. The free post is counted apart.
 */
export async function postAllowance(supabase, userId, subscription) {
  const { data, error } = await supabase
    .from('stripe_payments')
    .select('created_at')
    .eq('user_id', userId)
    .eq('status', 'completed')
    .eq('payment_type', 'single_job')
  if (error) throw error
  const oldest = Date.now() - POST_DAYS * 86_400_000
  const singlePosts = data.filter((payment) => Date.parse(payment.created_at) > oldest).length
  // A plan is on hold while its payment is overdue. Single posts were paid for separately, so they still count.
  const planPosts = subscription && !isOverdue(subscription) ? subscription.active_jobs_limit ?? 0 : 0
  return { singlePosts, limit: planPosts + singlePosts }
}

/** Paid posts using up that allowance. An ended one stops counting straight away, before the nightly tidy-up gets to it. */
export async function postsInUse(supabase, userId) {
  const { data, error } = await supabase
    .from('jobs')
    .select('id, status, is_free_job, created_at, expiry_date')
    .eq('employer_id', userId)
    .eq('active', true)
  if (error) throw error
  return data.filter((job) => !job.is_free_job && job.status !== 'expired' && !isPast(postEnd(job))).length
}

/** Why an account can't put up another paid post right now, or null when it can. */
export async function publishingBlock(supabase, userId) {
  const subscription = await currentSubscription(supabase, userId)
  const [{ limit }, used] = await Promise.all([postAllowance(supabase, userId, subscription), postsInUse(supabase, userId)])
  if (used < limit) return null
  if (isOverdue(subscription)) return 'Your last payment didn’t go through, so your plan can’t publish yet'
  return limit ? `All ${limit} of your posts are live` : 'You need a plan or a single post to publish'
}

/**
 * Asks Stripe for a plan we have no record of, and records it. People come back
 * from the checkout before Stripe's own message about it reaches us.
 */
export async function adoptSubscription(supabase, userId, customer) {
  const { data } = await stripe.subscriptions.list({ customer, status: 'all', limit: 10 })
  const [found] = data.filter(({ status }) => HELD.includes(status)).sort(paidUpFirst)
  if (!found) return null

  const record = { user_id: userId, created_at: new Date().toISOString(), ...subscriptionRecord(found) }
  const { data: saved, error } = await supabase.from('subscriptions').insert(record).select().single()
  if (!error) return saved
  // Stripe's message may have landed in the meantime.
  console.error('⚠️ Could not record a plan found in Stripe:', error.message)
  return await currentSubscription(supabase, userId) ?? record
}
