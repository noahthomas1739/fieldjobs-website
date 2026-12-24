import { endPosts } from '@/lib/post-end'
import { scheduled } from '@/lib/schedule'
import { createSupabaseAdminClient } from '@/lib/supabase-server'

/** Takes down free posts after their 90 days. */
export const POST = scheduled(async () => ({ ended: await endPosts(createSupabaseAdminClient(), 'free') }))
