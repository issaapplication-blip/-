# RAFIQ allergen safety page — implementation plan

## Scope
- Add a dedicated Arabic food-allergen information page and link it from the home three-dot menu.
- Implement three deterministic, browser-local workflows: compare declared allergens, review a proposed substitution, and prepare supplier questions.
- Cross-link the existing RAFIQ health calculator, research library, and clinical studies pages.
- Add a route to the navigation assistant and a PWA shortcut.

## Safety and architecture
- The ChatGPT Allergen Notes connector is not a public web API and cannot be embedded directly into the RAFIQ website. This page is a transparent local-only companion workflow, not a live connector/API integration.
- Never label a product safe or allergen-free. Distinguish user-entered declarations from unknowns and supplier claims.
- No data persistence, Supabase schema changes, new secrets, paid services, or external data submission.
- Keep existing RAFIQ URLs and hosting configuration unchanged.

## Verification
- Add offline unit tests for the deterministic comparison and question generation.
- Run focused Bun tests and the Cloudflare Pages static build if the available runtime permits.
- Open a PR; do not merge or deploy without explicit approval.
