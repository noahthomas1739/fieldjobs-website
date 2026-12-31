-- Rollback for supabase/migrations/20261231000000_widen_aggregated_jobs_varchars.sql.
-- Truncates values that no longer fit the original widths, then shrinks the columns.

begin;

update public.aggregated_jobs
set
  company_name = left(company_name, 100),
  external_id = left(external_id, 100),
  employment_type = left(coalesce(employment_type, 'full_time'), 50);

alter table public.aggregated_jobs
  alter column company_name type varchar(100),
  alter column external_id type varchar(100),
  alter column employment_type type varchar(50);

notify pgrst, 'reload schema';

commit;
