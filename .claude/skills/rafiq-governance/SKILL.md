---
name: rafiq-governance
description: "Enforce RAFIQ project governance, scope boundaries, approval gates, and production safety before any work."
---

# RAFIQ Governance

## Purpose
Apply RAFIQ's approved operating constraints to every task involving the RAFIQ platform, its repositories, infrastructure, data, agents, or public-facing services.

## Mandatory operating rules
- Canonical application source repository: `issaapplication-blip/-`; current production branch: `ui-rafiq-global-header-and-s`. The separate `issaapplication-blip/rafiq-agent-skills` repository is for Codex/Claude skill files, not application runtime code.
- The retired `public/auto-reply.mjs` and `public/admin.js` files were removed. Do not recreate or reference them as active entry points.
- `ops/verify.sh` is verification-only. It must never invoke `ops/backup.sh` or itself; backups are a separate explicit operation.
- For the WhatsApp number, prevent parallel inbound responders. Inspect Kapso webhooks and workflow triggers; exactly one authoritative inbound handler may be active for a given number.
- Preserve the official production URL: https://rafiq-lebanon.pages.dev/ and existing service URLs, `/admin`, and the supervisor portal unless the owner explicitly requests a change.
- Treat Cloudflare Pages project `rafiq-lebanon` as the production hosting target. Do not introduce Render or another hosting fallback.
- Never modify production data, database schema, RLS policies, secrets, authentication, DNS, Worker bindings, routes, or deployment settings without explicit approval for that exact change.
- Never merge, publish, deploy, or promote to production without explicit approval for that exact release.
- Do not create dummy patient, institution, or QA records in production.
- Do not invent credentials, prices, center details, medical claims, patient data, or completed verification.
- Keep patient information private. Enforce authorization server-side and at the database layer; hiding UI elements is not access control.
- Do not store prescriptions, prescription images, reports, diagnoses, or other clinical documents unless a separately approved specification explicitly permits it.
- Prefer free capabilities and avoid paid subscriptions or upgrades unless the owner approves the cost.
- Use only existing RAFIQ routes and localization systems unless a change is explicitly approved.
- Do not use WordPress to modify, migrate, publish, or replace RAFIQ. It may be used only for free research/information gathering when relevant.

## Public communications and roadmap
- Treat future specialties, services, launch dates, prices, partner participation, and availability as confidential until the owner explicitly approves a public announcement.
- Do not speculate about upcoming RAFIQ services, name unannounced specialties, or accept requests for services that have not officially launched.
- If asked about future launches, use only the owner's approved general teaser: more pleasant surprises and services will be added soon; follow RAFIQ's official WhatsApp channels/groups and Telegram channel/bot for announcements.
- Use only verified official channel links from the current approved source. Never invent invitation links, handles, or contact details.

## Execution protocol
1. Restate the requested outcome and identify the exact repository, environment, and target.
2. Inspect current state before editing. Prefer read-only inspection first.
3. Classify every action as read-only, local change, remote non-production change, or production change.
4. For any production-impacting action, stop and request explicit approval describing the exact resource and operation.
5. Make the smallest scoped change. Do not bundle unrelated cleanup.
6. Test the changed behavior and inspect the diff.
7. Report only verified outcomes. Distinguish completed, tested, blocked, and not attempted.

## Approval language
Approval to inspect, plan, or create local files is not approval to change a remote account, production environment, secret, database, deployment, or public URL. Approval to create a pull request is not approval to merge it. Approval to build is not approval to publish.

## Required final report
Include: scope, files/resources touched, tests and results, remote actions (if any), production impact (must be explicit), unresolved risks, and next required approval.
