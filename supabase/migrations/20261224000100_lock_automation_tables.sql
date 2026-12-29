-- Close the five open automation tables found on 2026-12-24.
--
-- Production still had the old "Service role has full access to <table>"
-- policies on aggregated_jobs, automation_runs, email_log, email_service_usage
-- and leads. They are written FOR ALL TO public USING (true), so they apply to
-- every role, not just the service role: anyone with the public anon key could
-- read and edit every lead's contact details, the outreach email log (with
-- click tokens), job listings and the automation run history.
-- scripts/database-setup.sql already drops them, so production had drifted.
--
-- The service role bypasses RLS and needs no policy. Every reader and writer of
-- these tables uses the service role (scripts/*.js, app/api/email-click,
-- /api/admin/leads-stats via scripts/lead-gen-health.js), except two reads of
-- aggregated_jobs with the anon/session client: public job listings in
-- app/api/jobs and external job lookups in app/api/applications. Those keep a
-- read-only policy for active listings, matching scripts/database-setup.sql.
--
-- The three SECURITY DEFINER summary views over these tables (daily_email_stats,
-- lead_funnel, jobs_by_source) are not read by the app; they become caller-rights
-- and service-role only so they cannot reopen the tables.
--
-- Applied to production on 2026-12-29 as migration lock_automation_tables.
--
-- Rollback: supabase/rollbacks/20261224000100_lock_automation_tables.down.sql
-- Test:     supabase/tests/automation_tables.sql

begin;

drop policy if exists "Service role has full access to aggregated_jobs" on public.aggregated_jobs;
drop policy if exists "Service role has full access to automation_runs" on public.automation_runs;
drop policy if exists "Service role has full access to email_log" on public.email_log;
drop policy if exists "Service role has full access to email_service_usage" on public.email_service_usage;
drop policy if exists "Service role has full access to leads" on public.leads;

alter table public.aggregated_jobs enable row level security;
alter table public.automation_runs enable row level security;
alter table public.email_log enable row level security;
alter table public.email_service_usage enable row level security;
alter table public.leads enable row level security;

-- Public job listings: read active rows only, no writes.
drop policy if exists "Read active listings" on public.aggregated_jobs;
create policy "Read active listings"
  on public.aggregated_jobs for select to anon, authenticated
  using (is_active);

revoke all on public.aggregated_jobs from anon, authenticated;
grant select on public.aggregated_jobs to anon, authenticated;

-- Automation-only tables: no client access at all.
revoke all on public.automation_runs from anon, authenticated;
revoke all on public.email_log from anon, authenticated;
revoke all on public.email_service_usage from anon, authenticated;
revoke all on public.leads from anon, authenticated;

-- Summary views: caller rights, service role only.
alter view public.daily_email_stats set (security_invoker = on);
alter view public.lead_funnel set (security_invoker = on);
alter view public.jobs_by_source set (security_invoker = on);
revoke all on public.daily_email_stats, public.lead_funnel, public.jobs_by_source from anon, authenticated;
grant select on public.daily_email_stats, public.lead_funnel, public.jobs_by_source to service_role;

commit;
