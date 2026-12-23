-- Self-contained check of 20261223000000_enable_rls_sensitive_tables.sql on a
-- scratch Postgres database (never run this against Supabase). From the repo root:
--   createdb rls_test
--   psql -v ON_ERROR_STOP=1 -q -f supabase/tests/rls_sensitive_tables.sql rls_test
--   dropdb rls_test
-- It builds minimal copies of the affected tables in their audited pre-migration
-- state, applies the migration, and asserts behaviour per role. It then applies
-- the rollback and asserts the old behaviour is back. The migration commits its
-- own transaction, so use a throwaway database.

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

create table public.profiles (id uuid primary key, email text, account_type text);
create table public.job_seeker_profiles (id uuid primary key default gen_random_uuid(), user_id uuid, email text, first_name text);
create table public.credit_balances (id uuid primary key default gen_random_uuid(), user_id uuid not null, monthly_credits int default 0, purchased_credits int default 0);
create table public.job_feature_purchases (id serial primary key, user_id uuid, feature_type varchar not null, stripe_session_id varchar);
create table public.user_subscriptions (id serial primary key, user_id uuid, plan_type varchar not null, status varchar default 'active');
create table public.upgrade_prompts (id uuid primary key default gen_random_uuid(), user_id uuid, prompt_type varchar not null, shown_at timestamp, action_taken varchar);

grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;

alter table public.profiles enable row level security;
create policy "Users can view own profile" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "Allow profile creation during user signup" on public.profiles for insert to public with check (auth.uid() = id or auth.uid() is null);
create policy "Employers can view job seeker profiles" on public.job_seeker_profiles for select to public using (true);
create policy "Users can manage their own profile" on public.job_seeker_profiles for all to public using (auth.uid() = user_id);

-- Rows owned by two different users.
insert into public.profiles values ('11111111-1111-1111-1111-111111111111','a@x.test','employer'),('22222222-2222-2222-2222-222222222222','b@x.test','job_seeker');
insert into public.job_seeker_profiles (user_id,email) values ('11111111-1111-1111-1111-111111111111','a@x.test'),('22222222-2222-2222-2222-222222222222','b@x.test');
insert into public.credit_balances (user_id,monthly_credits) values ('11111111-1111-1111-1111-111111111111',5),('22222222-2222-2222-2222-222222222222',7);
insert into public.job_feature_purchases (user_id,feature_type) values ('11111111-1111-1111-1111-111111111111','featured'),('22222222-2222-2222-2222-222222222222','urgent');
insert into public.user_subscriptions (user_id,plan_type) values ('11111111-1111-1111-1111-111111111111','growth'),('22222222-2222-2222-2222-222222222222','professional');
insert into public.upgrade_prompts (user_id,prompt_type) values ('11111111-1111-1111-1111-111111111111','first_application'),('22222222-2222-2222-2222-222222222222','first_application');

create temp table results (name text, ok boolean);
grant all on results to anon, authenticated, service_role;

-- run_as(role, uid, sql, expect): expect = 'rows:N' | 'denied' | 'ok'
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

\ir ../migrations/20261223000000_enable_rls_sensitive_tables.sql

do $t$
declare
  a text := '11111111-1111-1111-1111-111111111111';
  b text := '22222222-2222-2222-2222-222222222222';
