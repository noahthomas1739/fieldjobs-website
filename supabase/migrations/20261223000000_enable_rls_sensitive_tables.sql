-- Close the open-table findings from the 2026-12-23 Supabase audit.
--
-- 1. RLS was disabled on job_seeker_profiles, credit_balances,
--    job_feature_purchases, user_subscriptions and upgrade_prompts, so anyone
--    with the public anon key could read and edit them.
-- 2. profiles accepted INSERTs from anon (`auth.uid() IS NULL`).
--
-- The Next.js server writes billing data with the service role key, which
-- bypasses RLS. Browser and session-cookie clients only ever need to read their
-- own rows, plus the narrow self-service writes granted below.
--
-- Rollback: supabase/rollbacks/20261223000000_enable_rls_sensitive_tables.down.sql
-- Rollout notes: docs/rls-rollout.md

begin;

-- ---------------------------------------------------------------------------
-- job_seeker_profiles: owner-only read/insert/update.
-- The existing "Employers can view job seeker profiles" policy is `USING (true)`
-- for every role. It was inert while RLS was off and would expose every seeker
-- to anon the moment RLS turns on, so it is dropped. Employer-facing seeker
-- data must go through a service-role route that applies its own rules.
-- ---------------------------------------------------------------------------
alter table public.job_seeker_profiles enable row level security;

drop policy if exists "Employers can view job seeker profiles" on public.job_seeker_profiles;
drop policy if exists "Users can manage their own profile" on public.job_seeker_profiles;
drop policy if exists "Job seekers can view own profile" on public.job_seeker_profiles;
drop policy if exists "Job seekers can insert own profile" on public.job_seeker_profiles;
drop policy if exists "Job seekers can update own profile" on public.job_seeker_profiles;

create policy "Job seekers can view own profile"
  on public.job_seeker_profiles for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Job seekers can insert own profile"
  on public.job_seeker_profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Job seekers can update own profile"
  on public.job_seeker_profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.job_seeker_profiles from anon;
revoke delete, truncate, references, trigger on public.job_seeker_profiles from authenticated;

-- ---------------------------------------------------------------------------
-- credit_balances, job_feature_purchases, user_subscriptions: billing state.
-- Owners may read their own rows. Only the service role writes.
-- ---------------------------------------------------------------------------
alter table public.credit_balances enable row level security;
alter table public.job_feature_purchases enable row level security;
alter table public.user_subscriptions enable row level security;

drop policy if exists "Users can view own credit balance" on public.credit_balances;
create policy "Users can view own credit balance"
  on public.credit_balances for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can view own feature purchases" on public.job_feature_purchases;
create policy "Users can view own feature purchases"
  on public.job_feature_purchases for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can view own subscriptions" on public.user_subscriptions;
create policy "Users can view own subscriptions"
  on public.user_subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.credit_balances from anon, authenticated;
revoke all on public.job_feature_purchases from anon, authenticated;
revoke all on public.user_subscriptions from anon, authenticated;
grant select on public.credit_balances to authenticated;
grant select on public.job_feature_purchases to authenticated;
grant select on public.user_subscriptions to authenticated;

-- ---------------------------------------------------------------------------
-- upgrade_prompts: the server creates prompts (for the employer, triggered by a
-- seeker's application) with the service role. Employers read their own prompts
-- and mark them shown; nothing else is writable from a session.
-- ---------------------------------------------------------------------------
alter table public.upgrade_prompts enable row level security;

drop policy if exists "Users can view own upgrade prompts" on public.upgrade_prompts;
create policy "Users can view own upgrade prompts"
  on public.upgrade_prompts for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can update own upgrade prompts" on public.upgrade_prompts;
create policy "Users can update own upgrade prompts"
  on public.upgrade_prompts for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.upgrade_prompts from anon, authenticated;
grant select on public.upgrade_prompts to authenticated;
grant update (shown_at, action_taken) on public.upgrade_prompts to authenticated;

-- ---------------------------------------------------------------------------
-- profiles: a signed-in user may create only their own row.
-- The on_auth_user_created trigger (handle_new_user) is SECURITY DEFINER and
-- owned by postgres, so it bypasses RLS and does not need the anon clause. The
-- app's ensureProfileRow/completeSignupProfile helpers always run with a session.
-- ---------------------------------------------------------------------------
drop policy if exists "Allow profile creation during user signup" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

commit;
