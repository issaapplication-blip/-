# Cloudflare Worker: RAFIQ WhatsApp → Telegram relay

The production Worker is named `rafiq-wa-telegram-relay`.

Required Cloudflare secret bindings (names only; values stay in Cloudflare):
- `TELEGRAM_BOT_TOKEN`
- `WEBHOOK_SECRET`

The Worker validates the incoming Kapso webhook's HMAC-SHA256 signature using `WEBHOOK_SECRET`, accepts only `whatsapp.message.received` inbound events for the configured RAFIQ phone-number ID, and forwards a bounded summary to the RAFIQ Telegram operations chat.

It does not send WhatsApp replies, call the WhatsApp Graph API, or store message content. Do not rename, rotate, print, or copy either secret into GitHub. Keep the deployed Worker configuration and bindings unchanged when updating source.
