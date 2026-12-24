-- Self-contained check of supabase/migrations/20261224000000_lock_subscription_status_view.sql
-- on a scratch Postgres 15+ database (never run this against Supabase). From the repo root:
--   createdb view_test
--   psql -v ON_ERROR_STOP=1 -q -f supabase/tests/subscription_status_view.sql view_test
--   dropdb view_test
-- It rebuilds public.subscriptions and subscription_status_view in their audited
-- pre-migration state (RLS policies and grants copied from production on
-- 2026-12-24), shows the leak, applies the migration and asserts per role, then
-- applies the rollback and asserts the old behaviour is back.

do $$ begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;

create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(), user_id uuid,
  stripe_customer_id text, stripe_subscription_id text, plan_type text, status text,
  active_jobs_limit int, credits int, current_period_start timestamptz, current_period_end timestamptz,
  cancelled_at timestamptz, created_at timestamptz default now(), updated_at timestamptz default now()
);
alter table public.subscriptions enable row level security;
create policy "Allow service role full access to subscriptions" on public.subscriptions for all to service_role using (true) with check (true);
create policy "Users can view own subscription" on public.subscriptions for select to authenticated using (auth.uid() = user_id);
create policy "Users can insert own subscription" on public.subscriptions for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can update own subscription" on public.subscriptions for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Live definition, created by the owner without security_invoker.
create view public.subscription_status_view as
select user_id, stripe_customer_id, stripe_subscription_id, plan_type, status, active_jobs_limit, credits,
  current_period_start, current_period_end, cancelled_at, created_at, updated_at,
  case when status = 'active' and cancelled_at is not null then 'STALE_ACTIVE'
       when status = 'cancelled' and cancelled_at is null then 'MISSING_CANCEL_DATE'
       else 'OK' end as data_consistency_status,
  (select count(*) - 1 from public.subscriptions s2 where s2.user_id = s.user_id and s2.status = 'active') as other_active_count
from public.subscriptions s
where status = any (array['active','cancelled'])
order by user_id, created_at desc;

grant all on public.subscriptions to anon, authenticated, service_role;
grant all on public.subscription_status_view to anon, authenticated, service_role;

insert into public.subscriptions (user_id, stripe_customer_id, plan_type, status) values
  ('11111111-1111-1111-1111-111111111111','cus_A','growth','active'),
  ('22222222-2222-2222-2222-222222222222','cus_B','professional','active');

create temp table results (name text, ok boolean);
grant all on results to anon, authenticated, service_role;

create or replace function pg_temp.expect(label text, role_name text, uid text, stmt text, expected text) returns void language plpgsql as $$
declare n bigint; outcome text;
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid,''), true);
  execute format('set local role %I', role_name);
  begin
    execute stmt;
    get diagnostics n = row_count;
    outcome := 'rows:' || n;
  exception when insufficient_privilege or others then
    outcome := 'denied';
  end;
  reset role;
  insert into results values (label || ' [' || outcome || ' expected ' || expected || ']', outcome = expected);
end $$;
grant execute on function pg_temp.expect(text,text,text,text,text) to public;

-- Before: the leak.
do $t$ begin
  perform pg_temp.expect('before: anon reads every subscription','anon',null,'select * from public.subscription_status_view','rows:2');
  perform pg_temp.expect('before: A reads B''s row','authenticated','11111111-1111-1111-1111-111111111111','select * from public.subscription_status_view','rows:2');
end $t$;

\ir ../migrations/20261224000000_lock_subscription_status_view.sql

do $t$
declare a text := '11111111-1111-1111-1111-111111111111';
begin
  perform pg_temp.expect('anon select view','anon',null,'select * from public.subscription_status_view','denied');
  perform pg_temp.expect('A select view','authenticated',a,'select * from public.subscription_status_view','denied');
  perform pg_temp.expect('service_role select view','service_role',null,'select * from public.subscription_status_view','rows:2');
  -- The app's own path is unchanged: a signed-in user still reads only their own subscription row.
  perform pg_temp.expect('A select subscriptions','authenticated',a,'select * from public.subscriptions','rows:1');
  perform pg_temp.expect('anon select subscriptions','anon',null,'select * from public.subscriptions','rows:0');
end $t$;

select 'security_invoker set' as check, (select reloptions from pg_class where oid = 'public.subscription_status_view'::regclass) as reloptions;

\ir ../rollbacks/20261224000000_lock_subscription_status_view.down.sql

do $t$ begin
  perform pg_temp.expect('rollback: anon reads every subscription again','anon',null,'select * from public.subscription_status_view','rows:2');
end $t$;

select name, ok from results order by ok, name;
do $$ begin
  if exists (select from results where not ok) then raise exception 'subscription_status_view test failures, see above'; end if;
end $$;
