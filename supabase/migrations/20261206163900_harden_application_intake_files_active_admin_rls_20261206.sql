-- RAFIQ: require an active administrator for private intake-file reads and updates.
-- public.is_admin() verifies auth.uid(), role='admin', and status='active'.
-- This migration intentionally leaves DELETE policy and service_role access unchanged.

drop policy if exists application_intake_files_admin_select
  on public.application_intake_files;

create policy application_intake_files_admin_select
  on public.application_intake_files
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists application_intake_files_admin_update
  on public.application_intake_files;

create policy application_intake_files_admin_update
  on public.application_intake_files
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
