-- Rollback for supabase/migrations/20261227000000_add_aggregated_jobs_contact_email.sql.
-- Drops the nullable contact_email column. Existing listing rows stay; only
-- the extra field is removed. New jobs saved after the add would lose their
-- stored contact email.

begin;

alter table public.aggregated_jobs
  drop column if exists contact_email;

notify pgrst, 'reload schema';

commit;
