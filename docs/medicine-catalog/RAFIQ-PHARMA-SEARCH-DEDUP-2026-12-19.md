# RAFIQ Pharma — Search and duplicate-result controls

**Execution date:** 2026-12-19  
**Application branch:** `feat/rafiq-pharma-search-dedup-2026-12-19`  
**Intended production branch:** `ui-rafiq-global-header-and-s`  
**Canonical URL:** https://rafiq-lebanon.pages.dev/  
**Pharmacy/medication route:** https://rafiq-lebanon.pages.dev/pharmacies.html

## Verified database state before application changes

- `public.rafiq_medication_catalog`: 10,928 rows.
- Published and marketed records: 5,776.
- Records with `registration_verified_at`: 4,734.
- Records missing active ingredient: 6,194.
- Official LNDI staging: 5,822 source rows — 4,061 exact matches resolving to 3,900 distinct catalog targets; 827 multiple-candidate, 112 pending, and 822 unmatched.
- RLS remains enabled. The catalog's public SELECT policy exposes only rows where `publication_status='published'` and `market_status='marketed'`.

## Duplicate assessment

A comparison using normalized medication name, active ingredient, strength, dosage form, presentation, and ATC code identified 344 repeated-identity groups (378 excess rows) across the full catalog. In the published/marketed subset, 183 groups contain 200 excess result rows. Sixteen full-catalog groups contain different publication/market statuses. A stricter comparison of every catalog field except row ID and creation/update timestamps found zero fully identical duplicate rows. No catalog rows were deleted or merged: the existing records contain metadata/status distinctions and are referenced by official staging and pharmacy-availability relationships. Deleting them without a reviewed field-level merge would risk losing source or publication information.

The public search UI filters to `publication_status='published'`, `market_status='marketed'`, a non-null `registration_verified_at`, and a non-null/non-empty `registration_number`. This yields 4,814 publicly searchable official-registration records from the current snapshot. The public search UI also suppresses repeated result cards using a normalized identity key comprising name, active ingredient, strength, dosage form, presentation, and ATC code. When repeated records share that identity, the displayed record is selected by metadata completeness and missing non-conflicting fields are filled from its sibling. This is presentation-layer deduplication; it does not claim that the underlying catalog table has been physically deduplicated.

## Application changes

- Search description explicitly supports RAFIQ members, doctors, and pharmacists.
- Added quick-access search shortcuts for the three audiences; all use the same public, read-only search.
- Search remains available by name, brand, active ingredient, ATC code, strength, registration number, and Ministry code.
- Query length is limited to 100 characters and wildcard metacharacters are removed before ILIKE filters are built.
- Exact and prefix name matches rank ahead of broader matches.
- Repeated medication cards are collapsed before rendering.
- Registration verification timestamp is displayed when present.
- Homepage pharmacy-directory card now states that the search directory is available, not “coming soon”.
- Existing canonical URL, route, Supabase project, source links, and RLS access policy are unchanged.
- Fixed a literal escaped newline in the page script tail so initial page loading executes the initial search.

## Validation

- Updated `public/pharmacies.html` script passed JavaScript syntax compilation.
- The public catalog query continues to apply the existing published + marketed filters.
- No database rows, RLS policies, or publication statuses were modified.
- No deployment has been performed by this documentation snapshot; deployment status must be checked after the PR is merged.
