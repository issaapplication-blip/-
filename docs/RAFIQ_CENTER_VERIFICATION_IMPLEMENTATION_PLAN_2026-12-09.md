# RAFIQ partner-centre verification — implementation plan

Date: 2026-12-09  
Target preview: \`https://ui-rafiq-global-header-and-s.rafiq-lebanon.pages.dev/admin\`  
Working branch: \`feat/rafiq-center-verification-20261209\`

## Goal

Add a private, admin-controlled history of verification reviews inside each centre's existing RAFIQ admin file. This covers the four contracted partner categories: laboratories, radiology centres, physiotherapy centres, and medical-equipment centres.

The record confirms only that RAFIQ reviewed information and evidence submitted by the centre. It is not a government licence register, accreditation, clinical quality rating, or endorsement.

## Admin workflow

- Each centre file contains its own verification panel.
- Review status: not started, under review, information verified, or not verified.
- Capture the source/issuing body, internal reference, optional expiry date, evidence checklist, review confirmation, written basis, and private notes.
- Each save appends a new history record; earlier decisions are retained rather than overwritten.
- Marking a review as verified requires an explicit evidence-reviewed confirmation and written basis.
- A past expiry date prevents a new verified status.
- Review history is visible only inside the authenticated manager page.

## Data and security design

- Add one additive table, \`rafiq_partner_verification_reviews\`, to the existing Supabase project \`qmuxaehrahfsnabyjens\`.
- Enable RLS. Authenticated admins can read the history; no browser role receives direct insert, update, or delete permission.
- Save through a narrow RPC. The internal SECURITY DEFINER function checks \`auth.uid()\` and \`public.is_admin()\`, fixes the search path, validates inputs, and appends one review row. The public RPC wrapper is SECURITY INVOKER.
- No licence number, reviewer note, checklist, or uploaded document is exposed in the public directory.
- No public verification badge is added.

## Release boundaries

- No changes to OAuth, MFA, CAPTCHA, partner-device policy, customer QR redemption, or messaging.
- No existing centre, offer, QR, contract, CV, or public directory records are deleted or rewritten.
- No new Supabase project, paid service, Render fallback, or main-branch commit.
- The migration is additive and must be applied to the existing Supabase project before the new panel can save or display review history.
- The code should be deployed only after the migration requirement is resolved; the preview alias must remain the exact owner-shared URL.

## Verification

- Static tests assert admin-only RLS, the append-only write boundary, input validation, and the evidence gates.
- Check the embedded admin JavaScript syntax.
- Run the applicable Bun tests and Cloudflare Pages build.
- Inspect the final PR and preview deployment separately from the production site.
