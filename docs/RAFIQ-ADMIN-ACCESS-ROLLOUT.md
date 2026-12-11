# RAFIQ administrator access hardening

## Current verified controls
- RLS is enabled on all 73 public tables.
- Anonymous table privileges are limited to published-hospital reads and partner-application inserts.
- The private_documents Storage bucket is private.
- Admin reporting views have no direct SELECT grants to anon or authenticated.
- Profile self-service updates preserve role and status; the insert trigger forces new profiles to pending and rejects self-assigned privileged roles.
- Authenticated-callable SECURITY DEFINER RPCs reviewed here perform an explicit active-admin or authorized-discount-reviewer check. Anonymous execution is denied.

## Required administrator rollout
There is currently one active administrator and zero verified MFA factors. Do not activate the AAL2 gate until the administrator has enrolled and verified an authenticator factor.

1. In Supabase Dashboard > Authentication > MFA, enable TOTP enrollment for the administrator.
2. Sign in as the administrator, enroll an authenticator app, and verify the factor.
3. Confirm the active administrator count equals the verified MFA administrator count.
4. Apply `20261206170000_require_aal2_for_rafiq_admin.sql` in a reviewed maintenance window.
5. Update the admin login flow to challenge for AAL2 after password sign-in, then verify that `auth.jwt()->>'aal' = 'aal2'`.
6. Test that an unauthenticated user, ordinary authenticated user, suspended admin, and AAL1 admin are denied; an active admin with AAL2 succeeds.

The staged migration contains a preflight guard that aborts if any active admin has not enrolled MFA. It is not applied to production by this branch change.

## Auth password protection
Enable Supabase Leaked Password Protection in Authentication > Settings > Password Security. Confirm the password policy and recovery flow before rollout.

## Regression checks
Run `supabase/tests/security/rafiq_access_control_audit.sql` against a staging database first. It raises an exception on privilege/RLS regressions and reports current MFA enrollment counts.

## Operational restrictions
Never expose the service-role key in browser code. Keep admin RPCs guarded in the database even when the UI has protected routes. Keep the private_documents bucket private. Do not remove the two intentional public use cases without separately reviewing their product requirements.
