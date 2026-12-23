import { createSupabaseAdminClient, createSupabaseRouteClient } from './supabase-server'

const inHouse = new Set(['in-house', 'full time', 'full-time', 'fulltime', 'permanent', 'employee', 'staff'])
const projectHire = new Set([
  'project-hire', 'contract', 'contractor', 'freelance', 'project', 'temp', 'temporary', 'part time', 'part-time',
])

export function normalizeJobType(value, fallback = 'project-hire') {
  const type = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (inHouse.has(type)) return 'in-house'
  if (projectHire.has(type)) return 'project-hire'
  return fallback
}

export async function deleteJob(jobId, employerId) {
  if (!jobId) return Response.json({ error: 'Job ID is required' }, { status: 400 })
  const supabase = await createSupabaseRouteClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Sign in required' }, { status: 401 })
  if (employerId && user.id !== employerId) {
    return Response.json({ error: 'Access denied' }, { status: 403 })
  }

  // Also for a post that has ended, which visitors can't read.
  const { data, error } = await createSupabaseAdminClient()
    .from('jobs')
    .update({ active: false, status: 'deleted', deactivated_date: new Date().toISOString() })
    .eq('id', jobId)
    .eq('employer_id', user.id)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('Job deletion failed:', error)
    return Response.json({ error: 'Failed to delete job' }, { status: 500 })
  }
  if (!data) return Response.json({ error: 'Job not found' }, { status: 404 })
  return Response.json({ success: true })
}
