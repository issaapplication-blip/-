---
name: production-release
description: "Prepare and verify RAFIQ production releases while requiring explicit approval before deployment or promotion."
---

# RAFIQ Production Release Verification

## Release target
The canonical RAFIQ production URL is https://rafiq-lebanon.pages.dev/. Cloudflare Pages project `rafiq-lebanon` is the intended hosting target. Never introduce Render fallback.

## Hard approval gate
A request to build, test, review, or prepare a release does not authorize production deployment. Require a separate explicit approval naming the release/commit and production target before deploying, promoting, rolling back, or changing traffic.

## Pre-release checklist
- Confirm repository, branch, commit SHA, and intended release scope.
- Review full diff and ensure no secrets, patient data, dummy records, or unrelated changes.
- Run unit, integration, build, security, and relevant E2E checks.
- Verify required GitHub checks and review status.
- Confirm Cloudflare Pages project, production branch, build settings, and expected canonical URL.
- Confirm no unintended database migrations, RLS changes, secret rotations, DNS changes, or Worker binding changes.
- Prepare rollback commit/deployment reference and recovery notes.

## Post-release verification (only after approval)
- Verify deployment reports success and identify the deployed commit.
- Check canonical URL, key routes, forms, language switching, admin authentication, and critical customer journeys.
- Inspect runtime errors and relevant Worker logs.
- Confirm no redirect to an obsolete host and no broken production URLs.
- Report exact evidence; do not infer success from a green deployment badge alone.

## Stop conditions
Stop and report if required checks are missing, the deployed commit differs from the approved commit, secrets are exposed, migrations are unreviewed, or critical user journeys fail.
