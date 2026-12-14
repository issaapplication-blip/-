# RAFIQ Supabase Security & Performance Review

**Review date:** 2026-12-11  
**Project:** qmuxaehrahfsnabyjens  
**Scope:** Read-only review of Supabase advisor findings, public-schema RLS policies, and selected SECURITY DEFINER function guards.  
**Production changes:** None. No SQL, grants, policies, indexes, Auth settings, URLs, DNS, Cloudflare settings, or deployments were changed.

## Executive summary

The project is reachable and the advisor checks completed. The findings are a hardening backlog, not proof of compromise. Do not bulk-revoke function execution or drop policies/indexes: several warnings may reflect intentional public read paths or layered access policies.

## Verified observations

1. The 2026-12-11 review draft recorded an advisor finding that `public.rafiq_submit_partner_application(p_data jsonb)` was executable by `anon`. A fresh read-only catalog check on 2026-12-14 does not reproduce that finding: the function is `SECURITY DEFINER`, but EXECUTE is false for `anon`, `authenticated`, and `PUBLIC`, and true for `service_role`. Across all 50 `SECURITY DEFINER` functions in `public`, zero are executable by `anon` and 19 are executable by `authenticated`. Treat the earlier advisor count as a historical/stale observation unless revalidated.
2. The advisor reports 20 SECURITY DEFINER functions executable by `authenticated`. Source inspection of the returned function definitions showed explicit `is_admin()` checks in the administrative functions inspected, and role checks in discount-review functions. This is a useful control but is not a substitute for testing every function's authorization paths, ownership, search_path, and grant matrix.
3. A fresh read-only catalog query on 2026-12-14 finds five public-schema RLS policies granting `anon` SELECT: published hospitals, currently approved/published discount offers, active published partners, active published partner ads, and active offers belonging to active published partners. These appear to support intended public directory/offer pages. Preserve them unless product requirements change.
4. The advisor also reports 49 multiple-permissive-policy findings, 7 RLS initialization-plan findings, and one duplicate-index finding on `public.rafiq_conversations`. These are primarily policy/performance cleanup candidates; policy consolidation must preserve the exact effective access matrix.
5. The advisor reports anonymous-role policy findings on the `cron` schema. Confirm whether `cron` is exposed through the Data API and whether those policies are necessary before making any change.
6. Leaked-password protection is disabled. Enabling it may require a paid Supabase plan or a plan upgrade; do not enable or change billing without explicit approval.

## Detailed review: partner application intake RPC

The live definition and catalog metadata for `public.rafiq_submit_partner_application(jsonb)` were inspected read-only.

### Confirmed controls

- Owner is `postgres`; the function is `SECURITY DEFINER`.
- The current catalog configuration on 2026-12-14 sets an empty `search_path` (`search_path=""`). Keep sensitive object references schema-qualified and preserve this hardened setting unless a reviewed change proves otherwise.
- Current effective privilege checks on 2026-12-14 show EXECUTE granted to `service_role` only; `anon`, `authenticated`, and `PUBLIC` cannot execute this function. Because the browser form source calls this RPC using a publishable key, this mismatch may prevent public partner submissions. Verify the live form response and intended intake architecture; do not grant `anon` or alter the RPC without a separately reviewed security decision.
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
8. **The current EXECUTE grant may not match the public form caller.** The live catalog grants `service_role` only, while the browser code calls the RPC with a public publishable key. Confirm whether that form is still active and whether it currently fails; choose a protected Edge Function or a reviewed narrowly scoped grant design. Do not broaden EXECUTE privileges without abuse controls and explicit approval.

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


## Additional endpoint-path review: partner form versus existing Edge rate limiting

The current repository files at base commit `b8843dc1eb722e910b73bf5d88736344f6631e32` were inspected read-only.

### Confirmed request path

