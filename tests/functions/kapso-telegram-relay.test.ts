import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(
  resolve(import.meta.dir, "../../supabase/functions/kapso-telegram-relay/index.ts"),
  "utf8",
);
const config = readFileSync(resolve(import.meta.dir, "../../supabase/config.toml"), "utf8");

test("Kapso relay bypasses Supabase JWT gateway only because it verifies a raw-body HMAC", () => {
  expect(config).toContain("[functions.kapso-telegram-relay]");
  expect(config).toMatch(/verify_jwt\s*=\s*false/);
  expect(source).toContain('req.headers.get("x-webhook-signature")');
  expect(source).toContain('rpc("get_rafiq_kapso_webhook_secret")');
  expect(source).toContain("const signature = await crypto.subtle.sign(");\n  expect(source).toContain('    "HMAC",');
  expect(source).toContain('hash: "SHA-256"');
  expect(source).toContain('return json(401, { error: "invalid_signature" })');
});

test("relay accepts inbound WhatsApp messages only and forwards to Telegram managers", () => {
  expect(source).toContain('eventType !== "whatsapp.message.received"');
  expect(source).toContain('message?.kapso?.direction !== "inbound"');
  expect(source).toContain("sendTelegram(buildAdminMessage(payload))");
  expect(source).toContain("TELEGRAM_MANAGER_CHAT_IDS");
  expect(source).not.toContain("graph.facebook.com");
  expect(source).not.toContain("sendWhatsApp");
  expect(source).not.toContain("rafiq-agent");
});

test("relay bounds payloads and rejects unsupported HTTP methods", () => {
  expect(source).toContain("MAX_BODY_BYTES = 512 * 1024");
  expect(source).toContain('req.method !== "POST"');
  expect(source).toContain("payload_too_large");
  expect(source).toContain("invalid_json");
});

test("relay uses a stable WhatsApp message ID for duplicate suppression", () => {
  expect(source).toContain('"wa:" + PHONE_NUMBER_ID + ":" + messageId');
  expect(source).toContain('insert({ idempotency_key: key, event_type: eventType })');
  expect(source).toContain('insertError.code === "23505"');
});

test("relay does not send automatic WhatsApp replies or publish/broadcast messages", () => {
  expect(source).not.toContain("sendWhatsAppText");
  expect(source).not.toContain("whatsapp_outbound_messages");
  expect(source).not.toContain("broadcast");
  expect(source).toContain("راجعه من صندوق Kapso");
});
