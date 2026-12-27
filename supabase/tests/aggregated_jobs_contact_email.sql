-- Self-contained check of the contact_email column add/rollback on a
-- scratch Postgres database (never run this against Supabase). From the repo root:
--   createdb contact_email_test
--   psql -v ON_ERROR_STOP=1 -q -f supabase/tests/aggregated_jobs_contact_email.sql contact_email_test
--   dropdb contact_email_test
-- Builds aggregated_jobs in its live pre-migration shape (no contact_email),
-- applies the migration, asserts inserts with contact_email work, then
-- applies the rollback and asserts the column is gone.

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

insert into public.aggregated_jobs (title, company_name, external_id, source)
values ('March listing', 'Old Co', 'legacy-1', 'adzuna');

create or replace function pg_temp.expect_column(present boolean, label text) returns void language plpgsql as $$
declare
  found boolean;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'aggregated_jobs' and column_name = 'contact_email'
  ) into found;
  if found is distinct from present then
    raise exception '%: expected contact_email present=%, got %', label, present, found;
  end if;
  raise notice 'ok %', label;
end $$;

select pg_temp.expect_column(false, 'before migration column is missing');

\ir ../migrations/20261227000000_add_aggregated_jobs_contact_email.sql

select pg_temp.expect_column(true, 'after migration column exists');

insert into public.aggregated_jobs (title, company_name, external_id, source, contact_email)
values ('New listing', 'New Co', 'new-1', 'adzuna', 'recruiter@example.com');

do $$
declare
  stored text;
begin
  select contact_email into stored from public.aggregated_jobs where external_id = 'new-1';
  if stored is distinct from 'recruiter@example.com' then
    raise exception 'insert did not store contact_email, got %', stored;
  end if;
  raise notice 'ok insert with contact_email succeeds';
end $$;

-- Legacy rows stay; the new column is nullable.
do $$
declare
  n int;
begin
  select count(*) into n from public.aggregated_jobs where external_id = 'legacy-1' and contact_email is null;
  if n <> 1 then
    raise exception 'legacy row should survive with null contact_email';
  end if;
  raise notice 'ok legacy rows unchanged';
end $$;

\ir ../rollbacks/20261227000000_add_aggregated_jobs_contact_email.down.sql

select pg_temp.expect_column(false, 'after rollback column is gone');

do $$
declare
  n int;
begin
  select count(*) into n from public.aggregated_jobs;
  if n <> 2 then
    raise exception 'rollback dropped rows; expected 2, got %', n;
  end if;
  raise notice 'ok rollback keeps listing rows';
end $$;
