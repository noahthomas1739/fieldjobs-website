-- Self-contained check of the external_job_interests create/rollback on a
-- scratch Postgres database (never run this against Supabase). From the repo root:
--   createdb external_job_interests_test
--   psql -v ON_ERROR_STOP=1 -q -f supabase/tests/external_job_interests.sql external_job_interests_test
--   dropdb external_job_interests_test
-- Builds the table from the migration, asserts owner insert/select and that
-- anon cannot write, then applies the rollback and asserts the table is gone.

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

-- Match production default privileges: new tables get ALL for anon unless
-- the migration revokes it.
grant all on all tables in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;

create or replace function pg_temp.expect_table(present boolean, label text) returns void language plpgsql as $$
declare found boolean;
begin
  select exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'external_job_interests'
  ) into found;
  if found is distinct from present then
    raise exception '%: expected table present=%, got %', label, present, found;
  end if;
  raise notice 'ok %', label;
end $$;

select pg_temp.expect_table(false, 'before migration table is missing');

\ir ../migrations/20261228000000_create_external_job_interests.sql

select pg_temp.expect_table(true, 'after migration table exists');

do $$
declare
  rls boolean;
begin
  select c.relrowsecurity into rls
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'external_job_interests';
  if rls is not true then
    raise exception 'RLS is not enabled on external_job_interests';
  end if;
  raise notice 'ok RLS enabled';
end $$;

create temp table results (name text, ok boolean);
grant all on results to anon, authenticated, service_role;

create or replace function pg_temp.expect(label text, role_name text, uid text, stmt text, expected text) returns void language plpgsql as $$
declare n bigint; outcome text;
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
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
grant execute on function pg_temp.expect(text, text, text, text, text) to public;

do $$
declare anon_privs text;
begin
  select relacl::text into anon_privs
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'external_job_interests';
  if anon_privs like '%anon=%' then
    raise exception 'anon still has table grants: %', anon_privs;
  end if;
  if anon_privs not like '%authenticated=ar/%' and anon_privs not like '%authenticated=ra/%' then
    raise exception 'authenticated should have SELECT+INSERT only, got %', anon_privs;
  end if;
  raise notice 'ok grants: %', anon_privs;
end $$;

-- Owner insert as authenticated.
select pg_temp.expect(
  'authenticated insert own row',
  'authenticated',
  '11111111-1111-1111-1111-111111111111',
  $s$insert into public.external_job_interests
     (external_job_id, user_id, email, first_name)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
             '11111111-1111-1111-1111-111111111111',
             'a@x.test', 'Ann')$s$,
  'rows:1'
);

-- Cannot insert a row for someone else.
select pg_temp.expect(
  'authenticated insert other user denied',
  'authenticated',
  '11111111-1111-1111-1111-111111111111',
  $s$insert into public.external_job_interests
     (external_job_id, user_id, email)
     values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
             '22222222-2222-2222-2222-222222222222',
             'b@x.test')$s$,
  'denied'
);

-- Unique (external_job_id, user_id).
select pg_temp.expect(
  'duplicate interest denied',
  'authenticated',
  '11111111-1111-1111-1111-111111111111',
  $s$insert into public.external_job_interests
     (external_job_id, user_id, email)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
             '11111111-1111-1111-1111-111111111111',
             'a@x.test')$s$,
  'denied'
);

-- Owner can read own row; other user sees none.
select pg_temp.expect(
  'authenticated select own row',
  'authenticated',
  '11111111-1111-1111-1111-111111111111',
  $s$select * from public.external_job_interests$s$,
  'rows:1'
);
select pg_temp.expect(
  'authenticated cannot see other user rows',
  'authenticated',
  '22222222-2222-2222-2222-222222222222',
  $s$select * from public.external_job_interests$s$,
  'rows:0'
);

-- No session writes or reads.
select pg_temp.expect(
  'anon insert denied',
  'anon',
  '',
  $s$insert into public.external_job_interests
     (external_job_id, user_id, email)
     values ('cccccccc-cccc-cccc-cccc-cccccccccccc',
             '11111111-1111-1111-1111-111111111111',
             'anon@x.test')$s$,
  'denied'
);
select pg_temp.expect(
  'anon select denied',
  'anon',
  '',
  $s$select * from public.external_job_interests$s$,
  'denied'
);

-- Sessions cannot update or delete.
select pg_temp.expect(
  'authenticated update denied',
  'authenticated',
  '11111111-1111-1111-1111-111111111111',
  $s$update public.external_job_interests set email = 'changed@x.test'$s$,
  'denied'
);
select pg_temp.expect(
  'authenticated delete denied',
  'authenticated',
  '11111111-1111-1111-1111-111111111111',
  $s$delete from public.external_job_interests$s$,
  'denied'
);

-- Service role bypasses RLS and can insert then delete.
select pg_temp.expect(
  'service_role insert',
  'service_role',
  '',
  $s$insert into public.external_job_interests
     (external_job_id, user_id, email, first_name)
     values ('dddddddd-dddd-dddd-dddd-dddddddddddd',
             '33333333-3333-3333-3333-333333333333',
             'probe@x.test', 'Probe')$s$,
  'rows:1'
);
select pg_temp.expect(
  'service_role delete probe',
  'service_role',
  '',
  $s$delete from public.external_job_interests where email = 'probe@x.test'$s$,
  'rows:1'
);

do $$
declare failed int;
begin
  select count(*) into failed from results where not ok;
  if failed > 0 then
    raise exception 'failed assertions:%',
      (select string_agg(e.name, E'\n') from results e where not e.ok);
  end if;
  raise notice 'ok all % assertions', (select count(*) from results);
end $$;

\ir ../rollbacks/20261228000000_create_external_job_interests.down.sql

select pg_temp.expect_table(false, 'after rollback table is gone');
