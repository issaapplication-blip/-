# RAFIQ Telegram Customer Assistant — Implementation Plan

## Scope
- Improve Arabic and Lebanese colloquial question matching and spelling tolerance.
- Keep directory answers grounded in approved RAFIQ information only.
- Correct WhatsApp contact references to https://wa.me/96181506299.
- Add optional Telegram manager escalation using TELEGRAM_MANAGER_CHAT_IDS.
- Keep CV and Cover Letter as a separate, payment-gated service.
- Add offline tests for routing, escalation, and safe replies.

## Safety constraints
- No WhatsApp outbound messages or automatic replies.
- No real Telegram messages in tests.
- No production secrets, webhook, DNS, or deployment changes.
- No database schema changes or assumptions that legacy tables exist.
- No reactivation of retired care, membership, or application flows.
- No merge to main or PR without explicit approval.

## Implementation sequence
1. Inspect existing test harness and repository conventions.
2. Implement safe normalization, FAQ matching, and contact-link corrections.
3. Add manager escalation with validated recipient IDs and minimal redacted summaries.
4. Add offline tests using mocks or source-level assertions supported by the current test setup.
5. Run the relevant tests and report exact results.