- `public/js/rafiq-partner-application.js` calls Supabase REST directly at `/rest/v1/rpc/rafiq_submit_partner_application` using the public publishable key. The request body is assembled in the browser and sent directly to PostgREST.
- The partner form does not call a dedicated Supabase Edge Function or the repository's generic backend intake route.
- The legacy `/api/public/institution-intake` backend route returns HTTP 410, so it is not a protective proxy for this partner form.
- The form's HTML `maxlength` attributes and browser-side validation improve usability but are not server-side request-size or abuse controls. The RPC itself has no total JSON byte-size guard.

### Existing rate limiting is for different workflows

- The repository's `public-application-intake` Edge Function enforces a 64 KiB raw-body limit, a 30,000-character serialized payload limit, and rate-limit scopes `application_intake_10m` (5 per 10 minutes) and `application_intake_24h` (20 per 24 hours).
- The rate-limit database function and scope constraint include application intake, application upload, and PWA install scopes. They do **not** include a partner-registration scope.
- The public partner form does not invoke that Edge Function or consume those rate-limit scopes. Therefore, the existence of this rate-limit infrastructure does not establish rate limiting for partner applications.
- The public application Edge Function is used for the CV + Cover Letter intake workflow; it must not be repurposed or changed in a way that alters that workflow without separate tests.

### Security interpretation

- CORS/Origin checks in the CV Edge Function are not authentication and do not protect a separately exposed PostgREST RPC. A non-browser client can call a public RPC directly if the database grants permit it.
- The publishable key is designed to be public; its presence in browser code is not itself a leaked secret. The protection boundary must therefore be the RPC's validation, grants, RLS/security-definer design, and server-side abuse controls.
- A browser-only honeypot and a ten-minute database duplicate query are not equivalent to rate limiting. The duplicate query also remains vulnerable to concurrent requests as described above.
- No live abuse test or high-volume test was performed. This is a source-path finding, not evidence that the endpoint has been exploited.

### Recommended partner-specific remediation design

1. Add a dedicated partner-application Edge Function (or an equivalently protected server-side endpoint) with a bounded streaming request reader, strict JSON schema/field allowlist, explicit maximum lengths and array counts, and safe error mapping.
2. Enforce partner-specific rate limits server-side using the existing private rate-limit pattern only after designing new dedicated scopes and confirming the function's ACLs and grants. Do not reuse CV scopes or change CV limits.
3. Have the Edge Function call a narrowly scoped database function or insert path that preserves pending-only status and admin-only review. Avoid exposing the service-role key to clients.
4. Add concurrency-safe duplicate/rate controls and idempotency semantics that allow legitimate repeat applications after a defined interval.
5. Preserve the four category forms and their current data fields; do not alter public RAFIQ URLs, route names, or page destinations.
6. Add tests for direct RPC bypass, missing/forged Origin, oversized chunked bodies, malformed JSON, wrong field types, oversized arrays/objects, burst and concurrent submissions, and safe error responses.
7. Deploy only after staging validation and explicit approval. Do not modify the live RPC grants or introduce a migration as part of this documentation-only review.

## Explicit non-actions

- No production database writes or migrations.
- No grants, RLS policies, functions, or indexes modified.
- No changes to RAFIQ URLs, routing, DNS, Cloudflare Pages, or Supabase project configuration.
- Existing PR #199 was not modified, merged, or deployed.
- This review update is documentation only; it does not implement any database hardening.


## Live catalog reconciliation — 2026-12-14

A fresh read-only SQL verification against project `qmuxaehrahfsnabyjens` was performed after the historical 2026-12-11 observations above. It returned 50 public-schema SECURITY DEFINER functions, zero executable by `anon`, and 19 executable by `authenticated`. For `public.rafiq_submit_partner_application(jsonb)`, effective EXECUTE was false for `anon`, `authenticated`, and `PUBLIC`, and true for `service_role`; its function configuration uses an empty `search_path`. The same snapshot found five public-schema `anon` SELECT policies. These are read-only observations, not changes to production. The partner-form caller/grant mismatch is an item for a separate implementation review; no grant, RLS policy, function, or Edge Function was changed.
