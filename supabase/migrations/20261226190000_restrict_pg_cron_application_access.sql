-- pg_cron is an administrative database facility, not a public application API.
-- Keep existing scheduled jobs and run history; remove access only from application roles.
REVOKE ALL ON SCHEMA cron FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE cron.job, cron.job_run_details
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA cron
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA cron
  FROM PUBLIC, anon, authenticated, service_role;
