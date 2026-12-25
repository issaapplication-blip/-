# RAFIQ bilingual live-integration status — 2026-12-25

## Deployed language layer

- WhatsApp: Kapso function `RAFIQ Free Reply` (ID `4c97dfc0-6981-4505-804e-49d5bfd6e6a0`) was updated and redeployed; its live source is mirrored at `src/agent/rafiq-free-reply-kapso.js`.
- WhatsApp institution classifier: Kapso function `RAFIQ Institution & Message Review` (ID `fa6e677b-d0b4-469a-8203-7488b30bd0a9`) was updated and redeployed as lock version 23; its live source is mirrored at `src/agent/rafiq-institution-review-kapso.js`. It detects English/French institution claims and distinguishes customer searches, then routes likely institutions to the existing manager-review branch. It does not send messages or approve partnerships. It now detects Arabic, English and French; recognizes common laboratory panels and acronyms, imaging modalities, physiotherapy/rehabilitation services, and medical equipment; and localizes the related directory, price/discount handoff, and emergency replies.
- Telegram: Supabase Edge Function `telegram-webhook` in project `qmuxaehrahfsnabyjens` was redeployed as version 43. The source is synchronized in this repository. Its FAQ and AI fallback now answer in English, French, or Arabic and recognize common service terminology.
- Synthetic direct function invocations verified WhatsApp classification and localized responses for French laboratory, French physiotherapy, English imaging, English equipment, French emergency, French service overview, French and English institution partnership requests, and English/French community-group requests. A synthetic workflow-routing check confirmed that a French institution request selects the existing `institution` manager-review edge while a French customer laboratory search selects `reply`. These tests did not send WhatsApp messages to customers or the manager.
- Telegram was deployed and its source/version were verified. No Telegram customer message was sent as a test.

## Boundaries retained

- No production URL, WhatsApp number connection, Kapso workflow trigger, Telegram webhook URL, or secret value was changed.
- No Supabase schema, RLS, patient data, request session, or medical attachment storage was changed.
- No patient-intake state machine, cross-channel request persistence, manager approval record, per-center price catalogue, or QR issuance is live yet. The patient-intake module in this PR remains preparation material until the storage/privacy quota, workflow state, and manager-approval adapter are completed and separately verified.
- The Telegram customer-initiated WhatsApp handoff remains separate; Telegram does not forward reports to the manager.
- The language matcher is a service-intent classifier, not a diagnostic or clinical decision system. It must not interpret results, recommend tests or imaging modalities, prescribe treatment, or assess device suitability.
