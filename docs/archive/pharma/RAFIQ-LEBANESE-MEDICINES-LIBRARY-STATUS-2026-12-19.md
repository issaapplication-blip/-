# RAFIQ Lebanon National Medicines Library — Archive Record

**Snapshot date:** 2026-12-19  
**Canonical production URL:** https://rafiq-lebanon.pages.dev/  
**Live medicine search:** https://rafiq-lebanon.pages.dev/pharmacies.html  
**Production branch:** `ui-rafiq-global-header-and-s`  
**Archive branch:** `archive/rafiq-complete-2026-12-18` (never connected to Cloudflare Pages)

## Purpose and source hierarchy

This archive records the current verified state of the RAFIQ national medicines library. The live catalog remains in the existing Supabase project; this document is an archival status record, not a database backup or a substitute for the live source of truth.

Source priority:
1. Lebanese Ministry of Public Health (MOPH), including the National Lebanese Drug Index (LNDI), registration records, marketed-drug list and dated public-price lists.
2. Order of Pharmacists of Lebanon and Order of Physicians of Lebanon only for professional/pharmacy or practitioner directory validation; neither substitutes for MOPH medicine registration.
3. WHO ATC/DDD, EMA and FDA as secondary classification or reference sources only; they do not establish Lebanese registration or market status.

## Verified production snapshot

- Catalog table: `public.rafiq_medication_catalog` — 10,928 rows.
- Published + marketed: 5,776 rows.
- Public-search eligible: 4,814 rows, requiring published status, marketed status, a non-null official registration-verification timestamp, and a non-empty registration number.
- Archived public-catalog snapshot: `docs/archive/pharma/RAFIQ-LEBANESE-MEDICINES-VERIFIED-CATALOG-2026-12-19.jsonl` — 4,664 consolidated catalogue cards containing all 4,814 source registration variants; 4,269 cards have complete identity fields and 395 records with incomplete identity fields are preserved individually.
- Snapshot validation: all 4,664 JSONL lines parse successfully; source-record counts sum to 4,814; no duplicate complete-identity keys remain in the snapshot.
- Main MOPH price-list source: https://www.moph.gov.lb/storage/pharmaceutical/drugs-public-price-list/drugs-public-price-list-2026/drugs-public-price-list-3-12-2026/webmarketed20261203-14-12-2026.xls (price effective date 2026-12-03; list published 2026-12-14; source checks 2026-12-14 through 2026-12-19).
- Official MOPH LNDI staging: 5,822 source records.
- Exact LNDI matches: 4,399 source records resolving to 4,238 distinct catalog targets.
- Unresolved LNDI records: 1,423 (578 multiple-candidate, 94 pending, 751 unmatched).
- RLS remains enabled on the medicine catalog and LNDI staging tables. The public search is read-only and the existing access policies were not changed by the search release.

## Duplicate and identity audit

Current read-only audit:
- 342 repeated-identity groups across the complete catalog, with 376 excess rows under the normalized identity comparison.
- 141 repeated-identity groups in the publicly searchable subset, with 154 excess rows.
- Zero fully identical rows when comparing all medicine fields other than the row ID and created/updated timestamps.
- Among the 141 public repeated-identity groups, 139 have multiple registration numbers, all 141 have multiple MOPH codes, 99 have multiple manufacturers, 63 have multiple countries, and 5 have multiple price pairs.

- Under the strict complete-identity rule used by the correction, 137 groups / 150 excess public rows can be consolidated safely; 4 repeated groups / 4 excess rows contain incomplete identity fields and remain separate pending manual source verification.

**Important:** repeated identity is not proof of a duplicate database record. Several entries represent separate official registration codes, manufacturers, countries or price records. The catalog also has foreign-key relationships from LNDI staging and pharmacy-availability reports. Do not delete or merge physical rows without a reviewed field-level reconciliation, relationship migration, backup and explicit approval.

The production search release currently suppresses repeated result cards. The next correction must preserve every distinct registration/MOPH/manufacturer/country/price variant within a consolidated medicine card, and must not merge incomplete or ambiguous identities merely because missing fields act as wildcards. This preserves official records while avoiding repeated medicine cards.

## Search currently available

The live page is reachable from the homepage and at `/pharmacies.html`. Quick-access controls are provided for:
- RAFIQ members: trade name or generic/active ingredient.
- Doctors: active ingredient, ATC code and strength.
- Pharmacists: trade name, registration number and MOPH code.

Searchable fields currently include name, brand, active ingredient, ATC code, strength, registration number and MOPH code. The page displays available official registration verification dates and dated prices. Search results are restricted to published, marketed and officially registration-verified records.

## Safety and publication rules

- Do not publish draft, non-marketed, unverified or unresolved medicines as verified public results.
- Do not infer Lebanese registration from WHO/EMA/FDA approval or professional-syndicate membership.
- Do not provide diagnosis, prescribing, dosage-change or substitution advice.
- Availability reports are not reservations or stock guarantees; users must confirm directly with the pharmacy.
- Keep the existing Supabase project and RLS policies. Never expose a service-role key.
- Preserve the canonical URL and all existing page routes.

## Production release record

- PR #300: verified medicine search and conservative repeated-card suppression — merged.
- PR #301: private-page clean-URL response headers — merged.
- Latest verified Cloudflare Pages production deployment: `5159c26b`, successful.
- Production commit: `8904329a1d99f78a8964f12db44e0effee1602f9`.
- Production branch remains `ui-rafiq-global-header-and-s`.

## Remaining work

1. Correct result grouping to preserve all distinct official registration variants in one card without losing registration numbers, MOPH codes, manufacturers, country of origin or price differences.
2. Add complete Arabic/English search support based only on verified Arabic aliases or official source text; do not invent transliterations.
3. Add therapeutic-class and dosage-form filters based on verified ATC and official catalog fields. Do not fabricate therapeutic indications.
4. Complete mobile/desktop interaction tests for the live search, no-results/error states and variant display.
5. Reconcile the 1,423 unresolved LNDI records only through exact, evidence-backed matches and retain a review queue for ambiguous cases.



## Variant-preservation correction in progress
- Pull request: https://github.com/issaapplication-blip/-/pull/302
- Latest preview build for commit `f6d03842cc4c250d7d404e77992a3d4190a42e7e` succeeded at https://5ac05dc1.rafiq-lebanon.pages.dev/pharmacies.html.
- GitHub browser QA workflow run #355 completed successfully, including the isolated static build and Playwright browser checks.
- The correction groups only complete, exact medicine identities; preserves all distinct official registration variants and linked availability reports; and keeps incomplete identities separate.
- PR #302 remains open and has no submitted review approval. It has not been merged; the canonical production page remains unchanged until the protected production branch accepts the reviewed PR.
