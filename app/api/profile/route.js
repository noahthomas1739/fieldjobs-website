import { checkAccount, createSupabaseRouteClient } from '@/lib/supabase-server'

// What people can change about themselves, by the name each page sends it under.
const text = {
  firstName: 'first_name', lastName: 'last_name', phone: 'phone', location: 'location',
  classification: 'classification', specialization: 'specialization', bio: 'bio',
  companyName: 'company_name', website: 'website', linkedinUrl: 'linkedin_url',
}
const lists = ['skills', 'industries']

export async function GET(request) {
  try {
    const supabase = await createSupabaseRouteClient()

    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    if (!userId) return Response.json({ error: 'User ID is required' }, { status: 400 })

    const denied = await checkAccount(supabase, userId)
    if (denied) return denied

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
    if (error) {
      console.error('Profile fetch error:', error)
      return Response.json({ error: 'Failed to load profile' }, { status: 500 })
    }

    return Response.json({ success: true, profile })
  } catch (error) {
    console.error('API Error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/** Saves only what was sent, so one form never blanks out what another one looks after. */
export async function PUT(request) {
  try {
    const { userId, ...changes } = (await request.json().catch(() => null)) ?? {}
    if (!userId) return Response.json({ error: 'User ID is required' }, { status: 400 })

    const supabase = await createSupabaseRouteClient()
    const denied = await checkAccount(supabase, userId)
    if (denied) return denied

    const row = {}
    for (const [key, column] of Object.entries(text)) {
      if (typeof changes[key] === 'string') row[column] = changes[key].trim()
    }
    for (const key of lists) {
      if (Array.isArray(changes[key])) row[key] = [...new Set(changes[key].filter((item) => typeof item === 'string').map((item) => item.trim()).filter(Boolean))]
    }
    if (row.company_name === '') return Response.json({ error: 'Enter your company’s name' }, { status: 400 })

    const { data: profile, error } = await supabase
      .from('profiles')
      .update({ ...row, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select()
      .single()
    if (error) {
      console.error('Profile update error:', error)
      return Response.json({ error: 'Failed to update profile' }, { status: 500 })
    }

    return Response.json({ success: true, profile, message: 'Profile updated successfully' })
  } catch (error) {
    console.error('API Error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
