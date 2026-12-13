# RAFIQ public search implementation

## Scope
- Add Arabic-first search for already-public RAFIQ directory pages.
- Generate a deterministic JSON index during the existing Cloudflare Pages build using Python's standard library.
- Serve queries through a same-origin Cloudflare Pages Function.
- Keep the existing hosting, Supabase project, authentication, webhooks, DNS, secrets, and production settings unchanged.

## Data and security boundaries
- Index only HTML under `public/`; exclude administrative, partner portal, private/auth directories, and known intake/registration/approval paths.
- Never index Supabase records, customer data, credentials, private files, or hidden form submissions.
- The API validates query length, caps results, handles a missing/corrupt index safely, and rejects unsafe result paths.
- The browser renders result text using `textContent`, requests same-origin data, and omits credentials.

## Build and verification
- Python runs only at build time; no permanent Python service or new database is introduced.
- Existing Cloudflare Pages output remains the deployment artifact.
- Required checks: focused API and index-generator tests, full existing Bun test suites, and the repository's Cloudflare Pages build command.
- CI must pass and the full diff must be reviewed before merge. Production deployment remains a separate release action.
