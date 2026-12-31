# RAFIQ engineering instructions

These instructions apply to the entire repository and are intended for Codex and other coding agents.

## Required workflow

1. Inspect the current branch, working tree, relevant source files, tests, deployment configuration, and recent history before editing.
2. For non-trivial work, write or update a concise implementation plan before changing code. If the Superpowers skills are available, follow their documented workflow (brainstorming/design, planning, implementation, verification, and review). Do not claim a skill ran when it was unavailable.
3. Prefer the smallest coherent change. Reuse existing architecture, scripts, tests, and GitHub Actions rather than adding parallel systems.
4. Work on a dedicated branch. Never commit directly to `main`.
5. Add or update tests for behavior changes. Run the narrowest relevant tests first, then the complete applicable checks.
6. Review the final diff for scope creep, secrets, unsafe defaults, unrelated formatting, and generated artifacts. Report commands and actual results; distinguish executed checks from checks merely inspected in source.

## Content quality and Slop Curator

- Treat `docs/RAFIQ_CONTENT_QUALITY_STANDARD.md` as the canonical editorial policy for all Arabic content in RAFIQ, including the homepage, four service categories, partner profiles, advertisements, forms, and user-facing messages.
- Before drafting or changing Arabic public copy, read and apply that standard. Preserve factual meaning and verified data; do not invent provider details, medical claims, prices, discounts, availability, credentials, testimonials, or urgency.
- When Slop Curator skills are available in the active ChatGPT environment, route the writing task through the minimum relevant skills and finish with `slop-quality-gate`. Use Arabic style review for Arabic copy and commercial-copy review for advertisements.
- If those skills are unavailable, apply the repository standard manually. Never claim Slop Curator ran unless it actually did.
- Slop Curator is a ChatGPT editorial skill set, not a website API or JavaScript SDK. Do not add external API calls, credentials, paid dependencies, or transmission of partner/user data to connect it to RAFIQ.
- The local `public/js/rafiq-partner-writing-assistant.js` is a deterministic in-page drafting helper, not an AI model and not a substitute for management verification. Preserve its local-only behavior and its user review step.

## RAFIQ product and architecture constraints

- Treat the latest owner-approved product direction as authoritative: a public informational directory and approved partner advertising by region, plus CV and Cover Letter creation. Do not offer or promise home care, home nursing, caregiving, family care, 12-hour/24-hour care, patient bookings, admissions, appointment booking, or unverified availability. The only currently approved customer service-request categories are laboratories, radiology/imaging, physiotherapy, and medical equipment (sale/rental). The approved agent may collect only the minimum request fields for these categories, without diagnoses, symptoms, test results, prescription images, reports, or clinical documents; requests go to manager-only review, and no price, discount, center recommendation, or QR is shown before manager approval. Partner onboarding is a separate administrative flow using existing category-specific join pages; never add join CTAs to the homepage. Do not disclose unannounced future services.
- Verify the current target branch and open pull requests before assuming a proposed direction is already merged. Do not undo or duplicate work on open PRs.
- Preserve the existing Supabase project `qmuxaehrahfsnabyjens`. Never create another Supabase project, migrate user data, or recreate tables as a workaround.
- Do not use Render or introduce a Render fallback.
- Do not add paid services or subscriptions without explicit approval.
- Keep secrets server-side. Never commit API keys, bot tokens, service-role keys, passwords, private URLs, or real user data. Do not print secrets in logs or test output.
- The approved WhatsApp customer-response path is the Cloudflare Worker `rafiq-wa-telegram-relay` through its active Kapso webhook. Exactly one inbound responder may be active for each WhatsApp number; the duplicate `RAFIQ WhatsApp Customer Care Agent` inbound trigger is disabled and must not be re-enabled while the Worker webhook remains active. Do not restore the retired `public/auto-reply.mjs`, Telegram-to-WhatsApp reply relay, manager reports to Telegram, unsolicited broadcasts, or automatic Telegram webhook registration. Manager review remains WhatsApp-only at +96170600157; the customer contact number remains 81506299.
- Do not send real Telegram/WhatsApp messages as tests. Use mocks, fixtures, and isolated offline tests.
- Do not alter production webhooks, hosting settings, environment variables, Supabase schema/data, Edge Function deployments, or DNS as part of ordinary code changes.

## GitHub, CI, and release policy

