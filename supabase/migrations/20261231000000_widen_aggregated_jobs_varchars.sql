-- Dec 29 ingest dropped 379 rows with:
--   "value too long for type character varying(100)"
-- company_name was already clipped to 100 in JS; JSearch external_id
-- (and some employment_type values) were not. Widen the columns so
-- Adzuna, JSearch, USAJOBS, and RemoteOK inserts fit.
--
-- Rollback: supabase/rollbacks/20261231000000_widen_aggregated_jobs_varchars.down.sql

begin;

alter table public.aggregated_jobs
  alter column company_name type varchar(255),
  alter column external_id type varchar(255),
  alter column employment_type type varchar(100);

notify pgrst, 'reload schema';

commit;
