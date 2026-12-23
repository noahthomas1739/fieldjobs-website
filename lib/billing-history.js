import { jobFeatures } from './plans'
import { billingStripe as stripe } from './stripe-server'
import { createSupabaseAdminClient } from './supabase-server'

// Single posts are paid for before they are written, so the checkout sends this in place of a title.
const UNTITLED = 'Single Job Posting'

const featureNames = { featured: 'featured', featured_listing: 'featured', urgent: 'urgent', urgent_badge: 'urgent' }

// One-time purchases. The Stripe webhook keeps each kind in a table of its own.
const purchases = [
  {
    table: 'stripe_payments',
    paidAt: 'created_at',
    only: { payment_type: 'single_job', status: 'completed' },
    describe: ({ job_title: title }) => (title && title !== UNTITLED ? `Single post: ${title}` : 'Single post'),
  },
  {
    table: 'job_feature_purchases',
    paidAt: 'purchased_at',
    describe({ feature_type: type }) {
      const feature = jobFeatures[featureNames[type]]
      return feature ? `${feature.name} for ${feature.days} days` : 'Job feature'
    },
  },
  {
    table: 'credit_purchases',
    paidAt: 'purchased_at',
    describe: ({ credits_purchased: credits }) => `${credits} résumé credits`,
  },
]

/** Stripe makes invoices for plans only. The receipt for anything else belongs to its charge. */
async function receiptFor(sessionId) {
  if (!sessionId) return null
  try {
    const { invoice, payment_intent: payment } = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['invoice', 'payment_intent.latest_charge'],
    })
    return invoice?.hosted_invoice_url ?? payment?.latest_charge?.receipt_url ?? null
  } catch (error) {
    console.error(`⚠️ No receipt for checkout ${sessionId}:`, error.message)
    return null
  }
}

async function oneTimePayments(database, userId, { table, paidAt, only, describe }) {
  const { data, error } = await database.from(table).select('*').match({ user_id: userId, ...only })
  if (error) throw new Error(`${table}: ${error.message}`)
  return Promise.all(data.map(async (purchase) => ({
    id: purchase.stripe_session_id || `${table}-${purchase.id}`,
    date: purchase[paidAt],
    amount: Math.round(purchase.amount_paid * 100),
    status: 'paid',
    description: describe(purchase),
    url: await receiptFor(purchase.stripe_session_id),
  })))
}

async function planPayments(supabase, userId) {
  const { data: subscription, error } = await supabase
    .from('subscriptions')
    .select('stripe_customer_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(`subscriptions: ${error.message}`)
  if (!subscription?.stripe_customer_id) return []

  const invoices = await stripe.invoices.list({ customer: subscription.stripe_customer_id, limit: 100 })
  return invoices.data
    .filter(({ status }) => status !== 'draft' && status !== 'void')
    .map((invoice) => {
      const paid = invoice.status === 'paid'
      // When someone changes plan, the first line is a refund for unused time. The largest line is what they bought.
      const [main] = [...invoice.lines.data].sort((a, b) => b.amount - a.amount)
      return {
        id: invoice.id,
        date: new Date(invoice.created * 1000).toISOString(),
        amount: paid ? invoice.amount_paid : invoice.amount_due,
        status: paid ? 'paid' : 'unpaid',
        description: main?.description || 'Plan',
        url: invoice.hosted_invoice_url || invoice.invoice_pdf || null,
      }
    })
}

/**
 * Everything an account has been charged for, newest first, with amounts in cents.
 * `incomplete` means a source couldn't be reached, so nobody mistakes a gap for "nothing was charged".
 * The caller must already have checked that the account belongs to whoever is asking.
 */
export async function getBillingHistory(supabase, userId) {
  const database = createSupabaseAdminClient()
  const sources = await Promise.allSettled([
    planPayments(supabase, userId),
    ...purchases.map((kind) => oneTimePayments(database, userId, kind)),
  ])
  const failed = sources.filter(({ status }) => status === 'rejected')
  for (const { reason } of failed) console.error('❌ Billing history:', reason?.message ?? reason)
  return {
    billingHistory: sources.flatMap(({ value }) => value ?? []).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)),
    incomplete: failed.length > 0,
  }
}
