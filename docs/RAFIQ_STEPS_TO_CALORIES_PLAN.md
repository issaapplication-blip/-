# RAFIQ Steps to Calories — Implementation Plan

## Objective
Add a free, browser-only walking calculator inspired by Zelta Steps to Calories, reachable from the RAFIQ three-dot menu and the homepage walking section.

## Scope
- Add `/steps-to-calories.html` with Arabic, English, French, Italian, and German UI text.
- Calculate estimated walking distance, duration, and energy expenditure from steps, height, weight, and selected walking pace.
- Estimate the number of steps for a user-entered calorie target.
- Provide an optional daily step goal and a seven-day local activity log.
- Keep preferences and log entries in the browser only; provide a clear-history control.
- Add the page to the shared three-dot navigation and homepage walking feature.

## Explicitly out of scope
- No automatic phone step counting or background sensor access.
- No Supabase schema, authentication, storage, or network changes.
- No paid dependency, third-party API, domain, DNS, deployment, or hosting configuration changes.
- No medical diagnosis or individualized exercise prescription.

## Acceptance criteria
- Validated calculations and input bounds; clear errors for invalid values.
- Responsive and keyboard-accessible UI with explicit estimation caveats.
- Five-language text follows RAFIQ's existing language-switch event.
- Local-only storage is disclosed and can be cleared by the user.
- Unit tests cover distance, duration, calorie estimation, inverse step estimate, and invalid inputs.
- Existing RAFIQ URLs and production configuration remain unchanged.
