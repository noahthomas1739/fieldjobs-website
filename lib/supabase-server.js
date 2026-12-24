import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

export async function createSupabaseRouteClient() {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(cookiesToSet) {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options)
          }
        },
      },
    },
  )
}

// Public data for pages that are shared between visitors, so it carries no session.
export function createSupabaseAnonClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

// Service-role operations must never inherit a visitor's session cookies.
export function createSupabaseAdminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export async function isEmployerAccount(supabase, user) {
  if (!user?.id) return false

  const isEmployerFromMetadata =
    user.user_metadata?.account_type === 'employer' ||
    user.app_metadata?.account_type === 'employer' ||
    user.user_metadata?.accountType === 'employer'

  if (isEmployerFromMetadata) {
    return true
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('account_type')
    .eq('id', user.id)
    .single()

  return profile?.account_type === 'employer'
}

// IDs from forms and query strings identify a resource, never the caller.
export async function checkAccount(supabase, accountId) {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) return Response.json({ error: 'Sign in required' }, { status: 401 })
  if (user.id !== accountId) return Response.json({ error: 'Access denied' }, { status: 403 })
  return null
}
