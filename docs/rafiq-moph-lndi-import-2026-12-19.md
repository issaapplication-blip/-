# RAFIQ — Ministry National Drug Index import audit

**Capture date:** 19 December 2026  
**Official source:** [Lebanon Ministry of Public Health — National Drug Index (LNDI)](https://www.moph.gov.lb/en/Drugs/index/3/4848/lebanon-national-drug-index-lndi)  
**RAFIQ database:** Existing Supabase project `qmuxaehrahfsnabyjens`  
**Catalog page:** `/pharmacies.html`

## Source extraction

The public Ministry index was traversed alphabetically (A–Z). The extracted source rows retain the Ministry record ID, original record URL, source page URL, alphabet letter, page number, ATC, B/G class, ingredients, dosage strength, dosage form, displayed Ministry price and the raw source row.

| Measure | Verified result |
|---|---:|
| Distinct Ministry records stored | 5,822 |
| Alphabet letters covered | 26 |
| Source pages containing extracted records | 205 |
| Records with ingredient description | 5,820 |
| Records with ATC | 5,822 |
| Records with a parseable LBP list price | 5,619 |

The Ministry source page does not provide a single public export of the full index in the retrieved response; source records were obtained from the public, alphabetically paginated index and deduplicated by the Ministry record ID. The Ministry's separate MediTrack integration API requires token-based authentication and was not used.

## Secure staging

The records are stored in `public.rafiq_moph_lndi_import_staging`. Row-level security is enabled, all privileges are revoked from `public`, `anon`, and `authenticated`, and no public RLS policies exist. Access is granted only to `service_role`.

The staging table preserves the complete source fields and match audit state. Ambiguous or unmatched source rows remain available for later review; they are not automatically published.

## Existing RAFIQ catalog

The existing catalog still contains **10,928 rows**:

| Status | Rows |
|---|---:|
| Published and marketed | 5,776 |
| Draft and non-marketed | 5,152 |

After conservative enrichment:

| Measure | Rows |
|---|---:|
| Published marketed entries with an ingredient | 4,582 |
| Published marketed entries still missing an ingredient | 1,194 |
| Published marketed entries with ATC | 4,975 |
| Entries with a Ministry LNDI registration verification timestamp | 4,582 |

Staging match states:

| State | Ministry rows |
|---|---:|
| Exact catalog match | 3,832 |
| Multiple catalog IDs with consistent source data | 892 |
| Held for review due to ambiguity/conflict | 131 |
| No exact match | 967 |

Updates were limited to missing catalog fields supported by consistent source matches. Ingredient mapping required a normalized brand, dosage form and exact component-dose match where the LNDI strength column was blank. ATC was also filled when the exact brand-and-form group had one unambiguous ATC value.

## Integrity constraints preserved

- No catalog rows were added or deleted.
- No existing non-empty ingredient, ATC or dosage-form value was overwritten.
- No non-marketed draft was made public or promoted to marketed status.
- No publication status or market status was changed.
- No RAFIQ retail price fields were overwritten by the LNDI source prices.
- Pharmacy stock or availability was not inferred from Ministry registration data.
- The existing RLS policies on the public catalog were not changed.

## Application code change

`public/pharmacies.html` contained a literal backslash-n sequence between `loadWarehouses();` and `search('');`, which prevented the inline JavaScript from parsing. This is changed to a real line break. The explanatory text now distinguishes the official price-list date from LNDI-derived ingredient/ATC enrichment.

## Deployment state

This change is prepared on a feature branch. Cloudflare Pages automatically generated three successful preview deployments from the feature-branch pushes through its Git integration; no production deployment was created from this branch. The latest production deployment remains on the configured production branch and its pre-change commit. No manual production deployment was triggered. The canonical URL remains:

https://rafiq-lebanon.pages.dev/

No production publish was triggered. The remaining 1,194 published marketed catalog rows without an ingredient, plus the 131 review-pending and 967 unmatched Ministry rows, remain unresolved rather than being completed by inference.
