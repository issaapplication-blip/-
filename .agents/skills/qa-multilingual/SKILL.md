---
name: qa-multilingual
description: "Plan and run RAFIQ functional, accessibility, regression, and multilingual quality checks."
---

# RAFIQ QA and Multilingual Testing

## Scope
Test the existing RAFIQ experience without changing production content, routes, or data. Use a local or isolated preview environment by default.

## Required checks
- Core navigation and all existing service-category pages.
- Forms: required fields, validation, submission, error handling, and duplicate prevention.
- Admin and supervisor access boundaries.
- Responsive layouts on mobile and desktop.
- Accessibility: labels, keyboard navigation, focus visibility, contrast, and meaningful image text.
- Language switching for the currently supported locales: Arabic, English, French, Italian, German, and Spanish. Verify the repository's actual i18n implementation before assuming all locales are complete.
- RTL/LTR direction, mixed-language medical terminology, dates, phone numbers, and currency formatting.
- Links, install prompts, WhatsApp handoff, and existing service URLs.

## Rules
- Do not invent translations for legal, clinical, or pricing text; flag uncertain translations for review.
- Do not change or remove existing links or features as part of QA.
- Do not create test records in production.
- Use disposable synthetic records only in an isolated environment and clean them up when safe.
- Separate a reproducible defect from a visual preference.

## Report format
For each finding include severity, page/flow, reproduction steps, expected result, actual result, evidence, and whether it was fixed. State device/browser and environment.
