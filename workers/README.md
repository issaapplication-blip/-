# Cloudflare Worker: RAFIQ WhatsApp intake and manager approval

Production Worker: `rafiq-wa-telegram-relay`.

## Required live bindings

- Secret `KAPSO_API_KEY`: server-side Kapso API key used for approved WhatsApp sends and Kapso function calls.
- Secret `KAPSO_WEBHOOK_SECRET`: HMAC-SHA256 secret used to verify the Kapso webhook signature.
- KV namespace binding `REPLY_MAP`: existing Cloudflare KV namespace used for request state, deduplication, and short-lived references.

The existing production Worker also retains legacy secret bindings (`TELEGRAM_BOT_TOKEN`, `WEBHOOK_SECRET`, and `RELAY_SHARED_SECRET`) for rollback compatibility. The current WhatsApp-only Worker does not read or use those legacy secrets. Do not print, rotate, copy, or commit any secret values.

## Behavior

- Accepts only signed `whatsapp.message.received` inbound events for RAFIQ phone-number ID `1324609540731383`.
- Collects the customer's full name, age, residence area, requested category/service details, and prescription presence/type.
- Retains request state in the existing Cloudflare KV with a seven-day TTL. It does not write patient requests to Supabase and does not store prescription images.
- Sends completed request reports only to the manager WhatsApp number `+96170600157`.
- Does not disclose prices before management approval. The manager approves up to five center options in one message; each option includes its discount, final price, full address, and a public HTTPS QR image URL. The customer chooses one approved center, then receives only that center's details and QR.
- The `/telegram-report` endpoint returns HTTP 410. The Worker makes no Telegram API calls.
- General informational replies use the existing Kapso FAQ function. The Kapso escalation router hands customer messages to this Worker and preserves the institution-review path, preventing duplicate automatic replies from the workflow.

## Testing policy

Tests are deterministic source-contract/offline checks. Never send real WhatsApp or Telegram messages as tests. A green offline test suite does not prove live WhatsApp delivery, manager approval, QR delivery, or production health.
