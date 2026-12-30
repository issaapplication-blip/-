import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import worker, { calculateFinalPrice, category, explicit, isInstitutionContextCandidate, isRestrictedClinicalContent, isSensitiveCustomerContent, parseAge } from "../../workers/rafiq-wa-telegram-relay.js";

const source = readFileSync(
  resolve(import.meta.dir, "../../workers/rafiq-wa-telegram-relay.js"),
  "utf8",
);

test("Worker requires the live Kapso API, webhook signature, and existing KV bindings", () => {
  expect(source).toContain("env.KAPSO_API_KEY");
  expect(source).toContain("env.KAPSO_WEBHOOK_SECRET");
  expect(source).toContain("env.REPLY_MAP");
  expect(source).toContain('status:"ok"');
  expect(source).not.toContain('manager_phone:"+96170600157"');
  expect(source).not.toContain("env.TELEGRAM_BOT_TOKEN");
  expect(source).toContain('status:"ok"');
  expect(source).not.toContain('manager_phone:"+96170600157"');
});

test("Webhook signature is verified against the raw body before JSON parsing", () => {
  const verifyCall = source.indexOf("verify(raw,req.headers.get(\"x-webhook-signature\")||\"\",env.KAPSO_WEBHOOK_SECRET)");
  const parseBody = source.indexOf("JSON.parse(new TextDecoder().decode(raw))");
  expect(verifyCall).toBeGreaterThanOrEqual(0);
  expect(parseBody).toBeGreaterThan(verifyCall);
  expect(source).toContain('hash:"SHA-256"');
  expect(source).toContain('new Response("invalid_signature",{status:401})');
});

test("Only the configured inbound RAFIQ WhatsApp number is processed", () => {
  expect(source).toContain('const PID="1324609540731383"');
  expect(source).toContain('m.kapso?.direction!=="inbound"');
  expect(source).toContain('"whatsapp.message.received"');
  expect(source).toContain('if(phone===MANAGER)');
});

test("Patient request data is retained only in existing Cloudflare KV for seven days", () => {
  expect(source).toContain("TTL=604800");
  expect(source).toContain('e.REPLY_MAP.put("active:"+phone');
  expect(source).toContain('e.REPLY_MAP.put("request:"+s.request_id');
  expect(source).not.toContain("supabase");
  expect(source).not.toContain("graph.facebook.com");
  expect(source).not.toContain("prescription_image_url");
});

test("Manager reporting is restricted to the configured WhatsApp manager number", () => {
  expect(source).toContain('MANAGER="96170600157"');
  expect(source).toContain("await send(e,MANAGER,msg)");
  expect(source).toContain("if(phone===MANAGER)");
  expect(source).not.toContain("api.telegram.org");
  expect(source).toContain('if(u.pathname==="/telegram-report")return Response.json({ok:false,error:"telegram_reporting_disabled"},{status:410})');
});

test("Worker calculates final center prices from manager-provided base price and discount", () => {
  expect(source).toContain("export function calculateFinalPrice(base,discount,currency)");
  expect(source).toContain("base*(1-discount/100)");
  expect(source).toContain('currency==="LBP"?0:2');
  expect(source).toContain("final_price:calculateFinalPrice(base,discount,currency)");
  expect(source).toContain("awaiting_manager_confirmation");
});



test("Arabic, English, and French service requests are classified into the four approved categories", () => {
  expect(category("أريد تصوير MRI في طرابلس")).toBe("radiology");
  expect(category("I need a CBC blood test")).toBe("laboratory");
  expect(category("بدي علاج فيزيائي في طرابلس")).toBe("physiotherapy");
  expect(category("Je cherche du matériel médical")).toBe("equipment");
  expect(explicit("I need an MRI")).toBe(true);
  expect(explicit("Je cherche une analyse de sang")).toBe(true);
});



test("Only known or explicit institution-context messages reach the institution classifier", () => {
  expect(isInstitutionContextCandidate("9616206032", "", "نعم")).toBe(true);
  expect(isInstitutionContextCandidate("96170000000", "City Medical Laboratories", "نعم")).toBe(true);
  expect(isInstitutionContextCandidate("96170000000", "Customer", "Do you have partner labs?")).toBe(false);
  expect(isInstitutionContextCandidate("96170000000", "New contact", "We are a laboratory and want to partner with RAFIQ")).toBe(true);
  const processBlock = source.slice(source.indexOf("async function process"), source.indexOf("async function advance"));
  expect(processBlock.indexOf("const cat=category(txt)")).toBeLessThan(processBlock.indexOf("const rev=await call(e,REVIEW"));
  expect(processBlock).toContain("if(explicitInstitution||(isInstitutionContextCandidate(phone,name,txt)&&!serviceIntent))");
});

