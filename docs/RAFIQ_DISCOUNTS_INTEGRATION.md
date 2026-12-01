# RAFIQ discounts — staged Jotform / Supabase / Cloudflare Pages integration

## Target experience

- Public site remains https://rafiq-lebanon.pages.dev/.
- The homepage displays only offers that management approved, explicitly published, and whose validity dates include the current date.
- Public cards show the centre name and approved discount value, with the offer title, service, validity, terms, and approved coupon code where present.
- The private review page is /discounts-admin.html. It is protected by Supabase Auth plus a database authorization check; knowing the URL does not grant access.
- The Jotform form is an internal management input. It is not linked from the public homepage.

## Data flow

1. A submission arrives from Jotform form 263336649985071.
2. Supabase Edge Function `jotform-discount-webhook` extracts the submission ID only, then fetches the submission and form question labels directly from Jotform using the server-side API key.
3. The function verifies the submission's `form_id`, maps only the approved allowlist of offer and centre fields, and inserts it into `rafig_discount_offers` as `pending_review` + `draft`. Values submitted in Jotform's approval/publication fields are deliberately ignored.
4. The manager and designated reviewers sign in at /discounts-admin.html. Reviewers can record recommendations; only the manager (existing active Supabase admin) can approve, reject, schedule, publish, or pause an offer.
5. The public view `rafig_public_discounts` exposes a strict field allowlist and filters for approved + published + currently valid offers.
6. Cloudflare Pages Function `GET /api/discounts` reads that view with the public Supabase key. The frontend never receives a service-role key.

## Files added or changed

- `supabase/migrations/20261201090000_rafig_discount_campaigns.sql`: additive tables, RLS, manager/reviewer functions, audit records, and public-safe view (applied to the current project on 2026-12-01).
- `supabase/functions/jotform-discount-webhook/index.ts`: verified Jotform submission importer.
- `functions/api/discounts.ts`: public read-only endpoint.
- `public/discounts.js` and `public/index.html`: public offers section.
- `public/discounts-admin.html`: separate manager/reviewer page.
- `docs/RAFIQ_DISCOUNT_APPROVAL_POLICY.md` and `ops/discounts/README.md`: updated rules.

## Required setup after PR review

1. The migration has been applied to the existing project. Review the committed SQL and run Supabase security advisors after deployment; do not apply the migration a second time.
2. The discount migration was applied to the existing Supabase project on 2026-12-01. Do not apply it again. Edge Function `jotform-discount-webhook` is deployed as version 1 with `verify_jwt=false` because Jotform cannot send a Supabase user JWT. It fails closed until the read-only Jotform API key and shared webhook secret are configured; it then re-fetches every submission from Jotform before importing proposals as pending/draft.
3. In Supabase Edge Function secrets, configure:
   - `JOTFORM_API_KEY`: a read-only Jotform API key with the minimum permission needed to read form questions and submissions.
   - `JOTFORM_FORM_ID=263336649985071`.
   - `JOTFORM_WEBHOOK_SECRET`: a new, high-entropy random secret used only for this webhook.
   - Supabase's standard `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` Edge Function runtime bindings must remain available. Never put the service-role key in Cloudflare Pages, HTML, JavaScript, or GitHub.
4. In Jotform, add a webhook to:
   `https://qmuxaehrahfsnabyjens.supabase.co/functions/v1/jotform-discount-webhook?token=<same-secret>`
   Use the webhook settings for the discounts form only. Keep the token private. The function independently re-fetches the submission from Jotform; it does not trust webhook-supplied answer values.
5. Confirm the Supabase Data API exposes the `public` schema for the intended clients. This migration grants only the required table/view privileges explicitly; new tables are no longer automatically exposed by default on current Supabase projects.
6. The preview deployment uses the project's public Supabase publishable key fallback; the key is public by design. Production environment variables have not been changed. Never set the service-role key in Cloudflare Pages.
7. Deploy Pages from the reviewed PR to the existing project and verify the public page with an empty dataset before publishing any real offer.
8. Manager signs in to /discounts-admin.html. To appoint a reviewer, the reviewer must first have an active Supabase Auth account; the manager then assigns that account by email in the dashboard.

## Jotform access restriction — manual prerequisite

The Jotform connector can edit form questions and content but does not expose a supported control to restrict form filling to the owner and named reviewers. A request to change only privacy settings was attempted; the form was not changed. The Jotform team has received capability feedback.

Before using this form with the designated review group, the owner must configure access protection in Jotform's own form settings (for example, account/login restriction or an appropriate protected form option supported by the account). Until that is done, the direct form URL may remain accessible to anyone who has it. The URL is therefore not linked publicly, but hiding the link is not an access-control substitute.

## Current limits / later phases

- No existing Supabase tables are altered or deleted by this migration. It creates new discount-only tables and functions.
- No real Jotform submission is created for testing. Use synthetic fixtures for local tests.
- No automatic reminder emails/notifications are enabled.
- Public view hides offers before their start date and after their end date. The database status is not automatically changed to `expired` yet; scheduled publishing and expiry status transitions need a later scheduler.
- `scheduled_at` is recorded, but scheduled publishing is not active until a trusted scheduler is added.
- No redemption counting, max-use limit, QR redemption validation, customer rating system, monthly PDF reporting, or weekly backups are enabled in this phase.
- A unique coupon code is unique per offer; it is not a one-time-use policy. No max-use limit has been approved.
- WhatsApp auto-replies, WhatsApp outbound messaging, and Telegram broadcasts remain disabled.
- PR #132 remains open and unmerged. Production Pages has not been deployed. Do not merge to `main`, deploy the function, or publish the production site until the PR has been reviewed and approved.
