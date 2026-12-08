# RAFIQ UI implementation plan — 2026-12-08

## Scope
- Add one consistent top navigation bar to pages using the shared language engine: three-dot menu physically at the left, language selector physically at the right, and a vertical language list.
- Preserve the existing five languages, translations, page content, approved logo, and current routes.
- Add the same navigation to the protected admin page without changing authentication, MFA, CAPTCHA, Supabase, or production settings.
- Group CV and Cover Letter requests, documents, and approved files into one admin file.
- Keep each medical specialty as one horizontal-scroll admin file. Inside a specialty file, show only that specialty's centres, offers, QR coupons/redemptions, contracts, and pricing documents. Keep existing server-side/RLS authorization and storage behavior.

## Safety boundaries
- Base: Cloudflare Pages preview branch `admin-cleanup-navigation-20261208`.
- Work on a dedicated feature branch and open a stacked PR against the preview branch.
- No changes to `main`, no merge, no production deployment, no Supabase schema/data changes, no secrets or messaging changes.
- No Render usage or fallback.

## Verification
- Inspect the final diff for unrelated changes.
- Run available offline checks for syntax/build if the repository toolchain is available; report checks not executable as blocked rather than passed.
