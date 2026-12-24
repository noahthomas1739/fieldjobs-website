import { endPosts } from '@/lib/post-end'
import { scheduled } from '@/lib/schedule'
import { createSupabaseAdminClient } from '@/lib/supabase-server'

/** Takes down paid posts after their 60 days. */
export const POST = scheduled(async () => ({ ended: await endPosts(createSupabaseAdminClient(), 'paid') }))
