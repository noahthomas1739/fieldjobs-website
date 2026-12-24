-- Close the subscription_status_view finding from Supabase's security advisor
-- (2026-12-24, level ERROR: security_definer_view).
--
-- The view was created without security_invoker, so it ran with its owner's
-- (postgres) rights and skipped row level security on public.subscriptions.
-- anon and authenticated also held full grants on it, so anyone with the
-- public anon key could read every subscriber's plan, credits, billing dates
-- and Stripe customer/subscription IDs.
--
-- Nothing in the app reads this view (checked on main at 68c7f60): it is an
-- admin/debug view from the subscription sync work. Signed-in users read their
-- own plan from public.subscriptions, where RLS already limits them to their
-- own row. So the view becomes service-role only:
--   1. security_invoker = on: any caller is held to the RLS of the tables it reads.
--   2. anon and authenticated lose every grant on it (fails closed).
-- The view's definition is not changed. The service role bypasses RLS, so its
-- results are unchanged.
--
-- Rollback: supabase/rollbacks/20261224000000_lock_subscription_status_view.down.sql
-- Test:     supabase/tests/subscription_status_view.sql

begin;

alter view public.subscription_status_view set (security_invoker = on);

revoke all on public.subscription_status_view from anon, authenticated;
grant select on public.subscription_status_view to service_role;

commit;
