-- Hide imported listings whose 60-day expires_at has passed.
-- The aggregator runs this on each ingest; this file is the same statement for the SQL editor.
UPDATE aggregated_jobs
SET is_active = false
WHERE is_active = true
  AND expires_at IS NOT NULL
  AND expires_at < now();