- All production-bound changes go through a feature/fix branch and a Pull Request targeting the current Cloudflare Pages `production_branch` for the existing RAFIQ project. Read the live Pages project configuration before choosing a PR base; do not assume GitHub's default branch `main` is the deployment branch. Keep `main` separate unless the owner explicitly requests a main-branch change.
- CI must use least-privilege permissions (normally `contents: read`), pinned third-party actions by full commit SHA, bounded job timeouts, and `persist-credentials: false` for checkout unless a reviewed exception is necessary.
- CI tests must be deterministic and offline by default. No production secrets or external side effects are permitted.
- Reuse the existing Bun 1.3.10 toolchain, lockfile, test suites, Docker health smoke test, and Cloudflare Pages build checks. Do not add duplicate workflows without a demonstrated gap.
- A green CI run is evidence only for the checks it actually executed. It is not proof of live Supabase, Telegram, WhatsApp, hosting, or production health.
- Never merge a PR, push to the production branch, deploy, apply a migration, register a webhook, or change production configuration without the owner's explicit approval for that specific action.

## Verification commands

Use the repository's current scripts and inspect their definitions before relying on them. The currently documented CI checks include:

```bash
bun install --frozen-lockfile
bun test tests/functions
bun test src
RAFIQ_PUBLIC_BASE_URL=https://rafiq-ci.pages.dev bash ops/build-cloudflare-pages.sh
```

The Docker build and isolated `/health` smoke test are run by the existing GitHub Actions workflow. Do not claim any command passed unless it was actually executed and its exit status was observed.

## Required completion report

For every task, report:
- branch and files changed;
- design/implementation decisions and any intentionally untouched systems;
- exact checks run and pass/fail/blocked status;
- remaining risks or required owner decisions;
- Pull Request URL when one was created.

Keep reports factual and concise. Never describe a draft PR as merged or deployed.


## AI Psychiatry — free development controls

AI Psychiatry is applied as a development-time engineering discipline, not as a customer-facing RAFIQ feature or runtime dependency. Do not add an AI Psychiatry API, SDK, paid plan, external endpoint, secret, database object, or production integration unless a genuinely free supported interface is verified and the owner separately approves it.

Before each non-trivial change:
1. Lock the objective, scope, observable success conditions, finite Definition of Done, and known blockers.
2. Inspect the live production branch, open PRs, source files, and deployment configuration before editing. Repository state and current owner-approved decisions outrank cached notes.
3. Keep one primary work item active; classify findings as BLOCKER, REQUIRED, OPTIONAL, or UNRELATED and park unrelated work.
4. Prefer the smallest coherent implementation. Preserve existing public URLs, the current Supabase project, Cloudflare Pages project, and security boundaries.
5. After two materially similar failed attempts, change strategy or report the evidence-based blocker; do not repeat unchanged checks.
6. Tie every changed file to a requirement. Never claim tests, builds, live integrations, or deployments succeeded without observed evidence.
7. Run the narrowest relevant tests first, then the repository's required CI and Pages build checks. Distinguish CI evidence from live production evidence.
8. Review the final diff for scope creep, regressions, secrets, unsafe defaults, and unintended external effects.
9. Report the active branch, files changed, exact check outcomes, PR base/status, deployment status, and remaining risks. Stop only when the Definition of Done is proven.

Safety boundaries:
- These controls are software-engineering practices, not medical diagnoses or mental-health claims.
- Do not bypass repository permissions, required reviews, security checks, or owner approval.
- Do not change Supabase schema/data, production environment variables, DNS, messaging/webhooks, or production infrastructure as an incidental part of a code task.
- Keep tests deterministic and offline by default; never send real Telegram or WhatsApp messages in tests.


## RAFIQ finance operations skills

- For finance-record classification and management accounts, load `.agents/skills/rafiq-bookkeeping/SKILL.md` (or the identical Claude copy).
- For bank/provider/receipt matching, load `.agents/skills/rafiq-payment-reconciliation/SKILL.md`.
- For RAFIQ-versus-center revenue and settlement calculations, load `.agents/skills/rafiq-revenue-settlement/SKILL.md`.
- These skills are analysis and draft-preparation capabilities only. They do not authorize posting entries, initiating payments/refunds, changing payment providers, settling centers, or modifying live financial systems.
- Exclude patient identity and clinical information from finance records. Keep USD and LBP separate unless a documented exchange rate is supplied. Do not infer prices, discounts, commissions, tax treatment, or contract terms.
- Lebanese tax and statutory treatment must be reviewed by a qualified Lebanese accountant; do not apply another jurisdiction's rules.
