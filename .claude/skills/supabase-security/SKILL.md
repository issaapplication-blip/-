---
name: supabase-security
description: "Review RAFIQ Supabase schema, RLS, functions, authentication, and secrets without unsafe production writes."
---

# Supabase Security

## RAFIQ Telegram webhook constraints
- The deployed `telegram-webhook` Edge Function is version 53 at the last verified deployment. Check the live version before deploying a replacement.
- Preserve fail-closed Telegram webhook secret validation, atomic update claiming/idempotency, retryable failure handling, and server-side rate limiting.
- Telegram may provide a user-confirmed WhatsApp handoff link to `https://wa.me/96181506299`; do not restore Telegram-to-WhatsApp reply relay or send manager reports to Telegram.
- Do not store Telegram request text or clinical documents server-side under the current approved workflow. Never modify Supabase secrets or migrations without exact approval.

## Known RAFIQ context
- Supabase project ref previously identified: `qmuxaehrahfsnabyjens`
- Verify project identity and status before any operation.

## Security requirements
- Default to read-only inspection.
- Never alter production schema, migrations, RLS, grants, policies, authentication settings, Edge Functions, storage policies, or secrets without explicit approval for the exact operation.
- Never request, print, expose, or commit secret values. Do not place secrets in skill files, logs, screenshots, or issue descriptions.
- Treat client-side hiding as insufficient. Enforce patient and manager authorization in database policies and server-side functions.
- Patient follow-up data must be manager-only unless the owner explicitly authorizes another role. Do not expose patient records to centers, staff, or other users by default.
- Do not store prescriptions, prescription images, reports, or diagnoses under the current RAFIQ constraints.
- Respect retention requirements only when confirmed in the current approved specification; do not infer or silently change retention periods.
- Never seed fake patient/institution records in production.

## Review workflow
1. Verify project ref, organization, and status.
2. Inspect schema, grants, RLS enablement, policies, functions, and storage access using read-only methods.
3. Identify tables without RLS, permissive policies, broad grants, SECURITY DEFINER risks, and client-exposed secrets.
4. Trace access paths for anon, authenticated, manager/admin, partner, and staff roles.
5. Provide evidence and a proposed remediation plan.
6. Obtain explicit approval before applying migrations or changing policies.
7. Test with role-specific identities in a non-production environment; do not use real patient data.

## Report
List each finding with affected object, exploitability, evidence, recommended fix, and whether a change was actually applied.
