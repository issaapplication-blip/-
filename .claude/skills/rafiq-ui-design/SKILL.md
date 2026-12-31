---
name: rafiq-ui-design
description: "Use when improving RAFIQ public pages, visual hierarchy, typography, colors, spacing, responsive layout, or RTL and multilingual presentation."
---

# RAFIQ UI Design

Use this skill to refine the existing RAFIQ interface in place. The official visual design reference reviewed for this workflow is Anthropic's `frontend-design` skill (Apache-2.0): https://github.com/anthropics/skills/tree/main/skills/frontend-design. This RAFIQ-specific workflow is independently written and adapts the relevant design-review ideas to the current site.

## Preserve the product

- Inspect the existing page, styles, routes, localization keys, and repository instructions before editing.
- Keep existing content, service links, `/admin`, partner portal, WhatsApp and Telegram numbers, and agent behavior intact.
- Keep the production URL `https://rafiq-lebanon.pages.dev/` unchanged.
- Do not alter payments, messaging, Cloudflare, Supabase, secrets, database policies, or permissions.
- Make the smallest scoped UI change that addresses the request. Do not replace the site or introduce a framework for a static-page polish task.
- Do not invent service availability, partner claims, medical claims, prices, or customer content.

## Design and implementation

1. Ground visual choices in RAFIQ's existing brand, Lebanese audience, care-directory purpose, and current content. Preserve recognizable brand assets unless the request says otherwise.
2. Establish a clear visual hierarchy for the hero and primary actions, then make the four core service categories easy to scan.
3. Reuse existing palette, type, spacing, and icon conventions where they work. Refine them consistently instead of applying a generic design template.
4. Preserve Arabic RTL and all existing languages. Use logical CSS properties for direction-aware spacing and test long translated labels.
5. Keep layouts usable at narrow phone, tablet, and desktop widths. Prevent horizontal overflow and retain comfortable touch targets.
6. Provide visible keyboard focus, readable contrast, semantic headings and links, descriptive image text, and reduced-motion behavior. Avoid adding motion that competes with reading or care-related tasks.
7. Keep assets local and lightweight. Do not add paid fonts, remote UI services, frameworks, or dependencies without a clear existing project need.
8. Do not remove repeated markup or styling unless the change is demonstrably behavior-preserving across affected pages and languages.

## Review

- Compare the changed interface against the original at phone, tablet, and desktop widths and in RTL and LTR.
- Check every changed link and interactive control against the original destination and behavior.
- Run the available build, site audit, localization, accessibility, and browser checks. Report checks that could not run; never claim a test passed without executing it.
- Review the final diff for accidental content, route, contact, or protected-function changes.
