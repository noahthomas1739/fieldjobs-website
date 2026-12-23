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
    const answers = {
      email: user.email || pending.email,
      first_name: firstName,
      last_name: rest.join(' '),
      company_name: pending.company_name,
      phone: pending.phone,
      website: pending.website,
      linkedin_url: pending.linkedin_url,
      industries: pending.industries,
    }

    const { data: saved, error: readError } = await supabase
      .from('profiles')
      .select(Object.keys(answers).join(', '))
      .eq('id', user.id)
      .maybeSingle()
    if (readError || !saved) {
      console.error('completeSignupProfile: employer profile lookup failed', readError)
      return
    }

    // This runs at every sign-in, so only fill in blanks. Anything edited since signup stays as it is.
    // A new profile can be named "Job Seeker" when it was created without a name.
    if (saved.first_name === 'Job' && saved.last_name === 'Seeker') saved.first_name = saved.last_name = null
    const isBlank = (value) => !value || value.length === 0
    const missing = Object.fromEntries(
      Object.entries(answers).filter(([key, value]) => isBlank(saved[key]) && !isBlank(value))
    )

    const { error } = await supabase
      .from('profiles')
      .update({ ...missing, account_type: 'employer', updated_at: new Date().toISOString() })
      .eq('id', user.id)
    if (error) {
      console.error('completeSignupProfile: employer profile update failed', error)
      return
    }

    // The answers are saved, so a field cleared later stays cleared.
    await supabase.auth.updateUser({ data: { signup_profile: null } })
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
