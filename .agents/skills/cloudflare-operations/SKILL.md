---
name: cloudflare-operations
description: "Inspect and operate RAFIQ Cloudflare Pages, Workers, KV, DNS, and deployment resources safely."
---

# Cloudflare Operations

## Known RAFIQ context
- Canonical application source: `issaapplication-blip/-`; production branch: `ui-rafiq-global-header-and-s`.
- WhatsApp Worker: `rafiq-wa-telegram-relay`. Verify its deployed version and Kapso webhook destination before changing it.
- Retired legacy files `public/auto-reply.mjs` and `public/admin.js` must not be restored as active systems.
- Production Pages project: `rafiq-lebanon`
- Production URL: https://rafiq-lebanon.pages.dev/
- Worker name previously used: `rafiq-wa-telegram-relay`
- A Worker named `index-html` has also appeared in the account. Verify current resources rather than assuming they are active.

## Safety
- Start with read-only inspection of account identity, Pages project, deployments, Worker architecture, bindings, routes, domains, and logs.
- Do not change production Pages settings, build configuration, domains, routes, Worker code, KV namespaces/bindings, secrets, Access policies, or DNS without explicit approval naming the exact change.
- Never display, copy into source, log, or commit secret values. Only confirm presence/absence or metadata when safe.
- Do not create a deployment, promote a preview, roll back, or alter traffic without explicit release approval.
- Do not add Render or any alternate hosting fallback.
- Distinguish a local build, preview deployment, and production deployment.

## Workflow
1. Verify the connected Cloudflare account identity.
2. Discover the exact Pages project and Worker resources.
3. Inspect current configuration and deployed architecture.
4. Compare intended configuration with actual deployed configuration.
5. Propose the minimum change and its rollback path.
6. After exact approval, apply only that change and verify its result.

## Verification
For Pages, verify deployment status, production branch, build result, and canonical URL. For Workers, verify deployment version, bindings, routes, and relevant logs. A successful API response alone is not proof that the customer-facing flow works.
