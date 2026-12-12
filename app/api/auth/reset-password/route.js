import { NextResponse } from 'next/server'
import { createSupabaseRouteClient } from '@/lib/supabase-server'

export async function POST(request) {
  const { password, token, type, code } = (await request.json().catch(() => null)) ?? {}
  if (typeof password !== 'string' || password.length < 6) {
    return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
  }

  const tokenHash = type === 'recovery' && typeof token === 'string' && token.trim()
  if (!tokenHash && !(typeof code === 'string' && code.trim())) {
    return NextResponse.json({ error: 'Missing reset parameters' }, { status: 400 })
  }

  try {
    const supabase = await createSupabaseRouteClient()
    const { data, error } = tokenHash
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
      : await supabase.auth.exchangeCodeForSession(code)

    if (error || !data.session) {
      return NextResponse.json({ error: 'Invalid or expired reset link' }, { status: 401 })
    }

    const { error: updateError } = await supabase.auth.updateUser({ password })
    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 })
    }

    await supabase.auth.signOut()
    return NextResponse.json({ message: 'Password updated successfully' })
  } catch (error) {
    console.error('Password reset failed:', error)
    return NextResponse.json({ error: 'Server error occurred' }, { status: 500 })
  }
}
