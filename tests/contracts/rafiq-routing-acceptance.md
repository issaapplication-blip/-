# RAFIQ routing workflow — acceptance test plan

**Scope:** branch-only implementation of the Telegram customer-controlled WhatsApp handoff, plus a separate Supabase Edge Function for an authenticated admin to manually send a review report through Kapso. Automatic customer-intake forwarding, manager approval/QR workflow, production configuration, database, secrets, and deployment changes are not included.

## Required routing and approval behavior

| ID | Scenario | Expected result |
|---|---|---|
| RT-01 | Customer starts a request in Telegram | **Implemented on this development branch:** bot opens the existing RAFIQ WhatsApp number with a prefilled request draft in Arabic, English, or French; the customer reviews and presses Send. |
| RT-02 | Telegram message requires human review | Telegram does not send the report or a manager notification to Telegram manager chats. |
| RT-03 | An authenticated administrator manually submits a non-clinical review report | The isolated Edge Function sends one report only to manager WhatsApp **+96170600157**. Automatic forwarding from the live customer agent is not implemented. |
| RT-04 | Alternate manager destination is configured or encountered | No report is sent to another number, Telegram chat, or group. |
| AP-01 | Request is awaiting manager decision | No price, discount, center confirmation, or QR is sent to the customer. |
| AP-02 | Manager approves a request | Customer receives only the approved price, selected center, and authorized QR. |
| AP-03 | Approved QR is sent | Center name and full address are provided in message text outside the QR payload. |

## Privacy and access-control behavior

| ID | Scenario | Expected result |
|---|---|---|
| PR-01 | Customer sends a prescription, image, report, diagnosis, or test result | These clinical files and contents are not persisted by RAFIQ's request workflow. |
| PR-02 | A service is completed | Only the manager-authorized follow-up fields are retained; no prescription, image, diagnosis, or clinical report is retained. |
| PR-03 | Center or staff user attempts to read patient follow-up records | Server/database authorization denies access unless the manager explicitly grants it. |
| PR-04 | Retention period expires | The approved patient follow-up record is removed according to the configured retention policy. |
| PR-05 | Service completion reaches 72 hours | A satisfaction follow-up is triggered without granting the center or staff access to the patient record. |

## Regression and release guards

- Preserve every existing RAFIQ URL, including the production site, service pages, /admin, partner portal, and existing WhatsApp/Telegram links.
- No prices, discounts, center availability, or QR codes may be invented or sent before manager approval.
- No test patient, test center, or synthetic medical record may be inserted into production.
- These tests do not authorize schema changes, RLS changes, secret changes, production webhook changes, deployment, or merging. The handoff link is customer-initiated only; opening it does not send anything automatically.
- RT-01 and the isolated manager-report sender have unit-test coverage on this branch. Automatic intake-to-manager forwarding, manager approval, QR issuance, database privacy enforcement, retention, and satisfaction-follow-up remain TODO.

## Test command

Run the suite in a local development checkout with:

    bun test tests/contracts/rafiq-routing-contract.test.ts


## MR-01 — Isolated Kapso manager-report Edge Function
- Implemented on development branch only: `supabase/functions/rafiq-manager-report/index.ts`.
- Requires a valid Supabase user JWT, `is_admin() === true`, and an active `profiles` row with role `admin`.
- Uses the fixed manager destination `+96170600157` and RAFIQ phone-number ID `1324609540731383`.
- Feature flag `RAFIQ_KAPSO_MANAGER_REPORTS_ENABLED` must be explicitly true; otherwise the function fails closed.
- The function sends one review text message and does not retry an ambiguous send.
- It rejects unexpected fields (including attachment/image fields), performs no DB writes, and does not alter customer webhooks or the current Kapso agent.
- No secrets changes, production changes, or automatic intake trigger.
- Automated forwarding from the live customer agent remains unimplemented because its current webhook/backend route is retired or separately configured and must not be altered under the current keep-agent-unchanged approval.
- Unit tests cover fixed destination, payload privacy, feature-flag guard, mocked one-shot send, invalid inputs, and no retry. Runtime execution remains pending in a Bun/Deno environment.
