-- Rollback for supabase/migrations/20261228000000_create_external_job_interests.sql.
-- Drops the table, indexes, policies, and grants. Interest rows are lost.

begin;

drop table if exists public.external_job_interests;

notify pgrst, 'reload schema';

commit;
