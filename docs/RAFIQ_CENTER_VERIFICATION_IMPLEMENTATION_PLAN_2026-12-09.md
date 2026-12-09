# RAFIQ partner-centre verification — implementation plan

Date: 2026-12-09  
Base: `ui/rafiq-global-header-and-specialty-files-20261208` (stacked on open PRs #162–#164)

## Goal

Add a narrowly scoped, admin-controlled record of verification for RAFIQ's four contracted partner categories: laboratories, radiology centres, physiotherapy centres, and medical-equipment centres. The feature records that RAFIQ reviewed submitted institutional information and relevant evidence. It is not a medical quality rating, government licence, accreditation, or clinical endorsement.

## Admin workflow

- Add a verification panel inside the selected centre's existing admin file.
- Track review state, licensing authority/reference where relevant, expiry date where applicable, a flexible document checklist, evidence-review confirmation, private review basis, and private notes.
- Only an active RAFIQ admin may read or change the internal verification record.
- Marking a centre as verified requires an explicit evidence-reviewed confirmation and a written verification basis.
- A supplied licence expiry date in the past prevents a new verified state.

## Public directory

- Publish only a minimal badge record containing the partner ID, verification timestamp, and optional validity date.
- Public readers can see the badge only while the partner is both active and published, and while its stated validity date has not passed.
- The badge text is “تم التحقق من بيانات المركز” and explicitly does not claim formal accreditation or certify clinical quality.
- No licence numbers, reviewer notes, checklist details, identity documents, or internal contract records are exposed publicly.

## Data and security design

- Add an admin-only `rafiq_partner_verifications` table for private review metadata.
- Add a minimal `rafiq_partner_verification_badges` table for the public badge only.
- Add one SECURITY INVOKER RPC that atomically saves the private review and creates/removes the public badge. It checks `public.is_admin()`, validates status and field lengths, and enforces the evidence confirmation before publication.
- Apply RLS to both tables. Keep detailed review data admin-only; grant anonymous access only to the badge's three safe columns and only for active, published partners with unexpired validity.
- Do not change authentication, MFA, CAPTCHA, partner access rules, existing public partner fields, or unrelated workflows.

## Scope boundaries

- No direct Supabase DDL, data, policy, or function changes during this code task.
- Add an additive migration file for review; it must be reviewed and explicitly approved before application to the existing project `qmuxaehrahfsnabyjens`.
- No deployment, merge, push to `main`, Render, paid service, public claim of government approval, or automated outbound messaging.
- Hospitals remain in their existing MoPH-backed directory and are not silently included in this contracted-partner workflow.

## Verification

- Extend static Cloudflare Pages tests for the migration's security boundaries, the admin verification panel, and the public badge rendering.
- Check JavaScript syntax for the admin inline script and public directory script.
- Run applicable Bun tests/build checks where a local runtime is available; report blocked checks explicitly.
