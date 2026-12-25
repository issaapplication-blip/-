# RAFIQ inbound WhatsApp → Telegram relay

## Approved message path

Kapso receives an inbound WhatsApp message and delivers the signed event to the Supabase Edge Function `kapso-telegram-relay`. The function verifies the HMAC over the exact raw request body using the secret retrieved server-side from Vault, filters to the existing RAFIQ WhatsApp number and inbound direction, stores an idempotency receipt, and forwards a bounded text summary to configured Telegram manager chat IDs.

WhatsApp outbound messages, automated replies, agent-generated WhatsApp responses, and broadcasts are not part of this relay. Administrators review the original conversation in the WhatsApp inbox and reply manually in the WhatsApp application.

## Gateway authentication

Supabase JWT gateway verification is disabled for this one external webhook only, because the provider cannot supply a Supabase user JWT. This is not an unauthenticated endpoint: the function must validate the provider's HMAC signature before parsing or processing the payload. All other functions retain their own configured JWT requirements.

The webhook signing secret is read from Supabase Vault through `get_rafiq_kapso_webhook_secret()`, which is executable only by `service_role` and `postgres`. Never copy the secret into source code, GitHub, logs, or browser assets.

## Reliability and abuse controls

- POST only; request body capped at 512 KiB.
- Exact event allowlist: `whatsapp.message.received`.
- Exact inbound-direction and existing phone-number ID checks.
- HMAC-SHA256 verification against the raw body before JSON parsing.
- Receipt-based duplicate suppression, preferring the provider's stable message ID.
- Telegram delivery failure removes the receipt so a provider retry can be processed.
- No automatic WhatsApp response, outbound API, or mass messaging.

## Release procedure

1. Review the code and offline tests in this PR.
2. Obtain explicit owner approval before deploying this function to Supabase.
3. Deploy only `kapso-telegram-relay` with the included `supabase/config.toml` setting.
4. Confirm a provider delivery receives HTTP 200 and appears in the intended Telegram manager chat.
5. Confirm an invalid/missing HMAC receives HTTP 401.
6. Confirm no WhatsApp outbound message is emitted.
7. Do not change the active webhook URL or signing secret as part of this release.