begin
  -- anon: nothing on any table
  perform pg_temp.expect('anon select credit_balances','anon',null,'select * from public.credit_balances','denied');
  perform pg_temp.expect('anon update credit_balances','anon',null,'update public.credit_balances set purchased_credits = 9999','denied');
  perform pg_temp.expect('anon select job_seeker_profiles','anon',null,'select * from public.job_seeker_profiles','denied');
  perform pg_temp.expect('anon select user_subscriptions','anon',null,'select * from public.user_subscriptions','denied');
  perform pg_temp.expect('anon insert user_subscriptions','anon',null,$$insert into public.user_subscriptions (user_id,plan_type) values (null,'enterprise')$$,'denied');
  perform pg_temp.expect('anon select job_feature_purchases','anon',null,'select * from public.job_feature_purchases','denied');
  perform pg_temp.expect('anon select upgrade_prompts','anon',null,'select * from public.upgrade_prompts','denied');
  perform pg_temp.expect('anon insert profiles','anon',null,$$insert into public.profiles values (gen_random_uuid(),'spoof@x.test','employer')$$,'denied');

  -- authenticated user A: own rows only, no billing writes
  perform pg_temp.expect('A select own credit_balances','authenticated',a,'select * from public.credit_balances','rows:1');
  perform pg_temp.expect('A select where user_id=B credit_balances','authenticated',a,format('select * from public.credit_balances where user_id = %L',b),'rows:0');
  perform pg_temp.expect('A update own credit_balances','authenticated',a,format('update public.credit_balances set purchased_credits = 9999 where user_id = %L',a),'denied');
  perform pg_temp.expect('A insert credit_balances','authenticated',a,format('insert into public.credit_balances (user_id,purchased_credits) values (%L,9999)',a),'denied');
  perform pg_temp.expect('A delete credit_balances','authenticated',a,'delete from public.credit_balances','denied');
  perform pg_temp.expect('A select own job_feature_purchases','authenticated',a,'select * from public.job_feature_purchases','rows:1');
  perform pg_temp.expect('A insert job_feature_purchases','authenticated',a,format('insert into public.job_feature_purchases (user_id,feature_type) values (%L,%L)',a,'featured'),'denied');
  perform pg_temp.expect('A select own user_subscriptions','authenticated',a,'select * from public.user_subscriptions','rows:1');
  perform pg_temp.expect('A update user_subscriptions','authenticated',a,format('update public.user_subscriptions set plan_type = %L',  'enterprise'),'denied');
  perform pg_temp.expect('A select own upgrade_prompts','authenticated',a,'select * from public.upgrade_prompts','rows:1');
  perform pg_temp.expect('A mark own prompt shown','authenticated',a,format('update public.upgrade_prompts set shown_at = now(), action_taken = %L where user_id = %L','shown',a),'rows:1');
  perform pg_temp.expect('A mark B prompt shown','authenticated',a,format('update public.upgrade_prompts set shown_at = now() where user_id = %L',b),'rows:0');
  perform pg_temp.expect('A reassign prompt user_id','authenticated',a,format('update public.upgrade_prompts set user_id = %L where user_id = %L',b,a),'denied');
  perform pg_temp.expect('A insert upgrade_prompts','authenticated',a,format('insert into public.upgrade_prompts (user_id,prompt_type) values (%L,%L)',a,'x'),'denied');
  perform pg_temp.expect('A select seekers (only own)','authenticated',a,'select * from public.job_seeker_profiles','rows:1');
  perform pg_temp.expect('A insert own seeker profile','authenticated',a,format('insert into public.job_seeker_profiles (user_id,email) values (%L,%L)',a,'a2@x.test'),'rows:1');
  perform pg_temp.expect('A insert seeker profile for B','authenticated',a,format('insert into public.job_seeker_profiles (user_id,email) values (%L,%L)',b,'evil@x.test'),'denied');
  perform pg_temp.expect('A update own seeker profile','authenticated',a,format('update public.job_seeker_profiles set first_name=%L where user_id=%L','Al',a),'rows:2');
  perform pg_temp.expect('A update B seeker profile','authenticated',a,format('update public.job_seeker_profiles set first_name=%L where user_id=%L','X',b),'rows:0');
  perform pg_temp.expect('A upsert existing profile do-nothing','authenticated',a,format('insert into public.profiles (id,email) values (%L,%L) on conflict (id) do nothing',a,'a@x.test'),'rows:0');
  perform pg_temp.expect('A insert profile for B','authenticated',a,format('insert into public.profiles (id,email) values (%L,%L)',b,'evil@x.test'),'denied');
  perform pg_temp.expect('A update own profile','authenticated',a,format('update public.profiles set account_type=%L where id=%L','employer',a),'rows:1');

  -- service role bypasses RLS
  perform pg_temp.expect('service select credit_balances','service_role',null,'select * from public.credit_balances','rows:2');
  perform pg_temp.expect('service update credit_balances','service_role',null,'update public.credit_balances set purchased_credits = purchased_credits + 1','rows:2');
  perform pg_temp.expect('service insert job_feature_purchases','service_role',null,format('insert into public.job_feature_purchases (user_id,feature_type) values (%L,%L)',a,'featured'),'rows:1');
  perform pg_temp.expect('service insert upgrade_prompts for other user','service_role',null,format('insert into public.upgrade_prompts (user_id,prompt_type) values (%L,%L)',b,'first_application'),'rows:1');
  perform pg_temp.expect('service select job_seeker_profiles','service_role',null,'select * from public.job_seeker_profiles','rows:3');
end $t$;

select pg_temp.expect('C insert own new profile (ensureProfileRow)','authenticated','33333333-3333-3333-3333-333333333333',$$insert into public.profiles (id,email,account_type) values ('33333333-3333-3333-3333-333333333333','c@x.test','employer') on conflict (id) do nothing$$,'rows:1');

-- Rollback restores the original behaviour.
\ir ../rollbacks/20261223000000_enable_rls_sensitive_tables.down.sql
select pg_temp.expect('rollback: anon select credit_balances','anon',null,'select * from public.credit_balances','rows:2');
select pg_temp.expect('rollback: anon insert profiles','anon',null,$$insert into public.profiles values (gen_random_uuid(),'x@x.test','employer')$$,'rows:1');

select ok as pass, name from results order by ok, name;
do $$ begin
  if exists (select from results where not ok) then raise exception 'RLS test failures, see above'; end if;
end $$;
