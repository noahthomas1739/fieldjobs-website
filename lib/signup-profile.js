import { storedAccountType } from '@/lib/account'
import { request } from '@/lib/http'
import { ensureProfileRow } from '@/lib/profile'

const text = (value) => String(value ?? '').trim() || null
const list = (value) => (Array.isArray(value) && value.length ? value : null)

/** @type {Map<string, Promise<void>>} */
const attempts = new Map()

/**
 * Saves what someone told us while signing up. New accounts confirm their email
 * before they get a session, so the answers wait in user metadata until the
 * first time they are signed in.
 *
 * Only blanks are filled in, so nothing changed since then is ever overwritten.
 *
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {{ id: string, email?: string | null, user_metadata?: Record<string, any> } | null | undefined} user
 */
export function completeSignupProfile(supabase, user) {
  if (!supabase || !user?.id) return Promise.resolve()
  // Several parts of the page can notice the same new session at once. They share one attempt.
  const attempt = attempts.get(user.id) ?? save(supabase, user).finally(() => attempts.delete(user.id))
  attempts.set(user.id, attempt)
  return attempt
}

async function save(supabase, user) {
  const { account_type: accountType, signup_profile: told } = user.user_metadata ?? {}
  await ensureProfileRow(supabase, user, accountType)
  if (!told || typeof told !== 'object') return

  try {
    const [contactFirst, ...contactLast] = String(told.contact_name ?? '').trim().split(/\s+/)
    const answers = {
      first_name: text(told.first_name) ?? text(contactFirst),
      last_name: text(told.last_name) ?? text(contactLast.join(' ')),
      phone: text(told.phone),
      location: text(told.location),
      classification: text(told.classification),
      specialization: text(told.specialization),
      skills: list(told.skills),
      industries: list(told.industries),
      linkedin_url: text(told.linkedin_url),
      company_name: text(told.company_name),
      website: text(told.website),
    }

    const { data: row, error: readError } = await supabase
      .from('profiles')
      .select(`account_type, ${Object.keys(answers).join(', ')}`)
      .eq('id', user.id)
      .maybeSingle()
    if (readError || !row) throw readError ?? new Error('no profile row')

    // Rows made at sign-up can be named "Job Seeker" when there was no name to use.
    const unnamed = row.first_name === 'Job' && row.last_name === 'Seeker'
    const isBlank = (key) => (unnamed && key.endsWith('_name') && key !== 'company_name') || (Array.isArray(row[key]) ? !row[key].length : !row[key])
    const changes = Object.fromEntries(Object.entries(answers).filter(([key, value]) => value && isBlank(key)))
    const storedType = storedAccountType(accountType)
    if (storedType && row.account_type !== storedType) changes.account_type = storedType

    if (Object.keys(changes).length) {
      const { error } = await supabase.from('profiles').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', user.id)
      if (error) throw error
    }
    if (storedType === 'jobseeker') {
      await addJobSeekerDetails(supabase, user, told)
      if (told.trade_alert) await addTradeAlert(supabase, user, told)
    }

    // Done, so these answers can't come back after someone clears a field later.
    await supabase.auth.updateUser({ data: { signup_profile: null } })
  } catch (error) {
    // The answers stay in user metadata, and the next sign-in tries again.
    console.error('completeSignupProfile: could not save sign-up answers', error)
  }
}

/** Travel, pay and clearance live in their own table. */
async function addJobSeekerDetails(supabase, user, told) {
  const { data: existing, error: readError } = await supabase.from('job_seeker_profiles').select('user_id').eq('user_id', user.id).maybeSingle()
  if (readError) throw readError
  if (existing) return

  const { error } = await supabase.from('job_seeker_profiles').insert({
    user_id: user.id,
    email: user.email || text(told.email),
    first_name: text(told.first_name),
    last_name: text(told.last_name),
    phone: text(told.phone),
    location: text(told.location),
    classification: text(told.classification),
    willing_to_travel: text(told.willing_to_travel),
    industries: list(told.industries) ?? [],
    skills: list(told.skills) ?? [],
    years_experience: Number(told.years_experience) || 0,
    desired_rate: text(told.desired_rate),
    availability_date: text(told.availability_date),
    has_security_clearance: !!told.has_security_clearance,
    clearance_level: text(told.clearance_level),
    linkedin_url: text(told.linkedin_url),
    email_alerts: told.email_alerts !== false,
    sms_alerts: !!told.sms_alerts,
    two_factor_enabled: false,
  })
  if (error) throw error
}

/** The alert they asked for with "Email me new jobs in my trade". Someone who won't travel only hears about their own region. */
async function addTradeAlert(supabase, user, told) {
  const trade = text(told.specialization)
  if (!trade) return
  const { data: existing, error } = await supabase.from('job_alerts').select('id').eq('user_id', user.id).limit(1)
  if (error) throw error
  if (existing.length) return

  // This file comes with every page, so what is needed once is loaded once.
  const { tradeAlert } = await import('@/lib/seeker')
  const alert = tradeAlert(trade, told.willing_to_travel === 'no' ? text(told.location) : null)
  await request('/api/job-alerts', { body: { userId: user.id, ...alert } })
}
