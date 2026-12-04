# RAFIQ Search Engine — Implementation Plan

## Objective

Integrate the validated Arabic search prototype into the existing RAFIQ Cloudflare Pages site without introducing a paid service, a new Supabase project, a public tunnel to a developer device, or production-side database changes.

## Current verified baseline

- Local prototype: Python 3.12, FastAPI/Uvicorn, SQLite FTS5.
- Local index: 29 public pages.
- Verified locally: `/health`, Arabic specialty searches (laboratories, radiology, physiotherapy, medical equipment), region search for Beirut, empty-query rejection (422), and over-120-character query rejection (422).
- These checks validate the local prototype only; they do not establish production availability.
- Main repository: `issaapplication-blip/-`, default branch `main`.
- Production frontend: Cloudflare Pages, built by `ops/build-cloudflare-pages.sh`; Pages Functions are routed under `/api/*`.
- Existing backend Docker image is Bun/Elysia on port 7860. It is not the Python FastAPI search prototype.
- Existing Supabase project remains `qmuxaehrahfsnabyjens`; this search integration does not require a schema change.

## Recommended deployment design

Use Python as a deterministic build-time crawler/index generator, not as a long-running production service:

1. Read only approved public HTML files from the repository's `public/` directory. Exclude admin, account, partner-onboarding, retired intake, and other non-directory/private routes.
2. Normalize Arabic text (NFKC, remove tashkeel/tatweel, normalize alef and yaa variants), extract titles, descriptions, headings, and visible page text, and generate a compact JSON search index.
3. Add the generated index to the Cloudflare Pages build output.
4. Add a same-origin Pages Function at `GET /api/search?q=...`. It reads the generated asset through the Pages `ASSETS` binding and ranks documents with deterministic BM25-style scoring and explicit category-alias routing.
5. Add an accessible Arabic-first search page/component using safe DOM rendering and same-origin requests. Keep the five existing site languages supported through the existing i18n system.
6. Keep the local SQLite FTS5 implementation as the reference/test oracle during rollout. The Pages runtime will not expose the local SQLite database or depend on a phone, PRoot session, public tunnel, Render, or another paid host.

This design retains a hybrid workflow: Python crawling/index generation during build, Cloudflare static asset delivery and Pages Function query execution at runtime. It avoids creating a separate database service. It does not claim to run SQLite FTS5 inside Cloudflare; runtime ranking is a deterministic BM25-style implementation over the generated index.

## Scope and safeguards

- Work only on the dedicated branch `feat/rafiq-static-search-pages`.
- Do not modify `main`, merge, deploy, alter DNS, change Cloudflare production settings, or add secrets.
- Do not read or write Supabase for search; the public search index contains only already-public site content.
- Do not index admin, partner forms, account pages, private data, or retired intake flows.
- Do not add D1, Render, paid hosting, or a new Supabase project.
- Preserve all existing open PRs and avoid editing files they own unless the change is necessary and reviewed.
- Public search does not require Supabase Auth. Any future admin-only search management must use existing Supabase Auth and server-side authorization.

## Required tests before PR approval

- Build-index tests: only allowlisted/public pages are indexed; excluded routes are absent; canonical URLs and Arabic text are preserved.
- Normalization tests: alef variants, yaa/alef-maqsura, tashkeel, tatweel, whitespace, and NFKC.
- Ranking tests: laboratories, radiology/imaging, physiotherapy (directory page first, home-physiotherapy article second), medical equipment, and region queries.
- API tests: empty query -> 422; query over 120 characters -> 422; bounded result count; missing index -> controlled 503; no external fetches or secrets.
- Frontend tests: same-origin request, safe text rendering (no HTML injection), keyboard/accessibility behavior, and five-language labels.
- Run the existing repository checks documented in `AGENTS.md`: `bun test tests/functions`, `bun test src`, and `RAFIQ_PUBLIC_BASE_URL=https://rafiq-ci.pages.dev bash ops/build-cloudflare-pages.sh`.
- Review the complete diff and CI evidence. A green CI run is not proof of live production availability.

## Release gate

Create a Pull Request targeting `main` only after the implementation and offline checks are complete. The PR must remain unmerged and undeployed until the owner explicitly approves that specific merge/deployment.
