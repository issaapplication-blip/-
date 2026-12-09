# RAFIQ Medical Sources — Design

Date: 2026-12-09

## Intent
Add two read-only reference capabilities that improve RAFIQ's information quality without changing its core role as a Lebanon medical-centre directory:
1. A public, Arabic-first ClinicalTrials.gov search page focused on studies with registered sites in Lebanon.
2. A private openFDA lookup panel inside the existing medical-equipment area of the authenticated RAFIQ admin page.

## Why these two capabilities
- ClinicalTrials.gov can help visitors discover registered studies, their sponsor-submitted status, conditions, and Lebanese study locations.
- openFDA can help RAFIQ administrators cross-check generic device classification and FDA-published device enforcement records while reviewing equipment-related information.

## Goals
- Keep the public studies page informational and read-only.
- Filter ClinicalTrials.gov results to records that explicitly contain at least one location whose country is exactly Lebanon.
- Show source links, record status, last-update information where available, and clear limitations.
- Keep openFDA controls inside the existing authenticated admin equipment category; do not expose an openFDA recall-search page publicly.
- Use official public APIs directly from the browser, with bounded queries and small result limits. No API key or paid service is required for the first release.
- Preserve the existing Arabic-first, mobile-first RAFIQ layout, shared language menu, and PWA behavior.
- Keep all work on a feature branch and propose it through a PR to the existing preview branch.

## Non-goals
- No clinical advice, diagnosis, treatment recommendations, patient matching, eligibility decisions, bookings, or trial enrollment.
- No automatic centre, supplier, product, or device verification/approval.
- No public safety alerts or recall-lifecycle tracking based on openFDA enforcement records.
- No patient data collection, personal health data storage, or new Supabase tables/functions.
- No changes to Google login, MFA, CAPTCHA, device approvals, QR workflows, production/main, or existing centre contracts.

## Safety and data interpretation
- ClinicalTrials.gov records are submitted and updated by study sponsors/investigators. Listing does not mean the U.S. government reviewed or approved the study's safety or scientific merit. Recruitment status is sponsor-reported and visitors must contact the study team directly to confirm.
- openFDA data is U.S. regulatory reference data. It does not establish Lebanese authorization, import legality, device availability, clinical quality, or suitability. FDA says device enforcement reports should not be used to issue public alerts or track recall lifecycle; therefore this lookup stays inside admin and is clearly labelled as an internal reference only.
- Neither source replaces Lebanese Ministry of Public Health requirements or independent document checks.

## Approaches considered
1. **Direct browser calls to official APIs (chosen):** no backend secrets, no new Supabase schema, each visitor's requests are rate-limited by the upstream service's client-IP limits, and the feature remains read-only. Queries and result counts are bounded.
2. Server-side proxy through Cloudflare Pages Functions: centralizes traffic and may put all users behind shared upstream egress limits; adds server logic and deployment surface without a present need.
3. Store imported API data in Supabase: adds freshness, retention, migration, and RLS responsibilities that are not justified for a live read-only lookup.

## User experience
- Add `/clinical-studies.html` as a separate item in the shared RAFIQ menu. The page offers a condition search, optional recruiting-only filter, and result cards containing NCT ID, title, status, sponsor, Lebanese locations, and source link.
- Add an internal openFDA panel to the existing `service-medical_equipment_center` section. Admin can search a device name/model for FDA generic classification and published enforcement records. It does not write to the partner verification history and never changes a centre's status.
- Add the page and script to the PWA cache list; API responses themselves are not cached by the service worker.

## Constraints and implementation calls
- Reuse the current Cloudflare Pages static bundle and existing Supabase-authenticated admin page.
- No new dependencies.
- Use only bounded GET requests; validate and normalize query text before building API query expressions.
- Exact-country filtering for ClinicalTrials.gov results is performed on returned location records, not merely by matching the word “Lebanon” in a free-text location field.
- Return concise error states for no results, upstream limits, and temporary network failure.
- The feature remains separate from RAFIQ's four contracted service categories and CV/Cover Letter service.
