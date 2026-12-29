-- Rollback for supabase/migrations/20261224000100_lock_automation_tables.sql.
-- Restores the pre-migration state: open FOR ALL TO public policies, full
-- anon/authenticated grants and SECURITY DEFINER summary views. This reopens
-- leads, email_log and the rest to the public anon key. Use it only to recover
-- from an outage, then fix forward. Not under migrations/ so it never runs automatically.

begin;

drop policy if exists "Read active listings" on public.aggregated_jobs;

create policy "Service role has full access to aggregated_jobs" on public.aggregated_jobs for all to public using (true) with check (true);
create policy "Service role has full access to automation_runs" on public.automation_runs for all to public using (true) with check (true);
create policy "Service role has full access to email_log" on public.email_log for all to public using (true) with check (true);
create policy "Service role has full access to email_service_usage" on public.email_service_usage for all to public using (true) with check (true);
create policy "Service role has full access to leads" on public.leads for all to public using (true) with check (true);

grant all on public.aggregated_jobs, public.automation_runs, public.email_log, public.email_service_usage, public.leads to anon, authenticated;

alter view public.daily_email_stats reset (security_invoker);
alter view public.lead_funnel reset (security_invoker);
alter view public.jobs_by_source reset (security_invoker);
grant all on public.daily_email_stats, public.lead_funnel, public.jobs_by_source to anon, authenticated;

commit;
