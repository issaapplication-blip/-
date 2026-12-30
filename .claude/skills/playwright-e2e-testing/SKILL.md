---
name: playwright-e2e-testing
description: "Test RAFIQ user journeys in isolated environments with Playwright, including navigation, forms, localization, mobile layouts, and regression checks."
---

# Playwright End-to-End Testing

Use Playwright for browser-level verification of RAFIQ. Prefer the existing test setup and package manager; do not scaffold a second test project.

## Safe execution
- Inspect package scripts, installed Playwright version, and existing tests first.
- Use a local server or isolated preview. Do not run state-changing tests against production.
- Never use real patient information, real payment flows, live WhatsApp sends, or real center QR transactions.
- Do not bypass authentication or weaken access controls to make a test pass.
- Do not install browsers or dependencies without checking available disk/network and existing project conventions.

## RAFIQ coverage
- Public homepage and every existing service route.
- Search, navigation, install prompt, assistant visibility and alignment.
- Arabic RTL and supported English, French, Italian, German, and Spanish locales.
- Responsive behavior at mobile, tablet, and desktop viewports.
- Form validation, required fields, error states, duplicate submission protection, and safe cancellation.
- Admin and supervisor authorization boundaries.
- WhatsApp handoff link formatting without sending a message.
- Existing URLs, anchors, and internal navigation.

## Test design
1. Read the relevant route and existing implementation before writing tests.
2. Use stable accessible locators (role, label, text) before CSS selectors.
3. Use synthetic fixtures and deterministic mocks for external services.
4. Assert observable outcomes, not implementation details.
5. Capture traces/screenshots only for reproducible failures and redact personal data.
6. Keep tests isolated, repeatable, and safe to rerun.

## Commands
Use the repository's existing scripts first. If Playwright is not installed, propose the minimal free local setup and wait before adding dependencies. Do not use paid cloud browser services.

## Reporting
For each failure include route, browser/device viewport, steps, expected and actual result, evidence, and whether it was fixed. Clearly distinguish tests not run from tests that passed.
