# RAFIQ — Supabase / Cloudflare Stability Audit

Audit date: 2026-12-13  
Production URL: https://rafiq-lebanon.pages.dev/  
Production branch: `ui-rafiq-global-header-and-s`  
Audit branch: `rafiq/isolated-stability-audit-2026-12-13`  
Production base commit: `d6596a53433925ccbb231ad2318fad38965ca853`

## Scope and safety

This is a read-only inventory and remediation planning document. No production deployment, Supabase migration, RLS policy change, Edge Function deployment, secret rotation, or data mutation was performed as part of this audit. Keep the production URL, production branch, existing Supabase project, and existing records unchanged.

## Verified project state

- The configured Supabase project is `qmuxaehrahfsnabyjens` and reports `ACTIVE_HEALTHY`.
- GitHub production source is `issaapplication-blip/-`, branch `ui-rafiq-global-header-and-s`.
- The production Pages URL is `https://rafiq-lebanon.pages.dev/`.
- Supabase migration history currently reports 108 entries. Earlier repository inventory reported 58 migration files; name/version matching showed migration-history drift that needs a full schema-aware reconciliation before any migration command is considered.
- The latest migration history entry is `20261212222838_notify_admin_on_partner_application`.

## Active Edge Functions inventory

The current Supabase project reports these active functions:

- `public-intake` — version 21; JWT required. Repository source currently returns HTTP 410 (retired).
- `meta-whatsapp-webhook` — version 24; JWT not required.
- `rafiq-agent-free` — version 20; JWT required. Its source contains fixed rule-based replies and points to the approved RAFIQ Pages URL.
- `public-application-intake` — version 27; JWT not required.
- `partner-application-intake` — version 2; JWT not required. Repository source includes payload validation, rate limiting, allowed-origin checks, and the four partner categories.
- `public-pwa-install` — version 20; JWT not required.
- `telegram-webhook` — version 33; JWT not required. Repository source includes the four service categories and Telegram bot handling.
- `jotform-discount-webhook` — version 17; JWT not required. Live source validates a webhook secret, re-fetches the submission from Jotform, verifies the form ID, and inserts a pending-review offer.
- `telegram-webhook-repair-once` — version 17; JWT not required. Live source is a one-time webhook repair endpoint guarded by a query key; it registers and verifies the Telegram webhook. Treat as privileged operational tooling; do not invoke, expose, or modify without a controlled authorization and secret review.
- `rafiq-agent` — version 34; JWT required.
- `public-application-upload` — version 26; JWT not required.
- `kapso-telegram-relay` — version 24; JWT not required. Live source explicitly returns HTTP 410 and states WhatsApp-to-Telegram forwarding is retired.

## Function-source drift requiring reconciliation

These four active Supabase functions do not currently have corresponding source files in the production GitHub repository's `supabase/functions` tree:

1. `telegram-webhook-repair-once`
2. `kapso-telegram-relay`
3. `rafiq-agent-free`
4. `jotform-discount-webhook`

Do not delete or overwrite these deployed functions based only on their absence from Git. Recover their intended source ownership, compare deployed source and environment-variable names without revealing secret values, and add reviewed source snapshots to version control only after confirming they are the canonical implementation.

## Partner application notification path

The repository migration `20261212222838_notify_admin_on_partner_application.sql` defines a trigger on `public.rafiq_partner_applications`. It creates a private notification for each active admin. It also defines user-scoped notification read/update policies and an authenticated insert policy. The table's realtime publication and the admin dashboard subscription were previously inspected.

This confirms that a notification path is implemented in source and database metadata; it does not prove end-to-end delivery to a real admin device. A controlled test with a designated test application and explicit cleanup/retention approval is still required.

## Jotform discount intake

The active deployed webhook is configured for form ID `263336649985071`. Its source re-fetches a submission from Jotform and checks the source form before creating a pending-review offer. Current form metadata was previously inspected and showed zero submissions at that inspection time. End-to-end webhook delivery and insertion have not yet been proven with a real authorized test submission.

## Required next steps

1. Build a complete migration reconciliation report: compare every repository migration file with database migration history, then inspect actual schema objects and dependencies. Do not run `db push`, reset, repair-history, or migration commands until the proposed reconciliation is reviewed.
2. Recover and version-control the four missing deployed function sources, preserving deployed behavior until each has an approved replacement.
3. Add focused tests for partner application validation, notification trigger behavior, Telegram routing, and Jotform webhook verification using mocks or isolated test fixtures.
4. Perform a low-impact read-only production smoke test when browser access is available. Avoid load tests and any test that creates real user, partner, offer, or notification records without explicit approval.
5. Submit a draft pull request for review. Do not merge or deploy without explicit approval.

## Current completion status

- Isolated audit branch created from the verified production base commit.
- Inventory and remediation plan recorded in this branch.
- No production files changed.
- No Supabase data or configuration changed.
- No production deployment performed.
