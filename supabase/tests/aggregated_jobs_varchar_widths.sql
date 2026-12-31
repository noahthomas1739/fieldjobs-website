-- Scratch-database check of the varchar widen / rollback.
--   createdb varchar_width_test
--   psql -v ON_ERROR_STOP=1 -q -f supabase/tests/aggregated_jobs_varchar_widths.sql varchar_width_test
--   dropdb varchar_width_test

create table public.aggregated_jobs (
  id uuid default gen_random_uuid() primary key,
  title varchar(200) not null,
  company_name varchar(100) not null,
  location varchar(200),
  description text,
  salary_min integer,
  salary_max integer,
  external_url text,
  external_id varchar(100) not null unique,
  source varchar(50) not null,
  industry varchar(50),
  employment_type varchar(50) default 'full_time',
  is_active boolean default true,
  created_at timestamptz default now(),
  expires_at timestamptz
);

create or replace function pg_temp.expect_len(col text, expected int, label text) returns void language plpgsql as $$
declare
  found int;
begin
  select character_maximum_length into found
  from information_schema.columns
  where table_schema = 'public' and table_name = 'aggregated_jobs' and column_name = col;
  if found is distinct from expected then
    raise exception '%: expected % length %, got %', label, col, expected, found;
  end if;
  raise notice 'ok %', label;
end $$;

select pg_temp.expect_len('company_name', 100, 'before: company_name 100');
select pg_temp.expect_len('external_id', 100, 'before: external_id 100');
select pg_temp.expect_len('employment_type', 50, 'before: employment_type 50');

\ir ../migrations/20261231000000_widen_aggregated_jobs_varchars.sql

select pg_temp.expect_len('company_name', 255, 'after: company_name 255');
select pg_temp.expect_len('external_id', 255, 'after: external_id 255');
select pg_temp.expect_len('employment_type', 100, 'after: employment_type 100');

insert into public.aggregated_jobs (title, company_name, external_id, source, employment_type)
values (
  'Industrial Millwright',
  repeat('C', 180),
  'jsearch_' || repeat('x', 120),
  'jsearch',
  'full_time_contract'
);

\ir ../rollbacks/20261231000000_widen_aggregated_jobs_varchars.down.sql

select pg_temp.expect_len('company_name', 100, 'rollback: company_name 100');
select pg_temp.expect_len('external_id', 100, 'rollback: external_id 100');
select pg_temp.expect_len('employment_type', 50, 'rollback: employment_type 50');