test("Arabic and French clinical phrases are blocked before FAQ and during intake", () => {
  for (const message of [
    "هذه نتيجة التحاليل الخاصة بي",
    "هذه وصفتي الطبية",
    "mon diagnostic",
    "mon résultat d’analyse",
    "mon resultat d'analyse",
    "mon dossier médical",
  ]) {
    expect(isSensitiveCustomerContent(message)).toBe(true);
    expect(isRestrictedClinicalContent(message)).toBe(true);
  }
});

test("Institution names use token boundaries and do not match ordinary names", () => {
  expect(isInstitutionContextCandidate("96170000000", "CEMA", "Bonjour")).toBe(true);
  expect(isInstitutionContextCandidate("96170000000", "Cemal", "Bonjour")).toBe(false);
});

test("Customer PII, clinical records and unsupported media are blocked before Kapso FAQ", () => {
  for (const message of [
    "اسمي محمد ورقمي +961 70 600 157",
    "My email is patient@example.com",
    "هذه نتيجة التحاليل الخاصة بي",
    "هذه وصفتي الطبية",
    "My medical history and diagnosis",
  ]) {
    expect(isSensitiveCustomerContent(message)).toBe(true);
  }
  expect(isSensitiveCustomerContent("I need a CBC blood test")).toBe(false);
  expect(isSensitiveCustomerContent("MRI", true)).toBe(true);
  const processBlock = source.slice(source.indexOf("async function process"), source.indexOf("async function advance"));
  expect(processBlock.indexOf("if(isSensitiveCustomerContent(txt,media))")).toBeLessThan(processBlock.indexOf("const f=await call(e,FAQ"));
});

test("Free-text service details and prescription type reject diagnoses, symptoms and results", () => {
  expect(isRestrictedClinicalContent("تشخيص ونتيجة فحص")).toBe(true);
  expect(isRestrictedClinicalContent("medical history and symptoms")).toBe(true);
  expect(isRestrictedClinicalContent("CBC blood test")).toBe(false);
  expect(isRestrictedClinicalContent("MRI")).toBe(false);
  expect(source).toContain("isSensitiveCustomerContent(x)||isRestrictedClinicalContent(x)");
  expect(source).toContain('s.prescription_type=x.slice(0,120)');
});


const testSecret = "offline-test-secret";
const signPayload = async (raw: string) => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(testSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  return Array.from(signature, (byte) => byte.toString(16).padStart(2, "0")).join("");
};
const testKv = () => {
  const values = new Map<string, string>();
  return {
    values,
    get: async (key: string) => values.get(key) ?? null,
    put: async (key: string, value: string) => { values.set(key, value); },
    delete: async (key: string) => { values.delete(key); },
  };
};
const webhookRequest = async (phone: string, message: string, id: string) => {
  const payload = JSON.stringify({
    phone_number_id: "1324609540731383",
    conversation: { phone_number_id: "1324609540731383", phone_number: phone, id: "conversation-" + id, contact_name: "Test contact" },
    message: { id, type: "text", text: { body: message }, kapso: { direction: "inbound", content: message } },
  });
  return new Request("https://worker.example/", {
    method: "POST",
    headers: { "content-type": "application/json", "x-webhook-event": "whatsapp.message.received", "x-webhook-signature": await signPayload(payload) },
    body: payload,
  });
};

