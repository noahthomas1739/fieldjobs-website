/** The part of a job seeker's profile that a résumé credit unlocks. */
export function contactDetails(profile) {
  return {
    first_name: profile.first_name,
    last_name: profile.last_name,
    email: profile.email,
    phone: profile.phone
  }
}
