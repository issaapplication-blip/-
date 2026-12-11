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

## Detailed review: partner application intake RPC

The live definition and catalog metadata for `public.rafiq_submit_partner_application(jsonb)` were inspected read-only.

### Confirmed controls

- Owner is `postgres`; the function is `SECURITY DEFINER`.
- Function configuration explicitly sets `search_path = public, pg_temp`. Catalog checks show `anon` and `authenticated` do not have CREATE on schema `public`, which reduces object-shadowing exposure for those roles. Keep schema qualification for sensitive objects and review this setting carefully before any change.
- EXECUTE is granted to `anon`, `authenticated`, and `service_role`; no PUBLIC execute grant was shown in the function ACL.
- The function rejects null/non-object input, validates the category against the four supported categories, validates required fields and email formats, checks website scheme, applies length limits to several text fields, and caps accepted services at 40 and branches at 30.
- The function discards submissions with a non-empty honeypot field.
- The INSERT explicitly writes `status = 'pending'` and `terms_accepted = true`; client-supplied status/approval fields are not used in the INSERT.
- The target table has RLS enabled. Anonymous users have no direct SELECT, INSERT, or UPDATE table privileges. Authenticated users have SELECT/UPDATE table privileges, while the inspected table policies restrict read/update access to the admin predicate. This is separate from the RPC's SECURITY DEFINER insert path.
- The table has CHECK constraints for status, category, and several required fields, plus indexes on status/submitted time and recent contact fields.

### Hardening gaps / items requiring further verification

1. **No explicit total payload bound in the function.** The function does not check the byte size or total key count of `p_data`. Several fields are individually truncated, but `service_details` accepts any JSON object without a visible size/depth bound. Enforce request-body limits at the edge/API boundary and validate structured fields before storing them.
2. **Array type validation is implicit.** `jsonb_array_elements_text` is called on `services` and `branches` without first checking that each value is an array. Wrong types cause an exception; confirm the API maps this to a safe client response and add explicit shape validation in a reviewed patch.
3. **Array input work is not bounded before aggregation.** The accepted result is capped after the array aggregation. A very large incoming array may therefore consume unnecessary parsing/aggregation work before the cardinality check. Bound input array lengths before expansion.
4. **Duplicate prevention is not concurrency-safe.** The function performs a ten-minute existence check by contact email OR phone, then inserts. There is no corresponding unique constraint shown for that time-window rule, so concurrent submissions can pass the check. Consider a transaction-safe rate/duplicate mechanism; do not add a global unique constraint without product review because repeat legitimate applications may be valid.
5. **Honeypot is not rate limiting.** It can filter unsophisticated bots but does not stop direct RPC calls or distributed abuse. Verify actual server-side rate limiting at the edge/API layer, logging/alerting, and operational abuse controls; none is established by this function definition alone.
6. **Service-details semantics need an allowlist.** The function stores the full `service_details` object when it is an object. Confirm downstream consumers do not interpret arbitrary client keys as privileged instructions or trusted verification data.
7. **Error behavior needs endpoint-level testing.** The function raises exception labels such as `invalid_category` and `invalid_email`; inspect the API/edge response mapping to ensure no SQL internals, personal data, or stack details are exposed.
8. **The three-role EXECUTE grant needs an explicit product decision.** The public form likely needs `anon`; verify whether `authenticated` and `service_role` also need direct EXECUTE. Do not revoke either grant until all callers are identified and tested.

### Table access observations

- `public.rafiq_partner_applications` has RLS enabled and FORCE RLS is not enabled.
- `anon` has no direct table SELECT/INSERT/UPDATE privilege.
- `authenticated` has direct SELECT/UPDATE privileges, but the inspected RLS policies use `is_admin()` for both read and update.
- The intake function inserts through its SECURITY DEFINER owner context; the exact behavior should be regression-tested with RLS enabled before any function or ownership changes.
- Existing indexes include `rafiq_partner_applications_recent_contact_idx` and `rafiq_partner_applications_status_submitted_idx`; no unique index enforcing the ten-minute duplicate check was found.

## Recommended remediation sequence

### A. Highest priority: partner intake RPC

- Enforce request-body size limits before the database function is invoked.
- Add explicit JSON type/shape validation and bound array sizes before expansion/aggregation.
- Define an allowlist and maximum size/depth for `service_details`.
- Verify server-side rate limiting, abuse monitoring, and safe error mapping at the edge/API layer.
- Design a concurrency-safe duplicate/rate control that preserves legitimate repeat applications.
- Identify every caller and decide the minimum required EXECUTE roles; preserve the public application form.
- Test anonymous and authenticated calls, including malformed and oversized JSON, replay, concurrent duplicate submissions, and attempts to set privileged fields.
- Make changes only in a reviewed migration/branch after staging tests and explicit approval.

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
- This review update is documentation only; it does not implement any database hardening.
