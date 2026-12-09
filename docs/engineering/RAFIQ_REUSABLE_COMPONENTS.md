# RAFIQ reusable engineering components

This is the working component catalog for future RAFIQ development. Treat it as a reuse-first reference, not permission to change production. Verify the current branch and source before reusing any component; PRs may be stacked and a feature may not yet be deployed.

## Product and release invariants

- RAFIQ is an Arabic-first, RTL, mobile-first informational directory and approved-partner advertising platform, plus the separate CV and Cover Letter service.
- The four health-service categories remain: medical laboratories, radiology/imaging, physiotherapy, and medical equipment sale/rental.
- The public directory is informational. Do not promise appointments, availability, or bookings.
- Keep the existing Supabase project `qmuxaehrahfsnabyjens`, Cloudflare Pages as the public hosting target, and the current repository architecture. Do not introduce Render, another Supabase project, paid services, or duplicate infrastructure.
- No merge to `main`, production deployment, production environment/secret change, Supabase migration/data mutation, webhook registration, or real outbound WhatsApp/Telegram message without explicit owner approval for that specific action.
- Keep secrets server-side. Never put service-role keys, bot tokens, passwords, or customer records in browser code, commits, test fixtures, or logs.
- Do not restore retired membership/provider applications, care-request intake, or public provider onboarding unless the owner explicitly changes the product direction.

## Reusable components

| Component | Current source | Reuse contract |
| --- | --- | --- |
| Cloudflare Pages build | `ops/build-cloudflare-pages.sh` | Build the static site into `dist/`; use this script rather than a parallel build pipeline. |
| PWA lifecycle and cache policy | `public/sw.js` | Bump the cache version when static assets change. Keep authenticated/admin/private portal pages and scripts out of shared caches; preserve network-only handling for private scripts. |
| HTTP security and cache headers | `public/_headers` | Reuse existing no-store/noindex protections for admin and partner pages. Review this file whenever a new private route is added. |
| Manager dashboard and navigation | `public/admin.html` | Keep the four service files, CV service, and manager overview distinct. Avoid reintroducing request/QR/contract tables into the overview when the owner has asked for a compact service-folder overview. |
| Admin session gate | `public/js/rafiq-admin-mfa.js` | Reuse the central gate; do not add a second login implementation or weaken Google-only manager authentication. Preserve the current device approval rules. |
| Admin device approval | `public/admin.html` plus the existing Supabase RPCs and device tables | Keep the approved-device limit and phone-led approval workflow. Do not introduce mandatory QR/TOTP for the manager phone unless explicitly requested. |
| Partner account linking | `public/partner-management.html` | Link staff accounts to a specific partner. A staff member must see only the linked partner's data. |
| Partner staff portal | `public/partner-portal.html` | Reuse partner-scoped queries and RLS. Never trust a client-supplied partner ID without database authorization. |
| Offers, coupons, redemptions and settlements | Existing `rafiq_partner_*` tables, manager RPCs, and partner portal | Keep offers approved and date-valid before public display; keep coupon tokens private and one-use; calculate platform fees and partner net amounts from recorded redemption rows; keep USD and LBP separate. |
| Centre verification history | `rafiq_partner_verification_reviews` and the centre-file workflow | Preserve source, validity, evidence review, and private notes behind admin RLS. Do not expose private review notes publicly. |
| Admin aggregate reports | `public/js/rafiq-admin-reports.js` mounted from `public/admin.html` | Read-only, admin-only aggregate reporting. Bounded queries; clear partial/error state; CSV export; no names, phone numbers, uploaded documents, coupon tokens, audit details, or raw personal records. Keep currencies separate. |
| Medical reference lookup | `public/clinical-studies.html`, `public/js/rafiq-clinical-studies.js`, and private equipment lookup `public/js/rafiq-openfda-admin.js` | ClinicalTrials search remains informational and Lebanon-scoped. openFDA equipment lookup remains inside the private admin equipment file; it does not establish Lebanese regulatory approval. |
| Navigation assistant | `public/js/rafiq-navigation-assistant.js` | Reuse for public navigation and directory discovery; do not convert informational links into booking or availability promises. |
| Automated verification | `tests/functions/`, `ops/build-cloudflare-pages.sh`, and existing GitHub Actions | Extend current tests and workflows. Keep CI deterministic/offline by default; mock external systems and never send real messages. |

## Supabase authorization requirements

- The browser uses the existing public/publishable client only. Never expose `service_role` or secret keys.
- Admin reads must be protected by the current `is_admin()`-based RLS policies; partner staff reads must be constrained to the linked `partner_id` using the existing partner-user authorization model.
- Public reads should expose only active, published, approved content. Do not widen a public policy to solve an admin UI error.
- Treat audit logs as sensitive. Reports may aggregate `action` and timestamp counts, but must not expose `user_id`, `record_id`, or `details` to the reporting UI.
- Do not create views for reporting unless they are explicitly secured with `security_invoker = true` on supported Postgres versions and independently reviewed.
- Any future schema change requires a migration review, RLS review, Supabase advisors, and explicit owner approval before production application.

## Admin reporting data contract

- Partner counts: active contracts, grouped by the four approved category keys.
- Offers: active flag plus start/end validity window.
- Coupons: count issuance by `issued_at`; count usage from redemption events in the selected period, not from the status of only recently issued coupons.
- Financials: platform fee amounts from redemption records; outstanding amounts from pending/disputed daily settlements. Never combine USD and LBP.
- CV: count only `application_type = 'CV + Cover Letter'`, exclude `is_test = true`, and never select applicant names, phones, payloads, uploaded files, or payment references.
- PWA: count install events, not unique people or active devices.
- Verification: count review records; do not select private notes or evidence payloads.
- Audit: count event types and total events only; do not fetch or render personal identifiers or the `details` JSON.
- All client-side reads must be bounded. A capped result must be marked partial, not represented as a complete total. A failed query must display unavailable, not zero.

## Required workflow for every future improvement

1. Inspect current open PRs and their base/head branches before editing. Do not duplicate, overwrite, or silently rebase someone else's work.
2. Create a dedicated feature branch and keep changes narrowly scoped.
3. Inspect the actual Supabase schema, RLS policies, and current official docs before writing any Supabase query or migration.
4. Add regression tests for behavior and security boundaries; reuse the current Bun toolchain and build checks.
5. Review the diff for secrets, PII, private cache exposure, stale links, and unrelated changes.
6. Report exact branch, files, CI results, remaining limitations, and the PR link.
7. Stop before merge, deployment, or production data/configuration changes until the owner explicitly approves that action.

## Current work reference

The aggregate manager analytics and CSV work is tracked in PR #168:
https://github.com/issaapplication-blip/-/pull/168

This PR is not merged or deployed. Its CI success does not prove live production health. Re-check its current status and the base branch before continuing.
