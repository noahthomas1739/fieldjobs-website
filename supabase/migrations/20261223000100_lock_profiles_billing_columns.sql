-- profiles holds both user-editable fields and billing/privilege state. The
-- "Users can update own profile" policy is row-level only, so any signed-in user
-- could PATCH their own row with the anon-key client and set resume_credits,
-- stripe_customer_id (pointing it at someone else's Stripe customer) or
-- has_used_free_job. Column-level privileges close that: signed-in clients may
-- write only the columns below, and the service role (which the server already
-- uses for billing writes) keeps full access.
--
-- Locked (service role only): resume_credits, stripe_customer_id, has_used_free_job.
-- Never client-writable: created_at on update, and id on update.
-- New columns added to profiles later are NOT client-writable until granted here.
--
-- Rollback: supabase/rollbacks/20261223000100_lock_profiles_billing_columns.down.sql
-- Rollout notes: docs/rls-rollout.md

begin;

-- anon never needs to write profiles. SELECT is left alone: /api/health reads
-- profiles with the anon key before login and relies on RLS returning no rows.
revoke insert, update, delete, truncate on public.profiles from anon;

revoke insert, update on public.profiles from authenticated;

grant insert (
  id, account_type, first_name, last_name, company_name, phone, location,
  classification, travel_preference, industries, website, created_at, updated_at,
  email, bio, skills, resume_url, portfolio_url, linkedin_url, available_for_work,
  specialization
) on public.profiles to authenticated;

grant update (
  account_type, first_name, last_name, company_name, phone, location,
  classification, travel_preference, industries, website, updated_at,
  email, bio, skills, resume_url, portfolio_url, linkedin_url, available_for_work,
  specialization
) on public.profiles to authenticated;

commit;
