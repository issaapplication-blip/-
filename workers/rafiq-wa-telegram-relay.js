export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return Response.json({
        service: "rafiq-wa-telegram-relay",
        status: env.TELEGRAM_BOT_TOKEN && env.WEBHOOK_SECRET ? "ready" : "needs_configuration",
        relay: "inbound_whatsapp_to_telegram_only"
      }, { headers: { "cache-control": "no-store" } });
    }
    if (request.method !== "POST") return new Response("method_not_allowed", { status: 405 });
    if (!env.WEBHOOK_SECRET || !env.TELEGRAM_BOT_TOKEN) {
      return Response.json({ error: "configuration_incomplete" }, { status: 503 });
    }
    const declaredLength = Number(request.headers.get("content-length") || "0");
    if (declaredLength > 128 * 1024) return new Response("payload_too_large", { status: 413 });
    const raw = await request.arrayBuffer();
    if (raw.byteLength > 128 * 1024) return new Response("payload_too_large", { status: 413 });
    const signature = request.headers.get("x-webhook-signature") || "";
    if (!(await verifySignature(raw, signature, env.WEBHOOK_SECRET))) {
      return new Response("invalid_signature", { status: 401 });
    }
    let body;
    try { body = JSON.parse(new TextDecoder().decode(raw)); }
    catch { return new Response("invalid_json", { status: 400 }); }
    if (request.headers.get("x-webhook-event") !== "whatsapp.message.received") {
      return Response.json({ ok: true, ignored: "event_type" });
    }
    const isBatch = request.headers.get("x-webhook-batch") === "true" || body?.batch === true;
    const payloads = isBatch && Array.isArray(body?.data) ? body.data : [body];
    const messages = [];
    for (const payload of payloads.slice(0, 50)) {
      if ((payload?.phone_number_id || payload?.conversation?.phone_number_id) !== "1324609540731383") continue;
      const msg = payload?.message || {};
      if (msg?.kapso?.direction !== "inbound") continue;
      const conversation = payload?.conversation || {};
      const sender = String(conversation.contact_name || conversation.username || "غير معروف").slice(0, 120);
      const phone = String(conversation.phone_number || msg.from || conversation.business_scoped_user_id || "غير متاح").slice(0, 80);
      const content = typeof msg?.text?.body === "string" ? msg.text.body :
        (typeof msg?.kapso?.content === "string" ? msg.kapso.content : "");
      const kind = String(msg.type || "unknown").slice(0, 40);
      const media = msg?.kapso?.has_media === true;
      const timestamp = typeof msg.timestamp === "string" && /^\d+$/.test(msg.timestamp)
        ? new Date(Number(msg.timestamp) * 1000).toISOString()
        : "";
      const messageId = String(msg.id || "").slice(0, 100);
      const lines = [
        "📩 رسالة WhatsApp واردة — RAFIQ",
        "المرسل: " + sender,
        "الرقم/المعرّف: " + phone,
        timestamp ? "الوقت: " + timestamp : "",
        content ? "الرسالة:\n" + content : "رسالة بدون نص (" + kind + ")",
        media ? "توجد مرفقات — افتح المحادثة في Kapso." : "",
        messageId ? "مرجع الرسالة: " + messageId : ""
      ].filter(Boolean);
      messages.push(lines.join("\n\n").slice(0, 3900));
    }
    if (messages.length) {
      ctx.waitUntil(Promise.all(messages.map(async text => {
        try {
          const response = await fetch("https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/sendMessage", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ chat_id: "-1003931771801", text, disable_web_page_preview: true })
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok || result?.ok !== true) {
            console.error(JSON.stringify({ event: "telegram_relay_failed", http_status: response.status, telegram_error_code: result?.error_code || null }));
          }
        } catch {
          console.error(JSON.stringify({ event: "telegram_relay_exception" }));
        }
      })));
    }
    return Response.json({ ok: true, accepted: messages.length });
  }
};

async function verifySignature(rawBody, signature, secret) {
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, rawBody));
  const supplied = signature.toLowerCase();
  let diff = 0;
  for (let i = 0; i < digest.length; i++) {
    const expected = digest[i].toString(16).padStart(2, "0");
    diff |= expected.charCodeAt(0) ^ supplied.charCodeAt(i * 2);
    diff |= expected.charCodeAt(1) ^ supplied.charCodeAt(i * 2 + 1);
  }
  return diff === 0;
}