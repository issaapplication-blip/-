# RAFIQ Security Hardening — Review Plan

This branch contains **review-only security controls**. It does not deploy code, apply database migrations, change Supabase Auth settings, rotate secrets, or alter production data.

## Automated controls added

- Gitleaks secret scanning on pushes to `main` and `security/**`, pull requests to `main`, weekly schedule, and manual runs.
- GitHub CodeQL analysis for JavaScript and TypeScript using the `security-extended` query suite.
- The workflows request read-only repository access and do not persist checkout credentials. CodeQL additionally requests the security-events permission needed to publish findings.

## Confirmed Supabase review findings (2026-12-06)

1. Supabase Advisor reports 64 resources under the anonymous-access-policy warning. A direct policy inspection found only a small set of explicit `anon`/ `public` policies in the returned rows, including public read policies for published hospitals, approved current discounts, active partners and offers, plus an anonymous insert policy for partner applications. The two `cron` policies are scoped by `username = CURRENT_USER`; do not remove them without verifying the effective database role and intended scheduler behavior.
2. Leaked Password Protection is reported disabled. Enable it in Supabase Auth password/security settings after checking the current Auth configuration and user-facing password flows. This is a dashboard setting and is intentionally not changed by this branch.
3. Supabase Advisor reports 16 SECURITY DEFINER functions callable by signed-in users. Direct privilege inspection confirmed that the listed admin RPCs are not executable by `anon`, and the admin functions inspected call `public.is_admin()`. The current `is_admin()` implementation requires an authenticated user with an active admin profile and has an empty search_path. Do not revoke `authenticated` execution globally: that would break legitimate RPC calls and is not a substitute for authorization checks inside each function.
4. A number of SECURITY DEFINER functions still use `search_path=public`. Review each function body and all object references before changing its search_path. Blindly setting every function to an empty search_path can break legitimate functions or alter behavior.

## Read-only SQL review queries

Run these manually in the Supabase SQL Editor only when authorized. They are diagnostic queries and make no changes.

### SECURITY DEFINER execution grants

```sql
select
  n.nspname as schema_name,
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  p.proconfig as function_settings,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prosecdef
order by p.proname;
```

### Public and anonymous RLS policies

```sql
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where 'anon' = any(roles) or 'public' = any(roles)
order by schemaname, tablename, policyname;
```

## Required manual actions before production approval

- Enable leaked-password protection in Supabase Auth and test signup/password-change flows in a non-production environment.
- Review every SECURITY DEFINER function with `search_path=public`; migrate only functions whose dependencies have been fully schema-qualified and tested.
- Reconcile the 64 Advisor warning entries against actual policies, grants, views, functions, and exposed schemas. Keep intentional public directory reads and validated public submission endpoints working.
- Review storage bucket policies for private intake documents and confirm that public users cannot enumerate or download private files.
- Confirm MFA for every administrator, strong recovery procedures, and least-privilege access to GitHub and Supabase.
- Run the application and Edge Function tests before requesting production approval.

## Explicit safety boundary

No Supabase SQL changes, migration applications, Edge Function deployments, Cloudflare deployments, secret rotations, main-branch writes, or merges are performed by this branch.
