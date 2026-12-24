'use client'

import type { User } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { toast } from '@/components/ui/Toast'
import { forgetPerson } from '@/lib/memory'
import { completeSignupProfile } from '@/lib/signup-profile'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'

type AuthState = {
  user: User | null
  loading: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const supabase = createSupabaseBrowserClient()
    let signedIn: string | undefined
    // INITIAL_SESSION supplies the initial user through the same listener as later changes.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      if (signedIn && signedIn !== session?.user.id) forgetPerson()
      signedIn = session?.user.id
      setUser(session?.user ?? null)
      setLoading(false)
      // Confirmation links can land anywhere on the site. Supabase can't be called from inside this listener, so this waits a beat.
      if (session?.user.user_metadata?.signup_profile) setTimeout(() => void completeSignupProfile(supabase, session.user))
    })
    return () => subscription.unsubscribe()
  }, [])

  async function signOut() {
    const { error } = await createSupabaseBrowserClient().auth.signOut()
    if (error) {
      toast('You’re still logged in', { tone: 'error', detail: 'We couldn’t reach the server to log you out. Try again in a moment.' })
      return
    }
    router.push('/auth/login')
    toast('You’re logged out', { tone: 'info' })
  }

  return <AuthContext.Provider value={{ user, loading, signOut }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth requires an AuthProvider')
  return auth
}
