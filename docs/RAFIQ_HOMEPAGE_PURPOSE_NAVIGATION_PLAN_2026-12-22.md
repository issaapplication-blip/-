# RAFIQ homepage purpose-first redesign — implementation plan

**Base:** `ui-rafiq-global-header-and-s` at `9cd19a718eb85b0bc1214ab9deec796a13c8f214`.

## Objective
Restructure only the homepage to explain RAFIQ's purpose and value before the directory features, foreground the family membership card and CV/Cover Letter service, provide a prominent search entry point, and add a persistent quick-navigation bar.

## Scope
- Update `public/index.html` and the homepage-scoped styles in `public/css/rafig-premium.css`.
- Add browser coverage in `tests/browser/local-build.spec.ts`.
- Add English, French, Italian, German, and Spanish translations for the new homepage copy and quick-navigation labels in `public/i18n.js`.
- Preserve all existing public routes, specialty directory pages, CV workflow, approved directory data display, language engine, PWA behavior, and current Supabase project/configuration.
- Remove homepage-only partner application links and the now-unneeded hide/remove guards; do not alter application links on their dedicated specialty pages.

## Success conditions
- Purpose/benefit section is the first content section after the hero.
- RAFIQ family card and CV/Cover Letter card follow the introduction and link to their existing pages.
- Search is visible in the top bar.
- Bottom navigation exposes Home, Languages, Share, and Services; language/share controls invoke existing browser/platform behavior.
- The floating navigation assistant is repositioned above the bottom bar and does not intercept its controls.
- No partner application URLs appear in homepage markup.
- Mobile and desktop layouts avoid horizontal overflow and keep content clear of the fixed navigation.

## Verification
Run the focused homepage Playwright test, the full browser suite, the repository's offline function tests, and the Cloudflare Pages build workflow. Do not change Supabase schema, data, credentials, or production settings. Production merge/deployment requires owner approval.
