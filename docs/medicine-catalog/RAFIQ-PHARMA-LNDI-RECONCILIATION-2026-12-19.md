# RAFIQ Pharma — LNDI reconciliation audit

**Execution date:** 2026-12-19  
**Supabase project:** `qmuxaehrahfsnabyjens`  
**Repository:** `issaapplication-blip/-`  
**Production Pages branch:** `ui-rafiq-global-header-and-s`  
**Status:** Database reconciliation updates saved; application deployment intentionally not performed.

## Official source basis

- Ministry of Public Health — Lebanon National Drugs Database: https://www.moph.gov.lb/en/Search/tags/439  
  The Ministry describes this section as official information about pharmaceutical products registered and marketed at MoPH.
- Ministry of Public Health — MediTrack project and integration references: https://www.moph.gov.lb/en/DynamicPages/index/6
- MediTrack API Guide v1.2 (August 2022): https://www.moph.gov.lb/userfiles/files/Programs%26Projects/Barcode%20Program/DF-Meditrack-API-v1_2.pdf

The MediTrack `MOHMedications` API documentation describes registered and unregistered medication records and token-based authentication. This execution used the Ministry's public LNDI records already preserved in RAFIQ staging; it did not bypass API authentication or use credentials.

## Source data present in RAFIQ

- `rafiq_moph_lndi_import_staging`: 5,822 official-source LNDI rows.
- 5,820 rows contain an ingredients description.
- 5,822 rows contain an ATC code.
- The imported index spans 26 source letters and 20 source pages.
- `rafiq_moph_lndi_detail_staging`: 1,871 detailed records; 1,869 include a registration number, 1,870 include a route of administration, and all 1,871 include agent, manufacturer, and country fields.

Source URLs are preserved on each staging row, including Ministry index and detail-record URLs. Raw source rows remain in the staging tables for traceability.

## Reconciliation performed

Matching was restricted to deterministic, source-backed comparisons:

1. Existing exact matches were retained only where staged source values were internally consistent for the target catalog record.
2. Ten previously unmatched source rows were resolved where normalized brand/name, ATC code, and ingredients matched exactly and produced one unique catalog candidate.
3. Sixty-five additional rows were resolved where normalized brand/name, ATC code, ingredients, strength (when supplied), and dosage form (when supplied) matched exactly and produced one unique catalog candidate.
4. A further 154 rows were resolved where normalized brand/name, ATC code, and dosage form matched, source strength was compatible with the catalog value, and any existing nonblank catalog ingredient exactly matched the official source ingredient. Only unique catalog candidates were accepted; blank catalog fields were then eligible for source-backed enrichment.
5. Conflicting target groups and ambiguous candidates were excluded from automatic updates.
6. No ingredient or ATC value was inferred from a trade name.

Current staging reconciliation:

| Status | Source rows |
|---|---:|
| Exact match | 4,061 |
| Multiple candidates — unresolved | 827 |
| Pending review | 112 |
| Unmatched | 822 |
| **Total** | **5,822** |

The 4,061 exact-match source rows resolve to 3,900 unique catalog records; repeated source rows are not counted as unique catalog products.

## Catalog enrichment

For conflict-free exact matches, catalog fields were filled only when the existing value was blank. Existing nonblank values were not overwritten. The fields considered were active ingredient, ATC code, strength, dosage form, registration number, route of administration, agent, manufacturer, country, registration source, and verification timestamp.

The route-of-administration field was also enriched from linked official detail rows where the target value was blank and the source mapping was unambiguous.

## Post-update catalog snapshot

| Metric | Verified count |
|---|---:|
| Catalog rows | 10,928 |
| Published marketed rows | 5,776 |
| Rows with registration verification timestamp | 4,734 |
| Rows still missing active ingredient | 6,194 |
| Rows still missing ATC code | 5,950 |
| Rows with route of administration | 1,141 |

These figures are a database snapshot, not a claim that the national register has been fully reconciled. The remaining 1,761 source rows in multiple-candidate, pending, or unmatched states require further source matching and review.

## Safety and deployment boundary

- No publication-status changes were made.
- RLS remains enabled on the catalog and both LNDI staging tables.
- No new Supabase project or database was created.
- No application route, service URL, admin URL, partner URL, or canonical domain was changed.
- `public/pharmacies.html` was inspected; no application code was changed in this pass.
- Documentation was merged to the GitHub default branch `main`; the Cloudflare Pages production branch was not changed.
- No Cloudflare Pages deployment was triggered.

Canonical platform URL remains: https://rafiq-lebanon.pages.dev/
