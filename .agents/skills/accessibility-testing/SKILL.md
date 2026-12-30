---
name: accessibility-testing
description: "Audit RAFIQ interfaces for practical accessibility and inclusive use across Arabic RTL, multilingual content, keyboard, and mobile interactions."
---

# RAFIQ Accessibility Testing

Use this skill alongside the existing RAFIQ multilingual QA skill for UI work and regression testing.

## Audit scope
- Semantic landmarks, heading order, buttons, links, and form labels.
- Keyboard-only navigation, visible focus, logical tab order, and escape/close behavior.
- Color contrast, text resizing, zoom, and reduced-motion preferences.
- Accessible names and states for dialogs, menus, search, and language controls.
- Alternative text for meaningful images; decorative images should not create noise.
- Arabic RTL and English/French/Italian/German/Spanish LTR behavior.
- Touch target size, responsive reflow, and mobile screen-reader usability.

## Workflow
1. Inspect the actual page and its interaction model before proposing markup changes.
2. Use automated checks such as axe-core only as an aid; manually verify keyboard and screen-reader behavior.
3. Test both RTL and LTR, including mixed Arabic/Latin labels and numbers.
4. Record reproducible issues with route, element, keyboard steps, expected behavior, and actual behavior.
5. Propose minimal semantic fixes that preserve existing links, routes, and functionality.

## Boundaries
- Do not add a paid accessibility scanner or hosted service.
- Do not change medical, legal, or pricing copy while fixing accessibility.
- Do not redesign or remove features as part of an accessibility audit.
- Do not claim WCAG conformance from an automated scan alone.
- Test only local or isolated preview environments unless the owner explicitly approves production testing.

## Report
Group findings by impact and user task. State which checks were automated, which were manual, and which could not be verified.
