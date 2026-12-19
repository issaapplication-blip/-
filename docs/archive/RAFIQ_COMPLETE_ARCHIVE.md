# RAFIQ Archive

- Repository: https://github.com/issaapplication-blip/-
- Archive branch: `archive/rafiq-complete-2026-12-18`
- Archive purpose: preserved reference snapshot and approved visual assets; never connect this branch to Cloudflare Pages production.
- Canonical production URL: https://rafiq-lebanon.pages.dev/
- Production code, main branch, service URLs, admin URL, partner portal, Supabase, and Cloudflare settings are not modified by this archive update.

## Canonical links
- Home: https://rafiq-lebanon.pages.dev/
- Admin: https://rafiq-lebanon.pages.dev/admin?utm_source=chatgpt.com
- Pharmacies: https://rafiq-lebanon.pages.dev/pharmacies.html?utm_source=chatgpt.com
- Medical equipment: https://rafiq-lebanon.pages.dev/medical-equipment.html?utm_source=chatgpt.com
- Physiotherapy: https://rafiq-lebanon.pages.dev/physiotherapy.html?utm_source=chatgpt.com
- Laboratories: https://rafiq-lebanon.pages.dev/laboratories.html?utm_source=chatgpt.com
- Radiology: https://rafiq-lebanon.pages.dev/radiology.html?utm_source=chatgpt.com
- Join medical equipment: https://rafiq-lebanon.pages.dev/join-medical-equipment?utm_source=chatgpt.com
- Join radiology: https://rafiq-lebanon.pages.dev/join-radiology?utm_source=chatgpt.com
- Join laboratories: https://rafiq-lebanon.pages.dev/join-laboratory?utm_source=chatgpt.com
- Health calculator: https://rafiq-lebanon.pages.dev/health-calculator.html
- Partner portal: https://rafiq-lebanon.pages.dev/partner-portal.html

## RAFIQ FAMILY PASS rules
- Annual family membership with no numerical cap on included family members.
- Membership remains valid until the annual subscription expires.
- Non-members may still use partner services, with a lower discount than FAMILY PASS members.
- Discounts depend on each verified, contracted, and administration-approved partner.
- QR codes are verification-only tokens and must not expose names, phone numbers, or other personal data.
- The archived card image is artwork/reference only; sample details and any sample QR must never be treated as live credentials.

## Exactly five approved visual assets
All five original image blobs are stored in `docs/archive/assets/`:

1. Mobile background — `1797596663414.jpg`
2. Tablet background — `1797600625846.jpg`
3. Desktop background — `1797600634568.jpg`
4. Official approved logo — `rafig-logo.png`
5. RAFIQ FAMILY PASS card artwork — `1797537132635.jpg`

The assets were copied by their verified Git blob SHAs from the merged RAFIQ image branches. The original production asset paths and deployed homepage references were not changed.

## Medicines library archive
- Verified medicines-library status and reconciliation record: `docs/archive/pharma/RAFIQ-LEBANESE-MEDICINES-LIBRARY-STATUS-2026-12-19.md`.
- Public verified medicines snapshot (JSONL, 4,664 deduplicated cards / 4,814 registration variants): `docs/archive/pharma/RAFIQ-LEBANESE-MEDICINES-VERIFIED-CATALOG-2026-12-19.jsonl`.
- The live catalog remains in the existing Supabase project; this archive branch stores the audit record only and is never deployed.
- Do not copy the database catalog into a second production source or delete records to force a cosmetic deduplication. Preserve distinct official registrations and source provenance.

## Storage cleanup boundary
Only obsolete RAFIQ visual duplicates and historical design references may be removed from the ChatGPT Library after the five approved assets are safely archived. Do not delete unrelated Library files, source code, PWA icons required by the app, Supabase data, or production assets. Keep non-image project documents and code.

## Maintenance
- Develop through the normal feature-branch and pull-request workflow.
- Refresh this archive only after an accepted release.
- Never change canonical platform URLs without explicit authorization.
- Never use this archive branch as a production deployment source.
- Supabase backups and Cloudflare exports are separate tasks and are not included here.
