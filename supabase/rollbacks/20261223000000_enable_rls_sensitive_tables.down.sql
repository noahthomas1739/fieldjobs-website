-- Rollback for supabase/migrations/20261223000000_enable_rls_sensitive_tables.sql.
-- Restores the pre-migration state: RLS off, full anon/authenticated grants and
-- the original profiles / job_seeker_profiles policies. This reopens the
-- vulnerability. Use it only to recover from an outage, then fix forward.
-- Not under migrations/ so it never runs automatically.

begin;

-- profiles: original (anon-insertable) policy
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Allow profile creation during user signup"
  on public.profiles for insert to public
  with check (auth.uid() = id or auth.uid() is null);

-- job_seeker_profiles
drop policy if exists "Job seekers can view own profile" on public.job_seeker_profiles;
drop policy if exists "Job seekers can insert own profile" on public.job_seeker_profiles;
drop policy if exists "Job seekers can update own profile" on public.job_seeker_profiles;
create policy "Employers can view job seeker profiles"
  on public.job_seeker_profiles for select to public using (true);
create policy "Users can manage their own profile"
  on public.job_seeker_profiles for all to public using (auth.uid() = user_id);
alter table public.job_seeker_profiles disable row level security;
grant all on public.job_seeker_profiles to anon, authenticated;

-- credit_balances
drop policy if exists "Users can view own credit balance" on public.credit_balances;
alter table public.credit_balances disable row level security;
grant all on public.credit_balances to anon, authenticated;

-- job_feature_purchases
drop policy if exists "Users can view own feature purchases" on public.job_feature_purchases;
alter table public.job_feature_purchases disable row level security;
grant all on public.job_feature_purchases to anon, authenticated;

-- user_subscriptions
drop policy if exists "Users can view own subscriptions" on public.user_subscriptions;
alter table public.user_subscriptions disable row level security;
grant all on public.user_subscriptions to anon, authenticated;

-- upgrade_prompts
drop policy if exists "Users can view own upgrade prompts" on public.upgrade_prompts;
drop policy if exists "Users can update own upgrade prompts" on public.upgrade_prompts;
alter table public.upgrade_prompts disable row level security;
grant all on public.upgrade_prompts to anon, authenticated;

commit;
