-- Live Apply on imported listings (POST /api/applications isExternal:true)
-- inserts into external_job_interests. The table is in
-- scripts/database-setup.sql and the API, but was never created on production,
-- so seekers get 500.
--
-- Session clients (anon key + cookies) insert and read their own rows.
-- Anon has no table grants and no policies. Authenticated may SELECT/INSERT
-- only their own user_id. No UPDATE/DELETE from a session.
--
-- Rollback: supabase/rollbacks/20261228000000_create_external_job_interests.down.sql

begin;

create table if not exists public.external_job_interests (
  id uuid default gen_random_uuid() primary key,
  external_job_id uuid not null,
  user_id uuid not null,
  first_name varchar(100),
  last_name varchar(100),
  email varchar(200) not null,
  phone varchar(50),
  classification varchar(100),
  job_title varchar(200),
  company varchar(200),
  external_url text,
  source varchar(50),
  created_at timestamptz default now(),
  constraint external_job_interests_unique unique (external_job_id, user_id)
);

create index if not exists idx_external_interests_user
  on public.external_job_interests (user_id);
create index if not exists idx_external_interests_job
  on public.external_job_interests (external_job_id);
create index if not exists idx_external_interests_created
  on public.external_job_interests (created_at desc);

comment on table public.external_job_interests is
  'Job-seeker interest in aggregated (imported) listings; one row per user per listing';

alter table public.external_job_interests enable row level security;

drop policy if exists "Service role has full access to external_job_interests"
  on public.external_job_interests;
drop policy if exists "Users can insert own external job interests"
  on public.external_job_interests;
drop policy if exists "Users can view own external job interests"
  on public.external_job_interests;

create policy "Users can insert own external job interests"
  on public.external_job_interests for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can view own external job interests"
  on public.external_job_interests for select to authenticated
  using ((select auth.uid()) = user_id);

-- Default privileges on this project still GRANT ALL to anon. Strip that so
-- the table is not world-writable even if a policy is added later.
revoke all on table public.external_job_interests from anon, authenticated, public;
grant select, insert on table public.external_job_interests to authenticated;
grant all on table public.external_job_interests to service_role;

notify pgrst, 'reload schema';

commit;
