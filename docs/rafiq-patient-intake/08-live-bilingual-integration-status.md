# RAFIQ bilingual live-integration status — 2026-12-25

## Deployed language layer

- WhatsApp: Kapso function `RAFIQ Free Reply` (ID `4c97dfc0-6981-4505-804e-49d5bfd6e6a0`) was updated and redeployed; its live source is mirrored at `src/agent/rafiq-free-reply-kapso.js`. It now detects Arabic, English and French; recognizes common laboratory panels and acronyms, imaging modalities, physiotherapy/rehabilitation services, and medical equipment; and localizes the related directory, price/discount handoff, and emergency replies.
- Telegram: Supabase Edge Function `telegram-webhook` in project `qmuxaehrahfsnabyjens` was redeployed as version 41. The source is synchronized in this repository. Its FAQ and AI fallback now answer in English, French, or Arabic and recognize common service terminology.
- Synthetic direct function invocations verified WhatsApp classification and localized responses for French laboratory, French physiotherapy, English imaging, English equipment, French emergency, and French service overview. These tests did not send WhatsApp messages to customers.
- Telegram was deployed and its source/version were verified. No Telegram customer message was sent as a test.

## Boundaries retained

- No production URL, WhatsApp number connection, Kapso workflow trigger, Telegram webhook URL, or secret value was changed.
- No Supabase schema, RLS, patient data, request session, or medical attachment storage was changed.
- No patient-intake state machine, cross-channel request persistence, manager approval record, per-center price catalogue, or QR issuance is live yet. The patient-intake module in this PR remains preparation material until the storage/privacy quota, workflow state, and manager-approval adapter are completed and separately verified.
- The Telegram customer-initiated WhatsApp handoff remains separate; Telegram does not forward reports to the manager.
- The language matcher is a service-intent classifier, not a diagnostic or clinical decision system. It must not interpret results, recommend tests or imaging modalities, prescribe treatment, or assess device suitability.
