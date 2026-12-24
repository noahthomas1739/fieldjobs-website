-- Rollback for supabase/migrations/20261224000000_lock_subscription_status_view.sql.
-- Restores the pre-migration state: SECURITY DEFINER behaviour and full
-- anon/authenticated grants. This reopens the leak of every subscriber's
-- billing data. Use it only to recover from an outage, then fix forward.
-- Not under migrations/ so it never runs automatically.

begin;

alter view public.subscription_status_view reset (security_invoker);
grant all on public.subscription_status_view to anon, authenticated;

commit;
