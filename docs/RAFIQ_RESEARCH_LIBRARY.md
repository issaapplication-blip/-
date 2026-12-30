# RAFIQ Research Library

## Purpose

The research library is a read-only discovery interface for published medical and scientific literature. It complements (and does not replace) the separate ClinicalTrials.gov directory for clinical studies with registered locations in Lebanon. It is an information resource, not a fifth service category in the RAFIQ directory.

## Sources

- PubMed / NCBI E-utilities searches bibliographic records and retrieves bounded citation summaries. The application uses the official ESearch and ESummary endpoints, sorts matches by descending publication date (`pub_date`) so recent work is surfaced first, and limits each query to eight records.
- OpenAlex Works API searches scholarly metadata, author lists, publication years, citation counts, DOI links, and open-access locations. The application makes one bounded keyless request per search. OpenAlex documents a small anonymous daily usage budget; a free API key is optional if the service owner later needs a higher allowance. No paid plan or payment method is configured or required for this implementation.
- ScholarGPT is used as a research-assistance tool during RAFIQ content review. It is not an embeddable public API for RAFIQ and is not called by the website. References discovered with it must still be checked against the publisher, DOI, PubMed, or OpenAlex record before editorial approval.
- ClinicalTrials.gov remains the source for the existing Lebanon-specific clinical-trials page.

## Privacy and safety

- Searches are sent to a same-origin Cloudflare Pages Function, which forwards the bounded query to PubMed and OpenAlex. The function is stateless and does not write search terms, search histories, or patient data to Supabase or another RAFIQ database.
- The interface warns visitors not to enter patient names, phone numbers, identifiers, or individual medical histories. Likely email and long numeric identifiers are rejected client-side.
- Results are source metadata, not medical recommendations. The library does not diagnose, interpret laboratory results, recommend treatment, assess eligibility, book appointments, approve providers, or change partner prices and contracts.
- Results are rendered with DOM text APIs; source links are restricted to HTTP(S), opened in a separate tab, and use noopener/noreferrer.
- Source records are authoritative for their own metadata, but inclusion in a search result is not RAFIQ endorsement of the study's methods, conclusions, or clinical applicability. Users should open and assess the original record.

## Operational limits

- PubMed E-utilities applies request-rate limits. The page makes one ESearch followed by one ESummary request, and caches recent queries in page memory only.
- OpenAlex anonymous requests have a limited daily budget at the Cloudflare egress address and may return rate-limit errors. The interface supports partial results and reports a temporary source failure without failing the other source.
- No API keys, database tables, Supabase migrations, service-role credentials, paid services, or external messaging integrations are required or changed. The same-origin function avoids relying on third-party browser CORS support.
- Keep the existing Supabase project, Cloudflare Pages origin, admin security, and messaging defaults unchanged.

## Editorial workflow

The live page is a discovery tool, not an approved RAFIQ medical-content library. Before RAFIQ republishes a summary or recommendation, an editor must verify the original source, publication date, DOI or PMID, study type, conflicts/limitations, and relevance to the intended specialty. Medical content intended for public guidance requires qualified clinical review and an explicit administrative publishing decision.
