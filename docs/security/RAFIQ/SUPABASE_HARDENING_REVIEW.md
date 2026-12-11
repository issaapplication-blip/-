# RAFIQ Supabase Security & Performance Review

**Review date:** 2026-12-11  
**Project:** qmuxaehrahfsnabyjens  
**Scope:** Read-only review of Supabase advisor findings, public-schema RLS policies, and selected SECURITY DEFINER function guards.  
**Production changes:** None. No SQL, grants, policies, indexes, Auth settings, URLs, DNS, Cloudflare settings, or deployments were changed.

## Executive summary

The project is reachable and the advisor checks completed. The findings are a hardening backlog, not proof of compromise. Do not bulk-revoke function execution or drop policies/indexes: several warnings may reflect intentional public read paths or layered access policies.

## Verified observations

1. The advisor reports one SECURITY DEFINER function executable by `anon`: `public.rafiq_submit_partner_application(p_data jsonb)`. It is an intentional public-facing partner application intake candidate, but its complete input validation, abuse controls, side effects, and exact grants must be reviewed before changing privileges.
2. The advisor reports 20 SECURITY DEFINER functions executable by `authenticated`. Source inspection of the returned function definitions showed explicit `is_admin()` checks in the administrative functions inspected, and role checks in discount-review functions. This is a useful control but is not a substitute for testing every function's authorization paths, ownership, search_path, and grant matrix.
3. Four public-schema RLS policies grant anonymous SELECT access: published hospitals, currently approved/published discount offers, active published partners, and active offers belonging to active published partners. These appear to support intended public directory/offer pages. Preserve them unless product requirements change.
4. The advisor also reports 49 multiple-permissive-policy findings, 7 RLS initialization-plan findings, and one duplicate-index finding on `public.rafiq_conversations`. These are primarily policy/performance cleanup candidates; policy consolidation must preserve the exact effective access matrix.
5. The advisor reports anonymous-role policy findings on the `cron` schema. Confirm whether `cron` is exposed through the Data API and whether those policies are necessary before making any change.
6. Leaked-password protection is disabled. Enabling it may require a paid Supabase plan or a plan upgrade; do not enable or change billing without explicit approval.

## Recommended remediation sequence

### A. Highest priority: partner intake RPC

- Retrieve the complete function definition and ACL.
- Verify explicit `search_path` hardening, schema-qualified object references, input size limits, allowed category/field validation, honeypot behavior, duplicate handling, and safe error responses.
- Add or verify rate limiting at the application/edge layer; do not rely on a client-side check.
- Test anonymous and authenticated calls, including malformed and oversized JSON, replay, duplicate submissions, and attempts to set privileged fields.
- Only after these checks, narrow EXECUTE grants to the minimum required roles while preserving the public application form.

### B. SECURITY DEFINER RPC authorization

- Inventory all exposed SECURITY DEFINER functions, owners, grants, and search_path settings.
- For every admin mutation, verify that authorization is enforced inside the function (not only in the UI), that the expected admin identity is checked, and that no alternate execution path bypasses the check.
- For reviewer functions, verify the exact reviewer membership and active-profile checks.
- Test with anon, ordinary authenticated users, the authorized administrator, and authorized reviewers.
- Revoke only demonstrably unnecessary grants. Do not convert privileged functions wholesale to SECURITY INVOKER.

### C. RLS and performance

- Export the complete policy matrix for each affected table before edits.
- Consolidate duplicate permissive policies only where the resulting boolean expression is demonstrably equivalent for every role and command.
- Change repeated `auth.uid()` / `current_setting()` expressions to scalar subqueries only after policy-level regression tests.
- Confirm the three reported identical indexes on `public.rafiq_conversations` have matching definitions and dependencies; keep one only after confirming no constraint depends on a candidate index.
- Check foreign-key index recommendations against query plans and write overhead before adding indexes.

### D. Auth configuration

- Review leaked-password protection availability under the current plan. Do not purchase or enable paid-only features without explicit approval.

## Required validation before any production migration

- RLS tests for anon, ordinary authenticated, admin, and partner staff roles.
- RPC authorization tests for every affected SECURITY DEFINER function.
- Public directory and offers remain readable only when published and active.
- Partner intake remains functional and protected against abuse.
- QR issuance, single-use redemption, expiry, and partner-device restrictions remain unchanged.
- Admin Google-only access and the two-device limit remain unchanged.
- Run repository tests and staging checks; inspect migration diff and rollback plan.
- Obtain explicit approval before applying any Supabase migration or production deployment.

## Explicit non-actions

- No production database writes or migrations.
- No grants, RLS policies, functions, or indexes modified.
- No changes to RAFIQ URLs, routing, DNS, Cloudflare Pages, or Supabase project configuration.
- Existing PR #199 was not modified, merged, or deployed.
