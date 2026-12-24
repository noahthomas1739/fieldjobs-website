import { isOverdue } from './employer'
import { createSupabaseAdminClient } from './supabase-server'

/** Résumé credits each plan gets a month. A plan missing from here would drop to zero at its first refresh. */
const monthlyCredits = { starter: 0, growth: 5, professional: 25, enterprise: 25, unlimited: 100 }
const creditsIn = (subscription) => monthlyCredits[subscription?.plan_type] ?? 0

const DAY = 86_400_000
const today = () => new Date().toISOString().slice(0, 10)

/** An account's résumé credits. A new month's are added when due, and lapse once there is no plan behind them. */
export async function creditBalance(_supabase, userId, subscription) {
  // credit_balances is writable only by the service role; callers already
  // proved the user owns userId via checkAccount.
  const admin = createSupabaseAdminClient()
  const { data: saved, error } = await admin
    .from('credit_balances')
    .select('monthly_credits, purchased_credits, last_monthly_refresh')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error

  const balance = saved ?? { monthly_credits: 0, purchased_credits: 0, last_monthly_refresh: null }
  const age = balance.last_monthly_refresh ? Date.now() - Date.parse(balance.last_monthly_refresh) : Infinity
  // While a payment is overdue nothing is added or taken away.
  if (age < 30 * DAY || isOverdue(subscription) || (!saved && !subscription)) return balance

  const refreshed = { monthly_credits: creditsIn(subscription), last_monthly_refresh: today() }
  const { error: saveError } = saved
    ? await admin.from('credit_balances').update({ ...refreshed, updated_at: new Date().toISOString() }).eq('user_id', userId)
    : await admin.from('credit_balances').insert({ user_id: userId, purchased_credits: 0, ...refreshed })
  if (saveError) {
    console.error('⚠️ Could not refresh credits:', saveError.message)
    return balance
  }
  return { ...balance, ...refreshed }
}

export const totalCredits = ({ monthly_credits: monthly, purchased_credits: purchased }) => (monthly ?? 0) + (purchased ?? 0)

/** A new plan's credits are ready straight away, even for someone who had bought some before. */
export async function startMonthlyCredits(database, userId, planType) {
  const { data: saved, error } = await database.from('credit_balances').select('user_id').eq('user_id', userId).maybeSingle()
  if (error) throw error
  const fresh = { monthly_credits: creditsIn({ plan_type: planType }), last_monthly_refresh: today(), updated_at: new Date().toISOString() }
  const { error: saveError } = saved
    ? await database.from('credit_balances').update(fresh).eq('user_id', userId)
    : await database.from('credit_balances').insert({ user_id: userId, purchased_credits: 0, ...fresh })
  if (saveError) throw saveError
}
