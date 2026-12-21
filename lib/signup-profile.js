import { ensureProfileRow } from '@/lib/profile'

/**
 * Finish the profile writes that signup cannot do until the user has a session.
 * Email confirmation leaves the browser signed out, and employer_profiles
 * rejects inserts from the anon and authenticated roles.
 *
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {{ id: string, email?: string | null, user_metadata?: Record<string, any> }} user
 */
export async function completeSignupProfile(supabase, user) {
  if (!supabase || !user?.id) return

  const metadata = user.user_metadata || {}
  const accountType = metadata.account_type
  await ensureProfileRow(supabase, user, accountType)

  const pending = metadata.signup_profile
  if (!pending || typeof pending !== 'object') return

  if (accountType === 'employer') {
    const [firstName, ...rest] = String(pending.contact_name || '').trim().split(/\s+/)
    const { error } = await supabase
      .from('profiles')
      .update({
        email: user.email || pending.email || null,
        account_type: 'employer',
        first_name: firstName || null,
        last_name: rest.join(' ') || null,
        company_name: pending.company_name || null,
        phone: pending.phone || null,
        website: pending.website || null,
        linkedin_url: pending.linkedin_url || null,
        industries: Array.isArray(pending.industries) ? pending.industries : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id)

    if (error) {
      console.error('completeSignupProfile: employer profile update failed', error)
    }
    return
  }

  if (accountType === 'job_seeker') {
    const { data: existing, error: lookupError } = await supabase
      .from('job_seeker_profiles')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (lookupError) {
      console.error('completeSignupProfile: job seeker lookup failed', lookupError)
      return
    }
    if (existing) return

    const { error } = await supabase.from('job_seeker_profiles').insert({
      user_id: user.id,
      email: user.email || pending.email || null,
      first_name: pending.first_name || null,
      last_name: pending.last_name || null,
      phone: pending.phone || null,
      location: pending.location || null,
      classification: pending.classification || null,
      willing_to_travel: pending.willing_to_travel || null,
      industries: Array.isArray(pending.industries) ? pending.industries : [],
      skills: Array.isArray(pending.skills) ? pending.skills : [],
      years_experience: pending.years_experience || 0,
      desired_rate: pending.desired_rate || null,
      availability_date: pending.availability_date || null,
      has_security_clearance: !!pending.has_security_clearance,
      clearance_level: pending.clearance_level || null,
      linkedin_url: pending.linkedin_url || null,
      email_alerts: pending.email_alerts !== false,
      sms_alerts: !!pending.sms_alerts,
      two_factor_enabled: false,
    })

    if (error) {
      console.error('completeSignupProfile: job seeker profile insert failed', error)
    }
  }
}
