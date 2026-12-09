# RAFIQ — Jotform ↔ Supabase integration plan

## Status

Planning and administrative setup only. The Jotform Management Hub and its internal admin forms exist, but no live Jotform webhook, API token, Supabase schema, Edge Function, production data, or deployment has been changed by this integration work.

## Existing Jotform assets

- Internal app: **RAFIQ Management Hub** — https://www.jotform.com/app/263336187812461
- App Builder: https://www.jotform.com/app/build/263336187812461
- Internal CV workflow form: `263336253778062` — https://form.jotform.com/263336253778062
- Internal offers/discounts form: `263336649985071` — https://form.jotform.com/263336649985071
- Internal TikTok planning form: `263336263568060` — https://form.jotform.com/263336263568060
- Internal operational notes form: `263335824686063` — https://form.jotform.com/263335824686063
- Existing service-directory table resource in the app: `263335773854063`
- The four forms were checked and each currently reports zero submissions. Do not add real customer or patient data during integration testing.

## Target architecture

- Jotform **RAFIQ Management Hub** remains the internal administrative interface.
- The existing Supabase project `qmuxaehrahfsnabyjens` remains the only backend database and source of truth.
- A dedicated, narrowly scoped Supabase Edge Function should receive Jotform submission notifications over HTTPS.
- The Edge Function should validate the request, retrieve/verify the submission server-to-server using a Jotform API key stored as a Supabase secret, normalize only approved administrative fields, and write through a least-privilege path.
- GitHub remains the version-control and review surface. Integration code and configuration documentation are proposed through a pull request; no direct change to `main`.

## Scope boundaries

Allowed initial sync candidates:
- Service-directory record metadata: provider name, category, region, approval state, public contact details intended for publication.
- CV / cover-letter workflow metadata only: internal reference, service type, payment verification state, work status, timestamps. Do not sync CV files or unnecessary applicant personal data in the initial phase.
- Offer metadata: provider reference, offer status, administrator-approved percentage, validity window, one-time code state. No automatic code issuance until separately reviewed.
- TikTok content planning metadata: draft title, planned date, publication status, public post URL.
- Operational notes only if they are non-sensitive and explicitly approved for sync.

Explicitly excluded:
- Patient names, diagnoses, medical records, medical needs, or other health data.
- Public booking/request workflows or caregiver marketplace submissions.
- CV files, identity documents, payment credentials, and unnecessary applicant personal data.
- Automatic WhatsApp replies, outbound messaging, Telegram broadcasts, or marketing sends.
- Direct browser-to-database access using a Supabase service-role/secret key.
- Any destructive schema changes, table resets, or changes to existing production Edge Functions.

## Required setup before implementation

1. In Jotform, create a dedicated API key with the minimum required permissions for reading only the listed RAFIQ admin forms and submissions. Keep it private.
2. Configure a Jotform webhook for the selected administrative forms to call the future Edge Function URL. Use a high-entropy endpoint secret or equivalent request gate; do not treat an arbitrary webhook POST as trusted.
3. In the existing Supabase project, add the Jotform API key and webhook verification secret as Edge Function secrets. Never commit either value.
4. Confirm the exact form/table IDs and the field-to-column mapping with the administrator.
5. Review existing tables, RLS policies, audit requirements, retention, and current data classification before choosing a write target. Prefer a dedicated integration inbox/staging table over writing into unrelated operational tables.
6. Obtain explicit approval for any SQL migration, Edge Function deployment, or production write test.

## Implementation requirements

- Idempotency: persist the Jotform submission ID and reject duplicate processing.
- Verification: fetch the submission from Jotform's API server-side before accepting data; validate expected form ID and allowed fields.
- Data minimization: allowlist fields; discard unexpected fields and attachments by default.
- Authorization: use server-side secrets only; enforce least privilege and RLS where applicable.
- Auditability: record source form ID, submission ID, processing status, and timestamps without logging personal payloads.
- Failure handling: return safe HTTP errors, avoid exposing secrets, and make retries idempotent.
- Observability: log event IDs and outcome codes only, not form answers, CV content, or health information.
- Testing: use a synthetic test submission with no real customer or patient information; verify duplicate handling and failure paths before enabling production webhook delivery.

## Existing RAFIQ safeguards to preserve

- Existing Supabase project URL: `https://qmuxaehrahfsnabyjens.supabase.co`.
- Do not create a new Supabase project.
- Do not deploy or replace existing Edge Functions as part of this planning change.
- Keep WhatsApp manual-only; no auto-replies or outbound webhook actions.
- Keep Telegram broadcasts and automatic webhook registration disabled unless separately approved.
- Keep the current public RAFIQ site and hosting configuration unchanged.
- The Jotform app is an internal admin tool, not a public service-request portal.

## Current blockers

- The Jotform connector can manage forms/apps and submissions but does not expose an action to create or configure a Jotform webhook, retrieve an API key, or configure external integrations.
- No Jotform API key or webhook verification secret has been supplied/configured for this integration.
- The available Supabase tools can inspect and deploy Edge Functions but do not expose a safe secrets-management action; secrets must be configured privately in the Supabase Dashboard by the project owner.
- The current PR's Codex review could not complete because the account reached its code-review usage limit. This is a tooling limit, not a successful code review.
- Therefore, this PR documents and inventories the safe integration boundary, but does not claim a live Jotform ↔ Supabase connection.

## Acceptance criteria for a later implementation PR

- A dedicated Edge Function exists and is reviewed without modifying existing functions.
- Jotform webhook delivery is authenticated and each event is verified against Jotform's API.
- Only allowlisted, non-health administrative metadata is stored.
- Duplicate submissions are idempotently ignored.
- RLS and least-privilege access are verified.
- Synthetic end-to-end tests pass.
- No outbound WhatsApp/Telegram messages are triggered.
- Production enablement occurs only after administrator review.
