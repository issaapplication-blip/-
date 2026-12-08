# RAFIQ UI implementation plan — 2026-12-08

## Scope
- Add one consistent top navigation bar to pages using the shared language engine: three-dot menu physically at the left, language selector physically at the right, and a vertical language list.
- Preserve the existing five languages, translations, page content, approved logo, and current routes.
- Add the same navigation to the protected admin page without changing authentication, MFA, CAPTCHA, Supabase, or production settings.
- Group CV and Cover Letter requests, documents, and approved files into one admin file.
- Keep the four medical specialties in the existing horizontal-scroll admin navigation. Within each specialty, show a list of individual center files; opening a file displays only that center's details, linked staff accounts, offers/prices, QR coupons/redemptions, contracts, and documents. Hide all other centers and unrelated incoming discount submissions while the center file is open.
- Scope offer, coupon, staff, and contract-document controls to the selected center. Keep contract archive access available for that selected center even if its contract is not yet active.
- Branch information is displayed only if already present on the center record. The current `rafiq_partners` schema has no persisted branches field, so no branch records are fabricated or added by this UI-only change.

## Safety boundaries
- Base: Cloudflare Pages preview branch `admin-cleanup-navigation-20261208`.
- Work on a dedicated feature branch and open a stacked PR against the preview branch.
- No changes to `main`, no merge, no production deployment, no Supabase schema/data changes, no secrets or messaging changes.
- No Render usage or fallback.

## Verification
- Inspect the final diff for unrelated changes.
- Validate the admin inline JavaScript syntax and run available GitHub Actions / Cloudflare Pages preview checks.
- Report browser visual verification separately if unavailable.
