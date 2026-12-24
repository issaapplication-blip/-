import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(
  resolve(import.meta.dir, "../../workers/rafiq-wa-telegram-relay.js"),
  "utf8",
);

test("WhatsApp relay uses the existing WEBHOOK_SECRET binding without renaming secrets", () => {
  expect(source).toContain("env.WEBHOOK_SECRET");
  expect(source).not.toContain("KAPSO_WEBHOOK_SECRET");
  expect(source).toContain("env.TELEGRAM_BOT_TOKEN");
  expect(source).toContain('status: env.TELEGRAM_BOT_TOKEN && env.WEBHOOK_SECRET ? "ready" : "needs_configuration"');
});

test("WhatsApp relay verifies the raw request body with HMAC SHA-256 before parsing JSON", () => {
  const verifyCall = source.indexOf("verifySignature(raw, signature, env.WEBHOOK_SECRET)");
  const parseBody = source.indexOf("JSON.parse(new TextDecoder().decode(raw))");
  expect(verifyCall).toBeGreaterThanOrEqual(0);
  expect(parseBody).toBeGreaterThan(verifyCall);
  expect(source).toContain('request.headers.get("x-webhook-signature")');
  expect(source).toContain('hash: "SHA-256"');
  expect(source).toContain('return new Response("invalid_signature", { status: 401 })');
});

test("WhatsApp relay rejects incomplete configuration, oversized payloads, and invalid JSON", () => {
  expect(source).toContain('return Response.json({ error: "configuration_incomplete" }, { status: 503 })');
  expect(source).toContain("128 * 1024");
  expect(source).toContain('return new Response("payload_too_large", { status: 413 })');
  expect(source).toContain('return new Response("invalid_json", { status: 400 })');
});

test("WhatsApp relay forwards only the approved inbound Kapso event to Telegram", () => {
  expect(source).toContain('"whatsapp.message.received"');
  expect(source).toContain('"1324609540731383"');
  expect(source).toContain('msg?.kapso?.direction !== "inbound"');
  expect(source).toContain('https://api.telegram.org/bot');
  expect(source).toContain('chat_id: "-1003931771801"');
  expect(source).not.toContain("graph.facebook.com");
  expect(source).not.toContain("api.kapso.ai");
});

test("WhatsApp relay caps batch processing and never logs message content or credentials", () => {
  expect(source).toContain("payloads.slice(0, 50)");
  expect(source).toContain('event: "telegram_relay_failed"');
  expect(source).toContain('event: "telegram_relay_exception"');
  expect(source).not.toContain("console.log(");
  expect(source).not.toContain("TELEGRAM_BOT_TOKEN =");
  expect(source).not.toContain("WEBHOOK_SECRET =");
});
