-- aggregated_jobs was created without contact_email. On 2026-04-01 the
-- job aggregator started inserting that field (commit 8cc8ca07), so every
-- save since then has failed with PostgREST PGRST204:
-- "Could not find the 'contact_email' column of 'aggregated_jobs' in the schema cache".
-- Live listings therefore stopped in March 2026.
--
-- Rollback: supabase/rollbacks/20261227000000_add_aggregated_jobs_contact_email.down.sql

begin;

alter table public.aggregated_jobs
  add column if not exists contact_email varchar(200);

comment on column public.aggregated_jobs.contact_email is
  'Employer/recruiter email parsed from listing; used for application alerts';

-- PostgREST caches columns; reload so the aggregator can insert immediately.
notify pgrst, 'reload schema';

commit;
