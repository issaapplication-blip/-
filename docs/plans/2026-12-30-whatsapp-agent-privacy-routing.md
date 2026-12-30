# RAFIQ WhatsApp agent privacy-routing hardening

Date: 2026-12-30
Target branch: `ui-rafiq-global-header-and-s`
Work branch: `fix/whatsapp-agent-privacy-routing-20261230`

## Objective
Keep the explicitly approved four-category WhatsApp service-request workflow while reducing unnecessary forwarding of ordinary customer messages and common personal/clinical data patterns to Kapso classification/FAQ functions.

## Scope
- Detect explicit service-request intent before any external classifier call.
- Invoke the institution-review function only for identifiable institution-context messages (known institution contact/name or explicit partnership claims).
- Keep institution review manager-only and retain its current approval boundary.
- Use a pattern-based guard to keep common personal identifiers, clinical records/results, and unsupported media out of the generic FAQ path.
- Reject common diagnosis, symptom, medical-report, and test-result patterns from free-text fields retained in the existing KV request state.
- Add offline unit tests for the classification gates and restricted-content guard.

## Success conditions
- A normal service request starts the existing KV intake without invoking the institution-review or FAQ function.
- A normal customer question does not invoke the institution-review function.
- A message with personal identifiers, medical results, or unsupported media is not forwarded to the FAQ function.
- Only explicit/known institution-context messages can invoke the institution-review function.
- Existing manager-only review, price approval, center selection, QR validation, and seven-day KV expiry remain unchanged.
- Tests use mocks/source assertions only; no real WhatsApp/Telegram messages are sent.

## Explicitly out of scope
- No production Worker deployment or webhook change.
- No Kapso workflow/function edits, secrets, billing, or number configuration changes.
- No Supabase schema/data/RLS/Edge Function changes.
- No URL, Pages, admin, partner-portal, or DNS changes.
- No new paid service or dependency.

## Verification
Run the focused Worker tests, the repository test suites, and the existing Worker build/check workflow on the PR preview. Review the final diff for PII logging and scope creep.
