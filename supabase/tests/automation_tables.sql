-- Self-contained check of supabase/migrations/20261224000100_lock_automation_tables.sql
-- on a scratch Postgres 15+ database (never run this against Supabase). From the repo root:
--   createdb auto_test
--   psql -v ON_ERROR_STOP=1 -q -f supabase/tests/automation_tables.sql auto_test
--   dropdb auto_test
-- Rebuilds the five tables and three views in their production state of
-- 2026-12-24 (open FOR ALL TO public policies, full grants, definer views),
-- shows the leak, applies the migration and asserts per role, then applies the
-- rollback and asserts the old behaviour is back.

do $$ begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

create table public.aggregated_jobs (id uuid primary key default gen_random_uuid(), title text, company_name text, source text, is_active boolean, created_at timestamptz default now());
create table public.automation_runs (id uuid primary key default gen_random_uuid(), script_name text, status text);
create table public.leads (id uuid primary key default gen_random_uuid(), company_name text, contact_email text, status text);
create table public.email_log (id uuid primary key default gen_random_uuid(), lead_id uuid, recipient_email text, sent_at timestamptz default now(), opened boolean, clicked boolean, bounced boolean, click_token text);
create table public.email_service_usage (id uuid primary key default gen_random_uuid(), service text, count int);

do $$ declare t text; begin
  foreach t in array array['aggregated_jobs','automation_runs','leads','email_log','email_service_usage'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to public using (true) with check (true)', 'Service role has full access to ' || t, t);
  end loop;
end $$;

create view public.daily_email_stats as select date(sent_at) as date, count(*) as total_sent from public.email_log group by date(sent_at);
create view public.lead_funnel as select status, count(*) as count from public.leads group by status;
create view public.jobs_by_source as select source, count(*) as total_jobs from public.aggregated_jobs group by source;

grant all on all tables in schema public to anon, authenticated, service_role;

insert into public.aggregated_jobs (title, source, is_active) values ('Active job','a',true),('Old job','a',false);
insert into public.automation_runs (script_name) values ('lead-generator');
insert into public.leads (company_name, contact_email, status) values ('Acme','x@acme.test','new'),('Beta','y@beta.test','active');
insert into public.email_log (recipient_email, click_token) values ('x@acme.test','tok');
insert into public.email_service_usage (service, count) values ('hunter', 3);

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

do $t$ begin
  perform pg_temp.expect('before: anon reads leads','anon',null,'select * from public.leads','rows:2');
  perform pg_temp.expect('before: anon edits leads','anon',null,$$update public.leads set status = 'converted'$$,'rows:2');
  perform pg_temp.expect('before: anon reads email_log','anon',null,'select * from public.email_log','rows:1');
end $t$;
update public.leads set status = 'new' where company_name = 'Acme';
update public.leads set status = 'active' where company_name = 'Beta';

\ir ../migrations/20261224000100_lock_automation_tables.sql

do $t$
declare a text := '11111111-1111-1111-1111-111111111111'; r text; t text;
begin
  foreach r in array array['anon','authenticated'] loop
    foreach t in array array['leads','email_log','automation_runs','email_service_usage','daily_email_stats','lead_funnel','jobs_by_source'] loop
      perform pg_temp.expect(r || ' select ' || t, r, case when r = 'authenticated' then a end, format('select * from public.%I', t), 'denied');
    end loop;
    perform pg_temp.expect(r || ' update leads', r, case when r = 'authenticated' then a end, $$update public.leads set status = 'converted'$$, 'denied');
    perform pg_temp.expect(r || ' insert leads', r, case when r = 'authenticated' then a end, $$insert into public.leads (company_name) values ('spoof')$$, 'denied');
    perform pg_temp.expect(r || ' update email_log', r, case when r = 'authenticated' then a end, 'update public.email_log set clicked = true', 'denied');
    -- Site job listings keep working: active rows only, read-only.
    perform pg_temp.expect(r || ' select aggregated_jobs', r, case when r = 'authenticated' then a end, 'select * from public.aggregated_jobs', 'rows:1');
    perform pg_temp.expect(r || ' insert aggregated_jobs', r, case when r = 'authenticated' then a end, $$insert into public.aggregated_jobs (title, is_active) values ('spoof', true)$$, 'denied');
    perform pg_temp.expect(r || ' update aggregated_jobs', r, case when r = 'authenticated' then a end, 'update public.aggregated_jobs set is_active = false', 'denied');
    perform pg_temp.expect(r || ' delete aggregated_jobs', r, case when r = 'authenticated' then a end, 'delete from public.aggregated_jobs', 'denied');
  end loop;
  -- Service role (scripts, email-click, admin stats) is unchanged.
  perform pg_temp.expect('service_role select leads','service_role',null,'select * from public.leads','rows:2');
  perform pg_temp.expect('service_role update email_log','service_role',null,'update public.email_log set clicked = true','rows:1');
  perform pg_temp.expect('service_role select all aggregated_jobs','service_role',null,'select * from public.aggregated_jobs','rows:2');
  perform pg_temp.expect('service_role insert automation_runs','service_role',null,$$insert into public.automation_runs (script_name) values ('x')$$,'rows:1');
  perform pg_temp.expect('service_role update email_service_usage','service_role',null,'update public.email_service_usage set count = count + 1','rows:1');
  perform pg_temp.expect('service_role select lead_funnel','service_role',null,'select * from public.lead_funnel','rows:2');
end $t$;

\ir ../rollbacks/20261224000100_lock_automation_tables.down.sql

do $t$ begin
  perform pg_temp.expect('rollback: anon reads leads again','anon',null,'select * from public.leads','rows:2');
end $t$;

select name, ok from results order by ok, name;
do $$ begin
  if exists (select from results where not ok) then raise exception 'automation table test failures, see above'; end if;
end $$;
