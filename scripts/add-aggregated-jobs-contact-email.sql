-- One-shot SQL Editor copy of
-- supabase/migrations/20261227000000_add_aggregated_jobs_contact_email.sql
-- Rollback: supabase/rollbacks/20261227000000_add_aggregated_jobs_contact_email.down.sql
ALTER TABLE aggregated_jobs
  ADD COLUMN IF NOT EXISTS contact_email VARCHAR(200);

COMMENT ON COLUMN aggregated_jobs.contact_email IS 'Employer/recruiter email parsed from listing; used for application alerts';
