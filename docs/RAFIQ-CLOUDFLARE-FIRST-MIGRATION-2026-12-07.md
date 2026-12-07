# RAFIQ Cloudflare-first migration — 2026-12-07

## Goal and safety boundary

Move only verified, currently used HTTP routes from the legacy Render service to the existing Cloudflare Pages project, keeping the existing Supabase project as the data/auth system. Cloudflare Pages + Pages Functions is the preferred free hosting target. Do not delete or suspend Render until every route and external caller has been inventoried, migrated, tested on a preview, and explicitly approved for cutover.

- Production origin remains https://rafiq-lebanon.pages.dev/.
- Existing Supabase project remains qmuxaehrahfsnabyjens.
- No new Supabase project, D1 database, paid Cloudflare Workers plan, paid AI provider, or other paid service is required for this phase.
- No schema migration, database write, secret rotation, Telegram webhook change, WhatsApp/Kapso reactivation, or production deployment is included.
- WhatsApp sending, automatic replies, Kapso, Meta webhooks, and startup broadcasts stay disabled.
- Telegram's sole production receiver remains the existing Supabase Edge Function at /functions/v1/telegram-webhook; never repoint it to Render or Cloudflare.

## Route inventory from the current main source

| Route / capability | Current evidence | Migration decision |
|---|---|---|
| GET /api/status | Existing Pages Function already returns a health response | Keep on Pages |
| POST /api/agent/chat | public/agent.html calls this route; Pages stub returned 410 | Phase 1: implement a free, deterministic, read-only guided responder on Pages |
| POST /api/agent/draft | Present in Render server; no current browser caller found in repository search | Do not port until a live caller and authorization contract are identified |
| POST /api/agent/outreach-draft | Present in Render server; no current browser caller found | Do not port until verified |
| POST /api/channel/draft | Present in Render server; no current browser caller found | Do not port until verified |
| GET /api/barcode/qr/:code | Present in Render server; depends on issued_barcodes and private Supabase credentials; no current browser caller found | Keep on Render until dependencies and caller are verified; do not expose service-role credentials on Pages |
| POST /api/telegram/webhook | Old Render route exists, but current documented production receiver is Supabase Edge Function | Keep Supabase as sole receiver; do not migrate this route |
| WhatsApp/Meta/Kapso endpoints | Retired/disabled in source and runtime configuration | Keep retired; do not recreate |

## Phase 1: public guide assistant on Pages

The Pages Function at functions/api/agent/chat.ts provides static, rule-based answers only. It performs no database access, does not call paid AI APIs, does not store messages, does not send messages, does not accept care bookings or applications, and does not reveal internal credentials. It enforces a small JSON body/message limit and rejects untrusted browser origins. Emergency and medication/diagnosis questions are handled with safe guidance. The optional AI binding and provider keys are deliberately not required.

The free Workers plan currently documents 100,000 requests/day and 10 ms CPU per invocation. Pages static asset requests are free and unlimited; Pages Function invocations count against the Workers Free request quota. This assistant is deliberately lightweight to fit the free plan. Exceeding the daily function quota may cause function requests to fail until reset; static directory pages remain independently served. No paid plan is required by this design.

## Phase 2: route-by-route parity and cutover gates

Before suspending Render:
1. Inspect all Render routes, scheduled jobs, inbound integrations, external callers, custom domains, disks, and runtime secrets without printing secret values.
2. Confirm which routes are actively called using access logs/metrics. Do not interpret missing request logs as proof that a route is unused.
3. For every active route, define its target: Pages Function for lightweight stateless HTTP; existing Supabase Edge Function for data/auth/webhooks; do not create D1 or duplicate data stores.
4. Preserve the exact request/response contract and authorization rules. For admin operations, validate Supabase Auth user identity and the database is_admin() plus active profiles.role/status. Never trust user_metadata for admin access.
5. Keep service-role credentials server-side only. Never copy them into static assets or client-side environment variables.
6. Add isolated tests for valid/invalid auth, CORS, payload size, rate limiting, and expected response shape. Do not send live messages or mutate production customer data in tests.
7. Deploy only to a Cloudflare Preview deployment and run smoke tests for static pages, PWA, admin login/denial, CV service links, and the public assistant.
8. Obtain explicit user approval before production merge/deploy and before suspending Render.
9. After an approved cutover, retain Render configuration and rollback capability for a defined observation window; suspend only after verifying no new traffic and no dependency errors.

## Rollback

If a preview or production check fails, revert the relevant Pages Function commit/PR. Do not alter the Supabase schema or Telegram webhook as a rollback shortcut. Keep the Render service and its environment unchanged until cutover approval.
