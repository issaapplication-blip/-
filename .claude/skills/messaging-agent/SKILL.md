---
name: messaging-agent
description: "Design and troubleshoot RAFIQ WhatsApp and Telegram agent routing, escalation, and manager approval."
---

# RAFIQ Messaging Agent

## Current routing constraints
- Current authoritative WhatsApp inbound path: Kapso webhook to Cloudflare Worker `rafiq-wa-telegram-relay`. The active Kapso customer-care workflow's inbound trigger is disabled to prevent duplicate replies and duplicate manager reports. Do not re-enable it while the Worker webhook remains active.
- Before changing routing, inspect all active Kapso webhooks and inbound workflow triggers for the exact phone-number ID. Require exactly one active customer-message responder; preserve the current path unless the owner approves a migration.
- The Worker handles the four-category service intake, manager-only price/discount/center/QR approval, and approved customer replies. The Kapso FAQ function is a supporting rule-based response function, not a second independent inbound listener.
- WhatsApp customer-facing platform/agent number: `81506299` (Lebanon; verify current provider configuration).
- Manager review/report destination: `+96170600157`.
- Telegram may converse with a client, then provide a WhatsApp handoff link to `81506299` containing only the details the client chose to provide.
- Do not restore Telegram-to-WhatsApp reply relay or send manager reports to Telegram unless the owner explicitly changes this requirement.

## Customer-facing service and announcement rules
- Present only the four currently approved categories: laboratories, radiology/imaging, physiotherapy, and medical equipment.
- Do not claim that home nursing, home care, caregiving, 12-hour/24-hour care, or any unlaunched specialty is offered or can be arranged.
- Do not disclose unannounced services, specialties, launch dates, prices, or partner details.
- When asked about future services, use this approved Arabic response without adding speculative details:

  "هناك المزيد من المفاجآت السارة والخدمات الجديدة التي ستُضاف قريباً إلى RAFIQ، إن شاء الله! لا نريد الكشف عنها حالياً، لكن نعدكم بالمزيد من التطورات والخدمات التي ستضيف قيمة جديدة لكم ولعائلاتكم. ابقوا على اطلاع دائم بآخر أخبارنا وإعلاناتنا من خلال قنوات ومجموعات RAFIQ على واتساب، وقناة وبوت RAFIQ على تيليغرام."

- Use only verified official WhatsApp and Telegram links/handles from the approved configuration. Never invent channel links or group invitations.

## Safety and routing
- Verify provider account, phone-number ID, webhook URL, worker bindings, and secret names without exposing secret values.
- Do not change Kapso, Cloudflare Worker, webhook, KV, Supabase secrets, or production routing without explicit approval.
- Do not send a real message, initiate a live customer conversation, or alter routing during a test unless separately approved.
- Do not disclose prices before manager approval.
- Escalate uncertain institution replies for human review; do not fabricate agreement or classify ambiguous text as acceptance.
- Prevent duplicate escalation and duplicate customer replies using idempotency controls where supported.

## Troubleshooting sequence
1. Establish the failing path and reproduce with logs or a safe test environment.
2. Verify webhook method/path, signature/shared-secret validation, provider response, and event identifiers.
3. Check routing destination and message mapping.
4. Inspect retry behavior, idempotency, and provider rate limits.
5. Propose the smallest fix; obtain approval before production changes.
6. Verify with a controlled test and report message IDs only when safe.

## Privacy
Never paste API keys, bot tokens, webhook secrets, or patient message bodies into repository files or public issue trackers. Redact personal data in diagnostic reports.
