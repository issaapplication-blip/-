# Implementation Plan — RAFIQ Medical Sources

Spec: `docs/superpowers/specs/2026-12-09-rafiq-medical-sources-design.md`
Base: `ui/rafiq-global-header-and-specialty-files-20261208`
Feature branch: `feature/rafiq-medical-sources-20261209`

## Global constraints
- Never touch `main`, production deployment, Supabase schema, authentication, MFA, CAPTCHA, QR, partner contracts, or centre verification decisions.
- Keep ClinicalTrials.gov public and read-only; keep openFDA lookup inside the existing admin equipment section.
- No secrets, API keys, dependencies, database persistence, or patient data.
- Do not label a ClinicalTrials.gov listing as government-approved or guaranteed recruiting.
- Do not turn openFDA enforcement results into public alerts or recall-lifecycle tracking.

## Task 1 — Define and test API query/normalization behavior
Files:
- Create `public/js/rafiq-clinical-studies.js`
- Create `public/js/rafiq-openfda-admin.js`
- Create `tests/functions/medical-sources.test.ts`

RED tests first:
- Reject blank/oversized query text and strip Lucene/API query syntax characters.
- ClinicalTrials URL uses `query.cond`, `query.locn=Lebanon`, bounded page size, and recruiting-only filter only when selected.
- Normalize only studies with at least one `LocationCountry === "Lebanon"`; do not accept Lebanon, Virginia as a Lebanese site.
- openFDA query construction selects only the approved device classification and enforcement endpoints, uses a fixed result limit, and safely escapes query text.
- Rendered copy must distinguish FDA U.S. reference data from Lebanese authorization and must not call enforcement data a public alert.

Expected RED: tests fail because modules/functions do not exist yet.

GREEN:
- Implement small pure URL, sanitizer, and normalization helpers exported from the two browser modules.
- Add guarded DOM initializers so importing helpers in tests has no browser side effects.
- Run the focused test and the full repository test suite.

## Task 2 — Build the public ClinicalTrials.gov page
Files:
- Create `public/clinical-studies.html`
- Update `public/i18n.js`
- Update `public/index.html`
- Update `public/js/rafiq-clinical-studies.js`

Steps:
1. Build a mobile-first page using the existing empty shared topbar and language engine.
2. Add the shared menu item and homepage static-menu link without changing the four-service horizontal row.
3. Provide condition search and a recruiting-only filter; show up to 10 exact-Lebanon studies with NCT ID, title, status, sponsor, Lebanese sites, last update, and official source link.
4. Show source-submission, recruitment-status, and no-medical-advice disclaimers.
5. Handle loading, empty results, API errors, and retry.

Expected: page is readable on mobile, API calls are bounded, all displayed study locations are confirmed as Lebanon, and every result links to ClinicalTrials.gov.

## Task 3 — Add private openFDA equipment review helper
Files:
- Update `public/admin.html`
- Update `public/js/rafiq-openfda-admin.js`

Steps:
1. Add an internal-only lookup panel to the existing medical-equipment admin category.
2. Offer separate device classification and enforcement-record searches.
3. Display device name, product code, FDA class/specialty, recall classification/status/date, product description, and source link only when returned.
4. Show a persistent warning that FDA reference data is not Lebanese authorization or a quality endorsement and must not be used to issue public alerts.
5. Do not save lookup results, change partner verification state, or modify the partner record.

Expected: tool is only present in the authenticated admin page; all lookup results are ephemeral and read-only.

## Task 4 — PWA, build, and regression coverage
Files:
- Update `public/sw.js`
- Update `ops/build-cloudflare-pages.sh`
- Update `tests/functions/cloudflare-pages.test.ts`
- Update `public/sitemap.xml` if public sitemap conventions require the new public page.

Steps:
1. Bump the RAFIQ service-worker cache version and include the new public page and its script.
2. Keep API responses excluded from service-worker caching.
3. Assert the new page is included in the Pages bundle and linked in the shared menu.
4. Assert openFDA markup is only in the private admin file and no new public recall-alert UI is added.
5. Run all tests and Cloudflare Pages build checks.

## Task 5 — Review and handoff
- Inspect every changed file and the full diff.
- Verify all tests/build checks from fresh CI evidence.
- Open a PR from the feature branch to `ui/rafiq-global-header-and-specialty-files-20261208`.
- Do not merge the PR or change the shared preview alias until the user explicitly approves.
- Report the PR, exact scope, test evidence, and remaining limitations.
