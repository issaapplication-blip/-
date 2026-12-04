# RAFIQ platform security and integration review — 2026-12-04

## Scope and method

Read-only review of the current GitHub `main` source, Supabase project metadata and PostgreSQL security metadata, Supabase Edge Function source/configuration, Cloudflare Pages build/security headers, and the connected Telegram/Kapso integration metadata. No production writes, migrations, secret reads into files, webhook edits, message sends, account changes, or deployment actions were performed.

## Verified platform state

- The existing Supabase project `qmuxaehrahfsnabyjens` is `ACTIVE_HEALTHY`; it was preserved.
- All 73 relations returned from the public schema have RLS enabled.
- The `private_documents` Storage bucket is private, has a 10 MiB object limit, and permits PDF, DOC, DOCX, JPEG, and PNG MIME types.
- Storage object policies scope user access to paths whose first folder matches `auth.uid()`; administrative access is guarded by `public.is_admin()` or an explicit active-admin predicate.
- The `is_admin()` helper checks both `profiles.role = 'admin'` and `profiles.status = 'active'`.
- Internal SECURITY DEFINER worker/helper functions are executable only by `postgres` and `service_role`. Authenticated administrative RPCs found by the linter use `is_admin()` or the active discount-reviewer helper before performing privileged work.
- The server-only `rafiq_kapso_webhook_receipts` table has RLS enabled and no public/authenticated table grants; the absence of client policies is intentional.

## Security items requiring follow-up

1. Supabase Security Advisor reports 64 affected objects under its anonymous-access policy check. The explicit anonymous/public policies inspected in the public schema are limited to published hospitals, approved/current discount offers, active/published partner records and offers, and validated partner-application inserts. The broader advisor result remains open for policy-by-policy review; do not blanket-revoke access because that could break the public directory and approved partner workflow.
2. Leaked-password protection is reported disabled. Enable it in Supabase Authentication settings after owner review; this is an Auth service setting, not a SQL migration.
3. The database contains three Auth users and zero verified MFA factors. Enroll and verify MFA for the administrator account before considering mandatory MFA enforcement, to avoid locking out the only active administrator.
4. The current Pages CSP sets `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, and `upgrade-insecure-requests`, alongside HSTS, DENY framing, nosniff, strict referrer policy, and restricted browser permissions. It does not yet define a complete `default-src`, `script-src`, `style-src`, or `connect-src` policy. A stricter CSP requires an inventory of inline scripts and external origins before rollout.
5. Supabase's security linter reports 16 authenticated SECURITY DEFINER RPCs. Source review found active administrator/reviewer guards on the exposed management operations; continue regression-testing these guards. Do not revoke all authenticated EXECUTE grants indiscriminately because that would break legitimate admin workflows.

## Telegram and WhatsApp integration findings

### Telegram bot

- The existing `telegram-webhook` Edge Function is ACTIVE, has Supabase gateway JWT verification disabled, and authenticates Telegram using the `x-telegram-bot-api-secret-token` header with a minimum secret length.
- It uses update receipts for idempotency and a server-side per-chat rate-limit RPC.
- The bot's handler processes private messages and callback queries. It links to the RAFIQ Telegram channel, but the channel itself was not present in the available Telepath archive. The supplied channel invite is private and could not be resolved to a public `@username` or channel ID. Channel-admin permission and automated channel publishing therefore remain unverified.
- The separate `rafiq-agent` Edge Function currently returns HTTP 410 by design. The active Telegram assistant logic is embedded in `telegram-webhook`; do not mistake the retired generic function for the live bot agent.

### WhatsApp → Telegram manager relay

- Kapso's locally recorded plan is Free with a $0 catalog price; its provider subscription state is not live-verified. The connected RAFIQ WhatsApp number is recorded as CONNECTED and one Kapso webhook is active.
- The active webhook targets the existing `kapso-telegram-relay` Supabase Edge Function.
- The deployed function reports `verify_jwt=true`, while Kapso does not send a Supabase user JWT. Supabase edge logs confirm `UNAUTHORIZED_NO_AUTH_HEADER` on repeated inbound webhook deliveries. These requests are rejected at the gateway before the function's HMAC validation runs.
- The function's application code already validates HMAC-SHA256 over the raw request body using a secret retrieved server-side from Vault, filters to inbound events for the configured RAFIQ number, records idempotency receipts, and forwards a bounded summary to Telegram manager chat IDs.
- The relay does not send WhatsApp replies. This preserves the approved manual-only WhatsApp response model.

The companion draft PR tracks the relay source, scopes `verify_jwt=false` to this single HMAC-authenticated endpoint, stabilizes idempotency by WhatsApp message ID, and adds offline regression tests. It does not deploy the function or change the live webhook.

### Public web assistant

- `/agent.html` currently calls the legacy `/api/agent/chat` route, which intentionally returns HTTP 410.
- The page catches that response and falls back to its local FAQ rules, so the page can still display answers, but it is not using the same live agent path as the Telegram bot.
- A unified web/Telegram knowledge layer should be a separate reviewed change. WhatsApp must remain a human-reviewed relay, not an automatic AI reply channel.

## Cost and release policy

- No paid service, subscription, new Supabase project, Render fallback, or new external AI provider was introduced.
- Do not use provider prepaid credits for outbound messaging or tests.
- Do not send real WhatsApp/Telegram messages as tests.
- Do not change production secrets, Auth settings, Storage, schema, Edge Function deployments, webhook registrations, DNS, or `main` without explicit owner approval for that exact action.

## Current change

See PR #145: signed inbound WhatsApp-to-Telegram relay authentication and regression tests. It remains a Draft pending owner review and explicit deployment approval.
