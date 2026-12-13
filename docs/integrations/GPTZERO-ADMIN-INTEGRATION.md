# GPTZero administrative content review integration

## Scope
- Cloudflare Pages Function: `POST /api/admin/gptzero-scan`.
- Uses the existing Supabase project to authenticate the caller and authorize only an active RAFIQ administrator through `public.is_admin()`.
- Calls the official GPTZero text detection API from the server. The GPTZero key is never sent to the browser and must never be committed.
- Accepts JSON `{ "document": "..." }`, with a 10,000-character limit and same-origin requests only.
- Returns the provider result for an administrator to review. It does not publish, reject, or medically approve content.

## Required Cloudflare Pages secrets and variables
Set for Production (and Preview only if intentionally testing there):
- Secret `GPTZERO_API_KEY`: create in the GPTZero API dashboard. Do not paste it into GitHub or chat.
- Variable `SUPABASE_URL`: existing project URL `https://qmuxaehrahfsnabyjens.supabase.co`.
- Variable `SUPABASE_ANON_KEY`: existing project's legacy anon JWT key. Never use the service-role key.

The Supabase variables are already part of the Pages integration configuration in the deployment runbook. Do not create a new Supabase project or change existing keys.

## Privacy and interpretation
- Do not submit patient-identifiable information, medical records, contact details, or other sensitive personal data to GPTZero.
- Detection scores are probabilistic indicators, not proof of authorship. Human editorial and source verification remain mandatory.
- This API endpoint is not yet surfaced in the admin UI. A separate UI change should reuse the existing Google OAuth admin session and display the result without automatic publication.

## Verification boundary
Offline contract tests verify the endpoint's authorization, input limits, same-origin policy, and server-side secret handling. A live scan cannot be verified until the owner adds a valid `GPTZERO_API_KEY` to the Cloudflare Pages project.
