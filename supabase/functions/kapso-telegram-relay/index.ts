import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const TELEGRAM_TOKEN = (Deno.env.get("TELEGRAM_BOT_TOKEN") || "").trim();
const MANAGER_CHAT_IDS = (Deno.env.get("TELEGRAM_MANAGER_CHAT_IDS") || "")
  .split(",").map((v) => v.trim()).filter(Boolean);
const PHONE_NUMBER_ID = "1324609540731383";
const MAX_BODY_BYTES = 512 * 1024;

const db = SUPABASE_URL && SERVICE_KEY
  ? createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifySignature(rawBody: string, received: string): Promise<boolean> {
  if (!received) return false;
  const { data, error } = await db!.rpc("get_rafiq_kapso_webhook_secret");
  if (error || typeof data !== "string" || data.length < 32) {
    console.error(JSON.stringify({ event: "kapso_secret_unavailable" }));
    return false;
  }
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(data),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(rawBody),
  );
  // Kapso normally sends a 64-char hex digest. Accept the common sha256= prefix too.
  const normalized = received.trim().replace(/^sha256=/i, "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalized)) return false;
  return safeEqual(hex(signature), normalized);
}

function clean(value: unknown, max = 1200): string {
  return String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ").trim().slice(0, max);
}

function buildAdminMessage(payload: any): string {
  const message = payload?.message ?? {};
  const conversation = payload?.conversation ?? {};
  const kapso = message?.kapso ?? {};
  const from = clean(message?.from ?? conversation?.phone_number, 40);
  const name = clean(conversation?.contact_name ?? message?.profile?.name, 100);
  const kind = clean(message?.type ?? "unknown", 40);
  const textBody = clean(message?.text?.body ?? message?.kapso?.transcript?.text ??
    message?.image?.caption ?? message?.video?.caption ?? message?.document?.caption ??
    kapso?.content ?? "", 2200);
  const attachment = kapso?.has_media ? "نعم" : "لا";
  const lines = [
    "📩 رسالة واتساب جديدة إلى RAFIQ",
    name ? "الاسم: " + name : "",
    from ? "الرقم: +" + from.replace(/^\+/, "") : "الرقم: غير متاح",
    "النوع: " + kind,
    "مرفق: " + attachment,
    "",
    textBody || (kapso?.has_media ? "وصل مرفق؛ راجعه من صندوق Kapso." : "لا يوجد نص في الرسالة."),
    "",
    "المحادثة: " + clean(conversation?.id ?? "غير متاح", 100),
  ];
  return lines.filter((line, index) => line !== "" || index === 5 || index === 7).join("\n").slice(0, 3500);
}

async function sendTelegram(text: string): Promise<void> {
  if (!TELEGRAM_TOKEN || MANAGER_CHAT_IDS.length === 0) {
    throw new Error("telegram_relay_configuration_missing");
  }
  for (const chatId of MANAGER_CHAT_IDS) {
    const response = await fetch("https://api.telegram.org/bot" + TELEGRAM_TOKEN + "/sendMessage", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(10000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.ok !== true) {
      throw new Error("telegram_send_failed_" + response.status);
    }
  }
}

async function processPayload(payload: any, eventType: string, idempotencyBase: string, index: number): Promise<"sent" | "duplicate" | "ignored"> {
  const message = payload?.message ?? {};
  const conversation = payload?.conversation ?? {};
  if (String(payload?.phone_number_id ?? conversation?.phone_number_id ?? "") !== PHONE_NUMBER_ID) return "ignored";
  if (message?.kapso?.direction !== "inbound") return "ignored";

  const messageId = clean(message?.id, 180);
  const eventKey = clean(idempotencyBase, 180);
  // Prefer the provider's stable message ID so reordered/retried batches cannot
  // produce a different receipt key for the same WhatsApp message.
  const key = messageId
    ? "wa:" + PHONE_NUMBER_ID + ":" + messageId
    : eventKey
      ? "kapso:" + eventKey + ":" + index
      : "";
  if (!key) throw new Error("missing_idempotency_key");

  const { error: insertError } = await db!.from("rafiq_kapso_webhook_receipts")
    .insert({ idempotency_key: key, event_type: eventType });
  if (insertError) {
    if (insertError.code === "23505") return "duplicate";
    throw new Error("relay_receipt_insert_failed");
  }

  try {
    await sendTelegram(buildAdminMessage(payload));
    return "sent";
  } catch (error) {
    await db!.from("rafiq_kapso_webhook_receipts").delete().eq("idempotency_key", key);
    throw error;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  if (!db || !TELEGRAM_TOKEN || MANAGER_CHAT_IDS.length === 0) {
    return json(503, { error: "relay_configuration_incomplete" });
  }

  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) return json(413, { error: "payload_too_large" });
  const raw = await req.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return json(413, { error: "payload_too_large" });

  if (!(await verifySignature(raw, req.headers.get("x-webhook-signature") || ""))) {
    return json(401, { error: "invalid_signature" });
  }

  let payload: any;
  try { payload = JSON.parse(raw); } catch { return json(400, { error: "invalid_json" }); }

  const eventType = req.headers.get("x-webhook-event") || "";
  if (eventType !== "whatsapp.message.received") return json(200, { ok: true, status: "event_ignored" });

  const events = payload?.batch === true && Array.isArray(payload?.data) ? payload.data : [payload];
  const base = req.headers.get("x-idempotency-key") || "";
  let sent = 0;
  let duplicate = 0;
  let ignored = 0;
  try {
    for (let i = 0; i < events.length; i++) {
      const result = await processPayload(events[i], eventType, base, i);
      if (result === "sent") sent++;
      else if (result === "duplicate") duplicate++;
      else ignored++;
    }
    return json(200, { ok: true, sent, duplicate, ignored });
  } catch (error) {
    console.error(JSON.stringify({ event: "kapso_telegram_relay_failed", reason: String(error).slice(0, 140) }));
    return json(503, { error: "relay_processing_failed" });
  }
});
