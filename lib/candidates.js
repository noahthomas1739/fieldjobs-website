import { skillList } from './seeker'
import { createSupabaseAdminClient } from './supabase-server'

/** What a résumé credit buys. Never send these for someone who is still locked. */
export function contactDetails(profile) {
  return { first_name: profile.first_name, last_name: profile.last_name, email: profile.email, phone: profile.phone }
}

/** A search result as an employer may see it: contact details only once unlocked. */
export function toCandidate(profile, unlocked) {
  return {
    id: profile.id,
    first_name: profile.first_name,
    last_initial: profile.last_name?.trim()?.[0]?.toUpperCase() || '',
    title: profile.title || profile.specialization || '',
    specialization: profile.specialization || '',
    classification: profile.classification || '',
    location: profile.location || '',
    summary: profile.summary || profile.bio || '',
    skills: skillList(profile.skills),
    updated_at: profile.updated_at,
    contact: unlocked ? contactDetails(profile) : null,
  }
}

/** The people this employer has already spent a credit on, or only those among `profileIds`. */
export async function unlockedProfileIds(employerId, profileIds) {
  if (profileIds && !profileIds.length) return new Set()
  let query = createSupabaseAdminClient().from('profile_unlocks').select('job_seeker_id').eq('employer_id', employerId)
  if (profileIds) query = query.in('job_seeker_id', profileIds)
  const { data, error } = await query
  // If this can't be read, everyone stays locked rather than being shown by accident.
  if (error) console.error('Unlocked profiles could not be read:', error)
  return new Set((data || []).map((row) => row.job_seeker_id))
}
