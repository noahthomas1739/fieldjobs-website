-- Rollback for supabase/migrations/20261223000100_lock_profiles_billing_columns.sql.
-- Restores the table-level INSERT/UPDATE grants, which lets any signed-in user
-- edit resume_credits, stripe_customer_id and has_used_free_job on their own row
-- again. Use it only to recover from an outage, then fix forward.
-- Not under migrations/ so it never runs automatically.

begin;

grant insert, update, delete, truncate on public.profiles to anon;
grant insert, update on public.profiles to authenticated;

commit;
