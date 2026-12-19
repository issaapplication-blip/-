# RAFIQ Security Hardening — Review Plan

This branch contains review-only repository controls and documented database hardening. Database changes are tracked in the primary Supabase project's migration history. No application deployment, Cloudflare deployment, or merge to `main` is authorized by this work.

## Automated repository controls

- Gitleaks secret scanning on pushes to `main` and `security/**`, pull requests to `main`, weekly schedule, and manual runs.
- GitHub CodeQL analysis for JavaScript and TypeScript using the `security-extended` query suite.
- Workflows use read-only repository permissions except the CodeQL security-events permission required to publish findings.

## Supabase security work — primary project checked 2026-12-06

Project: `nyrwfxqitxrspfvshejb` (user-confirmed primary project for this pass).

### Applied database hardening

1. `rafiq_function_privileges_and_search_path_hardening_20261206`
   - Revoked EXECUTE on `public.handle_new_user()` from `PUBLIC`, `anon`, and `authenticated`; verified the auth.users trigger remains present.
   - Revoked EXECUTE on the original public `is_admin()` helper from `PUBLIC` and `anon`.
   - Set `public.set_updated_at()` search_path to `pg_catalog`.
2. `move_admin_helper_to_private_schema_20261206`
   - Moved the admin helper to `private.is_admin()`, outside the default exposed API schema.
   - Granted schema usage and function execution to `authenticated` for RLS evaluation; `anon` has neither.
3. `least_privilege_profiles_requests_and_function_paths_20261206`
   - Revoked all `anon` privileges from profiles, application files, care requests, caregiver applications, CV requests, and nurse applications.
   - Replaced broad authenticated table grants with only SELECT/INSERT/UPDATE operations used by the existing RLS policies; removed unnecessary DELETE/TRUNCATE/REFERENCES/TRIGGER privileges.
   - Restricted authenticated profile updates to `full_name` and `phone`; verified authenticated users cannot UPDATE the `role` column.
   - Set search_path for `private.is_admin()` and `public.handle_new_user()` to `pg_catalog`.
4. `optimize_rls_auth_uid_initplans_20261206`
   - Wrapped row-level policy calls to `auth.uid()` in scalar SELECTs to avoid per-row re-evaluation.

### Verification after changes

- Supabase Security Advisor: **zero security warning findings**; check status complete.
- Supabase performance Advisor: **zero warning findings** for the previously reported RLS init-plan issues; check status complete.
- All six application/user tables in `public` have RLS enabled; no public tables without RLS were found.
- Confirmed `anon` cannot SELECT profiles or INSERT care requests.
- Confirmed authenticated users cannot UPDATE `profiles.role` and cannot TRUNCATE profiles.
- Confirmed authenticated users retain SELECT/INSERT/UPDATE privileges needed by the existing policies.
- Confirmed `handle_new_user` remains non-executable by `anon` and `authenticated`; `private.is_admin` remains executable only by `authenticated` among client roles.
- Confirmed the single Storage bucket discovered, `application-files`, is private; no Storage policies were found in this project.
- Confirmed no verified MFA factors are registered in `auth.mfa_factors`.

## Repository-to-project integration gap — unresolved

Read-only inspection of the repository's `main` branch found Edge Functions that reference `application_intakes`, `application_intake_files`, `private_documents`, and rate-limit/upload RPCs. Those objects were not present in the inspected primary project's public/private table and function inventory; its only Storage bucket was `application-files`. The main home-page `index.html` inspected also did not show a Supabase client initialization. Therefore, the deployed RAFIQ site's actual Supabase project linkage and the deployment state of these Edge Functions remain unverified. Do not deploy or enable these functions against this project until schema/config alignment is established.

## Remaining administrator action

MFA enrollment is not complete. Do not enforce AAL2 until the administrator registers and verifies an MFA factor and the sign-in/challenge flow is tested.

## Scope and deployment boundary

- Database changes were applied only to `nyrwfxqitxrspfvshejb`.
- This review does not prove end-to-end protection of the live website until its project linkage and deployed Edge Functions are verified.
- No production deployment, production merge, or main-branch write was performed. Pull-request checks may build a preview environment only.
- Do not attribute findings from the other Supabase project `qmuxaehrahfsnabyjens` to this project.