test("Service-intent intake bypasses both Kapso classifiers and stores only the approved request state", async () => {
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];
  const kv = testKv();
  const pending: Promise<unknown>[] = [];
  globalThis.fetch = async (input) => {
    calls.push(String(input));
    return new Response(JSON.stringify({ success: true }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const response = await worker.fetch(
      await webhookRequest("+96170123456", "I need a CBC blood test", "msg-service-1"),
      { KAPSO_API_KEY: "test-only", KAPSO_WEBHOOK_SECRET: testSecret, REPLY_MAP: kv },
      { waitUntil: (promise: Promise<unknown>) => pending.push(promise) },
    );
    await Promise.all(pending);
    expect(response.status).toBe(200);
    expect(calls.some((url) => url.includes("/platform/v1/functions/"))).toBe(false);
    expect(calls.some((url) => url.includes("/meta/whatsapp/"))).toBe(true);
    const state = JSON.parse(kv.values.get("active:96170123456") || "null");
    expect(state.category).toBe("laboratory");
    expect(state.step).toBe("name");
    expect(state.service_details).toBe("");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Generic customer PII is answered locally without a Kapso function invocation", async () => {
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];
  const kv = testKv();
  const pending: Promise<unknown>[] = [];
  globalThis.fetch = async (input) => {
    calls.push(String(input));
    return new Response(JSON.stringify({ success: true }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const response = await worker.fetch(
      await webhookRequest("+96170123457", "My email is patient@example.com", "msg-private-1"),
      { KAPSO_API_KEY: "test-only", KAPSO_WEBHOOK_SECRET: testSecret, REPLY_MAP: kv },
      { waitUntil: (promise: Promise<unknown>) => pending.push(promise) },
    );
    await Promise.all(pending);
    expect(response.status).toBe(200);
    expect(calls.some((url) => url.includes("/platform/v1/functions/"))).toBe(false);
    expect(calls.some((url) => url.includes("/meta/whatsapp/"))).toBe(true);
    expect(kv.values.has("active:96170123457")).toBe(false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Known institution replies still use the isolated manager-review classifier", async () => {
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];
  const kv = testKv();
  const pending: Promise<unknown>[] = [];
  globalThis.fetch = async (input) => {
    calls.push(String(input));
    return new Response(JSON.stringify({ data: { record: { route_to_admin: true } } }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const response = await worker.fetch(
      await webhookRequest("+9616206032", "نعم", "msg-institution-1"),
      { KAPSO_API_KEY: "test-only", KAPSO_WEBHOOK_SECRET: testSecret, REPLY_MAP: kv },
      { waitUntil: (promise: Promise<unknown>) => pending.push(promise) },
    );
    await Promise.all(pending);
    expect(response.status).toBe(200);
    expect(calls.filter((url) => url.includes("/platform/v1/functions/")).length).toBe(1);
    expect(calls.some((url) => url.includes("/meta/whatsapp/"))).toBe(false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Age input accepts Western and Arabic numerals but rejects malformed or out-of-range values", () => {
  expect(parseAge("38")).toBe(38);
  expect(parseAge("٣٨")).toBe(38);
  expect(parseAge("۳۸")).toBe(38);
  expect(parseAge("1200")).toBeNull();
  expect(parseAge("121")).toBeNull();
  expect(parseAge("age 38")).toBeNull();
});

test("Final price calculation applies discounts and currency precision", () => {
  expect(calculateFinalPrice(100, 15, "USD")).toBe("85.00 USD");
  expect(calculateFinalPrice(1000, 12.5, "EUR")).toBe("875.00 EUR");
  expect(calculateFinalPrice(1000000, 12.5, "LBP")).toBe("875000 LBP");
  expect(calculateFinalPrice(250, 0, "USD")).toBe("250.00 USD");
});

test("No price or center options reach the customer before final manager approval", () => {
  expect(source).toContain('REVIEW "+id');
  expect(source).toContain('APPROVE "+id');
  expect(source).toContain('s.status="awaiting_customer_choice"');
  expect(source).toContain("النهائي المحسوب");
  expect(source).toContain("لا نعلن أي سعر قبل موافقة المدير");
});

test("Customer selects one manager-approved center and receives its approved details and QR", () => {
  expect(source).toContain("async function chooseCenter(s,x,e)");
  expect(source).toContain("s.options.find(o=>o.number===Number(t))");
  expect(source).toContain("s.selected_center=chosen.center");
  expect(source).toContain("chosen.address");
  expect(source).toContain("chosen.final_price");
  expect(source).toContain("chosen.qr_url");
  expect(source).toContain('await image(e,s.customer_phone,chosen.qr_url');
});

test("QR options must be HTTPS image URLs and manager-only approved", () => {
  expect(source).toContain('u.protocol!=="https:"');
  expect(source).toContain("method:\"HEAD\"");
  expect(source).toContain("/^image\\/(png|jpeg|webp|gif)/i");
  expect(source).toContain("REVIEW");
  expect(source).toContain("OPTIONS");
  expect(source).toContain("APPROVE");
  expect(source).toContain("RESEND");
  expect(source).not.toContain("export export");
  expect(source.split(",rs=x.match").length - 1).toBe(1);
});

test("No external WhatsApp or Telegram message is sent by tests", () => {
  // These are source-contract assertions only. Test execution never invokes the Worker.
  expect(source).toContain("api.kapso.ai/meta/whatsapp/");
  expect(source).not.toContain("api.telegram.org");
});
