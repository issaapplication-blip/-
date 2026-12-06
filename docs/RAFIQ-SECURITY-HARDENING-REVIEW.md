# RAFIQ Security Hardening — Review Plan

This branch contains review-only repository controls and documented security changes. Database changes are tracked in Supabase migration history. No application deployment, Cloudflare deployment, or merge to `main` is authorized by this work.

## Automated controls added

- Gitleaks secret scanning on pushes to `main` and `security/**`, pull requests to `main`, weekly schedule, and manual runs.
- GitHub CodeQL analysis for JavaScript and TypeScript using the `security-extended` query suite.
- Workflows use read-only repository permissions except the CodeQL security-events permission required to publish findings.

## Supabase security work — primary project checked 2026-12-06

Project: `nyrwfxqitxrspfvshejb` (user-confirmed primary project for this security pass).

### Confirmed changes

1. Auth leaked-password protection warning is no longer present in Supabase Security Advisor after the user's Auth settings update.
2. Applied migration `rafiq_function_privileges_and_search_path_hardening_20261206`:
   - Revoked EXECUTE on `public.handle_new_user()` from `PUBLIC`, `anon`, and `authenticated`. The auth.users trigger remains present.
   - Revoked EXECUTE on `public.is_admin()` from `PUBLIC` and `anon`, retaining authenticated execution for RLS policy evaluation.
   - Set `public.set_updated_at()` search_path to `pg_catalog`.
3. Applied migration `move_admin_helper_to_private_schema_20261206`:
   - Moved the admin helper to the non-exposed `private.is_admin()` schema.
   - Granted schema usage and function execution only to `authenticated` among client roles.
   - Existing RLS policy dependencies remain attached to the moved function.

### Verification

- Supabase Security Advisor security checks completed with **zero warning findings** on the primary project after the two migrations.
- Verified the auth-user trigger remains present.
- Verified all five `set_updated_at` triggers remain present.
- Verified 11 RLS policies still reference the admin helper.
- Verified no verified MFA factors are registered in `auth.mfa_factors` at the time of this check.

### Remaining administrator action

MFA enrollment is not complete. Do not enforce AAL2 until the administrator registers and verifies an MFA factor and the sign-in/challenge flow is tested. This is the only outstanding item from this database hardening pass; it requires the administrator to complete enrollment in their own account.

## Scope and deployment boundary

- The database hardening above was applied only to `nyrwfxqitxrspfvshejb`.
- This does not prove that the live RAFIQ website is currently configured to use this project. Verify the deployed app's Supabase URL/project reference before claiming end-to-end coverage.
- No application deployment, Cloudflare deployment, production merge, or main-branch write was performed.
- Earlier findings in this document's history for other Supabase projects must not be attributed to this primary project without a fresh check.
